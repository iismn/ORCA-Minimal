from pathlib import Path
import http.client, json, logging, os, socket, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from logging.handlers import RotatingFileHandler
import psutil

root=Path(__file__).resolve().parent
lm=root.parent/'LMStudio/data'
rt=lm/'extensions/backends/llama.cpp-win-x86_64-nvidia-cuda12-avx2-2.86.1'
vendor=lm/'extensions/backends/vendor/win-llama-cuda12-vendor-v2'
model=lm/'models/unsloth/Qwen4-35B-A3B-GGUF/UD-IQ4_XS/Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf'
lora=lm/'adapters/OS-Software/Qwen4-Heretic-v3/Qwen4-35B-A3B-Uncensored-Heretic-v3-LoRA.gguf'
secret=(root/'orca-router.key').read_text().strip()
if len(secret)<32: raise SystemExit('A local router key of at least 32 characters is required')
auth={'Authorization':'Bearer '+secret}
normal='qwen4-35b-a3b'
alt='qwen4-heretic-v3'
host='127.0.0.1'
lock=threading.Lock()
engine=None
last=0
log=logging.getLogger('switch')
log.setLevel(logging.INFO)
out=RotatingFileHandler(root/'orca-switch.log',maxBytes=262144,backupCount=1,encoding='utf8')
out.setFormatter(logging.Formatter('%(asctime)s %(message)s'))
log.addHandler(out)

def rpc(port, url, body=None, timeout=4):
    conn=http.client.HTTPConnection(host,port,timeout=timeout)
    try:
        conn.request('GET' if body is None else 'POST',url,body,{'Content-Type':'application/json',**(auth if port==17694 else {})})
        r=conn.getresponse()
        if r.status!=200: raise RuntimeError('HTTP %s on %s'%(r.status,port))
        return json.loads(r.read(131072))
    finally: conn.close()

def available():
    free=int(subprocess.check_output([str(Path(os.environ['SystemRoot'])/'System32/nvidia-smi.exe'),'--query-gpu=memory.free','--format=csv,noheader,nounits'],creationflags=subprocess.CREATE_NO_WINDOW,timeout=6).splitlines()[0])
    return round(psutil.virtual_memory().available/2**30,1),free

def comfy():
    try: return rpc(8188,'/prompt',timeout=1)['exec_info']['queue_remaining']>0
    except ConnectionRefusedError: return False
    except Exception: return True

def close_alt():
    global engine
    if engine and engine.poll() is None:
        engine.terminate()
        engine.wait(12)
        log.info('released Heretic')
    engine=None

def guard():
    if comfy(): raise RuntimeError('ComfyUI 작업이 끝나면 다시 시도해 주세요.')
    ram,vram=available()
    if ram<24 or vram<10000: raise RuntimeError('메모리 여유가 부족합니다. RAM 24 GiB, VRAM 10 GiB 이상일 때 다시 시도해 주세요.')
    log.info('cold load free %.1f GiB, %d MiB VRAM',ram,vram)

def prepare_standard():
    try:
        if rpc(17488,'/health')['service']=='basalt': return
    except RuntimeError as err:
        if 'HTTP 503' not in str(err): raise
    except ConnectionRefusedError:
        subprocess.Popen([str(root/'server-env/Scripts/pythonw.exe'),str(root/'Orca-Qwen4-Standard.pyw')],cwd=root,creationflags=subprocess.CREATE_NO_WINDOW,stdin=subprocess.DEVNULL)
    for count in range(50):
        try:
            if rpc(17488,'/health')['service']=='basalt':return
        except (ConnectionRefusedError, RuntimeError): time.sleep(.25)
    raise RuntimeError('일반 Qwen4 시작 실패')

def basename_idle():
    for port in (17485,17486):
        try: status=rpc(port,'/health',timeout=2)
        except ConnectionRefusedError: continue
        if port == 17486 and status.get('service')=='basalt' and status.get('loaded') and not status.get('loading'):
            # Basalt itself rejects unload while a request is live or waiting.
            rpc(17486,'/unload',b'{}',25)
            status=rpc(17486,'/health')
        if status.get('loading') or status.get('loaded'):
            raise RuntimeError('기존 Qwen4 세션이 사용 중입니다. 메모리 해제 후 다시 시도하세요.')

def basalt():
    state=rpc(17488,'/health')
    if state.get('service')!='basalt' or state.get('model')!=normal or state.get('loading'): raise RuntimeError('일반 모델이 준비 중입니다.')
    return state['loaded']

def ensure(chosen):
    global engine
    if comfy(): raise RuntimeError('ComfyUI 작업이 끝나면 다시 시도해 주세요.')
    basename_idle()
    prepare_standard()
    if chosen==normal:
        close_alt()
        if not basalt(): guard()
        return 17488
    if basalt():
        rpc(17488,'/unload',b'{}',25)
        if basalt(): raise RuntimeError('일반 모델이 사용 중입니다.')
    if engine and engine.poll() is None: return 17694
    guard()
    if model.stat().st_size!=20516282464 or model.with_name(model.name.replace('00001-of','00002-of')).stat().st_size!=11520258240 or lora.stat().st_size!=199645536:
        raise RuntimeError('Qwen4 모델 파일 크기를 확인하세요.')
    args=[str(rt/'llama-server.exe'),'--host',host,'--port','17694','--model',str(model),'--lora',str(lora),'--alias',alt,
          '--api-key-file',str(root/'orca-router.key'),'--no-webui','--parallel','1','--ctx-size','16384','--fit','off',
          '--n-gpu-layers','36','--n-cpu-moe','29','--threads','6','--threads-batch','6','--batch-size','384',
          '--ubatch-size','128','--load-mode','mmap','--cache-ram','0','--no-warmup','--jinja','--reasoning','auto',
          '--log-verbosity','2']
    env=dict(os.environ,PATH=str(vendor)+';'+str(rt)+';'+os.environ['PATH'])
    with (root/'heretic-boot.log').open('wb') as f:
        engine=subprocess.Popen(args,cwd=rt,env=env,creationflags=subprocess.CREATE_NO_WINDOW,stdin=subprocess.DEVNULL,stdout=f,stderr=f)
    try:
        for attempt in range(100):
            if engine.poll() is not None: raise RuntimeError('Heretic 로드에 실패했습니다.')
            try:
                if rpc(17694,'/health',timeout=1).get('status')=='ok': break
            except (OSError, RuntimeError): pass
            time.sleep(.4)
        else: raise RuntimeError('Heretic 시작 시간 초과')
        models=rpc(17694,'/v1/models')['data']
        adapters=rpc(17694,'/lora-adapters')
        if not any(m['id']==alt for m in models) or not any(lora.name in a.get('path','') and a.get('scale')==1 for a in adapters):
            raise RuntimeError('Heretic 어댑터 적용을 확인할 수 없습니다.')
        log.info('verified alias=%s LoRA=%s scale=1',alt,lora.name)
        return 17694
    except Exception:
        close_alt()
        raise

class Route(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send_json(self,status,value):
        data=json.dumps(value,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def allowed(self):
        return not self.headers.get('Origin') and self.headers.get('Authorization')==auth['Authorization']
    def do_GET(self):
        if self.path=='/health':
            return self.send_json(200,{'service':'orca-local-qwen4','alternate_loaded':bool(engine and engine.poll() is None),'busy':lock.locked()})
        if self.path=='/v1/models' and self.allowed():
            return self.send_json(200,{'object':'list','data':[{'id':name,'object':'model','owned_by':'local'} for name in (normal,alt)]})
        self.send_json(404,{})
    def do_POST(self):
        global last
        if not self.allowed(): return self.send_json(403,{})
        if self.path=='/unload':
            if not lock.acquire(False): return self.send_json(409,{})
            try:
                close_alt()
                try:
                    if basalt(): rpc(17488,'/unload',b'{}',25)
                except ConnectionRefusedError: pass
                except RuntimeError:
                    return self.send_json(409,{'released':False})
                return self.send_json(200,{'released':True})
            finally: lock.release()
        if self.path!='/v1/chat/completions':return self.send_json(404,{})
        size=int(self.headers.get('Content-Length','0'))
        if not 0<size<=16777216:return self.send_json(413,{})
        req=json.loads(self.rfile.read(size))
        chosen=req.get('model')
        if chosen not in [normal,alt]:return self.send_json(400,{'error':{'message':'Unknown Qwen4 model'}})
        if not lock.acquire(timeout=160):return self.send_json(429,{'error':{'message':'Qwen4 busy'}})
        sent=False
        conn=None
        started=time.monotonic()
        try:
            port=ensure(chosen)
            if chosen==alt:
                kw=req.setdefault('chat_template_kwargs',{})
                effort=req.pop('reasoning_effort',None) or kw.get('reasoning_effort','off')
                kw['enable_thinking']=effort not in ('none','off','minimal')
                kw['reasoning_effort']={'xhigh':'high','none':'off'}.get(effort,effort)
                req.pop('lora',None)
            log.info('request %s -> %s messages=%d',chosen,port,len(req.get('messages',[])))
            conn=http.client.HTTPConnection(host,port,timeout=360)
            conn.request('POST',self.path,json.dumps(req,ensure_ascii=False).encode(),{'Content-Type':'application/json',**(auth if port==17694 else {})})
            res=conn.getresponse()
            self.send_response(res.status)
            self.send_header('Content-Type',res.getheader('Content-Type','application/json'))
            self.send_header('Cache-Control','no-store')
            self.send_header('Connection','close')
            self.end_headers()
            sent=True
            while data:=res.read1(16384):
                self.wfile.write(data)
                self.wfile.flush()
            log.info('complete %s http=%s elapsed=%.1fs',chosen,res.status,time.monotonic()-started)
        except Exception as e:
            log.warning('request failed %s %s',chosen,type(e).__name__)
            if not sent: self.send_json(409,{'error':{'message':str(e) if isinstance(e,RuntimeError) else 'Qwen4 서버 연결을 확인해 주세요.'}})
        finally:
            if conn:conn.close()
            last=time.monotonic()
            lock.release()

def idle():
    while True:
        time.sleep(5)
        if not engine or not lock.acquire(False): continue
        try:
            if time.monotonic()-last>100 or comfy() or psutil.virtual_memory().available<10*2**30 or basalt():close_alt()
        except Exception: close_alt()
        finally: lock.release()

if __name__=='__main__':
    web=ThreadingHTTPServer((host,17487),Route)
    threading.Thread(target=idle,daemon=True).start()
    log.info('ready localhost:17487')
    try: web.serve_forever()
    finally: close_alt()

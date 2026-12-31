from pathlib import Path
import os, sys, subprocess, socket

root = Path(__file__).resolve().parent
runtime = root / 'runtime' / 'basalt-rtx40-v0.3.12-windows-x64'
cuda = root.parent / 'Strata/components/engine/0.1.70-windows-x86_64-cuda-cuda13'
pack = root / 'ko' / 'Qwen4-35B-A3B-KoCocoa-NVFP4.basalt'
if not pack.is_file() or pack.stat().st_size != 34385269978:
    raise SystemExit('Verified Qwen4 pack required')
with socket.socket() as sock:
    if sock.connect_ex(('127.0.0.1',17488)) == 0:
        raise SystemExit('Port 17488 in use')
os.environ['PATH'] = str(cuda) + os.pathsep + os.environ['PATH']
args = [str(root/'server-env/Scripts/python.exe'),'-X','utf8','-u','-m','serve.server',
        '--engine-bin',str(runtime/'bin/basalt.exe'),'--model',str(pack),
        '--alias','qwen4-35b-a3b','--host','127.0.0.1','--port','17488',
        '--lazy','--idle-unload','100','--max-running','1',
        '--max-context','32768','--resident-experts','--ple-io','direct',
        '--ram-reserve-mib','11264','--vram-reserve-mib','4352','--spec','8','--script-filter','auto']
with (root/'orca-standard.log').open('ab') as log:
    sys.exit(subprocess.call(args, cwd=runtime, stdin=subprocess.DEVNULL, stdout=log,
                             stderr=subprocess.STDOUT, creationflags=subprocess.CREATE_NO_WINDOW))

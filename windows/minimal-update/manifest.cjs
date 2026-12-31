const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto'), assert=require('node:assert/strict')
const [mode,version,current,checkout]=process.argv.slice(2)
const live=path.resolve(__dirname,'../../app')
for(const v of [version,current])assert(/^1\.4\.\d+$/.test(v))
assert(Number(version.slice(4))>Number(current.slice(4)))
const root=path.resolve(__dirname,'../..')
const folder=path.resolve(process.env.ORCA_MINIMAL_SOURCE || path.join(root,'source'))
const source=path.resolve(checkout||folder)
assert(source===folder || source.startsWith(folder+'\\.cache\\next-'))
const asar=require(path.join(folder,'node_modules/@electron/asar'))
const stage=path.join(source,'.cache/app')
const receipt=path.join(__dirname,'ready-'+version+'.json')
function hash(file){
 const fd=fs.openSync(file,'r'),buf=Buffer.allocUnsafe(256*1024),h=crypto.createHash('sha256')
 try{for(let n;(n=fs.readSync(fd,buf))>0;)h.update(buf.subarray(0,n));return h.digest('hex')}finally{fs.closeSync(fd)}
}
function checkApp(app,v){
 const archive=path.join(app,'resources/app.asar')
 assert.equal(JSON.parse(asar.extractFile(archive,'package.json')).version,v)
 return hash(archive)
}
function digest(dir,shellOnly=false){
 const h=crypto.createHash('sha256')
 function walk(d){
   for(const ent of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){
     if(shellOnly && d===dir && ['resources','Uninstall Orca.exe'].includes(ent.name))continue
     const p=path.join(d,ent.name)
     if(ent.isDirectory())walk(p)
     else {assert(ent.isFile());h.update(path.relative(dir,p)+'\0'+hash(p)+'\0')}
   }
 }
 walk(dir);return h.digest('hex')
}
if(mode==='sameShell'){console.log(digest(live,true)===digest(stage,true)?'same':'different');process.exit()}
if(mode==='installed'){checkApp(live,version);console.log('INSTALLED '+version);process.exit()}
const patch=hash(path.join(__dirname,'ui.patch'))
const from=checkApp(live,current),to=checkApp(stage,version)
const data={version,current,source,from,to,patch,sha256:digest(stage)}
if(mode==='seal'){
 for(const theme of ['light','dark'])assert(fs.readFileSync(path.join(source,'.cache/smoke-'+theme+'.log'),'utf8').includes('MINIMAL_SMOKE_OK '+theme))
 const blob=path.join(stage,'resources/app.asar')
 const hasGuard=asar.listPackage(blob).some(f=>/main-lazy-deferred-.*\.js$/.test(f)&&asar.extractFile(blob,f.slice(1)).includes('MINIMAL_READY'))
 assert(hasGuard,'Windows compatibility gate missing')
 fs.writeFileSync(receipt,JSON.stringify(data,null,2))
}else{
 assert.equal(mode,'verify')
 assert.deepEqual(JSON.parse(fs.readFileSync(receipt)),data)
}
console.log('MINIMAL_'+mode.toUpperCase()+' '+version)

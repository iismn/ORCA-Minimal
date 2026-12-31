import { execFileSync } from 'node:child_process'
const git = process.env.OPENGPT_GIT || 'git'
const run = args => execFileSync(git, args, {windowsHide:true, maxBuffer:24 * 1024 * 1024})
const files = run(['ls-files','-z']).toString().split('\0').filter(Boolean)
const textFiles = /^(?:README\.md|LICENSE|NOTICE|\.gitattributes|\.gitignore|package(?:-lock)?\.json|scripts\/[a-z-]+\.mjs|examples\/(?:strata-qwen|local-chat)\.json|translations\/[a-z0-9-]+\.json|plugins\/(?:model-categories\/(?:index\.js|package\.json|README\.md)|local-chat\/(?:index(?:\.test)?\.js|helpers(?:\.test)?\.js|package\.json|README\.md))|windows\/(?:README\.md|minimal-update\/(?:(?:apply|prepare)\.ps1|(?:manifest|pack|smoke)\.cjs)|qwen4\/Orca-Qwen4-(?:Router|Standard)\.pyw)|orca-custom\.patch)$/
// Review any new image before accepting its Git blob ID.
const media = new Map([
  ['docs/images/hero.gif','27e5e8794c777f2f109747bb286223f5ac02beca'],
  ['docs/images/orca-bots.png','42fbf5b8974ca7d03a6ddbd0b69e10df1f54fb0a'],
  ['docs/images/orca-dark.png','e99f55a861adc0b3ab82281d131144f6540315c8'],
  ['docs/images/orca-light.png','03723a4298c997f73bb4651c32254a06925ed2d3'],
  ['docs/images/orca-minimal.png','aca4918019eeb8a0d8c26b6abb7b041268e354f2'],
  ['orca-minimal.ico','137bb092c3449ebb8b7d2cc3e5db0e89d8b99e7b']
])
const patterns = [
  /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/,
  /\b(?:gh[pousr]_|github_pat_|glpat-|xox[baprs]-)[\w-]{18,}/,
  /\b(?:sk-(?:proj-|ant-)?|(?:sk|rk)_live_|whsec_)[\w-]{20,}/,
  /\bAIza[\w-]{35}/,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
  /\bya29\.[A-Za-z0-9_-]{20,}/,
  /\b1\/[A-Za-z0-9_-]{35,}/,
  /\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}/,
  /(?:password|api[-_]?key|auth[-_]?token|secret|access[-_]?key|bearer)["']?\s*[:= ]\s*['"]?[\w+/=.-]{18,}/i,
  /[A-Z]:[\\/]+Users[\\/]+(?!<|\{|example\b|Public\b|Default\b)[^\\/\s"']+|\/Users\/[a-z\d_-]+\//i
]
const failures = []
let paths = 0, binaries = 0
for (const file of files) {
  if (media.has(file)) {
    if(run(['rev-parse',':'+file]).toString().trim() !== media.get(file)) failures.push(file + ': changed media')
    continue
  }
  if (!textFiles.test(file)) { failures.push(file + ': not in publication allowlist'); continue }
  const patch = file === 'orca-custom.patch'
  const bytes = run(['show', ':'+file])
  if(bytes.length > (patch ? 20_000_000 : 2_000_000) || bytes.includes(0)) {
    failures.push(file + ': unexpected binary or size')
    continue
  }
  let path = '', binary = false
  for(const [index,line] of bytes.toString('utf8').split('\n').entries()){
    const location = file + ':' + (index+1)
    if(patch && line.startsWith('diff --git ')){
      binary = false
      paths++
      const names = line.slice(11).split(' b/')
      path = names[1] ?? ''
      if(names.length !== 2 || names[0] !== 'a/'+path ||
        !/^(?:src|mobile|docs|config|resources)\//.test(path) ||
        /(?:^|\/)(?:\.|google-services\.json|auth\.json|credentials\.json|opencode\.json)|\.(?:db|pem|key|env|log|sqlite|pfx|p12|exe|dll)$/i.test(path)){
        failures.push(location + ': disallowed patch path')
      }
    }
    if(patch && line === 'GIT binary patch'){
      binary = true
      binaries++
      if(!/\.(?:woff2|png|webp|ico|icns)$/.test(path)) failures.push(location + ': unexpected asset')
    }
    if(!binary && patterns.some(pattern => pattern.test(line))) failures.push(location + ': possible credential or personal path')
  }
}
if(!paths)failures.push('Missing source patch')
if(failures.length){console.error(failures.slice(0,20).join('\n'));process.exit(1)}
console.log('Checked '+files.length+' staged files, '+paths+' patch paths, '+binaries+' embedded assets. No credential pattern matched.')

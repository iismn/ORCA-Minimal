const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { spawn, spawnSync } = require('node:child_process')
const { setTimeout: sleep } = require('node:timers/promises')
const { chromium } = require('playwright-core')

const appDir = path.resolve(process.argv[2])
const profile = fs.mkdtempSync(path.join(path.resolve('.cache'), 'verify-route-'))
const previews = process.argv[3]
const home = path.join(profile, 'home')
const appData = path.join(home, 'AppData', 'Roaming')
const local = path.join(home, 'AppData', 'Local')
for (const directory of [appData, local]) fs.mkdirSync(directory, { recursive: true })
fs.writeFileSync(path.join(profile, 'orca-data.json'), JSON.stringify({
  ui: { sidebarWidth: Number(process.env.TEST_SIDEBAR || 280), rightSidebarOpen:false, statusBarCompactChangeNoticeDismissed: true, usagePercentageDisplayChangeNoticeDismissed: true },
  settings: { windowMaterial:process.env.TEST_MATERIAL || 'blur', reduceVisualEffects:false, theme: process.env.ORCA_SMOKE_THEME || 'dark', uiLanguage:process.env.TEST_LANG||'en', telemetryEnabled: false, agentDefaultSurface: 'chat', nativeChatProviders: { opencode2: true, codex:true, antigravity:true, pi:true } },
  onboarding: { flowVersion: 4, closedAt: 1000, outcome: 'completed', lastCompletedStep: 5, checklist: { dismissed: true } }
}))
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  !/^(HOME$|USERPROFILE$|HOMEDRIVE$|HOMEPATH$|APPDATA$|LOCALAPPDATA$|CODEX_HOME$|CLAUDE_CONFIG_DIR$|ELECTRON_|NODE_OPTIONS$|ORCA_|.*(?:TOKEN|SECRET|API_KEY|PASSWORD)$)/i.test(key)
))
Object.assign(env, {
  HOME: home, USERPROFILE: home, APPDATA: appData, LOCALAPPDATA: local,
  ORCA_E2E_USER_DATA_DIR: profile, ORCA_E2E_HOME_DIR: home,
  ORCA_USER_DATA_PATH: profile, ORCA_BACKGROUND_LAUNCH: '1'
})
console.log('fixture',path.basename(profile)); const output = fs.openSync(path.join(profile, 'app.log'), 'w')
const child = spawn(path.join(appDir, 'Orca.exe'), [
  '--remote-debugging-port=0',
  '--remote-debugging-address=127.0.0.1',
  '--enable-logging=stderr'
], { cwd: appDir, env, windowsHide: true, stdio: ['ignore', output, output] })
const readLog = () => fs.readFileSync(path.join(profile, 'app.log'), 'utf8')
let browser
async function run() {
  let endpoint
  for (let tick = 0; tick < 100; tick++) {
    if (child.exitCode !== null) throw new Error('Orca quit during startup (' + child.exitCode + ')')
    const match = readLog().match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[\w-]+)/)
    if (match) { endpoint = match[1]; break }
    await sleep(300)
  }
  assert(endpoint, 'No isolated Chromium endpoint')
  browser = await chromium.connectOverCDP(endpoint)
  const context = browser.contexts()[0]
  let page
  for (let tick = 0; tick < 70; tick++) {
    page = context.pages().find((tab) => /\/out\/renderer\/index\.html/.test(tab.url()))
    if (page) break
    await sleep(300)
  }
  assert(page, 'No Orca desktop renderer')
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.setViewportSize({width:1280,height:800})
  await page.waitForFunction(() => window.api?.updater && document.querySelector('.titlebar'), { }, {timeout: 40000})
  assert.equal(await page.evaluate(() => window.api.updater.getVersion()), process.env.TEST_VERSION||'1.4.328')

  await page.waitForTimeout(1150)
  const theme=process.env.ORCA_SMOKE_THEME||'dark'
  const inspect=()=>page.evaluate(()=>({
    win:window.api.platform.get().platform,
    material:window.api.platform.get().windowMaterial,
    applied:document.documentElement.hasAttribute('data-orca-glass'),
    opacity:document.documentElement.style.getPropertyValue('--orca-desktop-opacity'),
    class:document.documentElement.className,
    fill:getComputedStyle(document.getElementById('root')).backgroundColor,
    radius:getComputedStyle(document.documentElement).getPropertyValue('--radius').trim()
  }))
  const dismiss=async()=>{
    for (let i=0;i<4;i++){
      const a=page.getByRole('button',{name:/^(거부|Got it|Dismiss|Opt out|Keep Minimal|Not now)$/i}).filter({visible:true}).last()
      if(!await a.count())break
      await a.click({timeout:2500}).catch(()=>{})
      await sleep(240)
    }
  }
  console.log('Version',process.env.TEST_VERSION,await inspect())
  await dismiss()
  await page.waitForSelector('[data-sidebar-section-header=projects]',{timeout:14000})
  const state = await inspect()
  assert(state.class.includes(theme) && state.radius==='0px','Minimal theme not active')
  assert(await page.locator('[data-orca-sidebar-navigation]').count(),'no navigation')
  assert(await page.locator('[data-sidebar-section-header=bots]').count(),'no bots')
  assert.equal(pageErrors.length,0,'Renderer error')
  if (previews) await page.screenshot({path:path.join(previews,theme+'.png'),animations:'disabled'})
  console.log('MINIMAL_SMOKE_OK',theme)
}
run().catch(async(error)=>{ console.error(String(error).slice(0,450),error.stack?.split('\n').slice(1,4).join('\n'));process.exitCode=1
}).finally(async()=>{
  if(browser)await browser.close().catch(()=>{})
  if(child.exitCode===null&&child.pid)spawnSync('taskkill.exe',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'})
  fs.closeSync(output)
})

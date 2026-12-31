const asar = require('@electron/asar')
const { minimatch } = require('minimatch')
const fs = require('node:fs')
const path = require('node:path')

const stage = path.resolve('.cache/app/resources')
const installedArchive = path.join(stage, 'app.asar')
const stock = process.argv[2] ?? installedArchive
const build = path.join(process.cwd(), 'out')
const temp = fs.mkdtempSync(path.join(path.resolve('.cache'), 'orca-release-pack-'))
const archive = path.join(temp, 'app.asar')
const config = fs.readFileSync('config/electron-builder.config.cjs', 'utf8')
const patterns = Array.from(
  config.split('asarUnpack: [')[1].split('\n  ],')[0].matchAll(/^\s+'([^']+)'/gm),
  (match) => match[1]
)
const stockFiles = new Map()
for (const file of asar.listPackage(stock)) {
  const relative = file.replace(/^[\\/]/, '').replaceAll('\\', '/')
  if (!relative || relative.startsWith('/') || relative.split('/').includes('..')) {
    throw new Error('Unexpected archive path')
  }
  const entry = asar.statFile(stock, path.normalize(relative), false)
  if (!entry.files) stockFiles.set(relative, entry)
}
const archiveVersion = JSON.parse(asar.extractFile(stock, 'package.json').toString()).version
const sourceVersion = JSON.parse(fs.readFileSync('package.json','utf8')).version
if (!/^1\.4\.\d+$/.test(archiveVersion) || archiveVersion !== sourceVersion) throw new Error('Version mismatch')
const tree = path.join(temp, 'files')
fs.mkdirSync(tree)
const replacedTrees = ['out/main/chunks/', 'out/renderer/', 'out/mobile-web/', 'out/preload/']
for (const [relative, entry] of stockFiles) {
  if (replacedTrees.some((dir) => relative.startsWith(dir))) continue
  const unpackedSource = path.join(stock + '.unpacked', relative)
  const output = path.join(tree, relative)
  if (entry.unpacked && !fs.existsSync(unpackedSource)) continue
  fs.mkdirSync(path.dirname(output), { recursive: true })
  if (entry.unpacked) fs.copyFileSync(unpackedSource, output)
  else fs.writeFileSync(output, asar.extractFile(stock, path.normalize(relative)))
}
for (const name of ['main', 'preload', 'renderer', 'mobile-web']) {
  fs.cpSync(path.join(build, name), path.join(tree, 'out', name), {
    recursive: true,
    filter: (filename) => !filename.endsWith('.map') && path.basename(filename) !== '.vite'
  })
}
for(const file of ['icon.png','icon-dev.png','logo.svg','build/icon.ico','build/icon.png','app-icons/orca-blue.png','app-icons/orca-watercolor.png','tray/orca-menu-barTemplate.png','tray/orca-menu-barTemplate@2x.png']){
    fs.copyFileSync('resources/'+file,path.join(tree, 'resources',file))
  }

const files = []
function append(directory, relative = '') {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const rel = relative ? relative + '/' + entry.name : entry.name
    const name = rel.replaceAll('/', path.sep)
    const absolute = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      files.push({ path: name, type: 'directory', unpacked: false })
      append(absolute, rel)
    } else {
      if (!entry.isFile()) throw new Error('Unexpected file kind')
      const unpacked = rel.startsWith("out/renderer/") || Boolean(stockFiles.get(rel)?.unpacked) ||
        patterns.some((pattern) => minimatch(rel, pattern, { dot: true }))
      files.push({
        path: name,
        type: 'file',
        unpacked,
        stat: fs.statSync(absolute),
        streamGenerator: () => fs.createReadStream(absolute)
      })
    }
  }
}
append(tree)

async function pack() {
  await asar.createPackageFromStreams(archive, files)
  for (const relative of ['out/main/index.js', 'out/preload/index.js', 'out/renderer/index.html', 'out/renderer/web-index.html', 'out/mobile-web/manifest.json','out/mobile-web/index.html']) {
    const builtPath = path.join(tree, relative)
    if (relative.includes('/mobile-web/') && !fs.existsSync(builtPath)) continue
    const actual = asar.extractFile(archive, path.normalize(relative))
    if (!actual.equals(fs.readFileSync(builtPath))) throw new Error('Asset verification failed: ' + relative)
  }
  const vendor = path.join(temp, 'previous-app.asar')
  fs.renameSync(installedArchive, vendor)
  try {
    fs.renameSync(installedArchive + '.unpacked', vendor + '.unpacked')
    try {
      fs.renameSync(archive, installedArchive)
      fs.renameSync(archive + '.unpacked', installedArchive + '.unpacked')
    } catch (error) {
      if (fs.existsSync(installedArchive)) fs.renameSync(installedArchive, archive)
      fs.renameSync(vendor + '.unpacked', installedArchive + '.unpacked')
      throw error
    }
  } catch (error) {
    fs.renameSync(vendor, installedArchive)
    throw error
  }
  console.log(JSON.stringify({ version: archiveVersion, verifiedFiles: files.length, retainedVendorArchive: vendor }))
}
pack().catch((error) => { console.error(error); process.exitCode = 1 })

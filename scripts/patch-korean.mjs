import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const asar = require(process.env.OPENGPT_ASAR_MODULE || '@electron/asar');
const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const argument = (key, fallback) => argv.includes(key) ? argv[argv.indexOf(key) + 1] : fallback;
const mode = ['--check', '--build', '--apply', '--restore'].find(x => argv.includes(x)) ?? '--check';
const install = path.resolve(argument('--install-root', 'D:/Workspace/LLM/OpenCode'));
const resources = path.join(install, 'app', 'resources');
const live = path.join(resources, 'app.asar');
const local = path.join(install, 'customizations', 'korean-ui');
const backup = path.join(local, 'backups', 'app.original-2.2.7.asar');
const reportPath = path.join(local, 'verification.json');
const supportedHash = 'f9bd562fa4aaa1492b99d6d5bc3d754180adfaaba7566693268a86206f9855b9';
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const fileHash = file => hash(fs.readFileSync(file));
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const readJSON = file => JSON.parse(fs.readFileSync(file, 'utf8'));
function closed() {
  if (process.platform !== 'win32') return;
  const output = execFileSync('tasklist.exe', ['/FI', 'IMAGENAME eq OpenCode.exe', '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true });
  assert(!/^"OpenCode\.exe"/im.test(output), 'OpenCode를 종료한 뒤 다시 실행하세요. 진행 중인 작업은 강제로 중단하지 않습니다.');
}
assert(fs.existsSync(live), '설치 경로에 app/resources/app.asar가 없습니다. --install-root를 확인하세요.');
const liveHash = fileHash(live);
if (mode === '--restore') {
  closed();
  assert(fs.existsSync(backup) && fileHash(backup) === supportedHash, '검증된 원본 백업이 없습니다.');
  const last = fs.existsSync(reportPath) ? readJSON(reportPath) : {};
  assert(liveHash === supportedHash || liveHash === last.patchedSha256, '다른 버전이나 수정본입니다. 자동 복구를 중단합니다.');
  fs.copyFileSync(backup, live);
  assert(fileHash(live) === supportedHash, '원본 복구 검증에 실패했습니다.');
  console.log('원본 한국어 번역으로 복구했습니다.');
  process.exit(0);
}
let source = live;
if (liveHash !== supportedHash) {
  const last = fs.existsSync(reportPath) ? readJSON(reportPath) : {};
  assert(liveHash === last.patchedSha256 && fs.existsSync(backup) && fileHash(backup) === supportedHash,
    '지원하지 않는 OpenCode 빌드입니다. 이 패치는 검증된 Windows x64 2.2.7 빌드에만 적용됩니다.');
  source = backup;
}
const raw = asar.getRawHeader(source);
const entries = [];
function walk(node, prefix = '') {
  for (const [name, entry] of Object.entries(node.files ?? {})) {
    const relative = prefix ? prefix + '/' + name : name;
    assert(!relative.split('/').includes('..'), '안전하지 않은 ASAR 경로입니다.');
    entries.push({ relative, entry });
    if (entry.files) walk(entry, relative);
  }
}
walk(raw.header);
const read = (file, entry) => {
  entry ??= entries.find(x => x.relative === file)?.entry;
  assert(entry && !entry.files && !entry.link, '파일 항목이 없습니다: ' + file);
  return entry.unpacked ? fs.readFileSync(path.join(resources, 'app.asar.unpacked', file)) : asar.extractFile(source, path.normalize(file));
};
const catalogs = new Map();
let nativeSource;
for (const { relative } of entries.filter(x => /^out\/renderer\/.+\.js\.map$/.test(x.relative))) {
  const text = read(relative).toString();
  if (!/\/i18n\/(?:en|ko|desktop-native)\.ts/.test(text)) continue;
  const map = JSON.parse(text);
  for (let i = 0; i < map.sources.length; i++) {
    const sourcePath = map.sources[i];
    const content = map.sourcesContent?.[i];
    if (!content) continue;
    if (sourcePath.endsWith('/i18n/desktop-native.ts')) nativeSource = content;
    const match = sourcePath.match(/\/(app|ui)\/src\/(?:runtime\/)?i18n\/(ko|en)\.ts$/) ?? sourcePath.match(/\/gui-plugins\/src\/([^/]+)\/i18n\/(ko|en)\.ts$/);
    if (!match) continue;
    const label = sourcePath.includes('/gui-plugins/') ? 'plugin-' + match[1] : match[1];
    const catalog = catalogs.get(label) ?? {};
    catalog[match[2]] = { content, sourcePath, map, mapFile: relative, file: relative.replace(/\.map$/, '') };
    catalogs.set(label, catalog);
  }
}
const importText = async text => import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'));
const nativeLiteral = nativeSource.match(/export const DESKTOP_NATIVE_ENGLISH = (\{[\s\S]*?\}) as const/)[1];
const native = (await importText('export default ' + nativeLiteral)).default;
const changes = { app: {}, ui: readJSON(path.join(project, 'translations', 'ui.json')), ...readJSON(path.join(project, 'translations', 'plugins.json')) };
for (const file of fs.readdirSync(path.join(project, 'translations')).filter(x => /^app-.+\.json$/.test(x))) Object.assign(changes.app, readJSON(path.join(project, 'translations', file)));
const signature = dictionary => JSON.stringify(Object.keys(dictionary).sort().map(key => [key, dictionary[key]]));
const placeholders = value => [...value.matchAll(/{{\s*([^{}]+?)\s*}}/g)].map(x => x[1]).sort().join('|');
const patches = new Map();
const pluginCatalogs = [];
const summary = [];
const edits = [];
for (const [label, catalog] of catalogs) {
  if (!catalog.en) continue;
  let englishSource = catalog.en.content;
  if (label === 'app') englishSource = englishSource.replace(/^import[^\r\n]*desktop-native[^\r\n]*[\r\n]+/m, '').replace('...DESKTOP_NATIVE_ENGLISH', '...' + JSON.stringify(native));
  const englishModule = await importText(stripTypeScriptTypes(englishSource));
  const english = englishModule.dict ?? englishModule.default;
  let original = {};
  if (catalog.ko) {
    const module = await importText(read(catalog.ko.file).toString());
    original = module.dict ?? module.default;
  }
  const overrides = changes[label] ?? {};
  for (const key of Object.keys(overrides)) assert(key in english || key in original, '알 수 없는 번역 키: ' + label + '/' + key);
  const korean = { ...original, ...overrides };
  for (const [key, value] of Object.entries(english)) {
    assert(typeof korean[key] === 'string', '한국어 번역 누락: ' + label + '/' + key);
    assert(placeholders(value) === placeholders(korean[key]), '자리표시자 불일치: ' + label + '/' + key);
  }
  for (const [key, value] of Object.entries(overrides)) if (original[key] !== value) edits.push({ catalog: label, key, before: original[key] ?? english[key], after: value, added: !(key in original) });
  summary.push({ catalog: label, keys: Object.keys(english).length, added: Object.keys(english).filter(x => !(x in original)).length, changed: Object.keys(overrides).filter(x => original[x] !== overrides[x]).length });
  if (label.startsWith('plugin-')) pluginCatalogs.push([signature(english), korean]);
  // Existing locale chunks remain independently complete for the native lazy loader.
  if (catalog.ko) {
    const named = label === 'app' || label === 'ui';
    const js = (named ? 'export const dict = ' : 'export default ') + JSON.stringify(korean, null, 2) + ';\n//# sourceMappingURL=' + path.basename(catalog.ko.mapFile) + '\n';
    patches.set(catalog.ko.file, Buffer.from(js));
    const sourceText = (named ? 'export const dict = ' : 'export default ') + JSON.stringify(korean, null, 2) + '\n';
    const map = { version: 3, file: path.basename(catalog.ko.file), sources: [catalog.ko.sourcePath], sourcesContent: [sourceText], names: [], mappings: '' };
    patches.set(catalog.ko.mapFile, Buffer.from(JSON.stringify(map)));
    // Re-import generated chunks before touching the installation.
    const generated = await importText(js);
    assert(signature(generated.dict ?? generated.default) === signature(korean), '생성한 번역 모듈 검증 실패: ' + label);
  }
}
assert(summary.length === 17 && pluginCatalogs.length === 15, '기본 번역 목록이 예상과 다릅니다.');
const loaderFile = 'out/renderer/assets/main-D6tXERf3.js';
const originalLoader = 'async function YRt(e,t){let n=e?.en??{},r=e?.[t];if(!r||t===`en`)return n;let i=typeof r==`function`?await r().then(e=>e.default,()=>({})):r;return{...n,...i}}';
const table = JSON.stringify(pluginCatalogs);
const newLoader = 'const __openGPTKoreanCatalogs=new Map(' + table + ');async function YRt(e,t){let n=e?.en??{},r=e?.[t];if(t===`ko`){let k=JSON.stringify(Object.keys(n).sort().map(k=>[k,n[k]])),d=__openGPTKoreanCatalogs.get(k);if(d)return{...n,...d}}if(!r||t===`en`)return n;let i=typeof r==`function`?await r().then(e=>e.default,()=>({})):r;return{...n,...i}}';
const main = read(loaderFile).toString();
assert(main.split(originalLoader).length === 2, '기본 확장 기능의 번역 로더가 예상과 다릅니다.');
assert(!main.includes('__openGPTKoreanCatalogs'), '이미 수정된 로더입니다.');
patches.set(loaderFile, Buffer.from(main.replace(originalLoader, newLoader)));
for (const [file, contents] of patches) if (file.endsWith('.js')) {
  execFileSync(process.execPath, ['--check', '--input-type=module'], { input: contents, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
}
// Exact English signatures limit the additive Korean fallback to the 15 known built-ins.
const testLoader = new Function(newLoader + ';return YRt;')();
for (const [key, korean] of pluginCatalogs) {
  const en = Object.fromEntries(JSON.parse(key));
  assert(signature(await testLoader({ en }, 'ko')) === signature({ ...en, ...korean }), '기본 확장 기능 한국어 로더 검증 실패');
  assert((await testLoader({ en }, 'en')) === en, '영어 로더의 동작이 변경되었습니다');
}
const custom = { en: { title: 'Unrelated user plugin' }, ko: { title: '별도 플러그인' }, ja: { title: 'Japanese' } };
assert((await testLoader(custom, 'ko')).title === '별도 플러그인', '외부 플러그인의 번역이 변경되었습니다');
assert((await testLoader(custom, 'ja')).title === 'Japanese', '다른 언어의 번역이 변경되었습니다');
const report = { target: 'OpenCode Windows x64 2.2.7', originalSha256: supportedHash, checkedKeys: summary.reduce((n, x) => n + x.keys, 0), added: summary.reduce((n, x) => n + x.added, 0), changed: edits.length, catalogs: summary, changedArchiveFiles: [...patches.keys()], placeholderErrors: 0, missingTranslations: 0 };
if (mode === '--check') {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}
if (mode === '--apply') closed();
fs.mkdirSync(path.dirname(backup), { recursive: true });
if (!fs.existsSync(backup)) fs.copyFileSync(source, backup, fs.constants.COPYFILE_EXCL);
assert(fileHash(backup) === supportedHash, '원본 백업의 해시가 일치하지 않습니다.');
const build = path.join(local, 'build', 'app.asar');
fs.mkdirSync(path.dirname(build), { recursive: true });
const streams = entries.map(({ relative, entry }) => {
  if (entry.files) return { path: relative, type: 'directory', unpacked: entry.unpacked };
  assert(!entry.link, '예상하지 못한 ASAR 링크입니다.');
  const replacement = patches.get(relative);
  const streamGenerator = replacement ? () => Readable.from([replacement]) : entry.unpacked
    ? () => fs.createReadStream(path.join(resources, 'app.asar.unpacked', relative))
    : () => entry.size ? fs.createReadStream(source, { start: 8 + raw.headerSize + Number(entry.offset), end: 8 + raw.headerSize + Number(entry.offset) + entry.size - 1 }) : Readable.from([]);
  return { path: relative, type: 'file', unpacked: entry.unpacked, stat: { size: replacement?.length ?? entry.size, mode: entry.executable ? 0o100755 : 0o100644 }, streamGenerator };
});
await asar.createPackageFromStreams(build, streams);
asar.uncache(build);
const rebuilt = asar.getRawHeader(build).header;
let checked = 0;
const allPaths = asar.listPackage(build).map(x => x.replace(/^[\\/]+/, '').replaceAll('\\', '/')).sort();
assert(signature(Object.fromEntries(allPaths.map(x => [x, true]))) === signature(Object.fromEntries(entries.map(x => [x.relative, true]))), 'ASAR 항목 목록이 변경되었습니다');
for (const { relative, entry } of entries) {
  if (entry.files) continue;
  let next = rebuilt;
  for (const segment of relative.split('/')) next = next.files[segment];
  assert(!!next.unpacked === !!entry.unpacked && !!next.executable === !!entry.executable, '파일 실행/압축 속성이 변경되었습니다: ' + relative);
  const expected = patches.get(relative) ?? read(relative, entry);
  assert(asar.extractFile(build, path.normalize(relative)).equals(expected), 'ASAR 내용 검증 실패: ' + relative);
  assert(next.integrity?.hash === hash(expected), 'ASAR 무결성 검증 실패: ' + relative);
  checked++;
}
Object.assign(report, { checkedArchiveFiles: checked, unchangedArchiveFiles: checked - patches.size, patchedSha256: fileHash(build), builtAt: new Date().toISOString() });
fs.writeFileSync(path.join(local, 'changes.json'), JSON.stringify(edits, null, 2) + '\n');
if (mode === '--apply') {
  closed();
  assert(fileHash(live) === liveHash, '작업 중 앱 파일이 변경되었습니다. 덮어쓰지 않습니다.');
  try {
    fs.copyFileSync(build, live);
    assert(fileHash(live) === report.patchedSha256, '설치 후 무결성 검증 실패');
  } catch (error) {
    fs.copyFileSync(backup, live);
    throw error;
  }
  report.applied = true;
}
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));

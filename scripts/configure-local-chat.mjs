import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const argv = process.argv.slice(2);
const value = (key, fallback) => argv.includes(key) ? argv[argv.indexOf(key) + 1] : fallback;
const install = path.resolve(value('--install-root', 'D:/Workspace/LLM/OpenCode'));
const project = value('--project-root');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
function merge(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (!target[key] || typeof target[key] !== 'object' || Array.isArray(target[key])) target[key] = {};
      merge(target[key], value);
    } else target[key] = value;
  }
}
const configFile = path.join(install, 'config', 'opencode', 'opencode.json');
const original = fs.readFileSync(configFile, 'utf8');
const config = JSON.parse(original);
const id = 'qwen3.8-flash-next-iq2_xs';
if (!config.providers?.strata?.models?.[id]) throw new Error('기존 Strata / Qwen 연결이 필요합니다.');
const backup = path.join(install, 'config', 'opencode', 'backups');
fs.mkdirSync(backup, { recursive: true });
fs.writeFileSync(path.join(backup, 'local-chat-before-' + Date.now() + '.json'), original, { flag: 'wx' });
merge(config.providers.strata.models[id], read(path.join(root, 'examples', 'strata-qwen.json')));
merge(config, read(path.join(root, 'examples', 'local-chat.json')));
const destination = path.join(install, 'customizations', 'local-chat');
fs.mkdirSync(destination, { recursive: true });
for (const file of ['index.js', 'helpers.js', 'package.json']) {
  const source = path.join(root, 'plugins', 'local-chat', file);
  const target = path.join(destination, file);
  if (path.resolve(source) !== path.resolve(target)) fs.copyFileSync(source, target);
}
const plugin = pathToFileURL(destination).href;
config.plugins ??= [];
if (!config.plugins.includes(plugin)) config.plugins.push(plugin);
fs.writeFileSync(configFile, JSON.stringify(config, null, 2) + '\n');
if (project) {
  const directory = path.resolve(project);
  if (!fs.statSync(directory).isDirectory()) throw new Error('프로젝트 폴더가 없습니다.');
  const projectFile = path.join(directory, 'opencode.json');
  const previous = fs.existsSync(projectFile) ? fs.readFileSync(projectFile, 'utf8') : null;
  const settings = previous ? JSON.parse(previous) : {};
  if (previous) fs.writeFileSync(path.join(backup, 'project-chat-before-' + Date.now() + '.json'), previous, { flag: 'wx' });
  settings.default_agent = 'chat';
  settings.model = 'strata/' + id + '#high';
  fs.writeFileSync(projectFile, JSON.stringify(settings, null, 2) + '\n');
}
console.log('Chat 모드, High 기본값, 검색 보완 및 자동 요약 설정을 적용했습니다. OpenCode 설정을 다시 불러오세요.');

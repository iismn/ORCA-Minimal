import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
const index = argv.indexOf('--install-root');
const install = path.resolve(index >= 0 ? argv[index + 1] : 'D:/Workspace/LLM/OpenCode');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configFile = path.join(install, 'config', 'opencode', 'opencode.json');
const original = fs.readFileSync(configFile, 'utf8');
const config = JSON.parse(original);
const id = 'qwen3.8-flash-next-iq2_xs';
const model = config.providers?.strata?.models?.[id];
if (!model) throw new Error('먼저 strata 공급자와 로컬 Qwen 모델을 연결하세요. 기존 연결을 유지하며 표시 설정만 변경합니다.');
const profile = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'strata-qwen.json'), 'utf8'));
function merge(target, update) {
  for (const [key, value] of Object.entries(update)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (!target[key] || typeof target[key] !== 'object' || Array.isArray(target[key])) target[key] = {};
      merge(target[key], value);
    } else target[key] = value;
  }
}
merge(model, profile);
const updated = JSON.stringify(config, null, 2) + '\n';
if (JSON.stringify(JSON.parse(original)) === JSON.stringify(config)) {
  console.log('Qwen 3.8 FLN 표시 및 추론 옵션이 이미 설정되어 있습니다.');
} else {
  const backups = path.join(install, 'config', 'opencode', 'backups');
  fs.mkdirSync(backups, { recursive: true });
  fs.writeFileSync(path.join(backups, 'qwen-before-' + Date.now() + '.json'), original, { flag: 'wx' });
  fs.writeFileSync(configFile, updated);
  console.log('Qwen 3.8 FLN: none / low / medium / high 설정 완료. OpenCode에서 설정을 다시 불러오세요.');
}

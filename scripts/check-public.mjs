import { execFileSync } from 'node:child_process';
const git = process.env.OPENGPT_GIT || 'git';
const files = execFileSync(git, ['ls-files', '-z'], { encoding: 'utf8', windowsHide: true }).split('\0').filter(Boolean);
const permitted = /^(?:README\.md|LICENSE|NOTICE|\.gitignore|package(?:-lock)?\.json|scripts\/[a-z-]+\.mjs|examples\/(?:strata-qwen|local-chat)\.json|translations\/[a-z0-9-]+\.json|plugins\/(?:model-categories\/(?:index\.js|package\.json|README\.md)|local-chat\/(?:index(?:\.test)?\.js|helpers(?:\.test)?\.js|package\.json|README\.md)))$/;
const patterns = [
  /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/,
  /\b(?:ghp_|gho_|ghu_|ghs_|github_pat_)[A-Za-z0-9_]{20,}/,
  /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{24,}/,
  /\bya29\.[A-Za-z0-9_-]{20,}/,
  /\b1\/[A-Za-z0-9_-]{35,}/,
  /\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}/,
  /C:[\\/]Users[\\/](?!<|\{|example\b)[^\\/\s"']+/i
];
const failures = [];
for (const file of files) {
  if (!permitted.test(file)) { failures.push(file + ': publication allowlist'); continue; }
  const bytes = execFileSync(git, ['show', ':' + file], { windowsHide: true, maxBuffer: 2_100_000 });
  if (bytes.length > 2_000_000 || bytes.includes(0)) { failures.push(file + ': unexpected binary or size'); continue; }
  const text = bytes.toString('utf8');
  if (patterns.some(pattern => pattern.test(text))) failures.push(file + ': possible credential or personal path');
}
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
console.log(`Public-source check passed: ${files.length} allowlisted text files; no detected credential patterns.`);

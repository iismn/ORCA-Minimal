import test from 'node:test';
import assert from 'node:assert/strict';
import plugin from './index.js';

async function harness() {
  const sessionHooks = {}, toolHooks = {};
  let provider = 'strata', requests = 0;
  const registration = () => ({ dispose: async () => {} });
  const ctx = {
    session: {
      hook: async (name, callback) => { sessionHooks[name] = callback; return registration(); },
      get: async () => ({ data: { model: { providerID: provider, id: 'qwen3.8-flash-next-iq2_xs' } } }),
    },
    tool: { hook: async (name, callback) => { toolHooks[name] = callback; return registration(); } },
    websearch: {
      transform: async () => registration(),
      query: async () => { requests++; return { data: { results: [{ title: '운영기관', url: 'https://example.org/source', content: '확인된 자료' }] } }; },
    },
  };
  const cleanup = await plugin.setup(ctx);
  const event = (id, text) => ({ sessionID: 'test-session', model: { id: 'qwen3.8-flash-next-iq2_xs' }, system: [], options: {}, tools: { websearch: {}, webfetch: {}, question: {}, shell: {}, execute: {} }, messages: [{ id, role: 'user', content: [{ type: 'text', text }] }] });
  return { sessionHooks, toolHooks, cleanup, event, requests: () => requests, switchCloud: () => { provider = 'openai'; } };
}

test('factual lookup happens once and ends with a bounded tool set', async () => {
  const h = await harness();
  const event = h.event('question-1', '서울역 위치를 찾아줘');
  event.system.push({ type: 'text', text: '# Code Mode\nexecute catalog\n\n사용자 선호 한국어\n\n현재 날짜', metadata: { experimental: { instructions: [{ key: 'core/codemode', text: '# Code Mode\nexecute catalog' }, { key: 'user/preferences', text: '사용자 선호 한국어' }, { key: 'core/date', text: '현재 날짜' }] } } });
  await h.sessionHooks.context(event);
  assert.doesNotMatch(event.system[0].text, /execute catalog/);
  assert.match(event.system[0].text, /사용자 선호 한국어/);
  assert.match(event.system[0].text, /현재 날짜/);
  assert.deepEqual(Object.keys(event.tools), ['websearch', 'webfetch', 'question']);
  assert.ok(event.system.some(part => part.text.includes('https://example.org/source')));
  for (let i = 0; i < 2; i++) await h.toolHooks['execute.before']({ sessionID: 'test-session', tool: 'websearch', input: { query: '추가 확인' } });
  await h.toolHooks['execute.before']({ sessionID: 'test-session', tool: 'webfetch', input: { url: 'https://example.org/source' } });
  const next = h.event('question-1', '서울역 위치를 찾아줘');
  await h.sessionHooks.context(next);
  assert.deepEqual(Object.keys(next.tools), ['question']);
  assert.equal(h.requests(), 1);
  const checkpoint = h.event('checkpoint-id', '<conversation-checkpoint>\n<summary>과거의 코드 검색 기록</summary>\n<recent-context>\n[User]: 서울역 위치를 찾아줘\n</recent-context>\n</conversation-checkpoint>');
  await h.sessionHooks.context(checkpoint);
  assert.deepEqual(Object.keys(checkpoint.tools), ['question']);
  assert.equal(h.requests(), 1, 'compaction must not grant a fresh lookup budget');
  await h.cleanup();
});
test('coding follow-up and switching away from Qwen clear factual tuning', async () => {
  const h = await harness();
  await h.sessionHooks.context(h.event('question-1', '서울역 위치를 찾아줘'));
  const coding = h.event('question-2', '파일의 코드를 수정해줘');
  await h.sessionHooks.context(coding);
  assert.ok('shell' in coding.tools && 'execute' in coding.tools);
  const untouched = { sessionID: 'test-session', tool: 'webfetch', input: { format: 'text' } };
  await h.toolHooks['execute.before'](untouched);
  assert.equal(untouched.input.format, 'text');
  await h.sessionHooks.context(h.event('question-3', '시청역 위치를 찾아줘'));
  h.switchCloud();
  await h.toolHooks['execute.before'](untouched);
  assert.equal(untouched.input.format, 'text');
  await h.cleanup();
});

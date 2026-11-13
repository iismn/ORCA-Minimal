import test from 'node:test';
import assert from 'node:assert/strict';
import { informational, neutralQuery, cleanWebText, currentTurn } from './helpers.js';

test('ordinary questions are scoped without taking over coding tasks', () => {
  assert.equal(informational('서울역에서 시청역까지 얼마나 걸려?'), true);
  assert.equal(informational('이 코드의 오류를 찾아서 수정해줘'), false);
  assert.equal(informational('프로젝트 설정을 검색하고 고쳐줘'), false);
});
test('first search adds no assumed line or transfer station', () => {
  const query = neutralQuery('서울역에서 시청역까지?');
  assert.match(query, /서울역/);
  assert.match(query, /시청역/);
  assert.doesNotMatch(query, /역역/);
  assert.match(query, /소요시간/);
  assert.doesNotMatch(query, /[1-9]호선|환승역은/);
});
test('turn identity works without metadata and survives tool-result messages', () => {
  const user = { id: 'new-user-message', role: 'user', content: [{ type: 'text', text: '서울역 위치를 찾아줘' }] };
  assert.deepEqual(currentTurn([user, { role: 'tool', content: [] }]), { id: user.id, question: user.content[0].text });
  assert.notEqual(currentTurn([user]).id, currentTurn([{ ...user, id: 'next-user-message' }]).id);
});
test('compaction uses the verbatim user record rather than guesses in its summary', () => {
  const checkpoint = recent => [{ id: 'checkpoint-id', role: 'user', content: '<conversation-checkpoint>\n<summary>코드를 수정하고 틀린 환승역을 사용한다</summary>\n' + recent + '\n</conversation-checkpoint>' }];
  const messages = checkpoint('<recent-context>\n[User]: 서울역 위치를 찾아줘\n\n[Assistant]: 과거 답변\n\n[User]: 서울역에서 시청역까지?\n\n[Assistant tool call]: websearch({})\n\n[Tool result]: 과거 검색\n</recent-context>');
  assert.equal(currentTurn(messages).question, '서울역에서 시청역까지?');
  assert.equal(currentTurn(checkpoint('')), undefined);
  assert.equal(currentTurn(checkpoint('<recent-context>\n[User]: 파일의 코드를 수정해줘\n</recent-context>')), undefined);
});
test('web cleanup preserves facts and citations while removing layout whitespace', () => {
  const text = '\r\n\t공식 자료\r\n\r\n\r\n\t\t열차 12분\t\r\nhttps://example.org/route?a=1&b=2\r\n';
  assert.equal(cleanWebText(text), '공식 자료\n\n열차 12분\nhttps://example.org/route?a=1&b=2');
});
test('long results mark omissions and preserve the tail URL', () => {
  const text = '😀'.repeat(20000) + '\nhttps://example.org/source';
  const result = cleanWebText(text, 1000);
  assert.match(result, /본문 일부 생략/);
  assert.ok(result.endsWith('https://example.org/source'));
  assert.doesNotMatch(result, /[\ud800-\udbff](?![\udc00-\udfff])/);
});

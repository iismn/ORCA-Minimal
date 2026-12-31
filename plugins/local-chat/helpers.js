export function informational(text) {
  if (!text || /코드|코딩|버그|리팩|파일|프로젝트|설치|설정|배포|테스트|수정|오류|구현|저장소|커밋|스크립트/i.test(text)) return false;
  return /찾아|검색|어디|얼마나|누구|언제|설명|알려|추천|위치|주소|노선|요금|소요|역은|역까지|어떻게/.test(text);
}

export function neutralQuery(question) {
  const text = question.replace(/\s+/g, ' ').replace(/[?？]+/g, ' ').trim().slice(0, 280);
  const route = text.match(/([가-힣A-Za-z0-9]+?)(?:역)?에서\s*([가-힣A-Za-z0-9]+?)(?:역)?(?:까지|은|는|$)/);
  if (route && /역/.test(text) && !/자동차|차로|운전|도보|걸어|자전거|버스/.test(text)) return `${route[1]}역 ${route[2]}역 대중교통 경로 환승 소요시간`;
  return /역|지하철|전철/.test(text) && /에서|까지|→/.test(text)
    ? text + ' 대중교통 경로 환승 소요시간'
    : text;
}

export function requiresLookup(question) {
  return /찾아|검색|주소|위치|역|지하철|전철|현재|최신|날씨|요금|소요/.test(question);
}

export function currentTurn(messages) {
  const user = messages.findLast(message => message.role === 'user');
  if (!user) return;
  let question = typeof user.content === 'string' ? user.content
    : (user.content ?? []).filter(part => part.type === 'text').map(part => part.text).join('\n');
  // OpenCode 2.2.7 replaces compacted users with a checkpoint user message.
  // Only its verbatim recent record can identify the question, never the summary.
  const checkpoint = question.startsWith('<conversation-checkpoint>');
  if (checkpoint) {
    const recent = question.match(/<recent-context>\n([\s\S]*?)\n<\/recent-context>/)?.[1];
    if (!recent) return;
    const users = [...recent.matchAll(/(?:^|\n\n)\[User\]: ([\s\S]*?)(?=\n\n\[(?:User|Assistant|Assistant tool call|Tool result|Tool error|Synthetic context|Shell)\]: |$)/g)];
    question = users.at(-1)?.[1]?.trim() ?? '';
  }
  if (!informational(question)) return;
  return { id: user.id ?? question, question, ...(checkpoint ? { checkpoint: true } : {}) };
}

export function cleanWebText(text, max = 12000) {
  const cleaned = text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/[\t ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (cleaned.length <= max) return cleaned;
  const chars = Array.from(cleaned);
  const head = Math.floor(max * 0.75);
  return chars.slice(0, head).join('') + '\n\n[본문 일부 생략. 이 발췌에 없는 내용은 확인한 사실로 단정하지 마세요.]\n\n' + chars.slice(-(max - head)).join('');
}

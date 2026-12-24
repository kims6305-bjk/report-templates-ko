import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { IDS } from '../build.mjs';
import { fill } from '../fill.mjs';
import { open } from '../testlib/fake-dom.mjs';

const require = createRequire(import.meta.url);
const C = require('../src/core.js');
require('../src/intake.js');
const prompt = require('../src/prompt.js');
const T = Object.fromEntries(IDS.map((id) => [id, require(`../src/${id}.js`)]));
const see = (id, text) => { const s = C.nextState(T[id], C.sampleState(T[id]), text, '2026-12-24'); const r = C.evaluate(T[id], s); assert.deepEqual(r.errors.map(C.errorText), []); return { ...r, state: s }; };

const DOC = `정리했습니다.
\`\`\`
[표]
| 항목 | 2025년 | 2026년 |
|---|---:|---:|
| 매출액 | 1,000 | 1,200 |
| 매출원가 | 700 | △90 |

[정보]
제목: 두 해 손익
단위: 백만원
기준일: 2026년 12월 31일
출처: 보고서.pdf

[합계]
| 열 | 자료에 적힌 합계 | 더하고 뺀 항목 |
| 2025년 | 300 | 매출액 - 매출원가 |
| 2026년 | 1,110 | |

[근거]
| 행 | 열 | 값 | 자료의 위치 |
| 매출액 | 2025년 | 1,000 | 3쪽 표 1 |
| 매출액 | 2026년 | 1,200 | 3쪽 표 1 |
| 매출원가 | 2025년 | 700 | 3쪽 표 1 |
| 매출원가 | 2026년 | △90 | 3쪽 표 1 |

[확인 필요]
- 없음
\`\`\`
필요하면 더 도와드리겠습니다.`;

test('AI 답 통째로: 표·정보·합계·근거를 나눠 읽는다', () => {
  const r = see('trend', DOC);
  assert.deepEqual(r.model.items.map((i) => [i.name, ...i.values]), [['매출액', 1000, 1200], ['매출원가', 700, -90]]);
  const { title, unit, asOf, source } = r.state.meta;
  assert.deepEqual([title, unit, asOf, source], ['두 해 손익', '백만원', '2026-12-31', '보고서.pdf']);
  assert.deepEqual(r.review.checks.map((c) => c.status), ['ok', 'ok']); // 1000-700=300, 1200-90=1110
  assert.deepEqual([r.review.warnings, r.review.questions, r.review.attention, r.review.evidence.length], [[], [], 0, 4]);
});

test('제목 줄 꾸밈, 여러 코드 블록, 마크다운 표만, 구분선 없는 표도 읽는다', () => {
  const split = DOC.replace('[정보]', '```\n**[정보]**\n```').replace('[합계]', '```\n### [합계]\n```');
  assert.equal(see('trend', split).review.checks.length, 2);
  for (const t of ['| 항목 | 2025 | 2026 |\n|---|---|---|\n| **매출** | 1,000 | 1,200 |', '표입니다.\n\n항목 | 2025 | 2026\n--- | ---: | ---:\n매출 | 1,000 | 1,200\n\n끝', '| 항목 | 2025 | 2026 |\n| 매출 | 1,000 | 1,200 |', '```csv\n항목,2025,2026\n매출,1000,1200\n```']) {
    assert.deepEqual(see('trend', t).model.items.map((i) => [i.name, ...i.values]), [['매출', 1000, 1200]], t);
  }
  assert.match(see('trend', '표입니다.\n| a | 2025 |\n|---|---|\n| 매출 | 1 |').notices.join(), /표 밖의 글 1줄/);
  assert.match(C.readGrid('| a | b |\n|--|--|\n| x | 1 |\n\n| a | b |\n|--|--|\n| y | 2 |').errors[0].message, /표가 2개/);
  assert.match(C.readGrid('[표]\n|a|b|\n|x|1|\n[표]\n|a|b|').errors[0].message, /두 개/);
});

test('엑셀 표의 | 와 [ ]는 글자로 남는다', () => {
  const r = see('trend', '항목\t2025\t2026\nA | B\t1\t2\n[합계]\t3\t4');
  assert.deepEqual(r.model.items.map((i) => i.name), ['A | B', '[합계]']);
  assert.match(C.errorText(C.readGrid('항목,2025,2026\n매출,1,000,1,200').errors[0]), /쉼표가 든 숫자/);
});

test('합계 대조: 다름, 반올림, 빈칸, 못 찾은 이름, 합계 행', () => {
  const st = (id, text) => see(id, text).review.checks.map((c) => c.status);
  const with3 = (total, items = '') => `[표]\n| 항목 | 2026 |\n| 가 | 33.3 |\n| 나 | 33.3 |\n| 다 | 33.3 |\n[합계]\n| 열 | 합계 | 항목 |\n| 2026 | ${total} | ${items} |`;
  assert.deepEqual(st('trend', with3('99.9')), ['ok']);
  assert.deepEqual(st('trend', with3('100.0')), ['round']); // 차이 0.1, 허용 (3+1)*0.05=0.2
  assert.deepEqual(st('trend', with3('100.2')), ['bad']);
  assert.deepEqual(st('trend', with3('66.6', '가 + 다')), ['ok']);
  assert.deepEqual(st('trend', with3('0', '가 - 다')), ['ok']);
  assert.deepEqual(st('trend', with3('66.6', '가 + 라')), ['skip']);
  assert.deepEqual(st('cashflow', '기간\t수입\t지출\n1월\t100\t30\n2월\t200\t40\n합계\t300\t700'), ['ok', 'bad']);
  assert.deepEqual(st('cashflow', '기간\t수입\t지출\n1월\t100\t30\n2월\t\t40\n합계\t300\t70'), ['blank', 'ok']);
  assert.deepEqual(st('plan-actual', '항목\t구분\t계획\t실적\n가\t수익\t5\t5\n나\t비용\t3\t3\n합계\t\t2\t2'), [], '수익·비용이 섞인 합계 행은 더해서 비교할 수 없다');
  assert.deepEqual(st('checklist', '[표]\n| 업무 | 상태 |\n| 가 | 완료 |\n| 나 | 대기 |\n[합계]\n| 업무 | 3 | |'), ['bad']);
  assert.match(see('cashflow', '기간\t수입\t지출\n1월\t100\t30\n2월\t200\t40\n합계\t300\t700').notices.join(), /합계가 자료와 다릅니다. 지출 합계/);
});

test('자릿수 경고: 10배·100배 차이만, 비율과 0은 제외', () => {
  const w = (id, text) => see(id, text).review.warnings;
  assert.match(w('trend', '항목\t2024\t2025\t2026\n매출\t100\t1,000\t1,100').join(), /2024 100 → 2025 1,000 \(10배/);
  assert.deepEqual(w('trend', '항목\t2024\t2025\t2026\n매출\t100\t999\t1,100\n이익률\t0.1%\t5%\t9%\n신규\t0\t\t50'), []);
  assert.match(w('compare', '지점\t매출\n가\t100\n나\t120\n다\t90,000').join(), /다 매출 90,000/);
  assert.match(w('plan-actual', '항목\t계획\t실적\n가\t1,000\t100').join(), /10배/);
  assert.match(w('cashflow', '기간\t수입\t지출\n1\t10\t5\n2\t11\t5\n3\t12,000\t5').join(), /3 수입 12,000/);
});

test('근거: 값이 다르거나, 없거나, 표에 없는 근거를 알린다', () => {
  const w = see('trend', DOC.replace('| 매출액 | 2026년 | 1,200 |', '| 매출액 | 2026년 | 12,000 |').replace('| 매출원가 | 2025년 | 700 | 3쪽 표 1 |', '| 임차료 | 2025년 | 700 | 3쪽 |')).review.warnings.join('\n');
  assert.match(w, /매출액 2026년: 표는 1,200, 근거는 12,000/);
  assert.match(w, /“임차료 \/ 2025년”이 표에 없습니다/);
  assert.match(w, /출처가 없는 숫자 1개: 매출원가 2025년/);
});

test('근거의 합계·빈칸 줄과 단위 뒤 설명은 경고 없이 넘긴다', () => {
  const r = see('trend', DOC.replace('단위: 백만원', '단위: 백만원 (시트!H2)').replace('[확인 필요]', '| 합계(이익) | 2025년 | 300 | 3쪽 |\n| 매출액 | 2024년 | (판독 불가) | 3쪽 |\n\n[확인 필요]'));
  assert.deepEqual([r.review.warnings, r.state.meta.unit], [[], '백만원']);
});

test('섞인 단위는 코드가 맞추고 무엇을 바꿨는지 알린다', () => {
  const doc = (cells, unit = '백만원') => `[표]\n| 공장 | 매출(${unit}) | 인원(명) |\n| 가 | 48,200 | 312명 |\n${cells}\n[근거]\n| 행 | 열 | 값 | 위치 |\n| 나 | 매출 | 356억원 | 2줄 |`;
  const r = see('compare', doc('| 나 | 356억원 | 205 |\n| 다 | △4억 2천만원 | 148 |\n| 라 | 22,900백만원 | 9 |'));
  assert.deepEqual(r.model.metrics[0].values, [48200, 35600, -420, 22900]);
  assert.deepEqual(r.model.metrics[1].values, [312, 205, 148, 9]);
  assert.ok(!r.review.warnings.some((w) => /표는/.test(w)), r.review.warnings.join());
  assert.match(r.notices.join(), /나 매출 356억원 → 35,600, 다 매출 △4억 2천만원 → -420/);
  assert.ok(!/22,900백만원|312명/.test(r.notices.join()), '숫자가 그대로인 칸은 알리지 않는다');
  assert.deepEqual(see('compare', doc('| 나 | 1조 2,000억원 | 1 |', '억원')).model.metrics[0].values, [48200, 12000]);
  for (const bad of ['3억 5조원', '약 3억원', '3억 2']) assert.ok(C.readGrid(doc(`| 나 | ${bad} | 1 |`)).rows[1].cells[1] === bad, bad);
  assert.equal(C.evaluate(T.compare, { ...C.sampleState(T.compare), sample: false, text: '공장\t매출(백만원)\n가\t356억원' }).errors.length, 1, '엑셀 표는 바꾸지 않고 알린다');
  const src = '가 48,200 312 나 356억원 205';
  const only = doc('| 나 | 356억원 | 205 |');
  assert.ok(!fill('compare', only, { source: src }).stop.some((s) => /원문에서/.test(s)));
  assert.ok(fill('compare', only, { source: src.replace('356', '365') }).stop.some((s) => /원문에서.*나 매출/.test(s)));
});

test('추이: 일부 달만 담은 기간이 섞이면 증감률 옆에 알린다', () => {
  const warn = (h) => { const s = see('trend', `항목\t${h}\n매출\t100\t80`); return String(T.trend.summary(s.model, s.state)).includes('기간 길이가 달라'); };
  assert.deepEqual(['2025년\t2026년(1~10월)', '2025년\t2026년 3분기 누계', '2025년\t2026년', '1월\t2월', '2025년 누계\t2026년 누계', '2025-11\t2025-12'].map(warn), [true, true, false, false, false, false]);
});

test('확인 필요와 기준일 오류는 저장 문서에도 남는다', () => {
  const r = see('trend', DOC.replace('- 없음', '- 2024년 값이 흐려서 뺐습니다\n덧붙이는 말').replace('2026년 12월 31일', '연말'));
  assert.equal(r.review.questions.length, 2);
  assert.match(r.notices.join('\n'), /확인 필요: 2024년 값이 흐려서/);
  assert.equal(r.state.meta.asOf, '');
});

test('같은 글을 다시 적용해도 사용자가 고친 제목을 지킨다. 새 글이면 새 제목', () => {
  const a = C.nextState(T.trend, C.sampleState(T.trend), DOC, '');
  a.meta.title = '내가 고친 제목';
  assert.equal(C.nextState(T.trend, a, DOC, '').meta.title, '내가 고친 제목');
  assert.equal(C.nextState(T.trend, a, DOC + ' ', '').meta.title, '두 해 손익');
});

for (const id of IDS) {
  test(`${id}: 지시문의 예시 형식을 그 템플릿이 그대로 읽는다`, () => {
    const p = prompt(T[id]);
    const r = see(id, p.slice(p.indexOf('```')));
    assert.ok(r.review.checks.length && r.review.checks.every((c) => c.status === 'ok'), JSON.stringify(r.review.checks));
    assert.ok(!r.review.warnings.some((w) => /표는|표에 없습니다/.test(w)), r.review.warnings.join());
    assert.equal(readFileSync(new URL(`../prompts/${id}.md`, import.meta.url), 'utf8'), p);
  });
}

test('화면: 확인 전에는 안 바뀌고, 고치면 확인이 닫히고, 저장 후에도 출처가 남는다', async () => {
  const page = readFileSync(new URL('../dist/trend.html', import.meta.url), 'utf8');
  const w = open(page);
  const { els } = w;
  const before = els.table.innerHTML;
  els.paste.value = DOC.replace('| 2026년 | 1,110 | |', '| 2026년 | 9,110 | |');
  await els.apply.fire('click');
  assert.equal(els.review.hidden, false);
  assert.match(els['review-title'].innerHTML, /확인할 것이 1개/);
  assert.match(els['review-body'].innerHTML, /자료의 합계 9,110, 표에서 더한 값 1,110/);
  assert.equal(els.table.innerHTML, before, '확인 전에는 그대로');
  await els.paste.fire('input');
  assert.equal(els.review.hidden, true);
  await els.apply.fire('click');
  await els.confirm.fire('click');
  assert.match(els.table.innerHTML, /1,200/);
  assert.equal(els['sample-badge'].hidden, true);
  assert.match(els.notes.innerHTML, /합계가 자료와 다릅니다/);
  await els['save-html'].fire('click');
  const again = open(w.downloads[0].text);
  assert.equal(again.els.evidence.hidden, false);
  assert.match(again.els['evidence-body'].innerHTML, /3쪽 표 1/);
  await els['copy-prompt'].fire('click');
  assert.match(w.win.clip ?? '', /^$|손익|추이/);
  assert.match(els.status.innerHTML, /복사했습니다/);
});

test('fill: 통과하면 화면과 같은 파일, 문제가 있으면 멈춘다', () => {
  const src = '매출액 1,000 1,200 매출원가 700 (90) 이익 300 1,110';
  const good = fill('trend', DOC, { source: src });
  assert.deepEqual([good.errors, good.stop], [[], []]);
  const w = open(good.html);
  assert.equal(w.els['sample-badge'].hidden, true);
  assert.match(w.els.table.innerHTML, /1,200/);
  assert.match(fill('trend', DOC, { source: src.replace('1,200', '12,000') }).stop.join(), /원문에서 찾지 못한 숫자. 매출액 2026년: 1,200/);
  assert.match(fill('trend', DOC.replace(/\[근거\][\s\S]*?\[확인/, '[확인'), {}).stop.join(), /\[근거\]가 없습니다/);
  assert.match(fill('trend', DOC.replace('1,200', '12x0'), {}).errors.join(), /숫자로 읽을 수 없습니다/);
  assert.match(fill('cashflow', '[표]\n|기간|수입|지출|\n|1월|1|2|', {}).stop.join(), /단위가 없습니다.*기초잔액이 없어/);
});

test('지출 합계의 부호: 자료의 괄호나 -를 그대로 옮겨도 맞는 합계는 맞다고 한다', () => {
  const st = (rows, want) => see('cashflow', `[표]\n|기간|수입|지출|\n${rows}\n\n[합계]\n|지출|${want}| |`).review.checks.map((c) => c.status);
  const plus = '|1월|100|30|\n|2월|200|40|';
  for (const want of ['70', '-70', '(70)', '△70']) assert.deepEqual(st(plus, want), ['ok'], want);
  assert.deepEqual(st(plus, '-90'), ['bad']); // 금액이 다르면 그대로 잡는다
  assert.deepEqual(st('|1월|100|-30|\n|2월|200|40|', '-10'), ['bad']); // 부호가 섞인 표는 손대지 않는다
});

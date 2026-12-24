import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (r) => open(curated('disclosure-note-progress'), r);
const btn = (p, id, v) => p.document.querySelector(`#rows [data-id="${id}"][data-v="${v}"]`).click();
const reason = (p, id, v) => { const e = p.document.querySelector(`#rows [data-rs="${id}"]`); e.value = v; e.dispatch('input'); };

test('처음 데이터: 작성 13 + 사유 있는 해당없음 1 = 14/24', () => {
  // 작성은 1,2,4,7,8,11,13,15,17,18,20,22,23번 13개. 해당없음 6,9,10,19 중 사유는 9번뿐 → 14
  // 14÷24 = 58.33% → 버림 58%. 미작성은 24−13−4 = 7
  const p = page();
  assert.equal(p.text('pct'), '58%');
  assert.match(p.text('progSub'), /14\/24 · 미작성 7 · 사유 없는 해당없음 3/);
  assert.equal(p.text('mTotal'), '24');
});
test('뜻 없는 사유는 완료로 세지 않는다', () => {
  // 6번에 "-"는 그대로 14, 글로 적으면 15 → 15÷24 = 62.5 → 62%
  const p = page();
  reason(p, '6', ' - '); assert.match(p.text('progSub'), /14\/24/);
  reason(p, '6', '변경 없음'); assert.match(p.text('progSub'), /15\/24/); assert.equal(p.text('pct'), '62%');
  assert.match(p.document.querySelector('[data-miss="6"]').textContent, /사유 입력됨/);
});
test('다 채워야 100%이고 목록 밖 누락을 알린다', () => {
  const p = page();
  for (let i = 1; i <= 23; i++) btn(p, String(i), 'done');
  // 23÷24 = 95.83 → 95%
  assert.equal(p.text('pct'), '95%');
  btn(p, '24', 'done'); assert.equal(p.text('pct'), '100%');
  assert.match(p.text('missList'), /목록 밖 주석은 따로 확인/);
  assert.match(p.document.querySelector('.limit').textContent, /누락이 있을 수 있습니다/);
});
test('사유에 넣은 태그는 글자로만 남는다', () => {
  const p = page(); reason(p, '3', '"><img src=x onerror=1>');
  btn(p, '3', 'na');
  assert.equal(p.document.querySelectorAll('img').length, 0);
  assert.match(p.$('outText').value, /<img src=x/);
});
test('DATA를 바꾸면 개수·진행률·복사문이 따라온다', () => {
  // 24번을 작성으로 바꾸면 15/24 = 62.5 → 62%, 미작성 6
  const p = page([['["g1037","24","특수관계자 거래·잔액","1024 문단 18","todo",""]', '["g1037","24","특수관계자 거래·잔액","1024 문단 18","done",""],["g1037","25","우발부채","가상 근거","todo",""]']]);
  // 25번(미작성)을 더했으니 15/25 = 60%, 미작성 7
  assert.equal(p.text('mTotal'), '25'); assert.equal(p.text('pct'), '60%');
  assert.match(p.text('rows'), /우발부채/); assert.match(p.$('outText').value, /주석 25 우발부채/);
});

test('회계연도에 따라 제1118호 안내가 바뀐다', () => {
  assert.match(page().text('std1118'), /2026 회계연도는 조기 적용하지 않으면 제1001호/);
  assert.match(page([['year:2026', 'year:2027']]).text('std1118'), /2027 회계연도는 의무 적용 대상/);
});

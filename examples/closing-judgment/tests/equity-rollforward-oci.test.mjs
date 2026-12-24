import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const page = () => open(curated('equity-rollforward-oci'));
const sel = (p, i, k, v) => { const e = p.document.querySelector(`select[data-i="${i}"][data-k="${k}"]`) ?? p.$('mvTable').querySelectorAll('select').find((x) => x.dataset.i === String(i) && x.dataset.k === k); e.value = v; e.dispatch('input'); };

test('정상: 샘플 대사', () => {
  const p = page();
  // 자기주식 -1,850-750+132 = -2,468(백만), 재무상태표 -2,480 → 차이 -12,000천원 하나
  assert.equal(p.text('bigDiff'), '12,000'); assert.equal(p.text('fMis'), '1개'); assert.equal(p.text('missList'), '자기주식−12,000');
  // 재무상태표 5,500+15,150-2,480+745-152+52,630 = 71,393 / 계산 71,405
  assert.equal(p.text('fRow'), '71,393,000'); assert.equal(p.text('fCol'), '71,405,000'); assert.equal(p.text('rcBadge'), '행≠열 −12,000');
  // FVOCI 620+185-60=745, 환산 -310+158=-152
  assert.deepEqual(p.$('ociTable').querySelectorAll('.acc').map((e) => e.textContent), ['745,000', '(152,000)']);
  p.set('bs-ts', '-2,468,000'); assert.equal(p.text('bigDiff'), '0'); assert.equal(p.text('rcBadge'), '일치');
});

test('경계: 서로 상쇄되는 차이를 일치로 보이지 않는다', () => {
  const p = page(); p.set('bs-cap', '5,512,000'); // +12,000 과 -12,000
  assert.equal(p.text('bigDiff'), '24,000'); assert.equal(p.text('fMis'), '2개'); assert.equal(p.text('rcBadge'), '합계만 일치, 항목은 불일치');
});

test('경계: 읽지 못한 금액은 0으로 치지 않는다', () => {
  for (const [id, v] of [['bs-cap', '1만2천'], ['bs-cap', ''], ['op-re', '12.5'], ['mv-0', '5,00'], ['mv-0', 'abc']]) {
    const p = page(); p.set(id, v);
    assert.equal(p.text('bigDiff'), '확인 필요', v); assert.match(p.text('rcBadge'), /읽지 못한 금액 1칸/); assert.equal(p.$('dlCmp').disabled, true);
  }
  const p = page(); p.set('bs-ts', '(2,468,000)'); assert.equal(p.text('bigDiff'), '0'); // 괄호 음수
});

test('경계: 누적 손실의 재분류조정은 입력한 부호대로 누계를 늘린다', () => {
  const p = page(); p.click('addMv'); sel(p, 12, 'item', 'fx'); sel(p, 12, 'tag', '재분류조정'); p.set('mv-12', '50,000');
  // -310+158+50 = -102
  assert.deepEqual(p.$('ociTable').querySelectorAll('.acc').map((e) => e.textContent), ['745,000', '(102,000)']);
  assert.match(p.text('missList'), /해외사업환산손익−50,000/);
  sel(p, 12, 'item', 'fvoci'); assert.match(p.text('mvE-12'), /재분류하지 않습니다\(K-IFRS 1109 문단 B5\.7\.1\)/);
  p.set('mv-10', '50,000'); assert.match(p.text('missList'), /자본 내 대체의 합이 0이 아님−10,000/); // -60+50
});

test('경계: CSV와 메모의 특수 글자', () => {
  const p = page(); const m = p.$('mvTable').querySelectorAll('input.memo')[0];
  m.value = '"><img src=x onerror=alert(1)>'; m.dispatch('input'); p.click('addMv');
  assert.equal(p.$('mvTable').querySelector('img'), null);
  p.click('dlCmp');
  const L = p.blobs[0].split('\r\n');
  assert.equal(L.length, 7); assert.equal(L[3], '"자기주식","-2468000","-2468000","-2480000","-2480000","-12000","-12000"');
});

test('좌표: 1440px에서 대사표 13열이 상자 안에 들어간다', () => {
  // 실제 배치가 아니라 글자 폭 어림: 한글 1em, 숫자·영문 대문자 0.72em, 나머지 0.62em(실제보다 넉넉한 값)
  const css = readFileSync(curated('equity-rollforward-oci'), 'utf8');
  const px = (re) => { const m = re.exec(css); assert.ok(m, String(re)); return Number(m[1]); };
  const wrap = px(/\.wrap\{max-width:(\d+)px/), pad = px(/#matrix th,#matrix td\{padding:7px (\d+)px\}/), font = px(/#matrix\{font-size:(\d+)px\}/), input = px(/#matrix input\.n\{width:(\d+)px/);
  const w = (s) => [...s].reduce((a, c) => a + (/[가-힣]/.test(c) ? 1 : /[0-9A-Z]/.test(c) ? 0.72 : 0.62), 0) * font;
  const p = page(), rows = p.$('matrix').querySelectorAll('tr'), n = rows[0].children.length;
  assert.equal(n, 13); // 항목 1 + 기초 1 + 사유 8 + 계산 기말·재무상태표 기말·차이 3
  let total = 0;
  for (let i = 0; i < n; i++) total += 2 * pad + Math.max(...rows.map((r) => (r.children[i].querySelector('input') ? input : w(r.children[i].textContent))));
  // 상자 안쪽: 1440 - 스크롤바 15, 최대 폭 wrap, 좌우 여백 24씩, 테두리 1씩
  const box = Math.min(1440 - 15, wrap) - 48 - 2;
  assert.ok(total <= box, `표 ${total.toFixed(0)}px > 상자 ${box}px`);
  // 안내가 켜지는 폭보다 넓은 화면에서는 표가 다 들어가야 한다
  const hint = px(/@media \(max-width:(\d+)px\)\{\.swipe\{display:block\}\}/);
  assert.ok(total <= hint + 1 - 15 - 48 - 2, `안내 없이 잘리는 폭이 있음: 표 ${total.toFixed(0)}px`);
  assert.match(p.document.querySelector('.swipe').textContent, /옆으로 넘기면/);
});

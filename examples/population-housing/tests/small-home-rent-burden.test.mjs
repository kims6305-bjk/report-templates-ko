import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated, svgTexts, hit } from './dom.mjs';
const F = curated('small-home-rent-burden');
const youth = (p) => { p.set('fr', '0'); p.set('fh', '0'); };
const fact = (p, i) => p.$('facts').children[i].textContent;
test('정상: 가온구 청년 1인의 주거비 비율', () => {
  const p = open(F); youth(p);
  // 월세 73.0×45% + 84.9×35% + 96.8×15% + 120.1×5% = 32.85+29.715+14.52+6.005 = 83.09 → 83.1
  // 주거비 83.1 + 관리비 8.8 = 91.9, 소득 279.5 → 32.88% → 32.9%
  assert.equal(p.text('big'), '32.9');
  assert.equal(fact(p, 1), '부담 기준 30%2.9%p 넘음');
});
test('경계: 기준과 같으면 넘은 것으로 세지 않는다', () => {
  const p = open(F); youth(p); p.set('ft', '32.9');
  assert.equal(fact(p, 1), '부담 기준 32.9%기준과 같음');
  const li = p.$('homes').children.find((x) => /^청년/.test(x.textContent));
  assert.doesNotMatch(li.textContent, /기준 넘음/);
  p.set('ft', '32.8');
  assert.match(p.$('homes').children.find((x) => /^청년/.test(x.textContent)).textContent, /기준 넘음/);
});
test('경계: 잘못된 부담 기준은 이유를 적고 기준선을 뺀다', () => {
  const p = open(F);
  for (const v of ['', '150', '0', '-30', '3만', '30.25', '삼십']) {
    p.set('ft', v);
    assert.equal(p.$('msg').hidden, false, v); assert.match(p.text('msg'), /기준선을 (뺐습니다|뺍니다)/, v);
    assert.match(fact(p, 1), /미입력/, v);
  }
  p.set('ft', '30%'); assert.equal(p.$('msg').hidden, true);
});
test('경계: 시작 연도가 끝보다 늦으면 직전 기간 결과임을 알린다', () => {
  const p = open(F); p.set('fs', '10'); const before = p.text('big');
  p.set('fe', '5');
  assert.match(p.text('msg'), /시작 연도는 끝 연도보다 앞이어야 합니다\. 아래는 2021년~2025년 결과입니다/);
  assert.equal(p.text('big'), before);
});
test('DATA: 소득을 두 배로 바꾸면 비율이 따라온다', () => {
  const p = open(F, (D) => { D.income[0][0][14] = 559; }); youth(p);
  assert.equal(p.text('big'), '16.4');                     // 91.9/559.0 = 16.44%
});
test('DATA: 첫 연도를 바꾸면 모든 연도 표시가 따라온다', () => {
  const p = open(F, (D) => { D.firstYear = 2001; });
  assert.match(p.text('scope'), /^2015년/); assert.match(p.text('rankSub'), /^2001~2015년/);
});
test('좌표: 관리비 글자가 빗금 방에 겹치지 않는다', () => {
  for (const w of [354, 740]) for (const thr of ['25', '30', '33', '']) for (const h of ['all', '0', '2', '3']) {
    const p = open(F, null, w); p.set('fh', h); p.set('ft', thr);
    const fee = p.$('plan').querySelector('rect[data-room="fee"]'), n = (k) => +fee.getAttribute(k);
    const room = { l: n('x'), r: n('x') + n('width'), t: n('y'), b: n('y') + n('height') };
    const { W, boxes } = svgTexts(p).find((s) => s.id === 'plan'), lab = boxes.filter((b) => /^관리비/.test(b.s));
    assert.equal(lab.length, 1);
    assert.ok(!hit(lab[0], room), `${w} ${thr} ${h}`);
    assert.ok(lab[0].l >= 0 && lab[0].r <= W);
  }
});
test('경계: 주거비가 소득 대부분이면 관리비 글자를 월세 방 안에 적는다', () => {
  const p = open(F, (D) => { D.income = D.income.map((r) => r.map((t) => t.map(() => 100))); }, 740);
  p.set('fr', '0'); p.set('fh', '0');                      // 91.9/100 = 91.9%라 오른쪽에 자리가 없다
  assert.equal(p.text('big'), '91.9');
  const fee = p.$('plan').querySelector('rect[data-room="fee"]');
  const lab = svgTexts(p).find((s) => s.id === 'plan').boxes.find((b) => /^관리비/.test(b.s));
  assert.ok(lab.b < +fee.getAttribute('y') && lab.r < +fee.getAttribute('width'));
});
test('문구: 30%는 법정 기준이 아닌 관행 기준이고 20% 설명과 바로 견줄 수 없다고 적는다', () => {
  const t = open(F).document.querySelector('footer').textContent;
  assert.match(t, /법정 기준이 아니라 널리 쓰이는 관행 기준/); assert.match(t, /임대료만의 비율이 20%를 넘으면/);
});

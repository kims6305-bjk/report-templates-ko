import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('labor-participation-by-age');
const cells = (p, i) => p.$('tbody').children[i].children.map((c) => c.textContent);
const type = (p, id, v) => { p.$(id).value = v; p.$(id).dispatch('input'); };

test('정상: 30~39세 인구가중 참가율, 고용률, 전년동월비', () => {
  const p = open(F);
  // (90.0×300 + 70.0×200) ÷ 500 = 41000 ÷ 500 = 82.0
  assert.equal(p.text('heroVal'), '82.0%');
  // 전년동월 (89.8×300 + 68.0×200) ÷ 500 = 40540 ÷ 500 = 81.08 → 81.1, 82.0−81.1 = +0.9
  // 전체: 남 147200 + 여 112800 = 260000 ÷ 4300 = 60.47 → 60.5
  assert.equal(p.text('heroDelta'), '전년동월(2025.11) 81.1% 대비 +0.9%p · 전체 연령 60.5%');
  // 82.0 × 0.97 = 79.54 → 79.5
  assert.deepEqual(cells(p, 2), ['30~39세', '82.0%', '90.0%', '70.0%', '+20.0', '79.5%', '3.0%', '+0.9', '2026.11']);
  // 여자가 더 높은 연령대는 음수로 나온다
  assert.equal(cells(p, 1)[4], '−4.0');
});

test('경계: 직접 입력은 기준월만 바꾸고 전년동월은 그대로', () => {
  const p = open(F);
  type(p, 'inM', '100');
  // (100×300 + 70×200) ÷ 500 = 88.0, 전년동월 81.1 → +6.9
  assert.equal(p.text('heroVal'), '88.0%');
  assert.match(p.text('heroDelta'), /81\.1% 대비 \+6\.9%p/);
  assert.equal(p.text('editedNote'), '직접 입력: 30~39세');
  type(p, 'inM', '0');
  // 14000 ÷ 500 = 28.0
  assert.equal(p.text('heroVal'), '28.0%');
  p.click('reset');
  assert.equal(p.text('heroVal'), '82.0%');
  assert.equal(p.$('editedNote').hidden, true);
});

test('경계: 잘못된 입력은 이유를 알리고 직전 정상 값을 쓴다', () => {
  const p = open(F);
  type(p, 'inF', '80'); // (27000 + 16000) ÷ 500 = 86.0
  assert.equal(p.text('heroVal'), '86.0%');
  for (const [v, why] of [['', '빈칸'], ['6만', '숫자만'], ['70%', '숫자만'], ['1e1', '숫자만'], ['-3', '0~100'], ['150', '0~100'], ['100.1', '0~100'], ['64.55', '소수 첫째']]) {
    type(p, 'inF', v);
    assert.match(p.text('errF'), new RegExp(why), v);
    assert.match(p.text('errF'), /직전 정상 값 80\.0%/);
    assert.equal(p.$('inF').value, v); // 사용자가 쓴 글자를 몰래 바꾸지 않는다
    assert.equal(p.text('heroVal'), '86.0%');
  }
  p.$('seg').children[0].click(); // 다른 연령대로 가면 오류가 사라진다
  assert.equal(p.text('errF'), '');
  assert.equal(p.$('inF').value, '12.0');
});

test('DATA를 바꾸면 목록·표·문구가 따라오고, 13개월이 안 되면 비교하지 않는다', () => {
  const p = open(F, { data: () => ({ months: ['2030.12', '2031.01'], first: 0, bands: [{ name: '가<i>', popM: 1, popF: 3, unemp: 50, male: [10, 20], female: [30, 40] }] }) });
  // (20 + 120) ÷ 4 = 35.0, 고용률 17.5
  assert.deepEqual(cells(p, 0), ['가<i>', '35.0%', '20.0%', '40.0%', '−20.0', '17.5%', '50.0%', '—', '2031.01']);
  assert.match(p.text('heroDelta'), /전년동월 자료 없음/);
  assert.equal(p.$('period').options.length, 1);
  assert.equal(p.document.querySelectorAll('i').length, 0);
  assert.doesNotMatch(p.$('trend').innerHTML + p.$('emp').innerHTML, /NaN|Infinity/);
  const q = open(F, { data: (d) => { d.months[2] = '2026.02'; } });
  assert.match(q.text('dataErr'), /빠짐없이/);
});

// 추이 그래프 오른쪽 끝 이름표를 [글자, 세로 좌표]로 읽는다
const ends = (p) => p.$('trend').querySelectorAll('.endlab').map((e) => [e.textContent, Number(e.getAttribute('y'))]);
const near = (got, want) => got.forEach((g, i) => { assert.equal(g[0], want[i][0]); assert.ok(Math.abs(g[1] - want[i][1]) <= 0.11, g + ' / ' + want[i]); });

test('좌표: 70.1%와 70.0% 이름표가 붙지 않는다(1440·390px)', () => {
  // 전체 남 147200 ÷ 2100 = 70.1, 전체 여 112800 ÷ 2200 = 51.3
  // 30~39세 최댓값 90.3, 전체 여 최솟값은 50~51대 → (90.3+1)−(50대−1)은 약 42라 10 간격 5칸 이하 → 세로축 40~100, 그림 높이 300−16−34 = 250
  // Y(v) = 16 + 250×(100−v)÷60 → 90.0: 57.67, 70.1: 140.58, 70.0: 141.00, 51.3: 218.92
  // 가운데 둘은 중심 140.79에서 ±10 → 130.79, 150.79. 글자 기준선은 +4
  for (const width of [640, 342]) {
    const p = open(F, { width });
    near(ends(p), [['90.0% 남', 61.67], ['70.1% 전체 남', 134.79], ['70.0% 여', 154.79], ['51.3% 전체 여', 222.92]]);
    assert.equal(p.$('trend').querySelectorAll('.lead').length, 2); // 옮긴 두 개만 선 끝과 잇는다
    // 가장 긴 이름표도 그림 안: x = 폭 − 112 + 16, 글자 폭은 넉넉히 잡아 88px(숫자·기호 6×7 + 한글 3×12 + 빈칸 2×5)
    assert.equal(Number(p.$('trend').querySelectorAll('.endlab')[1].getAttribute('x')), width - 96);
  }
});

test('좌표: 네 값이 모두 같거나 바닥·천장에 몰려도 20px씩 떨어지고 그림 안에 있다', () => {
  for (const v of [0, 50, 100]) {
    const p = open(F, { width: 342, data: () => ({ months: ['2030.01', '2030.02'], first: 0, bands: [{ name: '갑', popM: 1, popF: 1, unemp: 0, male: [v, v], female: [v, v] }] }) });
    const y = ends(p).map((e) => e[1]);
    assert.equal(y.length, 4);
    for (let i = 1; i < 4; i++) assert.ok(y[i] - y[i - 1] >= 19.8, v + ': ' + y);
    assert.ok(y[0] >= 16 && y[3] <= 270.1, v + ': ' + y); // 위 16, 아래 300−34+4
  }
});

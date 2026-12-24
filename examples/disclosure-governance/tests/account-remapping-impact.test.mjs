import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (o = {}) => { const p = open(curated('account-remapping-impact')); for (const k in o) p.set(k, o[k]); return p; };
const bars = (p, k) => p.document.querySelectorAll(`[data-cap="${k}"] rect`).filter((r) => r.attrs.class !== 'bgc');

test('처음 데이터의 이동 금액과 총액', () => {
  // 이동: 정기예금 1,200 + 미수임대료 326 + ERP 540 = 2,066
  // 총액 1,842+1,200+3,465−148+326+284+2,130+890+540+750 = 11,279
  const p = page();
  assert.equal(p.text('big'), '2,066'); assert.equal(p.text('pPost'), '11,279'); assert.equal(p.text('pDiff'), '0');
  assert.match(p.text('curNote'), /9,099 → 9,099, 유동과 비유동 사이를 옮긴 계정은 없음/);
});
test('쉼표가 깨진 금액은 받지 않고 직전 값을 쓴다고 적는다', () => {
  for (const bad of ['1,20', '1만2천', '12.5', '', '(1,20)']) {
    const p = page({ amt1: bad }); assert.match(p.text('ae1'), /직전 값 1,200\(으\)로 계산 중/, bad); assert.equal(p.text('pSrc'), '11,279');
  }
  // 괄호 음수: 11,279 − 1,200 − 1,200 = 8,879
  assert.equal(page({ amt1: '(1,200)' }).text('pSrc'), '8,879');
});
test('유동·비유동 맞교환은 순액이 0이어도 재분류로 적는다', () => {
  // 보통예금 1,842 유동→비유동, ERP 1,842 비유동→유동. 유동 합계는 9,099 그대로
  const p = page({ amt8: '1,842', post0: '8', post8: '5' });
  assert.match(p.text('curNote'), /유동에서 비유동으로 1개 계정 1,842, 비유동에서 유동으로 1개 계정 1,842 재분류 \(유동자산 합계는 같음\)/);
});
test('금액 0인 계정이 미매핑이면 총액 일치와 미매핑을 따로 적는다', () => {
  // 11,279 − 1,200 = 10,079
  const p = page({ amt1: '0', post1: '-1' });
  assert.equal(p.text('pPost'), '10,079'); assert.match(p.text('proofMsg'), /^총액 일치\. 이후 표시과목이 없는 계정: 정기예금 6개월$/);
  assert.match(page({ post1: '-1' }).text('proofMsg'), /^총액 불일치/);
});
test('이후 막대의 칠한 부분은 이후 합계에서 끝난다', () => {
  // 기타채권: 유지 326, 대손충당금 −148이 들어와 이후 178. 칠한 폭 : 이전 폭 = 178 : 326
  const p = page({ pre4: '3', post3: '3' }), w = (c) => bars(p, 3).filter((r) => r.attrs.class === c).reduce((t, r) => t + Number(r.attrs.width), 0);
  assert.equal(p.text('big'), '1,888'); // 1,200 + 540 + |−148|. 미수임대료는 이제 이동이 아니다
  assert.ok(Math.abs((w('b-stay') + w('b-in')) / w('b-pre') - 178 / 326) < 0.01);
  assert.ok(Math.abs(w('b-cut') / w('b-pre') - 148 / 326) < 0.01);
});
test('계정명과 메모의 태그는 실행되지 않고 되돌리기가 된다', () => {
  const p = page({ nm0: '<img src=x>', post0: '1' });
  assert.equal(p.document.querySelectorAll('img').length, 0); assert.equal(p.text('big'), '3,908'); // 2,066 + 1,842
  p.document.querySelector('[data-undo="4"]').click(); assert.equal(p.text('big'), '2,066');
});

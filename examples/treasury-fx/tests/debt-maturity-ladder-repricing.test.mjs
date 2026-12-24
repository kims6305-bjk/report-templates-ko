import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('debt-maturity-ladder-repricing'));
const rows = (p) => p.$('tb').children;
const keep = (p, n) => { while (rows(p).length > n) rows(p).at(-1).querySelector('.del').click(); };
const fill = (p, i, amt, mat, type, rate, cycle) => {
  p.put(p.byLabel('금액(억원)', i), amt); p.put(p.byLabel('만기일', i), mat); p.put(p.byLabel('금리 유형', i), type);
  p.put(p.byLabel('금리(%)', i), rate); if (cycle) p.put(p.byLabel('리픽싱 주기', i), cycle);
};

test('샘플: 합계, 변동 비중, 1년 이내, 민감도', () => {
  const p = page();
  // 300+250+400+150+200+180+220+100 = 1,800
  assert.equal(p.text('kTotal'), '1,800');
  // 변동 = 300+150+200+100 = 750, 750/1800 = 41.67%
  assert.equal(p.text('kFloat'), '41.7%');
  // 2026-12-18부터 1년: 2027-06-30(300), 2027-02-26(150). 2027-12-28은 넘는다 → 450
  assert.equal(p.text('kNear'), '450억');
  // 750 × 1% = 7.5
  assert.equal(p.text('sAmt'), '+7.5억원');
  // 가중금리: 1305+975+1448+720+820+729+979+510 = 7486, /1800 = 4.1589
  assert.equal(p.text('kRate'), '4.16%');
  // 2027년 300+150+100 = 550이 2028년 250+180 = 430보다 크다. 550/1800 = 30.6%
  assert.match(p.text('peak'), /2027년 550억원 \(30\.6%\)/);
});

test('경계: 1년 이내는 12개월 뒤 같은 날까지, 하루 뒤는 제외', () => {
  const p = page(); keep(p, 2); p.set('base', '2027-03-31');
  fill(p, 0, '10', '2028-03-31', 'fixed', '4'); fill(p, 1, '20', '2028-04-01', 'fixed', '4');
  assert.equal(p.text('kNear'), '10억');
  p.set('base', '2028-03-31'); // 만기 당일은 아직 잔액이다
  assert.equal(p.text('kTotal'), '30');
  assert.match(rows(p)[0].textContent, /오늘 만기/);
  p.set('base', '2028-04-01');
  assert.equal(p.text('kTotal'), '20');
  assert.match(p.text('kCount'), /1건 제외/);
});

test('경계: 말일 만기의 리픽싱은 짧은 달과 윤년에 맞춘다', () => {
  const p = page(); keep(p, 1); p.set('base', '2027-12-31');
  // 2028-08-31에서 6개월 전 = 2028-02-29(윤년), 12개월 전 = 2027-08-31(기준일 이전)
  fill(p, 0, '10', '2028-08-31', 'float', '4', '6');
  assert.equal(p.text('rp').replace(/ /g, ''), '2028.02운영자금차입A(02/29)10억');
});

test('경계: 만기가 33년 넘게 남아도 1개월 리픽싱을 놓치지 않는다', () => {
  const p = page(); keep(p, 1); p.set('base', '2026-12-18');
  fill(p, 0, '10', '2066-12-20', 'float', '4', '1');
  // 매월 20일: 2026-12-20부터 2027-11-20까지 12번(2027-12-20은 12개월 끝 12-18을 넘는다)
  assert.equal(p.$('rp').children.length, 12);
});

test('잘못된 입력은 직전 값을 쓰고 칸 옆에 적는다', () => {
  const p = page(); const amt = p.byLabel('금액(억원)', 0);
  for (const bad of ['1만2천', '', '-5', '3e2']) {
    p.put(amt, bad);
    assert.equal(p.text('kTotal'), '1,800');
    assert.match(amt.parentNode.textContent, /직전 값 300 사용/);
    assert.match(p.text('alert'), /1개/);
  }
  p.put(p.byLabel('금리(%)', 0), '150');
  assert.match(p.byLabel('금리(%)', 0).parentNode.textContent, /0~100 범위 밖 · 직전 값 4.35/);
  p.put(amt, '1,300'); // +1,000
  assert.equal(p.text('kTotal'), '2,800');
  p.set('base', '');
  assert.match(p.text('baseNote'), /직전 기준일 2026-12-18/);
});

test('DATA를 바꾸면 표·요약·문구가 따라온다', () => {
  const p = page();
  p.get("DATA.loans.splice(0, 8, {name:'<img src=x onerror=1>',amt:0.1,mat:'2027-05-05',type:'float',rate:10,cycle:3},{name:'나',amt:0.2,mat:'2028-05-05',type:'fixed',rate:10,cycle:3},{name:'다',amt:0.2,mat:'2029-05-05',type:'fixed',rate:10,cycle:3})");
  p.click('reset');
  assert.equal(p.text('fTotal'), '0.5');
  assert.match(p.text('peak'), /2028년, 2029년 각 0\.2억원 \(40\.0%\)/);
  assert.equal(p.document.querySelectorAll('img').length, 0);
});

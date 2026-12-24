import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('noncash-transactions-disclosure'));
const blank = (type, amt, act = 'inv') => { const p = page(); p.click('blank'); p.click('add'); p.set('type', type); p.set('amt', amt); p.check('act-' + act); return p; };

test('정상: 샘플 10건', () => {
  const p = page();
  // 1,240+2,000+3,500+(4,800-1,200)+(950-380)+(2,600-1,100)+700 = 13,110(천 단위 생략). 재무 2,000+700
  assert.equal(p.text('total'), '13,110,000'); assert.match(p.text('parts'), /투자활동 10,410,000재무활동 2,700,000/);
  // 투자 유출 -(1,200-300)-380-1,100 = -2,380 / 재무 +1,500
  assert.match(p.text('inFoot'), /\(2,380,000\).*1,500,000$/);
  // 검산 18,240 = 13,110 + 4,180 + 640 + 310
  assert.match(p.text('rest'), /18,240,000천원 = 제외 13,110,000천원 \+ 현금 4,180,000천원 \+ 대상 아님 640,000천원 \+ 미판정 310,000천원/);
});

test('경계: 피취득자 보유 현금을 차감한 순액', () => {
  const p = blank('share', '4,800,000'); p.check('cash-part'); p.set('cashAmt', '1,200,000'); p.set('acqCash', '300,000');
  assert.equal(p.text('total'), '3,600,000'); assert.match(p.text('inFoot'), /투자활동 순액 \(천원\)\(900,000\)/);
  assert.match(p.text('memo'), /1,200,000천원은 현금으로 지급/);
  p.set('acqCash', '1,500,000'); assert.match(p.text('inFoot'), /투자활동 순액 \(천원\)300,000/); // 1,500-1,200 순유입
  p.check('cash-none'); assert.equal(p.text('total'), '4,800,000'); assert.match(p.text('inFoot'), /투자활동 순액 \(천원\)1,500,000/);
  p.set('acqCash', '30만'); assert.equal(p.text('total'), '0'); assert.equal(p.$('acqErr').hidden, false);
});

test('경계: 미판정이나 빈 작성지에서 거래가 없다고 단정하지 않는다', () => {
  const p = blank('pay', '10,000'); assert.doesNotMatch(p.text('memo'), /거래가 없습니다/); assert.match(p.text('memo'), /보류/);
  p.click('blank'); assert.doesNotMatch(p.text('memo'), /거래가 없습니다/);
  const q = blank('etc', '10,000'); q.check('cash-all'); q.check('dir-out'); assert.match(q.text('memo'), /거래가 없습니다/);
});

test('경계: 일부 현금이 섞이면 비현금 부분만 제외했다고 쓴다', () => {
  const p = blank('pay', '10,000'); p.check('cash-part'); p.set('cashAmt', '4,000');
  assert.equal(p.text('total'), '6,000'); assert.match(p.text('memo'), /수반하지 않은 부분을 현금흐름표에서 제외한/);
  p.set('cashAmt', '10,000'); assert.equal(p.text('total'), '0'); assert.equal(p.$('cashErr').hidden, false);
});

test('경계: 잘못된 금액', () => {
  for (const v of ['125,50', '1만', '-5', '0', '1.5']) { const p = blank('pay', v); p.check('cash-none'); assert.equal(p.text('total'), '0', v); assert.equal(p.$('amtErr').hidden, false); }
});

test('경계: 고른 현금 방향은 유형을 바꿔도 유지', () => {
  const p = blank('etc', '10,000'); p.check('cash-part'); p.set('cashAmt', '1,000'); p.check('dir-in'); p.set('type', 'swap');
  assert.match(p.text('inFoot'), /투자활동 순액 \(천원\)1,000/); assert.match(p.text('memo'), /1,000천원은 현금으로 받았고/);
});

test('경계: 이름의 태그와 저장된 값 되살리기', () => {
  const p = blank('pay', '10'); p.set('name', '<img src=x>'); p.check('cash-none');
  assert.equal(p.document.querySelector('img'), null);
  const s = JSON.parse(Object.values(p.win.localStorage.m)[0]); assert.equal(s.items[0].name, '<img src=x>');
});

test('경계: 표 복사에서 = 로 시작하는 이름은 수식이 되지 않는다', () => {
  const p = blank('pay', '10'); p.set('name', '=1+1'); p.check('cash-none');
  let out = ''; p.win.navigator.clipboard = { writeText: (t) => { out = t; return Promise.resolve(); } };
  p.click('copyT'); assert.ok(out.split('\n')[1].startsWith("'=1+1\t"));
});

test('문구: 추가 지분 취득과 2027년 간접법 변경을 알린다', () => {
  const p = page(); assert.match(p.text('acqTip'), /재무활동입니다\(문단 42A\)/);
  assert.match(p.document.querySelector('footer').textContent, /2027-01-01 이후 시작하는 회계연도/);
});

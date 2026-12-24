import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('policy-rate-cpi-fx-board'), T = { today: '2026-12-24' };
const last = (a, back, v) => { a[a.length - 1 - back] = v; };

test('정상: 처음 데이터의 증감과 남은 날', () => {
  const p = open(F, T);
  assert.match(p.text('kpi-rate'), /11\.25%전월 대비 변동 없음전년 동월 대비 ▼ 25bp/); // 11.25 − 11.50
  assert.match(p.text('kpi-cpi'), /472\.08전월 대비 ▲ 0\.1%전년 동월 대비 ▲ 1\.9%/); // 472.08÷471.80=1.0006, ÷463.20=1.0192
  assert.match(p.text('kpi-fx'), /▲ 30\.7원 \(\+0\.9%\)/); // 3579.5−3548.8=30.7, ÷3548.8=0.87%
  assert.match(p.text('note-fx'), /307,000원 더/); // 30.7×10,000
  assert.match(p.text('dateline-right'), /환율 2027-01-04 \(D-11\)/); // 12월에 7일 + 1월에 4일
});
test('DATA를 바꾸면 요약·문장·표·CSV가 따라온다', () => {
  const p = open(F, { ...T, change: (d) => { last(d.rate.v, 0, 11.75); last(d.rate.v, 1, 11.25); last(d.cpi.v, 0, 97); last(d.cpi.v, 12, 100); last(d.fx.v, 0, 1000); last(d.fx.v, 1, 1250); d.target = 3; } });
  assert.match(p.text('kpi-rate'), /전월 대비 ▲ 50bp/);
  assert.match(p.text('note-rate'), /\+50bp 올렸습니다.*500,000원 늘어납니다/); // 1억 × 0.5%
  assert.match(p.text('note-cpi'), /−3\.0%: 1년 전보다 물가가 내렸습니다\. 물가안정목표 3\.0%보다 6\.0%p 낮습니다/); // −3 − 3
  assert.match(p.text('note-fx'), /250\.0원 내려.*2,500,000원 덜/);
  assert.match(p.text('kpi-fx'), /▼ 250\.0원 \(−20\.0%\)/);
  assert.equal(p.text('target'), '3.0%');
  p.document.querySelector('#seg [data-m="3"]').click();
  assert.equal(p.document.querySelectorAll('#mtable tr').length, 3);
  p.click('csv');
  const lines = p.blobs[0].trim().split('\r\n');
  assert.match(lines[0], /가상 데이터/); assert.equal(lines.length, 5); assert.equal(lines[4], '2026-11,11.75,97,1000');
});
test('경계: 발표 당일, 지난 날, 윤년, 없는 날짜', () => {
  assert.match(open(F, { today: '2027-01-04' }).text('dateline-right'), /\(오늘\)/);
  const past = open(F, { today: '2027-01-05' });
  assert.match(past.text('sched'), /2027-01-04지남 · 갱신 필요/);
  assert.match(past.text('dateline-right'), /2027-01-06 \(D-1\)/);
  assert.match(open(F, { today: '2027-02-01' }).text('dateline-right'), /남은 발표 예정일이 없습니다/);
  const at = (today, next) => open(F, { today, change: (d) => { d.rate.next = next; } }).text('kpi-rate');
  assert.match(at('2028-02-28', '2028-03-01'), /D-2$/); // 2월 29일이 있는 해
  assert.match(at('2027-02-28', '2027-03-01'), /D-1$/);
  assert.match(at('2027-02-01', '2027-02-30'), /날짜 확인$/);
});
test('경계: 목표와 같음, 내내 동결, 0인 분모', () => {
  const p = open(F, { ...T, change: (d) => { d.rate.v.fill(5); last(d.cpi.v, 0, 102); last(d.cpi.v, 12, 100); last(d.fx.v, 1, 0); } });
  assert.match(p.text('note-cpi'), /\+2\.0%: 물가안정목표 2\.0%와 같습니다/);
  assert.match(p.text('note-rate'), /자료 기간 내내 바뀌지 않았고, 1년 전과 같습니다/);
  assert.match(p.text('kpi-fx'), /전월 대비 —/);
});

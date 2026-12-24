import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (o = {}, method) => {
  const s = open(curated('fixed-asset-depreciation-ledger'), { now: '2026-12-24T12:00:00' });
  for (const [k, v] of Object.entries(o)) s.set('f-' + k, v);
  if (method) s.document.querySelector(`#methodSeg [data-m=${method}]`).click();
  s.rows = () => s.$('table').tBodies[0].rows.map((r) => r.children.map((c, i) => (i ? c.textContent : c.querySelector('.fy').textContent)));
  return s;
};
const pick = (s, i) => s.$('assetList').querySelectorAll('button')[i].click();

test('정상: 연수합계법 4년, 2024년 10월 취득', () => {
  // 8,000,000 × 4/10, 3/10, 2/10, 1/10 = 320만, 240만, 160만, 80만
  // 2024: 3/12×320 = 80만. 2025: 240+60 = 300만. 2026: 180+40 = 220만. 2027: 120+20 = 140만. 2028: 60만
  const s = page();
  pick(s, 2);
  assert.deepEqual(s.rows().map((r) => [r[0], r[1], r[2]]), [
    ['2024', '3', '800,000'], ['2025', '12', '3,000,000'], ['2026', '12', '2,200,000'], ['2027', '12', '1,400,000'], ['2028', '9', '600,000']]);
  assert.equal(s.text('h-amount'), '2,200,000');
  assert.match(s.text('check'), /검산 일치/);
});

test('전체 합계는 자산별 당기 상각비의 합', () => {
  // 차량: 35,000,000/5 × 6/12 = 3,500,000. 비품 2,200,000. 기계장치는 화면의 당기 값
  const s = page();
  const machine = Number(s.text('h-amount').replace(/,/g, ''));
  assert.ok(Math.abs(machine - 29835852) <= 1); // 상각률 0.45072: 45,071,973×1/4 + 24,757,146×3/4
  assert.equal(s.text('tot-dep'), (machine + 5700000).toLocaleString('ko-KR') + '원');
});

test('경계: 3월 결산, 3월 말 취득은 첫해 1개월, 4월 취득은 12개월', () => {
  const a = page({ cost: '12000000', res: '0', life: '1', close: '3', date: '2026-03-31' }, 'sl');
  assert.deepEqual(a.rows().map((r) => r.slice(0, 3)), [['2026', '1', '1,000,000'], ['2027', '11', '11,000,000']]);
  const b = page({ cost: '12000000', res: '0', life: '1', close: '3', date: '2026-04-01' }, 'sl');
  assert.deepEqual(b.rows().map((r) => r.slice(0, 3)), [['2027', '12', '12,000,000']]);
  assert.equal(b.$('tot-note').hidden, false); // 결산월이 섞였다고 알린다
});

test('경계: 상각이 끝난 자산은 0원, 상각 완료로 표시', () => {
  const s = page({ cost: '10000000', res: '1000', life: '2', date: '2020-01-01' }, 'sl');
  assert.equal(s.text('h-amount'), '0');
  assert.match(s.text('h-basis'), /2021\.12에 상각 완료/);
  assert.equal(s.text('h-bv'), '1,000원');
});

test('잘못된 입력은 고치기 전 값임을 밝히고 내보내기를 잠근다', () => {
  for (const [id, v] of [['cost', '1만2천'], ['cost', '1원2'], ['cost', ''], ['res', ''], ['res', '-1'], ['life', '0'], ['life', '5원'], ['life', '150'], ['date', ''], ['date', '2025-02-29']]) {
    const s = page({ [id]: v });
    assert.notEqual(s.text('e-' + id), '', id + v);
    assert.match(s.text('stale'), /고치기 전 값/);
    assert.equal(s.$('csv').disabled, true);
  }
});

test('자산명은 태그로도 수식으로도 실행되지 않는다', () => {
  const s = page({ name: '=<img src=x>' });
  assert.equal(s.document.querySelectorAll('img').length, 0);
  s.click('csv');
  assert.match(s.blobs[0], /\r\n'=<img src=x>,정률법,2025,/);
});

test('5%는 취득가액 기준의 세무 규정이고 0.451은 시행규칙 별표 4 값이라고 적는다', () => {
  const t = open(curated('fixed-asset-depreciation-ledger'), { now: '2026-12-24T12:00:00' }).document.querySelector('footer').textContent;
  assert.match(t, /취득가액\(취득원가\)의 5%/);
  assert.match(t, /0\.451입니다\(법인세법 시행규칙 별표 4\)\. 이 표의 계산에는 쓰지 않으며/);
  assert.doesNotMatch(t, /확인하지 못한/);
});

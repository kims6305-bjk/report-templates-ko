import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('residential-electricity-bill'));
const n = (s) => Number(s.replace('−', '-').replace(/[^0-9-]/g, ''));

test('정상: 하계 저압 480kWh', () => {
  const p = page();
  // 300×120=36,000 + 150×214.6=32,190 + 30×307.3=9,219 = 77,409. 기본 7,300, 기후 480×9=4,320, 연료 480×5=2,400
  // 소계 91,429. 부가세 9,142.9→9,143. 기금 2,468.58→2,460. 합 103,032 → 103,030
  assert.equal(p.text('bill'), '103,030원');
  // 청구 내역 '지금' 칸을 더하면 합계와 같다
  const col = p.document.querySelectorAll('#tb tr').map((r) => n(r.children[1].childNodes[0].textContent));
  assert.equal(col.length, 9);
  assert.equal(col.reduce((a, b) => a + b, 0), 103030);
});
test('경계: 300kWh 당일과 301kWh', () => {
  const p = page();
  p.set('use', '300');
  // 910+36,000+2,700+1,500=41,110. 부가세 4,111. 기금 1,109.97→1,100. 46,321→46,320
  assert.equal(p.text('bill'), '46,320원');
  p.set('use', '301');
  // 1,600+36,000+214(214.6 버림)+2,709+1,505=42,028. 부가세 4,203. 기금 1,134.7→1,130. 47,361→47,360
  assert.equal(p.text('bill'), '47,360원');
  assert.match(p.text('steps'), /300→301kWh\+1,040원/);
});
test('경계: 잘못된 사용량은 결과를 내지 않는다', () => {
  for (const [v, why] of [['', /입력/], ['-5', /사이/], ['1001', /1~1,000/], ['10.5', /소수점/], ['1만2천', /숫자/], ['1e2', /숫자/]]) {
    const p = page();
    p.set('use', v);
    assert.match(p.text('useErr'), why);
    assert.equal(p.text('bill'), '—');
    assert.equal(p.text('tb'), '');
  }
});
test('정상: 기타계절 고압 500kWh', () => {
  const p = page();
  for (const v of ['o', 'high']) {
    const e = p.document.querySelectorAll('input[type=radio]').find((x) => x.value === v);
    e.checked = true;
    e.dispatch('change');
  }
  p.set('use', '500');
  // 200×105=21,000 + 200×174=34,800 + 100×242.3=24,230 = 80,030. 기본 6,060, 기후 4,500, 연료 2,500 → 93,090
  // 부가세 9,309. 기금 2,513.43→2,510. 합 104,909 → 104,900
  assert.equal(p.text('bill'), '104,900원');
});
test('대조 결과: 확인하지 못한 가정과 단가 적용 시작일을 적는다', () => {
  const p = page();
  assert.match(p.text('fuNote'), /확인하지 못한 가정.*\+5원.*2026년 10~12월.*언론 보도/);
  assert.match(p.text('cutNote'), /기후환경요금·연료비조정액의 1원 미만 버림은 확인하지 못했습니다/);
  assert.match(p.text('overNote'), /12~2월.*736\.2원/);
  assert.match(p.document.body.textContent, /2023-05-16부터 적용된 값/);
  assert.doesNotMatch(p.document.body.textContent, /2023-05-16 시행/);
});
test('기준일 안내가 있고 단가를 고치면 따라온다', () => {
  const p = page();
  assert.match(p.document.body.textContent, /2026-12-24 기준, 신고 전 원문 확인/);
  p.set('use', '300');
  p.set('f-r1', '100');
  // 910+30,000+2,700+1,500=35,110. 부가세 3,511. 기금 947.97→940. 39,561→39,560
  assert.equal(p.text('bill'), '39,560원');
  p.set('f-r1', '-1');
  assert.equal(p.text('bill'), '—');
});

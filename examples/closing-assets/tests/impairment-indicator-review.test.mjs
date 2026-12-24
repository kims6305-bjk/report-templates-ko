import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('impairment-indicator-review'));
const only = (s, ids) => ['mv', 'env', 'rate', 'cap', 'obs', 'use', 'perf', 'cf'].forEach((id) => {
  const e = s.$('c_' + id); if (e.checked !== ids.includes(id)) { e.checked = ids.includes(id); e.dispatch('change'); }
});
const weight = (s, id, v) => { const e = s.document.querySelector(`[data-w="${id}"]`); e.value = v; e.dispatch('input'); };

test('정상: 생산설비 B라인', () => {
  // 가중치 합 3+3+2+2+4+4+3+3 = 24. 환경 3 + 진부화 4 + 성과 3 + 현금 3 = 13. 13/24 = 54.2 → 54점
  const s = page();
  assert.equal(s.text('need'), '회수가능액 추정 필요');
  assert.match(s.text('basis'), /위험 점수 54점\(높음\)/);
  assert.match(s.text('cap'), /추정 필요 4개 \/ 전체 5개/); // 본사 사옥만 중요하지 않다는 사유가 있다
});

test('경계: 점수가 낮아도 중요한 징후 하나면 추정 필요', () => {
  const s = page();
  only(s, ['obs']); // 4/24 = 16.7 → 17점, 낮음
  assert.match(s.text('basis'), /17점\(낮음\)/);
  assert.equal(s.text('need'), '회수가능액 추정 필요');
});

test('경계: 징후가 없을 때 일반 자산과 매년 검사 대상이 갈린다', () => {
  const s = page();
  only(s, []);
  assert.equal(s.text('need'), '체크한 징후로는 추정 불필요');
  s.$('type').value = 'notyet'; s.$('type').dispatch('change');
  assert.equal(s.text('need'), '회수가능액 추정 필요');
  assert.match(s.text('basis'), /매년 회수가능액을 추정한다/);
});

test('경계: 사유 없이 "중요하지 않음"만 누르면 판정에서 빠지지 않는다', () => {
  const s = page();
  only(s, ['rate']);
  const x = s.document.querySelector('[data-x="rate"]'); x.checked = true; x.dispatch('change');
  assert.equal(s.text('need'), '회수가능액 추정 필요');
  const r = s.document.querySelector('[data-r="rate"]'); r.value = '영향 미미'; r.dispatch('input');
  assert.equal(s.text('need'), '체크한 징후로는 추정 불필요');
});

test('가중치 오류는 직전 값을 썼다고 적고 내보내기를 막는다', () => {
  for (const v of ['', '0', '-1', '6', '4.5', '1e0']) {
    const s = page();
    weight(s, 'obs', v);
    assert.match(s.text('we_obs'), /직전 값 4로 계산/);
    assert.match(s.text('basis'), /54점/);
    s.click('csv');
    assert.equal(s.blobs.length, 0);
  }
  const s = page();
  weight(s, 'obs', '5'); // 14/25 = 56점
  assert.match(s.text('basis'), /56점/);
});

test('안내: 시가총액 기준과 사람 확인 문구', () => {
  const s = page();
  assert.match(s.text('checks'), /보고기업 전체의 순자산 장부금액과 시가총액/);
  assert.match(s.document.querySelector('.manual').textContent, /놓칠 수 있으니 사람이 확인/);
});

test('메모가 CSV 수식이 되지 않는다', () => {
  const s = page();
  s.set('memo', '@SUM(A1)');
  s.click('csv');
  assert.match(s.blobs[0], /,'@SUM\(A1\),/);
});

test('경계: 매년 검사 대상은 징후를 중요하지 않다고 보아도 추정이 필요하다', () => {
  const s = page();
  only(s, ['rate']);
  s.$('type').value = 'goodwill'; s.$('type').dispatch('change');
  assert.doesNotMatch(s.text('why'), /생략할 수 없음/);
  const x = s.document.querySelector('[data-x="rate"]'); x.checked = true; x.dispatch('change');
  const r = s.document.querySelector('[data-r="rate"]'); r.value = '영향 미미'; r.dispatch('input');
  assert.equal(s.text('need'), '회수가능액 추정 필요');
  assert.match(s.text('why'), /매년 검사는 생략할 수 없음/);
  assert.match(s.text('basis'), /사업결합으로 취득한 영업권이므로 징후와 관계없이/);
});

test('예산 미달은 유의적일 때만이라고 적고, 표에 없는 배당금 징후를 결과 옆에 알린다', () => {
  const s = page();
  assert.match(s.text('checks'), /유의적으로 미달실제 순현금흐름이나 영업손익이 예산보다 유의적으로 나쁨/);
  assert.match(s.document.querySelector('.manual').textContent, /배당금과 관련된 징후는 이 표에 없습니다/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('approval-authority-matrix'));
const view = (p, v) => p.document.querySelector(`[data-view="${v}"]`).click();
const lim = (p, i, v) => { const e = p.document.querySelector(`[data-lim="${i}"]`); e.value = v; e.dispatch('input'); };
const pick = (p, sel, v) => { const e = p.document.querySelector(sel); e.value = v; e.dispatch('input'); };

test('개정 후 처음 데이터는 경고 4건', () => {
  // 구매 5억 초과: 대표이사 두 번(중복) / 계약 3구간: 1단계 빈칸(미지정)
  // 지출 1구간: 담당자가 자기 기안 승인(본인) / 지출 3구간: 대표이사 1명(단독)
  const p = page(); assert.equal(p.text('big'), '4건');
  assert.match(p.text('sub'), /미지정 1동일인 중복 1본인 승인 1단독 승인 1직급 역전 0/);
});
test('개정 전은 12건', () => {
  // 구매: 2구간 단독, 3구간 중복·단독 = 3 / 계약: 1구간 본인, 2구간 본인·단독, 3구간 미지정 = 4
  // 지출: 1구간 본인, 2·3·4구간 단독, 4구간 재무책임자가 3구간 대표이사보다 아래(역전) = 5
  const p = page(); view(p, 'before'); assert.equal(p.text('big'), '12건');
  assert.match(p.text('sub'), /미지정 1동일인 중복 1본인 승인 3단독 승인 6직급 역전 1/);
});
test('단독 승인 상한은 구간 상한과 같을 때까지 허용', () => {
  // 지출 3구간 상한 50,000만원. 상한 50,000이면 허용, 49,999면 걸린다
  const p = page(); p.set('sole', '50,000'); assert.match(p.text('sub'), /단독 승인 0/);
  p.set('sole', '49,999'); assert.match(p.text('sub'), /단독 승인 1/);
});
test('잘못된 상한은 이유를 적고 그 점검을 뺀다', () => {
  for (const bad of ['1,00', '1만2천', '-1', '']) {
    const p = page(); p.set('sole', bad); assert.match(p.text('msg'), /단독 승인은 점검하지 않습니다/, bad); assert.match(p.text('sub'), /단독 승인 0/);
  }
  const p = page(); lim(p, 1, '1,000'); assert.match(p.text('msg'), /2구간 상한: 앞 구간 상한보다 커야 합니다/);
});
test('겸직이면 두 역할을 한 사람으로 센다', () => {
  // 개정 후 부문장=재무책임자: 구매 3구간이 같은 사람 → 중복 1 추가, 5천만~5억이라 단독도 1 추가
  // 계약 2구간(부문장, 재무책임자) 중복 1, 단독 1 추가. 합 4 + 4 = 8
  const p = page(); p.set('pa', '부문장'); p.set('pb', '재무책임자'); assert.equal(p.text('big'), '8건');
});
test('전후 비교는 옮겨진 금액을 알린다', () => {
  // 3구간 상한 3억 → 5억. 3억 초과 5억 이하가 4구간에서 3구간으로
  const p = page(); view(p, 'cmp');
  assert.match(p.text('rule'), /3억원 초과 5억원 이하 금액은 4구간에서 3구간으로/);
});
test('업무 이름의 태그는 실행되지 않고 한계를 결과 옆에 적는다', () => {
  const p = page(); pick(p, '[data-name="1"]', '<img src=x>'); view(p, 'cmp');
  assert.equal(p.document.querySelectorAll('img').length, 0); assert.match(p.document.querySelector('.notes').textContent, /놓칠 수 있으니 사람이 확인/);
});

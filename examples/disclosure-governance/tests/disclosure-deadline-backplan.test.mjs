import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (today = '2026-12-24', o = {}) => {
  const p = open(curated('disclosure-deadline-backplan')); p.win.__TODAY__ = today; p.check('skip', true);
  for (const k in o) p.set(k, o[k]); return p;
};
const kind = (p, v) => { const r = p.document.querySelector(`input[value="${v}"]`); r.checked = true; r.dispatch('change'); };
const days = (p, i, v) => { const e = p.document.querySelector(`[data-step="${i}"]`); e.value = v; e.dispatch('input'); };
const cell = (p, i, c) => p.document.querySelector(`#rows tr[data-i="${i}"]`).querySelector(`[data-c="${c}"]`).textContent;
const k = (p, key) => p.document.querySelector(`[data-k="${key}"]`).textContent;

test('사업보고서 처음 일정을 영업일로 거꾸로 센다', () => {
  // 제출 3/31(수). 작성 6영업일: 3/30, 29, 26, 25, 24, 23 → 시작 3/23
  // 이사회 3영업일은 3/22(월), 19, 18 → 시작 3/18
  const p = page();
  assert.equal(cell(p, 5, 'end'), '2027.03.31 (수)'); assert.equal(cell(p, 4, 'start'), '2027.03.23 (화)');
  assert.equal(cell(p, 3, 'end'), '2027.03.22 (월)'); assert.equal(cell(p, 3, 'start'), '2027.03.18 (목)');
});
test('어린이날·노동절 대체·주말이 이어지면 계속 당긴다', () => {
  // 분기보고서, 기준일 2027-05-06(목). 작성 마감은 5/5(어린이날)라 5/4(화)
  // 3영업일: 5/4, (5/3 노동절 대체, 5/2 일, 5/1 토 건너뜀) 4/30(금), 4/29(목). 이사회 보고는 4/28(수)
  const p = page(); kind(p, 'quarter'); p.set('anchor', '2027-05-06');
  assert.match(cell(p, 4, 'end'), /^2027\.05\.04 \(화\)05\.05 수 어린이날 → 당김$/);
  assert.equal(cell(p, 4, 'start'), '2027.04.29 (목)'); assert.equal(cell(p, 3, 'end'), '2027.04.28 (수)');
});
test('휴일 기준일은 연도를 넘어 당긴다', () => {
  // 2027-01-01(금, 휴일) → 2026-12-31(목). 작성 6영업일은 12/30, 29, 28, (27 일, 26 토, 25 성탄절) 24, 23, 22
  const p = page('2026-12-01', { anchor: '2027-01-01' });
  assert.equal(cell(p, 5, 'end'), '2026.12.31 (목)'); assert.equal(cell(p, 4, 'start'), '2026.12.22 (화)');
  assert.match(k(p, 'anchor-note'), /휴일이라 2026\.12\.31/);
});
test('윤년 2월 29일과 공휴일 미확인 연도', () => {
  // 건너뛰기를 끄면 2028-03-01 전날은 2028-02-29. 켜면 2028년 목록이 없다고 알린다
  const p = page('2028-02-01', { anchor: '2028-03-01' });
  assert.match(p.text('cover'), /^공휴일 미확인 연도: 2028년은/);
  p.check('skip', false); assert.equal(cell(p, 4, 'end'), '2028.02.29 (화)'); assert.equal(p.$('cover').hidden, true);
});
test('기한 당일은 D-day, 다음 날은 지남', () => {
  assert.equal(k(page('2027-03-31'), 'next-d'), 'D-day');
  assert.equal(k(page('2027-04-01'), 'next-d'), '모든 단계 마감 지남');
});
test('잘못된 소요일은 결과를 지우고 이유를 적는다', () => {
  for (const bad of ['', '0', '-3', '1.5', '121', '3일']) {
    const p = page(); days(p, 1, bad);
    assert.equal(k(p, 'next-d'), '소요일 확인 필요', bad); assert.match(p.text('problem'), /연결·주석 내부 검토/);
    assert.equal(cell(p, 5, 'end'), '—'); assert.equal(p.$('btn-csv').disabled, true);
  }
});
test('CSV의 글자 칸은 수식이 되지 않는다', () => {
  const p = open(curated('disclosure-deadline-backplan'), [["['결산 자료 취합', 10]", "['=1+1', 10]"]]);
  p.click('btn-csv');
  assert.match(p.blobs[0], /\r\n1,'=1\+1,10영업일,/);
});

test('법정기한은 휴일이면 다음 근무일로 밀린다', () => {
  // 45일: 3/31→5/15, 6/30→8/14, 9/30→11/14. 90일: 12/31→3/31
  // 2026: 3/31 화, 5/15 금, 8/14 금은 그대로. 11/14 토 → 11/16 월
  // 2027: 3/31 수 그대로. 5/15 토 → 5/17 월. 8/14 토, 15 일, 16 광복절 대체 → 8/17 화. 11/14 일 → 11/15 월
  const li = (p) => p.document.querySelectorAll('#legal li').map((e) => e.textContent), p = page();
  assert.deepEqual(li(p), [
    '2025년 사업보고서 2026.03.31 (화)', '2026년 1분기보고서 2026.05.15 (금)', '2026년 반기보고서 2026.08.14 (금)', '2026년 3분기보고서 2026.11.16 (월) ← 2026.11.14 (토)',
    '2026년 사업보고서 2027.03.31 (수)', '2027년 1분기보고서 2027.05.17 (월) ← 2027.05.15 (토)', '2027년 반기보고서 2027.08.17 (화) ← 2027.08.14 (토)', '2027년 3분기보고서 2027.11.15 (월) ← 2027.11.14 (일)']);
});

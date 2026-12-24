import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('rail-freight-by-commodity');
// 13개월 2025-01 ~ 2026-01. 첫 달과 마지막 달만 비교에 쓴다. 단위 천 톤
const s13 = (a, b, fill = 100) => [a, ...Array(11).fill(fill), b];
const mk = () => ({ start: '2025-01',
  items: [{ name: '컨테이너', vol: s13(200, 260) }, { name: '석탄', vol: s13(100, 80) }],
  container: { item: '컨테이너', teu: s13(20000, 25000), trains: s13(400, 400) },
  sharePeriod: ['2025년', '2024년'],
  hubs: [{ name: '갑역', share: [10, 12], vol: { 컨테이너: [130, 100], 석탄: [20, 40] } }, { name: '을역', share: [50, 45], vol: { 석탄: [40, 20] } }],
  routes: [{ name: '갑역–을역', share: [30, 30], vol: { 컨테이너: [50, 50] } }] });
const rows = (s) => s.$('rows').children.map((r) => r.children.map((c) => c.textContent));

test('정상: 합계, 증감, 비중, 열차당 화물', () => {
  const s = open(F, { edit: mk });
  assert.equal(s.text('hero'), '34.0만 톤');                       // 260+80 = 340천 톤
  // 340-300 = +40천 톤 = +4.0만 톤, 40/300 = 13.3%. 40,000톤 ÷ 25 = 1,600대
  assert.match(s.text('why'), /\+4\.0만 톤\(\+13\.3%\)\. 컨테이너가 \+6\.0만 톤, 석탄이 −2\.0만 톤.*1,600대분/);
  assert.match(s.text('kpi'), /2\.50 만 TEU전년 2\.00 \+25\.0%/);
  assert.match(s.text('kpi'), /650 톤전년 500 \+30\.0%/);          // 260,000/400, 200,000/400
  assert.match(s.text('line'), /컨테이너26\.0만 톤비중 76\.5%\+6\.0/); // 260/340
});
test('순위 표: 거점 + 그 밖의 = 합계', () => {
  const s = open(F, { edit: mk });
  // 갑 150 (전년 140 → +7.1%), 을 40 (20 → +100%), 그 밖 340-190 = 150 (300-160 = 140 → +7.1%)
  assert.deepEqual(rows(s), [
    ['1', '갑역', '15.0', '+7.1%', '10.0% −2.0%p'],
    ['2', '을역', '4.0', '+100.0%', '50.0% +5.0%p'],
    ['', '그 밖의 거점', '15.0', '+7.1%', '—']]);
  assert.match(s.text('foot'), /합계34\.0\+13\.3%/);
  s.document.querySelectorAll('.st')[2].click();                  // 석탄만: 을 40, 갑 20, 그 밖 20
  assert.deepEqual(rows(s).map((r) => [r[1], r[2]]), [['을역', '4.0'], ['갑역', '2.0'], ['그 밖의 거점', '2.0']]);
});
test('경계: 거점 합이 전체보다 크면 알린다', () => {
  const s = open(F, { edit: () => { const d = mk(); d.hubs[0].vol.컨테이너 = [400, 100]; return d; } });
  assert.match(s.text('rwarn'), /거점별 합이 전체 합계보다 큽니다/);
});
test('경계: 전년 0, 운행 0회', () => {
  const s = open(F, { edit: () => { const d = mk(); d.items.forEach((m) => { m.vol[0] = 0; }); d.hubs.forEach((h) => Object.values(h.vol).forEach((v) => { v[1] = 0; })); d.container.trains[12] = 0; return d; } });
  assert.match(s.text('why'), /\(비교 불가\)/);
  assert.match(s.text('kpi'), /컨테이너 화물—전년 0 비교 불가/);
});
test('화살표로 옮기면 그 달 값이 나오고 연도를 넘긴다', () => {
  const s = open(F, { edit: mk });
  assert.match(s.text('read'), /^2026년 1월 34\.0 만 톤, 전년 같은 달 30\.0 만 톤 \+13\.3%/);
  s.$('trend').dispatch('keydown', { key: 'ArrowLeft' });
  assert.match(s.text('read'), /^2025년 12월 20\.0 만 톤, 전년 자료 없음/);
});
test('DATA: 시작 달과 품목을 바꾸면 문구가 따라온다', () => {
  let s = open(F, { edit: () => { const d = mk(); d.start = '2030-03'; d.items.push({ name: '쌀', vol: s13(1000, 0) }); return d; } });
  assert.match(s.text('basis'), /2031년 3월 기준, 2030년 3월과 비교/);
  assert.match(s.text('why'), /쌀이 −100\.0만 톤/);
  s = open(F, { edit: () => { const d = mk(); d.hubs[0].vol.밀 = [1, 1]; return d; } });
  assert.match(s.text('dataErr'), /품목 "밀".*items에 없습니다/);
});

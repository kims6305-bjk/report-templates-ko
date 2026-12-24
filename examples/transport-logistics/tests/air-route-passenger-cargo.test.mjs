import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const F = curated('air-route-passenger-cargo');
// 3개 연도(2023~2025), 기준 연도 2023. 연간 여객: 국내 100→100→150, 갑 200→300→250, 을 100→100→200
const mk = () => ({ startYear: 2023, baseYear: 2023, routes: [
  { name: '국내선', pax: [[50, 50], [40, 60], [70, 80]], cargo: [[1, 1], [1, 1], [1, 1.5]] },
  { name: '갑지역', pax: [[100, 100], [150, 150], [125, 125]], cargo: [[2, 2], [3, 3], [2, 2]] },
  { name: '을지역', pax: [[50, 50], [50, 50], [100, 100]], cargo: [[1, 1], [1, 1], [1, 2]] }] });
const cells = (s, i) => s.$('board').children[i].children.map((c) => c.textContent);

test('정상: 연간 합계, 전년비, 가장 큰 증가 노선, 비중', () => {
  const s = open(F, { edit: mk });
  assert.equal(s.text('big'), '600만명');                         // 150+250+200
  assert.match(s.text('bigYoy'), /▲ 20\.0% 전년 동기 500만 명/);   // 600/500
  assert.match(s.text('say'), /100만 명 늘었고, 증가 폭은 을지역이 100만 명으로 가장 큽니다/); // +50, -50, +100
  // 화물: 2.5+4+3 = 9.5, 전년 2+6+2 = 10 → -5.0%
  assert.match(s.text('facts'), /화물량9\.5만 톤▼ 5\.0%/);
  // 국제선 450/600 = 75.0%, 전년 400/500 = 80.0% → -5.0%p. 2023년 400 대비 150.0%
  assert.match(s.text('facts'), /국제선 여객 비중75\.0%▼ 5\.0%p.*2023년 동기 대비 여객150\.0%/);
  assert.match(s.text('mix'), /국내 25\.0%, 국제 75\.0%/);
});
test('반기를 고르면 같은 반기끼리 비교한다', () => {
  const s = open(F, { edit: mk });
  s.$('per').children[1].click();                                 // 상반기 70+125+100 = 295, 전년 40+150+50 = 240 → 22.9%
  assert.match(s.text('big'), /^295만명/);
  assert.match(s.text('bigYoy'), /▲ 22\.9% 전년 동기 240만/);
});
test('경계: 잘못된 입력은 이유를 적고 직전 값을 쓴다', () => {
  const s = open(F, { edit: mk });
  for (const [bad, why] of [['1만2천', '0 이상 숫자만'], ['', '빈칸'], ['-5', '0 이상 숫자만'], ['1,2', '0 이상 숫자만'], ['1 2', '0 이상 숫자만'], ['150%', '0 이상 숫자만'], ['1.5', '정수로'], ['100000', '99,999 이하로']]) {
    s.set('c_0p0', bad);
    assert.match(s.text('ec_0p0'), new RegExp(why + '.*직전 값 70 사용'), bad);
    assert.equal(s.$('c_0p0').getAttribute('aria-invalid'), 'true');
    assert.equal(s.text('big'), '600만명');
  }
  s.set('c_0p0', '1,070');                                        // 70 → 1,070, 합 1,600
  assert.equal(s.text('ec_0p0'), '');
  assert.equal(s.text('big'), '1,600만명');
  assert.match(s.text('tag'), /직접 입력 1칸/);
  s.click('reset');
  assert.equal(s.text('big'), '600만명');
});
test('경계: 전년 0이면 비율을 내지 않고, 1억 넘김을 억·만으로 적는다', () => {
  const s = open(F, { edit: () => { const d = mk(); d.routes[2].pax[1] = [0, 0]; d.routes[1].pax[2] = [9000, 1200]; return d; } });
  assert.match(cells(s, 3)[1], /^200전년 0$/);
  assert.equal(s.text('big'), '1억 550만명');                      // 150+10200+200 = 10,550만
  assert.match(cells(s, 2)[1], /10배\+/);                         // 300 → 10,200 = 34배
});
test('DATA: 이름과 기준 연도를 바꾸면 문구가 따라오고, 태그는 글자로 보인다', () => {
  const s = open(F, { edit: () => { const d = mk(); d.baseYear = 2024; d.routes[2].name = '<b>x</b>'; return d; } });
  assert.match(s.text('facts'), /2024년 동기 대비 여객120\.0%/);   // 600/500
  assert.equal(s.$('year').options.length, 1);
  assert.equal(cells(s, 3)[0], '<b>x</b>');
  assert.match(open(F, { edit: (d) => { d.routes[0].pax[0][0] = 1.5; } }).text('dataErr'), /정수로 넣으세요/);
});

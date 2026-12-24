import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';

const F = curated('heat-rain-region-compare');
const y = (v) => Array(12).fill(v);
const site = (o) => ({ id: 'a', name: '갑', heat: [10, 20, 16], tropical: [1, 2, 3], temp: [10, 11, 12], typhoon: [0, 1, 2],
  rain: [y(10), y(20), [0, 0, 0, 0, 0, 100, 100, 100, 0, 0, 0, 0]], ...o });
const small = (...s) => ({ data: () => ({ years: [2023, 2024, 2025], sites: s }) });

test('정상: 평균 대비 차이와 월별 표 합계', () => {
  const p = open(F, small(site()));
  // 폭염 비교 평균 (10+20)/2 = 15.0, 16-15 = +1
  assert.equal(p.text('kHeat'), '16');
  assert.match(p.text('kHeatD'), /▲ \+1일 2023–2024년 평균 15\.0일 대비/);
  // 2025년 합계 100*3 = 300mm, 6–8월 300/300 = 100%
  assert.match(p.text('capMon'), /6–8월에 300mm로 연간 300mm의 100%\. 최다 6·7·8월 100mm/);
  // 월평균: 1월 (10+20+0)/3 = 10.0, 6월 (10+20+100)/3 = 43.333 → 43.3
  // 합계는 보이는 값의 합 10.0*9 + 43.3*3 = 219.9 (따로 반올림한 220.0이 아니다), 차이 300-219.9 = +80.1
  assert.match(p.text('tbMon'), /합계300219\.9\+80\.1/);
});
test('경계: 폭염 최다가 같은 해가 둘이면 둘 다 적고, 줄면 강조색을 빼고, 강수 0이면 비중을 내지 않는다', () => {
  const p = open(F, small(site({ heat: [20, 10, 20], rain: [y(0), y(0), y(0)] })));
  assert.match(p.text('capYear'), /3년 중 폭염 최다는 2023·2025년\(20일\)/);
  assert.match(p.text('capMon'), /연간 강수량이 0mm라/);
  const q = open(F, small(site({ heat: [20, 20, 10] })));
  assert.match(q.text('kHeatD'), /▼ −10일/);
  assert.equal(q.$('kHeatD').querySelectorAll('.up').length, 0);
});
test('경계: 모든 지점 폭염이 0이어도 막대 폭이 숫자다', () => {
  const p = open(F, small(site({ heat: [0, 0, 0], tropical: [0, 0, 0] })));
  assert.doesNotMatch(p.document.body.innerHTML.replace(/<script[\s\S]*/, ''), /NaN|Infinity/);
});
test('DATA를 바꾸면 연도·지점·순위가 따라오고 이름의 태그는 실행되지 않는다', () => {
  const p = open(F, small(site(), site({ id: 'b', name: '<img src=x>', heat: [1, 1, 40] })));
  assert.equal(p.text('yrSpan'), '2023–2025년');
  assert.match(p.text('tbCmp'), /<img src=x>403갑163/); // 40일이 16일보다 위. 이름, 폭염, 열대야
  assert.equal(p.document.querySelectorAll('img').length, 0);
  p.$('tbCmp').querySelectorAll('button')[0].click();
  assert.equal(p.text('kHeat'), '40');
});
test('법령 대조: 태풍은 지점별 자체 기준, 열대야는 18:01~익일 09:00', () => {
  const t = open(F, small(site())).document.body.textContent;
  assert.match(t, /이 화면의 자체 기준: 그 지점에 태풍특보가 발효된 태풍 수\. 기상청의 ‘영향 태풍’은 우리나라에 태풍특보가 발효된 태풍을 전국 단위로/);
  assert.match(t, /당일 18:01~익일 09:00/);
});
test('좌표: 단위와 눈금, 막대 위 두 값이 떨어져 있다', () => {
  for (const w of [350, 1100]) {
    const p = open(F, small(site({ heat: [10, 20, 30], tropical: [1, 2, 30] })));
    for (const id of ['chYear', 'chMon']) p.$(id).parentNode.clientWidth = w;
    p.$('seg').querySelector('button').click();
    for (const id of ['chYear', 'chMon']) {
      const s = p.$(id);
      assert.equal(+s.attrs.viewBox.split(' ')[2], w);
      const top = Math.min(...s.querySelectorAll('.ax').map((e) => +e.attrs.y)), unit = +s.querySelector('.axt').attrs.y;
      assert.ok(top - unit >= 20, `${id} ${top - unit}`); // 12px 글자 두 줄 사이에 8px 이상
      assert.ok(unit >= 11); // 위로 잘리지 않음
    }
    // 두 값이 같은 높이(30일)일 때: 왼쪽 글자는 끝, 오른쪽 글자는 시작이 기준이라 간격은 x의 차
    const [a, b] = p.$('chYear').querySelectorAll('.vl');
    assert.equal(a.attrs.y, b.attrs.y);
    assert.deepEqual([a.attrs['text-anchor'], b.attrs['text-anchor']], ['end', 'start']);
    assert.ok(b.attrs.x - a.attrs.x >= 6);
    assert.ok(+b.attrs.x + 15 <= w); // 두 자리 숫자 약 15px
  }
});

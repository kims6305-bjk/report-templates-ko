// 그래프 좌표 검사: 모든 화면을 여러 폭·여러 상태로 열어 글자끼리, 글자와 선이 겹치지 않고 선이 맨 위 눈금에 닿지 않는지 본다.
// 폭은 390px 화면의 상자(약 318~366px)부터 1440px 화면의 상자(약 1100px)까지다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { open, curated, parseHtml } from './dom.mjs';
import { problems, topGap, eachState } from './geom.mjs';

const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
test('검사 도구가 겹침을 실제로 잡는다', () => {
  const svg = (inner) => parseHtml('<svg viewBox="0 0 200 100">' + inner + '</svg>').querySelector('svg');
  // 12px 숫자 4자는 폭 약 30, 높이 10.8: (50,50)에 두면 x 50~80, y 40~51
  assert.deepEqual(problems(svg('<text x="50" y="50">1234</text><path d="M0 45L200 45" fill="none"/>')), ['선과 글자: 1234']);
  assert.deepEqual(problems(svg('<text x="50" y="50">1234</text><text x="75" y="50">5</text>')), ['글자끼리: 1234 / 5']);
  assert.deepEqual(problems(svg('<text x="190" y="50">1234</text>')), ['그림 밖: 1234']);
  assert.deepEqual(problems(svg('<text x="50" y="50">1234</text><path d="M0 60L200 60" fill="none"/>')), []);
  assert.equal(topGap(svg('<line x1="0" x2="200" y1="20" y2="20"/><path d="M0 60L200 20" fill="none"/>')), 0);
});
for (const slug of slugs) test(slug + ': 그래프 글자·선이 겹치거나 축 위끝에 닿지 않는다', () => {
  let n = 0;
  for (const width of [318, 366, 520, 720, 1100]) {
    const s = open(curated(slug), null, width);
    eachState(s, (state) => {
      for (const g of s.document.querySelectorAll('svg')) {
        if (!g.querySelector('text')) continue;
        n++;
        const at = `${width}px ${state} ${g.parentNode.id}`;
        assert.deepEqual(problems(g), [], at);
        assert.ok(topGap(g) >= 3, at + ': 위 여유 ' + topGap(g));
      }
    });
  }
  assert.ok(n > 10, '검사한 그래프 ' + n);
});

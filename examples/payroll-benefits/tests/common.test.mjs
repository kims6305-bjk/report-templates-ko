// 모든 화면에 공통인 규칙. curated/와 manifest.json만 읽는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'));
const slugs = readdirSync(new URL('curated/', root)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];
// 화면에서 실제로 겹쳐 쓰는 글자색/바탕색 변수
const PAIRS = {
  'jeonse-wolse-conversion': 'ink-3/bg ink-3/paper ink-3/accent-soft accent/paper accent/accent-soft paper/accent warn/paper ink/bar',
  'ordinary-wage-inclusion-check': 'ink-3/bg ink-3/paper accent/bg accent/accent-soft ink-2/bg',
  'stock-option-expense-diluted-eps': 'muted/bg muted/paper accent/bg accent/accent-soft bad/bg',
  'welfare-points-expiry-planner': 'ink-3/bg ink-3/panel accent/bg accent/accent-soft ink-2/bg',
  'employer-social-insurance-cost': 'sub/bg sub/cell sub/acc-soft acc/acc-soft sheet/acc bad/bg',
  'employee-loan-tuition-limit': 'muted/paper muted/step muted/sheet accent/sheet on-accent/accent bad/step',
  'dc-pension-contribution-check': 'sub/desk sub/paper sub/band sub/bad-wash bad/bad-wash pine/band pine-ink/pine',
  'minimum-wage-inclusion-check': 'ink2/bg ink2/field bad/bg good/bg bg/seg2',
};
const lum = (h) => {
  const x = h.length === 4 ? [...h.slice(1)].map((c) => c + c).join('') : h.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

test('manifest와 curated가 1:1이고 값이 정해진 목록 안에 있다', () => {
  assert.ok(slugs.length > 0);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), slugs);
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, manifest.length);
  for (const m of manifest) {
    assert.ok(TOPICS.includes(m.topic) && SHAPES.includes(m.shape), m.slug);
    assert.ok(m.title && m.description && m.fixed.length, m.slug);
    for (const c of m.law_constants) {
      assert.ok(c.name && c.value && c.basis, m.slug);
      assert.ok(['맞음', '미확인', '수정함', '가정'].includes(c.verdict), c.name); // '틀림'을 고치지 않고 남기지 않는다
      assert.equal(c.checked_at, '2026-12-24', c.name);
      assert.match(c.source_url, /^https:\/\//, c.name);
    }
    assert.match(readFileSync(curated(m.slug), 'utf8'), new RegExp(`<title>${m.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</title>`));
  }
});
for (const slug of slugs) {
  test('공통 규칙: ' + slug, () => {
    const html = readFileSync(curated(slug), 'utf8');
    assert.doesNotMatch(html, /https?:\/\/|<link|<img|<iframe|\ssrc=|@import|url\(|fetch\(|XMLHttpRequest|WebSocket|sendBeacon/);
    for (const m of html.matchAll(/font-size(?::|=")([\d.]+)(px|")/g)) assert.ok(+m[1] >= 12, m[0]);
    const vars = Object.fromEntries([...html.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})/g)].map((m) => [m[1], m[2]]).reverse());
    for (const pair of PAIRS[slug].split(' ')) {
      const [a, b] = pair.split('/').map((v) => lum(vars[v]));
      const c = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(c >= 4.5, `${pair} ${c.toFixed(2)}`);
    }
    const p = open(curated(slug));
    assert.match(p.document.querySelector('.fake').textContent, /^가상 데이터/);
    const body = p.document.querySelector('.fake').parentNode.textContent;
    if (manifest.find((m) => m.slug === slug).law_constants.length) assert.match(body, /2026-12-24\s*기준, 신고 전 원문 확인/);
    const labels = new Set(p.document.querySelectorAll('label').map((l) => l.getAttribute('for')));
    for (const e of p.document.querySelectorAll('input,select')) assert.ok(e.getAttribute('aria-label') || labels.has(e.id) || e.closest('label'), slug + ' 이름표 없음: ' + e.outerHTML);
    for (const e of p.document.querySelectorAll('button')) assert.ok(e.textContent.trim() || e.getAttribute('aria-label'));
  });
}

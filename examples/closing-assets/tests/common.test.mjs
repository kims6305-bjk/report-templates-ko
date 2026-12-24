// 모든 화면에 공통인 정적 검사. 실제 렌더링은 보지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';

const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();
const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

// 글자색 변수, 배경색 변수
const PAIRS = {
  'lease-liability-yearly-split': 'ink-2/paper ink-3/paper ink-3/sheet ink-3/accent-soft ink-2/head accent/sheet accent/accent-soft accent-ink/accent bad/sheet good/sheet',
  'value-in-use-dcf': 'ink-2/stone ink-3/stone ink-3/panel ink-3/teal-soft teal/panel warn/warn-soft warn/panel warn/stone warn/teal-soft',
  'borrowing-cost-capitalization': 'ink-2/bg ink-3/bg ink-3/surface ink-3/line-2 ink-2/line-2 acc/bg bad/bg good/bg',
  'fair-value-input-sensitivity': 'sub/bg sub/paper accent/bg bad/bg ink/u2 ink/d2 on/u3 on/u4 on/d3 on/d4',
  'depreciation-disposal-gain': 'ink-2/paper ink-3/paper ink-3/sheet ink-3/rule-soft ink-3/accent-soft accent/accent-soft gain/paper loss/paper loss/sheet field/accent',
  'fixed-asset-depreciation-ledger': 'muted/paper muted/surface accent/paper danger/paper ink/sand text/accent-tint muted/accent-tint',
  'impairment-indicator-review': 'mute/bg mute/hi bad/bg bad/hi field/ink field/acc',
  'revaluation-model-simulator': 'ink-2/bg ink-3/bg ink-3/tint ink-2/acc-soft acc/bg acc/acc-soft bad/bg bad/acc-soft good/bg',
};
const lum = (h) => {
  const x = h.length === 4 ? [...h.slice(1)].map((c) => c + c) : h.slice(1).match(/../g);
  const [r, g, b] = x.map((c) => parseInt(c, 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('명암비 계산 자체 확인: 검정/흰색 21, #767676/흰색 4.54', () => {
  assert.equal(Math.round(contrast('#000000', '#fff')), 21);
  assert.equal(contrast('#767676', '#ffffff').toFixed(2), '4.54');
});

test('화면 8개, manifest와 1:1', () => {
  assert.equal(slugs.length, 8);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), slugs);
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, 8);
  for (const m of manifest) {
    assert.match(m.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(TOPICS.includes(m.topic) && SHAPES.includes(m.shape), m.slug);
    assert.ok(m.title && m.description && m.fixed.length > 0, m.slug);
    assert.ok(m.law_constants.length > 0 && m.law_constants.every((c) => c.name && c.value && c.basis), m.slug);
    for (const c of m.law_constants) {
      assert.ok(['맞음', '틀림', '미확인', '수정함', '가정'].includes(c.verdict), c.name);
      assert.equal(c.checked_at, '2026-12-24', c.name);
      assert.match(c.source_url, /^https:\/\/\S+$/, c.name);
    }
  }
});

for (const slug of slugs) {
  const html = readFileSync(curated(slug), 'utf8');
  test(`${slug}: 외부 요청 없음, 가상 데이터·원문 확인 표시`, () => {
    assert.doesNotMatch(html, /https?:\/\/|<link|<iframe|\ssrc=|@import|url\(|\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/);
    const s = open(curated(slug), { now: '2026-12-24T12:00:00' });
    const body = s.document.body.textContent;
    assert.ok(body.indexOf('가상 데이터') >= 0 && body.indexOf('가상 데이터') < 200, '위쪽에 있어야 한다');
    assert.match(body, /2026-12-24 기준, 신고 전 원문 확인/);
    // 원문으로 확인하지 못한 항목이 있으면 화면에도 그렇게 적혀 있다
    if (manifest.find((m) => m.slug === slug).law_constants.some((c) => c.verdict === '미확인')) assert.match(body, /원문으로 확인하지 못한/);
    // 처음 연 화면에 깨진 값이 없다
    s.document.querySelectorAll('script').forEach((x) => x.remove());
    assert.doesNotMatch(s.document.body.textContent, /NaN|undefined|Infinity/);
  });
  test(`${slug}: 글자 12px 이상, 넓은 표 상자, grid minmax`, () => {
    const sizes = [...html.matchAll(/font(?:-size)?\s*[:=]\s*"?(?:\d{3} )?(?:clamp\()?(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
    assert.ok(sizes.length > 5);
    assert.ok(Math.min(...sizes) >= 12, '최소 ' + Math.min(...sizes));
    for (const r of html.match(/\{[^{}]*overflow-x:auto[^{}]*\}/g) || []) assert.match(r, /position:relative/);
    for (const r of html.match(/grid-template-columns:[^;}]*/g) || []) assert.doesNotMatch(r.replace(/minmax\([^)]*\)/g, ''), /\dfr/, r);
    assert.match(html, /<meta name="viewport"/);
  });
  test(`${slug}: 명암비 4.5 이상`, () => {
    const vars = Object.fromEntries([...html.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})/g)].map((m) => [m[1], m[2]]));
    for (const p of PAIRS[slug].split(' ')) {
      const [f, b] = p.split('/');
      assert.ok(vars[f] && vars[b], p);
      const c = contrast(vars[f], vars[b]);
      assert.ok(c >= 4.5, `${p} ${c.toFixed(2)}`);
    }
  });
  test(`${slug}: 입력칸과 버튼에 이름`, () => {
    const d = open(curated(slug), { now: '2026-12-24T12:00:00' }).document;
    const all = d.querySelectorAll('input,select,textarea,button');
    assert.ok(all.length > 0);
    for (const e of all) {
      const ok = e.getAttribute('aria-label') || (e.tagName === 'BUTTON' ? e.textContent.trim() : e.closest('label') || (e.id && d.querySelector(`label[for=${e.id}]`)));
      assert.ok(ok, e.outerHTML.slice(0, 120));
    }
  });
}

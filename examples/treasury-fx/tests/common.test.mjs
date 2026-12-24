// 모든 화면이 지켜야 하는 것. 화면별 계산은 각 <slug>.test.mjs가 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));

test('manifest와 curated가 1:1', () => {
  assert.ok(slugs.length > 0);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), slugs.sort());
});

for (const slug of slugs) test('공통 규칙: ' + slug, () => {
  const html = readFileSync(curated(slug), 'utf8'), p = open(curated(slug));
  // 외부 요청 0 (SVG 이름공간 주소는 요청이 아니다)
  assert.doesNotMatch(html.replaceAll('http://www.w3.org/2000/svg', ''), /https?:|@import|url\(|fetch\(|XMLHttpRequest|WebSocket|sendBeacon|<link|<img|<iframe/);
  const badge = p.document.querySelector('.vdata').querySelector('b');
  assert.equal(badge.textContent, '가상 데이터');
  assert.ok(html.indexOf('class="vdata"') < html.indexOf('<h1'), '표시가 제목보다 위');
  // 12px 미만 글자
  const sizes = [...html.matchAll(/font-size['"]?\s*[:=]\s*['"]?([\d.]+)(?=px|['",}])/g), ...html.matchAll(/font:[^;}]*?([\d.]+)px/g)].map((m) => +m[1]);
  assert.ok(sizes.length > 0);
  assert.deepEqual(sizes.filter((s) => s < 12), []);
  // 가로 스크롤 상자는 position:relative, 폭을 1fr로만 준 grid 없음
  for (const r of html.matchAll(/([^{}]+)\{([^{}]*overflow-x:auto[^{}]*)\}/g)) assert.match(r[2], /position:relative/, r[1]);
  for (const r of html.matchAll(/grid-template-columns:([^;}]+)/g)) assert.doesNotMatch(r[1].replace(/minmax\([^)]*\)/g, ''), /[\d.]fr/, r[1]);
  // 이름표
  const labels = new Set(p.document.querySelectorAll('label').map((l) => l.getAttribute('for')));
  const all = ['input', 'select', 'button'].flatMap((t) => p.document.querySelectorAll(t));
  assert.ok(all.length > 0);
  for (const e of all) assert.ok(e.getAttribute('aria-label') || labels.has(e.id) || (e.closest('label')?.textContent || '').trim() || (e.tagName === 'BUTTON' && e.textContent.trim()), e.outerHTML);
  const m = manifest.find((x) => x.slug === slug);
  if (m.law_constants.length) assert.match(html, /2026-12-24 기준, 신고 전 원문 확인/);
});

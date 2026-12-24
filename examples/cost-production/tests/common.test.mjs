// 모든 화면에 공통인 검사. curated/, manifest.json만 읽는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

test('manifest와 curated가 1:1이고 항목이 채워져 있다', () => {
  assert.ok(slugs.length > 0);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), slugs);
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, manifest.length);
  for (const m of manifest) {
    assert.match(m.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(TOPICS.includes(m.topic), m.topic);
    assert.ok(SHAPES.includes(m.shape), m.shape);
    assert.ok(m.description && m.fixed.length > 0);
    m.law_constants.forEach((c) => assert.ok(c.name && c.value && c.basis));
    for (const c of m.law_constants) {
      assert.ok(['맞음', '수정함', '미확인', '가정'].includes(c.verdict), c.name);
      assert.equal(c.checked_at, '2026-12-24');
      assert.match(c.source_url, /^https:\/\//);
    }
    assert.equal(open(curated(m.slug)).document.querySelector('title').textContent, m.title);
  }
});

for (const slug of slugs) {
  test(`${slug}: 외부 요청 0, 가상 데이터 표시, 글자 12px 이상`, () => {
    const h = readFileSync(curated(slug), 'utf8');
    const urls = (h.match(/https?:\/\/[^\s"'<>)]+/g) || []).filter((u) => u !== 'http://www.w3.org/2000/svg');
    assert.deepEqual(urls, []);
    assert.doesNotMatch(h, /<(?:link|iframe|img)\b|@import|\burl\(|\bfetch\(|XMLHttpRequest|sendBeacon/);
    const sizes = [...h.matchAll(/font(?:-size)?:[^;}"]*?(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
    assert.ok(sizes.length > 0 && Math.min(...sizes) >= 12, String(Math.min(...sizes)));
    const p = open(curated(slug));
    assert.match(p.document.querySelector('.vd').textContent, /^가상 데이터/);
  });
  test(`${slug}: 버튼과 입력칸에 이름표가 있다`, () => {
    const d = open(curated(slug)).document;
    const controls = d.querySelectorAll('input,select,textarea,button');
    assert.ok(controls.length > 0);
    for (const e of controls) {
      const byFor = e.id && d.querySelectorAll('label').some((l) => l.getAttribute('for') === e.id && l.textContent.trim());
      const name = e.getAttribute('aria-label') || byFor || e.closest('label')?.textContent.trim() || (e.tagName === 'BUTTON' && e.textContent.trim());
      assert.ok(name || e.hidden, e.outerHTML.slice(0, 120));
    }
  });
}

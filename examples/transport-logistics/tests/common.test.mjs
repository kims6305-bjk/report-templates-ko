import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated, dataOf } from './dom.mjs';
const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();
const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

test('manifest와 curated가 1:1이고 필드가 모두 있다', () => {
  assert.ok(slugs.length > 0);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), slugs);
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, manifest.length);
  for (const m of manifest) {
    assert.match(m.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(TOPICS.includes(m.topic) && SHAPES.includes(m.shape), m.slug);
    assert.ok(m.title && m.description && m.fixed.length && Array.isArray(m.law_constants), m.slug);
    for (const c of m.law_constants) {
      assert.ok(c.name && c.value && c.basis, m.slug);
      assert.ok(['맞음', '틀림', '미확인', '수정함'].includes(c.verdict), `${m.slug} ${c.name}`);
      assert.equal(c.checked_at, '2026-12-24');
      assert.match(c.source_url, /^https:\/\//);
    }
  }
});
for (const slug of slugs) test(`${slug}: 공통 규칙`, () => {
  const html = readFileSync(curated(slug), 'utf8'), s = open(curated(slug));
  // 가상 데이터 표시가 화면 맨 위에 있다
  const body = s.document.body, first = body.textContent.replace(/\s+/g, ' ').trim();
  assert.match(first, /^가상 데이터/);
  assert.equal(s.$('dataErr').hidden, true);
  // DATA가 스크립트 맨 앞이고 바로 위에 설명이 있다
  assert.match(html, /<script>\s*\/\*[\s\S]{40,}?단위[\s\S]*?\*\/\s*const DATA = /);
  assert.equal(html.split('<script').length, 2);
  assert.ok(dataOf(curated(slug)));
  // 외부 요청 0
  assert.doesNotMatch(html, /\ssrc=|<link|@import|url\(|fetch\(|XMLHttpRequest|WebSocket|https?:\/\//);
  // 12px 이상
  for (const m of html.matchAll(/(?:font-size:|font:[^;}"']*?)(\d+(?:\.\d+)?)px/g)) assert.ok(+m[1] >= 12, `${slug} ${m[0]}`);
  // 390px: viewport, 줄어드는 grid, 넓은 표 상자
  assert.match(html, /name="viewport"/);
  for (const m of html.matchAll(/grid-template-columns:([^;}]+)/g)) assert.doesNotMatch(m[1].replace(/minmax\([^)]*\)/g, ''), /\dfr/, `${slug} ${m[0]}`);
  for (const t of s.document.querySelectorAll('table')) {
    let e = t.parentNode, ok = false;
    for (; e && e.className !== undefined; e = e.parentNode) for (const c of e.className.split(/\s+/)) if (c && new RegExp(`\\.${c}\\{position:relative;overflow-x:auto`).test(html)) ok = true;
    assert.ok(ok, `${slug} 표가 옆으로 넘기는 상자 안에 없다`);
  }
  // 입력칸·버튼 이름표
  for (const e of s.document.querySelectorAll('input,select')) assert.ok(e.getAttribute('aria-label') || e.closest('label') || s.document.querySelectorAll('label').some((l) => l.getAttribute('for') === e.id), `${slug} 이름표 없음 ${e.id}`);
  for (const b of s.document.querySelectorAll('button')) assert.ok(b.textContent.trim() || b.getAttribute('aria-label'), `${slug} 빈 단추`);
  // 계산이 깨진 흔적
  assert.doesNotMatch(s.$('view').outerHTML.replace(/<script[\s\S]*?<\/script>/g, ''), /NaN|Infinity|undefined/);
  assert.doesNotMatch(html, /부산|인천항|광양|의왕|KCCI|평택|울산|양산|도담/);
});

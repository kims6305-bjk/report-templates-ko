// 모든 화면에 공통인 약속: manifest와 1:1, 외부 요청 없음, 가상 데이터 표시, 글자 크기, 이름표
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();
const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

test('화면 8개와 manifest가 1:1', () => {
  assert.equal(slugs.length, 8);
  assert.deepEqual(manifest.map((m) => m.slug).sort(), slugs);
  assert.equal(new Set(manifest.map((m) => m.source_id)).size, 8);
  for (const m of manifest) {
    assert.match(m.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(TOPICS.includes(m.topic), m.topic); assert.ok(SHAPES.includes(m.shape), m.shape);
    assert.ok(m.description && m.fixed.length && m.law_constants.length, m.slug);
    const text = open(curated(m.slug)).document.body.textContent;
    for (const l of m.law_constants) {
      assert.ok(l.name && l.value && l.basis, m.slug + ' ' + l.name);
      assert.ok(['맞음', '수정함', '미확인', '가정'].includes(l.verdict), m.slug + ' ' + l.name + ' ' + l.verdict);
      assert.equal(l.checked_at, '2026-12-24'); assert.match(l.source_url, /^https:\/\//);
      if (l.verdict === '미확인') assert.match(text, /확인하지 못한 가정/, m.slug + ' 미확인 표시');
    }
  }
});

for (const slug of slugs) test(`공통: ${slug}`, () => {
  const html = readFileSync(curated(slug), 'utf8');
  const p = open(curated(slug));
  assert.equal(manifest.find((m) => m.slug === slug).title, p.document.querySelector('title').textContent);
  assert.match(p.document.querySelector('.virtual').textContent, /^가상 데이터/);
  assert.ok(html.indexOf('class="virtual"') < html.indexOf('<input'), '가상 데이터 표시는 첫 입력칸보다 위');
  assert.match(p.document.body.textContent, /2026-12-24 기준, 신고 전 원문 확인/);
  const net = /<(?:link|iframe|img)\b|<script[^>]+src|@import|\burl\(|https?:\/\/|\bfetch\(|XMLHttpRequest/i.exec(html);
  assert.equal(net && net[0], null, '외부 요청');
  // 글자 12px 이상
  for (const m of html.matchAll(/font(?:-size)?\s*[:=]\s*"?[^;"}]*?(\d*\.?\d+)(px|rem)/g)) assert.ok(Number(m[1]) * (m[2] === 'rem' ? 16 : 1) >= 12, m[0]);
  for (const m of html.matchAll(/font-size="(\d+)"/g)) assert.ok(Number(m[1]) >= 12, m[0]);
  // 좁은 화면: 격자는 minmax(0,1fr), 넘치는 표는 상자 안에서만 민다
  for (const m of html.matchAll(/grid-template-columns:([^;}]+)/g)) assert.doesNotMatch(m[1].replace(/minmax\(0,\s*[\d.]+fr\)/g, ''), /[\d.]fr/, m[0]);
  for (const m of html.matchAll(/\{[^{}]*overflow-x:auto[^{}]*\}/g)) assert.match(m[0], /position:relative/);
  for (const t of p.document.querySelectorAll('table')) { let e = t; while (e && !/overflow-x:auto/.test(rule(html, e))) e = e.parentNode; assert.ok(e, '표를 감싼 상자가 없다'); }
  // 이름표
  let n = 0;
  for (const e of p.document.querySelectorAll('input,select,textarea,button')) {
    n++;
    const named = e.getAttribute('aria-label') || (e.tagName === 'BUTTON' && e.textContent.trim()) || e.closest('label') || (e.id && p.document.querySelector(`label[for="${e.id}"]`));
    assert.ok(named, '이름표 없음: ' + e.outerHTML.slice(0, 120));
  }
  assert.ok(n > 0);
});
function rule(html, e) {
  return (e.className || '').split(/\s+/).filter(Boolean).map((c) => [...html.matchAll(new RegExp('\\.' + c + '\\{([^}]*)\\}', 'g'))].map((m) => m[1]).join(';')).join(';');
}

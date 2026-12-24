import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('../', import.meta.url), M = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'));
const files = readdirSync(new URL('curated/', root)).filter((f) => !f.startsWith('.')).sort(), html = (s) => readFileSync(new URL(`curated/${s}.html`, root), 'utf8');
const TOPIC = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPE = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];
test('manifest와 curated가 1:1이고 8건이다', () => {
  assert.equal(M.length, 8); assert.deepEqual(M.map((m) => m.slug + '.html').sort(), files); assert.equal(new Set(M.map((m) => m.source_id)).size, 8);
  for (const m of M) {
    assert.match(m.slug, /^[a-z]+(-[a-z]+)+$/); assert.ok(TOPIC.includes(m.topic) && SHAPE.includes(m.shape)); assert.ok(m.title && m.description && m.fixed.length);
    for (const l of m.law_constants) { assert.ok(l.name && l.value && l.basis); assert.ok(['맞음', '가정', '미확인', '수정함'].includes(l.verdict), l.name); assert.equal(l.checked_at, '2026-12-24'); assert.match(l.source_url, /^https:\/\//); }
    if (m.law_constants.length) assert.ok(html(m.slug).includes('2026-12-24 기준, 신고 전 원문 확인'), m.slug);
    if (m.law_constants.some((l) => l.verdict === '미확인')) assert.ok(html(m.slug).includes('확인하지 못한 가정'), m.slug);
  }
});
for (const { slug } of M) test(`${slug}: 공통 규칙`, () => {
  const h = html(slug), script = h.slice(h.indexOf('<script>') + 8);
  assert.doesNotMatch(h, /https?:\/\/(?!www\.w3\.org)|<link|<iframe|@import|url\(|fetch\(/);
  assert.match(h, /<p class="vd" id="vd" role="note"><b>가상 데이터<\/b>/); assert.ok(h.indexOf('id="vd"') < h.indexOf('<h1'));
  assert.match(script, /^\s*\/\*[\s\S]*?\*\/\s*const DATA = /); assert.equal(h.split('<script').length, 2);
  assert.doesNotMatch(h, /서울|부산|대구|인천|광주|울산|경기|강원|충북|충남|전북|전남|경북|경남|제주|가상 샘플/);
  for (const [, v] of h.matchAll(/font(?:-size)?[:=]"?[^;}">]*?(\d+(?:\.\d+)?)(?=px|")/g)) assert.ok(Number(v) >= 12, `글자 ${v}px`);
  assert.match(h, /width=device-width/);
});

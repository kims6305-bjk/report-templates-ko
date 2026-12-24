import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const M = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'));
const files = readdirSync(new URL('curated/', root)).sort();
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

test('manifest와 curated가 1:1', () => {
  assert.equal(files.length, 6);
  assert.deepEqual(M.map((m) => m.slug + '.html').sort(), files);
  assert.equal(new Set(M.map((m) => m.source_id)).size, M.length);
});
for (const m of M) test(`${m.slug}: 항목과 화면 공통 규칙`, () => {
  assert.match(m.slug, /^[a-z0-9]+(-[a-z0-9]+)+$/);
  assert.ok(TOPICS.includes(m.topic)); assert.ok(SHAPES.includes(m.shape));
  assert.ok(m.title && m.description && m.fixed.length); assert.ok(Array.isArray(m.law_constants));
  for (const c of m.law_constants) {
    assert.ok(c.name && c.value && c.basis);
    assert.ok(['맞음', '틀림', '미확인', '수정함'].includes(c.verdict));
    assert.equal(c.checked_at, '2026-12-24'); assert.match(c.source_url, /^https:\/\//);
  }
  const h = readFileSync(new URL(`curated/${m.slug}.html`, root), 'utf8');
  assert.equal(/<title>([^<]*)<\/title>/.exec(h)[1], m.title);
  // SVG 이름공간 문자열은 요청이 아니다
  assert.doesNotMatch(h.replaceAll('http://www.w3.org/2000/svg', ''), /https?:\/\/|@import|<link|<iframe|\ssrc=|fetch\(|url\(/);
  assert.match(h, /class="demo"><b>가상 데이터<\/b>/);
  assert.equal(h.split('const DATA = ').length, 2);
  assert.match(h, /<script>\n\/\* 데이터는 여기 한 곳[\s\S]*?\*\/\nconst DATA = /);
  const sizes = [...h.matchAll(/font(?:-size)?['"]?\s*[:=]\s*['"]?[^;}'"]*?(\d+(?:\.\d+)?)px/g), ...h.matchAll(/'font-size':(?:[\w.]+\?)?(\d+(?:\.\d+)?)(?::(\d+(?:\.\d+)?))?/g)].flatMap((x) => x.slice(1).filter(Boolean).map(Number));
  assert.ok(sizes.length > 0); assert.ok(Math.min(...sizes) >= 12, '12px 미만: ' + Math.min(...sizes));
  assert.doesNotMatch(h, /grid-template-columns:\s*1fr|1fr 1fr/);
  for (const x of h.matchAll(/<table/g)) assert.match(h.slice(0, x.index), /overflow-x:auto/);
  if (m.law_constants.length) assert.match(h, /2026-12-24 기준/);
});

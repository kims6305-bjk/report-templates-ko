// 화면 전체에 공통인 약속을 글자로 확인한다. 실제 배치는 브라우저로 봐야 한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const list = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPES = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];

test('manifest와 curated가 1:1', () => {
  assert.ok(files.length > 0);
  assert.deepEqual(list.map((m) => m.slug).sort(), files.sort());
  assert.equal(new Set(list.map((m) => m.source_id)).size, list.length);
  for (const m of list) {
    assert.ok(TOPICS.includes(m.topic) && SHAPES.includes(m.shape) && m.title && m.description && m.fixed.length, m.slug);
    for (const l of m.law_constants) {
      assert.ok(l.name && l.value && l.basis, m.slug);
      assert.ok(['맞음', '미확인', '수정함', '가정'].includes(l.verdict), m.slug + ' ' + l.name);
      assert.equal(l.checked_at, '2026-12-24'); assert.match(l.source_url, /^https:\/\//);
    }
  }
});
for (const slug of files) {
  test(`${slug}: 공통 약속`, () => {
    const html = readFileSync(curated(slug), 'utf8'), p = open(curated(slug)), all = p.document.querySelectorAll('body')[0];
    const uses = html.replace(/xmlns="[^"]*"/g, '');
    assert.doesNotMatch(uses, /https?:\/\/|@import|url\(|<link|<script src|<iframe/, '바깥 주소');
    assert.match(all.textContent.slice(0, 400), /가상 데이터/);
    for (const m of html.matchAll(/font(?:-size)?:[^;}"]*?([\d.]+)px/g)) assert.ok(Number(m[1]) >= 12, '작은 글자 ' + m[0]);
    if (list.find((m) => m.slug === slug).law_constants.length) assert.match(all.textContent, /2026-12-24 기준[\s\S]{0,40}원문 확인/);
    if (list.find((m) => m.slug === slug).law_constants.some((l) => l.verdict === '미확인')) assert.match(all.textContent, /(확인|대조)하지 못/);
    for (const t of p.document.querySelectorAll('table')) {
      let e = t.parentNode, ok = false;
      for (; e; e = e.parentNode) for (const c of e.classList.list()) {
        const css = [...html.matchAll(new RegExp(`\\.${c}\\s*\\{([^}]*)\\}`, 'g'))].map((x) => x[1]).join(';');
        if (/overflow(-x)?:\s*auto/.test(css) && /position:\s*relative/.test(css)) ok = true;
      }
      if (t.id !== 'steps' /* 두 열짜리 좁은 표 */) assert.ok(ok, '스크롤 상자 밖의 표 ' + (t.id || t.className));
    }
    for (const c of p.document.querySelectorAll('input,select,textarea')) {
      const named = c.attrs['aria-label'] || c.closest('label') || (c.id && p.document.querySelectorAll('label').some((l) => l.attrs.for === c.id));
      assert.ok(named, '이름표 없는 칸 ' + c.outerHTML.slice(0, 80));
    }
    for (const b of p.document.querySelectorAll('button')) assert.ok(b.attrs['aria-label'] || b.textContent.trim(), '이름표 없는 버튼');
  });
}

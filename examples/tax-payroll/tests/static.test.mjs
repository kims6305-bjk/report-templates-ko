import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseHtml, open, curated } from './dom.mjs';
const dir = new URL('../curated/', import.meta.url);
const pages = readdirSync(dir).filter((f) => f.endsWith('.html')).map((f) => { const html = readFileSync(new URL(f, dir), 'utf8'); return { f, html, doc: parseHtml(html) }; });

test('가상 데이터 표시가 body 첫 요소다', () => {
  assert.ok(pages.length > 0);
  for (const { f, doc } of pages) {
    const first = doc.body.children[0];
    assert.ok(first.classList.contains('demo-note') && first.textContent.startsWith('가상 데이터'), f);
  }
});
test('외부 주소·자원·네트워크 API가 없다', () => {
  for (const { f, html, doc } of pages) {
    assert.doesNotMatch(html, /(?:https?:)?\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+/i, f);
    assert.doesNotMatch(html, /@import|url\(|\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|\bimport\(/, f);
    assert.equal(doc.querySelectorAll('link,img,iframe,object,embed,video,audio').length, 0, f);
    assert.equal(doc.querySelectorAll('[src]').length, 0, f);
  }
});
test('최신이라고 주장하거나 내부 이름을 담은 문구가 없다', () => {
  for (const { f, html } of pages) assert.doesNotMatch(html, /에 확인한|\d\.<\/span> 확인|월 기준[,)<]|최신 (요율|세율)|Yooseong/, f);
});
test('390px 구조: viewport, 폭이 고정된 표는 가로 스크롤 상자 안, 1열 격자는 minmax(0)', () => {
  for (const { f, html, doc } of pages) {
    assert.ok(doc.querySelector('meta[name="viewport"]'), f);
    const css = doc.querySelector('style').textContent;
    const scroll = [...css.matchAll(/\.([\w-]+)\s*\{[^}]*overflow-x:\s*auto/g)].map((m) => m[1]);
    for (const t of doc.querySelectorAll('table')) {
      if (t.classList.contains('rate')) continue; // 세율 3칸 표, 입력칸 88px 두 개라 좁다
      assert.ok(scroll.some((c) => t.closest('.' + c)), f + ' ' + t.className);
    }
    assert.doesNotMatch(css, /grid-template-columns:\s*1fr\s*[;}]/, f);
    assert.doesNotMatch(html, /style="[^"]*width:\s*\d{3,}px/, f);
  }
});
test('법령 화면은 기준일 안내가 맨 위에 있고 옛 문구가 없다', () => {
  const M = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8')).filter((m) => m.law_constants.length);
  assert.equal(M.length, 7);
  for (const m of M) {
    const p = pages.find((x) => x.f === m.slug + '.html');
    assert.ok(p.doc.body.children[0].textContent.includes('2026-12-24 기준, 신고 전 원문 확인'), m.slug);
    assert.doesNotMatch(p.html, /현행 여부|작성 시점|근로자의 날/, m.slug);
  }
});
test('공휴일 목록은 네 화면이 같다', () => {
  const run = (s) => open(curated(s));
  const L = [run('withholding-tax-deadline').win.__calc.holidays, run('corporate-tax-interim').win.__calc.holidays, run('local-tax-schedule').get('HOLIDAYS'), run('bad-debt-vat-credit').get('HOLIDAYS')].map((a) => [...a].sort());
  assert.equal(L[0].length, 46); // 2026년 22일 + 2027년 24일
  assert.ok(L[0].includes('2027-05-03') && L[0].includes('2027-07-19'));
  for (const l of L) assert.deepEqual(l, L[0]);
});

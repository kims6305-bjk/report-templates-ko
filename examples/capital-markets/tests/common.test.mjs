// 모든 화면에 같이 거는 검사
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { open, curated } from './dom.mjs';
const list = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const files = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));

test('manifest와 curated가 1:1이고 9개다', () => {
  assert.equal(files.length, 9);
  assert.deepEqual(list.map((x) => x.slug).sort(), files.sort());
  assert.equal(new Set(list.map((x) => x.source_id)).size, 9);
  for (const x of list) {
    for (const k of ['slug', 'title', 'source_id', 'topic', 'shape', 'description']) assert.ok(x[k], `${x.slug} ${k}`);
    assert.ok(Array.isArray(x.fixed) && x.fixed.length && Array.isArray(x.law_constants));
    for (const c of x.law_constants) {
      assert.ok(c.name && c.value && c.basis, `${x.slug} law_constants`);
      assert.match(c.verdict, /^(맞음|틀림|미확인|수정함)$/);
      assert.equal(c.checked_at, '2026-12-24');
      assert.match(c.source_url, /^https:\/\//);
    }
  }
});
for (const slug of files) {
  const html = readFileSync(curated(slug), 'utf8');
  test(`${slug}: 외부 주소, 글자 크기, 이름`, () => {
    assert.doesNotMatch(html.replaceAll('http://www.w3.org/2000/svg', ''), /https?:|\/\/[a-z]+\.|<link|@import|(?<![\w])url\(|fetch\(|XMLHttpRequest/);
    for (const m of html.matchAll(/font(?:-size)?[:=]"?(?:\d+ )?([\d.]+)px/g)) assert.ok(+m[1] >= 12, m[0]);
    for (const m of html.matchAll(/font-size="([\d.]+)"/g)) assert.ok(+m[1] >= 12, m[0]);
    assert.doesNotMatch(html, /코스피|코스닥|코넥스|KOSPI|KOSDAQ|S&P|나스닥|가상 샘플/);
  });
  test(`${slug}: 표시, DATA 위치, 이름표`, () => {
    const p = open(curated(slug));
    assert.equal(p.win.stopped, undefined);
    assert.equal(p.document.body.children[0].className, 'vd'); // 맨 위
    assert.match(p.document.body.children[0].textContent, /^가상 데이터 · .*지어낸 값/);
    assert.match(html, /<script>\n(?:'use strict';\n)?\/\*\nDATA 모양[\s\S]*?\*\/\nconst DATA = /);
    assert.match(p.document.body.textContent, /실데이터를 넣을 때 참고할 기관/);
    const labelled = new Set(p.document.querySelectorAll('label').map((l) => l.getAttribute('for')));
    for (const e of p.document.querySelectorAll('input, select')) assert.ok(labelled.has(e.id) || e.closest('label') || e.getAttribute('aria-label'), e.outerHTML);
    const buttons = p.document.querySelectorAll('button');
    for (const e of buttons) assert.ok(e.textContent.trim() || e.getAttribute('aria-label'), e.outerHTML);
    assert.ok(buttons.length + p.document.querySelectorAll('select').length > 0);
    assert.doesNotMatch(p.$('view').textContent.replace(/const DATA[\s\S]*/, ''), /NaN|undefined|Infinity|\[object/);
    // 표는 가로 스크롤 상자 안에 있다
    for (const t of p.document.querySelectorAll('table')) {
      let ok = false;
      for (let e = t.parentNode; e && e.className !== undefined; e = e.parentNode) for (const c of e.className.split(' ')) if (c && new RegExp(`\\.${c}\\{position:relative;overflow(-x)?:auto`).test(html)) ok = true;
      assert.ok(ok, t.outerHTML.slice(0, 80));
    }
  });
}

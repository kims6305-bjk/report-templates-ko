// 차트 문자열에서 글자·막대·선의 좌표를 뽑아 겹침을 찾는다. 글자 폭은 core.js의 추정치를 쓴다.
import assert from 'node:assert/strict';

const attr = (s, k) => new RegExp(` ${k}="([^"]*)"`).exec(s)?.[1];
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&[^;]+;/g, 'x');

export function shapes(C, svg) {
  const texts = [...svg.matchAll(/<text ([^>]*)>(.*?)<\/text>/gs)].map((m) => {
    const a = ' ' + m[1];
    const t = plain(m[2]);
    const w = C.textWidth(t, 13);
    const x = +attr(a, 'x');
    const y = +attr(a, 'y');
    const left = { end: x - w, middle: x - w / 2 }[attr(a, 'text-anchor')] ?? x;
    return { cls: attr(a, 'class').trim(), t, l: left, r: left + w, top: y - 11, bottom: y + 3 };
  });
  const rects = [...svg.matchAll(/<rect ([^>]*)\/?>/g)].map((m) => ' ' + m[1]).filter((a) => /class="(bar|st |late-bar)/.test(a))
    .map((a) => ({ cls: attr(a, 'class'), l: +attr(a, 'x'), top: +attr(a, 'y'), w: +attr(a, 'width'), r: +attr(a, 'x') + +attr(a, 'width'), bottom: +attr(a, 'y') + +attr(a, 'height') }));
  const vlines = [...svg.matchAll(/<path class="(zero|marker)" d="M([-\d.]+) ([-\d.]+)V([-\d.]+)"/g)].map((m) => ({ cls: m[1], l: +m[2], r: +m[2], top: +m[3], bottom: +m[4] }));
  return { texts, rects, vlines };
}
export const charts = (out) => [...String(out).matchAll(/<svg viewBox="0 0 [\d.]+ [\d.]+".*?<\/svg>/gs)].map((m) => m[0]);
const hit = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.top < b.bottom && b.top < a.bottom;
const cross = (t, v) => v.l > t.l - 2 && v.l < t.r + 2 && t.top < v.bottom && v.top < t.bottom;

/** 겹치는 곳이 있으면 실패. 확인한 글자 수를 돌려준다. */
export function noOverlap(C, out, where) {
  let n = 0;
  for (const svg of charts(out)) {
    const { texts, rects, vlines } = shapes(C, svg);
    texts.forEach((a, i) => {
      n++;
      for (const b of texts.slice(i + 1)) assert.ok(!hit(a, b), `${where}: 글자 “${a.t}” × “${b.t}”`);
      for (const v of vlines) assert.ok(!cross(a, v), `${where}: 글자 “${a.t}” × ${v.cls} 선`);
      if (!a.cls.startsWith('seg') && !(a.cls.startsWith('val') && svg.includes('class="line"'))) for (const r of rects) assert.ok(!hit(a, r), `${where}: 글자 “${a.t}” × ${r.cls} 막대`);
    });
  }
  return n;
}

export function compareLayout(C, T) {
  const st = C.sampleState(T);
  const m = C.evaluate(T, st).model;
  let n = 0;
  for (const w of [280, 334, 362, 660, 944]) n += noOverlap(C, T.chart(m, st, w), `compare/${w}`);
  assert.ok(n > 100, '확인한 글자가 없음');
}

/** 같은 금액은 어느 묶음에서도 같은 길이다. */
export function sameScale(C, T) {
  const st = { ...C.sampleState(T), sample: false, text: '항목\t구분\t계획\t실적\n큰 매출\t수익\t9000\t9000\n매출\t수익\t500\t600\n이름이 조금 긴 비용\t비용\t500\t600' };
  const m = C.evaluate(T, st).model;
  for (const w of [334, 944]) {
    const [a, b] = charts(T.chart(m, st, w)).map((s) => shapes(C, s));
    assert.equal(a.rects[1].w, b.rects[0].w, `폭 ${w}`);
    assert.equal(a.vlines[0].l, b.vlines[0].l);
    const marks = [a, b].map((x) => x.vlines.filter((v) => v.cls === 'marker').at(-1).l);
    assert.equal(marks[0], marks[1]);
  }
}

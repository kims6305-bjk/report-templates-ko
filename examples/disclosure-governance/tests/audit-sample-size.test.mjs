import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('audit-sample-size'));

test('허용 5%, 예상 1%, 신뢰 95%이면 93건', () => {
  // k = 올림(93×1%) = 1. 0.95^93 = 0.00848, 93×0.05×0.95^92 = 0.04150 → 합 0.04998 ≤ 0.05
  // n = 92: 0.00892 + 92×0.05×0.00939 = 0.05214 > 0.05 이므로 92건은 모자란다. 간격 4800÷93 = 51.61
  const p = page();
  assert.equal(p.text('big'), '93건');
  assert.equal(p.text('k'), '1건');
  assert.match(p.text('eq'), /51\.61/);
});
test('예상 이탈률 0%이면 59건, 이탈 0건 허용', () => {
  // 0.95^n ≤ 0.05 → n ≥ ln 0.05 ÷ ln 0.95 = 2.99573 ÷ 0.051293 = 58.4 → 59
  const p = page(); p.set('edr', '0');
  assert.equal(p.text('big'), '59건'); assert.equal(p.text('k'), '0건');
});
test('모집단이 표본 이하이면 전수 검사, 1건 많으면 표본', () => {
  // 위 계산에서 필요한 표본은 93건
  const p = page(); p.set('pop', '93');
  assert.equal(p.text('big'), '93건'); assert.equal(p.text('k'), '전수 검사');
  p.set('pop', '94'); assert.equal(p.text('k'), '1건');
});
test('해를 못 찾아도 모집단이 작으면 전수 검사로 알린다', () => {
  // 허용 5%와 예상 4.9%는 거의 같아 5,000건 안에 해가 없다
  const p = page(); p.set('pop', '10,000'); p.set('edr', '4.9');
  assert.match(p.text('startline'), /해를 찾지 못했습니다/); assert.equal(p.text('big'), '–건');
  p.set('pop', '300'); assert.equal(p.text('big'), '300건'); assert.equal(p.text('k'), '전수 검사');
});
test('잘못된 입력은 이유를 적고 결과를 내지 않는다', () => {
  for (const [id, bad] of [['pop', '1만2천'], ['pop', '-100'], ['pop', ''], ['pop', '4,80'], ['pop', '0x10'], ['tdr', '150'], ['tdr', '0'], ['edr', ''], ['edr', '-1'], ['edr', '5']]) {
    const p = page(); p.set(id, bad);
    assert.equal(p.text('big'), '–건', `${id}=${bad}`); assert.notEqual(p.text('e-' + id), ''); assert.equal(p.text('listbody'), '');
  }
});
test('같은 시드는 같은 목록, 잘못된 시드는 직전 시드 유지', () => {
  const list = (seed) => { const p = page(); p.set('seed', seed); return p; };
  assert.equal(list('42').text('listbody'), list('42').text('listbody'));
  assert.notEqual(list('42').text('listbody'), list('43').text('listbody'));
  const p = list('42'), before = p.text('listbody');
  p.set('seed', '4a'); assert.match(p.text('e-seed'), /직전 시드 42/); assert.equal(p.text('listbody'), before);
  // 93건이 모두 다르고 1~4,800 안에 있으며 간격은 51 또는 52
  const pos = p.document.querySelectorAll('#listbody tr').map((r) => Number(r.children[1].textContent.replace(/,/g, '')));
  assert.equal(pos.length, 93); assert.ok(pos[0] >= 1 && pos.at(-1) <= 4800);
  assert.ok(pos.slice(1).every((x, i) => [51, 52].includes(x - pos[i])));
});

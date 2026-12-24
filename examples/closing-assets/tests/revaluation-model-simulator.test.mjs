import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = (o = {}) => { const s = open(curated('revaluation-model-simulator')); for (const [k, v] of Object.entries(o)) s.set(k, v); s.vd = (i) => s.$('verdicts').children[i].textContent; s.dep = () => s.$('depBody').querySelectorAll('tr').map((r) => r.children.map((c) => c.textContent)); return s; };
const n = (t) => Number(t.replace(/,/g, '').replace('−', '-'));

test('정상: 기본 예의 배분', () => {
  // 토지 +3,500: 과거 손실 1,200 먼저 이익, 잉여금 2,300. 사옥 −800: 잉여금 −500, 손실 −300. 창고 +900 잉여금
  // 기타포괄 2,300 − 500 + 900 = 2,700. 당기손익 1,200 − 300 = 900
  const s = page();
  assert.equal(s.text('kOci'), '+2,700백만원');
  assert.match(s.text('minor'), /당기손익 영향\+900/);
  assert.match(s.vd(0), /이익 후 잉여금/);
  assert.match(s.vd(1), /잉여금 상계 후 손실/);
});

test('경계: 한도와 증감액이 소수까지 같으면 나머지가 0', () => {
  const up = page({ bv1: '1', fv1: '1.1', sp1: '0', ls1: '0.1' });
  assert.match(up.vd(1), /당기이익/);
  assert.doesNotMatch(up.vd(1), /이익 후 잉여금/);
  const down = page({ bv1: '1.1', fv1: '1', sp1: '0.1', ls1: '0' });
  assert.doesNotMatch(down.vd(1), /상계 후 손실/);
});

test('경계: 잔여내용연수 2.5년은 마지막 반년까지 상각한다', () => {
  // 120 ÷ 2.5 = 48. 48 + 48 + 24 = 120
  const s = page({ bv1: '100', fv1: '120', lf1: '2.5' });
  assert.deepEqual(s.dep().map((r) => [r[0], r[2], r[4]]), [['1년차', '48.0', '72.0'], ['2년차', '48.0', '24.0'], ['3년차 (0.5년)', '24.0', '0'], ['합계', '120.0', '']]);
});

test('상각표 행을 더하면 합계, 직전 장부금액 − 상각비 = 기말 장부금액', () => {
  // 사옥 8,400 → 7,600, 28년. 나누어떨어지지 않는다
  const s = page();
  const rows = s.dep(), body = rows.slice(0, -1), tot = rows.at(-1);
  assert.equal(body.length, 11);
  for (const [i, want] of [[1, 8400], [2, 7600]]) {
    assert.equal(Math.round(body.reduce((a, r) => a + n(r[i]), 0) * 10) / 10, want);
    assert.equal(n(tot[i]), want);
  }
  let book = 7600;
  for (const r of body) { assert.equal(Math.round((book - n(r[2])) * 10) / 10, n(r[4])); book = n(r[4]); }
  assert.match(s.text('depKpi'), /271\.4 \(재평가 전 300\.0, −28\.6\)/); // 7,600/28 = 271.43
});

test('잘못된 입력은 판정을 보류하고 부분합으로 적는다', () => {
  for (const [id, v] of [['fv1', ''], ['fv1', '-280'], ['fv1', '1만2천'], ['fv1', '1 2'], ['sp1', '-500'], ['bv1', 'abc']]) {
    const s = page({ [id]: v });
    assert.notEqual(s.text(id + 'e'), '', id + v);
    assert.match(s.vd(1), /판정 보류/);
    assert.match(s.text('kPart'), /3건 중 2건/);
    assert.equal(s.text('kOci'), '+3,200백만원'); // 2,300 + 900
  }
  for (const v of ['', '0', '-1']) {
    const s = page({ lf1: v });
    assert.match(s.text('minor'), /건물 2동 중 1동만/);
    assert.match(s.text('depKpi'), /산출하지 않았습니다/);
  }
});

test('이전 지적: 소수 공정가치가 정수로 바뀌지 않고, 감소일 때 "늘어나는"이라 적지 않는다', () => {
  // 100.25 − 100 = 0.25
  const s = page({ bv1: '100', fv1: '100.25', lf1: '1', sp1: '0' });
  s.$('fv1').dispatch('blur');
  assert.equal(s.$('fv1').value, '100.25');
  assert.equal(s.text('dd1'), '+0.25');
  // 토지·창고는 변동 없음, 사옥만 잉여금 500 상계 → −500
  const t = page({ fv0: '12000', fv2: '5200' });
  assert.equal(t.text('kOci'), '−500백만원');
  assert.match(t.document.querySelector('.kpi .k').textContent, /재평가잉여금 변동/);
  // 첫해 차이도 요약과 같은 −28.6
  assert.equal(t.dep()[0][3], '−28.6');
});

test('CSV 상각표도 화면과 같은 금액', () => {
  const s = page();
  s.click('csv');
  assert.match(s.blobs[0], /\r\n합계,,,,,,3600,900,2700,3200,300,/); // 3,500−800+900, 손실 누계 300
  assert.match(s.blobs[0], /\r\n1,300,271\.4,-28\.6,7328\.6\r\n/);
});

test('경계: 한 자산의 감소액을 다른 자산의 잉여금과 상계하지 않는다', () => {
  // 토지: 변동 0, 잉여금 50. 사옥: 100 → 90, 자기 잉여금 0 → 감소 10 전부 당기손실. 창고: 변동 0
  const s = page({ bv0: '100', fv0: '100', sp0: '50', ls0: '0', bv1: '100', fv1: '90', sp1: '0', ls1: '0', bv2: '100', fv2: '100' });
  assert.equal(s.text('kOci'), '0백만원');
  assert.match(s.text('minor'), /당기손익 영향−10/);
  assert.match(s.text('minor'), /재평가잉여금 누계50/);
});

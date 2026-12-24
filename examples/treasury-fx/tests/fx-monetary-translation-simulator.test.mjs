import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('fx-monetary-translation-simulator'));
const zero = (p) => { for (const k of ['USD', 'EUR', 'JPY']) { p.set(`in-${k}-asset`, '0'); p.set(`in-${k}-liab`, '0'); } };

test('샘플: 통화별 환산손익, 합계, 분개', () => {
  const p = page();
  // USD (2,000,000−1,000,000)×100 = +100,000,000
  // EUR (600,000−900,000)×100 = −30,000,000
  // JPY (200,000,000−100,000,000)×(900−1000)/100 = −100,000,000
  assert.equal(p.text('pnl-USD'), '+100,000,000');
  assert.equal(p.text('pnl-EUR'), '−30,000,000');
  assert.equal(p.text('pnl-JPY'), '−100,000,000');
  assert.equal(p.text('totalPnl'), '−30,000,000원');
  // 차변: USD자산 200백만 + EUR자산 60백만 + JPY부채 100백만 + 손실(USD부채 100 + EUR부채 90 + JPY자산 200 = 390백만) = 750백만
  assert.equal(p.text('jr-dr'), '750,000,000');
  assert.equal(p.text('jr-cr'), '750,000,000');
  // 이익 = 200 + 60 + 100 = 360백만. 360 − 390 = −30백만으로 합계와 맞는다
  assert.match(p.text('jrBody'), /외화환산손실390,000,000/);
  assert.match(p.text('jrBody'), /외화환산이익360,000,000/);
});

test('민감도: 시나리오 환율 ±5%', () => {
  const p = page();
  // −5%: USD 1,330 → +30백만, EUR 1,520 → 20×−300,000 = −6백만, JPY 855 → −145백만. 합 −121백만
  assert.equal(p.text('sens-total-0'), '−121,000,000');
  // +5%: USD 1,470 → 170, EUR 1,680 → −54, JPY 945 → −55. 합 +61백만
  assert.equal(p.text('sens-total-2'), '+61,000,000');
});

test('경계: 0.5원 반올림과 자산=부채', () => {
  const p = page(); zero(p);
  assert.equal(p.text('totalPnl'), '0원');
  assert.match(p.text('jrBody'), /분개할 금액이 없습니다/);
  p.set('in-JPY-asset', '1'); p.set('in-JPY-cur', '950'); // 1엔 × −50/100 = −0.5원 → −1원
  assert.equal(p.text('pnl-JPY'), '−1');
  p.set('in-USD-asset', '1.15'); p.set('in-USD-cur', '1310'); // 1.15 × 10 = 11.5 → 12원
  assert.equal(p.text('pnl-USD'), '+12');
  p.set('in-USD-liab', '1.15'); // 순노출 0. 자산 +12, 부채 −12
  assert.equal(p.text('pnl-USD'), '0');
  assert.equal(p.text('jr-dr'), p.text('jr-cr'));
});

test('잘못된 입력은 직전 값을 쓰고 칸 옆에 적는다', () => {
  const p = page();
  for (const bad of ['1만2천', '', '-5', '1.234']) {
    p.set('in-USD-asset', bad);
    assert.match(p.text('err-USD-asset'), /직전 값 2,000,000 사용/);
    assert.equal(p.text('totalPnl'), '−30,000,000원');
  }
  p.set('in-USD-scn', '1,700'); // 1,400의 115% = 1,610 초과
  assert.match(p.text('err-USD-scn'), /1,190~1,610 입력.*직전 값 1,400 사용/);
  p.set('in-USD-scn', '1,500'); // 1,000,000 × 200 = 2억, 합계 +70백만
  assert.equal(p.text('err-USD-scn'), '');
  assert.equal(p.text('totalPnl'), '+70,000,000원');
});

test('CSV: 숫자는 숫자로, 합계가 화면과 같다', () => {
  const p = page(); p.click('csvBtn');
  assert.match(p.blobs[0], /USD,1,2000000,1000000,1000000,1300,1400,1400,100000000\r\n/);
  assert.match(p.blobs[0], /합계,,,,,,,,-30000000\r\n/);
  assert.match(p.blobs[0], /합계,750000000,750000000\r\n/);
});

test('폭: 큰 금액의 끝자리가 입력칸 안에 들어간다(글자 폭 추정)', () => {
  const p = page(), css = p.document.querySelector('style').textContent;
  const min = +/\.c-liab input\{min-width:(\d+)px\}/.exec(css)[1], small = +/input\.numi\.long\{font-size:(\d+)px\}/.exec(css)[1];
  // 숫자 0.65em, 쉼표·점 0.28em으로 넉넉히 잡는다. 안쪽 폭 = 칸 − 좌우 여백 16 − 테두리 2
  const fits = (id) => {
    const e = p.$(id), px = e.classList.contains('long') ? small : 15, digits = e.value.replace(/\D/g, '').length;
    const need = (digits * 0.65 + (e.value.length - digits) * 0.28) * px;
    assert.ok(need <= min - 18, `${e.value}: ${need} > ${min - 18}`);
  };
  fits('in-JPY-asset'); fits('in-JPY-liab');
  assert.equal(p.$('in-JPY-asset').classList.contains('long'), false);
  for (const v of ['99,999,999,999', '1,000,000,000,000']) { p.set('in-JPY-asset', v); fits('in-JPY-asset'); assert.equal(p.text('err-JPY-asset'), ''); }
  p.set('in-USD-asset', '999,999,999,999.99'); fits('in-USD-asset');
  p.set('in-JPY-asset', '1'); assert.equal(p.$('in-JPY-asset').classList.contains('long'), false);
});

test('기준서 문단과 제외 항목을 화면에 적는다', () => {
  const t = page().document.querySelector('.note').textContent;
  assert.match(t, /제1021호에 따라 마감환율로 환산하고\(문단 23\) 차이를 당기손익으로 적습니다\(문단 28\)/); assert.doesNotMatch(t, /확인하지 못한/);
  assert.match(t, /해외사업장순투자.*현금흐름위험회피.*넣지 마세요/);
});

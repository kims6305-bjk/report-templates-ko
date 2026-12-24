import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
const page = () => open(curated('entertainment-donation-limit'));
const pick = (p, name, v) => { const r = p.document.querySelector(`input[name="${name}"][value="${v}"]`); r.checked = true; r.dispatch('change'); };

test('정상: 일반법인, 매출 320억(특수관계 40억), 일반기부금 1.8억', () => {
  const p = page();
  // 기본 1,200만. 일반매출 280억: 100억×0.3%=3,000만 + 180억×0.2%=3,600만 = 6,600만
  // 전체 320억: 3,000만+220억×0.2%=4,400만 = 7,400만 → 특수관계 가산 (7,400−6,600)×10% = 80만
  // 한도 1,200+6,600+80 = 7,880만. 지출 8,540만 → 초과 660만
  assert.equal(p.text('ent-limit'), '78,800,000'); assert.equal(p.text('ent-over'), '6,600,000원');
  // 기부금: 185,000만 − 이월결손금 30,000만(한도 148,000만) = 155,000만. 특례 한도 77,500만 → 특례 2,000만 전액
  // 일반 한도 (155,000−2,000)×10% = 15,300만. 지출 18,000만 → 초과 2,700만
  assert.equal(p.text('d-gen-limit'), '153,000,000'); assert.equal(p.text('don-over'), '27,000,000원');
  assert.equal(p.text('total-over'), '33,600,000원'); // 660만 + 2,700만
});

test('정상: 중소기업 6개월, 매출 600억', () => {
  const p = page(); pick(p, 'corp', 'sme'); p.set('months', '6'); p.set('rel', '0'); p.set('rev', '60000000000');
  // 3,600만×6/12=1,800만 + 3,000만 + 400억×0.2%=8,000만 + 100억×0.03%=300만 = 13,100만
  assert.equal(p.text('ent-limit'), '131,000,000');
});

test('경계: 지출이 한도와 같으면 초과 0, 1원 넘으면 1원', () => {
  const p = page();
  p.set('ent', '78,800,000'); assert.equal(p.text('ent-over'), '0원'); assert.match(p.text('ent-status'), /한도 내 · 여유 0원/);
  p.set('ent', '78,800,001'); assert.equal(p.text('ent-over'), '1원'); assert.equal(p.text('ent-status'), '한도초과');
});

test('경계: 이월결손금 80% 한도와 특례기부금 초과액', () => {
  const p = page();
  p.set('inc', '100,000,000'); p.set('nol', '100,000,000'); p.set('sp', '15,000,000'); p.set('don', '0');
  // 일반법인 8,000만까지 → 남은 2,000만, 특례 한도 1,000만 → 초과 500만. 일반 한도 (2,000−1,000)×10% = 100만
  assert.equal(p.text('d-ded'), '80,000,000'); assert.equal(p.text('d-spo'), '5,000,000'); assert.equal(p.text('d-gen-limit'), '1,000,000');
  assert.match(p.text('total-break'), /특례기부금 5,000,000원/);
  pick(p, 'corp', 'sme'); assert.equal(p.text('d-ded'), '100,000,000'); assert.equal(p.text('d-gen-limit'), '0');
});

test('경계: 틀린 입력은 해당 구역과 합계를 비운다', () => {
  for (const v of ['', '3억', '-1', '1,2', '100,000,000,000,000']) {
    const p = page(); p.set('rev', v);
    assert.equal(p.text('total-over'), '—', v); assert.equal(p.text('ent-limit'), '—'); assert.notEqual(p.text('rev-err'), '');
    p.click('btn-csv'); assert.equal(p.blobs.length, 0);
  }
  const p = page(); p.set('rel', '32,000,000,001'); assert.match(p.text('rel-err'), /합계보다 클 수 없습니다/); assert.equal(p.text('total-over'), '—');
});

test('경계: CSV 합계는 화면과 같다', () => {
  const p = page(); p.click('btn-csv');
  assert.match(p.blobs[0], /합계,손금불산입 예상액,,33600000/);
});

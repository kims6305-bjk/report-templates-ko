import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers/page.mjs';

const open = () => load('journal-entry-anomaly-check');
const row = (no, stamp, amt, memo = '적요', acct = '계정' + no) => [no, '2026-12-01', stamp, acct, amt, memo, 'E-1'].join('\t');
const paste = (p, ...rows) => { p.type('pasteBox', rows.join('\n')); p.click('pasteApply'); };

test('정상: 샘플 30건의 적발 건수와 금액', () => {
  const p = open();
  // 중복 금액: 004·007(330만), 008·017(220만), 009·029(9.8만), 015·016(36만, 같은 날), 024·025(150만, 같은 날) = 10건
  // 주말·심야: 003(23:41) 008(토) 014(02:13) 020(토) 022(22:30) 028(05:50) = 6건
  // 한도 500만 초과: 005 012 020 = 3건 (027은 500만으로 같아서 제외), 적요 누락: 006 015 020 028 = 4건
  assert.deepEqual(['dup', 'off', 'limit', 'memo'].map(r => p.text('cnt-' + r)), ['10건', '6건', '3건', '4건']);
  // 겹침을 뺀 전표: 10 + (003 014 020 022 028) + (005 012) + 006 = 18건
  assert.equal(p.text('hitCount'), '18');
  // 14,916,000 + 16,803,000 + 13,250,000 + 450,000 = 45,419,000원. 전체 54,414,900원의 83.47%
  assert.equal(p.text('hitSum'), '45,419,000원');
  assert.equal(p.text('hitShare'), '83.5%');
});

test('경계: 승인한도와 같으면 제외, 한도 0이면 모두 초과', () => {
  const p = open();
  p.type('thr', '5,400,000'); // 012가 정확히 540만 → 005, 020만 남는다
  assert.equal(p.text('cnt-limit'), '2건');
  p.type('thr', '0');
  assert.equal(p.text('cnt-limit'), '30건');
});

test('경계: 22:00과 05:59는 심야, 21:59와 06:00은 아님', () => {
  const p = open();
  paste(p, row('1', '2026-12-01 21:59', 100), row('2', '2026-12-01 22:00', 200), row('3', '2026-12-01 05:59', 300), row('4', '2026-12-01 06:00', 400));
  assert.equal(p.text('cnt-off'), '2건');
  assert.equal(p.text('hitSum'), '500원'); // 200 + 300
});

test('경계: 한도가 비었거나 숫자가 아니면 이전 한도로 계산하지 않는다', () => {
  for (const v of ['', 'abc', '-1', '5,00']) {
    const p = open();
    p.type('thr', v);
    assert.equal(p.text('cnt-limit'), '판정 안 함', v);
    assert.equal(p.$('thr').value, v); // 틀린 값을 지우고 옛값을 되살리지 않는다
    assert.equal(p.$('thr').getAttribute('aria-invalid'), 'true');
    assert.ok(p.$('dlBtn').disabled);
    assert.equal(p.text('hitCount'), '16'); // 한도 룰에만 걸린 005, 012가 빠진다
    p.type('thr', '5,000,000');
    assert.equal(p.text('hitCount'), '18');
    assert.ok(!p.$('dlBtn').disabled);
  }
});

test('붙여넣은 금액·날짜가 틀리면 한 건도 반영하지 않는다', () => {
  for (const bad of [row('2', '2026-12-01 10:00', '1,00'), row('2', '2026-12-01 10:00', ''), row('2', '2026-02-30 10:00', 5), row('1', '2026-12-01 10:00', 5)]) {
    const p = open();
    paste(p, row('1', '2026-12-01 10:00', '1,000'), bad);
    assert.match(p.text('pasteMsg'), /반영하지 않았습니다\. 2행/);
    assert.equal(p.text('hitOf'), '/ 30건');
  }
});

test('음수 전표는 절댓값으로 더하고, HTML과 엑셀 수식은 실행되지 않는다', () => {
  const p = open();
  paste(p, row('1', '2026-12-01 23:00', '-1,000', '<img src=x onerror=alert(1)>'), row('2', '2026-12-01 23:00', 500, '=1+1'));
  assert.equal(p.text('hitSum'), '1,500원'); // |−1,000| + 500
  assert.equal(p.qa('img').length, 0);
  assert.match(p.text('rows'), /<img src=x onerror=alert\(1\)>/);
  p.click('dlBtn');
  assert.match(p.files[0], /,'=1\+1,/);
});

test('룰별 금액 합계는 적발 행의 합과 같다', () => {
  const { win } = open();
  // 한도 초과 = 7,850,000 + 5,400,000 + 9,600,000 = 22,850,000
  const all = { dup: true, off: true, limit: true, memo: true };
  assert.deepEqual(plain(win.ruleStats(win.evaluate(win.VOUCHERS, all, 5000000)).limit), { count: 3, sum: 22850000 });
});

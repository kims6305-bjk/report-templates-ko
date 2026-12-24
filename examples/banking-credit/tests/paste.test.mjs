// "내 자료 넣기": 표 글자를 칸에 붙여 넣고 확인, 적용, 저장까지 화면에서 실제로 눌러 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { check, load, read, tables } from '../../../paste/check.mjs';
import { open, curated, textBoxes } from './dom.mjs';

const SKIP = new Set(['SCRIPT', 'STYLE', 'HEAD']);
/** 사람에게 보이는 글자와 이름표. 숨긴 것과 붙여넣기 상자는 뺀다. */
function seen(n) {
  if (n.data !== undefined) return n.data;
  if (SKIP.has(n.tagName) || n.hidden || (n.classList && n.classList.contains('pst'))) return '';
  return (n.attrs['aria-label'] ? ` ${n.attrs['aria-label']} ` : '') + n.childNodes.map(seen).join('') + (/^(TD|TH|P|DIV|LI|BUTTON|H1|H2|OPTION|TEXT)$/.test(n.tagName) ? ' ' : '');
}
const page = (p) => (p.document.title + ' ' + seen(p.document.body)).replace(/\s+/g, ' ');
const inPst = (e) => !!e.closest('.pst');
const button = (p, name) => p.document.querySelectorAll('.pst button').find((b) => b.textContent === name);
const toText = (rows) => rows.map((r) => r.join('\t')).join('\n');

function clean(p, old, where) {
  const t = page(p), h = p.document.body.innerHTML.replace(/<script>[\s\S]*?<\/script>/g, '');
  assert.doesNotMatch(h, /NaN|undefined|Infinity/, where); assert.doesNotMatch(t, /null|\[object/, where);
  assert.doesNotMatch(t, /가상|지어낸/, where);
  for (const o of old) assert.ok(!t.includes(o), `${where}: 옛 글자 “${o}”가 남음`);
  assert.equal(p.$('dataErr').hidden, true, where);
}
/** 선택지를 모두 고르고 단추를 모두 누른다. → 누른 횟수 */
function exercise(p, visit) {
  let n = 0;
  const sel = p.document.querySelectorAll('select').filter((s) => !inPst(s));
  for (const s of sel) for (const v of s.querySelectorAll('option').map((o) => o.attrs.value)) { p.set(s.id, v); visit(`${s.id}=${v}`); n++; }
  const list = () => p.document.querySelectorAll('button').filter((b) => !inPst(b));
  for (let i = 0; i < list().length; i++) { const b = list()[i]; b.click(); visit('단추 ' + b.textContent); n++; }
  return n;
}
function layout(p, where) {
  let n = 0;
  for (const svg of p.document.querySelectorAll('svg')) {
    const W = +svg.getAttribute('viewBox').split(' ')[2], b = textBoxes(svg);
    b.forEach((a, i) => { n++; assert.ok(a.l >= -1 && a.r <= W + 1, `${where} 밖으로 나감 ${a.t} ${a.l.toFixed(0)}~${a.r.toFixed(0)}/${W}`); b.slice(i + 1).forEach((c) => assert.ok(a.r <= c.l + 1 || c.r <= a.l + 1 || a.bot <= c.top + 1 || c.bot <= a.top + 1, `${where} 겹침 ${a.t} | ${c.t}`)); });
  }
  assert.ok(n > 0);
}
const strings = (D) => { const o = []; (function w(v) { if (typeof v === 'string') o.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(w); })(D); return o; };

const cross = (keys, names, rows) => keys.flatMap((k, i) => names.map((n, j) => [k, n, ...rows[i][j]]));
const CASES = {
  'household-debt-loan-rates': {
    controls: 0, // 단추가 없는 화면이라 그래프에 손을 올려 본다
    hover: [['spark', '2031년 4분기잔액 100.0조원'], ['rate-chart', '2032년 11월주담대 4.00%신용대출 6.00%'], ['dlq-chart', '2032년 12월 말연체율 0.50%']],
    t: {
      credit: [['분기', '가계신용 잔액(조원)'], ['2031-Q4', 100], ['2032-Q1', 110], ['2032-Q2', 121]],
      rates: [['월', '주택담보대출 금리(연 %)', '신용대출 금리(연 %)'], ['2032-11', 4, 6], ['2032-12', 4.5, 6.1], ['2033-01', 4.25, 6.05]],
      dlq: [['월', '연체율(%)'], ['2032-12', 0.5], ['2033-01', 0.8]],
      set: [['항목', '값'], ['화면을 만든 날', '2033-02-01']],
    },
    // 121-110=11, 11/110=10% / 4.25-4.50=-25bp / 0.8-0.5=0.30%p
    want: ['▲ 11.0조원 (+10.00%)', '▼ 25bp', '▲ 0.30%p', '2033년 2월 1일', '2032년 2분기'],
    bad: [
      [(t) => t.credit.splice(2, 1), /분기별 가계신용 잔액 3행 1열.*빠진 분기/],
      [(t) => { t.dlq[1][1] = 120; }, /월별 가계대출 연체율 2행 2열.*100 이하/],
      [(t) => { t.rates.splice(2); }, /월별 대출금리: .*두 달 이상/],
      [(t) => { t.credit[1][1] = -5; }, /2행 2열.*0 이상/],
    ],
    long(D) { const r = (a, n) => Array.from({ length: n }, (_, i) => a[i % a.length]); D.credit.values = r(D.credit.values, 40); D.rates.mort = r(D.rates.mort, 72); D.rates.cred = r(D.rates.cred, 72); D.dlq.values = r(D.dlq.values, 72); },
  },
  'bill-default-rate-trend': {
    controls: 1, // 석 달 자료라 기간 단추가 하나
    t: {
      ind: [['월', '금속', '식품', '운송'], ['2031-11', 1, 2, 3], ['2031-12', 2, 2, 2], ['2032-01', 4, 3, 1]],
      reg: [['월', '지역', '부도 업체 수(곳)', '부도 어음 금액(백만원)', '교환 회부 금액(억원)'], ...cross(['2031-11', '2031-12', '2032-01'], ['동부', '서부', '남부'],
        [[[3, 100, 100], [2, 50, 100], [1, 50, 100]], [[2, 100, 100], [2, 100, 100], [2, 100, 100]], [[5, 600, 100], [2, 200, 100], [1, 100, 100]]])],
      set: [['항목', '값'], ['빨갛게 표시할 전국과의 차이(%p)', 1.5]],
    },
    // 1월 (600+200+100)/300=3.00%, 12월 300/300=1.00% / 업체 4+3+1=8 / 석 달 (200+300+900)/900=1.56%
    want: ['3.00%', '▲ 2.00%p', '8곳', '기간 부도율 1.56%', '최근 3개월', '금속', '남부', '1.50%p 이상'],
    bad: [
      [(t) => { t.ind[2][1] = 9; }, /업종별 부도 업체 수 3행 1열.*업종별 합 13곳과 지역별 합 6곳/],
      [(t) => { t.reg[1][3] = 999999; }, /지역별 부도 실적 2행 4열.*교환 회부 금액보다 큽니다/],
      [(t) => t.reg.splice(5, 1), /지역별 부도 실적.*(빠진 달|월이 업종별 표와 다릅니다)/],
      [(t) => t.ind.forEach((r, i) => r.push(i ? 6 : '합계')), /1행 5열\(합계\).*빼 주세요/],
    ],
    long(D) { D.months = Array.from({ length: 80 }, (_, i) => D.months[i % 36]); },
  },
  'payment-method-mix': {
    t: {
      use: [['연도', '하루 평균 이용금액(억원)', '하루 평균 이용건수(만건)'], [2031, 100, 10], [2032, 110, 11], [2033, 121, 11], [2034, 242, 22]],
      method: [['연도', '카드류', '전자지갑', '지폐', '상품권', '포인트', '수표'], [2031, 50, 20, 20, 5, 3, 2], [2032, 48, 22, 20, 5, 3, 2], [2033, 45, 25, 20, 5, 3, 2], [2034, 40, 31, 19, 5, 3, 2]],
      sector: [['연도', '서점', '병원'], [2031, 50, 50], [2032, 50, 50], [2033, 50, 50], [2034, 60, 40]],
      set: [['항목', '값'], ['강조할 결제수단', '전자지갑']],
    },
    // 242/121=2배 / 242억÷22만=11만원 / 서점 242×.6=145.2, 121×.5=60.5 → +140.0% / 31-25=6%p
    want: ['+100.0% 전년 대비', '110,000원', '+140.0%', '+6.0%p', '디지털 결제·전자지갑 동향', '전자지갑 하루 평균 이용금액', '상위 2개', '수표'],
    bad: [
      [(t) => { t.method[2][1] = 40; }, /결제수단별 비중 3행 1열.*합이 92입니다/],
      [(t) => { t.set[1][1] = '없는수단'; }, /화면 설정 2행 2열.*중 하나/],
      [(t) => t.sector.splice(1, 1), /업종별 비중: 연도가 이용금액 표와 다릅니다/],
      [(t) => t.use.splice(2, 1), /연도별 이용금액과 건수 3행 1열.*빠진 해/],
    ],
    long(D) { D.years = Array.from({ length: 25 }, (_, i) => 2001 + i); for (const k of ['amount', 'count', 'methodShare', 'sectorShare']) D[k] = Array.from({ length: 25 }, (_, i) => D[k][i % 6]); },
  },
  'loan-to-deposit-ratio': {
    fixed: true,
    t: {
      months: [['월', '예수금(조원)', '주택담보대출(조원)', '가계 기타대출(조원)', '대기업 대출(조원)', '중소기업 대출(조원)', '공공·기타 대출(조원)'], ['2031-12', 200, 50, 20, 30, 40, 10], ['2032-01', 250, 60, 30, 40, 50, 20], ['2032-02', 400, 100, 50, 60, 80, 10]],
      set: [['항목', '값'], ['예대율 참고선(%)', 97.5]],
    },
    // 100+50+60+80+10=300, 300/400=75.0% / 전월 200/250=80.0% / 97.5-75=22.5
    want: ['75.0%', '▼ −5.0%p', '참고선 97.5%까지 22.5%p', '300.0조원', '2032년 2월'],
    bad: [
      [(t) => { t.months[2][1] = 0; }, /월별 예수금과 대출금 3행 2열.*0\.1 이상/],
      [(t) => { t.months[1][3] = 20.25; }, /2행 4열.*소수 첫째 자리/],
      [(t) => t.months.splice(2, 1), /3행 1열.*빠진 달/],
      [(t) => { t.set[1][0] = '기준선'; }, /화면 설정 2행 1열.*예대율 참고선/],
    ],
    long(D) { const r = (a) => Array.from({ length: 60 }, (_, i) => a[i % a.length]); D.deposit = r(D.deposit); for (const k of Object.keys(D.loans)) D.loans[k] = r(D.loans[k]); },
  },
  'bank-delinquency-npl': {
    t: {
      sec: [['월', '부문', '대출 잔액(조원)', '연체 대출(억원)'], ...cross(['2031-12', '2032-01', '2032-02'], ['수출기업', '자영업', '아주 긴 이름의 학자금 대출'], [[[10, 1000], [10, 1000], [20, 2000]], [[10, 1000], [10, 1000], [20, 3000]], [[10, 1000], [10, 2000], [20, 3000]]])],
      bank: [['월', '은행권', '대출 잔액(조원)', '연체 대출(억원)'], ...cross(['2031-12', '2032-01', '2032-02'], ['동네은행', '모바일은행'], [[[30, 3000], [10, 1000]], [[30, 3000], [10, 2000]], [[30, 3000], [10, 3000]]])],
      npl: [['분기', '은행권', '총여신(조원)', '고정이하여신(억원)'], ['2031-Q4', '모바일은행', 10, 200], ['2031-Q4', '동네은행', 30, 1000]],
    },
    // 2월 6000억/40조=1.50%, 1월 5000/40조=1.25% / 자영업 2000/10조=2.00% / 고정이하 1200/40조=0.30%, 모바일은행 200/10조=0.20%
    want: ['1.50%', '▲ 0.25%p', '자영업', '2.00%', '0.30%', '모바일은행 3.00% ▲ 1.00%p 0.20%'],
    bad: [
      [(t) => { t.bank[1][3] = 2900; }, /은행권별 대출과 연체: 2031-12 연체 대출의 합이 3900인데 부문별 표의 합은 4000/],
      [(t) => { t.npl[1][1] = '다른은행'; }, /고정이하여신: 모바일은행 줄이 없습니다/],
      [(t) => { t.sec[1][3] = 200000; }, /부문별 대출과 연체 2행 4열.*대출 잔액보다 큽니다/],
      [(t) => t.sec.splice(9, 1), /부문별 대출과 연체: .*월 목록이 수출기업 줄과 다릅니다/],
    ],
    long(D) { D.months = Array.from({ length: 72 }, (_, i) => D.months[i % 22]); D.quarters = Array.from({ length: 24 }, (_, i) => D.quarters[i % 7]); },
  },
  'small-business-outlook': {
    t: {
      ind: [['업종', '가중치(%)', '전년 동월 대비 매출 증감률(%)'], ['목공', 50, 10], ['제과', 30, -10], ['세탁', 20, 0]],
      index: [['월', '세탁', '목공', '제과'], ['2032-01', 70, 110, 90], ['2032-02', 80, 120, 90]],
      flow: [['월', '업종', '창업(건)', '폐업(건)'], ...cross(['2031-11', '2031-12', '2032-01'], ['목공', '제과', '세탁'], [[[10, 5], [20, 10], [30, 40]], [[10, 5], [20, 10], [30, 40]], [[10, 5], [20, 10], [50, 40]]])],
      set: [['항목', '값'], ['매출 기준 달', '2032-01'], ['조사한 달', '2032-01']],
    },
    // .5×120+.3×90+.2×80=103.0, 전월 55+27+14=96.0 → +7.0 / 5-3+0=+2.0% / 창업 30+60+110=200, 폐업 15+30+120=165 → +35
    want: ['103.0', '+7.0', '+2.0%', '+35', '3개 업종 중 2곳', '2032년 2월 전망', '목공'],
    bad: [
      [(t) => { t.ind[1][1] = 60; }, /업종 목록: 가중치의 합이 110/],
      [(t) => { t.index[0][1] = '세탁소'; }, /업종별 경기전망지수.*(세탁 열이 없습니다|목록에 없는)/],
      [(t) => t.flow.splice(4, 1), /업종별 창업과 폐업.*(빠진 달|월 목록이)/],
      [(t) => { t.index[2][2] = 1200; }, /업종별 경기전망지수 3행 3열.*200 이하/],
    ],
    long(D) { const r = (a) => Array.from({ length: 60 }, (_, i) => a[i % a.length]); D.industries.forEach((d) => { d.index = r(d.index); d.open = r(d.open); d.close = r(d.close); }); },
  },
};
for (const [slug, c] of Object.entries(CASES)) {
  const F = curated(slug);
  test(slug + ': 정의가 자료와 표를 그대로 오간다', () => assert.ok(check(F).cells > 0));
  test(slug + ': 처음 열면 가상 데이터 표시가 그대로 있다', () => {
    const p = open(F, undefined, { session: { m: {} } });
    assert.match(page(p), /가상 데이터/); assert.equal(p.document.querySelector('.fake').hidden, false); assert.equal(p.document.querySelectorAll('.pst textarea').length, Object.keys(c.t).length);
  });
  test(slug + ': 다른 자료를 붙여 넣고 적용, 저장한다', () => {
    const session = { m: {} }, old = (c.fixed ? [] : strings(load(F).D).filter((s) => s.length > 1)).concat(['2020년', '2021년', '2022년', '2023년', '2024년', '2025년', '2026년']);
    const a = open(F, undefined, { session }), defs = load(F).P.tables;
    a.document.querySelectorAll('.pst textarea').forEach((ta, i) => { ta.value = toText(c.t[defs[i].id]); ta.dispatch('input'); });
    button(a, '내용 확인').click();
    assert.match(a.document.querySelector('.pst').textContent, /읽었습니다/, a.document.querySelector('.pst [role="status"]')?.textContent);
    button(a, '화면에 적용').click(); assert.equal(session.reloads, 1);
    const p = open(F, undefined, { session });
    clean(p, old, '적용'); for (const w of c.want) assert.ok(page(p).includes(w), `“${w}”가 없음: ${page(p)}`);
    assert.ok(exercise(p, (w) => clean(p, old, w)) >= (c.controls ?? 2));
    if (c.controls === 0) for (const [id, w] of c.hover) { p.document.querySelector(`#${id} svg`).querySelectorAll('rect').at(-1).dispatch('pointermove', { clientX: 0 }); assert.equal(p.text('tip'), w); }
    button(p, '내 자료 담아 HTML로 저장').click(); assert.equal(p.blobs.length, 1);
    const q = open(p.blobs[0], undefined, { session: { m: {} } });
    clean(q, old, '저장본'); for (const w of c.want) assert.ok(page(q).includes(w), '저장본에 없음 ' + w);
    for (const width of [342, 676, 1124]) layout(open(F, undefined, { session, width }), slug + ' ' + width);
  });
  test(slug + ': 틀린 자료는 자리와 이유를 알리고 막는다', () => {
    const s = load(F); assert.equal(read(s, c.t).errs.length, 0);
    for (const [spoil, why] of c.bad) { const t = structuredClone(c.t); spoil(t); const r = read(s, t); assert.equal(r.data, undefined); assert.ok(r.errs.some((e) => why.test(e)), `${why} ← ${r.errs.join(' / ')}`); }
  });
  test(slug + ': 긴 기간도 글자가 겹치지 않는다', () => {
    const s = load(F), D = JSON.parse(JSON.stringify(s.D)); c.long(D);
    const r = read(s, tables(s, D)); assert.deepEqual([...r.errs], []);
    for (const width of [342, 676, 1124]) { const p = open(F, JSON.parse(JSON.stringify(r.data)), { width }); layout(p, slug + ' ' + width); exercise(p, (w) => layout(p, w)); assert.doesNotMatch(p.document.body.innerHTML.replace(/<script>[\s\S]*?<\/script>/g, ''), /NaN|undefined|Infinity/); }
  });
}
test('음수가 될 수 있는 값은 막지 않는다: 매출 증감률, 대출금리', () => {
  const s = load(curated('small-business-outlook')); assert.equal(read(s, tables(s)).data.industries[0].sales, -2.5);
  const h = load(curated('household-debt-loan-rates')), t = structuredClone(CASES['household-debt-loan-rates'].t); t.rates[1][1] = -0.1;
  const r = read(h, t); assert.deepEqual([...r.errs], []); assert.equal(r.data.rates.mort[0], -0.1);
});
test('어음부도율: 36개월이 넘거나 12개월로 나누어지지 않으면 전체 기간 단추가 생긴다', () => {
  const F = curated('bill-default-rate-trend'), D = JSON.parse(JSON.stringify(load(F).D)), seg = (d) => open(F, d).document.querySelectorAll('#seg button').map((b) => b.dataset.n).join();
  assert.equal(seg(D), '12,24,36'); D.months = D.months.slice(0, 18); assert.equal(seg(D), '12,18');
});

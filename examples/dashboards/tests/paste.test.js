'use strict';
// "내 자료 넣기": 이름·기간·개수·숫자를 모두 바꾼 자료를 실제 상자에 붙여넣고, 새로 고친 화면과 저장한 파일을 본다.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { open } = require('./dom'), INITIAL = require('./initial-text.json');
const ROOT = path.join(__dirname, '..', '..', '..');
const file = s => path.join(__dirname, '..', 'curated', s + '.html'), html = s => fs.readFileSync(file(s), 'utf8');
const lib = () => import(path.join(ROOT, 'paste', 'check.mjs'));
const BROKEN = /NaN|undefined|Infinity|\[object|null/;
const month = (start, n) => Array.from({ length: n }, (_, i) => { const [y, m] = start.split('-').map(Number), t = y * 12 + m - 1 + i; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; });
const tsv = rows => rows.map(r => r.join('\t')).join('\n');
const squash = s => s.replace(/\s+/g, ' ');

/** 화면 전체(속성과 그래프 포함)에 깨진 값이 없는지 */
function sound(p, where) {
  assert.deepEqual(p.errors.map(e => e.stack), [], where);
  for (const k of p.doc.body.kids) if (!['script', '#comment'].includes(k.tag)) assert.doesNotMatch(k.outerHTML.replace(/ style="[^"]*display:none[^"]*"/g, ''), BROKEN, where);
}
/** 붙여넣기 → 내용 확인 → 화면에 적용 → 새로 고침 */
function paste(slug, tables) {
  const names = open(html(slug)).ctx.PASTE_API, p = open(html(slug));
  assert.ok(names);
  const areas = p.all('.pst textarea');
  Object.values(tables).forEach((rows, i) => areas[i].enter(tsv(rows)));
  p.button('내용 확인').click();
  const say = p.q('.pst [role="status"]').textContent;
  if (p.button('화면에 적용').disabled) return { say };
  p.button('화면에 적용').click(); assert.equal(p.reloads, 1);
  return { say, page: open(html(slug), { storage: p.storage }) };
}
/** 보이는 단추를 모두 누르고 선택지를 모두 골라 본다. 누를 때마다 화면이 멀쩡해야 한다. */
function poke(p) {
  let n = 0;
  const mine = x => !x.closest('.pst');
  for (const s of p.all('select').filter(mine)) for (const v of s.querySelectorAll('option').map(o => o.value)) { s.pick(v); sound(p, s.id + '=' + v); n++; }
  for (const b of p.all('button').filter(mine)) { const id = b.id, t = b.textContent; if (b.parentNode) { b.click(); sound(p, id + t); n++; } }
  for (const c of p.all('input').filter(x => mine(x) && x.type === 'checkbox')) { c.click(); sound(p, c.value); c.click(); n++; }
  for (const r of p.all('input').filter(x => x.type === 'range')) for (const v of ['0', r.max]) { r.enter(v); sound(p, r.id + v); n++; }
  p.resize(); sound(p, '크기 바꿈');
  return n;
}
const csvOf = p => p.doc.saved.filter(f => /csv$/.test(f.name));

const CASES = {
  'semiconductor-export-trend': {
    tables: () => {
      // 네 품목(하나 뺌), 2021-03부터 40개월. 1년에 100씩 는다
      const ms = month('2021-03', 40), items = ['배터리셀', '양극재', '분리막', '동박'];
      return { months: [['월', ...items], ...ms.map((m, i) => [m, 200 + i, 100 + i, 50.5, 20])],
        share: [['품목', '월', '독일', '폴란드', '헝가리'], ...items.flatMap(n => [[n, '2021-03', 50, 20, 10], [n, '2024-06', 40, 30, 20]])] };
    },
    // 239.0 / 227.0 = +5.29%, 전체 239+139+50.5+20 = 448.5, 239/448.5 = 53.29%
    want: [/배터리셀 수출액, 2024년 6월 239\.0/, /▲ 5\.3%/, /4개 품목 중 비중53\.3%/, /독일40\.0%/, /폴란드30\.0%/, /기타10\.0%/, /전체 4개 품목448\.5/],
    old: /D램|낸드|시스템반도체|OLED|LCD|중국|홍콩|베트남|2026년/,
    bad: [
      ['35개월뿐', t => { t.months.splice(36); t.share.forEach(r => { if (r[1] === '2024-06') r[1] = '2024-01'; }); }, /36개월 이상/],
      ['비중 합이 100% 초과', t => { t.share[2][2] = 70; }, /배터리셀.*100%를 넘습니다/],
      ['마지막 달이 아닌 달', t => { t.share[2][1] = '2024-05'; }, /3행 2열\(월\).*마지막 달/],
      ['0인 달', t => { t.months[5][1] = 0; }, /6행 2열\(배터리셀\).*0\.1 이상/],
      ['소수 둘째 자리', t => { t.months[5][1] = 12.34; }, /소수 첫째 자리까지/],
      ['기타 열', t => { t.share[0][2] = '기타'; }, /기타는 적지 않습니다/],
      ['품목 이름이 다름', t => { t.share[1][0] = '베터리셀'; }, /월별 수출액 표에 없는 품목/],
    ],
  },
  'regional-population-jobs-compare': {
    tables: () => ({
      regions: [['시도', '권역', '인구(명)', '사업체(곳)', '취업자(명)', '처음 선택'], ['가람특별자치시', '중부권', '1,000,000', 100000, 500000, '예'], ['나루', '중부권', 600000, 50000, 330000, '아니오'], ['다온', '해안권', 400000, 0, 200000, '예'], ['라임', '산간권', 500000, 40000, 250000, '아니오']],
      setting: [['항목', '값'], ['인구 기준 시점', '2031년 6월 말'], ['사업체 기준 시점', '2030년'], ['취업자 기준 시점', '2031년 상반기'], ['한 번에 고르는 권역', '해안권, 산간권']],
    }),
    // 100만 + 40만 = 140만, 전국 250만 → 56.0%
    want: [/선택 지역 인구 1,400,000명/, /전국 2,500,000명 가운데 56\.0%/, /해안권만\s*산간권만/, /기준 2031년 6월 말/, /사업체는 2030년 값이라 시점이 다릅니다/, /가람특별자치시1,000,000100,00010\.0명/],
    old: /서울|인천|부산|수도권|광역시|제주|2025년|2024년/,
    bad: [
      ['합계 줄', t => { t.regions[4][0] = '전국'; }, /5행 1열\(시도\).*합계 줄은 빼/],
      ['겹친 이름', t => { t.regions[2][0] = '다온'; }, /같은 이름이 두 번/],
      ['없는 권역 단추', t => { t.setting[4][1] = '수도권'; }, /권역 열에 없는/],
      ['예·아니오가 아님', t => { t.regions[1][5] = 'O'; }, /예, 아니오 중 하나/],
      ['설정 줄이 빠짐', t => { t.setting.splice(2, 1); }, /사업체 기준 시점.*줄이 없습니다/],
    ],
  },
  'tourism-receipts-breakdown': {
    tables: () => ({ months: [['월', '관광수입(백만 달러)', '기타', '호주', '프랑스', '태국'], ...month('2029-04', 18).map((m, i) => [m, 1000 + i * 10, 10, 20, 30 + i, 40])] }),
    // 마지막 2030-09: 10+20+47+40 = 117만 명, 전년 10+20+35+40 = 105 → +11.43%, 1,170/1.17 = 1,000달러
    want: [/2030년 9월 외래객 입국자 117\.0만 명 ▲ 11\.4%/, /1,170백만 달러/, /1인당 지출 1,000달러/, /최대 국적 비중 프랑스 40\.2%/, /기타를 뺀 3개 국적/, /기타10\.08\.5%/],
    old: /중국|일본|대만|미국|베트남|2025년|2026년/,
    bad: [
      ['12개월뿐', t => { t.months.splice(13); }, /13개월 이상/],
      ['빠진 달', t => { t.months.splice(4, 1); }, /5행 1열\(월\).*빠진 달/],
      ['국적 6개', t => { t.months.forEach((r, i) => r.push(...(i ? [1, 1, 1] : ['몽골', '인도', '영국']))); }, /국적은 5개까지/],
      ['관광수입 0', t => { t.months[3][1] = 0; }, /4행 2열.*0보다 커야/],
      ['입국자가 모두 0', t => { t.months[3].splice(2, 4, 0, 0, 0, 0); }, /모두 0인 달/],
    ],
  },
  'carbon-cost-calculator': {
    tables: () => ({
      setting: [['항목', '값'], ['연간 배출량(tCO2eq)', 2000.5], ['무상할당량(tCO2eq)', 500], ['부문별 배출량 기준 연도', 2031]],
      sectors: [['부문', '기준 연도 배출량(백만 tCO2eq)', '전년 배출량(백만 tCO2eq)'], ['제철', 60, 50], ['해운', 30, 0], ['축산', 10, 20]],
      prices: [['월', '월평균 가격(원/tCO2eq)'], ...month('2031-05', 15).map((m, i) => [m, 20000 + i * 100])],
    }),
    // (2,000.5 − 500) × 21,400 = 32,110,700원, 합계 100 / 전년 70 = +42.86%, 전년 동월 21,400/20,200 = +5.94%
    want: [/32,110,700원/, /국가 총배출량 · 2031년 100\.0백만/, /▲ 42\.9% 전년 대비 \(2030년 70\.0\)/, /2032-07/, /제철60\.060\.0%▲ 20\.0%/, /해운30\.030\.0%비교 불가/, /15개월 최저가\(2031-05, 20,000원\)/, /▲ 5\.9%/],
    old: /전환\(발전|수송|산업공정|농업|폐기물|2023년|2022년|2026-11|24개월/,
    bad: [
      ['합계 줄', t => { t.sectors[3][0] = '합계'; }, /합계 줄은 빼/],
      ['가격이 소수', t => { t.prices[2][1] = 9120.5; }, /3행 2열.*정수로/],
      ['12개월뿐', t => { t.prices.splice(13); }, /13개월 이상/],
      ['배출량 음수', t => { t.setting[1][1] = -1; }, /2행 2열\(값\).*0 이상/],
      ['소수 넷째 자리', t => { t.setting[1][1] = 1.0005; }, /소수 셋째 자리/],
    ],
  },
  'power-mix-reserve-margin': {
    tables: () => ({
      years: [['연도', '최대전력(GW)', '공급능력(GW)', '신재생', '수력', '무연탄', '가스'], [2031, 80, 90, 20, 30, 40, 10], [2032, 85, 95, 30, 30, 40, 0], [2033, 100, 95, 50, 25, 100, 25]],
      setting: [['항목', '값'], ['신재생과 견줄 전원', '무연탄']],
    }),
    // 50/200 = 25%, 전년 30/100 = 30% → −5.0%p, (95−100)/100 = −5%
    want: [/2033년 신재생 발전 비중 25\.0%/, /▼ 5\.0%p · 전년 30\.0%/, /무연탄 발전량의 50%/, /공급예비율−5\.0%/, /5\.0 GW 부족/, /가스.*신규/, /최대전력 2031년 80\.0 GW → 2033년 100\.0 GW/],
    old: /원자력|석탄|LNG|2025년|2018년/,
    bad: [
      ['전원 5개 추가', t => { t.years.forEach((r, i) => r.push(...(i ? [1, 1] : ['조력', '바이오']))); }, /4개까지/],
      ['없는 전원과 견줌', t => { t.setting[1][1] = '석탄'; }, /2행 2열.*전원 열에 없는/],
      ['최대전력 0', t => { t.years[1][1] = 0; }, /2행 2열\(최대전력\(GW\)\).*0\.1 이상/],
      ['한 해뿐', t => { t.years.splice(2); }, /2년 이상/],
      ['빠진 해', t => { t.years.splice(2, 1); }, /빠진 해가/],
    ],
  },
  'health-insurance-reserve-forecast': {
    tables: () => ({
      years: [['연도', '수입(조원)', '지출(조원)', '장기요양 수급자(만명)'], [2022, 100, 90, 60], [2023, 100, 90, 55], [2024, 100, 110, 52], [2025, 100, 90, 51], [2026, 100, 105, 50], [2027, 100, 90, 48]],
      setting: [['항목', '값'], ['첫해 직전 연말 적립금(조원)', -5]],
    }),
    // −5 +10 +10 −10 +10 −5 +10 = 20.0조원, 20 × 12 / 90 = 2.7개월, 지출 (90/110)^(1/3) − 1 = −6.5%
    want: [/2022–2027년/, /6년 치/, /\+10\.0조원/, /누적 적립금\(연말\)20\.0조원월평균 지출의 2\.7개월분/, /많았던 해: 2024, 2026년/, /2\.4만명씩 줄었습니다/, /2028년 이후는/, /2027년 보험료율은 이 표에 없습니다/, /지출 -6\.5%/],
    old: /샘플|2016–|2,?015년 말/,
    bad: [
      ['세 해뿐', t => { t.years.splice(4); }, /4년 이상/],
      ['지출 0', t => { t.years[2][2] = 0; }, /3행 3열\(지출\(조원\)\).*0\.1 이상/],
      ['단위가 섞임', t => { t.years[6][1] = 1000; }, /7행 2열.*범위\(-20~30%\)/],
      ['순서가 거꾸로', t => { t.years.splice(1, 2, t.years[2], t.years[1]); }, /오래된 것부터/],
    ],
  },
};

for (const [slug, c] of Object.entries(CASES)) {
  test(slug + ': 정의 검사, 부품 최신', async () => {
    const { check } = await lib(), { inject } = await import(path.join(ROOT, 'paste', 'build.mjs'));
    assert.ok(check(file(slug)).cells > 0);
    assert.equal(inject(html(slug)), html(slug), 'node paste/build.mjs를 다시 돌리세요');
  });
  test(slug + ': 처음 화면의 글자와 입력값은 고치기 전과 같다', () => {
    const p = open(html(slug)); sound(p, '처음');
    assert.equal(p.text(), INITIAL[slug].text);
    for (const [id, v] of Object.entries(INITIAL[slug].inputs)) assert.equal(p.$(id).value, v, id);
    assert.ok(poke(p) > 3);
  });
  test(slug + ': 다른 자료를 붙여넣으면 그 자료로 그린다', () => {
    const { page: p, say } = paste(slug, c.tables());
    assert.ok(p, say); sound(p, '적용');
    const text = p.text();
    for (const w of c.want) assert.match(text, w);
    assert.match(p.doc.body.seen, /직접 넣은 자료입니다/);
    const clean = where => { const body = p.doc.body.kids.filter(k => k.tag !== 'script' && !(k.className || '').includes('pst')); assert.doesNotMatch(body.map(k => k.seen).join(' ') + p.all('svg').map(s => s.outerHTML).join(), c.old, where); assert.doesNotMatch(p.text(), /가상|지어낸|샘플/, where); };
    clean('적용'); assert.ok(poke(p) > 3); clean('눌러 본 뒤');
    for (const f of csvOf(p)) { assert.doesNotMatch(f.name + f.blob.text, /가상|샘플/); assert.doesNotMatch(f.blob.text, BROKEN); }
    if (/id="(csv|btnCsv)"/.test(html(slug))) assert.ok(csvOf(p).length > 0, 'CSV 단추');
  });
  test(slug + ': 저장한 HTML을 열면 임시 저장 없이도 같은 화면', () => {
    const { page: p } = paste(slug, c.tables());
    p.button('내 자료 담아 HTML로 저장').click();
    const q = open(p.doc.saved[0].blob.text); sound(q, '저장본');
    assert.equal(q.text(), p.text());
  });
  for (const [name, spoil, msg] of c.bad) test(`${slug}: 막는다 - ${name}`, () => {
    const t = c.tables(); spoil(t);
    const r = paste(slug, t);
    assert.equal(r.page, undefined, '틀린 자료를 받아들임'); assert.match(squash(r.say), msg);
  });
}

// 가장 작은 자료, 큰 자료, 값이 모두 같은 자료
const years = (y, n, f) => Array.from({ length: n }, (_, i) => [y + i, ...f(i)]);
const HEAD = Object.fromEntries(Object.entries(CASES).map(([s, c]) => [s, Object.fromEntries(Object.entries(c.tables()).map(([k, r]) => [k, r[0]]))]));
const semi = (n, v) => ({ months: [['월', '유리'], ...month('2020-01', n).map(m => [m, v])], share: [['품목', '월', '칠레'], ['유리', '2020-01', 100], ['유리', month('2020-01', n)[n - 1], 0]] });
const price = (n, v) => ({ prices: [HEAD['carbon-cost-calculator'].prices, ...month('2020-01', n).map(m => [m, v])] });
const SIZES = {
  'semiconductor-export-trend': [semi(36, 7), semi(120, 0.1)],
  'regional-population-jobs-compare': [
    { regions: [HEAD['regional-population-jobs-compare'].regions, ['한곳', '한권역', 1, 0, 0, '아니오']], setting: [['항목', '값'], ['인구 기준 시점', '2030년'], ['사업체 기준 시점', '2030년'], ['취업자 기준 시점', '2030년'], ['한 번에 고르는 권역', '']] },
    { regions: [HEAD['regional-population-jobs-compare'].regions, ...Array.from({ length: 250 }, (_, i) => ['고을' + i, '권역' + i % 9, 1000 + i, 10 + i, 500, '예'])], setting: [['항목', '값'], ['인구 기준 시점', '2030년'], ['사업체 기준 시점', '2030년'], ['취업자 기준 시점', '2030년'], ['한 번에 고르는 권역', '권역3']] }],
  'tourism-receipts-breakdown': [
    { months: [['월', '관광수입(백만 달러)', '기타', '몽골'], ...month('2020-01', 13).map(m => [m, 0.5, 0, 0.1])] },
    { months: [['월', '관광수입(백만 달러)', '기타', '가', '나', '다', '라', '마'], ...month('2020-01', 60).map(m => [m, 5000, 1, 1, 1, 1, 1, 1])] }],
  'carbon-cost-calculator': [{ setting: CASES['carbon-cost-calculator'].tables().setting, sectors: [HEAD['carbon-cost-calculator'].sectors, ['하나', 0.1, 0]], ...price(13, 1) }, { setting: CASES['carbon-cost-calculator'].tables().setting, sectors: CASES['carbon-cost-calculator'].tables().sectors, ...price(120, 15000) }],
  'power-mix-reserve-margin': [
    { years: [['연도', '최대전력(GW)', '공급능력(GW)', '신재생', '수력'], ...years(2030, 2, () => [1, 1, 0, 0])], setting: [['항목', '값'], ['신재생과 견줄 전원', '수력']] },
    { years: [['연도', '최대전력(GW)', '공급능력(GW)', '신재생', '수력', '화력', '조력', '풍력 밖'], ...years(1990, 40, i => [50 + i, 60 + i, i, 1, 1, 1, 1])], setting: [['항목', '값'], ['신재생과 견줄 전원', '화력']] }],
  'health-insurance-reserve-forecast': [
    { years: [HEAD['health-insurance-reserve-forecast'].years, ...years(2030, 4, () => [1, 1, 0.1])], setting: [['항목', '값'], ['첫해 직전 연말 적립금(조원)', 0]] },
    { years: [HEAD['health-insurance-reserve-forecast'].years, ...years(1997, 30, i => [10 + i, 11 + i, 5])], setting: [['항목', '값'], ['첫해 직전 연말 적립금(조원)', -3]] }],
};
for (const [slug, list] of Object.entries(SIZES)) test(slug + ': 가장 작은 자료와 큰 자료도 그린다', () => {
  for (const t of list) { const { page, say } = paste(slug, t); assert.ok(page, say); sound(page, '크기'); assert.doesNotMatch(page.text(), /가상|샘플/); if (Object.values(t)[0].length < 200) assert.ok(poke(page) > 0); }
});

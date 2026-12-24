// "내 자료 넣기": 양식 왕복, 전혀 다른 자료로 화면 열기, 화면마다 틀린 자료 막기
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, load, read, tables } from '../../../paste/check.mjs';
import { engine, inject } from '../../../paste/build.mjs';
import { open, curated, parseHtml } from './dom.mjs';

const SLUGS = ['elderly-pension-recipients', 'labor-union-density', 'insurance-loss-ratio', 'child-allowance-parent-benefit', 'rd-patent-trend', 'self-employed-industry-age', 'local-finance-self-reliance'];
const plain = (x) => JSON.parse(JSON.stringify(x));

// 부품이 쓰는 DOM 함수 가운데 dom.mjs에 없는 것을 이 파일에서만 채운다
Object.assign(parseHtml('').constructor.prototype, {
  append(...a) { a.forEach((n) => this.appendChild(n)); },
  prepend(n) { this.insertBefore(n, this.firstChild); },
  before(n) { this.parentNode.insertBefore(n, this); },
  after(n) { const s = this.parentNode.childNodes; this.parentNode.insertBefore(n, s[s.indexOf(this) + 1]); },
  replaceChildren(...a) { this.childNodes = []; this.append(...a); },
});
/** 임시 저장소에 자료가 있는 상태로 연다. 부품이 DATA를 바꾸고 가상 문구를 숨기는 실제 경로다. */
function openMine(slug, data) {
  const saved = data ? JSON.stringify(JSON.stringify({ data, at: '2030-01-02' })) : 'null';
  const shim = `(function(){var d=document;d.documentElement=d.querySelector('html');d.head=d.querySelector('head');d.title=d.querySelector('title').textContent;
    window.location={pathname:'/x',reload:function(){}};window.sessionStorage={getItem:function(){return ${saved.replaceAll('</', '<\\/')}},setItem:function(){},removeItem:function(){}}})();\n`;
  const p = open(curated(slug), { width: 326, edit: (h) => h.replace('<script>\n', () => '<script>\n' + shim) });
  p.document.dispatch('DOMContentLoaded');
  return p;
}
/** 사람에게 보이는 글자와 읽어 주는 이름 */
function shown(p, skip = () => false) {
  const out = [];
  (function walk(n) {
    if (n.data !== undefined) { out.push(n.data); return; }
    if (['SCRIPT', 'STYLE', 'TITLE'].includes(n.tagName) && n.parentNode.tagName !== 'G' || n.hidden || n.classList.contains('pst') || skip(n)) return;
    for (const a of ['aria-label', 'title', 'data-name']) if (n.getAttribute(a)) out.push(n.getAttribute(a));
    n.childNodes.forEach(walk);
  })(p.document.body);
  return out.join(' ').replace(/\s+/g, ' ');
}
/** 좌표와 글자에 깨진 값이 없는지 */
function sound(p, where) {
  assert.equal(p.$('dataErr').hidden, true, where + ' ' + p.text('dataErr'));
  const h = p.document.body.outerHTML.replace(/<script[\s\S]*?<\/script>/g, '');
  assert.doesNotMatch(h, /NaN|undefined|Infinity|\bnull\b/, where);
}
/** 그래프 글자가 그림 밖으로 나가지 않는지. 글자 폭은 common.test.mjs와 같은 어림이다. */
function inside(p) {
  let n = 0;
  for (const svg of p.document.querySelectorAll('svg')) for (const t of svg.querySelectorAll('text')) {
    const W = +(svg.getAttribute('viewBox') || '').split(' ')[2]; if (!W) continue;
    const size = +(t.getAttribute('font-size') || 12), w = size * [...t.textContent].reduce((s, c) => s + (/[가-힣]/.test(c) ? 0.92 : c === '%' ? 0.9 : /[ .,·()]/.test(c) ? 0.3 : 0.6), 0);
    const x = +t.getAttribute('x'), a = t.getAttribute('text-anchor'), l = x - (a === 'end' ? w : a === 'middle' ? w / 2 : 0);
    n++; assert.ok(l >= -0.5 && l + w <= W + 0.5, `${t.textContent} ${l.toFixed(1)}~${(l + w).toFixed(1)} / ${W}`);
  }
  assert.ok(n > 0);
}
/** 단추, 선택지, 눌러지는 막대를 모두 눌러 본다. 고칠 때마다 확인한다. */
function pressAll(p) {
  let n = 0; const mine = (e) => !e.closest('.pst');
  for (const s of p.document.querySelectorAll('select').filter(mine)) {
    const id = s.id, vals = s.querySelectorAll('option').map((o) => o.attrs.value ?? o.textContent), first = s.value;
    for (const v of [...vals, first]) { p.set(id, v); sound(p, `${id}=${v}`); n++; }
  }
  for (const sel of ['button', '[role=button]']) for (let i = 0; ; i++) {
    const b = p.document.querySelectorAll(sel).filter(mine)[i]; if (!b) break;
    b.click(); sound(p, `${sel} ${i} ${b.textContent.trim()}`); n++;
  }
  assert.ok(n >= 2, '누른 것 ' + n);
}
const parse = (slug, t) => { const r = read(load(curated(slug)), t); assert.deepEqual([...r.errs], []); return plain(r.data); };
/** 표 → read → 화면. 새 이름은 나오고 옛 이름과 가상 문구는 없어야 한다. */
function swapIn(slug, t, { fresh, gone, skip }) {
  const data = parse(slug, t), p = openMine(slug, data), first = shown(p, skip);
  sound(p, '처음'); inside(p);
  for (const w of fresh) assert.ok(first.includes(w), '새 이름이 없음: ' + w);
  for (const w of gone) assert.ok(!first.includes(w), '옛 이름이 남음: ' + w);
  assert.doesNotMatch(shown(p) + p.document.title, /가상|지어낸/);
  return { p, data, all: () => { pressAll(p); const s = shown(p, skip); for (const w of gone) assert.ok(!s.includes(w), '눌러 본 뒤 옛 이름이 남음: ' + w); assert.doesNotMatch(s, /가상|지어낸/); } };
}
/** 양식의 한 곳을 고친 자료는 오류가 나야 한다. */
function rejects(slug, cases) {
  const s = load(curated(slug));
  for (const [id, change, want] of cases) {
    const t = tables(s), r = change(t[id], t) || t[id]; t[id] = r;
    const got = read(s, t);
    assert.ok(got.errs.some((e) => want.test(e)), `${want}\n${[...got.errs].slice(0, 5).join('\n')}`); assert.equal(got.data, undefined);
  }
}

for (const slug of SLUGS) {
  test(slug + ': 양식 왕복과 부품', () => {
    const h = readFileSync(curated(slug), 'utf8');
    assert.equal(inject(h, engine()), h, 'node paste/build.mjs를 다시 돌리세요');
    assert.ok(check(curated(slug)).cells > 0);
    assert.match(h, /화면의 '내 자료 넣기'로도 바꿀 수 있/);
  });
  test(slug + ': 처음에는 가상 표시가 그대로이고 부품 상자가 붙는다', () => {
    const p = openMine(slug, null);
    assert.match(shown(p), /가상 데이터/);
    assert.equal(p.document.querySelectorAll('.pst').length, 1);
    assert.ok(p.document.querySelectorAll('[data-fake]').every((e) => !e.hidden));
  });
}

test('고령인구: 지역 4곳, 다른 연도', () => {
  const { p, all } = swapIn('elderly-pension-recipients', {
    years: [['연도', '전국 인구(만 명)', '65세 이상(만 명)', '0~14세(만 명)', '국민연금 수급자(만 명)', '노령연금 평균 수급액(만 원)'], ['1998년', '2,000', 300, 400, 50.5, 20], [1999, 2000, 320, 390, 60, 22.5], [2000, 2000, 500, 250, 45, 21]],
    regions: [['지역', '인구(만 명)', '65세 이상(만 명)'], ['북촌', 800, 100], ['남촌', 700, 350], ['서촌', 400, 40], ['동촌', 100, 10]],
    set: [['항목', '값'], ['인구 기준', '장래추계 기준']],
  }, { fresh: ['북촌', '남촌', '장래추계 기준', '2000년'], gone: ['가람', '도담', '2016', '2025', '주민등록 기준'] });
  assert.equal(p.text('leadVal'), '25.0%');                       // 500 ÷ 2000
  assert.equal(p.text('k2v'), '200.0');                           // 500 ÷ 250
  assert.match(p.text('k3d'), /▼ 25\.0%/);                        // 15 ÷ 60
  assert.match(p.text('sidoBody'), /^1남촌50\.0%/);                // 350 ÷ 700
  assert.match(p.text('regionSum'), /지역 합계 = 전국 \(인구 2,000만 명, 65세 이상 500만 명\)/);
  assert.equal(p.text('allBtn'), '4개 전체');
  assert.match(p.document.querySelector('.pst').parentNode.textContent, /직접 넣은 자료입니다\(2030-01-02 적용\)/);
  all();
});
test('고령인구: 틀린 자료를 막는다', () => rejects('elderly-pension-recipients', [
  ['regions', (t) => t.slice(0, -1), /인구 합계가 980만 명인데.*2025년 값은 1000만 명/],
  ['regions', (t) => { t.push(['전국', 1000, 300]); }, /19행 1열.*합계 줄은 빼/],
  ['regions', (t) => { t[2][0] = '가람'; }, /3행 1열.*같은 지역이 두 번/],
  ['regions', (t) => { t[1][2] = 101; }, /2행 3열.*인구보다 많습니다/],
  ['years', (t) => { t[3][3] = 0; }, /4행 4열.*0보다 커야/],
  ['years', (t) => { t[3][2] = 900; }, /4행 2열.*더한 수보다 적습니다/],
  ['years', (t) => { t.splice(4, 1); }, /5행 1열.*빠진 해/],
]));
test('고령인구: 지역마다 반올림한 값의 작은 차이는 받는다', () => {
  const s = load(curated('elderly-pension-recipients')), t = tables(s); t.regions[1][1] = 103;   // 합계 1,003, 전국 1,000
  assert.deepEqual([...read(s, t).errs], []);
  t.regions[1][1] = 110; assert.ok(read(s, t).errs.length);                                      // 17곳이 0.5씩이면 많아야 9
});

const OLD_IND = ['제조업', '건설업', '도소매업', '숙박·음식점업', '금융·보험업', '공공행정', '정보통신업'];
test('노동조합: 산업 3개, 다른 연도', () => {
  const rows = [['가죽업', 2001, 100, 10, 20], ['가죽업', 2002, 200, 50, 60], ['유리업', 2001, 300, 30, 30], ['유리업', 2002, 300, 60, 90], ['종이업', 2001, 100, 0, 0], ['종이업', 2002, 500, 40, 50]];
  const { p, all } = swapIn('labor-union-density', { people: [['산업', '연도', '조직대상 근로자(천 명)', '조합원(천 명)', '단체협약 적용(천 명)'], ...rows] },
    { fresh: ['가죽업', '유리업', '종이업', '2002년'], gone: [...OLD_IND, '2014', '2024'] });
  assert.equal(p.text('total'), '15.0%');                         // (50 + 60 + 40) ÷ 1,000
  assert.equal(p.text('totalDelta'), '2001년 8.0%보다 +7.0%p');     // 40 ÷ 500
  assert.equal(p.text('hB'), '산업별 조직률: 최고 가죽업 25.0%, 최저 종이업 8.0%');
  assert.equal(p.text('kRest'), '나머지 2개 산업');
  all();
});
test('노동조합: 틀린 자료를 막는다', () => rejects('labor-union-density', [
  ['people', (t) => { t[1][3] = 2001; }, /2행 4열.*조직대상 근로자 2000천 명보다 많습니다/],
  ['people', (t) => { t[2][2] = 0; }, /3행 3열.*1 이상/],
  ['people', (t) => { t.splice(11, 1); }, /건설업의 연도 목록이 제조업과\(와\) 다릅니다/],
  ['people', (t) => { t.push(['전 산업', 2014, 9999, 1, 1]); }, /합계 줄은 빼/],
  ['people', (t) => t.slice(0, 12), /산업이 2개 이상/],
  ['people', (t) => { t[1][2] = 2000000; }, /2행 3열.*100000 이하/],
]));

test('보험: 부문 3개, 종목 수가 다르고 이름이 길다', () => {
  const L = '아주 길게 적은 새 종목 이름입니다', ys = [2009, 2010];
  const lines = [['공제', '화물', [10, 20], [10, 20], [5, 12]], ['공제', L, [1, 5], [1, 5], [1, 3]], ['재보험', '선박', [30, 40], [20, 25], [10, 20]], ['상조', '장례', [5, 10], [5, 10], [1, 5]]];
  const { p, all } = swapIn('insurance-loss-ratio', {
    lines: [['부문', '종목', '연도', '수입보험료(조원)', '경과보험료(조원)', '발생손해액(조원)'], ...lines.flatMap(([s, n, a, b, c]) => ys.map((y, i) => [s, n, y, a[i], b[i], c[i]]))],
    cost: [['부문', '연도', '사업비(조원)'], ['공제', 2009, 1], ['공제', 2010, 5], ['재보험', 2009, 2], ['재보험', 2010, 8], ['상조', 2009, 1], ['상조', 2010, 2]],
    segs: [['부문', '짧은 이름'], ['재보험', '재보'], ['공제', '공제'], ['상조', '상조']],
  }, { fresh: ['공제', '재보 선박', '2010년'], gone: ['생명보험', '손해보험', '생보', '손보', '보장성', '저축성', '변액', '2019', '2025'], skip: (n) => n.classList.contains('sidenote') });
  assert.match(p.text('hero'), /전체 손해율 · 2010년66\.7%/);         // (12 + 3 + 20 + 5) ÷ (20 + 5 + 25 + 10) = 40 ÷ 60
  assert.match(p.text('mini'), /사업비율20\.0%/);                    // 15 ÷ 75
  assert.equal(p.text('cr'), '86.7%');
  p.document.querySelector('[data-seg="0"]').click();
  assert.match(p.text('hero'), /공제 손해율 · 2010년60\.0%/);         // 15 ÷ 25
  assert.match(p.text('bars'), /…/);
  inside(p);
  all();
});
test('보험: 틀린 자료를 막는다', () => rejects('insurance-loss-ratio', [
  ['cost', (t) => t.filter((r) => r[0] !== '손해보험'), /부문별 사업비: 손해보험 줄이 없습니다/],
  ['cost', (t) => { t.splice(7, 1); }, /부문별 사업비: 생명보험의 연도 목록이 종목별 보험료와 손해액 표/],
  ['segs', (t) => { t[1][0] = '생명'; }, /2행 1열.*없는 부문/],
  ['lines', (t) => t.map((r) => (r[0] === '생명보험' && r[2] === 2021 ? [...r.slice(0, 4), 0, r[5]] : r)), /4행 5열.*모든 종목이 0/],
  ['lines', (t) => { t.push(['전체', '장기', 2019, 1, 1, 1]); }, /합계 줄은 빼/],
  ['lines', (t) => { t.splice(9, 1); }, /생명보험 저축성의 연도 목록/],
]));

const child = (over = {}) => ({
  people: [['연도', '지역', '구분', '0세', '1세', '2세', '3세', '4세', '5세', '6세'],
    [2020, '윗골', '아동수당', 100, 100, 100, 100, 100, 100, ''], [2020, '윗골', '부모급여', 50, 60, '', '', '', '', ''],
    [2020, '아랫골', '아동수당', 10, 10, 10, 10, 10, 0, ''], [2020, '아랫골', '부모급여', 10, 10, '', '', '', '', ''],
    [2021, '윗골', '아동수당', 200, 100, 100, 100, 100, 100, 100], [2021, '윗골', '부모급여', 100, 100, '', '', '', '', ''],
    [2021, '아랫골', '아동수당', 10, 10, 10, 10, 10, 10, 0], [2021, '아랫골', '부모급여', 0, 0, '', '', '', '', ''], [2021, '아랫골', '인구감소 특별지역', 5, 0, 0, 0, 0, 0, 0]],
  regions: [['지역', '권역'], ['윗골', '수도권'], ['아랫골', '비수도권']],
  rates: [['연도', '부모급여 0세(원)', '부모급여 1세(원)', '아동수당(원)', '아동수당 마지막 연령(세)', '한 살 더 받는 출생연도', '비수도권 추가(원)', '인구감소 우대지역 추가(원)', '인구감소 특별지역 추가(원)'],
    [2020, 300000, 200000, 90000, 5, '', 0, 0, 0], [2021, 400000, 200000, 90000, 6, '', 1000, 2000, 10000]],
  ...over,
});
test('아동수당: 지역 2곳, 연령 7칸, 다른 단가', () => {
  const { p, data, all } = swapIn('child-allowance-parent-benefit', child(), { fresh: ['윗골', '아랫골', '2021년', '5~6세'], gone: ['가람', '도담', '2023', '9세만', '5~9세'], skip: (n) => n.tagName === 'DETAILS' });
  assert.deepEqual(data.capital, ['윗골']); assert.equal(data.rates[2021].ext, undefined); assert.equal(data.records[0].pref, undefined);
  assert.equal(p.text('big'), '860명');                            // 800 + 60
  assert.match(p.text('why'), /새로 들어온 6세 100명을 빼면 전년보다 110명 많습니다/);   // 760 − 650
  assert.match(p.text('rate'), /202140만 원20만 원0~6세9만~10만 원/);
  p.set('region', '아랫골'); p.$('stair').querySelector('[data-age="0"]').dispatch('click');
  assert.equal(p.text('per'), '95,500원');                         // 5명 × 91,000 + 5명 × 100,000 = 955,000 ÷ 10
  all();
});
test('아동수당: 아동이 0명인 지역은 1인당 금액을 적지 않는다', () => {
  const p = openMine('child-allowance-parent-benefit', parse('child-allowance-parent-benefit', child()));
  p.set('region', '아랫골'); p.$('stair').querySelector('[data-age="6"]').dispatch('click');
  assert.equal(p.text('per'), '—'); assert.equal(p.text('perD'), '받는 아동이 없습니다');
  assert.match(p.text('rtB'), /아랫골——00/);
});
test('아동수당: 틀린 자료를 막는다', () => rejects('child-allowance-parent-benefit', [
  ['people', (t) => { t[2][3] = 6001; }, /3행 4열.*2023년 가람의 아동수당 6000명보다 많습니다/],
  ['people', (t) => { t[1][11] = 5; }, /2행 12열.*대상이 아닌 연령/],
  ['people', (t) => { t.splice(2, 1); }, /2023년 가람의 부모급여 줄이 없습니다/],
  ['people', (t) => { t.splice(1, 2); }, /2023년 가람 줄이 없습니다/],
  ['people', (t) => t.map((r) => r.slice(0, -1)), /연령 열이 9개입니다/],
  ['people', (t) => { t.find((r) => r[2] === '인구감소 우대지역')[3] = 1401; }, /우대지역과 특별지역을 더한 1401명/],
  ['rates', (t) => { t[4][5] = 2018; }, /5행 6열.*2026년에 9세가 되는 2017년만/],
  ['rates', (t) => { t[4][8] = 1; }, /5행 9열.*커져야/],
  ['regions', (t) => { t[1][1] = '서울권'; }, /2행 2열.*수도권, 비수도권 중 하나/],
]));

test('연구개발: 분야 2개, 다른 연도', () => {
  const { p, all } = swapIn('rd-patent-trend', {
    nation: [['연도', '연구개발 투자액(조원)', '국내총생산(조원)', '전체 특허 출원(건)'], [2010, 4, 100, 1000], [2011, 5, 125, 2000], [2012, 9, 150, 4000]],
    fields: [['연도', '로봇', '우주'], [2010, 100, 0], [2011, 200, 0], [2012, 150, 850]],
  }, { fresh: ['로봇', '우주', '2012년', '핵심 2개 분야'], gone: ['반도체', '이차전지', '디스플레이', '모빌리티', '2019', '2025'] });
  assert.equal(p.text('gdp-v'), '6.00%');                          // 9 ÷ 150
  assert.equal(p.text('rd-delta'), '▲ 80.0%');                     // 4 ÷ 5
  assert.equal(p.text('b-sub'), '2개 분야 합계 1,000건 · 전체 출원의 25.0%');
  assert.match(p.text('b-foot'), /감소 1개.*비교 불가 1개/);
  all();
});
test('연구개발: 틀린 자료를 막는다', () => rejects('rd-patent-trend', [
  ['nation', (t) => { t[7][3] = 40000; }, /8행 4열.*2025년 분야 합계 42700건보다 적습니다/],
  ['nation', (t) => { t[2][2] = 0; }, /3행 3열.*0보다 커야/],
  ['nation', (t) => { t[2][1] = 120000; }, /3행 2열.*국내총생산보다 많습니다/],
  ['fields', (t) => t.slice(0, -1), /분야별 특허 출원의 연도 목록이 연도별 전국 자료/],
  ['fields', (t) => t.map((r, i) => [...r, i ? 1 : '합계']), /1행 9열.*합계 열은 빼/],
]));

test('자영업자: 업종 2개, 연령대 이름과 연도가 다르다', () => {
  const { p, all } = swapIn('self-employed-industry-age', {
    self: [['업종', '연도', '10대', '20대', '34세까지', '49세까지', '그 이상', '고용원 있는 자영업자(천 명)'], ['꽃집', 2004, 10, 10, 10, 10, 10, 5], ['꽃집', 2005, 0, 10, 20, 30, 40, 25], ['책방', 2004, 5, 5, 5, 5, 30, 0], ['책방', 2005, 10, 10, 10, 10, 60, 50]],
    employed: [['연도', '전체 취업자(천 명)'], [2004, 1000], [2005, 800]],
  }, { fresh: ['꽃집', '책방', '34세까지', '2005년'], gone: ['농림어업', '숙박', '교육서비스업', '29세 이하', '60세 이상', '2016', '2025'] });
  assert.equal(p.text('big'), '25.0%');                            // 200 ÷ 800
  assert.equal(p.text('h-dir'), '책방은 그 이상 비중이 60.0%, 전 업종보다 10.0%p 높다');   // 60 ÷ 100, 100 ÷ 200
  assert.equal(p.text('h-hire'), '책방은 100명 중 50명이 고용원 없이 일한다');
  p.set('inN', '200'); assert.equal(p.text('big'), '37.5%');       // 300 ÷ 800
  all();
});
test('자영업자: 틀린 자료를 막는다', () => rejects('self-employed-industry-age', [
  ['self', (t) => t.map((r) => [...r.slice(0, 6), r[7]]), /연령대 열이 4개입니다. 꼭 5개/],
  ['self', (t) => { t[1][7] = 441; }, /2행 8열.*자영업자 440천 명보다 많습니다/],
  ['self', (t) => { t[1] = ['도매·소매업', 2016, 0, 0, 0, 0, 0, 0]; }, /2행 3열.*모두 0/],
  ['employed', (t) => { t[10][1] = 2000; }, /11행 2열.*더한 2790천 명보다 적습니다/],
  ['employed', (t) => { t.pop(); }, /연도별 취업자의 연도 목록이 업종별 표/],
]));

test('지방재정: 지역 3곳, 세목 3개, 다른 연도', () => {
  const { p, all } = swapIn('local-finance-self-reliance', {
    money: [['지역', '회계연도', '예산(조원)', '자체수입(조원)'], ['해솔', 2011, 10, 4], ['해솔', 2012, 20, 10], ['달빛', 2011, 10, 1], ['달빛', 2012, 10, 2], ['별내', 2011, 10, 5], ['별내', 2012, 20, 8]],
    tax: [['지역', '주민세', '담배세', '자동차세분'], ['별내', 1, 2, 3], ['해솔', 5, 2, 1], ['달빛', 1, 0, 0]],
    set: [['항목', '값'], ['올리고 내려 볼 세목', '주민세'], ['세목 설명', ''], ['예산 기준', '일반회계 최종예산']],
  }, { fresh: ['해솔', '달빛', '별내', '주민세 변동 시나리오 (2012년)', '일반회계 최종예산 기준'], gone: ['가람', '도담', '취득세', '지방소비세', '기타 세목', '당초예산', '2020', '2026년 '] });
  assert.equal(p.text('heroVal'), '40.0%');                        // 20 ÷ 50
  assert.equal(p.text('kTax'), '15.00조원');                       // 8 + 1 + 6
  assert.match(p.text('kRankNote'), /최고 해솔, 최저 달빛/);
  p.set('acq', '30'); assert.equal(p.text('heroVal'), '44.2%');    // 주민세 7 × 30% = 2.1, 22.1 ÷ 50
  p.set('region', '별내'); assert.equal(p.text('kRank'), '2위 / 3곳');
  all();
});
test('지방재정: 틀린 자료를 막는다', () => rejects('local-finance-self-reliance', [
  ['tax', (t) => { t[1][1] = 50; }, /2행 1열.*가람.*마지막 연도 자체수입 28조원보다 많습니다/],
  ['tax', (t) => t.map((r, i) => [...r, i ? 0 : '주민세']), /세목이 7개입니다/],
  ['tax', (t) => t.slice(0, -1), /세목별 지방세: 도담 줄이 없습니다/],
  ['money', (t) => { t[2][2] = 0; }, /3행 3열.*0보다 커야/],
  ['money', (t) => { t[2][3] = 31; }, /3행 4열.*예산 30조원보다 많습니다/],
  ['set', (t) => { t[2][1] = '레저세'; }, /3행 2열.*없는 세목/],
  ['set', (t) => t.slice(0, 3), /“세목 설명” 줄이 없습니다/],
]));

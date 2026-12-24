// "내 자료 넣기": 화면마다 다른 자료를 표 글자로 만들어 붙여넣고, 그 DATA로 화면을 실제로 연다
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open, curated } from './dom.mjs';
import { check, load, read, tables } from '../../../paste/check.mjs';

const plain = (x) => JSON.parse(JSON.stringify(x));
/** 첫 달부터 n개월 */
const months = (first, n) => Array.from({ length: n }, (_, i) => { const t = first.slice(0, 4) * 12 + +first.slice(5) - 1 + i; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; });
/** 한 줄이 한 달인 표. cols: { 열: [앞 달들의 값, 마지막 달 값] } */
const wide = (first, n, cols) => [['월', ...Object.keys(cols)], ...months(first, n).map((m, i) => [m, ...Object.values(cols).map(([a, b]) => (i === n - 1 ? b : a))])];
const settings = (o) => [['항목', '값'], ...Object.entries(o)];
/** 사람 눈에 보이는 글자와 이름표. 숨긴 것과 스크립트는 뺀다 */
function visible(p) {
  const out = [];
  (function walk(e) {
    if (['SCRIPT', 'STYLE'].includes(e.tagName) || e.hidden || e.classList?.contains('pst')) return;
    for (const k of ['aria-label', 'label', 'title']) if (e.attrs?.[k]) out.push(e.attrs[k]);
    for (const n of e.childNodes) if (n.childNodes) walk(n); else out.push(n.data);
  })(p.document.body);
  return out.join(' ').replace(/\s+/g, ' ');
}
const html = (p) => p.document.body.outerHTML.replace(/<script[\s\S]*?<\/script>/g, '');
/** 화면의 모든 버튼·선택지·체크·그래프를 만져 보고 그때마다 look을 부른다. → 만진 횟수 */
function touch(p, look) {
  let n = 0; const did = () => { n++; look(); };
  const each = (sel, f) => { for (let i = 0; i < p.document.querySelectorAll(sel).length; i++) { const e = p.document.querySelectorAll(sel)[i]; if (e) f(e); } };
  each('select', (s) => { for (const v of s.querySelectorAll('option').map((o) => o.attrs.value ?? o.textContent)) { const now = p.document.getElementById(s.id); now.value = v; now.dispatch('change'); did(); } });
  each('button', (b) => { b.click(); did(); });
  each('input[type="checkbox"]', (c) => { for (const on of [false, true]) { c.checked = on; c.dispatch('change'); did(); } });
  each('#chart,#plot1,#plot2,#trend,#ccsiBox rect,#catBox rect', (e) => {
    const box = { left: 0, top: 0, width: 600, height: 300 }; for (const x of [e, ...p.document.querySelectorAll('svg')]) x.getBoundingClientRect = () => box;
    for (const clientX of [0, 300, 600]) { for (const t of ['pointerenter', 'pointermove']) { const ev = { clientX, clientY: 10, target: e }; e['on' + t]?.(ev); e.dispatch(t, { clientX, clientY: 10 }); } did(); }
    for (const key of ['ArrowLeft', 'Home', 'End']) { e.dispatch('keydown', { key }); did(); }
    e.onpointerleave?.({}); e.dispatch('pointerleave'); did();
  });
  return n;
}

const SCREENS = {
  'utility-service-inflation': {
    mine: {
      rates: wide('2023-05', 14, { 가스비: [4, 6], 물값: [0, 2], 과외비: [3, 1] }),
      items: [['항목', '짧은 이름', '묶음', '가중치'], ['가스비', '', '요금', 3], ['물값', '물', '요금', 1], ['과외비', '과외', '용역', 2]],
      set: settings({ '참고 기관': '우리 회사 조사' }),
    },
    // 요금 (3×6 + 1×2)/4 = 5.0%, 용역 1.0% → 4.0%p. 1년 전 (3×4 + 0)/4 = 3 − 3 = 0.0%p
    see: ['+5.0%', '2024년 6월 요금 상승률은 용역보다 4.0 %p 높다', '요금·용역 동향', '가스비', '물값', '과외비', '우리 회사 조사', '0.0%p'],
    gone: ['공공요금', '서비스물가', '통계청'],
    old: (D) => D.items.map((x) => x.n),
    bad: [
      ['묶음이 셋', (t) => { t.items[3][2] = '기타'; t.items.push(['우편료', '우편', '용역', 1]); t.rates.forEach((r, i) => r.push(i ? 1 : '우편료')); }, /묶음은 두 가지여야 합니다\(지금 3가지/],
      ['한 묶음의 가중치가 모두 0', (t) => { t.items[3][3] = 0; }, /용역 묶음의 가중치 합이 0/],
      ['상승률 표에 없는 항목', (t) => { t.items[1][0] = '난방비'; }, /가스비 줄이 없습니다[\s\S]*난방비은\(는\) “월별 상승률\(%\)” 표에 없는/],
      ['−100%보다 큰 하락', (t) => { t.rates[3][1] = -120; }, /월별 상승률\(%\) 4행 2열\(가스비\).*-100 이상/],
      ['긴 이름에 짧은 이름이 없음', (t) => { t.rates[0][1] = t.items[1][0] = '도시가스사용요금'; }, /항목 설정 2행 2열.*짧은 이름/],
      ['12개월뿐', (t) => { t.rates.splice(1, 2); }, /13개월 이상/],
    ],
  },
  'farm-wholesale-price-trend': {
    mine: {
      price: wide('2022-03', 15, { 감귤: [1000, 1300], 당근: [2000, 1500], 갈치: [500, 500] }),
      items: [['품목', '거래단위', '등급', '살펴볼 점'], ['감귤', '원/5kg', '상품', '한라봉 출하'], ['당근', '원/20kg', '', ''], ['갈치', '원/마리', '중품', '조업 일수']],
      cpi: wide('2021-01', 13, { '식품 물가지수': [110, 121] }),
      set: settings({ '식품 물가지수 이름': '밥상 물가', '식품 물가지수 기준': '2020=100', '식품 물가지수 참고 기관': '우리 조사실', '도매가격 참고 기관': '동네 시장' }),
    },
    // 300/1000 = +30.0%, −500/2000 = −25.0%, 지수 11/110 = +10.0%
    see: ['+30.0%', '−25.0%', '+10.0 %', '1 / 3', '2023-05', '2022-01', '밥상 물가', '2020=100', '동네 시장', '감귤', '당근', '갈치'],
    gone: ['KAMIS', 'KOSIS'],
    old: (D) => D.items.map((x) => x.name),
    after(p) { // 등급과 살펴볼 점을 비우면 빈 제목이나 가운뎃점만 남지 않는다
      p.document.querySelectorAll('#board .row').find((b) => b.textContent.includes('당근')).click();
      assert.match(p.text('detail'), /^당근원\/20kg/); assert.doesNotMatch(p.text('detail'), /살펴볼 점/);
    },
    bad: [
      ['가격 0', (t) => { t.price[2][1] = 0; }, /월별 도매가격\(원\) 3행 2열\(감귤\).*0보다 커야/],
      ['지수 12개월', (t) => { t.cpi.pop(); }, /월별 식품 물가지수: 13개월 이상/],
      ['빠진 달', (t) => { t.price.splice(5, 1); }, /빠진 달이 있습니다/],
      ['품목 줄이 두 번', (t) => { t.items.push([...t.items[1]]); }, /감귤 줄이 2개/],
      ['설정 줄이 빠짐', (t) => { t.set.pop(); }, /“도매가격 참고 기관” 줄이 없습니다/],
    ],
  },
  'farm-retail-price-gap': {
    mine: {
      price: [['품목', '월', '생산자 가격(원/kg)', '소비자 가격(원/kg)'], ...[['보리', 1000, 2000, 3000], ['낙지', 4000, 4000, 3000], ['귀리', 1000, 1000, 3000]].flatMap(([n, a, b, c]) => months('2025-06', 13).map((m, i) => [n, m, i === 12 ? b : a, c]))],
      items: [['품목', '품목군'], ['보리', '곡물'], ['낙지', '갯벌'], ['귀리', '곡물']],
      set: settings({ '참고 기관': '직접 조사' }),
    },
    // 보리 (3000−2000)/2000 = 50.0%, 1년 전 200% → 150.0%p 좁혀짐. 낙지 −25.0%, 귀리 200.0%. 평균 225/3 = 75.0%
    see: ['50.0 %', '150.0%p', '−25.0%', '200.0%', '75.0%', '2026년 6월', '3개 중 2위', '보리', '낙지', '귀리', '곡물', '갯벌', '직접 조사'],
    gone: ['KAMIS'],
    old: (D) => D.items.map((x) => x.n),
    after(p) { // 흩어져 적은 품목군을 모아 보여 준다
      p.click('byGroup');
      assert.deepEqual(p.document.querySelectorAll('#list .n').map((e) => e.textContent), ['보리', '귀리', '낙지']);
      assert.deepEqual(p.document.querySelectorAll('#item optgroup').map((e) => e.getAttribute('label')), ['곡물', '갯벌']);
      p.$('pp').value = '1,500'; p.$('pp').dispatch('input');
      assert.equal(p.text('reset'), '초기화 (1개 고침)');
    },
    bad: [
      ['소수 가격', (t) => { t.price[1][2] = 1000.5; }, /월별 가격 2행 3열.*정수/],
      ['품목마다 달이 다름', (t) => { t.price.pop(); t.price.splice(27, 0, ['귀리', '2025-05', 1000, 3000]); }, /귀리의 월 목록이 보리/],
      ['한 품목만 12개월', (t) => { t.price.pop(); }, /귀리이\(가\) 12개월뿐/],
      ['품목군이 없는 품목', (t) => { t.items.pop(); }, /귀리 줄이 없습니다/],
      ['0원', (t) => { t.price[1][3] = 0; }, /10 이상/],
    ],
  },
  'producer-price-index-contribution': {
    mine: {
      groups: wide('2020-09', 14, { 먹거리: [100, 110], 탈것: [200, 200] }),
      weights: [['품목군', '가중치'], ['탈것', 30.5], ['먹거리', 61]],
      stages: wide('2020-09', 14, { 광석: [100, 90], 쇳물: [100, 95], 강판: [100, 99], 자동차: [100, 101] }),
      set: settings({ '지수 기준': '2015=100', '참고 기관': '사내 자료' }),
    },
    // 가중합 61×100 + 30.5×200 = 12200, 먹거리 610 오름 → 5.0%, 기여도 +5.00%p
    see: ['+5.0 %', '+5.00%p', '2021년 10월', '91.5', '광석·쇳물·강판·자동차', '먹거리', '탈것', '2015=100', '사내 자료'],
    gone: ['ECOS'],
    old: (D) => [...D.groups, ...D.stages].map((x) => x.name),
    after(p) { p.click('vStage'); assert.match(p.text('trendCap'), /광석 → 쇳물 → 강판 → 자동차/); assert.match(p.$('chart').textContent, /자동차 101\.0/); },
    bad: [
      ['공급단계의 기간이 다름', (t) => { t.stages.pop(); }, /공급단계별 물가지수: 기간\(2020-09부터 13개월\)이 “품목군별 물가지수” 표/],
      ['가중치가 모두 0', (t) => { t.weights[1][1] = t.weights[2][1] = 0; }, /가중치 합이 0/],
      ['음수 가중치', (t) => { t.weights[1][1] = -3; }, /품목군 가중치 2행 2열.*0 이상/],
      ['품목군 16개', (t) => { for (let k = 0; k < 14; k++) { t.groups.forEach((r, i) => r.push(i ? 100 : '품목' + k)); t.weights.push(['품목' + k, 1]); } }, /15개까지 그릴 수 있습니다\(지금 16개/],
    ],
  },
  'living-cost-fresh-food-index': {
    mine: {
      idx: wide('2018-11', 14, { 총지수: [100, 104], 딸기: [100, 130], 빵: [100, 100] }),
      groups: [['품목군', '가중치', '신선식품'], ['딸기', 0.1, '예'], ['빵', 0.2, '아니오']],
      set: settings({ '지수 기준': '2018=100', '참고 기관': '가계부' }),
    },
    // 0.1×30/0.3 = 10.0%, 총지수 4.0% → 6.0%p. 신선식품은 딸기뿐이라 30.0%
    see: ['10.0 %', '6.0%p 높습니다', '30.0%', '2019.12', '딸기', '빵', '2018=100', '가계부'],
    gone: ['KOSIS'],
    old: (D) => D.groups.map((x) => x.name),
    after(p) { assert.match(p.text('tfoot'), /생활물가지수0\.3100\.00110\.00/); }, // 0.1 + 0.2가 0.30000000000000004로 나오지 않는다
    bad: [
      ['신선식품이 하나도 없음', (t) => { t.groups[1][2] = '아니오'; }, /예인 품목군이 하나 이상/],
      ['예·아니오가 아닌 말', (t) => { t.groups[1][2] = 'O'; }, /품목군 설정 2행 3열.*예, 아니오 중 하나/],
      ['13개월뿐', (t) => { t.idx.pop(); }, /14개월 이상/],
      ['총지수 열이 없음', (t) => { t.idx[0][1] = '전체'; }, /“총지수” 열이 없습니다/],
    ],
  },
  'retail-sales-consumer-sentiment': {
    mine: {
      retail: wide('2019-02', 13, { 소매판매액지수: [200, 210] }),
      cats: [['품목군', '설명', '전년동월비(%)', '구성비(%)'], ['가구', '침대', 15, 33.3], ['잡화', '', -6, 33.3], ['음료', '커피·차', 6, 33.3]],
      ccsi: wide('2020-05', 3, { 소비자심리지수: [97, 99] }),
      online: wide('2018-04', 13, { 거래액: [400, 500] }),
      set: settings({ '소매판매 지수 기준': '2015=100', '소매판매 참고 기관': '상인회', '소비자심리 100의 뜻': '100 = 보통', '소비자심리 참고 기관': '설문팀', '거래액 단위': '억원', '온라인쇼핑 참고 기관': '쇼핑몰' }),
    },
    // 10/200 = +5.0%, 100/400 = +25.0%, 97·97·99는 모두 100 아래 → 3개월째
    see: ['+5.0 %', '+25.0%', '500.0 억원', '3개월째 100 아래 · 2020.07 99.0', '2020.02', '2019.04', '두 값이 같습니다', '가구', '잡화', '음료', '상인회', '설문팀', '쇼핑몰'],
    gone: ['통계청', '한국은행', '조원'],
    old: (D) => D.categories.flatMap((x) => [x.name, x.note]),
    after(p) { assert.match(p.$('catTip').textContent, /음료.*구성비 33\.3% · 기여 \+2\.0%p/); },
    bad: [
      ['구성비 합 110%', (t) => { t.cats[1][3] = 43.4; }, /구성비 합이 100%가 아닙니다\(지금 110%\)/],
      ['지수 0', (t) => { t.retail[1][1] = 0; }, /월별 소매판매액지수 2행 2열.*0보다 커야/],
      ['소비심리 한 달', (t) => { t.ccsi.splice(2); }, /2개월 이상/],
      ['긴 품목군 이름', (t) => { t.cats[1][0] = '가구와 침구와 조명 기구'; }, /10자까지/],
    ],
  },
  'import-price-currency-effect': {
    mine: {
      idx: wide('2016-10', 14, { '환율 지수': [100, 120], 곡류: [100, 110], 철강류: [100, 90], 컴퓨터부품류: [100, 100] }),
      weights: [['품목군', '가중치'], ['철강류', 1], ['곡류', 1], ['컴퓨터부품류', 2]],
      set: settings({ '환율 이름': '원/유로 환율', '지수 기준': '2010=100', '참고 기관': '무역팀' }),
    },
    // 계약통화 (90 + 110 + 200)/4 = 100 → 0.0%. 원화는 ×1.2 → +20.0%, 모두 환율 몫. 곡류 원화 132 → +32.0%
    see: ['+20.0 %', '0.0%', '+32.0%', '상승률 20.0% 중 100%가 환율 몫', '원/유로 환율은 가중치 합에', '2017년 11월', '2010=100', '곡류', '철강류', '컴퓨터부품류', '무역팀'],
    gone: ['원/달러', 'ECOS'],
    old: (D) => D.items.map((x) => x.name),
    bad: [
      ['환율 0', (t) => { t.idx[4][1] = 0; }, /월별 수입물가지수 5행 2열\(환율 지수\).*0보다 커야/],
      ['가중치가 모두 0', (t) => { t.weights.slice(1).forEach((r) => { r[1] = 0; }); }, /가중치 합이 0/],
      ['거꾸로 적은 달', (t) => { t.idx = [t.idx[0], ...t.idx.slice(1).reverse()]; }, /오래된 것부터/],
      ['가중치 표에 없는 품목군', (t) => { t.weights.pop(); }, /컴퓨터부품류 줄이 없습니다/],
    ],
  },
  'livestock-feed-price-trend': {
    mine: {
      items: wide('2015-03', 26, { 오리: [1000, 1200], 염소: [8000, 6000] }),
      spec: [['품목', '규격'], ['염소', '생체'], ['오리', '']],
      feeds: wide('2015-03', 26, { 보릿겨: [500, 550], 볏짚: [100, 100], 건초: [200, 160] }),
      set: settings({ '축산물 참고 기관': '농장', '사료 참고 기관': '사료상' }),
    },
    // 오리 +20.0%, 염소 −25.0%. 사료 지수 110·100·80 → 평균 96.7
    see: ['▲ 20.0%', '▼ 25.0%', '2개 품목 중 1개가 전년 동월보다 올랐고 1개가', '염소가 ▼ 25.0%', '3종 평균', '96.7', '2017-04', '오리', '보릿겨', '볏짚', '건초', '농장', '사료상'],
    gone: ['농림축산식품부', '축산물품질평가원'],
    old: (D) => [...D.items, ...D.feeds].map((x) => x.name),
    after(p, d) { const ids = [...d.items, ...d.feeds].map((x) => x.id); assert.equal(new Set(ids).size, 5); p.$('b-' + d.items[1].id).click(); assert.match(p.text('ct'), /오리와 사료/); },
    bad: [
      ['23개월뿐', (t) => { for (const k of ['items', 'feeds']) t[k].splice(1, 3); }, /24개월 이상/],
      ['사료의 시작 달이 다름', (t) => { t.feeds.splice(1, 1); }, /월별 사료 원료 가격\(원\/kg\): 기간\(2015-04부터 25개월\)/],
      ['가격 0', (t) => { t.feeds[2][3] = 0; }, /3행 4열\(건초\).*0보다 커야/],
      ['품목 설정에만 있는 품목', (t) => { t.spec.push(['타조', '생체']); }, /타조은\(는\)/],
    ],
  },
};

for (const [slug, c] of Object.entries(SCREENS)) {
  const F = curated(slug);
  test(slug + ': 양식 왕복, 열마다 반영과 오류 안내', () => { assert.ok(check(F).cells > 0); });
  test(slug + ': 다른 자료를 붙여넣으면 화면이 모두 따라간다', () => {
    const s = load(F), r = read(s, c.mine);
    assert.deepEqual([...r.errs], []);
    const d = plain(r.data), p = open(F, { data: d }), old = c.old(plain(s.D));
    assert.equal(d.virtual, false); assert.ok(old.length > 2);
    assert.equal(p.$('dataErr').hidden, true, p.text('dataErr'));
    const first = visible(p);
    for (const x of c.see) assert.ok(first.includes(x), `“${x}”이 화면에 없다: ${first.slice(0, 1500)}`);
    const clean = () => {
      assert.doesNotMatch(html(p), /NaN|undefined|Infinity/);
      const v = visible(p);
      for (const x of [...old, ...c.gone, '가상', '지어낸', '샘플'].filter(Boolean)) assert.ok(!v.includes(x), `옛 말 “${x}”이 남았다: ${v.slice(Math.max(0, v.indexOf(x) - 40), v.indexOf(x) + 40)}`);
    };
    clean();
    assert.ok(touch(p, clean) >= 10);
    c.after?.(p, d); clean();
  });
  for (const [why, spoil, msg] of c.bad) test(`${slug}: 막는다, ${why}`, () => {
    const t = plain(c.mine); spoil(t);
    const r = read(load(F), t);
    assert.equal(r.data, undefined); assert.match(r.errs.join('\n'), msg);
  });
  test(slug + ': 한 표만 붙여넣으면 나머지는 지금 자료를 쓰고, 기준 문구의 "가상"은 뗀다', () => {
    const s = load(F), r = s.api.parse({ set: s.api.toText(tables(s).set) });
    assert.deepEqual([...r.errs], []);
    assert.doesNotMatch(visible(open(F, { data: plain(r.data) })), /가상|지어낸|샘플/);
    assert.match(visible(open(F)), /가상 데이터.*지어낸/);
  });
  test(slug + ': 칸에 붙여넣고 저장한 HTML을 다시 열면 내 자료가 나온다', () => {
    const mount = (p) => {
      const P = Object.getPrototypeOf(p.document.body); // 부품이 쓰는 DOM 함수 가운데 dom.mjs에 없는 것
      P.append = function (...a) { a.forEach((x) => this.appendChild(x)); };
      P.replaceChildren = function (...a) { this.childNodes = []; this.append(...a); };
      P.before = function (n) { const q = this.parentNode; n.parentNode = q; q.childNodes.splice(q.childNodes.indexOf(this), 0, n); };
      p.document.head = p.document.querySelector('head'); p.document.title ??= p.document.querySelector('title').textContent;
      p.document.dispatch('DOMContentLoaded');
      return (name) => p.document.querySelectorAll('.pst button').find((b) => b.textContent === name);
    };
    const s = load(F), p = open(F), btn = mount(p), areas = p.document.querySelectorAll('.pst textarea');
    assert.equal(areas.length, s.P.tables.length);
    [...s.P.tables].forEach((def, i) => { areas[i].value = s.api.toText(c.mine[def.id]); });
    assert.equal(btn('내 자료 담아 HTML로 저장').disabled, true);
    btn('내용 확인').onclick();
    assert.equal(btn('내 자료 담아 HTML로 저장').disabled, false, p.document.querySelector('.pst').textContent);
    btn('내 자료 담아 HTML로 저장').onclick();
    assert.equal(p.blobs.length, 1);
    // dom.mjs는 스크립트와 스타일 안의 <>&도 바꿔 내보내므로 되돌린다. 진짜 브라우저는 그대로 내보낸다
    const saved = p.blobs[0].replace(/(<(script|style)[^>]*>)([\s\S]*?)(<\/\2>)/g, (m, a, _, b, z) => a + b.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') + z);
    const dir = mkdtempSync(join(tmpdir(), 'paste-'));
    try {
      const f = join(dir, slug + '.html'); writeFileSync(f, saved);
      const q = open(f); mount(q);
      assert.match(q.document.body.textContent, /직접 넣은 자료입니다\(\d{4}-\d\d-\d\d 저장\)/);
      assert.doesNotMatch(q.document.querySelector('.pst').textContent, /다 그리지 못했습니다/);
      const v = visible(q);
      for (const x of c.see) assert.ok(v.includes(x), x);
      assert.doesNotMatch(v, /가상|지어낸|샘플/);
    } finally { rmSync(dir, { recursive: true }); }
  });
  test(slug + ': 표의 설명은 쉬운 말이고 코드 이름이 없다', () => {
    const { P } = load(F), T = tables(load(F));
    for (const d of P.tables) {
      assert.doesNotMatch(d.name + d.help + d.head.join(), /[—–]|[A-Za-z]{3,}/, d.name);
      assert.match(d.help, /한 줄/);
      assert.ok(T[d.id][0].every((h) => !/^[a-z]\w*$/i.test(h)));
    }
  });
}
test('화면 8개를 모두 시험한다', () => {
  const all = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8')).map((m) => m.slug).sort();
  assert.equal(all.length, 8); assert.deepEqual(Object.keys(SCREENS).sort(), all);
});

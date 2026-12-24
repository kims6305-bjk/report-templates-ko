// 내 자료 넣기: 표를 붙여넣고 확인, 적용, 저장까지 실제로 눌러 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { parseHtml, curated } from './dom.mjs';
import { check, load, read, tables } from '../../../paste/check.mjs';

const BAD = /NaN|undefined|Infinity|\[object/;
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const two = (n) => String(n).padStart(2, '0');
const months = (y, m, n) => seq(n, (i) => `${y + Math.floor((m - 1 + i) / 12)}-${two((m - 1 + i) % 12 + 1)}`);
const days = (start, n) => seq(n, (i) => new Date(Date.parse(start) + i * 864e5).toISOString().slice(0, 10));
/** 엑셀에서 복사한 모양: 탭으로 나누고 1,000부터 쉼표가 붙는다 */
const excel = (rows) => rows.map((r) => r.map((v) => (typeof v === 'number' && Math.abs(v) >= 1000 ? v.toLocaleString('en-US') : v)).join('\t')).join('\r\n');

/** dom.mjs의 DOM에 붙여넣기 부품이 쓰는 것만 더해 화면을 연다. store는 창이 기억하는 값(sessionStorage) */
function openPage(html, store = {}) {
  const doc = parseHtml(html), E = doc.constructor.prototype, blobs = [];
  const node = (x) => (typeof x === 'string' ? doc.createTextNode(x) : x);
  Object.assign(E, {
    append(...n) { n.forEach((x) => this.appendChild(node(x))); },
    prepend(...n) { const f = this.firstChild; n.forEach((x) => this.insertBefore(node(x), f)); },
    before(...n) { n.forEach((x) => this.parentNode.insertBefore(node(x), this)); },
    after(...n) { const p = this.parentNode, next = p.childNodes[p.childNodes.indexOf(this) + 1]; n.forEach((x) => p.insertBefore(node(x), next)); },
    replaceChildren(...n) { this.childNodes = []; this.append(...n); },
  });
  doc.head = doc.querySelector('head');
  doc.documentElement = { outerHTML: html.replace(/^<!doctype html>\s*/i, '') };
  doc.title = doc.querySelector('title').textContent;
  const win = {
    document: doc, console, Intl, navigator: {}, innerWidth: 390, reloaded: 0, addEventListener() {}, print() {}, setTimeout: () => 0, clearTimeout() {},
    Blob: class { constructor(p) { this.text = p.join(''); } }, URL: { createObjectURL(b) { blobs.push(b.text); return 'blob:x'; }, revokeObjectURL() {} },
    location: { pathname: '/x.html', reload() { win.reloaded++; } },
    sessionStorage: { getItem: (k) => store[k] ?? null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } },
  };
  win.window = win;
  const ctx = vm.createContext(win);
  for (const s of doc.querySelectorAll('script')) vm.runInContext(s.textContent, ctx);
  doc.dispatch('DOMContentLoaded');
  const $ = (id) => doc.getElementById(id), box = doc.querySelector('details.pst');
  return {
    doc, win, $, blobs, box, view: $('view'), text: (id) => $(id).textContent.replace(/\s+/g, ' ').trim(),
    button: (name) => box.querySelectorAll('button').find((b) => b.textContent === name),
    status: () => box.querySelectorAll('div').find((d) => d.getAttribute('role') === 'status').textContent,
  };
}
/** 보이는 글자와 화면 읽기용 이름 */
const shown = (e) => (e.hidden || e.style.display === 'none' ? '' : ['aria-label', 'title', 'data-name'].map((k) => e.attrs[k] || '').join(' ') + e.childNodes.map((c) => (c.tagName ? shown(c) : c.data)).join('') + ' ');
/** 단추, 선택 상자, 고르는 칸을 모두 눌러 보고 그때마다 화면을 확인한다. → 누른 횟수 */
function pressAll(p) {
  const v = p.view; let n = 0;
  const ok = (what) => { n++; assert.doesNotMatch(v.innerHTML, BAD, what); };
  for (let i = 0; i < v.querySelectorAll('button').length; i++) { const b = v.querySelectorAll('button')[i]; if (b.disabled) continue; const s = b.outerHTML.slice(0, 120); b.click(); ok(s); }
  for (const s of v.querySelectorAll('select')) for (const o of s.querySelectorAll('option').map((x) => x.value || x.attrs.value)) { s.value = o; s.dispatch('input'); s.dispatch('change'); ok(`${s.id}=${o}`); }
  for (let i = 0; i < v.querySelectorAll('input').length; i++) { const r = v.querySelectorAll('input')[i]; if (r.type !== 'radio' || r.disabled) continue; r.checked = true; r.dispatch('change'); ok(r.outerHTML); }
  return n;
}

/* 화면마다: mine 새 자료, old 남으면 안 되는 옛 이름, see 새 자료를 넣은 화면에서 직접 계산해 확인할 것, wrong 막혀야 하는 틀린 자료 */
const PAGES = {
  'margin-loan-deposit-ratio': {
    mine: () => ({ caution: 25, warning: 35.5, basis: '새 집계 기준 설명', months: months(2030, 3, 30), deposit: seq(30, (i) => 400 + (i === 29 ? 100 : 0)), credit: seq(30, (i) => (i === 29 ? 150 : 100)), forced: seq(30, (i) => i) }),
    old: ['장내파생상품'], names: ['새 집계 기준 설명', '2032-08'],
    see(p) { // 15.0/50.0 = 30.0%, 전월 40.0 → 50.0
      assert.equal(p.text('ratio'), '30.0'); assert.equal(p.text('state'), '주의 구간'); assert.match(p.text('kpi'), /투자자예탁금50\.0조원\+10\.0/);
      assert.match(p.text('why'), /35\.5%까지 5\.5%p 남았다.*약 2\.8조원/); // 50×35.5% − 15 = 2.75
    },
    wrong: [
      [(t) => { t.months.splice(3, 1); }, /월별 잔액 4행 1열.*빠진 달이/],
      [(t) => { t.months.splice(7); }, /6개월입니다.*7개월 이상/],
      [(t) => { t.months[2][1] = 0; }, /3행 2열\(예탁금\(조원\)\).*0\.1 이상/],
      [(t) => { t.months[2][2] = 3.05; }, /3행 3열.*소수 첫째 자리/],
      [(t) => { t.settings[2][1] = 32; }, /화면 설정 3행 2열.*주의 기준 32%보다/],
      [(t) => { t.settings.splice(1, 1); }, /“주의 기준\(%\)” 줄이 0개/],
    ],
  },
  'stock-market-turnover-cap': {
    mine: () => ({ months: months(2030, 6, 14), markets: [{ name: '동쪽시장', tv: seq(14, (i) => 1000 + i * 100), capPrev: 20000, capCur: 30000 }, { name: '서쪽시장', tv: seq(14, () => 700), capPrev: 12000, capCur: 10000 }] }),
    old: ['가상대형시장', '가상성장시장', '가상소형시장'], names: ['동쪽시장', '서쪽시장', '2031.07'],
    see(p) { // 40000/32000 = +25.0%. 거래대금 마지막 2300+700, 전년 같은 달(둘째 달) 1100+700 → 3000/1800 = +66.7%
      assert.equal(p.text('kpiCap'), '4.0조원'); assert.match(p.text('kpiCapSub'), /▲ 25\.0%/); assert.match(p.text('trendFoot'), /3,000억원.*1,800억원 대비 ▲ 66\.7%/);
      const x = p.$('trend').querySelectorAll('text').filter((e) => e.getAttribute('text-anchor') === 'middle').map((e) => +e.getAttribute('x'));
      for (let i = 1; i < x.length; i++) assert.ok(x[i] - x[i - 1] > 25, '달 이름이 겹치지 않는다');
    },
    wrong: [
      [(t) => { t.turnover.splice(1, 1); }, /12개월입니다.*13개월 이상/],
      [(t) => { t.caps[2][0] = '없는시장'; }, /3행 1열\(시장\) “없는시장”: 월별 거래대금에 없는 시장/],
      [(t) => { t.turnover.forEach((r, i) => r.push(...(i ? [1, 1, 1] : ['라', '마', '바']))); }, /시장이 6개입니다. 5개까지/],
      [(t) => { t.turnover[4][2] = -1; }, /월별 거래대금 5행 3열\(가상성장시장\).*0 이상/],
    ],
  },
  'venture-investment-trend': {
    mine: () => ({ virtual: true, industries: ['로봇', '식품', '우주'], quarters: seq(6, (i) => ({ y: 2031 + Math.floor((i + 1) / 4), q: (i + 1) % 4 + 1, corp: 2000, vent: 100 + i, ind: i === 5 ? [3000, 1000, 1000] : [2000, 1000, 1000] })) }),
    old: ['ICT서비스', '바이오·의료', '유통·서비스', '전기·기계·장비', '화학·소재', '영상·공연·음반'], names: ['로봇', '우주', '2032년 3분기'],
    see(p) { // 5000억 = 0.50조, 전년 4000억 → +25.0%, 로봇 3000/5000 = 60.0%
      const k = (n) => p.doc.querySelector(`[data-k="${n}"]`).textContent;
      assert.equal(k('hero'), '0.50조원'); assert.equal(k('hero-yoy'), '+25.0%'); assert.match(p.text('findings'), /1위는 로봇 60\.0%/);
      p.$('csv').click(); const csv = p.blobs.at(-1);
      assert.doesNotMatch(csv, /가상|비고/); assert.equal(csv.split('\r\n')[0].split(',').length, csv.split('\r\n')[1].split(',').length); assert.match(csv, /2032Q3,5000,25,/);
    },
    wrong: [
      [(t) => { t.quarters.splice(3, 1); }, /4행 1열\(분기\).*빠진 분기가/],
      [(t) => { t.quarters = t.quarters.map((r) => r.slice(0, 4)); }, /업종 열이 2개 이상/],
      [(t) => { t.quarters[2][1] = 10.5; }, /3행 2열.*정수/],
    ],
  },
  'foreign-direct-investment': {
    mine() {
      const cube = (v) => seq(3, (i) => seq(3, () => seq(7, (q) => v * (i + 1) * (q === 6 ? 2 : 1))));
      return { virtual: true, startYear: 2030, industries: ['조선', '반도체', '관광'], countries: ['그 밖의 나라', '북쪽나라', '남쪽나라'], declared: cube(100), arrived: cube(50) };
    },
    old: ['가상국', '그 밖의 국가', '전기·전자', '운송장비', '농림·광업'], names: ['조선', '반도체', '북쪽나라', '2031년 3분기'],
    see(p) { // (100+200+300)×3×2 = 3600백만 = 36.00억, 전년 같은 분기의 두 배
      assert.equal(p.text('big'), '36.00'); assert.equal(p.text('yoy'), '전년 동기 대비 ▲ 100.0%'); assert.match(p.text('s1'), /18\.00억 달러, 도착률은 50\.0%/);
      assert.equal(p.$('co').children.at(-1).children[0].textContent, '그 밖의 나라'); // 첫 열에 적어도 맨 뒤
    },
    wrong: [
      [(t) => { for (const k of ['declared', 'arrived']) t[k] = t[k].filter((r) => r[0] !== '2022-Q1'); }, /신고액 2행 1열.*1분기여야/],
      [(t) => { t.arrived.pop(); }, /도착액: 농림·광업의 분기 목록이/],
      [(t) => { t.arrived[0][2] = '다른 나라'; }, /투자국 “가상국 A”이 없습니다/],
      [(t) => { t.declared[5][3] = 1.5; }, /신고액 6행 4열\(가상국 B\).*정수/],
      [(t) => { t.declared.splice(4, 1); }, /빠진 분기가/],
    ],
  },
  'foreign-bond-maturity-ladder': {
    mine: (D) => ({ virtual: true, months: months(2030, 9, 7), buckets: D.buckets, rate: { name: '새 5년 금리', values: seq(7, (i) => 2 + i / 10) }, kinds: [
      { name: '지방채', hold: [120, 10, 0, 0, 0, 30], due: seq(12, () => 10), net: [5, -3, 5, 5, 5, 5, 5], redeemed: seq(7, () => 2) },
      { name: '특수채', hold: [24, 0, 0, 0, 0, 16], due: seq(12, () => 2), net: seq(7, () => 1), redeemed: seq(7, () => 0) }] }),
    old: ['국채', '통안채', '회사채', '3년 금리'], names: ['지방채', '특수채', '새 5년 금리', '2031년 3월'],
    see(p) { // 14.4조. 최근 6개월 순매수 −3+25+6 = 28, 상환 12, 잔액 200 → 기간 초 184
      assert.equal(p.text('heroV'), '14.4'); assert.deepEqual(['kOpen', 'kNet', 'kRed', 'kBal'].map(p.text), ['18.4', '+2.8', '−1.2', '20.0']);
      assert.match(p.text('sheet'), /^31\.04/); // 마지막 달의 다음 달부터
    },
    wrong: [
      [(t) => { t.due[1][1] += 0.1; }, /국채의 12개월 합계는 6\.1조원인데 1년 이내 보유액은 6조원/],
      [(t) => { t.hold.pop(); }, /“20년 초과” 줄이 0개/],
      [(t) => { t.due.pop(); }, /11개월입니다. 12개월이어야/],
      [(t) => { t.due.slice(1).forEach((r, i) => { r[0] = months(2027, 1, 12)[i]; }); }, /2026-11의 다음 달/],
      [(t) => { t.flow[0][2] = '국채 금액'; }, /국채 순매수, 국채 만기상환처럼/],
      [(t) => { t.flow[1][2] = 100; }, /국채은\(는\) 순매수 합계가 보유액보다 커서/],
    ],
  },
  'investor-net-buying': {
    mine: () => ({ virtual: true, investors: ['연금', '은행권', '해외', '그외'], omitted: '', dateNote: '쉬는 날은 뺐습니다.', dates: days('2031-01-02', 7),
      markets: ['동장', '서장', '남장'].map((name) => ({ name, buy: seq(4, (k) => seq(7, () => 1000 + k * 100)), sell: seq(4, () => seq(7, () => 1100)) })) }),
    old: ['가상대형', '가상성장', '개인', '외국인', '세 투자자'], names: ['연금', '은행권', '남장', '1/8', '쉬는 날은 뺐습니다.'],
    see(p) { // 연금 하루 −100 × 5일 × 시장 3개 = −1,500, 그외 +200 × 15 = +3,000
      const t = p.$('tbody').children.map((r) => r.children.map((c) => c.textContent));
      assert.deepEqual(t[0], ['연금', '−500', '−500', '−500', '−1,500', '0/5일', '−300']); assert.equal(t[3][4], '+3,000');
    },
    wrong: [
      [(t) => { t.days.splice(10, 1); }, /가상성장의 거래일 목록이 가상대형과/],
      [(t) => { t.days[0][2] = '개인 순매수'; }, /1행 3열.*순매수 열은 넣지 않습니다/],
      [(t) => { t.days = t.days.map((r) => r.slice(0, 7)); }, /“기관 매도” 열이 없습니다/],
      [(t) => { t.days.forEach((r, i) => { if (i) r[1] = '2027' + r[1].slice(4); }); }, /화면 설정 3행 2열.*2026년이 없습니다/],
      [(t) => { t.days = t.days.map((r) => r.slice(0, 6)); }, /투자자 수가 바뀌었습니다/],
      [(t) => { t.days[3][1] = t.days[2][1]; }, /4행 2열.*겹치지 않게/],
    ],
  },
  'derivatives-open-interest': {
    mine: () => ({ dates: days('2031-03-03', 22), investors: ['해외기관투자자', '증권', '가계'], products: ['쌀 선물', '금 선물'].map((name, k) => ({ name, oi: seq(22, (i) => (i === 21 ? 5000 : 4000)), vol: seq(22, () => 1000 * (k + 1)), expiries: k ? [] : ['2031-03-14'],
      terms: [{ name: '봄물', date: '2031-04-10', later: false, oi: 4500 }, { name: '여름부터', date: '2031-06-12', later: true, oi: 500 }], net: [300, -100, -200], chg: [10, 0, -10] })) }),
    old: ['가상주가지수', '가상국채', '금융투자', '투신', '연기금', '최근월물', '개인'], names: ['쌀 선물', '금 선물', '해외기관투자자', '여름부터', '2031.03.24'],
    see(p) { // 4000 → 5000 = +25.0%, 4500/5000 = 90.0%, 거래량 1000/5000 = 0.20배
      assert.equal(p.text('delta'), '전일 대비 ▲ 1,000계약 (+25.0%)'); assert.match(p.text('conc'), /봄물90\.0%/); assert.match(p.text('facts'), /0\.20배/);
      assert.match(p.text('story'), /^03\.14 만기일에 변동이 없었고, 이후 10거래일/); assert.match(p.text('terms'), /2031\.06\.12부터/);
    },
    wrong: [
      [(t) => { t.terms[1][3] += 1; }, /가상주가지수 선물의 합계는 10801계약인데.*10800계약/],
      [(t) => { t.terms[1][2] = '2026-12-10'; }, /만기 구간별 미결제약정 2행 3열.*앞선 만기/],
      [(t) => { t.days[4][4] = 'O'; }, /5행 5열\(만기일 표시\) “O”: 만기 중 하나/],
      [(t) => { t.positions.splice(9, 1); }, /투자자군 목록이/],
      [(t) => { t.terms = t.terms.filter((r) => r[0] !== '가상통화 선물'); }, /가상통화 선물 줄이 없습니다/],
      [(t) => { t.days = t.days.filter((r, i) => !i || r[1] >= '2026-12-01'); }, /14일입니다.*20일 이상/],
    ],
  },
  'fund-flow-balance': {
    mine: () => ({ virtual: true, months: months(2031, 11, 4), types: [{ name: '인덱스', open: 1000, flow: [100, -50, 0, 30] }, { name: '대체투자', open: 500, flow: [0, 0, 0, -10] }] }),
    old: ['MMF', '부동산형', '채권형', '혼합형'], names: ['인덱스', '대체투자', '2032년 2월'],
    see(p) { // 1500+100−50 = 1550, +20 → 1570. 20/1550 = 1.29%
      assert.equal(p.text('hero'), '+20억원'); assert.match(p.text('total'), /합계1,550\+201,570\+1\.29%\+70/); assert.equal(p.text('state'), '고친 칸 없음');
      const e = p.$('open'); e.value = '900'; e.dispatch('input'); assert.equal(p.text('state'), '넣은 자료에서 1칸 수정');
      p.$('reset').click();
    },
    wrong: [
      [(t) => { t.flows[1][1] = -2001; }, /월별 순유입 2행 2열\(MMF\).*-1억원이 됩니다/],
      [(t) => { t.flows.push(['2026-12', ...seq(7, () => 0)]); }, /13개월입니다. 2개월에서 12개월/],
      [(t) => { t.flows[0][1] = '전체'; }, /1행 2열.*전체는 화면이 계산/],
      [(t) => { t.opens.pop(); }, /혼합형 줄이 0개/],
      [(t) => { t.flows[3][2] = 1.5; }, /4행 3열.*정수/],
    ],
  },
  'etf-aum-fund-flow': {
    mine: () => ({ months: months(2031, 5, 14), types: [{ name: '배당', aum: seq(14, (i) => (i === 13 ? 30000 : 25000)), flow: seq(14, () => 100) }, { name: '물가', aum: seq(14, (i) => (i === 13 ? 20000 : 15000)), flow: seq(14, () => -300) }],
      turnover: seq(14, () => 2000), count: seq(14, () => 55), funds: [{ name: '배당 하나', type: 0, aum: 1000, tv: 60 }, { name: '물가 둘', type: 1, aum: 500, tv: 40 }] }),
    old: ['국내주식', '해외주식', '채권형', '레버리지', '원자재'], names: ['배당', '물가 둘', '2032.06'],
    see(p) { // 5.0조, 12개월 전 4.0조 → +25.0%. 순유입 12×(100−300) = −2400억
      assert.equal(p.text('aum'), '5.0조원'); assert.match(p.text('aumD'), /2031\.06 말 4\.0조원 대비 \+25\.0%/); assert.equal(p.text('flow'), '−0.24조원'); assert.equal(p.text('concT'), '일평균 거래대금 상위 2종목');
    },
    wrong: [
      [(t) => { t.funds[2][1] = '없는 유형'; }, /종목별 거래 3행 2열.*중 하나/],
      [(t) => { t.market.pop(); }, /월별 시장 전체: 월 목록이/],
      [(t) => { t.types.splice(30, 1); }, /해외주식의 월 목록이/],
      [(t) => { t.funds[2][0] = t.funds[1][0]; }, /3행 1열.*같은 종목/],
      [(t) => { t.types[3][2] = -5; }, /4행 3열.*0 이상/],
    ],
  },
};

/* 받을 수 있는 가장 작은 자료와 큰 자료 */
const kinds = (n) => seq(n, (i) => '갈래' + (i + 1));
const SIZES = {
  'margin-loan-deposit-ratio': [7, 120].map((n) => ({ caution: 15, warning: 60, basis: '', months: months(2030, 1, n), deposit: seq(n, () => 1), credit: seq(n, (i) => i % 3), forced: seq(n, () => 0) })),
  'stock-market-turnover-cap': [[13, 1], [120, 5]].map(([n, k]) => ({ months: months(2030, 1, n), markets: kinds(k).map((name) => ({ name, tv: seq(n, (i) => i), capPrev: 0, capCur: k - 1 })) })),
  'venture-investment-trend': [[1, 2], [60, 20]].map(([n, k]) => ({ virtual: true, industries: kinds(k), quarters: seq(n, (i) => ({ y: 2030 + Math.floor((i + 3) / 4), q: (i + 3) % 4 + 1, corp: 0, vent: 0, ind: seq(k, (j) => i * j) })) })),
  'foreign-direct-investment': [[5, 2, 2], [60, 9, 12]].map(([n, k, c]) => ({ virtual: true, startYear: 2030, industries: kinds(k), countries: kinds(c), declared: seq(k, () => seq(c, () => seq(n, (q) => q))), arrived: seq(k, () => seq(c, () => seq(n, () => 0))) })),
  'foreign-bond-maturity-ladder': [[3, 1], [72, 3]].map(([n, k]) => ({ virtual: true, months: months(2030, 1, n), buckets: load(curated('foreign-bond-maturity-ladder')).D.buckets, rate: { name: '금리', values: seq(n, () => -0.5) },
    kinds: kinds(k).map((name) => ({ name, hold: [0, 0, 0, 0, 0, k - 1], due: seq(12, () => 0), net: seq(n, () => 0), redeemed: seq(n, () => 0) })) })),
  'investor-net-buying': [[5, 1, 1], [250, 4, 5]].map(([n, m, k]) => ({ virtual: true, investors: kinds(k), omitted: '', dateNote: '', dates: days('2031-01-01', n), markets: seq(m, (i) => ({ name: '시장' + i, buy: seq(k, () => seq(n, () => i)), sell: seq(k, () => seq(n, () => 0)) })) })),
  'derivatives-open-interest': [[20, 1, 1, 1], [250, 12, 9, 7]].map(([n, k, v, t]) => ({ dates: days('2031-01-01', n), investors: kinds(v), products: seq(k, (i) => ({ name: '상품' + i, oi: seq(n, (d) => (d === n - 1 ? t : 0)), vol: seq(n, () => 0), expiries: [], net: seq(v, () => 0), chg: seq(v, () => 0),
    terms: seq(t, (j) => ({ name: '만기' + j, date: `2032-01-${two(j + 1)}`, later: false, oi: 1 })) })) })),
  'fund-flow-balance': [[2, 1], [12, 10]].map(([n, k]) => ({ virtual: true, months: months(2030, 6, n), types: kinds(k).map((name, i) => ({ name, open: i, flow: seq(n, () => 0) })) })),
  'etf-aum-fund-flow': [[2, 1, 1], [60, 8, 40]].map(([n, k, f]) => ({ months: months(2030, 1, n), types: kinds(k).map((name) => ({ name, aum: seq(n, () => 0), flow: seq(n, () => 0) })), turnover: seq(n, () => 0), count: seq(n, () => 0), funds: seq(f, (i) => ({ name: '종목' + i, type: i % k, aum: 0, tv: 0 })) })),
};

test('화면 9개를 모두 시험한다', () => {
  const list = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(PAGES).sort(), list.map((x) => x.slug).sort());
});
for (const [slug, c] of Object.entries(PAGES)) {
  const F = curated(slug), html = readFileSync(F, 'utf8');
  test(`${slug}: 표 정의`, () => assert.ok(check(F).cells > 0));
  test(`${slug}: 내 자료를 붙여넣고 적용하고 저장한다`, () => {
    const s = load(F), t = tables(s, c.mine(s.D)), store = {};
    const p = openPage(html, store), ta = p.box.querySelectorAll('textarea');
    assert.equal(p.box.nextElementSibling, undefined); assert.equal(p.doc.body.children[0], p.box); assert.equal(p.view.hidden, false);
    s.P.tables.forEach((d, i) => { ta[i].value = excel(t[d.id]); });
    p.button('내용 확인').click();
    assert.match(p.status(), /^읽었습니다/, p.status());
    p.button('화면에 적용').click(); assert.equal(p.win.reloaded, 1);

    const verify = (q) => {
      assert.equal(q.$('dataError').hidden, true);
      assert.equal(q.doc.querySelector('.vd').hidden, true);
      assert.doesNotMatch(q.doc.title, /가상/);
      assert.doesNotMatch(q.view.innerHTML, BAD);
      c.see(q);
      const all = [shown(q.view)]; assert.ok(pressAll(q) >= 3); all.push(shown(q.view));
      for (const v of all) {
        assert.doesNotMatch(v, /가상|지어낸/);
        for (const n of c.old) assert.ok(!v.includes(n), `옛 이름이 남았다: ${n}`);
        assert.doesNotMatch(v.replace(/화면을 연 날 [\d.]+/, ''), /202[3-7]/, '옛 연도가 남았다');
      }
      for (const n of c.names) assert.ok(all[0].includes(n), `새 이름이 없다: ${n}`);
    };
    const mine = openPage(html, store); verify(mine);
    mine.button('내 자료 담아 HTML로 저장').click();
    const saved = mine.blobs.at(-1); assert.match(saved, /^<!DOCTYPE html>/);
    verify(openPage(saved)); // 저장한 파일을 다른 창에서 연다
  });
  test(`${slug}: 가장 작은 자료와 큰 자료도 그린다`, () => {
    const s = load(F);
    for (const D of SIZES[slug]) {
      const { errs, data } = read(s, tables(s, D)); assert.deepEqual([...errs], []);
      const p = openPage(html, { 'paste:/x.html': JSON.stringify({ data, at: '2031-01-01' }) });
      assert.equal(p.$('dataError').hidden, true); assert.doesNotMatch(p.view.innerHTML, BAD); pressAll(p);
    }
  });
  if (load(F).P.tables.some((d) => d.head.includes('월'))) test(`${slug}: 엑셀이 바꾼 월 표기(Jan-26)를 읽는다`, () => {
    const s = load(F), t = tables(s), same = JSON.stringify(read(s, t).data); let n = 0;
    for (const d of s.P.tables.filter((x) => x.head.includes('월'))) { const c = t[d.id][0].indexOf('월'); for (const r of t[d.id].slice(1)) { r[c] = `${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[r[c].slice(5) - 1]}-${r[c].slice(2, 4)}`; n++; } }
    const r = read(s, t); assert.ok(n > 0); assert.deepEqual([...r.errs], []); assert.equal(JSON.stringify(r.data), same);
  });
  test(`${slug}: 틀린 자료를 막는다`, () => {
    const s = load(F); assert.ok(c.wrong.length >= 2);
    for (const [edit, why] of c.wrong) {
      const t = tables(s); edit(t);
      const { errs, data } = read(s, t);
      assert.equal(data, undefined, String(edit)); assert.ok(errs.some((e) => why.test(e)), `${edit}\n${errs.join('\n')}`);
    }
  });
}

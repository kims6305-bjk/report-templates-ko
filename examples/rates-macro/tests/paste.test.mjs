// "내 자료 넣기": 이름, 기간, 개수, 숫자가 모두 다른 표를 붙여넣어 화면이 끝까지 그려지는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, check, tables, read } from '../../../paste/check.mjs';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { open, curated, parseHtml } from './dom.mjs';

const plain = (x) => JSON.parse(JSON.stringify(x));
const span = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** y년 m월부터 n개월 */
const months = (y, m, n) => span(n, (i) => `${y + Math.floor((m - 1 + i) / 12)}-${String((m - 1 + i) % 12 + 1).padStart(2, '0')}`);
/** 보이는 글자와 이름표. 숨긴 요소와 스크립트는 뺀다 */
const seen = (e) => (!e.tagName ? e.data : e.hidden || /^(SCRIPT|STYLE|TITLE)$/.test(e.tagName) ? '' : ['aria-label', 'title'].map((k) => e.getAttribute(k) || '').join(' ') + e.childNodes.map(seen).join('') + ' ').replace(/\s+/g, ' ');

/** 표를 읽혀 화면을 연다. 단추와 선택지를 모두 눌러 보며 나쁜 글자와 옛 이름이 없는지 본다 */
function use(slug, t, gone) {
  const s = load(curated(slug)), before = JSON.stringify(s.D), r = read(s, { ...tables(s), ...t });
  assert.deepEqual([...r.errs], []); assert.equal(JSON.stringify(s.D), before);
  const show = () => open(curated(slug), { today: '2032-01-10', change: () => plain(r.data) });
  const p = show(); let n = 0;
  const look = (why) => { const x = seen(p.document.body).replaceAll('2026-12-24 기준, 신고 전 원문 확인', '').replace(/[현선]물환율/g, ''); n++; /* 자료와 상관없는 고정 설명 */ for (const w of ['NaN', 'undefined', 'Infinity', '가상', '지어낸', ...gone]) assert.ok(!x.includes(w), `${slug} ${why}: ${w} ← ${x.slice(Math.max(0, x.indexOf(w) - 40), x.indexOf(w) + 40)}`); };
  look('처음'); assert.ok(p.$('bad').hidden, p.text('bad')); assert.ok(!p.$('main').hidden);
  for (let i = 0; i < p.document.body.querySelectorAll('button').length; i++) { const b = p.document.body.querySelectorAll('button')[i]; b.click(); look('단추 ' + b.textContent); }
  for (const e of p.document.body.querySelectorAll('select')) for (const o of e.querySelectorAll('option').map((x) => x.getAttribute('value'))) { p.set(e.id, o); look(e.id + '=' + o); }
  for (const e of p.document.body.querySelectorAll('input[type="radio"]')) { e.checked = true; e.dispatch('change'); look('만기 ' + e.value); }
  for (const e of p.document.body.querySelectorAll('[tabindex="0"]')) for (const key of ['Home', 'ArrowRight', 'End']) { e.dispatch('keydown', { key }); look(key); }
  assert.ok(n > 5);
  for (const c of p.blobs) for (const w of ['NaN', 'undefined', 'Infinity', '가상', ...gone]) assert.ok(!c.includes(w), 'CSV ' + w);
  return { p: show(), all: r.data };
}
/** 한 표를 고쳐 넣었을 때 나는 오류 */
function errs(slug, id, edit) { const s = load(curated(slug)), t = tables(s); edit(t[id], t); return read(s, t).errs.join('\n'); }
const has = (slug, id, edit, re) => assert.match(errs(slug, id, edit), re);

const SLUGS = ['jobs-prices-household-board', 'government-debt-bond-yield-board', 'balance-of-payments-reserves-board', 'policy-rate-cpi-fx-board', 'industrial-output-shipment-inventory-board', 'services-output-index-by-industry', 'trade-fx-commodity-board', 'fx-turnover-swap-rate-board'];
for (const s of SLUGS) test('표 정의: ' + s, () => { assert.ok(check(curated(s)).cells > 0); });
test('처음 화면에는 가상 표시가 그대로 있다', () => {
  for (const [s, w] of [['services-output-index-by-industry', '가상 기준연도=100'], ['industrial-output-shipment-inventory-board', '가상 기준연도=100'], ['policy-rate-cpi-fx-board', '소비자물가지수 (가상 기준연도=100)'], ['policy-rate-cpi-fx-board', '모두 지어낸 것입니다'], ['trade-fx-commodity-board', '가상 원유'], ['trade-fx-commodity-board', '(1달러, 100엔, 1위안)'], ['balance-of-payments-reserves-board', '억 달러 · 계절조정 전']]) assert.ok(open(curated(s)).document.body.textContent.includes(w), s + ' ' + w);
});

/** 부품까지 실제로 돌린다. 칸에 붙여넣고 확인, 적용, 다시 열기, HTML로 저장까지 */
function engine(html, session) {
  const doc = parseHtml(html), root = doc.querySelector('html'), P = Object.getPrototypeOf(root), blobs = [], late = [];
  P.append = function (...a) { a.forEach((x) => { if (x.parentNode) x.parentNode.removeChild(x); this.appendChild(typeof x === 'string' ? doc.createTextNode(x) : x); }); };
  P.replaceChildren = function (...a) { this.childNodes = []; this.append(...a); };
  const put = (at, x, d) => { if (x.parentNode) x.parentNode.removeChild(x); const c = at.parentNode.childNodes; c.splice(c.indexOf(at) + d, 0, x); x.parentNode = at.parentNode; };
  P.before = function (x) { put(this, x, 0); }; P.after = function (x) { put(this, x, 1); };
  const title = doc.querySelector('title');
  Object.defineProperty(root, 'outerHTML', { get: () => html.replace(/^<!DOCTYPE html>\n/i, '').trimEnd() }); // 브라우저는 스크립트 글자를 바꾸지 않고 내보낸다
  Object.assign(doc, { documentElement: root, head: doc.querySelector('head') });
  Object.defineProperty(doc, 'title', { get: () => title.textContent, set: (v) => { title.textContent = v; } });
  doc.addEventListener = (t, f) => { if (t === 'DOMContentLoaded') late.push(f); };
  let reloads = 0;
  const win = { document: doc, console, Intl, navigator: {}, innerWidth: 390, addEventListener() {}, setTimeout: () => 0, clearTimeout() {}, location: { pathname: '/x.html', reload() { reloads++; } },
    sessionStorage: { getItem: (k) => session[k] ?? null, setItem: (k, v) => { session[k] = v; }, removeItem: (k) => { delete session[k]; } }, Blob: class { constructor(p) { this.text = p.join(''); } }, URL: { createObjectURL(b) { blobs.push(b.text); return 'blob:x'; }, revokeObjectURL() {} } };
  win.window = win; const ctx = vm.createContext(win);
  for (const s of doc.querySelectorAll('script')) vm.runInContext(s.textContent, ctx);
  late.forEach((f) => f());
  return { doc, blobs, reloads: () => reloads, btn: (t) => doc.querySelectorAll('.pst button').find((b) => b.textContent === t) };
}
for (const slug of SLUGS) test('붙여넣기부터 저장까지: ' + slug, () => {
  const html = readFileSync(curated(slug), 'utf8'), session = {}, a = engine(html, session), s = load(html), T = tables(s), areas = a.doc.querySelectorAll('.pst textarea');
  assert.equal(areas.length, s.P.tables.length); assert.ok(seen(a.doc.body).includes('가상 데이터'));
  s.P.tables.forEach((t, i) => { areas[i].value = s.api.toText(T[t.id]); });
  a.btn('내용 확인').click(); assert.equal(a.btn('화면에 적용').disabled, false, seen(a.doc.querySelector('.pst'))); a.btn('화면에 적용').click(); assert.equal(a.reloads(), 1);
  const page = (e) => { e.doc.querySelectorAll('.pst').forEach((x) => { if (x.tagName === 'DETAILS') x.remove(); }); const t = seen(e.doc.body); assert.match(t, /직접 넣은 자료입니다/); assert.doesNotMatch(t + e.doc.title, /가상|지어낸|NaN|undefined/); return t.replace(/직접 넣은 자료입니다.*?대조하세요\.( 창을 닫으면 .*?두세요\.)?/, ''); };
  const b = engine(html, session); b.btn('내 자료 담아 HTML로 저장').click(); assert.equal(b.blobs.length, 1);
  assert.equal(page(engine(b.blobs[0], {})), page(b)); // 저장한 파일을 새로 열어도 같다
  const c = engine(html, session); c.btn('가상 자료로 되돌리기').click(); assert.ok(seen(engine(html, session).doc.body).includes('지어낸 값'));
});

const JOBS = 'jobs-prices-household-board';
const info = ['지표', '단위', '증감 단위', '소수 자릿수', '좋은 방향', '전년 대비', '정의', '참고할 기관'];
const OLD_JOBS = ['실업률', '고용률', '취업자', '소비자물가', '가계신용', '기준금리', '2026년', 'KOSIS'];
test('고용·물가: 다른 지표, 다른 기간', () => {
  const { p } = use(JOBS, {
    month: [['월', '구인배율', '임금 증감'], ...months(2030, 5, 15).map((m, i) => [m, 1 + i / 100, i - 20])],
    quarter: [['분기', '저축액'], ...span(6, (i) => [`${2030 + Math.floor(i / 4)}-Q${i % 4 + 1}`, 100 + i * 10])],
    info: [info, ['임금 증감', '천 원', '천 원', 0, '오르면 좋음', '계산 안 함', '임금의 증감', '조사팀'], ['저축액', '조 원', '조 원', 1, '판단 안 함', '계산함', '저축 잔액', '금융팀'], ['구인배율', '배', '배', 2, '내리면 좋음', '계산함', '구인 ÷ 구직', '고용팀']],
  }, OLD_JOBS);
  assert.match(p.text('cards'), /임금 증감−6천 원2031년 7월 · 전월 대비 ▲ 1천 원/); // 14 − 20
  p.document.querySelector('#cards [data-k="1"]').click();
  assert.match(p.text('hchg'), /전분기 대비 ▲ 10\.0조 원전년 동기 대비 ▲ 40\.0조 원/); // 150 − 140, 150 − 110
});
test('고용·물가: 분기 지표를 빼고, 뺀 뒤에도 다시 넣을 수 있다', () => {
  const s = load(curated(JOBS)), t = tables(s), only = { month: t.month, info: t.info.filter((r) => r[0] !== '가계신용') };
  const { all } = use(JOBS, only, ['가계신용', '분기 2']);
  assert.equal(all.quarters.length, 0); assert.equal(all.indicators.length, 5);
  const again = s.api.parse({ month: s.api.toText(s.P.write(all).month) }, all);
  assert.deepEqual([...again.errs], []); assert.deepEqual(plain(again.data), plain(all));
});
test('고용·물가: 틀린 자료', () => {
  has(JOBS, 'info', (t) => t.pop(), /월별 지표 1행 6열\(기준금리\).*지표 설명에 이 지표의 줄이 없습니다/);
  has(JOBS, 'quarter', (t) => { t[0][1] = '새 지표'; }, /분기별 지표 1행 2열.*지표 설명에[^]*지표 설명 6행 1열.*가계신용/);
  has(JOBS, 'quarter', (t) => t.splice(1, 8), /5분기 이상 있어야/);
  has(JOBS, 'info', (t) => { t[2][4] = '좋음'; }, /지표 설명 3행 5열.*중 하나여야/);
  has(JOBS, 'quarter', (t) => t.splice(3, 1), /분기별 지표 4행 1열.*빠진 분기/);
});

const DEBT = 'government-debt-bond-yield-board';
test('국가채무: 다른 연도와 만기', () => {
  const { p } = use(DEBT, {
    year: [['국고채 7년(%)', '연도', '국고채 1년(%)', '명목 GDP(조원)', '국가채무(조원)', '국고채 50년(%)'], [3, 2030, 2, 1000, 400, 4], [3.5, 2031, 2.25, 1250, 625, 4], [3.1, 2032, -0.1, 1600, 720, 4.2]],
    set: [['항목', '값'], ['자료 기준일', '2033-02-01'], ['처음에 보일 만기(년)', 1], ['금리차의 긴 만기(년)', 50], ['금리차의 짧은 만기(년)', 7], ['국가채무 참고할 기관', '재정팀'], ['GDP 참고할 기관', '통계팀'], ['국고채 금리 참고할 기관', '채권팀']],
  }, ['2025년', '2016', '국고채 10년', '2026-12-01']);
  assert.equal(p.text('ratio'), '45.0'); // 720 ÷ 1600
  assert.match(p.text('quote'), /국고채 1년 금리−0\.10%2032년 평균▼ 235bp50년−7년 금리차110bp2032년 평균▲ 60bp/); // −0.1−2.25, 4.2−3.1, 전년 4−3.5=50
  assert.match(p.text('tenors'), /1년.*7년.*50년/); // 열 순서가 섞여도 짧은 만기부터
});
test('국가채무: 틀린 자료', () => {
  has(DEBT, 'set', (t) => { t[2][1] = 4; }, /화면 설정 3행 2열.*“4”: 연도별 표에 없는 만기/);
  has(DEBT, 'set', (t) => { t[3][1] = 3; t[4][1] = 10; }, /짧은 만기보다 길어야/);
  has(DEBT, 'year', (t) => { t[4][2] = 0; }, /연도별 채무와 금리 5행 3열.*0\.1 이상/);
  has(DEBT, 'year', (t) => { t[0][3] = '10년물 회사채'; }, /1행 4열.*년 단위로/);
  has(DEBT, 'year', (t) => t.splice(5, 1), /6행 1열.*빠진 해/);
});

const BOP = 'balance-of-payments-reserves-board';
test('국제수지: 다른 기간과 큰 숫자', () => {
  const { p, all } = use(BOP, {
    month: [['월', '외환보유액(억 달러)', '상품수지(억 달러)', '서비스수지(억 달러)', '본원소득수지(억 달러)', '이전소득수지(억 달러)'], ...months(2030, 9, 16).map((m, i) => [m, 60000 + i, 7000 + i, -20.5, 3, -1])],
    set: [['항목', '값'], ['자료 기준', '계절조정']],
  }, ['계절조정 전', '2026.', '2024.']);
  assert.equal(p.text('caVal'), '6,996.5'); // 7015 − 20.5 + 3 − 1
  assert.equal(p.text('basis'), '계절조정'); assert.match(p.text('caMeta'), /^2031\.12 기준 · 넣은 데이터/);
  assert.deepEqual([all.limit.item, all.limit.reserves], [10000, 100000]);
  p.$('f_goods').value = '7100'; p.$('f_goods').dispatch('input'); assert.equal(p.text('caVal'), '7,081.5'); // 큰 값도 입력칸에서 고칠 수 있다
});
test('국제수지: 틀린 자료', () => {
  has(BOP, 'month', (t) => t.splice(1, 12), /13개월 이상.*지금 12개월/);
  has(BOP, 'month', (t) => { t[3][5] = -5; }, /월별 국제수지 4행 6열/);
  has(BOP, 'month', (t) => { t[3][1] = '△12'; t[4][2] = ''; }, /월별 국제수지 5행 3열.*빈칸/);
});

const RATE = 'policy-rate-cpi-fx-board';
test('금리·물가·환율: 다른 기간과 발표 일정', () => {
  const { p } = use(RATE, {
    month: [['월', '기준금리(%)', '소비자물가지수', '원/달러 환율(원)'], ...months(2029, 12, 25).map((m, i) => [m, i < 24 ? 3 : 2.5, 100 + i, 1200 + i * 2])],
    when: [['지표', '최신 발표일', '다음 발표 예정일', '참고할 기관'], ['원/달러 환율', '2032-01-02', '2032-02-02', '외환팀'], ['기준금리', '2031-12-20', '2032-01-20', '금리팀'], ['소비자물가지수', '2032-01-03', '2032-02-04', '물가팀']],
    set: [['항목', '값'], ['물가안정목표(%)', 3], ['물가지수 기준', '2030년=100'], ['다음 금리 발표 이름', '정기 회의']],
  }, ['다음 금리 결정', 'ECOS', 'KOSIS', '2027-01', '2026-11']);
  assert.match(p.text('kpi-rate'), /2\.50%전월 대비 ▼ 50bp.*정기 회의 2032-01-20 · D-10/); // 오늘 2032-01-10
  assert.match(p.text('kpi-cpi'), /소비자물가지수 \(2030년=100\).*전년 동월 대비 ▲ 10\.7%/); // 124 ÷ 112
  assert.match(p.text('note-cpi'), /목표 3\.0%보다 7\.7%p 높습니다/); // 10.7 − 3
});
test('금리·물가·환율: 틀린 자료', () => {
  has(RATE, 'when', (t) => { t[1][2] = '2026-11-01'; }, /발표 일정 2행 3열.*최신 발표일보다 뒤/);
  has(RATE, 'when', (t) => t.pop(), /“원\/달러 환율” 줄이 없습니다/);
  has(RATE, 'month', (t) => { t[7][2] = 0; }, /월별 금리·물가·환율 8행 3열.*0\.01 이상/);
  has(RATE, 'month', (t) => t.pop(), /24개월 이상.*지금 23개월/);
  has(RATE, 'set', (t) => { t[1][0] = '목표'; }, /화면 설정 2행 1열.*양식에 없는 항목[^]*“물가안정목표\(%\)” 줄이 없습니다/);
});

const IND = 'industrial-output-shipment-inventory-board';
const OLD_IND = ['제조업 전체', '반도체', '자동차', '1차금속', '식료품', '기계장비', '2026-', 'KOSIS', '계절조정지수입니다'];
const made = (names, n) => { const M = months(2030, 11, n); return [['업종', '월', '생산지수', '출하지수', '재고지수'], ...names.flatMap((k, j) => M.map((m, i) => [k, m, 100 + i * (j + 1), 100, 80 + j]))]; };
test('산업생산: 다른 업종, 14개월, 전체 업종이 맨 뒤', () => {
  const { p } = use(IND, {
    month: made(['섬유', '조선', '의약품', '광공업 합계'], 14), util: [['월', '평균가동률(%)'], ...months(2030, 11, 14).map((m, i) => [m, 70 + i / 2])],
    set: [['항목', '값'], ['전체로 볼 업종', '광공업 합계'], ['지수 기준', '2030년=100'], ['지수 종류', '원지수'], ['참고할 기관', '생산팀']],
  }, OLD_IND);
  assert.equal(p.text('trend-name'), '광공업 합계'); assert.equal(p.text('kpi-util'), '76.5'); // 70 + 13÷2
  const b = p.document.querySelectorAll('#bars .brow').map((x) => x.textContent);
  assert.match(b[0], /광공업 합계\+46\.2%/); // 152 ÷ 104
  assert.match(b[1], /의약품\+35\.0%/); // 139 ÷ 103
  assert.equal(b.length, 4); assert.match(p.text('trend-meta'), /2030-11 ~ 2031-12 · 2030년=100 · 원지수/);
});
test('산업생산: 전체 업종 하나만 있어도 그린다', () => {
  const one = { month: made(['전산업'], 13), util: [['월', '평균가동률(%)'], ...months(2030, 11, 13).map((m) => [m, 70])], set: [['항목', '값'], ['전체로 볼 업종', '전산업'], ['지수 기준', '2030년=100'], ['지수 종류', '원지수'], ['참고할 기관', '생산팀']] };
  assert.equal(use(IND, one, OLD_IND).p.document.querySelectorAll('#bars .brow').length, 1);
});
test('산업생산: 틀린 자료', () => {
  has(IND, 'month', (t) => t.pop(), /기계장비의 월 목록이 제조업 전체/);
  has(IND, 'util', (t) => t.pop(), /제조업 평균가동률: 월이 업종별 지수와 다릅니다/);
  has(IND, 'set', (t) => { t[1][1] = '전산업'; }, /화면 설정 2행 2열.*없는 업종/);
  has(IND, 'month', (t) => { t[30][3] = 0; }, /업종별 지수 31행 4열.*0\.1 이상/);
});

const SVC = 'services-output-index-by-industry';
test('서비스업: 업종 셋, 긴 이름, 13개월', () => {
  const long = '전문, 과학 및 기술 서비스업과 그 밖의 지원 서비스업';
  const { p } = use(SVC, {
    month: [['월', long, '미용', '세탁'], ...months(2030, 3, 13).map((m, i) => [m, i === 12 ? 110 : 100, 200, i === 12 ? 45 : 50])],
    weight: [['업종', '가중치'], ['세탁', 1], ['미용', 2.5], [long, 1.5]], set: [['항목', '값'], ['지수 기준', '2030년=100']],
  }, ['도매', '숙박', '부동산', '정보통신', '2026', '2025']);
  assert.equal(p.text('kpiVal'), '142.0'); // (110×1.5 + 200×2.5 + 45×1) ÷ 5
  assert.equal(p.text('kpiYoy'), '+1.4%'); // 1년 전 (150 + 500 + 50) ÷ 5 = 140
  p.$('barSvg').clientWidth = 340; p.set('selInd', '1');
  assert.match(p.text('barSvg'), /전문, 과학 및[^+]*…\+10\.0%/); // 좁은 화면에서는 막대 옆 이름만 줄인다
  assert.match(p.text('tb'), new RegExp(long)); assert.equal(p.text('base'), '2030년=100');
});
test('서비스업: 틀린 자료', () => {
  has(SVC, 'weight', (t) => { t[3][0] = '숙박'; }, /업종별 월 지수 1행 4열\(숙박·음식점\).*줄이 없습니다[^]*업종 가중치 4행 1열.*없는 업종/);
  has(SVC, 'weight', (t) => { t[2][1] = 0; }, /업종 가중치 3행 2열/);
  has(SVC, 'month', (t) => { t[5][0] = '2025-04'; }, /업종별 월 지수 6행 1열.*빠진 달/);
});

const TRADE = 'trade-fx-commodity-board';
test('수출입: 다른 통화와 품목, 소수 자리는 적은 숫자에서', () => {
  const { p, all } = use(TRADE, {
    trade: [['월', '수출(억 달러)', '수입(억 달러)'], ...months(2030, 1, 24).map((m, i) => [m, 500.25 + i, 510])],
    fx: [['통화', '단위', '기준일 환율(원)', '비교일 환율(원)'], ['원/유로', '1유로', 1500, 1600], ['원/파운드', '1파운드', 1800.55, 1800]],
    goods: [['품목', '단위', '기준일 가격', '비교일 가격', '기준일', '비교일', '참고할 기관'], ['니켈', '달러/톤', -5, 20, '2032-01-05', '2031-12-05', '구매팀']],
    set: [['항목', '값'], ['수출입 자료 기준일', '2032-01-01'], ['수출입 참고할 기관', '무역팀'], ['환율 기준일', '2032-01-06'], ['환율 비교일', '2031-12-06'], ['환율 참고할 기관', '외환팀']],
  }, ['원유', '구리', '원/달러', '원/엔', '100엔', '관세청', '2026']);
  assert.match(p.text('kpis'), /2031년 12월 무역수지흑자\+13\.25억 달러수출 523\.25/); // 500.25 + 23 − 510
  assert.match(p.text('kpis'), /원\/유로1,500원2031-12-06 대비 −100 \(−6\.3%\)/); // −100 ÷ 1600 = −6.25%
  assert.match(p.text('kpis'), /니켈−5달러\/톤/); assert.equal(p.text('units'), '1유로, 1파운드');
  assert.equal(all.fx.rows[1].dec, 2);
});
test('수출입: 틀린 자료', () => {
  has(TRADE, 'goods', (t) => { t[2][5] = t[2][4]; }, /원자재 3행 6열.*기준일보다 앞선 날/);
  has(TRADE, 'fx', (t) => { t[2][0] = t[1][0]; }, /환율 3행 1열.*같은 이름이 두 줄/);
  has(TRADE, 'trade', (t) => t.pop(), /24개월 이상.*지금 23개월/);
  has(TRADE, 'fx', (t) => { t[1][3] = 0; }, /환율 2행 4열/);
});

const SWAP = 'fx-turnover-swap-rate-board';
test('외환 거래량: 구분 다섯, 만기 둘, 14개월', () => {
  const M = months(2030, 7, 14);
  const { p } = use(SWAP, {
    volume: [['월', '영업일 수', '달러 현물', '엔 현물', '유로 현물', '옵션', '선도'], ...M.map((m, i) => [m, i % 2 ? 20 : 22, 100, 50, 30, 15, i === 13 ? 26 : 5])],
    swap: [['월', '2개월', '9개월'], ...M.map((m, i) => [m, -1 + i / 100, 0.5])], set: [['항목', '값'], ['비중을 보일 거래 구분', '옵션'], ['시장 구분', '대고객 시장']],
  }, ['현물환', '선물환', '외환스왑', '통화스왑', '1주', '3개월 스왑', '은행 간', '2026']);
  p.$('per').children[0].click(); // 3개월: 영업일 20·22·20
  const r = p.document.querySelectorAll('#ct tbody tr').map((x) => x.textContent);
  assert.match(r[4], /^선도11\.8/); // (5×20 + 5×22 + 26×20) ÷ 62 = 11.77
  assert.equal(p.text('hV'), '206.8억달러'); assert.equal(r.length, 6); assert.match(p.text('mSwL'), /옵션 비중/);
  assert.match(p.text('vCap'), /9개월 0\.50% · 1년 전보다 ±0bp/); assert.equal(p.text('market'), '대고객 시장');
});
test('외환 거래량: 틀린 자료', () => {
  has(SWAP, 'swap', (t) => t.pop(), /월별 스왑레이트: 월이 월별 거래량과 다릅니다/);
  has(SWAP, 'set', (t) => { t[1][1] = '선도'; }, /화면 설정 2행 2열.*없는 거래 구분/);
  has(SWAP, 'volume', (t) => { t[4][1] = 20.5; t[5][2] = -1; }, /월별 거래량 6행 3열[^]*월별 거래량 5행 2열.*정수/);
  has(SWAP, 'volume', (t) => { t[4].fill(0, 2); }, /월별 거래량 5행 1열.*모든 거래 구분이 0/);
});

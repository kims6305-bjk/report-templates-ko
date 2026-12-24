// "내 자료 넣기": 가상 자료와 이름·기간·개수·숫자가 모두 다른 표를 글자로 붙여넣고, 읽은 DATA로 화면을 실제로 연다.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { check, load, tables, read } from '../../../paste/check.mjs';
import vm from 'node:vm'; import { curated, open, parseHtml } from './dom.mjs'; import { rows, texts } from './util.mjs';

const pad = (n) => String(n).padStart(2, '0'), range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
const file = (slug) => fileURLToPath(curated(slug));
const set = (...kv) => [['항목', '값'], ...kv, ['자료 출처', '우리 기관 내부 집계']];
const body = (p) => { p.document.querySelectorAll('script').forEach((e) => e.remove()); return p.document.body.innerHTML; };
const clean = (p, what) => assert.doesNotMatch(p.$('app').innerHTML, /NaN|undefined|Infinity|\[object/, what);
const pickRadio = (p, sel) => { const e = p.document.querySelector(sel); e.checked = true; e.dispatch('change'); };

/** 표를 읽어 화면을 연다. 읽기 오류나 그리기 오류가 있으면 실패한다 */
function show(slug, t) {
  const r = read(load(file(slug)), t);
  assert.deepEqual([...r.errs], []); assert.equal(r.data.virtual, false);
  const p = open(curated(slug), () => JSON.parse(JSON.stringify(r.data)));
  assert.equal(p.$('dataErr').hidden, true, p.text('dataErr')); assert.equal(p.$('app').hidden, false); clean(p, '처음');
  return p;
}
/** 선택지, 단추, 라디오, 체크 칸, 그래프 위 포인터를 모두 움직인다 */
function press(p) {
  const d = p.document; let n = 0; const ok = (w) => { n++; clean(p, w); };
  for (const s of d.querySelectorAll('select')) for (const o of s.querySelectorAll('option').map((x) => x.attrs.value)) { p.set(s.id, o); ok(`${s.id}=${o}`); }
  for (let k = 0; k < d.querySelectorAll('button').length; k++) { d.querySelectorAll('button')[k].click(); ok(`단추 ${k}`); }
  for (const type of ['radio', 'checkbox']) for (let k = 0; k < d.querySelectorAll(`input[type="${type}"]`).length; k++) { const e = d.querySelectorAll(`input[type="${type}"]`)[k]; e.checked = type === 'radio'; e.dispatch('change'); ok(`${type} ${k}`); }
  for (const id of ['trend', 'curve', 'chart']) { const e = d.getElementById(id); if (e) for (const x of [-50, 200, 5000]) for (const ev of ['pointermove', 'pointerleave']) { e.clientWidth = 480; (e.firstElementChild || e).dispatch(ev, { clientX: x, pointerType: 'mouse' }); ok(`${id} ${ev}`); } }
  assert.ok(n > 3, '눌러 본 것이 없다');
}
/** 옛 이름과 가상이라는 말이 남지 않는다. 화면 틀에 원래 적힌 낱말(전기차 비중 같은)은 뺀다 */
function gone(slug, p, names) {
  const raw = load(file(slug)).html, frame = raw.slice(raw.indexOf('<body>'), raw.indexOf('<script>')), old = names.filter((n) => !frame.includes(n));
  assert.ok(old.length > 0);
  p.document.querySelectorAll('[data-fake]').forEach((e) => e.remove());
  const h = body(p);
  for (const n of old) assert.ok(!h.includes(n), `옛 이름 ${n}`);
  assert.doesNotMatch(h, /가상|지어낸|연습용|아닙니다\. (연령|보험사)/);
}
/** change(표들)로 한 곳을 틀리게 고치면 reason으로 막힌다 */
function blocked(slug, make, cases) {
  assert.ok(cases.length >= 2);
  for (const [reason, change] of cases) {
    const t = make(); change(t); const r = read(load(file(slug)), t);
    assert.ok(r.errs.some((e) => reason.test(e)), `${reason} 없음: ${r.errs.slice(0, 3).join(' / ') || '받아들임'}`); assert.equal(r.data, undefined);
  }
}

/* 처음 연 화면의 글자. 표 정의를 붙이기 전 파일에서 잰 값 */
const FIRST = {
  'ev-registration-share': 'bbe3e0bf2ee4f962',
  'film-show-attendance': 'fb9f5d455f0d390d',
  'fire-incident-log': 'a682915c5835dc82', // 2026-12-24 세는 기준 문구를 고친 뒤 다시 잼
  'fishery-production-by-species': '5772fc110f9951b6',
  'hospitality-output-jobs': 'adc41b508a96fe96',
  'library-reading-indicators': '58c28d98c0a15a0c',
  'taxi-demand-supply-gap': '7dd7b1092b667250',
  'traffic-fatality-trend': '26c68dd7e5514986',
};
for (const slug of Object.keys(FIRST)) {
  test(`${slug}: 표 정의 검사`, () => { const r = check(file(slug)); assert.ok(r.cells > 0); });
  test(`${slug}: 처음 연 화면의 글자가 그대로다`, () => { const p = open(curated(slug)); p.document.querySelectorAll('script').forEach((e) => e.remove()); assert.equal(createHash('sha256').update(p.document.body.textContent.replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 16), FIRST[slug]); });
  test(`${slug}: 출처를 비워 두어도 가상이라고 쓰지 않는다`, () => {
    const s = load(file(slug)), t = tables(s); delete t.set;
    const r = read(s, t); assert.deepEqual([...r.errs], []);
    const p = open(curated(slug), () => ({ ...JSON.parse(JSON.stringify(r.data)), ...('status' in r.data ? { status: '확정' } : {}) }));
    p.document.querySelectorAll('[data-fake]').forEach((e) => e.remove()); const h = body(p);
    assert.doesNotMatch(h, /가상|지어낸/); assert.match(h, /직접 넣은 자료/); assert.equal(p.$('dataErr').hidden, true);
  });
}

// ───── 공공도서관·독서 ─────
{
  const S = 'library-reading-indicators';
  const make = (n = 3) => {
    const R = range(n, (i) => ['동쪽권역', '물빛', '솔숲마을'][i] || `새지역${i}`), Y = [2019, 2020, 2021, 2022];
    return {
      lib: [['지역', '연도', '주민(천 명)', '도서관(관)', '장서(천 권)', '대출(천 권)'], ...R.flatMap((r, i) => Y.map((y, k) => [r, y, 100 * (i + 1), i + 2, 200 + 100 * i + 10 * k, 300 + 50 * k]))],
      rate: [['지역', '조사 연도', '청년', '중년', '장년', '노년'], ...R.flatMap((r, i) => [2020, 2022].map((y, k) => [r, y, 80 - i % 20, 60, 40, 20 + 10 * k]))],
      age: [['지역', '청년', '중년', '장년', '노년'], ...R.map((r) => [r, 25, 25, 25, 25])],
      set: set(),
    };
  };
  test(`${S}: 다른 자료`, () => {
    const p = show(S, make());
    // 첫 지역 2022년: 장서 230 ÷ 주민 100 = 2.3권. 전국 (230+330+430)/(100+200+300)=1.65→1.7(반올림), 도서관 2곳이라 1관당 50,000명
    assert.equal(p.text('name'), '동쪽권역 1인당 장서'); assert.equal(p.text('big'), '2.3'); assert.match(p.text('bigline'), /^3개 지역 중 1위/); assert.equal(p.text('k-lib2'), '1관당 주민 50,000명');
    assert.equal(p.text('scope'), '3개 지역, 2019–2022년. 자료: 우리 기관 내부 집계');
    // 2022년 (80+60+40+30)/4=52.5, 2020년 (80+60+40+20)/4=50.0
    assert.deepEqual(rows(p, '#ttable tbody tr').map((r) => r.slice(0, 2)), [['2020', '50.0%'], ['2022', '52.5%']]);
    assert.match(p.text('ageline'), /청년 독서율은 노년보다 \+50\.0%p/);
    press(p); const o = load(file(S)).D; gone(S, p, [...o.regions.map((r) => r.name), ...o.ages]);
    press(show(S, make(20)));
  });
  test(`${S}: 틀린 자료`, () => blocked(S, make, [
    [/연령 구성비 2행 1열\(지역\).*합이 95/, (t) => { t.age[1][1] = 20; }],
    [/연령대별 독서율 2행 3열\(청년\).*100 이하/, (t) => { t.rate[1][2] = 120; }],
    [/도서관 통계 3행 3열.*0보다 커야/, (t) => { t.lib[2][2] = 0; }],
    [/물빛의 연도 목록이/, (t) => { t.lib.splice(8, 1); }],
    [/3행 2열\(조사 연도\).*도서관 통계에 없는 연도/, (t) => { t.rate.forEach((r) => { if (r[1] === 2022) r[1] = 2023; }); }],
    [/연령 구성비.*“노년” 열이 없습니다/, (t) => { t.age[0][4] = '고령'; }],
    [/합계는 화면이 계산/, (t) => { t.lib.forEach((r) => { if (r[0] === '물빛') r[0] = '전국'; }); }],
  ]));
}
// ───── 교통사고 ─────
{
  const S = 'traffic-fatality-trend';
  const make = (n = 3) => {
    const R = range(n, (i) => ['동해안', '들녘', '고원'][i] || `새지역${i}`), Y = range(4, (i) => 2018 + i), K = ['보행', '추돌', '이륜차', '자전거', '전복'], head = ['지역', '연도', ...K];
    return { acc: [head, ...R.flatMap((r, i) => Y.map((y, k) => [r, y, ...K.map((_, t) => 100 + 10 * i + 5 * t)]))], death: [[...head], ...R.flatMap((r) => Y.map((y, k) => [r, y, ...K.map((_, t) => 10 - k + t)]))], set: set() };
  };
  test(`${S}: 다른 자료`, () => {
    const p = show(S, make());
    // 2021년(k=3) 지역 하나: 7+8+9+10+11=45명 → 전국 135명. 전년 50×3=150명 → −15명, 10.0%
    assert.equal(p.text('kDeath'), '135'); assert.equal(p.text('kDeathYoy'), '전년 대비 ▼ 10.0% (−15명)');
    // 사고: 지역마다 500+50 = 550, 600, 650 → 1,800건. 135/1800×100=7.50
    assert.equal(p.text('kAcc'), '1,800건'); assert.equal(p.text('kRate'), '7.50명'); assert.match(p.text('hLabel'), /^2021년/); assert.equal(rows(p, '#types tbody tr').length, 5);
    assert.match(p.text('rNote'), /동해안이 8\.18명/); // 45/550
    press(p); const o = load(file(S)).D; gone(S, p, [...Object.keys(o.regions), ...o.types.filter((x) => x !== '기타')]);
    press(show(S, make(18)));
  });
  test(`${S}: 틀린 자료`, () => blocked(S, make, [
    [/사망자 2행 3열\(보행\).*사고 건수가 0인데/, (t) => { t.acc[1][2] = 0; }],
    [/사망자: 사고 건수 표와 연도 목록이 다릅니다/, (t) => { t.death.forEach((r, i) => { if (i) r[1]++; }); }],
    [/사망자: “전복” 열이 없습니다/, (t) => { t.death.forEach((r) => r.pop()); }],
    [/빠진 해가 있습니다/, (t) => { t.acc.splice(2, 1); }],
    [/사고 건수 2행 3열.*정수/, (t) => { t.acc[1][2] = 3.5; }],
    [/2년 이상/, (t) => { for (const k of ['acc', 'death']) t[k] = t[k].filter((r, i) => !i || r[1] === 2018); }],
  ]));
}
// ───── 숙박·음식점 ─────
{
  const S = 'hospitality-output-jobs';
  const make = (n = 3) => {
    const R = range(n, (i) => ['동해안권', '들녘', '고원'][i] || `새로운지역${i}`), Q = range(7, (i) => `${2020 + Math.floor((i + 1) / 4)}-Q${(i + 1) % 4 + 1}`), M = ['2020-04', '2020-10', '2021-04', '2021-10']; // 2020년 2분기부터 2021년 4분기까지
    return {
      idx: [['지역', '분기', '전체 지수', '민박', '제과점', '찻집'], ...R.flatMap((r, i) => Q.map((q, k) => [r, q, 100 + 10 * i + k, 90 + k, 80, k ? 70 : '']))],
      emp: [['지역', '조사 월', '민박', '제과점', '찻집'], ...R.flatMap((r, i) => M.map((m, k) => [r, m, 100 * (i + 1), 50, 10 * k]))],
      weight: [['지역', '가중치'], ...R.map((r, i) => [r, i + 1])], set: set(['지수 기준', '2015=100']),
    };
  };
  test(`${S}: 다른 자료`, () => {
    const p = show(S, make());
    // 마지막 분기 k=6: 106, 116, 126. 가중 (106+232+378)/6=119.33. 전년 같은 분기 k=2: 102, 112, 122 → 115.33. 119.333/115.333=+3.5%
    assert.equal(p.text('big'), '119.3'); assert.equal(p.text('fYoy'), '▲ 3.5%'); assert.equal(p.text('lQ'), '2021년 4분기'); assert.equal(p.text('base'), '2015=100');
    // 종사자 2021년 10월: (100+200+300)+50×3+30×3=840. 1년 전 600+150+30=780 → +7.7%
    assert.equal(p.text('fEmp'), '840명'); assert.equal(p.text('fEmpY'), '▲ 7.7%'); assert.match(p.text('fEmpL'), /2021년 하반기/);
    assert.equal(rows(p, '#tbody tr').length, 9); assert.match(p.text('say'), /가장 높은 곳은 고원/);
    press(p); const o = load(file(S)).D; gone(S, p, [...o.regions.map((r) => r.name), ...o.subs]);
    const q = show(S, make(24)); press(q);
    assert.ok(Number(q.$('bars').getAttribute('viewBox').split(' ')[2]) > 1180, '지역이 많으면 그림이 넓어진다');
  });
  test(`${S}: 틀린 자료`, () => blocked(S, make, [
    [/종사자 2행 2열\(조사 월\).*4월이나 10월/, (t) => { t.emp.forEach((r) => { if (r[1] === '2020-04') r[1] = '2020-05'; }); }],
    [/5개 분기 이상/, (t) => { t.idx = t.idx.filter((r, i) => !i || r[1] < '2021-Q2'); }],
    [/지역 가중치: 들녘 줄이 없습니다/, (t) => { t.weight.splice(2, 1); }],
    [/가중치가 모두 0/, (t) => { t.weight.forEach((r, i) => { if (i) r[1] = 0; }); }],
    [/생산지수 2행 3열\(전체 지수\).*빈칸/, (t) => { t.idx[1][2] = ''; }],
    [/종사자 2행 3열\(민박\).*정수/, (t) => { t.emp[1][2] = 10.5; }],
  ]));
}
// ───── 어업 ─────
{
  const S = 'fishery-production-by-species';
  const make = (n = 4) => {
    const K = range(n, (i) => ['갈치', '전복', '미역', '흰다리새우 양식'][i] || `새어종${i}`);
    return { prod: [['어종', '연도', '어획(천 t)', '양식(천 t)', '위판금액(억원)'], ...K.flatMap((s, i) => range(5, (k) => [s, 2018 + k, 10 * (i + 1) + k, i, 100 + k]))], set: set(['마지막 해 구분', '잠정']) };
  };
  test(`${S}: 다른 자료`, () => {
    const p = show(S, make());
    // 2022년(k=4): 어획 14+24+34+44=116, 양식 0+1+2+3=6 → 122. 2021년 118 → +3.4%
    assert.equal(p.text('hVal'), '122'); assert.equal(p.text('hDelta'), '전년 대비 ▲ 3.4%'); assert.equal(p.text('kAmt'), '416');
    assert.match(p.text('status'), /기준연도 2022년.*구분: 잠정/); assert.match(p.text('say'), /흰다리새우 양식, 47천 t\(38\.5%\)/); // 47/122
    press(p); gone(S, p, load(file(S)).D.species.map((s) => s.name).filter((x) => x !== '기타'));
    press(show(S, make(15)));
  });
  test(`${S}: 틀린 자료`, () => blocked(S, make, [
    [/화면 설정 2행 2열\(값\) “해당 없음”.*잠정인지 확정인지/, (t) => { t.set[1][1] = '해당 없음'; }],
    [/잠정인지 확정인지/, (t) => { delete t.set; }],
    [/어종별 생산 3행 3열.*정수/, (t) => { t.prod[2][2] = 1.5; }],
    [/전복의 연도 목록이/, (t) => { t.prod.splice(10, 1); }],
    [/합계는 화면이 계산/, (t) => { t.prod.push(...range(5, (k) => ['합계', 2018 + k, 1, 1, 1])); }],
  ]));
}
// ───── 영화·공연 ─────
{
  const S = 'film-show-attendance';
  const make = (years = 2, part = 5) => {
    const M = range(years * 12 + part, (i) => `${2019 + Math.floor(i / 12)}-${pad(i % 12 + 1)}`);
    return { movie: [['월', '전쟁', '가족', '음악'], ...M.map((m, i) => [m, 10 + Math.floor(i / 12), 20, i % 12 === 6 ? 90 : 5])], show: [['월', '마술', '인형극'], ...M.map((m, i) => [m, 3, 1 + Math.floor(i / 12)])], set: set() };
  };
  test(`${S}: 다른 자료`, () => {
    const p = show(S, make());
    // 마지막 온전한 해 2020년: 11×12+20×12+5×11+90=517만 명, 2019년 505 → +2.4%. 공연 (3+2)×12=60억
    assert.equal(p.text('movie'), '517만 명'); assert.match(p.text('movieYoy'), /▲ 2\.4% 증가전년 505만 명/); assert.equal(p.text('show'), '60억 원'); assert.match(p.text('lead'), /^7월 1개월/);
    pickRadio(p, '#y2021'); // 2021년 1~5월: (12+20+5)×5=185, 전년 같은 기간 180 → +2.8%
    assert.equal(p.text('movie'), '185만 명'); assert.match(p.text('movieYoy'), /▲ 2\.8% 증가전년 같은 기간 180만 명/); assert.match(p.text('monthSrc'), /6~12월은 집계 전/);
    press(p); const o = load(file(S)).D; gone(S, p, [...Object.keys(o.movie[2022]), ...Object.keys(o.show[2022])].filter((x) => x !== '기타'));
    press(show(S, make(0, 3))); press(show(S, make(6, 0))); // 한 해가 다 차지 않은 자료, 여섯 해
  });
  test(`${S}: 틀린 자료`, () => blocked(S, make, [
    [/월별 영화 관객 2행 1열\(월\).*1월이어야/, (t) => { for (const k of ['movie', 'show']) t[k].splice(1, 1); }],
    [/월별 공연 판매액: 영화 관객 표는 2019-01부터 2021-05까지인데 이 표는 2019-01부터 2021-04까지/, (t) => { t.show.pop(); }],
    [/빠진 달이 있습니다/, (t) => { t.movie.splice(8, 1); }],
    [/최근 6년까지/, (t) => { Object.assign(t, make(6, 1)); }],
    [/월별 영화 관객 4행 3열\(가족\).*0 이상/, (t) => { t.movie[3][2] = -1; }],
  ]));
}
// ───── 전기차 ─────
{
  const S = 'ev-registration-share';
  const make = (n = 3, months = ['2023-12', '2024-12', '2025-02', '2025-03']) => {
    const R = range(n, (i) => ['동해안', '들녘', '고원'][i] || `새지역${i}`);
    return { stock: [['지역', '월', '배터리차', '가솔린', '디젤'], ...R.flatMap((r, i) => months.map((m, k) => [r, m, 100 * (k + 1), 700, 200 + 100 * i]))], set: set(['전기차 열 이름', '배터리차']) };
  };
  test(`${S}: 다른 자료`, () => {
    const p = show(S, make());
    // 이번 달: 전기 400×3=1200, 전체 1200+2100+(200+300+400)=4200 → 28.57%. 지난달 900/3900=23.08% → 5.49%p
    assert.equal(p.text('heroLbl'), '배터리차 비중 · 전국'); assert.equal(p.text('kShare'), '28.57%'); assert.equal(p.text('kShareD'), '2025년 2월 말 23.08% → ▲ 5.49%p');
    assert.equal(p.text('kNet'), '▲ 300대'); assert.equal(p.text('kEvD'), '2024년 말 대비 ▲ 600대'); assert.equal(p.text('asOf'), '2025년 3월 말'); // 1200−600
    press(p); const o = load(file(S)).D; gone(S, p, [...o.regions.map((r) => r.name), ...o.fuels, '2026']);
    // 이번 달이 1월이면 지난달 12월 줄이 연말 값도 된다: 900 → 1200. 다시 양식으로 써도 같은 표가 나온다
    const jan = make(20, ['2022-12', '2023-12', '2024-12', '2025-01']), q = show(S, jan);
    assert.match(q.text('kShareD'), /^2024년 12월 말/); assert.match(q.text('kEvD'), /2024년 말 대비 ▲ 2,000대/); press(q); // 100×20곳
    for (const t of [jan, make(3, ['2024-12', '2025-11', '2025-12'])]) { const s = load(file(S)); assert.deepEqual(tables(s, read(s, t).data).stock.map((r) => [r[0], r[1].replace(/^(\d+)년 (\d+)월$/, (_, y, m) => `${y}-${pad(m)}`), ...r.slice(2)]), t.stock); }
  });
  test(`${S}: 틀린 자료`, () => blocked(S, make, [
    [/지역별 등록대수 4행 2열\(월\) “2025-01”.*바로 앞 달/, (t) => { t.stock.forEach((r) => { if (r[1] === '2025-02') r[1] = '2025-01'; }); }],
    [/2행 2열\(월\) “2023-11”.*12월만/, (t) => { t.stock.forEach((r) => { if (r[1] === '2023-12') r[1] = '2023-11'; }); }],
    [/2024년 12월까지 해마다/, (t) => { t.stock = t.stock.filter((r) => r[1] !== '2024-12'); }],
    [/화면 설정 2행 2열\(값\) “전기차”.*없는 열/, (t) => { t.set[1][1] = '전기차'; }],
    [/2행 3열\(배터리차\) “1만2천”/, (t) => { t.stock[1][2] = '1만2천'; }],
    [/합계는 화면이 계산/, (t) => { t.stock.forEach((r, i) => r.push(i ? 9 : '계')); }],
  ]));
}
// ───── 택시 ─────
{
  const S = 'taxi-demand-supply-gap', D7 = [...'월화수목금토일'];
  const make = (n = 3) => {
    const R = range(n, (i) => ['시청 앞', '새 역', '바닷가'][i] || `새동네${i}`), each = (f) => D7.flatMap((d, a) => range(24, (h) => [d + '요일', `${pad((h + 6) % 24)}시`, ...f(a, h)]));
    return { calls: [['요일', '시각', ...R], ...each((d, h) => R.map((_, r) => (d === 4 && h === 3 ? 100 : 10 + r)))], cars: [['요일', '시각', '도시 전체 운행 차', ...R], ...each(() => [20 * n, ...R.map(() => 7.5)])], set: set() };
  };
  test(`${S}: 다른 자료`, () => {
    const p = show(S, make());
    // 금요일 9시: 호출 300건, 빈 차 22.5×2=45건 → 255건(85%) 부족. 하루 33×23+300=1,059건
    assert.equal(p.text('peakHour'), '9시'); assert.match(p.text('verdict'), /45건뿐이라 255건\(85%\)/); assert.match(p.text('kpi'), /하루 호출1,059건/); assert.match(p.text('t3'), /3곳 중 3곳이 모자란다/);
    p.set('basis', '0'); assert.deepEqual(texts(p, '#regions .nm').sort(), ['바닷가', '새 역', '시청 앞']); // 6시: 호출 10·11·12, 가능 15
    assert.match(p.text('t3'), /모자란 지역이 없다/);
    press(p); gone(S, p, load(file(S)).D.regions);
    press(show(S, make(14)));
  });
  test(`${S}: 틀린 자료`, () => blocked(S, make, [
    [/시간대별 호출 2행 2열.*월요일 6시가 올 줄/, (t) => { for (const k of ['calls', 'cars']) t[k].forEach((r, i) => { if (i) r[1] = `${(i - 1) % 24}시`; }); }],
    [/168줄이어야 합니다\. 지금 167줄/, (t) => { t.cars.splice(30, 1); }],
    [/시간대별 빈 차 5행 3열\(도시 전체 운행 차\).*22\.5대로 운행 차보다/, (t) => { t.cars[4][2] = 20; }],
    [/호출이 모두 0/, (t) => { t.calls.forEach((r, i) => { if (i) r.fill(0, 2); }); }],
    [/시간대별 빈 차: “바닷가” 열이 없습니다/, (t) => { t.cars[0][5] = '산자락'; }],
  ]));
}
// ───── 화재 ─────
{
  const S = 'fire-incident-log';
  const make = (n = 3, C = ['담뱃불', '원인 불명', '누전', '용접']) => {
    const R = range(n, (i) => ['동해안', '들녘', '고원'][i] || `새지역${i}`), Y = [2018, 2019, 2020];
    return {
      monthly: [['지역', '월', '화재(건)', '사망(명)', '부상(명)', '재산피해(억원)'], ...R.flatMap((r, i) => Y.flatMap((y, a) => range(12, (m) => [r, `${y}-${pad(m + 1)}`, 10 + a + (m === 1 ? 19 : 0), m ? 0 : 1, 2, 1.3])))],
      cause: [['지역', '연도', ...C], ...R.flatMap((r) => Y.map((y, a) => { const t = 139 + 12 * a, c = C.map(() => 10); c[0] = t - 10 * (C.length - 1); return [r, y, ...c]; }))], set: set(),
    };
  };
  test(`${S}: 다른 자료`, () => {
    const p = show(S, make());
    // 2020년 한 곳 12×12+19=163건 ×3=489건, 2019년 151×3=453 → +7.9%. 2월 (12+19)×3=93건 ÷ 29일(윤년)=3.2건
    assert.equal(p.text('big'), '489건'); assert.match(p.text('vs'), /▲ 7\.9%.*36건 많다/); assert.match(p.text('say'), /2월로 하루 3\.2건.*담뱃불, 399건/); // (163−30)×3
    // 재산피해 1.3×12×3=46.8억원
    assert.equal(rows(p, '#led tbody tr')[2][1], '46.8'); assert.deepEqual(texts(p, '#cause tbody th').at(-1), '원인 불명');
    press(p); const o = load(file(S)).D; gone(S, p, [...o.regions, ...o.causes]);
    press(show(S, make(20, ['담뱃불', '누전'])));
  });
  test(`${S}: 틀린 자료`, () => blocked(S, make, [
    [/원인별 화재 2행 2열\(연도\).*원인별 합은 140건인데 월별 화재의 합은 139건/, (t) => { t.cause[1][2]++; }],
    [/월별 화재 2행 6열\(재산피해\(억원\)\) “1.25”.*소수 첫째 자리/, (t) => { t.monthly[1][5] = 1.25; }],
    [/마지막 달은 12월/, (t) => { t.monthly = t.monthly.filter((r) => r[1] !== '2020-12'); }],
    [/2년\(24개월\) 이상/, (t) => { t.monthly = t.monthly.filter((r, i) => !i || r[1] < '2019'); t.cause = t.cause.filter((r, i) => !i || r[1] === 2018); }],
    [/원인별 화재: 연도 목록이 월별 화재\(2018, 2019, 2020\)와/, (t) => { t.cause = t.cause.filter((r) => r[1] !== 2020); }],
  ]));
}

// ───── 붙여넣기 칸을 사람이 쓰는 순서로: 붙여넣기 → 내용 확인 → 화면에 적용 → 다시 열기 ─────
/** dom.mjs에 없는 브라우저 기능 가운데 부품이 쓰는 것만 더해 연다 */
function visit(slug, store) {
  const document = parseHtml(load(file(slug)).html), El = document.constructor, P = El.prototype;
  const put = (at, i, xs) => { xs.forEach((x) => { x.remove?.(); x.parentNode = at; }); at.childNodes.splice(i, 0, ...xs); };
  Object.assign(P, {
    append(...xs) { put(this, this.childNodes.length, xs); }, prepend(...xs) { put(this, 0, xs); }, replaceChildren(...xs) { this.childNodes = []; put(this, 0, xs); },
    before(...xs) { put(this.parentNode, this.parentNode.childNodes.indexOf(this), xs); }, after(...xs) { put(this.parentNode, this.parentNode.childNodes.indexOf(this) + 1, xs); },
  });
  document.documentElement = document.querySelector('html'); document.head = document.querySelector('head');
  const name = document.querySelector('title'); Object.defineProperty(document, 'title', { get: () => name.textContent, set: (v) => { name.textContent = v; } });
  let reloads = 0; const win = { document, console, navigator: {}, innerWidth: 390, addEventListener() {}, setTimeout: () => 0, clearTimeout() {}, location: { pathname: '/' + slug, reload() { reloads++; } }, sessionStorage: { getItem: (k) => store[k] ?? null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } } };
  win.window = win; const ctx = vm.createContext(win);
  for (const s of document.querySelectorAll('script')) vm.runInContext(s.textContent, ctx);
  document.dispatch('DOMContentLoaded');
  return { document, $: (id) => document.getElementById(id), press: (label) => { const b = document.querySelectorAll('.pst button').find((x) => x.textContent === label); b.onclick(); return b; }, areas: document.querySelectorAll('.pst textarea'), said: () => document.querySelector('.pst').textContent, reloads: () => reloads };
}
for (const slug of Object.keys(FIRST)) test(`${slug}: 붙여넣고 적용한 뒤 다시 연다`, () => {
  const s = load(file(slug)), t = tables(s), store = {}; t.set.at(-1)[1] = '우리 기관 내부 집계'; if (s.D.status) t.set[1][1] = '확정';
  const a = visit(slug, store); assert.equal(a.areas.length, s.P.tables.length); assert.equal(a.$('vd').parentNode.hidden, false);
  s.P.tables.forEach((d, i) => { a.areas[i].value = s.api.toText(t[d.id]); });
  a.press('내용 확인'); assert.match(a.said(), /읽었습니다/); a.press('화면에 적용'); assert.equal(a.reloads(), 1);
  const b = visit(slug, store), fake = b.document.querySelectorAll('[data-fake]');
  assert.ok(fake.length > 0 && fake.every((e) => e.hidden)); assert.equal(b.$('dataErr').hidden, true); assert.doesNotMatch(b.document.title, /가상/); assert.ok(b.document.title.length > 4);
  assert.match(b.document.body.textContent, /직접 넣은 자료입니다/); assert.doesNotMatch(b.said(), /다 그리지 못했습니다/); assert.match(b.$('app').textContent, /우리 기관 내부 집계/);
  b.press('가상 자료로 되돌리기'); assert.deepEqual(store, {});
});

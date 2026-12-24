// "내 자료 넣기": 표 글자 → read → 화면. 가상 자료와 이름·기간·개수가 다른 자료를 넣어 화면을 끝까지 눌러 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
import { check, load, read } from '../../../paste/check.mjs';

const TODAY = '2025-03-04';
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const ym = (y, m, i) => { const t = y * 12 + m - 1 + i; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
const names = (n) => seq(n, (i) => '하늘땅별달'[i % 5] + '가나다라마바사아자차카타파하'[i % 14] + '시');

/* 화면마다: make(크기) → 표, big → 큰 자료, old → 남으면 안 되는 옛 이름, see(p) → 직접 계산한 값, bad → [설명, 표 고치기, 오류] */
const S = {
  'air-quality-monthly-trend': {
    old: ['가온', '나래', '다솜', '라온', '마루군', '바름', '새솔', '아라군', '2025년', '2024년'],
    // 첫 지역 PM2.5: 전년 24.0. 올해 10이 6달, 32가 6달 → (60+192)/12 = 21.0
    make: (rs = ['서울', '부산', '제주']) => ({
      monthly: [['지역', '월', 'PM2.5(㎍/㎥)', 'PM10(㎍/㎥)'], ...rs.flatMap((r, k) => seq(24, (i) => [r, ym(2019, 1, i), i < 12 ? 24 : i < 18 ? 10 + k : 32 + k, 40]))],
      bad: [['지역', '연도', 'PM2.5 나쁨 이상(일)', 'PM10 나쁨 이상(일)'], ...rs.flatMap((r) => [[r, 2019, 40, 9], [r, 2020, 33, 7]])],
    }),
    big: () => names(17),
    see(p) {
      assert.match(p.text('big'), /서울 PM2\.5 연평균 · 202021\.0㎍\/㎥▼ 3\.0 \(개선\) 2019년 24\.0/);
      assert.match(p.text('side'), /202033일전년 40일 · ▼ 7일/);
      assert.equal(p.text('bars'), '제주23.0부산22.0서울21.0');
    },
    bad: [
      ['한 달 빠짐', (t) => t.monthly.splice(5, 1), /빠진 달이 있습니다|24줄/],
      ['4월에 시작', (t) => t.monthly.forEach((r, i) => { if (i) r[1] = ym(2019, 4, (i - 1) % 24); }), /1월부터 다음 해 12월까지 24줄/],
      ['일수 표에 지역 없음', (t) => t.bad.splice(1, 2), /서울은\(는\) 2019년과 2020년 한 줄씩/],
      ['일수가 한 해보다 많음', (t) => { t.bad[1][2] = 366; }, /2행 3열.*365 이하/],
    ],
  },
  'forest-fire-season-trend': {
    old: ['가온', '나래', '다솜', '라온', '마루', '바름', '2015', '2024'],
    // 달마다 10건 → 120건, 봄 30건 = 25.0%. 240ha ÷ 120건 = 2.00
    make: (rs = ['강원', '기타', '경상북도'], n = 4) => ({
      monthly: [['연도', ...seq(12, (i) => `${i + 1}월`)], ...seq(n, (y) => [2020 + y, ...seq(12, () => 10)])],
      region: [['연도', ...rs], ...seq(n, (y) => [2020 + y, ...rs.map((_, k) => (k ? 1 : 121 - rs.length))])],
      area: [['연도', '피해 면적(ha)', '조림 실적(ha)', '산림 면적(만 ha)'], ...seq(n, (y) => [2020 + y, 240 + n - 1 - y, 3000, 630.5])],
    }),
    big: () => names(17), size: 25,
    see(p) {
      assert.equal(p.text('yrs'), '2020~2023년');
      assert.match(p.text('spring'), /30건, 연간의 25\.0%/);
      assert.equal(p.text('fP'), '2.00');
      assert.match(p.text('reg'), /^강원98\.4%경상북도0\.8%기타0\.8%/); // 118, 1, 1을 120으로 나눔. 기타는 맨 아래
    },
    bad: [
      ['지역 합이 다름', (t) => { t.region[2][1]++; }, /3행 1열.*지역별 합계 121건이 월별 합계 120건과 다릅니다/],
      ['연도가 다름', (t) => t.area.pop(), /피해와 산림 면적: 연도가 월별 발생 건수/],
      ['건수가 소수', (t) => { t.monthly[1][1] = 1.5; }, /2행 2열.*정수/],
      ['한 해뿐', (t) => { for (const k in t) t[k].length = 2; }, /두 해 이상/],
    ],
  },
  'water-use-leakage-compare': {
    old: ['가온', '나래', '다솜', '라온', '마루', '바름', '새솔', '아라', '자람', '차오', '한빛', '해든', '2013', '2024'],
    // (100×200 + 300×300) ÷ 400 = 275.0
    make: (rs = ['서울특별시', '부산광역시'], n = 4) => ({
      regions: [['지역', '짧은 이름', '급수 인구(만 명)', '기준 연도 사용량(L/일)', '전년 사용량(L/일)', '보급률(%)'], ...rs.map((r, k) => [r, r.slice(0, 2), k ? 300 : 100, k ? 300 : 200, 210, 90])],
      leak: [['연도', ...rs], ...seq(n, (y) => [2018 + y, ...rs.map((_, k) => 20 - y + k)])],
    }),
    big: () => names(17), size: 20,
    see(p) {
      assert.equal(p.text('year'), '2021년');
      assert.match(p.text('ak'), /275\.0 L/);
      assert.equal(p.text('ud'), '−75.0 L');
      assert.match(p.text('h-leak'), /^서울특별시 누수율, 2018~2021년/);
      assert.equal(p.text('cnt'), '2');
    },
    bad: [
      ['짧은 이름이 겹침', (t) => { t.regions[2][1] = '서울'; }, /3행 2열.*다른 지역과 겹칩니다/],
      ['짧은 이름이 김', (t) => { t.regions[1][1] = '서울시'; }, /두 글자까지/],
      ['인구가 모두 0', (t) => { t.regions[1][2] = t.regions[2][2] = 0; }, /전체 평균을 낼 수 있습니다/],
      ['누수율 100 초과', (t) => { t.leak[1][1] = 101; }, /2행 2열.*100 이하/],
      ['누수율 표의 지역 이름이 다름', (t) => { t.leak[0][2] = '대구'; }, /부산광역시 열이 없습니다/],
    ],
  },
  'power-reserve-daily-fuel-price': {
    old: ['원자력', '석탄', '신재생', '2026', '가상'],
    // (90−75) ÷ 75 = 20.0%, 전날 (87−75) ÷ 75 = 16.0%
    make: (rs = ['원전', '풍력', '태양광']) => ({
      daily: [['날짜', '공급능력(GW)', '최대전력수요(GW)'], ['2025-02-27', 80, 70], ['2025-03-02', 87, 75], ['2025-03-03', 90, 75]],
      price: [['월', '원유($/bbl)', 'LNG 도입단가($/MMBtu)'], ...seq(20, (i) => [ym(2023, 7, i), 60 + i, 10])],
      gen: [['월', ...rs], ...seq(20, (i) => [ym(2023, 7, i), ...rs.map((_, k) => (k ? 1 : 2))])],
      set: [['항목', '값'], ['원유 이름', '두바이유'], ['강조할 발전원', rs[0]]],
    }),
    big: () => names(5),
    see(p) {
      const k = (n) => p.document.querySelector(`[data-k="${n}"]`).textContent;
      assert.equal(k('reserve'), '20.0'); assert.match(k('rank'), /전일 대비 ▲ 4\.0%p/);
      assert.equal(k('dubai'), '79.0'); // 60+19
      assert.match(p.text('legend'), /원전24\.050\.0%풍력12\.025\.0%태양광12\.025\.0% 합계48\.0100\.0%/);
      assert.equal(p.document.querySelectorAll('.cn').map((e) => e.textContent).join(), '두바이유,두바이유');
      // 강조 발전원이 첫째여도 강조색(2번)을 쓴다
      assert.equal(p.$('legend').querySelector('.sw').className, 'sw sw-2');
      p.click('csv');
      assert.ok(p.blobs[0].includes('월별,2025-02,두바이유,79.0,$/bbl')); assert.doesNotMatch(p.blobs[0], /가상/);
    },
    bad: [
      ['최대수요 0', (t) => { t.daily[1][2] = 0; }, /2행 3열.*0보다 커야/],
      ['발전원 여섯', (t) => t.gen.forEach((r, i) => r.push(...(i ? [1, 1, 1] : ['라', '마', '바']))), /5개까지/],
      ['강조할 이름이 없음', (t) => { t.set[2][1] = '석유'; }, /원전, 풍력, 태양광 중 하나/],
      ['두 표의 달이 다름', (t) => t.gen.pop(), /월별 발전량: 달이/],
      ['날짜 순서', (t) => t.daily.reverse().unshift(t.daily.pop()), /오래된 것부터/],
    ],
  },
  'heat-rain-region-compare': {
    old: ['가온', '나래', '다솜', '라온', '마루', '2016', '2025'],
    // 비교 평균 (10+20+30)/3 = 20.0, 26−20 = +6. 비는 달마다 50.5mm → 606mm
    make: (rs = ['서울', '부산', '제주'], n = 4) => ({
      yearly: [['지점', '연도', '폭염일수(일)', '열대야일수(일)', '연평균 기온(℃)', '태풍 영향(회)'], ...rs.flatMap((r, k) => seq(n, (y) => [r, 2019 + y, y === n - 1 ? 26 - k : 10 + (y % 3) * 10, 5, k === 1 ? -1.5 : 13, 1]))],
      rain: [['월', ...rs], ...seq(n * 12, (i) => [ym(2019, 1, i), ...rs.map(() => 50.5)])],
    }),
    big: () => names(17), size: 30,
    see(p) {
      assert.equal(p.text('yrSpan'), '2019–2022년');
      assert.equal(p.text('kHeat'), '26');
      assert.match(p.text('kHeatD'), /▲ \+6일 2019–2021년 평균 20\.0일/);
      assert.match(p.text('kRain'), /^606mm/);
      p.$('seg').querySelectorAll('button')[1].click();
      assert.match(p.text('kTemp'), /^-1\.5℃/); // 영하도 받는다
    },
    bad: [
      ['강수 표가 11월에 끝남', (t) => t.rain.pop(), /2022년 12월까지 48줄/],
      ['지점마다 해가 다름', (t) => t.yearly.splice(8, 1), /부산의 연도가 첫 지점/],
      ['강수 표에 지점이 없음', (t) => { t.rain[0][3] = '강릉'; }, /제주 열이 없습니다/],
      ['31년', (t) => Object.assign(t, S['heat-rain-region-compare'].make(['서울'], 31)), /서른 해 이하/],
    ],
  },
  'waste-recycling-rate': {
    old: ['가온', '나래', '다솜', '라온', '마루군', '바름', '새솔', '아라군', '건설폐기물', '지정폐기물', '2016', '2025'],
    // 전체: 재활용 (60+30+30)×2 = 240, 발생 400 → 60.0%. 목표 60.5% → 242 − 240 = 2천 톤
    make: (rs = ['서울', '부산'], n = 3, ks = ['음식물', '종이류', '플라스틱']) => ({
      amounts: [['지역', '연도', '종류', '재활용(천 톤)', '소각(천 톤)', '매립(천 톤)', '기타(천 톤)'], ...rs.flatMap((r) => seq(n, (y) => ks.map((k, i) => [r, 2020 + y, k, i ? 30 : 60, i ? 10 : 20, i ? 5 : 10, i ? 5 : 10])).flat())],
      set: [['항목', '값'], ['목표 재활용률(%)', 60.5]],
    }),
    big: () => names(17), size: 20,
    see(p) {
      assert.match(p.text('scope'), /2개 지역 · 2020~2022년/);
      assert.equal(p.text('big'), '60.0%');
      assert.match(p.text('verdict'), /목표 미달 0\.5%p.*2천 톤.*60\.5%/);
      assert.match(p.text('typeH'), /^음식물이 50\.0%/); // 200/400
      assert.equal(p.$('nonfac').hidden, true);
    },
    bad: [
      ['종류 하나 빠짐', (t) => t.amounts.splice(3, 1), /서울 2020년 플라스틱 줄이 없습니다/],
      ['같은 줄이 두 번', (t) => t.amounts.push([...t.amounts[1]]), /같은 종류가 두 번/],
      ['전체 줄을 넣음', (t) => { t.amounts[1][0] = '전체'; }, /“전체”는 지역 이름으로/],
      ['목표가 소수 둘째 자리', (t) => { t.set[1][1] = 87.25; }, /2행 2열.*소수 첫째 자리/],
    ],
  },
  'river-bod-algae-season': {
    old: ['가온', '새별', '너울', '중상류', '중하류', '2021', '2026'],
    // 녹조: 달마다 하루 × 12달 × 3구간 = 36일. BOD (1+2+6)/3 = 3.0
    make: (ps = ['팔당', '잠실', '행주'], n = 4) => ({
      bod: [['하천', '월', ...ps], ...['한강', '금강'].flatMap((r) => seq(n * 12, (i) => [r, ym(2015, 12, i), ...ps.map((_, k) => [1, 2, 6][k % 3])]))],
      algae: [['하천', '월', ...ps], ...['한강', '금강'].flatMap((r) => seq(n * 12, (i) => [r, ym(2015, 12, i), ...ps.map(() => 1)]))],
    }),
    big: () => names(10), size: 20,
    see(p) {
      assert.equal(p.text('hero'), '36일');
      assert.match(p.text('facts'), /3\.0 mg\/L 약간 좋음/);
      assert.match(p.text('chartT'), /2016~2019년/);
      assert.match(p.text('band'), /팔당 매우 좋음.*잠실 좋음.*행주 약간 나쁨/);
    },
    bad: [
      ['1월에 시작', (t) => { for (const k in t) t[k].forEach((r, i) => { if (i) r[1] = ym(2016, 1, (i - 1) % 48); }); }, /12월에 시작해 11월에 끝나는/],
      ['두 해뿐', (t) => Object.assign(t, S['river-bod-algae-season'].make(['팔당'], 2)), /36개월 이상/],
      ['구간 이름이 다름', (t) => { t.algae[0][3] = '잠수'; }, /잠실 열이 없습니다/],
      ['녹조 일수가 그달보다 많음', (t) => { t.algae[3][2] = 30; }, /4행 3열.*29 이하/], // 2016-02
    ],
  },
  'city-gas-demand-weather-split': {
    old: ['가온', '나래', '다솜', '라온', '가정용', '일반용', '산업용', '2022', '2025'],
    // 1월만 100(마지막 해 120), 나머지 10. 두 권역 합: 피크 240.0, 전년 200.0 → +40.0, +20.0%
    make: (rs = ['수도권', '영남권'], n = 3, us = ['취사용', '난방용', '수송용', '발전용']) => ({
      use: [['권역', '월', ...us], ...rs.flatMap((r) => seq(n * 12, (i) => [r, ym(2017, 12, i), ...us.map(() => (i % 12 === 1 ? (i > (n - 1) * 12 ? 120 : 100) : 10))]))],
      price: [['권역', '월', ...us], ...rs.flatMap((r) => seq(n * 12, (i) => [r, ym(2017, 12, i), ...us.map(() => (i < 14 ? 10 : 11))]))],
      temp: [['월', ...rs], ...seq(n * 12, (i) => [ym(2017, 12, i), ...rs.map(() => (i % 12 === 1 ? -5 : 20))])],
    }),
    big: () => names(17), size: 10,
    see(p) {
      assert.equal(p.text('heroSr'), '240.0백만㎥');
      assert.match(p.text('heroSub'), /2020년 1월, 평균기온 −5\.0℃/);
      assert.match(p.text('splitBody'), /전년 같은 달 대비\+40\.0백만㎥/);
      assert.match(p.text('why'), /사용량 \+20\.0%/);
      assert.match(p.text('changes'), /2019년 2월 10\.00 → 11\.00원 \+10\.0%/);
      assert.equal(p.text('nr'), '2');
      assert.equal(p.$('uses').querySelectorAll('tbody tr').length, 4);
    },
    bad: [
      ['1월에 시작', (t) => t.use.splice(1, 1), /12월에 시작해 11월에 끝나는/],
      ['앞 두 글자가 겹침', (t) => { t.use[0][3] = t.price[0][3] = '취사난방'; }, /1행 4열.*앞 두 글자/],
      ['단가 표에 용도가 없음', (t) => { t.price[0][2] = '열병합'; }, /취사용 열이 없습니다/],
      ['기온 표가 한 달 짧음', (t) => t.temp.pop(), /월평균 기온: 달이 월별 사용량/],
      ['전체 줄을 넣음', (t) => t.use.forEach((r, i) => { if (i > 36) r[0] = '전체'; }), /“전체”는 권역 이름으로/],
    ],
  },
};

const BROKEN = /NaN|undefined|Infinity|\[object/;
const shown = (p) => p.document.body.outerHTML.replace(/<script>[\s\S]*?<\/script>/g, '');
/** 내 자료로 화면을 연다. 부품이 하는 것처럼 data-fake를 치운다 */
function openMine(slug, t) {
  const f = curated(slug), r = read(load(f), t);
  assert.deepEqual([...r.errs], []);
  assert.match(load(f).html, /<title>[^<]+ \(가상 데이터\)<\/title>/); // 부품이 이 꼴을 지운다
  const p = open(f, { data: () => r.data, globals: { __TODAY__: TODAY } });
  p.document.querySelectorAll('[data-fake]').forEach((e) => e.remove());
  return p;
}
/** 단추, 선택지, 라디오를 모두 한 번씩 누르고 그때마다 화면을 본다. → 누른 횟수 */
function pressAll(p, look) {
  let n = 0;
  const each = (sel, f) => { for (let i = 0; i < p.document.querySelectorAll(sel).length; i++) { const e = p.document.querySelectorAll(sel)[i]; if (!e.disabled) { f(e); n++; look(shown(p)); } } };
  each('button', (e) => e.click());
  for (const s of p.document.querySelectorAll('select')) for (const o of s.options.map((x) => x.attrs.value)) {
    if (s.options.find((x) => x.attrs.value === o).disabled) continue;
    p.set(s.id, o); n++; look(shown(p));
  }
  each('input[type="radio"]', (e) => { e.checked = true; e.dispatch('change'); });
  each('button', (e) => e.click());
  return n;
}

test('화면 8개를 모두 본다', () => assert.equal(Object.keys(S).length, 8));
for (const [slug, s] of Object.entries(S)) {
  test(`${slug}: 양식 왕복과 열마다 오류 안내`, () => assert.ok(check(curated(slug)).cells > 0));
  test(`${slug}: 다른 자료를 넣으면 화면 전체가 바뀐다`, () => {
    const p = openMine(slug, s.make());
    s.see(p);
    const q = openMine(slug, s.make()), look = (h) => {
      assert.doesNotMatch(h, BROKEN); assert.doesNotMatch(h, /가상|지어낸/);
      for (const o of s.old) assert.ok(!h.replace(/\(?2026-12-24 기준|2025-12-30 개정/g, '').includes(o), `옛 이름이 남음: ${o}`);
    };
    look(shown(q));
    assert.ok(pressAll(q, look) >= 5);
  });
  test(`${slug}: 개수를 늘려도 그려진다`, () => {
    const p = openMine(slug, s.make(s.big(), s.size)), look = (h) => assert.doesNotMatch(h, BROKEN);
    look(shown(p)); assert.ok(pressAll(p, look) >= 5);
  });
  test(`${slug}: 틀린 자료를 막는다`, () => {
    assert.ok(s.bad.length >= 2);
    for (const [what, f, re] of s.bad) {
      const t = s.make(); f(t);
      const r = read(load(curated(slug)), t);
      assert.equal(r.data, undefined, what); assert.match([...r.errs].join('\n'), re, what);
    }
  });
  test(`${slug}: 두 번째로 넣어도 id가 겹치지 않는다`, () => {
    const from = { 'river-bod-algae-season': '한강', 'power-reserve-daily-fuel-price': '원전', 'city-gas-demand-weather-split': '수도권', 'forest-fire-season-trend': '강원' }[slug] || '서울';
    const c = load(curated(slug)), one = read(c, s.make()).data, t = s.make();
    const text = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, c.api.toText(v)]));
    assert.ok(Object.values(text).some((x) => x.includes(from)));
    for (const k in text) text[k] = text[k].replaceAll(from, '새곳');
    const two = c.api.parse(text, one);
    assert.deepEqual([...two.errs], []);
    for (const k of ['regions', 'sites', 'rivers', 'sources']) if (two.data[k]?.[0].id) { const ids = [...two.data[k]].map((x) => x.id); assert.equal(new Set(ids).size, ids.length); }
  });
}
test('도시가스: 사용량이 모두 0인 권역도 NaN 없이 그린다', () => {
  const t = S['city-gas-demand-weather-split'].make(); t.use.forEach((r, i) => { if (i) for (let c = 2; c < r.length; c++) r[c] = 0; });
  assert.doesNotMatch(shown(openMine('city-gas-demand-weather-split', t)), BROKEN);
});
test('양식의 달은 엑셀이 Jan-26처럼 바꾸지 않는 "2026년 1월" 꼴이다', () => {
  let n = 0;
  for (const slug of Object.keys(S)) { const c = load(curated(slug)), T = c.P.write(c.D); for (const def of c.P.tables) { const k = T[def.id][0].indexOf('월'); if (k >= 0) for (const r of T[def.id].slice(1)) { assert.match(r[k], /^\d{4}년 \d{1,2}월$/); n++; } } }
  assert.ok(n > 500);
});

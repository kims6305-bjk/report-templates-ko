// "내 자료 넣기": 엑셀 표 글자 → read → 화면. 이름, 기간, 개수를 모두 바꾼 자료로 연다
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { check, load, read, tables } from '../../../paste/check.mjs';
import { open, curated } from './dom.mjs';

const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const month = (y, m, i) => `${y + Math.floor((m - 1 + i) / 12)}-${String((m - 1 + i) % 12 + 1).padStart(2, '0')}`;
const visible = (s) => s.document.body.childNodes.filter((n) => n.tagName !== 'SCRIPT').map((n) => (n.outerHTML ?? n.textContent)).join('');

/** 표로 화면을 연다. 부품이 하듯 data-fake를 지우고, 모든 단추와 선택지를 눌러 보며 깨진 값과 옛 이름을 찾는다 */
function show(slug, T, { news, olds }) {
  const s0 = load(curated(slug)), r = read(s0, T);
  assert.deepEqual([...r.errs], []);
  const make = () => {
    const s = open(curated(slug), { edit: () => JSON.parse(JSON.stringify(r.data)) });
    s.document.querySelectorAll('[data-fake]').forEach((e) => e.remove());
    return s;
  };
  const s = make();
  let n = 0;
  const look = (what) => {
    n++;
    const h = visible(s), t = s.document.body.childNodes.filter((x) => x.tagName !== 'SCRIPT').map((x) => x.textContent).join(' ');
    assert.equal(s.$('dataErr').hidden, true, s.text('dataErr'));
    assert.doesNotMatch(h, /NaN|undefined|Infinity|\bnull\b/, what);
    assert.doesNotMatch(t, /가상|지어낸/, what);
    for (const o of olds) assert.ok(!h.includes(o), `${what}: 옛 이름 ${o}이(가) 남음`);
  };
  look('처음');
  for (const x of news) assert.ok(visible(s).includes(x), `새 이름 ${x}이(가) 없음`);
  for (let i = 0; i < s.document.querySelectorAll('button').length && i < 150; i++) { s.document.querySelectorAll('button')[i].click(); look(`단추 ${i}`); }
  for (const q of s.document.querySelectorAll('select')) for (const v of q.options.map((o) => o.getAttribute('value') ?? o.textContent)) { s.set(q.id, v); look(`${q.id}=${v}`); }
  for (const e of s.document.querySelectorAll('input[type=radio]')) { e.checked = true; e.dispatch('change'); look(`고르기 ${e.value}`); }
  assert.ok(n > 3);
  return make();
}
/** 표 하나를 바꾸면 그 글과 자리로 막히는지 */
function blocked(slug, T, cases) {
  const s = load(curated(slug));
  assert.deepEqual([...read(s, T).errs], []);
  assert.ok(cases.length >= 2);
  for (const [id, f, re] of cases) {
    const t = JSON.parse(JSON.stringify(T)); t[id] = f(t[id]) ?? t[id];
    assert.match([...read(s, t).errs].join('\n'), re);
  }
}
const cells = (row) => row.children.map((c) => c.textContent);

test('통계 화면 9개가 모두 양식 점검을 통과한다', () => {
  assert.equal(slugs.length, 9);
  for (const slug of slugs) assert.ok(check(curated(slug)).cells > 0, slug);
});
test('처음 화면에는 가상 표시가 남아 있고, 표 설명에 줄표와 코드 이름이 없다', () => {
  for (const slug of slugs) {
    const s = open(curated(slug)), p = load(curated(slug));
    assert.ok(s.document.querySelectorAll('[data-fake]').length >= 2, slug);
    assert.match(s.document.querySelector('[data-fake]').textContent, /^가상 데이터/);
    assert.match(s.document.querySelector('title').textContent, /\(가상 데이터\)$/);
    for (const t of p.P.tables) assert.doesNotMatch(t.name + t.help + t.head.join(), /[—–]|DATA|teu|vol\b|idx/, slug);
    assert.ok(Object.values(tables(p)).flat(2).every((c) => !/가상/.test(String(c))), slug + ': 양식에 가상이라는 말');
  }
});

// ── 항만·항공 ──
const PORT = {
  months: [['월', '항공 화물(톤)', '동쪽항', '서쪽항', '남쪽항'], ...range(14, (i) => [month(2030, 5, i), 1000 + i * 10, 200 + i, 700 - i, 50])],
  conf: [['항목', '값'], ['항공 화물 집계 범위', '세 공항 합계']],
};
test('port-air-cargo-trend: 항만 셋, 14개월', () => {
  const s = show('port-air-cargo-trend', PORT, { news: ['동쪽항', '서쪽항', '남쪽항', '세 공항 합계'], olds: ['가온항', '나래항', '다솜항', '라온항', '마루항', '2026'] });
  assert.match(s.text('period'), /2031년 6월 · 최근 14개월/);
  assert.equal(s.text('heroNum'), '213');
  assert.equal(s.text('heroYoy'), '▲ 6.0%');     // 213/201 = 1.0597
  assert.equal(s.text('totNum'), '950TEU');       // 213+687+50
});
test('port-air-cargo-trend: 틀린 자료', () => blocked('port-air-cargo-trend', PORT, [
  ['months', (t) => { t.splice(5, 1); }, /월별 물동량 6행 1열.*빠진 달/],
  ['months', (t) => { t[3][2] = -1; }, /4행 3열\(동쪽항\).*0 이상/],
  ['months', (t) => t.map((r, i) => [...r, i ? 9 : '합계']), /1행 6열.*합계는 화면이 계산/],
  ['months', (t) => t.slice(0, 2), /2개월 이상/],
]));

// ── 내륙 기지 ──
const DEPOT = {
  months: [['기지', '월', '수입(TEU)', '수출(TEU)', '환적(TEU)', '월말 장치 물량(TEU)'], ...['북부', '중부'].flatMap((n, k) => range(15, (i) => [n, month(2031, 11, i), 100 + i, 200, 50 * k, 300 + i]))],
  hubs: [['기지', '장치 능력(TEU)'], ['중부', 1000], ['북부', 400]],
  conf: [['항목', '값'], ['성수기 달', '1월, 2월']],
};
test('inland-depot-throughput: 기지 둘, 15개월', () => {
  const s = show('inland-depot-throughput', DEPOT, { news: ['북부', '중부', '2033.01', '1·2월'], olds: ['가온', '나래', '다솜', '라온', '네 값', '9·10·11'] });
  assert.equal(s.text('kV'), '678TEU');          // 북부 114+200, 중부 114+200+50
  assert.equal(s.text('kY'), '44.9%');           // (314+314)/(1000+400)
  assert.match(s.document.querySelector('footer').textContent, /^장치율 = .*전체 장치율은 두 값의 평균이 아니라/);
  assert.match(s.text('yMsg'), /2개 기지 모두/);  // 북부 314/400 = 78.5%
});
test('inland-depot-throughput: 틀린 자료', () => blocked('inland-depot-throughput', DEPOT, [
  ['months', (t) => { t.splice(-1, 1); }, /중부의 월 목록이 북부과\(와\) 다릅니다/],
  ['hubs', (t) => { t[2][1] = 0; }, /기지별 장치 능력 3행 2열.*1 이상/],
  ['hubs', (t) => { t[1][0] = '남부'; }, /월별 처리량 \d+행 1열\(기지\) “중부”.*장치 능력 표에/],
  ['conf', (t) => { t[1][1] = '13월'; }, /화면 설정 2행 2열.*1월부터 12월까지/],
]));

// ── 철도·대중교통 ──
const TRANSIT = {
  years: [['연도', '트램', '마을버스'], [2031, 10, 20.5], [2032, 12, 24], [2033, 15, 30]],
  regions: [['지역', '마을버스', '트램'], ['동구 문화마을', 10, 5], ['서구', 20, 10]], // 열 순서가 달라도 된다
  share: [['교통수단', '환승 승차(%)', '정기권 승차(%)'], ['마을버스', 10, 5], ['트램', 40, 20]],
  conf: [['항목', '값'], ['집계 범위 설명', '교통카드로 탄 사람만 셌습니다.']],
};
test('transit-ridership-by-mode: 수단 둘, 지역 둘, 3년', () => {
  const s = show('transit-ridership-by-mode', TRANSIT, { news: ['트램', '마을버스', '동구 문화마을', '교통카드로 탄 사람만'], olds: ['지하철', '가온시', '새온군', '2025', '광역'] });
  assert.equal(s.text('heroVal'), '45만 명');
  assert.match(s.text('heroDelta'), /\+25\.0%2032년 대비/);  // 45/36
  assert.match(s.text('ratio'), /^20\.0%.*10\.0%/);           // (15×40+30×10)/45, (15×20+30×5)/45
  assert.equal(s.text('regWarn'), '');
  assert.match(s.text('noteTxt'), /^교통카드/);
});
test('transit-ridership-by-mode: 소수 지역 합이 맞으면 다르다고 알리지 않는다', () => {
  const T = { ...TRANSIT, years: [['연도', '트램'], [2031, 1], [2032, 0.6]], regions: [['지역', '트램'], ['가', 0.14], ['나', 0.14], ['다', 0.14], ['라', 0.18]], share: [TRANSIT.share[0], ['트램', 1, 1]] };
  assert.equal(show('transit-ridership-by-mode', T, { news: ['라'], olds: [] }).text('regWarn'), ''); // 반올림한 값끼리 더하면 0.5
});
test('transit-ridership-by-mode: 틀린 자료', () => blocked('transit-ridership-by-mode', TRANSIT, [
  ['regions', (t) => { t[1][1] = 11; }, /지역별 수송 인원 1행 2열.*더하면 31인데.*2033년 값은 30/],
  ['share', (t) => { t[1][1] = 101; }, /환승과 정기권 비중 2행 2열.*100 이하/],
  ['share', (t) => { t.pop(); }, /트램 줄이 없습니다/],
  ['regions', (t) => { t[2][0] = '동구 문화마을'; }, /3행 1열.*같은 지역/],
]));

// ── 택배·우편 ──
const PARCEL = {
  months: [['월', '택배(백만 건)', '우편(백만 건)'], ...range(24, (i) => [month(2027, 1, i), i < 12 ? 10 : i === 16 ? 31 : 20, 5])],
  days: [['연도', '설', '추석'], [2027, '2027-02-07', '2027-09-15'], [2028, '2028-01-27', '2028-10-03']],
};
test('parcel-mail-volume: 다른 두 해', () => {
  const s = show('parcel-mail-volume', PARCEL, { news: ['2027', '2028'], olds: ['2021', '2023', '2024', '2025', '지어냈'] });
  assert.equal(s.text('total'), '2.51');          // 11×20+31 = 251백만 건
  assert.equal(s.text('peak'), '5월 0.31억');
  assert.equal(s.text('yoy'), '▲ 109.2%');        // 251/120
  assert.match(s.text('hw'), /^공휴일 미확인 연도: 2027, 2028년/);
  assert.match(s.text('note'), /2028\.1~12월$/);  // 가상이라는 말을 뺀 자리에 쉼표가 남지 않는다
  assert.match(s.text('hs'), /2027~2028년$/);
});
test('parcel-mail-volume: 틀린 자료', () => blocked('parcel-mail-volume', PARCEL, [
  ['months', (t) => { t.pop(); }, /월별 건수 24행 1열.*마지막 줄은 12월/],
  ['months', (t) => { t.splice(1, 1); }, /2행 1열.*첫 줄은 1월/],
  ['months', (t) => { t[2][1] = 1.5; }, /3행 2열.*정수/],
  ['days', (t) => { t[1][1] = '2027-01-01'; t[1][2] = '2027-08-15'; }, /설과 추석 날짜 2행 3열.*음력 날짜/],
  ['days', (t) => { t[2][1] = '2027-01-27'; }, /3행 2열.*2028년 날짜/],
  ['days', (t) => { t.pop(); }, /2028년 줄이 없습니다/],
]));

// ── 운임지수·물동량 ──
const day = (i) => new Date(Date.UTC(2029, 0, 5) + i * 7 * 864e5).toISOString().slice(0, 10);
const FREIGHT = {
  weeks: [['공표일', '지수'], ...range(60, (i) => [day(i), 1000 + i * 10])],
  months: [['월', '북항', '남항', '신항'], ...range(25, (i) => [month(2028, 2, i), 100 + i, 50, 25.5])],
  conf: [['항목', '값'], ['지수 이름', '근해 운임지수'], ['지수 단위', '포인트']],
};
test('freight-index-port-volume: 항만 셋, 60주, 25개월', () => {
  const s = show('freight-index-port-volume', FREIGHT, { news: ['근해 운임지수', '포인트', '북항', '남항', '신항'], olds: ['가온항', '마루항', '컨테이너 운임지수 추이', 'pt</span>', '2026'] });
  assert.equal(s.text('kcciVal'), '1,590');
  assert.equal(s.text('kcciYoy'), '▲ 48.6%');     // 1590/1070
  assert.match(s.text('kcciAsof'), new RegExp('^' + day(59)));
  assert.match(s.text('volVal'), /^199\.5 천 TEU ▲ 6\.4%/); // 124+50+25.5, 전년 187.5
});
test('freight-index-port-volume: 틀린 자료', () => blocked('freight-index-port-volume', FREIGHT, [
  ['weeks', (t) => { t.splice(10, 1); }, /주간 운임지수 11행 1열.*14일 뒤.*7일 간격/],
  ['weeks', (t) => t.slice(0, 13), /13주 이상.*12주/],
  ['months', (t) => { t[4][0] = t[3][0]; }, /항만별 물동량 5행 1열.*겹치지 않게/],
  ['conf', (t) => { t.pop(); }, /“지수 단위” 줄이 없습니다/],
]));

// ── 운수업 ──
const REVENUE = {
  years: [['업종', '연도', '여객 수입(억원)', '화물 수입(억원)', '여객 수송(만 명)', '화물 물동량(만 톤)'], ...['택시', '퀵서비스 배달업'].flatMap((n, k) => range(4, (i) => [n, 2030 + i, k ? 0 : 100 + i * 10, k ? 50.5 : 0, k ? 0 : 10, k ? 5 : 0]))],
  conf: [['항목', '값'], ['몇 년 전과 비교할지(년)', 3]],
};
test('transport-revenue-by-industry: 업종 둘, 4년, 3년 전 비교', () => {
  const s = show('transport-revenue-by-industry', REVENUE, { news: ['택시', '퀵서비스 배달업', '3년 전 대비', '2033년'], olds: ['도로운송', '항공운송', '2025', '5년 전'] });
  assert.equal(s.text('big'), '130억원');
  assert.match(s.text('diff'), /전년보다 \+10억원 \+8\.3%/);
  s.click('qoq');
  assert.match(s.text('diff'), /3년 전보다 \+30억원 \+30\.0%/);
  assert.match(s.text('board'), /2개 업종 합계180\.5/);
});
test('transport-revenue-by-industry: 틀린 자료', () => blocked('transport-revenue-by-industry', REVENUE, [
  ['years', (t) => { t[1][2] = 100.25; }, /업종별 연간 실적 2행 3열.*소수 첫째 자리/],
  ['years', (t) => { t.splice(6, 1); }, /퀵서비스 배달업의 연도 목록|빠진 해/],
  ['conf', (t) => { t[1][1] = 1; }, /화면 설정 2행 2열.*2 이상/],
]));

// ── 항공 ──
const AIR = {
  years: [['노선', '연도', '여객 상반기(만 명)', '여객 하반기(만 명)', '화물 상반기(만 톤)', '화물 하반기(만 톤)'], ...[['대양주', 30], ['우리나라 안', 100], ['중동', 20]].flatMap(([n, v]) => range(3, (i) => [n, 2031 + i, v + i, v, 1.5, 2]))],
  conf: [['항목', '값'], ['국내선 이름', '우리나라 안'], ['비교 기준 연도', 2031], ['여객 집계 방식', '도착만 센 값'], ['화물 집계 방식', '']],
};
test('air-route-passenger-cargo: 노선 셋, 국내선이 둘째 줄', () => {
  const s = show('air-route-passenger-cargo', AIR, { news: ['대양주', '우리나라 안', '중동', '도착만 센 값', '2031년 동기'], olds: ['동남아', '미주', '유럽', '2019', '2025', '순화물', '출발+도착'] });
  assert.equal(s.text('big'), '306만명');                 // (32+30)+(102+100)+(22+20)
  assert.match(s.text('mix'), /국내 66\.0%, 국제 34\.0%/); // 202/306
  assert.equal(s.text('tag'), '노선 3개 구분');
  s.set('c_0p0', '110');
  assert.equal(s.text('tag'), '직접 입력 1칸 · 노선 3개 구분');
});
test('air-route-passenger-cargo: 틀린 자료', () => blocked('air-route-passenger-cargo', AIR, [
  ['conf', (t) => { t[1][1] = '국내'; }, /화면 설정 2행 2열.*없는 이름/],
  ['conf', (t) => { t[2][1] = 2033; }, /화면 설정 3행 2열.*2031년부터 2032년 사이/],
  ['years', (t) => { t[1][2] = 1.5; }, /노선별 반기 실적 2행 3열.*정수/],
  ['years', (t) => t.slice(0, 4), /노선이 2개 이상/],
]));

// ── 철도 화물 ──
const RAIL = {
  months: [['월', '컨테이너 취급량(TEU)', '컨테이너 열차(회)', '목재', '박스 화물', '곡물'], ...range(16, (i) => [month(2032, 4, i), 9000 + i * 100, 100, 50.1, 100 + i, 30])],
  places: [['구분', '이름', '품목', '마지막 달(천 톤)', '전년 같은 달(천 톤)'], ['거점', '강변역', '박스 화물', 60, 40], ['거점', '강변역', '목재', 25, 25], ['거점', '들녘역', '목재', 25.1, 25.1], ['노선', '강변역에서 들녘역', '곡물', 10, 0]],
  share: [['구분', '이름', '최근 해(%)', '그 전 해(%)'], ['거점', '강변역', 12.5, 10], ['거점', '들녘역', 40, 44], ['노선', '강변역에서 들녘역', 7, 7]],
  conf: [['항목', '값'], ['컨테이너 품목', '박스 화물'], ['분담률 최근 해', 2032], ['분담률 그 전 해', 2031]],
};
test('rail-freight-by-commodity: 품목 셋, 거점 둘, 노선 하나', () => {
  const s = show('rail-freight-by-commodity', RAIL, { news: ['목재', '박스 화물', '곡물', '강변역', '들녘역', '2032년 연간'], olds: ['시멘트', '석탄', '유류', '가온항역', '보람역', '2025', '2023'] });
  assert.equal(s.text('hero'), '19.5만 톤');              // 50.1+115+30 = 195.1천 톤
  assert.match(s.text('basis'), /^2033년 7월 기준, 2032년 7월과 비교$/);
  assert.deepEqual(cells(s.$('rows').children[0]), ['1', '강변역', '8.5', '+30.8%', '12.5% +2.5%p']); // 85/65
  s.document.querySelectorAll('.st')[1].click();          // 목재는 두 거점의 합이 전체와 같다
  assert.equal(s.text('rwarn'), '');
  assert.doesNotMatch(s.text('rows'), /그 밖의/);
});
test('rail-freight-by-commodity: 틀린 자료', () => blocked('rail-freight-by-commodity', RAIL, [
  ['places', (t) => { t[1][3] = 200; }, /거점과 노선별 물량 2행 4열.*더하면 200인데.*값은 115/],
  ['places', (t) => { t[1][2] = '철강'; }, /2행 3열.*없는 품목/],
  ['share', (t) => { t.splice(2, 1); }, /4행 2열.*철도 분담률 표에 이 거점 줄이 없습니다/],
  ['conf', (t) => { t[3][1] = 2032; }, /화면 설정 4행 2열.*앞이어야/],
  ['months', (t) => t.slice(0, 13), /13개월 이상.*12개월/],
]));

// ── 시내버스 ──
const BUS = {
  routes: [['지역', '유형', '왕복 운행 시간(분)', '2031년 첨두', '2031년 비첨두', '2032년 첨두', '2032년 비첨두', '2033년 첨두', '2033년 비첨두'],
    ['산동네', '마을', 60, 6, 3, 6, 3, 4, 2], ['산동네', '심야', 80, 0, 0, 2, 4, 2, 4], ['바닷가 신도시', '심야', 90, 3, 6, 3, 6, 3, 6]],
  conf: [['항목', '값'], ['하루 첨두 시간(시간)', 5], ['하루 비첨두 시간(시간)', 5], ['긴 배차 기준(분)', 25]],
};
test('city-bus-headway: 지역 둘, 유형 둘, 3년, 비첨두가 더 짧은 지역', () => {
  const s = show('city-bus-headway', BUS, { news: ['산동네', '바닷가 신도시', '마을', '심야', '25분 이상'], olds: ['가온시', '아람군', '간선', '급행', '2018', '2025'] });
  s.set('fR', '1');
  assert.equal(s.text('hV'), '22.5분');                  // 90/3=30, 90/6=15, 같은 비중
  assert.match(s.text('pS'), /첨두 30\.0분, 비첨두 15\.0분으로 15\.0분 벌어집니다.*비첨두 간격이 더 짧아/);
  s.set('fR', '0');
  assert.equal(s.text('hV'), '26.3분');                  // 마을 (15+30)/2, 심야 (40+20)/2 → 26.25
});
test('city-bus-headway: 틀린 자료', () => blocked('city-bus-headway', BUS, [
  ['routes', (t) => { t[1][4] = 0; }, /노선별 투입 대수 2행 5열.*한쪽만 0/],
  ['routes', (t) => t.map((r) => r.filter((_, i) => i !== 6)), /2032년 비첨두 열이 없습니다/],
  ['routes', (t) => t.map((r) => r.filter((_, i) => i !== 5 && i !== 6)), /2031년과 2033년 사이에 빠진 해/],
  ['routes', (t) => { t[3][7] = t[3][8] = 0; }, /4행 1열.*2033년에 운행하는 노선이 하나도/],
  ['conf', (t) => { t[3][1] = 12; }, /화면 설정 4행 2열.*중 하나/],
]));

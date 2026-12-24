// "내 자료 넣기": 다른 이름·기간·개수의 표를 붙여넣어 화면을 실제로 열어 보고, 틀린 표가 막히는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, curated } from './dom.mjs';
import { eachState, problems } from './geom.mjs';
import { check, load, read, tables } from '../../../paste/check.mjs';

const plain = (x) => JSON.parse(JSON.stringify(x));
/** y년 m월부터 n개월. 사람이 쓰는 표기 */
const months = (y, m, n) => Array.from({ length: n }, (_, i) => { const t = y * 12 + m - 1 + i; return `${Math.floor(t / 12)}.${t % 12 + 1}`; });
/** 본문 글자. 가상 표시(data-fake)는 부품이 숨기므로 뺀다 */
const shown = (s) => { s.document.querySelectorAll('[data-fake]').forEach((e) => e.remove()); return s.$('app').textContent.replace(/\s+/g, ' '); };

/** 표를 read에 통과시켜 화면을 열고, 폭 세 가지에서 모든 선택지와 버튼을 눌러 본다 */
function put(slug, t) {
  const p = load(curated(slug)), r = read(p, t);
  assert.deepEqual([...r.errs], []);
  const data = plain(r.data), seen = [];
  for (const w of [318, 720, 1100]) {
    const s = open(curated(slug), () => data, w);
    assert.equal(s.$('dataErr').hidden, true, s.text('dataErr'));
    let n = 0;
    eachState(s, (state) => {
      n++;
      assert.doesNotMatch(s.$('app').innerHTML, /NaN|undefined|Infinity|null/, state);
      for (const g of s.document.querySelectorAll('svg')) if (g.querySelector('text')) assert.deepEqual(problems(g), [], `${w}px ${state} ${g.parentNode.id}`);
      seen.push(shown(s));
    });
    assert.ok(n >= 4, '눌러 본 상태 ' + n);
  }
  const s = open(curated(slug), () => data);
  return { s, all: seen.join('\n'), first: shown(open(curated(slug), () => data)), data };
}
function names(all, now, old) {
  for (const x of now) assert.ok(all.includes(x), '새 이름이 없다: ' + x);
  for (const x of old) assert.ok(!all.includes(x), '옛 이름이 남았다: ' + x);
  assert.doesNotMatch(all, /가상|지어낸/);
}
/** 처음 자료의 표를 고쳐 넣으면 re에 맞는 오류로 막히는지 */
function blocked(slug, edit, re) {
  const p = load(curated(slug)), t = tables(p); edit(t);
  const r = read(p, t);
  assert.ok(r.errs.length, '받아들였다: ' + edit); assert.match(r.errs.join('\n'), re); assert.equal(r.data, undefined);
}

const SLUGS = ['machinery-orders-lead-lag', 'textile-apparel-exports', 'cement-output-stock-ratio', 'auto-parts-output-exports', 'ict-exports-by-item', 'refinery-petrochemical-utilization', 'shipbuilding-orders-backlog', 'content-game-exports'];
for (const slug of [...SLUGS, 'home-appliance-shipments']) test(`${slug}: 표 정의가 부품 검사를 통과한다`, () => { assert.ok(check(curated(slug)).cells > 0); });
for (const slug of SLUGS) test(`${slug}: 가상이라는 말은 모두 숨길 수 있고, 설명에 영어 이름이 없다`, () => {
  const s = open(curated(slug));
  assert.ok('data-fake' in s.document.querySelector('.vdata').attrs);
  assert.doesNotMatch(shown(s), /가상|지어낸/);
  for (const t of load(curated(slug)).P.tables) assert.doesNotMatch([t.name, t.help, ...t.head].join(' ').replace(/CGT|OTT/g, ''), /[A-Za-z]{2,}|—/);
});

// ───────── 기계 ─────────
test('machinery: 업종 2개, 2031년 3월부터 20개월', () => {
  const orders = months(2031, 3, 20).map((_, i) => 10 + i); // 마지막 29, 1년 전(8번째) 17
  const { s, all, first } = put('machinery-orders-lead-lag', {
    months: [['월', '기계 수주액(조원)', '생산지수', '평균가동률(%)', '수출 수주 비중(%)'], ...months(2031, 3, 20).map((m, i) => [m, orders[i], 90 + i, 60 + (i % 5), 40.5 + i])],
    kinds: [['업종', '마지막 달 수주액(조원)', '1년 전 같은 달 수주액(조원)'], ['로봇', 20, 10], ['승강기', 9, 7]],
    set: [['항목', '값'], ['생산지수 기준 연도', 2025]],
  });
  assert.equal(s.text('lm'), '2032.10');
  assert.match(s.text('kD'), /17\.0조원 대비 ▲ 70\.6%/); // 12/17 = 70.59%
  assert.match(s.text('rank'), /^1로봇\+100\.0%20\.0조2승강기\+28\.6%9\.0조$/); // 10/10, 2/7
  assert.match(s.text('rkCap'), /2개 업종 중 증가 2개/);
  assert.match(first, /2025=100/);
  names(all, ['로봇', '승강기'], ['금속가공기계', '반도체장비', '펌프', '2026', '2020=100']);
});
test('machinery: 틀린 표를 막는다', () => {
  const m = 'machinery-orders-lead-lag';
  blocked(m, (t) => { t.kinds[1][1] += 1; }, /마지막 달 수주액을 모두 더하면 17조원인데.*16조원/);
  blocked(m, (t) => { t.months.splice(15); }, /14개월뿐입니다/);
  blocked(m, (t) => { t.months[3][4] = 101; }, /월별 수주와 생산 4행 5열.*100 이하/);
  blocked(m, (t) => { t.kinds[2][0] = t.kinds[1][0]; }, /금속가공기계 줄이 두 번/);
  blocked(m, (t) => { t.months[5][1] = 18.55; }, /6행 2열.*소수 첫째 자리/);
  blocked(m, (t) => { t.months.splice(8, 1); }, /빠진 달/);
  blocked(m, (t) => { t.set[1][0] = '기준'; }, /화면 설정 2행 1열/);
});

// ───────── 섬유 ─────────
const TX = (n = 48, regions = ['인도', '터키', '멕시코', '케냐', '페루', '칠레', '이집트', '폴란드', '그 밖의 지역']) => {
  const m = months(2030, 5, n), ex = (k, i) => 90 * (k + 1) + 9 * (i % 12), it = ['양말', '모자', '장갑'];
  return {
    months: [['품목군', '월', '수출액(백만 달러)', '수입액(백만 달러)', '생산지수'], ...it.flatMap((x, k) => m.map((d, i) => [x, d, ex(k, i), 50 + k, 100 + k * 10]))],
    regions: [['품목군', '월', ...regions], ...it.flatMap((x, k) => m.slice(-23).map((d, i) => [x, d, ...regions.map(() => ex(k, n - 23 + i) / regions.length)]))],
    weights: [['품목군', '생산지수 가중치'], ['양말', 1], ['모자', 1], ['장갑', 2]],
    set: [['항목', '값'], ['환율 가정(원/달러)', 1000], ['생산지수 기준 연도', 2025]],
  };
};
test('textile: 품목군 3개, 지역 9곳, 2030년 5월부터 48개월', () => {
  const { s, all } = put('textile-apparel-exports', TX());
  assert.match(s.text('hl'), /2034년 4월/);
  assert.equal(s.text('big'), '837.0'); // (90+99)+(180+99)+(270+99)
  assert.match(s.text('kv'), /생산지수 \(2025=100\)112\.5/); // (100+110+2×120)/4
  assert.match(s.text('kv'), /8,370억 원/); // 837백만 달러 × 1000원
  assert.match(s.text('regs'), /그 밖의 지역93\.011\.1%$/); // 837/9, 늘 맨 아래
  names(all, ['양말', '모자', '장갑', '인도', '폴란드'], ['편직물', '홈텍스타일', '베트남', '인도네시아', '2026', '2020=100']);
});
test('textile: 나머지 열이 가운데 있어도 맨 뒤로 보낸다', () => {
  const t = TX(48, ['기타', '인도', '터키']), r = read(load(curated('textile-apparel-exports')), t);
  assert.deepEqual([...r.errs], []); assert.deepEqual([...r.data.regions], ['인도', '터키', '기타']);
});
test('textile: 틀린 표를 막는다', () => {
  const x = 'textile-apparel-exports';
  blocked(x, (t) => { t.regions[1][2] += 1; }, /지역별 수출액 2행 2열.*편직물의 지역을 모두 더하면 80인데.*79/);
  blocked(x, (t) => { t.regions.splice(5, 1); }, /편직물은\(는\) 2025-01부터 2026-11까지 23개월/);
  blocked(x, (t) => { t.regions[0][8] = '브라질'; }, /“기타” 열이 없습니다/);
  blocked(x, (t) => { t.weights.pop(); }, /홈텍스타일 줄이 없습니다/);
  blocked(x, (t) => { t.weights[1][1] = 0; }, /가중치 2행 2열.*0보다 커야/);
  blocked(x, (t) => { t.set[1][1] = 14; }, /화면 설정 2행 2열.*500 이상/);
  blocked(x, (t) => { t.months.splice(30, 1); }, /빠진 달/);
});

// ───────── 시멘트 ─────────
test('cement: 권역 3곳, 2031년 7월부터 13개월, 만톤으로 적는다', () => {
  const m = months(2031, 7, 13);
  const { s, all, data } = put('cement-output-stock-ratio', {
    months: [['월', '생산(만톤)', '내수 출하(만톤)', '수출(만톤)'], ...m.map((d, i) => [d, i === 12 ? 65.5 : 60, 50, 10])],
    regions: [['월', '북부', '남부', '섬'], ...m.map((d) => [d, 30, 15.5, 4.5])],
    set: [['항목', '값'], ['첫 달 직전 월말 재고(만톤)', 24.5], ['재고율 상한(%)', 45]],
  });
  assert.equal(data.open, 245); assert.equal(data.prod[12], 655);
  assert.equal(s.text('range'), '2031.08~2032.07');
  assert.equal(s.text('ratio'), '50.0'); // 재고 24.5+5.5 = 30, 월평균 출하 60
  assert.match(s.text('verdict'), /상한 45% 초과 ▲ 5\.0%p/);
  assert.match(s.text('rttl'), /^북부 60\.0%, 1위/); // 30/50
  names(all, ['북부', '남부', '섬'], ['수도권', '충청', '강원', '제주', '2026']);
});
test('cement: 틀린 표를 막는다', () => {
  const c = 'cement-output-stock-ratio';
  blocked(c, (t) => { t.regions[1][1] += 1; }, /권역별 내수 출하 2행 1열.*더하면 98만톤인데.*97만톤/);
  blocked(c, (t) => { t.months[1][1] = 10; }, /월별 생산과 출하 2행 2열.*음수/);
  blocked(c, (t) => { t.months[4][1] = 0; }, /5행 2열.*0보다 커야/);
  blocked(c, (t) => { t.regions.pop(); }, /두 표에 같은 달/);
  blocked(c, (t) => { t.set[2][1] = 120; }, /화면 설정 3행 2열.*100 이하/);
  blocked(c, (t) => { t.months[1][1] = 1110.55; }, /2행 2열.*소수 첫째 자리/);
});

// ───────── 자동차 부품 ─────────
test('auto-parts: 품목군 7개, 2030년 9월부터 14개월', () => {
  const m = months(2030, 9, 14), g = ['바퀴', '유리', '시트', '램프', '배선', '필터', '벨트'];
  const { s, all, first } = put('auto-parts-output-exports', {
    index: [['월', '생산지수', '출하지수', '재고지수'], ...m.map((d, i) => [d, 100 + i, 90 + i, 120 - i])],
    exports: [['월', ...g], ...m.map((d) => [d, ...g.map((_, k) => 10 - k)])],
    regions: [['지역', '사업체 수', '종사자(명)'], ['동쪽', 10, 300], ['서쪽', 5, 100]],
    set: [['항목', '값'], ['지수 기준 연도', 2025], ['지역 조사 기준', '2030년 말, 모든 사업체']],
  });
  assert.equal(s.text('lastM'), '2031.10');
  assert.equal(s.text('heroV'), '113.02025=100');
  assert.match(s.text('expCap'), /합계 588\.0억달러/); // (10+9+8+7+6+5+4)×12
  assert.match(s.text('donutL'), /^바퀴20\.4%120\.0억달러 · 7개 품목군 중 1위/); // 120/588
  assert.match(s.text('regB'), /동쪽1030030\.075\.0%/);
  assert.match(first, /2030년 말, 모든 사업체/);
  names(all, [...g, '동쪽', '서쪽'], ['엔진부품', '전장부품', '경기', '울산', '2025년 말', '2026', '2020=100']);
});
test('auto-parts: 틀린 표를 막는다', () => {
  const a = 'auto-parts-output-exports';
  blocked(a, (t) => { t.exports.pop(); }, /두 표에 같은 달/);
  blocked(a, (t) => { t.exports.forEach((r, i) => r.push(i ? 1 : '합계')); }, /품목군별 월 수출액 1행 8열.*합계는 화면이 계산/);
  blocked(a, (t) => { t.regions[1][2] = 10.5; }, /지역별 사업체와 종사자 2행 3열.*정수/);
  blocked(a, (t) => { t.regions[2][0] = t.regions[1][0]; }, /경기 줄이 두 번/);
  blocked(a, (t) => { t.index[2][1] = -1; }, /월별 지수 3행 2열.*0 이상/);
});

// ───────── 정보통신 ─────────
const ICT = (rest) => ({
  months: [['월', '생산지수', '로봇', '센서', '모은 것'], ...months(2032, 2, 15).map((d, i) => [d, 100 + i, 10 + i, 30, 5])],
  set: [['항목', '값'], ['생산지수 기준 연도', 2025], ['나머지를 모은 품목', rest]],
});
test('ict: 품목 3개, 2032년 2월부터 15개월', () => {
  const { s, all, first } = put('ict-exports-by-item', ICT('모은 것'));
  assert.match(s.text('bigL'), /2033-04/);
  assert.equal(s.text('big'), '59.0'); // 24+30+5
  assert.match(s.text('lead'), /47\.0억 달러 대비 ▲ \+25\.5%/); // 12/47
  assert.match(s.$('bars').children.at(-1).textContent, /모은 것/);
  assert.match(first, /2025=100/);
  names(all, ['로봇', '센서'], ['반도체', '휴대폰', '그 밖의 품목', '2026', '2020=100']);
});
test('ict: 나머지 품목이 없어도 된다', () => {
  const { data } = put('ict-exports-by-item', ICT(''));
  assert.ok(data.items.every((q) => !('rest' in q)));
});
test('ict: 틀린 표를 막는다', () => {
  const c = 'ict-exports-by-item';
  blocked(c, (t) => { t.months.splice(13); }, /12개월뿐입니다/);
  blocked(c, (t) => { t.set[2][1] = '기타'; }, /화면 설정 3행 2열.*“기타”.*없는 품목/);
  blocked(c, (t) => { t.months[2][2] = 33000; }, /3행 3열\(반도체\).*9999\.9 이하/);
  blocked(c, (t) => { t.months[0][3] = '총계'; }, /1행 4열.*합계는 화면이 계산/);
});

// ───────── 정유 ─────────
const REF = (list, n = 16) => ({
  months: [['업종', '월', '가동률(%)', '정기보수'], ...list.flatMap((x, k) => months(2030, 10, n).map((d, i) => [x, d, i < n - 3 ? 90 + k / 10 : 90 + k / 10 - 2 * (i - n + 4), k === 0 && (i === 2 || i === 3 || i === n - 1) ? '보수' : '']))],
  sectors: [['업종', '물량 단위', '소수 자릿수', '월 설비능력', '마지막 달 말 재고', '그 전달 말 재고'], ...list.map((x) => [x, '천 톤', 1, 200, 84.5, 80])],
  mix: [['업종', '제품군', '마지막 달 비중(%)', '1년 전 같은 달 비중(%)'], ...list.flatMap((x) => [[x, '큰 제품', 62.5, 60], [x, '작은 제품', 37.5, 40]])],
  set: [['항목', '값'], ['하락 구간으로 볼 낙폭(%p)', 5]],
});
test('refinery: 업종 2개, 2030년 10월부터 16개월', () => {
  const { s, all, data } = put('refinery-petrochemical-utilization', REF(['윤활유', '아스팔트']));
  assert.deepEqual(data.sectors.map((x) => x.maint), [[['2030-12', '2031-01'], ['2032-01', '2032-01']], []]);
  assert.equal(s.text('period'), '2030.10–2032.01');
  assert.equal(s.text('kProd'), '168.0천 톤'); // 200×84%
  assert.match(s.text('finding'), /윤활유 가동률 3개월 연속 하락, 90\.0%에서 84\.0%로 내렸습니다\. 정기보수와 겹친/);
  assert.match(s.text('mixNote'), /^큰 제품 105\.0천 톤.*\+2\.5%p/); // 168×62.5%
  names(all, ['윤활유', '아스팔트', '작은 제품'], ['기초유분', '방향족', '에틸렌', '항공유', '2026']);
});
test('refinery: 값이 위쪽에 몰린 8개 업종과 긴 이름도 끝 값이 그림 안에 있다', () => {
  put('refinery-petrochemical-utilization', REF(['가나다라마바사', '나', '다', '라', '마', '바', '사', '아']));
  const t = REF(['가', '나', '다', '라', '마', '바', '사', '아']); t.months[1][2] = 20; // 첫 달 하나만 낮아 나머지가 위에 몰린다
  put('refinery-petrochemical-utilization', t);
  assert.match(read(load(curated('refinery-petrochemical-utilization')), REF([...'가나다라마바사아자'])).errs.join(), /9개입니다.*8개까지/);
});
test('refinery: 틀린 표를 막는다', () => {
  const r = 'refinery-petrochemical-utilization';
  blocked(r, (t) => { t.mix[1][2] = 20; }, /정유의 마지막 달 비중을 더하면 90%/);
  blocked(r, (t) => { t.months[2][3] = 'O'; }, /업종별 월 가동률 3행 4열.*보수 중 하나/);
  blocked(r, (t) => { t.sectors[1][3] = 0; }, /업종별 설비와 재고 2행 4열.*0보다 커야/);
  blocked(r, (t) => { t.sectors[1][4] = 600.5; }, /2행 5열.*자릿수/);
  blocked(r, (t) => { t.months.pop(); }, /방향족의 월 목록이 정유/);
  blocked(r, (t) => { t.sectors.pop(); }, /방향족 줄이 없습니다/);
  blocked(r, (t) => { t.set[1][1] = 0; }, /화면 설정 2행 2열.*0보다 커야/);
});

// ───────── 조선 ─────────
test('shipbuilding: 선종 2개, 2031~2033년', () => {
  const { s, all } = put('shipbuilding-orders-backlog', {
    years: [['선종', '연도', '수주량(만CGT)', '인도량(만CGT)'], ['여객선', '2031년', 900, 800], ['여객선', '2032년', 1000, 900], ['여객선', '2033년', '1,200', 1000], ['쇄빙선', 2031, 10, 0], ['쇄빙선', 2032, 0, 5], ['쇄빙선', 2033, 34, 5]],
    open: [['선종', '첫해 직전 연말 수주잔고(만CGT)'], ['쇄빙선', 6], ['여객선', 2000]], // 줄 순서가 달라도 이름으로 찾는다
    orgs: [['지표', '기관', '주소'], ['수주잔고', '우리 회사 기획팀', '내선 100'], ['수주량과 인도량', '우리 회사 영업팀', '내선 200']],
  });
  assert.equal(s.text('vBacklog'), '2,440만CGT'); // 2006 + (900+1000+1200+10+0+34) − (800+900+1000+0+5+5)
  assert.equal(s.text('vOrder'), '1,234만CGT');
  assert.match(s.text('dOrder'), /^\+23\.4%/); // 234/1000
  assert.match(s.text('srcRows'), /수주잔고2033년 12월 말만CGT우리 회사 기획팀 내선 100/);
  names(all, ['여객선', '쇄빙선', '영업팀'], ['LNG운반선', '컨테이너선', '벌크선', 'koshipa', '2025', '2017']);
});
test('shipbuilding: 틀린 표를 막는다', () => {
  const b = 'shipbuilding-orders-backlog';
  blocked(b, (t) => { t.years[1][3] = 500; }, /선종별 연간 실적 2행 4열.*LNG운반선의 2017년 말 잔고가 -440만CGT/);
  blocked(b, (t) => { t.open.pop(); }, /기타 줄이 없습니다/);
  blocked(b, (t) => { t.years.pop(); }, /기타의 연도 목록이 LNG운반선/);
  blocked(b, (t) => { t.years[3][1] = 2021; }, /빠진 해/);
  blocked(b, (t) => { t.years.push(['합계', 2025, 1, 1]); }, /합계/);
  blocked(b, (t) => { t.orgs[2][0] = '수주량과 인도량'; }, /수주잔고 줄이 0개/);
});

// ───────── 콘텐츠 ─────────
test('content: 분야 3개, 2028~2031년', () => {
  const y = [2028, 2029, 2030, 2031];
  const { s, all } = put('content-game-exports', {
    exports: [['연도', '공연', '만화책', '애니'], ...y.map((v, i) => [v, 100 + 50 * i, 40, 10 * (4 - i)])],
    use: [['연도', '게임 이용률(%)', 'OTT 이용 시간(분)'], ...y.map((v, i) => [v, 50.5 + i, 60 + 10 * i])],
  });
  assert.equal(s.text('heroVal'), '250');
  assert.equal(s.text('heroYoy'), '▲ 25.0%2030년 200');
  assert.match(s.text('ticker'), /전 분야 합계300▲ 15\.4%/); // 300 대 200+40+20 = 260
  assert.match(s.text('ticker'), /게임 이용률53\.5%\+1\.0%p/);
  assert.deepEqual(s.$('rank').querySelectorAll('.nm').map((e) => e.textContent), ['공연', '만화책', '애니']); // 옛 분야 "게임"은 고정 지표 이름에만 남는다
  names(all, ['공연', '만화책', '애니'], ['음악', '웹툰', '캐릭터', '2025', '2019']);
});
test('content: 틀린 표를 막는다', () => {
  const c = 'content-game-exports';
  blocked(c, (t) => { t.use.pop(); }, /이용 지표: 연도가 분야별 수출액 표\(2019~2025년\)와 다릅니다/);
  blocked(c, (t) => { t.use[1][1] = 140; }, /이용 지표 2행 2열.*100 이하/);
  blocked(c, (t) => { t.exports[2][1] = 480.5; }, /분야별 수출액 3행 2열\(게임\).*정수/);
  blocked(c, (t) => { t.exports.splice(2); t.use.splice(2); }, /2개년 이상/);
  blocked(c, (t) => { t.exports[0][1] = '전체'; }, /1행 2열.*합계는 화면이 계산/);
});

// ───────── 가장 짧고 밋밋한 자료 ─────────
test('기간이 최소이고 값이 모두 같거나 0이어도 8개 화면이 그려진다', () => {
  const m = (n) => months(2040, 12, n), set = (...r) => [['항목', '값'], ...r];
  put('machinery-orders-lead-lag', { months: [['월', '기계 수주액(조원)', '생산지수', '평균가동률(%)', '수출 수주 비중(%)'], ...m(15).map((d) => [d, 5, 100, 70, 0])], kinds: [['업종', '마지막 달 수주액(조원)', '1년 전 같은 달 수주액(조원)'], ['하나', 5, 5]], set: set(['생산지수 기준 연도', 2040]) });
  for (const v of [6, 0]) put('textile-apparel-exports', {
    months: [['품목군', '월', '수출액(백만 달러)', '수입액(백만 달러)', '생산지수'], ...m(47).map((d) => ['하나', d, v, v, 100])],
    regions: [['품목군', '월', '갑', '기타'], ...m(47).slice(-23).map((d) => ['하나', d, v, 0])], weights: [['품목군', '생산지수 가중치'], ['하나', 0.5]], set: set(['환율 가정(원/달러)', 1234.5], ['생산지수 기준 연도', 2040]) });
  put('cement-output-stock-ratio', { months: [['월', '생산(만톤)', '내수 출하(만톤)', '수출(만톤)'], ...m(12).map((d) => [d, 5, 5, 0])], regions: [['월', '하나'], ...m(12).map((d) => [d, 5])], set: set(['첫 달 직전 월말 재고(만톤)', 0], ['재고율 상한(%)', 30]) });
  for (const v of [3, 0]) put('auto-parts-output-exports', { index: [['월', '생산지수', '출하지수', '재고지수'], ...m(2).map((d) => [d, v, v, v])], exports: [['월', '하나'], ...m(2).map((d) => [d, v])], regions: [['지역', '사업체 수', '종사자(명)'], ['갑', v, v]], set: set(['지수 기준 연도', 2040], ['지역 조사 기준', '시험']) });
  for (const v of [3, 0]) put('ict-exports-by-item', { months: [['월', '생산지수', '하나'], ...m(13).map((d) => [d, v, v])], set: set(['생산지수 기준 연도', 2040], ['나머지를 모은 품목', '']) });
  for (const v of [70, 0]) put('refinery-petrochemical-utilization', { months: [['업종', '월', '가동률(%)', '정기보수'], ...m(13).map((d) => ['하나', d, v, ''])], sectors: [['업종', '물량 단위', '소수 자릿수', '월 설비능력', '마지막 달 말 재고', '그 전달 말 재고'], ['하나', '톤', 0, 1, 0, 0]], mix: [['업종', '제품군', '마지막 달 비중(%)', '1년 전 같은 달 비중(%)'], ['하나', '갑', 100, 100]], set: set(['하락 구간으로 볼 낙폭(%p)', 1]) });
  for (const v of [3, 0]) put('shipbuilding-orders-backlog', { years: [['선종', '연도', '수주량(만CGT)', '인도량(만CGT)'], ['하나', 2040, v, v], ['하나', 2041, v, v]], open: [['선종', '첫해 직전 연말 수주잔고(만CGT)'], ['하나', 0]] , orgs: '' });
  for (const v of [3, 0]) put('content-game-exports', { exports: [['연도', '하나'], [2040, v], [2041, v]], use: [['연도', '게임 이용률(%)', 'OTT 이용 시간(분)'], [2040, v, v], [2041, v, v]] });
});

// "내 자료 넣기": 표를 붙여넣은 글자에서 읽은 자료로 화면을 실제로 열어 본다.
// 이름, 기간, 개수, 숫자를 모두 바꾸고, 기대값은 표에서 직접 계산한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { open, curated, svgTexts, hit } from './dom.mjs';
import { check, load, read, tables } from '../../../paste/check.mjs';
import { inject } from '../../../paste/build.mjs';

const copy = (x) => JSON.parse(JSON.stringify(x));
const won = (n) => n.toLocaleString('ko-KR');
const sum = (a) => a.reduce((x, y) => x + y, 0);
const r1 = (x) => Math.round(x * 10) / 10;
const NAMES = ['한들', '두리', '세찬', '네온', '오름', '여울', '이레', '여덟', '아홉', '열매', '큰샘', '윤슬', '너울', '바람', '구름', '안개', '노을', '은결'];

/** 화면의 양식을 고쳐(edit) 읽은 결과 */
const parsed = (slug, edit) => { const s = load(curated(slug)), t = copy(tables(s)); return read(s, edit(t) || t); };
/** 읽은 자료로 화면을 연다. 브라우저에서 "화면에 적용"을 누른 것과 같은 길이다 */
function openMine(slug, data, width) {
  const kept = JSON.stringify({ data, at: '2026-12-24' });
  const p = open(curated(slug), null, width, { location: { pathname: '/' + slug }, sessionStorage: { getItem: () => kept, setItem() {}, removeItem() {} } });
  p.document.dispatch('DOMContentLoaded');
  return p;
}
/** 사람에게 보이는 글자: 숨긴 것, 스크립트, 붙여넣기 칸은 뺀다. 화면 읽기용 이름과 보기 글도 넣는다 */
function seen(p) {
  const out = [p.document.title];
  (function walk(e) {
    if (e.data !== undefined) { out.push(e.data); return; }
    if (/^(SCRIPT|STYLE)$/.test(e.tagName) || e.hidden || e.classList.contains('pst')) return;
    for (const a of ['aria-label', 'placeholder']) if (e.getAttribute(a)) out.push(' ' + e.getAttribute(a) + ' ');
    e.childNodes.forEach(walk);
    if (/^(TD|TH|TEXT|OPTION|DT|DD|LI|DIV|P|BUTTON|SPAN)$/.test(e.tagName) && !e.closest('p')) out.push(' '); // 옆 칸 글자와 붙어 다른 말이 되지 않게
  })(p.document.body);
  return out.join('').replace(/\s+/g, ' ');
}
function clean(p, gone, step) {
  const body = p.document.body.childNodes.filter((n) => !/^(SCRIPT|STYLE)$/.test(n.tagName) && !n.classList?.contains('pst')).map((n) => n.outerHTML ?? n.data).join('');
  assert.doesNotMatch(body, /NaN|undefined|Infinity|null/, step);
  const t = seen(p);
  assert.doesNotMatch(t, /가상|지어낸|그곳 자료가 아|기관 자료가 아|실제와 같더라도/, step);
  for (const n of gone) assert.ok(!t.includes(n), `${step}: 옛 이름 ${n}이 남았다`);
  return t;
}
/** 모든 선택지와 단추를 눌러 본다. 누른 횟수를 돌려준다 */
function play(p, gone) {
  let n = 0;
  for (const s of p.document.querySelectorAll('select')) {
    const all = s.querySelectorAll('option').map((o) => o.value);
    for (const v of new Set([all[0], all[all.length >> 1], all.at(-1)])) { p.set(s.id, v); clean(p, gone, s.id + '=' + v); n++; }
  }
  const list = () => p.document.querySelectorAll('button').filter((b) => !b.closest('.pst'));
  for (let i = 0; i < Math.min(40, list().length); i++) { const b = list()[i]; b.click(); clean(p, gone, '단추 ' + b.textContent); n++; }
  return n;
}
/** 자료를 바꿔 넣고 열어 본 뒤, HTML로 저장한 파일도 열어 본다 */
function mine(slug, edit, gone) {
  const r = parsed(slug, edit);
  assert.deepEqual([...r.errs], []);
  const p = openMine(slug, r.data);
  const first = clean(p, gone, '처음');
  assert.match(p.document.querySelector('p.pst').textContent, /^직접 넣은 자료입니다/);
  p.document.querySelectorAll('.pst button').find((b) => b.textContent === '내 자료 담아 HTML로 저장').onclick();
  const saved = open(p.blobs.at(-1), null, 0, { location: { pathname: '/saved' } });
  saved.document.dispatch('DOMContentLoaded');
  assert.equal(clean(saved, gone, '저장한 파일'), first);
  assert.ok(play(saved, gone) > 0);
  return { p, d: copy(r.data), t: first };
}
/** 고친 표가 이 말로 막히는지 */
function blocked(slug, edit, why) {
  const r = parsed(slug, edit);
  assert.ok(r.errs.some((e) => why.test(e)), `${why} 없음: ${r.errs.join(' / ') || '통과해 버림'}`);
  assert.equal(r.data, undefined);
}
/** 폭 두 가지에서 그래프 글자가 잘리거나 겹치지 않는지 */
function fits(slug, data) {
  let n = 0;
  for (const w of [354, 740]) for (const s of svgTexts(openMine(slug, data, w))) {
    n += s.boxes.length;
    for (const b of s.boxes) assert.ok(b.l >= -1 && b.r <= s.W + 1, `${w} ${s.id} 잘림 ${b.s} ${b.l}~${b.r}`);
    s.boxes.forEach((a, i) => s.boxes.slice(i + 1).forEach((b) => assert.ok(!hit(a, b), `${w} ${s.id} 겹침 ${a.s} / ${b.s}`)));
  }
  assert.ok(n > 0);
}
const rows = (t, f) => [t[0], ...t.slice(1).map(f).filter(Boolean)];
/** 이름을 차례대로 새 이름으로 바꾸는 함수 */
const renamer = (names) => { const m = new Map([...new Set(names)].map((n, i) => [n, NAMES[i]])); return (n) => m.get(n); };
const col0 = (t) => t.slice(1).map((r) => r[0]);
const uniq = (a) => [...new Set(a)];

const slugs = readdirSync(new URL('../curated/', import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
for (const slug of slugs) test(`${slug}: 양식 왕복, 열마다 반영과 오류 안내, 부품이 최신`, () => {
  const h = readFileSync(curated(slug), 'utf8');
  assert.equal(inject(h), h, 'node paste/build.mjs를 다시 돌리세요');
  assert.ok(check(h).cells > 0);
  for (const def of load(h).P.tables) assert.doesNotMatch(def.name + def.help + def.head.join(), /—|[A-Za-z]{3,}/, '쉬운 우리말로 쓴다');
});

// ───────── 건설 수주·미분양 ─────────
{
  const S = 'housing-orders-unsold-trend';
  const edit = (t) => {
    const nm = renamer(col0(t.now));
    t.now = rows(t.now, ([n, m, ...v]) => n !== '자람' && [nm(n), m === '2025-10' ? '2026-03' : '2025-03', ...v.map((x) => x * 2 + 1)]);
    t.yearly = rows(t.yearly, ([n, y, a, b]) => n !== '자람' && y > 2017 && [nm(n), y + 1, a * 3, b * 2]);
  };
  test(`${S}: 바꾼 자료로 화면이 그려진다`, () => {
    let T; const { p, d, t } = mine(S, (x) => { edit(x); T = x; }, ['가온', '나루', '자람', '2017']);
    const now = T.now.slice(1).filter((r) => r[1] === '2026-03'), prev = T.now.slice(1).filter((r) => r[1] === '2025-03');
    assert.equal(p.text('hV'), won(sum(now.map((r) => r[2]))));
    assert.equal(p.text('sO'), won(sum(now.map((r) => r[4]))));
    const c = (sum(now.map((r) => r[2])) / sum(prev.map((r) => r[2])) - 1) * 100;
    assert.equal(p.text('hD'), `${c > 0 ? '▲' : '▼'} ${Math.abs(c).toFixed(1)}%`);
    assert.match(t, /2026년 3월 말/); assert.equal(p.text('range'), '2019~2025년'); assert.equal(d.regions.length, 9);
    assert.match(p.text('gap'), /2026년은 한 해가 다 차지 않아/);
  });
  test(`${S}: 12월 자료면 "한 해가 다 차지 않아"를 적지 않고 그 해도 그릴 수 있다`, () => {
    const r = parsed(S, (t) => { t.now = rows(t.now, ([n, m, ...v]) => [n, m.replace('-10', '-12'), ...v]); t.yearly = rows(t.yearly, ([n, y, ...v]) => [n, y + 1, ...v]); });
    assert.deepEqual([...r.errs], []);
    const p = openMine(S, r.data); assert.doesNotMatch(p.text('gap'), /다 차지 않아/); assert.equal(p.text('range'), '2016~2025년');
  });
  test(`${S}: 틀린 자료를 막는다`, () => {
    blocked(S, (t) => { t.now[2][3] = t.now[2][2] + 1; }, /지역별 현황 3행 4열.*많을 수 없습니다/);
    blocked(S, (t) => { t.now.splice(1, 1); }, /지역별 현황 2행 2열.*두 줄/);
    blocked(S, (t) => { t.yearly.splice(3, 1); }, /연간 착공·준공 4행 2열.*빠진/);
    blocked(S, (t) => { t.yearly = rows(t.yearly, ([n, y, ...v]) => [n, y + 1, ...v]); }, /11행 2열.*다 차지 않았/);
    blocked(S, (t) => { t.now.forEach((r) => { if (r[0] === '가온') r[0] = '전체'; }); }, /전체는 화면이 더해서/);
  });
  test(`${S}: 긴 이름과 큰 수도 그래프 안에 들어간다`, () => {
    const long = (n) => n + '특별자치도광역';
    const r = parsed(S, (t) => { t.now = rows(t.now, ([n, m, ...v]) => [long(n), m, ...v.map((x) => x * 40)]); t.yearly = rows(t.yearly, ([n, y, a, b]) => [long(n), y, a * 130, b * 60]); });
    assert.deepEqual([...r.errs], []); fits(S, r.data);
  });
}

// ───────── 건설 기성액·취업자 ─────────
{
  const S = 'construction-progress-employment';
  const next = (m) => { const [y, k] = m.split('-').map(Number), t = y * 12 + k - 1 + 5; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
  const edit = (t) => {
    const nm = renamer(col0(t.amount));
    t.amount = [['공종', '분야', '월', '중앙부처(억원)', '지방정부(억원)', '공기업(억원)', '민영(억원)'], ...t.amount.slice(1).filter((r) => r[0] !== '조경').map(([n, g, m, a, b, c]) => [nm(n), g === '건축' ? '지상' : '지하', next(m), a * 2, b + 7, c, 5])];
    t.employed = rows(t.employed, ([m, v]) => [next(m), v + 1234]);
  };
  test(`${S}: 바꾼 자료로 화면이 그려진다`, () => {
    let T; const { p, t } = mine(S, (x) => { edit(x); T = x; }, ['주거용', '플랜트', '조경', '공공', '민자', '토목', '2025년 1월']);
    const last = T.amount.at(-1)[2], tot = sum(T.amount.slice(1).filter((r) => r[2] === last).flatMap((r) => r.slice(3)));
    assert.equal(last, '2027-03'); assert.equal(p.text('basis'), '2027년 3월');
    assert.equal(p.text('kVal'), won(tot) + '억원'); assert.equal(p.text('eVal'), won(T.employed.at(-1)[1]) + '명');
    assert.equal(p.$('tbody').querySelectorAll('tr').length, 4); assert.match(t, /중앙부처.*공기업/);
  });
  test(`${S}: 틀린 자료를 막는다`, () => {
    blocked(S, (t) => { t.employed.pop(); }, /월별 취업자: 월별 기성액과 같은 달/);
    blocked(S, (t) => { t.amount.splice(5, 1); }, /월별 기성액 6행 3열.*빠진 달/);
    blocked(S, (t) => { t.amount[3][1] = '토목'; }, /4행 2열.*분야가 하나/);
    blocked(S, (t) => { t.amount[0][3] = '합계'; }, /1행 4열.*합계는 화면이 계산/);
    blocked(S, (t) => { t.amount = rows(t.amount, (r) => r[2] < '2026-01' && r); t.employed = rows(t.employed, (r) => r[0] < '2026-01' && r); }, /13개월 이상.*12개월/);
  });
  test(`${S}: 200만 명 규모의 취업자도 그래프 안에 들어간다`, () => {
    const r = parsed(S, (t) => { t.employed = rows(t.employed, ([m, v]) => [m, v * 67]); }); assert.deepEqual([...r.errs], []); fits(S, r.data);
  });
}

// ───────── 다문화 출생·혼인 ─────────
{
  const S = 'multicultural-birth-marriage';
  const edit = (t) => {
    const nm = renamer(col0(t.yearly));
    t.yearly = rows(t.yearly, ([n, y, a, b, c, d]) => n !== '해솔' && y < 2024 && [nm(n), y + 3, a * 2, b + 3, c * 2, d + 5]);
    t.ages = [t.ages[0], ['출생', '29세 이하', 30, 20, 0], ['출생', '30세 이상', 70, 80, 1], ['혼인', '20대', 25, 30, -2], ['혼인', '30대', 45, 50, 0], ['혼인', '40대 이상', 30, 20, 3]];
    t.settings = rows(t.settings, ([k, v]) => [k, v / 2 + 0.5]);
  };
  test(`${S}: 바꾼 자료로 화면이 그려진다`, () => {
    let T; const { p, t } = mine(S, (x) => { edit(x); T = x; }, ['가온', '카람', '해솔', '24세 이하', '35~39세', '2016', '2018']);
    const last = T.yearly.slice(1).filter((r) => r[1] === 2026), a = sum(last.map((r) => r[2])), b = sum(last.map((r) => r[3]));
    assert.equal(p.text('big'), (b / a * 100).toFixed(1) + '%'); assert.ok(t.includes(won(a) + '명')); assert.ok(t.includes(won(b) + '명'));
    assert.match(p.text('agN'), /^29세 이하와 30세 이상을 더하면 다문화 100\.0%/); assert.match(p.text('agN'), /같은 비율로 나눈 추정/);
    assert.equal(p.$('map').querySelectorAll('button').length, 16);
    p.click('mM'); assert.equal(p.text('big'), (sum(last.map((r) => r[5])) / sum(last.map((r) => r[4])) * 100).toFixed(1) + '%');
    // 한 지역의 숫자를 화면에서 고친 뒤에도 가상이라는 말이 되살아나지 않는다
    p.set('region', '한들'); p.set('iX', '0'); assert.equal(p.text('big'), '0.0%'); clean(p, ['가온'], '고친 뒤');
  });
  test(`${S}: 틀린 자료를 막는다`, () => {
    blocked(S, (t) => { t.yearly[1][3] = t.yearly[1][2] + 1; }, /지역별 출생·혼인 2행 4열.*출생 전체 1592보다 클 수 없습니다/);
    blocked(S, (t) => { t.yearly[4][4] = 0; }, /5행 5열.*1 이상/);
    blocked(S, (t) => { t.settings[3][1] = 11; }, /화면 설정 4행 2열.*앞 경계 12보다/);
    blocked(S, (t) => { t.settings.pop(); }, /혼인 색 경계 4.*줄이 없습니다/);
    blocked(S, (t) => { t.ages.forEach((r) => { if (r[0] === '출생') r[2] = 0; }); }, /나이별 비율 2행 3열.*모두 0/);
    blocked(S, (t) => { t.yearly = rows(t.yearly, (r) => r[1] > 2023 && r); }, /3년 이상/);
  });
  test(`${S}: 긴 이름과 지역 25개도 그래프 안에 들어간다`, () => {
    const r = parsed(S, (t) => { t.yearly = [t.yearly[0], ...Array.from({ length: 25 }, (_, i) => t.yearly.slice(1, 11).map((v) => [`강원특별자치도${i}`, v[1], v[2] * 90 + i, ...v.slice(3)])).flat()]; });
    assert.deepEqual([...r.errs], []); fits(S, r.data);
  });
}

// ───────── 소형주택 임대료 ─────────
{
  const S = 'small-home-rent-burden';
  const B = ['원룸', '투룸', '소형', '중형', '준중형'], H = ['1인 가구', '2인 가구', '3인 가구', '4인 가구'];
  const edit = (t) => {
    const nm = renamer(col0(t.rent)), ok = (n) => n !== '한빛구';
    t.rent = [['지역', '연도', ...B], ...rows(t.rent, ([n, y, ...v]) => ok(n) && y > 2014 && [nm(n), y + 1, ...v.map((x) => r1(x + 3)), 120]).slice(1)];
    t.income = [['지역', '연도', ...H], ...rows(t.income, ([n, y, ...v]) => ok(n) && y > 2014 && [nm(n), y + 1, ...v.slice(0, 4).map((x) => r1(x * 1.5))]).slice(1)];
    t.fee = [['연도', ...H], ...rows(t.fee, ([y, ...v]) => y > 2014 && [y + 1, ...v.slice(0, 4)]).slice(1)];
    t.house = [['지역', ...H], ...rows(t.house, ([n, ...v]) => ok(n) && [nm(n), ...v.slice(0, 4)]).slice(1)];
    t.mix = [['가구 유형', ...B], ...H.map((h, i) => [h, 40 - i * 10, 30, 20, 10, i * 10])];
  };
  test(`${S}: 바꾼 자료로 화면이 그려진다`, () => {
    let T; const { p } = mine(S, (x) => { edit(x); T = x; }, ['가온구', '한빛구', '청년 1인', '한부모', '20~30㎡', '2011', '2015']);
    // 전체 지역, 전체 가구의 마지막 해를 표에서 직접 가중평균한다
    let w = 0, rent = 0, fee = 0, inc = 0; const y = 2026;
    for (const h of T.house.slice(1)) H.forEach((name, i) => B.forEach((_, b) => {
      const k = h[1 + i] * T.mix[1 + i][1 + b]; w += k;
      rent += k * T.rent.find((r) => r[0] === h[0] && r[1] === y)[2 + b]; fee += k * T.fee.find((r) => r[0] === y)[1 + i]; inc += k * T.income.find((r) => r[0] === h[0] && r[1] === y)[2 + i];
    }));
    const cost = r1(r1(rent / w) + r1(fee / w));
    assert.equal(p.text('big'), (cost / r1(inc / w) * 100).toFixed(1)); assert.match(p.text('scope'), /^2026년/);
    p.set('fr', '0'); p.set('fh', '3'); assert.match(p.text('scope'), /한들, 4인 가구/);
    p.set('ft', '15'); clean(p, ['가온구'], '부담 기준'); assert.match(p.text('facts'), /15%/);
  });
  test(`${S}: 틀린 자료를 막는다`, () => {
    blocked(S, (t) => { t.mix[1][1] = 40; }, /사는 집의 면적 2행 2열.*100이어야 하는데 95/);
    blocked(S, (t) => { t.income[0][2] = '학생'; }, /열이 없습니다|표에 없는 이름/);
    blocked(S, (t) => { t.house[1][1] = 0; }, /가구 수 2행 2열.*이상/);
    blocked(S, (t) => { t.fee.pop(); }, /관리비: 연도가 월세 표\(2011~2025년\)와 같아야/);
    blocked(S, (t) => { t.income.splice(1, 15); }, /가구 소득: 가온구 줄이 없습니다/);
    blocked(S, (t) => { t.rent.splice(3, 1); }, /월세 4행 2열.*빠진/);
  });
  test(`${S}: 면적 구간 8개와 긴 이름도 그래프 안에 들어간다`, () => {
    const r = parsed(S, (t) => {
      const add = [5, 6, 7, 8];
      t.rent[0].push(...add.map((i) => `전용 ${i}0㎡ 이상`)); t.rent.slice(1).forEach((v) => v.push(...add.map((i) => i * 25))); t.mix[0].push(...add.map((i) => `전용 ${i}0㎡ 이상`)); t.mix.slice(1).forEach((v) => { v.splice(1, 4, 20, 20, 20, 20); v.push(5, 5, 5, 5); });
    });
    assert.deepEqual([...r.errs], []); fits(S, r.data);
  });
}

// ───────── 신혼부부·청년 주거지원 ─────────
{
  const S = 'newlywed-youth-housing-support';
  const age = { '19~24세': '20~24세', '25~29세': '25~32세', '30~34세': '33~39세' };
  const edit = (t) => {
    const nm = renamer(col0(t.yearly));
    t.yearly = rows(t.yearly, ([n, y, a, ...v]) => n !== '해솔' && age[a] && y < 2024 && [nm(n), y + 4, age[a], v[0] * 2, v[1] + 9, v[2], v[3] + 1]);
  };
  test(`${S}: 바꾼 자료로 화면이 그려진다`, () => {
    let T; const { p, d } = mine(S, (x) => { edit(x); T = x; }, ['가온', '해솔', '19~24세', '35~39세', '2018년', '2021']);
    const last = T.yearly.slice(1).filter((r) => r[1] === 2027), hh = sum(last.map((r) => r[3] + r[4])), use = sum(last.map((r) => r[5] + r[6]));
    assert.equal(p.text('kHh'), won(hh) + '가구'); assert.equal(p.text('rate'), (Math.round(use / hh * 1000) / 10).toFixed(1) + '%');
    assert.equal(p.text('ageSpan'), '20~39세');
    const cells = p.$('map').querySelectorAll('button').map((b) => b.getAttribute('style'));
    assert.equal(cells.length, 17); assert.equal(new Set(cells).size, 17); assert.equal(d.regions.length, 16);
    p.$('ages').querySelector('[data-age="3"]').click();
    const three = last.filter((r) => r[2] === '33~39세'); assert.equal(p.text('kUse'), won(sum(three.map((r) => r[5] + r[6]))) + '건');
  });
  test(`${S}: 지역이 1개, 5개, 25개여도 격자 자리가 겹치지 않는다`, () => {
    for (const n of [1, 5, 25]) {
      const r = parsed(S, (t) => { t.yearly = [t.yearly[0], ...Array.from({ length: n }, (_, i) => t.yearly.slice(1, 33).map((v) => ['고을' + i, ...v.slice(1)])).flat()]; });
      assert.deepEqual([...r.errs], []);
      const p = openMine(S, r.data), cells = p.$('map').querySelectorAll('button').map((b) => b.getAttribute('style'));
      assert.equal(new Set(cells).size, n + 1); clean(p, ['가온'], n + '곳');
    }
  });
  test(`${S}: 틀린 자료를 막는다`, () => {
    blocked(S, (t) => { t.yearly[1][5] = t.yearly[1][3] + 1; }, /지역별 가구와 이용 2행 6열.*청년 가구 4678보다/);
    blocked(S, (t) => { t.yearly.splice(6, 1); }, /빠진 줄|목록이 가온/);
    blocked(S, (t) => { t.yearly = rows(t.yearly, (r) => r[1] !== 2020 && r); }, /10행 2열.*빠짐없이/);
    blocked(S, (t) => { t.yearly.forEach((r) => { if (r[2] === '35~39세') r[2] = '기타'; }); }, /5행 3열.*숫자로 적어/);
  });
  test(`${S}: 긴 이름도 그래프 안에 들어간다`, () => {
    const r = parsed(S, (t) => { t.yearly = rows(t.yearly, ([n, ...v]) => [n + '특별자치도', ...v]); }); assert.deepEqual([...r.errs], []);
    fits(S, r.data); const p = openMine(S, r.data, 354); p.set('from', '2020'); clean(p, [], '긴 이름');
  });
}

// ───────── 읍면동 소멸위험지수 ─────────
{
  const S = 'local-extinction-risk-index';
  const edit = (t) => {
    const nm = renamer(col0(t.towns)), towns = uniq(t.towns.slice(1).map((r) => r[1])), town = new Map(towns.map((n, i) => [n, `제${i + 1}마을`]));
    t.towns = rows(t.towns, ([s, n, y, a, w, e]) => s !== '해솔' && y > 2019 && [nm(s), town.get(n), y + 1, a + 10, w + 3, e + 5]);
    t.stages = [t.stages[0], ['심각', 0, '예'], ['경계', 0.3, '예'], ['관심', 0.7, '예'], ['안정', 1.2, '아니요']];
    t.settings = [t.settings[0], ['기준 설명', '우리 군이 정한 4단계'], ['기준 확인 메모', '2026년 군 의회 자료에서 확인']];
  };
  test(`${S}: 바꾼 자료로 화면이 그려진다`, () => {
    let T; const { p, d, t } = mine(S, (x) => { edit(x); T = x; }, ['가온', '해솔', '솔내', '달터동', '고위험', '위험진입', '구 5단계', '2016', '2020년']);
    const last = T.towns.slice(1).filter((r) => r[2] === 2026), bad = last.filter((r) => r[4] / r[5] < 1.2).length;
    assert.equal(p.text('share'), (Math.round(bad / last.length * 1000) / 10).toFixed(1)); assert.match(p.text('sub'), new RegExp(`${last.length}곳 가운데 ${bad}곳`));
    assert.equal(p.text('basis'), '우리 군이 정한 4단계'); assert.equal(d.riskStages, 3); assert.equal(p.$('q').getAttribute('placeholder'), '예: 제1마을');
    assert.match(p.text('rule'), /^지수 1\.2 미만인 심각·경계·관심/); assert.ok(t.includes('2021~2026년'));
    p.set('q', '제2마을'); assert.match(p.text('count'), /1곳$/); p.click('reset'); clean(p, ['가온'], '되돌린 뒤');
  });
  test(`${S}: 다른 시도의 같은 읍면동 이름은 따로 센다`, () => {
    const r = parsed(S, (t) => { t.towns = rows(t.towns, ([s, n, ...v]) => ['달터동', '온터동'].includes(n) && [s, '중앙동', ...v]); }); assert.deepEqual([...r.errs], []);
    assert.equal(r.data.towns.length, 2); assert.equal(openMine(S, r.data).$('list').querySelectorAll('tbody tr').length, 2);
  });
  test(`${S}: 틀린 자료를 막는다`, () => {
    blocked(S, (t) => { t.towns[1][5] = 0; }, /읍면동별 인구 2행 6열.*1 이상/);
    blocked(S, (t) => { t.towns[2][3] = 100; }, /3행 4열.*6276|3행 4열.*적습니다/);
    blocked(S, (t) => { t.towns.splice(4, 1); }, /5행 3열.*빠진/);
    blocked(S, (t) => { t.stages[3][1] = 0.1; }, /단계 구분 4행 2열.*앞 단계 0\.2보다/);
    blocked(S, (t) => { t.stages[1][2] = '아니요'; }, /단계 구분 2행 3열.*예여야/);
    blocked(S, (t) => { t.towns[1][1] = '가|나'; }, /2행 2열.*쓸 수 없습니다/);
  });
}

// ───────── 장래인구추계 ─────────
{
  const S = 'population-projection-dependency';
  const put = (t, k, v) => { t.settings.find((r) => r[0].startsWith(k))[1] = v; };
  const edit = (t) => {
    t.base = [t.base[0], ...t.base.slice(1).map((r, i) => [r[0], 100 + i * 10, 50, r[3], r[4], r[5]])];
    t.base[18] = ['85~89세', 60, 50, 60, '아니요', '아니요']; t.base.push(['90세 이상', 20, 50, '', '아니요', '아니요']);
    t.scenarios = [t.scenarios[0], ['비관', 0.8, -2], ['기준', 1.1, 0], ['낙관', 1.4, 4], ['정책 성공', 1.7, 6]];
    put(t, '기준연도', 2030); put(t, '마지막 추계 연도', 2060); put(t, '처음 보여', '기준');
  };
  test(`${S}: 바꾼 자료로 화면이 그려진다`, () => {
    let T; const { p, d } = mine(S, (x) => { edit(x); T = x; }, ['저위', '중위', '고위', '2025', '2070', '85+']);
    const v = T.base.slice(1).map((r) => r[1]), young = sum(v.slice(0, 3)), work = sum(v.slice(3, 13)), old = sum(v.slice(13));
    p.set('year', '2030'); assert.equal(p.text('hBig'), ((young + old) / work * 100).toFixed(1) + '%'); assert.equal(p.text('kPop'), won(r1(sum(v) / 10)) + '.0만명');
    assert.equal(p.text('hScen'), '기준'); assert.equal(d.periods, 6); assert.equal(d.ages.length, 19); assert.match(p.text('pyr'), /90\+/);
    p.set('year', '2060'); assert.match(p.text('gap'), /^2060년 정책 성공에서 비관을 뺀/); clean(p, ['중위'], '2060');
  });
  test(`${S}: 순유출은 되고, 인구가 0 아래로 내려가는 가정과 틀린 줄은 막는다`, () => {
    blocked(S, (t) => { t.scenarios[1][2] = -60; }, /시나리오 2행 3열.*0보다 작아집니다/);
    blocked(S, (t) => { t.base.splice(4, 1); }, /나이별 인구 5행 1열.*15~19세이\(가\) 올 자리/);
    blocked(S, (t) => { put(t, '마지막 추계 연도', 2068); }, /화면 설정 3행 2열.*5년씩/);
    blocked(S, (t) => { put(t, '처음 보여', '없는 것'); }, /시나리오 표에 없는/);
    blocked(S, (t) => { t.scenarios.reverse(); t.scenarios.unshift(t.scenarios.pop()); }, /시나리오 3행 2열.*낮은 시나리오부터/);
    blocked(S, (t) => { t.base[18][3] = 50; }, /19행 4열.*비워/);
  });
  test(`${S}: 긴 시나리오 이름과 전국 규모 인구도 그래프 안에 들어간다`, () => {
    const r = parsed(S, (t) => { t.base = rows(t.base, ([a, b, ...v]) => [a, b * 13, ...v]); t.scenarios = [t.scenarios[0], ['출산율 낮은 쪽', 1.2, 3], ['출산율 중간 쪽', 1.5, 5], ['출산율 높은 쪽', 1.8, 7]]; put(t, '처음 보여', '출산율 중간 쪽'); });
    assert.deepEqual([...r.errs], []); fits(S, r.data);
  });
}

// ───────── 주택가격·전세가율 ─────────
{
  const S = 'home-price-jeonse-ratio';
  const area = { 도심권: '강북', 외곽권: '강남' };
  const next = (m) => { const [y, k] = m.split('-').map(Number); return `${y - 1}-${String(k).padStart(2, '0')}`; };
  const edit = (t) => {
    const nm = renamer(col0(t.regions)), ok = (n) => !['해솔', '햇살'].includes(n);
    t.monthly = rows(t.monthly, ([n, m, a, b, c]) => ok(n) && m < '2026-09' && [nm(n), next(m), a, b * 2 + 1, c - 5]);
    t.regions = rows(t.regions, ([n, g, w]) => ok(n) && [nm(n), n === '가온' ? '강동' : area[g], w + 1]);
    t.settings = [t.settings[0], ['지수 기준월', '2024-06'], ['전세가율 주의 기준(%)', 70]];
  };
  test(`${S}: 바꾼 자료로 화면이 그려진다`, () => {
    let T; const { p, d, t } = mine(S, (x) => { edit(x); T = x; }, ['가온', '해솔', '햇살', '도심권', '외곽권', '80%', '2026.']);
    const last = T.monthly.slice(1).filter((r) => r[1] === '2025-08'), w = T.regions.slice(1).map((r) => r[2]);
    assert.equal(p.text('k-nat'), (Math.round(sum(last.map((r, i) => r[2] * w[i])) / sum(w) * 100) / 100).toFixed(2));
    assert.equal(p.text('k-txn'), won(last[0][3]) + '건'); assert.equal(p.text('k-jr'), r1(sum(last.map((r) => r[4])) / last.length).toFixed(1) + '%');
    assert.equal(d.start, '2023.12'); assert.match(t, /2024\.06=100/); assert.match(p.text('insight'), /강동.*강남/);
  });
  test(`${S}: 지역이 10곳 이하면 상위·하위 5곳이라고 적지 않고, 48개월도 날짜가 겹치지 않는다`, () => {
    const r = parsed(S, (t) => {
      const some = new Set(['가온', '나루', '다솔']), ym = (i) => `${2022 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;
      t.regions = rows(t.regions, (v) => some.has(v[0]) && v); t.monthly = [t.monthly[0], ...[...some].flatMap((n) => Array.from({ length: 48 }, (_, i) => [n, ym(i), 100 + (i === 41 ? 0 : i / 10), 500 + i, 60]))];
    });
    assert.deepEqual([...r.errs], []); const p = openMine(S, r.data); assert.equal(p.text('jr-title'), '지역별 전세가율 순위'); fits(S, r.data);
  });
  test(`${S}: 틀린 자료를 막는다`, () => {
    blocked(S, (t) => { t.monthly[7][2] = 101; }, /지역별 월간 지표 8행 3열.*100이어야/);
    blocked(S, (t) => { t.regions.splice(2, 1); }, /지역 설정: 나루 줄이 없습니다/);
    blocked(S, (t) => { t.regions[1][2] = 0; }, /지역 설정 2행 3열.*이상/);
    blocked(S, (t) => { t.monthly.splice(30, 1); }, /31행 2열.*빠진 달/);
    blocked(S, (t) => { t.regions[1][1] = '전체'; }, /2행 2열.*권역 이름으로 쓸 수 없습니다/);
  });
  test(`${S}: 긴 지역 이름도 그래프 안에 들어간다`, () => {
    const long = (n) => n + '특별자치도'; const r = parsed(S, (t) => { t.monthly = rows(t.monthly, ([n, m, a, b, c]) => [long(n), m, a, b * 90, c]); t.regions = rows(t.regions, ([n, ...v]) => [long(n), ...v]); });
    assert.deepEqual([...r.errs], []); fits(S, r.data);
  });
}

// ───────── 학령인구 피라미드 ─────────
{
  const S = 'school-age-population-pyramid';
  const edit = (t) => {
    const nm = renamer(col0(t.yearly));
    t.people = [...rows(t.people, ([n, a, m, f]) => n !== '마루' && [nm(n), a, m + 11, f * 2]), ...t.people.slice(1, 18).map(([, a, m, f]) => ['새로운 곳', a, m, f])];
    t.yearly = [...rows(t.yearly, ([n, y, b, s]) => n !== '마루' && y > 2017 && [nm(n), y + 2, b + 100, s * 2]), ...Array.from({ length: 8 }, (_, i) => ['새로운 곳', 2020 + i, 1000 + i, 30000 + i])];
  };
  test(`${S}: 바꾼 자료로 화면이 그려진다`, () => {
    let T; const { p, d } = mine(S, (x) => { edit(x); T = x; }, ['가온', '마루', '2015', '2019']);
    const at = (i) => sum(T.people.slice(1).filter((_, k) => k % 17 === i).map((r) => r[2] + r[3]));
    assert.equal(p.text('kSchoolAge'), won(Math.round(at(1) * 4 / 5 + at(2) + at(3) * 3 / 5)) + '명');
    assert.equal(p.text('kBirth'), won(sum(T.yearly.slice(1).filter((r) => r[1] === 2027).map((r) => r[2]))) + '명');
    assert.equal(p.text('stuSub'), '2020~2027년, 단위 명. 세로축은 0에서 시작하지 않는다.'); assert.equal(d.regions.length, 5);
  });
  test(`${S}: 세로축이 0에서 시작하면 그렇게 적는다`, () => {
    const r = parsed(S, (t) => { t.yearly = rows(t.yearly, ([n, y, b, s]) => [n, y, b, y === 2015 ? 0 : s]); }); assert.match(openMine(S, r.data).text('stuSub'), /0에서 시작한다\.$/);
  });
  test(`${S}: 틀린 자료를 막는다`, () => {
    blocked(S, (t) => { t.people.splice(3, 1); }, /나이별 인구 4행 2열.*10~14세가 올 자리/);
    blocked(S, (t) => { t.people = rows(t.people, (r) => r[1] !== '80세 이상' && r); }, /17줄이어야 합니다. 지금은 16줄/);
    blocked(S, (t) => { t.yearly.splice(1, 11); }, /출생아와 학생 수: 가온 줄이 없습니다/);
    blocked(S, (t) => { t.yearly[1][1] = 2016; }, /겹치지 않게/);
  });
  test(`${S}: 전국 규모 학생 수도 그래프 안에 들어간다`, () => {
    const r = parsed(S, (t) => { t.yearly = rows(t.yearly, ([n, y, b, s]) => [n, y, b * 20, s * 20]); t.people = rows(t.people, ([n, a, m, f]) => [n, a, m * 15, f * 15]); }); assert.deepEqual([...r.errs], []); fits(S, r.data);
  });
}

// ───────── 출생·혼인·가구 ─────────
{
  const S = 'birth-marriage-household-trend';
  const edit = (t) => {
    const keep = (r) => r.filter((_, i) => i !== 3), nm = renamer(t.regions[0].slice(1));
    t.yearly = rows(t.yearly, ([y, b, f, m]) => y > 2012 && [y + 1, b * 3, r1(f + 0.2), m + 50]);
    t.regions = [keep(t.regions[0].map((n, i) => (i ? nm(n) : n))), ...t.regions.slice(1).filter((r) => r[0] > 2012).map((r) => keep(r.map((v, i) => (i ? r1(v / 2) : v + 1))))];
    t.census = [['조사연도', '혼자 사는 집', '둘이 사는 집', '셋 이상'], [2015, 100, 300, 600], [2017, 200, 300, 500], [2022, 450, 250, 300]];
  };
  test(`${S}: 바꾼 자료로 화면이 그려진다`, () => {
    let T; const { p, t } = mine(S, (x) => { edit(x); T = x; }, ['가온', '해솔', '1인 가구', '한부모', '2010', '2025년 조사', '5년 주기']);
    assert.equal(p.text('k-birth'), won(T.yearly.at(-1)[1]) + '명'); assert.equal(p.text('k-tfr'), T.yearly.at(-1)[2].toFixed(2) + '명');
    assert.equal(p.text('k-one'), '45.0%'); assert.match(p.text('k-one-d'), /2017년 조사 대비 ▲ 25\.0%p/);
    assert.match(p.text('hh-sub'), /^2022년 조사 · 총 1,000가구 · 혼자 사는 집 비중이 45\.0%/); assert.match(t, /가구 유형은 조사 값입니다/);
    assert.equal(p.$('regions').children.length, 16); assert.equal(p.text('range'), '2014~2026');
  });
  test(`${S}: 해마다 하는 조사면 1년 주기라고 적는다`, () => {
    const r = parsed(S, (t) => { t.census = [t.census[0], ...[2022, 2023, 2024].map((y) => [y, 1, 2, 3, 4, 5, 6])]; }); assert.match(openMine(S, r.data).text('hh-sub'), /^2024년 조사\(1년 주기\) · 총 21가구/);
  });
  test(`${S}: 틀린 자료를 막는다`, () => {
    blocked(S, (t) => { t.regions.pop(); }, /지역별 합계출산율: 연도가.*2010~2025년, 이 표는 2010~2024년/);
    blocked(S, (t) => { t.census[4][0] = 2030; }, /가구 유형별 가구 수 5행 1열.*늦어/);
    blocked(S, (t) => { t.census[1] = [2010, 0, 0, 0, 0, 0, 0]; }, /2행 2열.*모두 0/);
    blocked(S, (t) => { t.regions[0][1] = '전국'; }, /1행 2열.*빼 주세요/);
    blocked(S, (t) => { t.yearly.splice(4, 1); }, /5행 1열.*빠진 해/);
  });
  test(`${S}: 전국 규모 숫자도 그래프 안에 들어간다`, () => {
    const r = parsed(S, (t) => { t.yearly = rows(t.yearly, ([y, b, f, m]) => [y, b * 47, f, m * 45]); }); assert.deepEqual([...r.errs], []); fits(S, r.data);
  });
}

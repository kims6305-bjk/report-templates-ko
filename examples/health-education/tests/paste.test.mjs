// "내 자료 넣기": 화면마다 전혀 다른 자료를 표 글자로 만들어 read를 거친 뒤, 그 DATA로 화면을 실제로 열어 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, load, read, tables } from '../../../paste/check.mjs';
import { engine, inject } from '../../../paste/build.mjs';
import { open, curated } from './dom.mjs';

const SLUGS = ['high-school-credit-electives', 'dental-checkup-visits', 'tuition-scholarship-trend', 'life-expectancy-death-causes', 'hospital-beds-workforce', 'mental-health-counseling-rates'];
const clone = (x) => JSON.parse(JSON.stringify(x));
const S = Object.fromEntries(SLUGS.map((s) => [s, load(curated(s))]));

/** 표 → 화면. 오류가 있으면 실패한다. */
function screen(slug, T) {
  const r = read(S[slug], T);
  assert.deepEqual([...r.errs], []);
  const p = open(curated(slug), { edit(D) { for (const k of Object.keys(D)) delete D[k]; Object.assign(D, clone(r.data)); } });
  p.data = clone(r.data);
  return p;
}
/** 사람에게 보이는 글자와 그림 속성. 내 자료일 때 숨는 data-fake와 script는 뺀다. */
function shown(p) {
  const out = [];
  (function walk(e) { for (const c of e.childNodes) { if (c.data !== undefined) { out.push(c.data); continue; } if (['SCRIPT', 'STYLE'].includes(c.tagName) || 'data-fake' in c.attrs) continue; out.push(' ', ...Object.values(c.attrs), ' ', ...Object.values(c.style).filter((v) => typeof v === 'string'), ' '); walk(c); } })(p.document.body);
  return out.join(' ');
}
function clean(p, old, where) {
  const t = shown(p);
  assert.doesNotMatch(t, /NaN|undefined|Infinity|\bnull\b/, where);
  assert.doesNotMatch(t, /가상|지어낸|실제 통계가 아닙니다/, where);
  assert.equal(p.$('dataErr').hidden, true); assert.equal(p.$('view').hidden, false);
  for (const o of old) assert.ok(!t.includes(o), `${where}: 옛 이름 “${o}”이 남음`);
  assert.ok(t.length > 500, where);
}
/** 선택지와 단추를 모두 눌러 본다. 좁은 화면과 넓은 화면 폭으로 한 번씩. */
function pressAll(p, old) {
  let n = 0;
  for (const w of [300, 900]) {
    for (const e of p.document.walk()) e.clientWidth = w;
    const step = (what) => { n++; clean(p, old, `${w}px ${what}`); };
    for (const s of p.document.querySelectorAll('select')) for (const v of s.querySelectorAll('option').map((o) => o.value)) { s.value = v; s.dispatch('change'); step(`${s.id}=${v}`); }
    for (const i of p.document.querySelectorAll('input')) { i.checked = true; i.dispatch('change'); step(`${i.id || i.name}=${i.value}`); }
    const all = () => p.document.querySelectorAll('button');
    for (let i = 0; i < all().length; i++) { all()[i].click(); step('단추 ' + all()[i]?.textContent); }
  }
  const reset = p.document.getElementById('reset'); if (reset) reset.click();
  assert.ok(n > 5, '눌러 본 것이 없다');
}
/** 표를 한 군데 고치면 그 말로 막히는지 */
function blocked(slug, T, edit, re) {
  const t = clone(T); edit(t);
  const r = read(S[slug], t), all = [...r.errs].join('\n');
  assert.ok(r.errs.length, `막지 않음: ${re}`); assert.match(all, re); assert.equal(r.data, undefined);
}

for (const s of SLUGS) test(`${s}: 표 정의와 부품`, () => {
  assert.ok(check(curated(s)).cells > 0);
  const h = S[s].html;
  assert.equal(inject(h, engine()), h, 'node paste/build.mjs를 다시 돌리세요');
  assert.match(h, /화면의 '내 자료 넣기'로도 바꿀 수 있다/);
  // 부품은 스크립트가 도는 순간의 화면을 저장본의 바탕으로 쓴다. 뒤에 다른 요소가 있으면 저장본에서 빠진다(ENGINE_NOTES.md)
  assert.equal(h.match(/<script\b/g).length, 1);
  assert.match(h.slice(h.lastIndexOf('</script>')), /^<\/script>\s*<\/body>\s*<\/html>\s*$/);
  // 처음 화면에서 data-fake만 빼면 가상이라는 말이 남지 않는다
  const p = open(curated(s)); assert.match(p.document.querySelector('[data-fake]').textContent, /^가상 데이터/); clean(p, [], '처음');
});

// ───── 기대수명 ─────
const LIFE = (() => {
  const Y = [2031, 2032, 2034], SEX = [['전체', 0], ['남', 2], ['여', -2]], C = ['심혈관계통의 매우 긴 이름 질환', '갑병', '을병', '병병', '정병', '무병', '기병', '경병', '신병', '임병', '계병'], A = ['영아', '소아', '성인'];
  const wide = (names, v) => [['연도', '성별', ...names], ...Y.flatMap((y, i) => SEX.map(([s, d]) => [y, s, ...names.map((_, k) => v(i, k, d))]))];
  return {
    years: [S['life-expectancy-death-causes'].P.tables[0].head, [2031, 70, 67, 73, 500, 520, 480], [2032, 71, 68, 74, 480, 500, 460], [2034, 73, 70, 76, 460, 480, 440]],
    causes: wide(C, (i, k, d) => 30 - k + i + d), ages: wide(A, (i, k, d) => 100 * (k + 1) - 10 * i + d),
  };
})();
test('기대수명: 다른 해·원인·연령으로 그려진다', () => {
  const s = 'life-expectancy-death-causes', p = screen(s, LIFE), old = [...S[s].D.causes, ...S[s].D.ages].map((c) => c.name).filter((n) => n !== '암').concat('2014', '2024');
  assert.equal(p.text('heroD'), '직전 자료(2032) 71.0년 대비 +2.0년 · 2031년 대비 +3.0년'); // 73-71, 73-70
  assert.equal(p.text('k1s'), '직전 자료 480.0 · −4.2%'); // -20/480 = -4.167%
  assert.equal(p.text('k3'), '심혈관계통의 매우 긴 이름 질환 32.0'); // 30-0+2
  assert.match(p.text('causeB'), /상위 10개/); assert.ok(p.$('causeChart').textContent.includes('갑병'));
  assert.deepEqual(p.$('ageBody').children[0].children.map((c) => c.textContent), ['영아', '80.0', '100.0', '▼ 20.0%']); // (80-100)/100
  pressAll(p, old);
  // 한 해만 있어도 그려진다
  pressAll(screen(s, { years: LIFE.years.slice(0, 2), causes: LIFE.causes.slice(0, 4), ages: LIFE.ages.slice(0, 4) }), old);
});
test('기대수명: 틀린 표를 막는다', () => {
  const b = (e, re) => blocked('life-expectancy-death-causes', LIFE, e, re);
  b((t) => { t.causes[1][2] = 400; }, /사망 원인별 사망률 2행 2열\(성별\).*더하면 \d+명으로 조사망률 500명보다/);
  b((t) => { t.causes.splice(5, 1); }, /사망 원인별 사망률: 2032년 남 줄이 없습니다/);
  b((t) => { t.ages[3][0] = 2040; }, /연령대별 사망률 4행 1열.*표에 없는 연도/);
  b((t) => { t.ages[3][1] = '남'; }, /2031년 남 줄이 두 번/);
  b((t) => { t.years[2][1] = -1; }, /3행 2열.*0 이상/);
  b((t) => { t.years.push(t.years[1]); }, /5행 1열.*오래된 것부터/);
});

// ───── 등록금 ─────
const TUI = {
  tuition: [['학년도', '국공립(만원)', '사립(만원)'], [2028, 300, 700], [2029, 310, 720], [2030, 320, 756]],
  fields: [['계열', '국공립(만원)', '사립(만원)'], ['어문·철학', 290, 640], ['상경', 300, 660], ['이학', 330, 760], ['건축·도시설계계열', 350, 790], ['보건', 360, 810], ['융합', 340, 780]],
  fill: [['학년도', '국공립(%)', '사립(%)'], [2029, 95, 90], [2030, 97, 91]],
  scholarship: [['연도', '국공립(조원)', '사립(조원)'], [2027, 1, 2], [2028, 1.2, 2.1], [2029, 1.5, 2.4]],
  set: [['항목', '값'], ['대상 학교', '전문대학'], ['국공립 재학생 비중(%)', 40], ['사립 재학생 비중(%)', 60]],
};
test('등록금: 다른 학년도·계열·비중으로 그려진다', () => {
  const s = 'tuition-scholarship-trend', p = screen(s, TUI);
  assert.equal(p.text('bV'), '581.6'); // 320×0.4 + 756×0.6 = 128+453.6
  assert.equal(p.text('bD'), '전년 대비 ▲4.6%'); // 전년 124+432=556, 25.6/556=4.604%
  assert.equal(p.text('mF'), '93.4'); assert.equal(p.text('mFD'), '▲1.4%p'); // 38.8+54.6, 전년 38+54
  assert.equal(p.text('mS'), '3.90'); assert.equal(p.text('mSD'), '▲18.2%'); // 0.6/3.3
  assert.equal(p.text('navScope'), '전문대학'); assert.match(p.text('navnote'), /^기준\. .*국공립 40%, 사립 60%/);
  assert.ok(p.$('grp').textContent.includes('상경'));
  pressAll(p, S[s].D.fields.map((f) => f.name).concat('4년제', '2025', '2015', '2016'));
});
test('등록금: 틀린 표를 막는다', () => {
  const b = (e, re) => blocked('tuition-scholarship-trend', TUI, e, re);
  b((t) => { t.set[3][1] = 55; }, /화면 설정 4행 2열.*100이어야 하는데 95입니다/);
  b((t) => { t.set.splice(1, 1); }, /“대상 학교” 줄이 없습니다/);
  b((t) => { t.fill.pop(); }, /신입생 충원율: .*두 해 이상/);
  b((t) => { t.scholarship.splice(2, 1); }, /장학금 총액 3행 1열.*빠진 해/);
  b((t) => { t.fields[2][0] = '이학'; }, /계열별 등록금 4행 1열.*같은 계열/);
  b((t) => { for (let i = 0; i < 5; i++) t.fields.push(['새' + i, 1, 1]); }, /계열이 11개/);
});

// ───── 병상 ─────
const HOS = (() => {
  const R = ['푸른누리특별자치도', '별내', '달빛'], P = S['hospital-beds-workforce'].P.tables;
  return {
    supply: [P[0].head, ...R.flatMap((r, i) => [[r, 2031, 1000 * (i + 1), 10, 5], [r, 2032, 1000 * (i + 1), 10 + 10 * i, 4]])],
    staff: [P[1].head, ...R.flatMap((r, i) => [2030, 2031, 2032].map((y, k) => [r, y, 1000 + 100 * k, 2000 + 500 * i, 300 - 50 * k]))],
  };
})();
test('병상: 다른 지역·연도로 그려진다', () => {
  const s = 'hospital-beds-workforce', p = screen(s, HOS);
  assert.equal(p.text('hV'), '10.0'); // 병상 10+20+30=60, 인구 1000+2000+3000=6000
  assert.equal(p.text('hD'), '2031년 5.0 → 2032년 10.0'); // 30/6000
  assert.equal(p.text('subN'), '3개 지역');
  assert.deepEqual(p.$('stat').children[2].children.map((c) => c.textContent), ['의사 천 명', '3.6', '3.3', '▲ 9.1%']); // 1200×3, 1100×3
  p.set('rg', '푸른누리특별자치도'); assert.equal(p.text('hR'), '푸른누리특별자치도'); assert.equal(p.text('hV'), '10.0');
  assert.ok(p.$('bars').textContent.includes('푸른누리특별자치도'), '긴 이름도 막대 옆에 다 보인다');
  pressAll(p, S[s].D.regions.map((r) => r.name).concat('2024', '2023', '2015'));
});
test('병상: 틀린 표를 막는다', () => {
  const b = (e, re) => blocked('hospital-beds-workforce', HOS, e, re);
  b((t) => { t.supply[1][2] = 0; }, /2행 3열\(인구\(명\)\).*1 이상/);
  b((t) => { t.staff.splice(5, 1); }, /지역별 의료인력: 별내의 2031년 줄이 없습니다/);
  b((t) => { t.supply[1][1] = 2030; }, /마지막 두 해\(2031, 2032\)여야/);
  b((t) => { t.supply.push(['전국', 2031, 6000, 30, 15], ['전국', 2032, 6000, 60, 12]); }, /8행 1열.*합계 줄은 빼/);
  b((t) => { t.staff.push(t.staff[1]); }, /11행 1열.*두 번/);
  b((t) => { t.supply.splice(5, 2); }, /달빛 지역이 없습니다/);
  b((t) => { t.staff = t.staff.filter((r) => r[1] !== 2031); }, /2030년과 2032년 사이에 빠진 해/);
});

// ───── 상담 ─────
const MEN = (() => {
  const R = ['푸른누리특별자치시', '별내', '달빛'], A = ['청소년기 전체 연령', '청년', '중장년', '노년'], Y = [2031, 2032, 2033], P = S['mental-health-counseling-rates'].P.tables;
  const gone = (r, y) => r === '달빛' && y === 2032;
  return {
    detail: [P[0].head, ...R.flatMap((r, i) => Y.filter((y) => !gone(r, y)).flatMap((y, k) => A.map((a, j) => [r, y, a, 1000, 10 * (i + 1) + 5 * (y - 2031) + j, 7 + k, 3 + j])))],
    centers: [P[1].head, ...R.flatMap((r, i) => Y.map((y) => [r, y, gone(r, y) ? '' : i + 1]))],
  };
})();
test('상담: 다른 지역·연령대, 자료 없는 해가 있어도 그려진다', () => {
  const s = 'mental-health-counseling-rates', p = screen(s, MEN);
  // 2033년: 지역 i마다 (10(i+1)+10)×4 + 0+1+2+3 → 86+126+166 = 378
  assert.equal(p.text('big'), '378건');
  p.set('fR', '별내'); assert.equal(p.text('yoy'), '전년 대비 +18.9%, 2032년 106건인구 10만 명당 3,150건'); // 126 ← 106, 20/106. 126/4000×10만
  p.set('fR', '달빛'); assert.match(p.text('yoy'), /2032년 자료가 없어 비교하지 못합니다/);
  p.set('fY', '2032'); assert.equal(p.text('big'), '자료 없음');
  assert.equal(p.data.rows.length, 8);
  pressAll(p, S[s].D.ages.concat([...new Set(S[s].D.rows.map((r) => r.region))], '2020', '2025'));
});
test('상담: 틀린 표를 막는다', () => {
  const b = (e, re) => blocked('mental-health-counseling-rates', MEN, e, re);
  b((t) => { t.detail[1][6] = 99; }, /2행 7열\(연계 완료\(건\)\).*상담 건수 10건보다/);
  b((t) => { t.detail.splice(2, 1); }, /푸른누리특별자치시 2031년에 청년 줄이 없습니다/);
  b((t) => { t.centers[1][2] = ''; }, /지역별 센터 수 2행 3열.*빈칸입니다/);
  b((t) => { t.centers.splice(9, 1); }, /달빛의 2033년 줄이 없습니다/);
  b((t) => { t.centers[8][2] = 2; }, /연령대별 상담 실적: 달빛의 2032년 줄이 없습니다/);
  b((t) => { t.detail.push(['별내', 2033, '합계', 1, 1, 1, 1]); }, /합계 줄은 빼/);
  b((t) => { for (const r of t.detail.slice(1, 5)) r[3] = 0; }, /인구가 모두 0/);
});

// ───── 치과 ─────
const DEN = (() => {
  const R = ['푸른누리특별자치시', '별내', '달빛'], A = ['19세 이하', '20~49세', '50세 이상'], Y = [2030, 2031, 2032], P = S['dental-checkup-visits'].P.tables;
  return {
    base: [P[0].head, ...R.flatMap((r, i) => Y.map((y) => [r, y, 9000 * (i + 1), 3]))],
    detail: [P[1].head, ...R.flatMap((r, i) => Y.flatMap((y, k) => A.map((a, j) => [r, y, a, 1000, 300 + 100 * i + 50 * k + 10 * j, 12.5, 4 + k])))],
    groups: [P[2].head, ['성인', '20~49세', '50세 이상']],
  };
})();
test('치과: 다른 지역·연도·연령 단추로 그려진다', () => {
  const s = 'dental-checkup-visits', p = screen(s, DEN);
  // 2032년 지역별 수검 3×(400+100i)+30 → 1230+1530+1830=4590, 대상 9000
  assert.equal(p.text('rate'), '51.0'); assert.equal(p.text('rateD'), '▲ 5.0%p 전년보다 올랐습니다'); // 전년 4140/9000=46.0
  assert.equal(p.text('kCost'), '54억원'); // 6×9
  assert.equal(p.text('ageRange'), '19세 이하부터 50세 이상까지');
  p.$('fAge').children.find((b) => b.textContent === '성인').click(); assert.equal(p.text('rate'), '51.5'); // (410+420+510+520+610+620)/6000
  pressAll(p, S[s].D.ages.concat(Object.keys(S[s].D.regions), S[s].D.groups.map((g) => g[0]), '2016', '2025'));
  // 비운 칸은 0이 아니라 자료 없음이 된다
  const t = clone(DEN); t.detail.at(-1)[4] = ''; const q = screen(s, t);
  assert.equal(q.text('rate'), '자료 없음'); pressAll(q, []);
});
test('치과: 틀린 표를 막는다', () => {
  const b = (e, re) => blocked('dental-checkup-visits', DEN, e, re);
  b((t) => { t.detail[1][4] = 1001; }, /2행 5열\(수검 인원\(명\)\).*검진 대상 1000명보다/);
  b((t) => { t.groups[1][1] = '30대'; }, /연령 단추 2행 2열.*없는 연령대/);
  b((t) => { t.groups[1].splice(1, 2, '50세 이상', '19세 이하'); }, /연령 단추 2행 3열.*앞에 있습니다/);
  b((t) => { t.groups.push(['전체', '19세 이하', '50세 이상']); }, /전체 단추는 저절로/);
  b((t) => { t.detail.splice(3, 1); }, /푸른누리특별자치시 2030년에 50세 이상 줄이 없습니다/);
  b((t) => { t.base.splice(2, 1); }, /지역별 인구와 치과의사: 푸른누리특별자치시의 2031년 줄이 없습니다/);
});

// ───── 학점제 ─────
const CRE = (() => {
  const R = ['푸른누리', '별내', '달빛', '솔뫼'], G = ['언어', '수리', '융합 탐구와 진로 설계'], Y = [2030, 2031, 2032], P = S['high-school-credit-electives'].P.tables;
  return {
    cells: [P[0].head, ...R.flatMap((r, i) => Y.flatMap((y, k) => ['1학년', '2학년', '3학년'].flatMap((e) => G.map((g, q) => [r, y, e, g, 4 + k, 100 + 10 * i + 20 * k, 1, 10 * (q + 1)]))))],
    open: [[...P[1].head, ...G], ...R.flatMap((r) => Y.flatMap((y) => [['전체', 6, 4, 3, 5], ['1학년', 3, 2, 1, 2], ['2학년', 4, 2, 2, 3], ['3학년', 5, 3, 2, 4]].map((v) => [r, y, ...v])))],
    schools: [P[2].head, ...R.map((r, i) => [r, 10 + i])],
  };
})();
test('학점제: 다른 지역·학년도·과목군으로 그려진다', () => {
  const s = 'high-school-credit-electives', p = screen(s, CRE);
  // 2032: 지역마다 (140+10i)×9 → 9×(140+150+160+170)=5,580, 전년 9×540=4,860 → 14.8%
  assert.equal(p.text('k-t'), '5,580'); assert.equal(p.text('k-ts'), '전년 4,860명 대비 +14.8%');
  assert.equal(p.text('k-c'), '216과목'); // 6×9×4
  assert.equal(p.text('k-m'), '24교'); assert.match(p.text('k-ms'), /전체 46교/); // 6×4, 10+11+12+13
  p.set('fk', '2'); assert.match(p.text('g-lead'), /^융합 탐구와 진로 설계 33\.3%, 3개 과목군 중 1위/); assert.equal(p.text('k-m'), '20교');
  const text = p.data; assert.equal(text.cells[0].split('|').length, 27); assert.equal(text.open[0].split(',').length, 48);
  pressAll(p, S[s].D.regions.concat(S[s].D.groups, '2020', '2026'));
});
test('학점제: 틀린 표를 막는다', () => {
  const b = (e, re) => blocked('high-school-credit-electives', CRE, e, re);
  b((t) => { t.cells[1][6] = 5; }, /2행 7열\(공동 개설 과목\(과목\)\).*개설 과목 4과목보다/);
  b((t) => { t.cells[1][7] = 999; }, /2행 8열.*이수 학생 100명보다/);
  b((t) => { t.open[1][3] = 11; }, /운영 학교 수 2행 4열.*전체 학교 수 10교보다/);
  b((t) => { t.open[2][4] = 3; t.open[1][4] = 2; }, /3행 5열.*전체 줄의 2교보다/);
  b((t) => { t.cells.splice(1, 1); }, /푸른누리 2030학년도 1학년에 언어 줄이 없습니다/);
  b((t) => { t.cells[1][2] = '4학년'; }, /1학년, 2학년, 3학년 중 하나/);
  b((t) => { t.open.forEach((r) => r.pop()); }, /“융합 탐구와 진로 설계” 과목군 열이 없습니다/);
  b((t) => { t.schools.pop(); }, /표에 없는 지역입니다/);
});

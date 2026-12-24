// "내 자료 넣기": 표 글자 → read → DATA → 화면. 이름, 기간, 개수, 숫자를 모두 바꿔 넣어 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { open, curated } from './dom.mjs';
import { check, load, read, tables } from '../../../paste/check.mjs';

const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const path = (slug) => curated(slug).pathname;
const drop = (root) => { root.querySelectorAll('[data-fake]').forEach((e) => e.remove()); root.querySelectorAll('script').forEach((e) => e.remove()); return root; };
/** 내 자료를 넣은 뒤 사람에게 보이는 글자와 읽어 주는 이름표 */
const seen = (body) => body.textContent + ' ' + [...body.walk()].map((e) => e.getAttribute('aria-label') || '').join(' ');
const sane = (p, at) => {
  assert.equal(p.$('dataErr').hidden, true, at + ' ' + p.text('dataErr'));
  assert.doesNotMatch(p.document.body.innerHTML.split('<script')[0], /NaN|undefined|Infinity/, at);
};

/** 표를 읽어 화면을 연다. 옛 이름이 남았는지 보고, 선택지와 단추를 모두 눌러 본다. */
function show(slug, t, width = 342) {
  const s = load(path(slug)), r = read(s, t);
  assert.deepEqual([...r.errs], [], slug);
  const make = () => open(curated(slug), { width, data: () => JSON.parse(JSON.stringify(r.data)) });
  const p = make(); sane(p, slug);
  // 옛 표에 있던 글자 가운데 화면에 원래 박혀 있는 설명 글자를 뺀 것은 하나도 남지 않아야 한다
  const html = readFileSync(curated(slug), 'utf8'), fixed = drop(open(curated(slug), { data: () => JSON.parse(JSON.stringify(r.data)) }).document.body);
  assert.doesNotMatch(seen(fixed), /가상|지어낸/, slug);
  const still = html.slice(html.indexOf('<body>'), html.indexOf('<script>')).replace(/<(p|span)[^>]*data-fake>[\s\S]*?<\/\1>/g, '');
  const now = new Set(Object.values(t).flat(2).map(String));
  const old = [...new Set(Object.values(tables(s)).flatMap((rows) => rows.flatMap((row, i) => row.filter((v, c) => typeof v === 'string' ? v.length > 1 : i > 0 && rows[0][c] === '연도'))).map(String))].filter((v) => !now.has(v) && !still.includes(v));
  assert.ok(old.length > 5, slug + ' 옛 이름 수');
  const gone = (q, at) => { const v = seen(drop(q.document.body)); for (const o of old) assert.ok(!v.includes(o), `${slug} ${at}: 옛 글자 “${o}”`); };
  gone(make(), '처음');
  let n = 0;
  const q = make(), ctl = () => q.document.querySelectorAll('select,button,input');
  for (let k = 0; k < ctl().length; k++) {
    const e = ctl()[k];
    if (e.tagName === 'SELECT') for (const o of e.options.map((x) => x.value)) { ctl()[k].value = o; ctl()[k].dispatch('change'); sane(q, `${slug} 선택 ${k}=${o}`); n++; }
    else if (e.tagName === 'BUTTON') { e.click(); sane(q, `${slug} 단추 ${e.textContent}`); n++; }
    else if (e.type === 'radio' || e.type === 'checkbox') { e.checked = !e.checked; e.dispatch('change'); sane(q, `${slug} ${e.type}`); n++; }
  }
  assert.ok(n >= 2, slug + ' 눌러 본 수');
  gone(q, '누른 뒤');
  return p;
}
/** 표 하나의 칸을 고쳐 오류가 나는지 본다. */
function refuse(slug, t, edit, re) {
  const c = JSON.parse(JSON.stringify(t)); edit(c);
  const r = read(load(path(slug)), c);
  assert.ok(r.errs.length && !r.data, `${slug}: 틀린 자료를 받아들임 ${re}`);
  assert.ok([...r.errs].some((e) => re.test(e)), `${slug}: ${re} 가 없음\n${[...r.errs].join('\n')}`);
}
const conf = (o) => [['항목', '값'], ...Object.entries(o)];
const texts = (p, id) => p.$(id).children.map((r) => r.children.map((c) => c.textContent));

const SLUGS = ['nonregular-employment-mix', 'job-vacancy-ratio-trend', 'womens-career-break-trend', 'labor-participation-by-age', 'foreign-workers-by-visa', 'youth-employment-trend', 'adult-learning-participation'];
for (const slug of SLUGS) test(`${slug}: 양식을 그대로 넣으면 같은 자료, 모든 열이 쓰이고 틀린 칸의 자리를 알린다`, () => assert.ok(check(path(slug)).cells > 0));

test('nonregular-employment-mix: 다른 자료', () => {
  const S = SLUGS[0], types = ['한시직', '단시간', '파견직', '재택'];
  const t = {
    people: [['연도', '임금근로자', ...types], [2031, 200, 20, 10, 5, 5], [2032, 210, 21, 12, 6, 3], [2033, 250, 30, 20, 10, 2.5]],
    wage: [['연도', '정규직', ...types], [2031, 380, 200, 90, 150, 100], [2032, 390, 210, 95, 160, 110], [2033, 400, 220, 100, 170, 120]],
    conf: conf({ '조사 주기와 시점': '두 해에 한 번, 3월' }),
  };
  const p = show(S, t);
  // 30+20+10+2.5 = 62.5, 62.5 ÷ 250 = 25.0% / 전년 42 ÷ 210 = 20.0%
  assert.equal(p.text('heroSub'), '2033년 · 전년 20.0% 대비 ▲ 5.0%p');
  assert.match(p.text('mBasis'), /두 해에 한 번, 3월/);
  // 단시간 100 ÷ 400 = 25.0%, 100 ÷ 95 = +5.3%
  assert.deepEqual(texts(p, 'wageBody')[2], ['단시간', '100', '▲ 5.3%', '25.0%']);
  assert.equal(p.$('compBody').children.length, 4);
  show(S, { people: [['연도', '임금근로자', '한시직'], [2031, 10, 0]], wage: [['연도', '정규직', '한시직'], [2031, 300, 0]], conf: t.conf }); // 한 해, 한 형태, 0명
  refuse(S, t, (c) => { c.people[2][1] = 40; }, /3행 2열\(임금근로자\) “40”: 고용형태를 더한 값\(42만명\)보다 작습니다/);
  refuse(S, t, (c) => { c.people.splice(2, 1); }, /3행 1열\(연도\) “2033”: .*빠진 해/);
  refuse(S, t, (c) => { c.wage.pop(); }, /2033년 줄이 없습니다/);
  refuse(S, t, (c) => { c.wage[0][3] = '단시간직'; }, /“단시간직”은\(는\) 인원 표에 없는/);
  refuse(S, t, (c) => { c.people.forEach((r, i) => r.push(i ? 60 : '합계')); }, /1행 7열\(합계\).*합계는 화면이 계산/);
  refuse(S, t, (c) => { for (const k of ['people', 'wage']) c[k].forEach((r, i) => r.push(i ? 0 : '가형', i ? 0 : '나형', i ? 0 : '다형')); }, /1행 9열\(다형\).*6개까지만/);
});

test('job-vacancy-ratio-trend: 다른 자료', () => {
  const S = SLUGS[1], qs = ['2031년 3분기', '2031년 4분기', '2032년 1분기'], inds = ['농업', '광업', '금융업'], sizes = ['작은 곳', '큰 곳'];
  const t = {
    jobs: [['분기', '산업', '사업체 규모', '근로자(명)', '빈일자리(명)', '신규 구인(명)'], ...qs.flatMap((q, k) => inds.flatMap((d, i) => sizes.map((s) => [q, d, s, 990 - 10 * k, 10 + 10 * k + i, k === 2 ? 60 : 30])))],
    seek: [['분기', ...inds], ...qs.map((q) => [q, 100, 200, 300])],
  };
  const p = show(S, t);
  // 구인 60×6 = 360 ÷ 구직 600 = 0.60, 전분기 180 ÷ 600 = 0.30
  assert.equal(p.text('hero'), '0.60배');
  assert.equal(p.text('heroDelta'), '전분기 0.30배, +0.30배');
  // 2032년 1분기 빈일자리 (30+31+32)×2 = 186
  assert.match(p.text('barCap'), /^2032년 1분기 · 3개 산업 합계 186명/);
  assert.equal(p.$('tbody').children.length, 7);
  // 줄 순서가 뒤섞여도 같은 자료다
  const [h, ...rows] = t.jobs, s = load(path(S)), a = read(s, { ...t, jobs: [h, ...[...rows].sort((x, y) => (x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : 0))] });
  assert.deepEqual([...a.errs], []); assert.deepEqual(JSON.parse(JSON.stringify(a.data)), JSON.parse(JSON.stringify(read(s, t).data)));
  show(S, { jobs: [h, rows[0]], seek: [['분기', '농업'], [qs[0], 0]] }); // 한 분기, 한 산업, 구직자 0명
  refuse(S, t, (c) => { c.jobs.splice(4, 1); }, /2031년 3분기 광업 큰 곳 줄이 없습니다/);
  refuse(S, t, (c) => { c.jobs.push(c.jobs[1]); }, /20행 3열\(사업체 규모\).*2행과 분기, 산업, 사업체 규모이\(가\) 모두 같습니다/);
  refuse(S, t, (c) => { for (const k of ['jobs', 'seek']) c[k] = c[k].filter((r) => r[0] !== qs[1]); }, /8행 1열\(분기\).*2031년 3분기 다음이 2032년 1분기/);
  refuse(S, t, (c) => { c.seek[0][2] = '어업'; }, /1행 3열\(어업\).*표에 없는 산업/);
  refuse(S, t, (c) => { c.jobs[1][4] = 1.5; }, /2행 5열.*정수/);
});

test('womens-career-break-trend: 다른 자료', () => {
  const S = SLUGS[2], ages = ['20대', '30대', '40대', '50대'], act = [[80, 50, 70, 40], [80, 60, 70, 50]];
  const t = {
    pop: [['연도', '연령대', '여성 인구(천명)', '여성 경제활동인구(천명)'], ...act.flatMap((v, y) => v.map((n, k) => [2031 + y, ages[k], 100, n]))],
    brk: [['연도', '경력단절 연령대', '기혼여성', '이사', '건강', '돌봄'], [2031, '젊은 층', 200, 10, 20, 20], [2031, '중년층', 100, 5, 5, 10], [2032, '젊은 층', 200, 10, 20, 10], [2032, '중년층', 100, 5, 5, 10]],
    ages: [['연령대', '경력단절 연령대'], ['20대', '젊은 층'], ['30대', '젊은 층'], ['40대', '중년층'], ['50대', '']],
    conf: conf({ '골 앞의 높은 연령대': '20대', '골을 찾을 마지막 연령대': '40대' }),
  };
  const p = show(S, t);
  // (80+60+70+50) ÷ 400 = 65.0, 전년 240 ÷ 400 = 60.0
  assert.equal(p.text('bDelta'), '▲ 5.0%p · 전년 60.0% 대비');
  assert.equal(p.text('fDipS'), '20대 80.0% → 30대 60.0%');
  // 40 + 20 = 60명, 60 ÷ 300 = 20.0%
  assert.equal(p.text('fCnt'), '60천명'); assert.equal(p.text('fRate'), '20.0%');
  p.set('age', '1');
  assert.equal(p.$('mcurve').querySelectorAll('rect').filter((r) => r.getAttribute('fill') === 'var(--acc)').length, 1); // 중년층은 40대 하나
  refuse(S, t, (c) => { c.pop[2][3] = 101; }, /3행 4열.*여성 인구\(100천명\)보다 많습니다/);
  refuse(S, t, (c) => { c.brk[1][2] = 49; }, /2행 3열\(기혼여성\) “49”.*50천명/);
  refuse(S, t, (c) => { c.ages[3][1] = ''; }, /“중년층”에 들어가는 연령대가 없습니다/);
  refuse(S, t, (c) => { c.conf[2][1] = '20대'; }, /나이가 많아야/);
  refuse(S, t, (c) => { c.brk.splice(1, 1); }, /2031년 젊은 층 줄이 없습니다/);
});

test('labor-participation-by-age: 다른 자료', () => {
  const S = SLUGS[3], names = ['청년(15~34세)', '장년(35~64세)', '노년'], top = [[50, 40], [90, 70], [30, 20]];
  const months = seq(15, (i) => `${2031 + Math.floor((i + 10) / 12)}년 ${(i + 10) % 12 + 1}월`); // 2031년 11월 ~ 2033년 1월
  const t = {
    rate: [['월', '연령대', '남 참가율(%)', '여 참가율(%)'], ...months.flatMap((m, i) => names.map((n, k) => [m, n, ...top[k].map((v) => (v - (14 - i) / 10).toFixed(1))]))],
    base: [['연령대', '남 인구(천명)', '여 인구(천명)', '실업률(%)'], [names[0], 100, 100, 10], [names[1], 100, 300, 4], [names[2], 200, 200, 2]],
    conf: conf({ '먼저 보여 줄 연령대': names[1] }),
  };
  const p = show(S, t);
  assert.equal(p.text('refMonth'), '2033.01');
  // (90×100 + 70×300) ÷ 400 = 75.0, 전년동월은 두 값 모두 1.2 낮아 73.8 / 전체 (9000+30000+10000) ÷ 1000 = 49.0
  assert.equal(p.text('heroDelta'), '전년동월(2032.01) 73.8% 대비 +1.2%p · 전체 연령 49.0%');
  assert.equal(texts(p, 'tbody')[1][5], '72.0%'); // 75 × 0.96
  // 긴 연령대 이름이 막대그래프 왼쪽에서 잘리지 않는다: 오른쪽 끝 좌표가 글자 폭 이상
  const lab = p.$('emp').querySelectorAll('text').find((e) => e.textContent === names[1]);
  assert.ok(Number(lab.getAttribute('x')) >= 6 * 6 + 12 * 3, lab.getAttribute('x'));
  show(S, { rate: t.rate.filter((r, i) => !i || (r[1] === names[1] && /2033년 1월|2032년 12월/.test(r[0]))), base: [t.base[0], t.base[2]], conf: t.conf }); // 두 달, 한 연령대
  refuse(S, t, (c) => { c.rate[1][2] = 100.1; }, /2행 3열.*100 이하/);
  refuse(S, t, (c) => { c.rate[1][2] = 49.55; }, /2행 3열.*소수 첫째 자리/);
  refuse(S, t, (c) => { c.base[2][1] = 0; }, /3행 2열.*0보다 커야/);
  refuse(S, t, (c) => { c.rate = c.rate.filter((r) => r[0] !== '2032년 5월'); }, /2032년 4월 다음이 2032년 6월/);
  refuse(S, t, (c) => { c.rate = c.rate.slice(0, 4); }, /두 달 이상/);
  refuse(S, t, (c) => { c.conf[1][1] = '중년'; }, /2행 2열\(값\) “중년”/);
});

test('foreign-workers-by-visa: 다른 자료', () => {
  const S = SLUGS[4];
  const t = {
    ind: [['연도', '자격 기호', '숙박업', '운송업', '교육업'], [2031, 'D-10', 50, 30, 20], [2032, 'D-10', 72, 36, 12], [2031, 'C-4', 10, 10, 20], [2032, 'C-4', 20, 20, 40]],
    reg: [['연도', '자격 기호', '동부', '기타 지역', '서부', '남부'], [2031, 'D-10', 10, 60, 20, 10], [2032, 'D-10', 30, 70, 15, 5], [2031, 'C-4', 10, 10, 10, 10], [2032, 'C-4', 20, 20, 20, 20]],
    visa: [['자격 기호', '자격 이름'], ['D-10', '구직'], ['C-4', '단기취업']],
  };
  const p = show(S, t);
  // 72+36+12 = 120, 72 ÷ 120 = 60.0% / 전년 100 → +20.0% / 전체 120+80 = 200 → 60.0%
  assert.equal(p.text('headline'), 'D-10 구직 근로자 120명, 60.0%가 숙박업');
  assert.match(p.text('facts'), /▲ 20\.0%.*60\.0%.*200명/);
  const regs = (q) => q.$('reg').querySelectorAll('tr').slice(1).map((r) => r.children[0].textContent);
  assert.deepEqual(regs(p), ['동부', '서부', '남부', '기타 지역', '합계']); // 나머지 칸은 가장 커도 맨 아래
  const u = JSON.parse(JSON.stringify(t)); u.reg[0][3] = '북부';
  assert.deepEqual(regs(show(S, u)), ['북부', '동부', '서부', '남부', '합계']); // 나머지 칸이 없으면 많은 순
  refuse(S, t, (c) => { c.reg[2][2] = 31; }, /3행 2열\(자격 기호\) “D-10”: 2032년 지역 합 121명이 업종 합 120명과 다릅니다/);
  refuse(S, t, (c) => { c.ind.pop(); }, /2032년 C-4 줄이 없습니다/);
  refuse(S, t, (c) => { c.visa.pop(); }, /“C-4”은\(는\) 체류자격 이름 표에 없는/);
  refuse(S, t, (c) => { c.visa.push(['D-10', '유학']); }, /4행 1열.*두 번/);
  refuse(S, t, (c) => { c.ind.forEach((r, i) => r.push(...seq(3, (k) => (i ? 0 : `새 업종 ${k}`)))); }, /1행 8열.*5개까지만/);
});

test('youth-employment-trend: 다른 자료', () => {
  const S = SLUGS[5], edu = ['중학교', '고등학교', '대학교', '대학원'], years = [2031, 2032, 2033, 2034];
  const t = {
    work: [['연도', '성별', '학력', '인구(천명)', '취업자(천명)', '실업자(천명)'], ...years.flatMap((y, i) => ['남자', '여자'].flatMap((s) => edu.map((e) => [y, s, e, 100, i === 3 ? 60 : 50, i === 3 ? 15 : 10])))],
    prep: [['연도', '첫 취업 소요기간(개월)', '3개월 이하', '3~9개월', '9개월 초과'], [2031, 8, 10, 10, 10], [2032, 8.5, 10, 10, 10], [2033, 9, 20, 40, 40], [2034, 9.5, 10, 20, 70]],
    conf: conf({ '대상 연령': '19~34세', '조사하는 달': '9월', '오래 준비한 첫 구간': '9개월 초과', '오래 준비한 묶음 이름': '아홉 달 초과' }),
  };
  const p = show(S, t);
  assert.equal(p.text('basis'), '19~34세, 각 연도 9월 기준');
  assert.equal(p.text('kEmp'), '60.0%'); assert.equal(p.text('kEmpD'), '전년보다 10.0%p 높습니다.');
  // 15 ÷ 75 = 20.0%, 전년 10 ÷ 60 = 16.7% / 70 ÷ 100, 전년 40 ÷ 100
  assert.match(p.text('minor'), /실업률20\.0%전년 16\.7%, \+3\.3%p.*9\.5개월.*아홉 달 초과 비중70\.0%전년 40\.0%, \+30\.0%p/);
  // 이름 끝 받침에 맞춘 조사: 초과로(×초과으로)
  assert.match(p.text('f3'), /9개월 초과로, 비중이 30\.0%p 늘었습니다/);
  // 한 집단이 전체와 50%p 넘게 벌어져도 선이 그림 안에 있다: 남자 100%, 여자 1% 근처
  const far = JSON.parse(JSON.stringify(t)); far.work = far.work.filter((r, i) => !i || r[2] === edu[0]).map((r, i) => (i ? [...r.slice(0, 3), r[1] === '남자' ? 1000 : 10, r[1] === '남자' ? 10 : 9, 1] : r));
  const q = show(S, far);
  for (const e of q.$('b4').querySelectorAll('.seg')) assert.ok(Number(e.getAttribute('x2')) >= 0 && Number(e.getAttribute('x2')) <= 342, e.getAttribute('x2'));
  refuse(S, t, (c) => { c.work[1][4] = 95; }, /2행 4열\(인구\(천명\)\) “100”.*105천명/);
  refuse(S, t, (c) => { c.work[2][1] = '남'; }, /3행 2열\(성별\) “남”: 남자, 여자 중 하나/);
  refuse(S, t, (c) => { c.prep.splice(2, 1); }, /2032년 줄이 없습니다/);
  refuse(S, t, (c) => { c.conf[3][1] = '3개월 이하'; }, /두 번째 구간부터/);
  refuse(S, t, (c) => { c.prep[1].splice(2, 3, 0, 0, 0); }, /2행 3열.*비중을 낼 수 없습니다/);
});

test('adult-learning-participation: 다른 자료', () => {
  const S = SLUGS[6], gen = (years, regs, ages, types) => [['연도', '지역', '연령대', '인구(명)', '참여 인원(명)', ...types], ...years.flatMap((y, i) => regs.flatMap((r) => ages.map((a) => [y, r, a, 1000, 200 + 50 * i, ...types.map((_, k) => 10 * (k + 1))])))];
  const t = { join: gen([2031, 2032, 2033], ['한빛구', '은하구', '별빛구'], seq(8, (i) => `${20 + i * 5}대 반`), ['어학', '요리', '목공', '음악']), conf: conf({ '인구 이름': '스무 살 이상 인구' }) };
  const p = show(S, t);
  // 300 ÷ 1000 = 30.0%, 전년 25.0%, 인구 1000×3×8
  assert.equal(p.text('rate'), '30.0%'); assert.equal(p.text('yoy'), '전년 25.0%에서 +5.0%p');
  assert.equal(p.text('l-pop'), '스무 살 이상 인구'); assert.equal(p.text('f-pop'), '24,000명');
  assert.equal(p.$('types').children[0].textContent, '음악960명40.0%'); // 40×24, 40 ÷ 100
  // 연도가 많아도 가로축 글자가 서로 붙지 않는다(글자 폭 약 32px)
  const long = show(S, { ...t, join: gen(seq(20, (i) => 2031 + i), ['한빛구'], ['젊은이'], ['어학']).map((r, i) => (i ? [...r.slice(0, 4), 300, r[5]] : r)) });
  const xs = long.$('trend').querySelectorAll('.yr').map((e) => Number(e.getAttribute('x')));
  assert.ok(xs.length > 2 && xs.every((x, i) => !i || x - xs[i - 1] >= 40), String(xs));
  refuse(S, t, (c) => { c.join[1][4] = 1001; }, /2행 5열.*인구\(1,000명\)보다 많습니다/);
  refuse(S, t, (c) => { c.join.splice(5, 1); }, /2031년 한빛구 40대 반 줄이 없습니다/);
  refuse(S, t, (c) => { c.join = c.join.filter((r) => r[0] !== 2032); }, /2031년 다음이 2033년/);
  refuse(S, t, (c) => { c.join = gen([2031, 2032], ['한빛구'], seq(9, (i) => `나이 ${i}`), ['어학']); }, /8개까지만/);
});

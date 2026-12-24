// 화면마다 계산 한 곳을 일부러 틀리게 바꿔, 그 화면의 테스트가 실패하는지 본다.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const M = [
  ['wage-hours-by-industry', 's+=d[key]*d.n;w+=d.n;', 's+=d[key];w+=1;', '가중평균 → 단순평균'],
  ['wage-hours-by-industry', 'diff>=DATA.longHours', 'diff>DATA.longHours', '2시간 경계'],
  ['job-vacancy-ratio-trend', 'vac/(emp+vac)*1000', 'vac/emp*1000', '빈일자리율 분모'],
  ['job-vacancy-ratio-trend', 'off/seek*100', 'vac/seek*100', '구인배수 분자'],
  ['labor-participation-by-age', '(1-b.u/100)', '(1+b.u/100)', '고용률'],
  ['labor-participation-by-age', 'm[LAST]=o.m', 'm.fill(o.m)', '직접 입력이 과거까지 바꿈'],
  ['labor-participation-by-age', 'LABEL_GAP=20', 'LABEL_GAP=15', '끝 이름표 간격'],
  ['labor-participation-by-age', 'p.s+=t.s;p.n+=t.n;', 'p.n+=t.n;', '겹친 이름표의 가운데'],
  ['foreign-workers-by-visa', '별표 1의3(영주 F-5)', '별표 1의2(영주 F-5)', '체류자격 근거'],
  ['foreign-workers-by-visa', 'Math.round((cur/prev-1)*1000)', 'Math.round((1-prev/cur)*1000)', '증감률 분모'],
  ['foreign-workers-by-visa', '.slice(0,left)', '.slice(0,0)', '구성비 합 100%'],
  ['nonregular-employment-mix', 'ratio(sum(d.counts),d.total)', 'ratio(sum(d.counts),d.total-sum(d.counts))', '비중 분모'],
  ['nonregular-employment-mix', 'sum(d.counts)>d.total+1e-9', 'sum(d.counts)>=d.total', '합계가 같은 경계'],
  ['womens-career-break-trend', 'if(v[i]<v[m])m=i;', 'if(v[i]>v[m])m=i;', 'M자 골 찾기'],
  ['womens-career-break-trend', 'ten(c,married(st.i,st.g))', 'ten(c,married(st.i,-1))', '선택 연령대 분모'],
  ['adult-learning-participation', 'return ten(c[1],c[0])}', 'return ten(c[2],c[0])}', '참여율 분자'],
  ['adult-learning-participation', 'if(f>=t){', 'if(f>t){', '시작 = 끝 연도 경계'],
  ['adult-learning-participation', '"시민참여","진로개발역량"]', '"시민참여","기타"]', '유형 이름'],
  ['adult-learning-participation', 'e=c.slice(2).reduce', 'e=c.slice(2,8).reduce', '일곱째 유형을 합계에서 뺌'],
  ['youth-employment-trend', '격상·개편되었습니다', '바뀌었습니다', '기관 개편 문구'],
  ['youth-employment-trend', 'une:T(u,e+u)', 'une:T(u,p)', '실업률 분모'],
  ['youth-employment-trend', 'long:sum(bins.slice(DATA.longFrom))', 'long:sum(bins.slice(DATA.longFrom+1))', '오래 준비 구간'],
];
const run = (slug, env) => {
  const e = { ...process.env, ...env };
  delete e.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url))], { env: e, encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
};
let missed = 0;
for (const slug of new Set(M.map((m) => m[0]))) {
  if (run(slug, {}).code !== 0) { missed++; console.log(`✖ ${slug}: 바꾸기 전부터 테스트가 실패한다`); }
}
for (const [slug, from, to, name] of M) {
  const { code, out } = run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
  // 문법 오류나 치환 실패가 아니라 기대값이 어긋나서 실패해야 검출로 친다
  const ok = code !== 0 && out.includes('ERR_ASSERTION') && !out.includes('바꿀 식이') && !out.includes('SyntaxError');
  if (!ok) missed++;
  console.log(`${ok ? '✔ 검출' : '✖ 놓침'} ${slug}: ${name}`);
}
console.log(`변이 ${M.length}건, 문제 ${missed}건`);
process.exit(missed || !M.length ? 1 : 0);

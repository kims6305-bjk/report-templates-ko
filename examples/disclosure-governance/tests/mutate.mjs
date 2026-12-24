// 화면의 계산을 한 곳씩 일부러 틀리게 바꿔 그 화면의 테스트가 실패하는지 본다. 하나라도 통과하면 종료 코드 1.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { curated } from './dom.mjs';
const CASES = [
  ['audit-sample-size', 'if(binomCdf(k,n,tdr)<=risk)', 'if(binomCdf(k,n,tdr)<=risk*1.2)'],
  ['audit-sample-size', 'var full=res.n>=N', 'var full=res.n>N'],
  ['disclosure-note-progress', 'Math.floor(s.complete*100/s.total)', 'Math.round(s.complete*100/s.total)'],
  ['disclosure-note-progress', 'if(hasReason(it)) s.complete++;', 'if(it.rs) s.complete++;'],
  ['shareholder-vote-dividend-limit', 'rule(Math.floor(p/2)+1', 'rule(Math.floor(p/2)'],
  ['shareholder-vote-dividend-limit', 'Math.max(Math.floor(base*10/11),base-room)', 'Math.floor(base*10/11)'],
  ['shareholder-vote-dividend-limit', 'att=p>0&&y>=needAtt', 'att=y>=needAtt'],
  ['shareholder-vote-dividend-limit', 's.nonvote-s.cross, p=', 's.nonvote, p='],
  ['disclosure-deadline-backplan', 'dow(n) === 6 || HOL[iso(n)]) n++', 'dow(n) === 6) n++'],
  ['disclosure-note-progress', 'DATA.year>=2027', 'DATA.year>2027'],
  ['material-event-report-check', 't>=Date.UTC(2025,6,22)', 't>Date.UTC(2025,6,22)'],
  ['annual-report-readiness', 'Math.floor(t*10/items.length)/10', 'Math.round(t*10/items.length)/10'],
  ['account-remapping-impact', '(Math.abs(st)<Math.abs(po)?st:po)', 'st'],
  ['account-remapping-impact', 'move+=Math.abs(a.amt)', 'move+=a.amt'],
  ['account-remapping-impact', 'toNon[1]+=a.amt', 'toNon[1]-=a.amt'],
  ['disclosure-deadline-backplan', "['2027-05-03', '노동절 대체'], ", ''],
  ['disclosure-deadline-backplan', 'start = prevBiz(start - 1)', 'start = start - 1'],
  ['disclosure-deadline-backplan', 'if (rows[i].end >= today)', 'if (rows[i].end > today)'],
  ['material-event-report-check', 'x*100n*U>=R.th*d', 'x*100n*U>R.th*d'],
  ['material-event-report-check', 'while(off(t,h)){', 'if(off(t,h)){'],
  ['material-event-report-check', 'return a===null||b===null?null:a>b?a:b', 'return a===null||b===null?null:a>b?b:a'],
  ['approval-authority-matrix', 'B[b].hi>sole.v', 'B[b].hi>=sole.v'],
  ['approval-authority-matrix', 'ROLES.indexOf(last)<ROLES.indexOf(top)', 'ROLES.indexOf(last)>ROLES.indexOf(top)'],
];
let missed = 0;
const env = { ...process.env };
delete env.NODE_TEST_CONTEXT; // 테스트 안에서 불려도 새 실행으로 친다
for (const [slug, from, to] of CASES) {
  const html = readFileSync(curated(slug), 'utf8');
  if (html.split(from).length !== 2) { console.log(`오류   ${slug}: 바꿀 식이 정확히 한 번 나오지 않음: ${from}`); missed++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', new URL(`./${slug}.test.mjs`, import.meta.url).pathname], { encoding: 'utf8', env: { ...env, MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to } });
  // 문법 오류로 전부 죽은 것은 검출로 치지 않는다
  const pass = Number(/^# pass (\d+)/m.exec(r.stdout)?.[1] ?? 0), fail = Number(/^# fail (\d+)/m.exec(r.stdout)?.[1] ?? 0);
  const ok = fail > 0 && pass > 0;
  if (!ok) missed++;
  console.log(`${ok ? '검출' : '놓침'}   ${slug}: ${from} → ${to || '(삭제)'} [통과 ${pass}, 실패 ${fail}]`);
}
console.log(`변이 ${CASES.length}개 중 ${CASES.length - missed}개 검출`);
process.exit(missed ? 1 : 0);

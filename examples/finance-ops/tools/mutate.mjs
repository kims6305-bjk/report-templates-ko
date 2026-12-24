// 계산을 일부러 틀리게 바꾼 사본에서 테스트가 실패하는지 본다.  node tools/mutate.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from '../tests/helpers/page.mjs';

const M = [
  ['month-end-close-checklist', '처리량 올림 → 반올림', 'Math.ceil(s.remain * 10 / biz - 1e-9) / 10', 'Math.round(s.remain * 10 / biz) / 10'],
  ['month-end-close-checklist', '기한 당일도 지연으로', 'dDiff(t.due, base) < 0; }', 'dDiff(t.due, base) <= 0; }'],
  ['journal-entry-anomaly-check', '한도와 같은 금액도 초과로', 'Math.abs(v.amount) > threshold', 'Math.abs(v.amount) >= threshold'],
  ['journal-entry-anomaly-check', '심야 시작 22시 → 23시', 'hh >= 22', 'hh >= 23'],
  ['cash-forecast-13-week', '지출 증가율 무시', 'outflow[i] += a * f;', 'outflow[i] += a;'],
  ['cash-forecast-13-week', '필요 조달액에서 유지잔액 누락', 'Math.max(0, st.keep - end[minIdx])', 'Math.max(0, -end[minIdx])'],
  ['cash-forecast-13-week', '납부일 이월에서 공휴일 무시', 'dow(t) === 6 || isHoliday(iso(t))', 'dow(t) === 6'],
  ['cash-forecast-13-week', '연휴여도 하루만 이월', 'while (dow(t) === 0', 'if (dow(t) === 0'],
  ['month-end-close-checklist', '노동절 대체공휴일 누락', '03-01 05-03 05-05', '03-01 05-05'],
  ['month-end-close-checklist', '영업일에서 공휴일 무시', '!isHoliday(dnStr(n)) && ', ''],
  ['debt-covenant-headroom', '순차입금에서 현금을 빼지 않음', 'var k, net=f.debt-f.cash;', 'var k, net=f.debt;'],
  ['debt-covenant-headroom', '소수 오차 보정 제거', 'Math.abs(x)<=1e-9*Math.max(1,Math.abs(scale)||0)?0:x', 'x'],
  ['fx-forward-hedge-simulator', '헤지 비율 누락', 'Math.round(st.dir*q*m.h*(m.f-S))', 'Math.round(st.dir*q*(m.f-S))'],
  ['fx-forward-hedge-simulator', '100% 헤지 특례 제거', 'm.h===1?', 'false?'],
  ['segregation-of-duties-check', '두 권한 중 하나만 있어도 충돌', 'if (p.perms[r.a] && p.perms[r.b]) {', 'if (p.perms[r.a] || p.perms[r.b]) {'],
  ['segregation-of-duties-check', '높음 등급 2건 → 3건', "return n >= 2 ? '높음'", "return n >= 3 ? '높음'"],
  ['ai-token-budget-calculator', '출력 단가 대신 입력 단가', 'p.outTok * m.outP', 'p.outTok * m.inP'],
  ['ai-token-budget-calculator', '소진일 하루 밀림', 'Math.ceil(x - 1e-9) - 1', 'Math.floor(x)'],
  ['automation-roi-calculator', '담당 인원 누락', 'x.cnt*x.min*x.ppl/60', 'x.cnt*x.min/60'],
  ['automation-roi-calculator', '구축비 누락', 'c.push(net*i-build)', 'c.push(net*i)'],
];

let missed = 0;
for (const [slug, what, a, b] of M) {
  const dir = fs.mkdtempSync(path.join(ROOT, '.mut-'));
  const html = fs.readFileSync(path.join(ROOT, 'curated', slug + '.html'), 'utf8');
  if (html.split(a).length !== 2) throw new Error(`${slug}: 바꿀 곳이 한 군데가 아님 → ${a}`);
  fs.writeFileSync(path.join(dir, slug + '.html'), html.replace(a, () => b));
  const env = { ...process.env, CURATED_DIR: dir };
  delete env.NODE_TEST_CONTEXT; // 남아 있으면 node가 테스트를 건너뛴다
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', path.join(ROOT, 'tests', slug + '.test.mjs')], { env, encoding: 'utf8' });
  const num = k => +(new RegExp(`^# ${k} (\\d+)`, 'm').exec(r.stdout)?.[1] ?? 0);
  const caught = r.status !== 0 && num('fail') > 0 && num('tests') > 1;
  if (!caught) missed++;
  console.log(`${caught ? '잡음  ' : '못 잡음'} ${slug} · ${what} · 실패 ${num('fail')}/${num('tests')}`);
  fs.rmSync(dir, { recursive: true });
}
console.log(`변형 ${M.length}건 중 ${M.length - missed}건을 테스트가 잡음`);
process.exit(missed ? 1 : 0);

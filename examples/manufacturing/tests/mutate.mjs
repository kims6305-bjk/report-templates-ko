// 화면의 계산 한 곳을 일부러 틀리게 바꾸고, 그 화면의 테스트가 (비교 실패로) 실패하는지 본다.
// 사용: node tests/mutate.mjs   — 하나라도 놓치면 종료코드 1
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { curated } from './dom.mjs';

const M = [
  ['content-game-exports', 'var p=(cur-prev)/prev*100;', 'var p=(cur-prev)/cur*100;'],
  ['content-game-exports', 'fmt1(v/tot[LI]*100)', 'fmt1(v/tot[LI-1]*100)'],
  ['shipbuilding-orders-backlog', 'cur=cur+o[i]-d[i];', 'cur=cur+o[i]+d[i];'],
  ['shipbuilding-orders-backlog', 'return p===0?null:(c-p)/p;', 'return (c-p)/(p||1);'],
  ['auto-parts-output-exports', 'pf=from-k,', 'pf=from-k-1,'],
  ['auto-parts-output-exports', "fmt(sum(win)/k,1)", "fmt(sum(win)/(k-1),1)"],
  ['machinery-orders-lead-lag', 'b=P.slice(l)', 'b=P.slice(0,n)'],
  ['machinery-orders-lead-lag', 'e?v:Math.round((100-v)*10)/10', 'e?v:v'],
  ['ict-exports-by-item', 'const v=r1((a-b)/b*100);', 'const v=r1((a-b)/a*100);'],
  ['ict-exports-by-item', '^(\\d{1,4}|\\d,\\d{3})(\\.\\d)?$', '^(\\d{1,4}|\\d,\\d{3})(\\.\\d+)?$'],
  ['cement-output-stock-ratio', 'const a=s-12,b=N-12,', 'const a=s-11,b=N-11,'],
  ['cement-output-stock-ratio', 'ratio:stock[N-1]/avg*100', 'ratio:stock[N-2]/avg*100'],
  ['textile-apparel-exports', '*x.w},0)/WSUM', '*x.w},0)/100'],
  ['textile-apparel-exports', 's+=mon(k,id,t-i);return s', 's+=mon(k,id,t-1-i);return s'],
  ['refinery-petrochemical-utilization', 'if(j-i>=2&&', 'if(j-i>=1&&'],
  ['refinery-petrochemical-utilization', 'p[0]<=j&&p[1]>i', 'p[0]<=j&&p[1]>=i'],
  ['cement-output-stock-ratio', 'd=(hi-lo)*.04;', 'd=0;'],
  ['machinery-orders-lead-lag', '(l.x+(hasR?tw:6))', '(l.x+(hasR?-44:6))'],
  ['machinery-orders-lead-lag', 'Math.ceil(80*(n-1)/iw)', 'Math.ceil(64*(n-1)/iw)'],
  ['refinery-petrochemical-utilization', 'text(x,PB+17,', 'text(x,Y(s.rate[d.b])+24,'],
  ['home-appliance-shipments', 'return p?signed((c/p-1)*100', 'return p?signed((p/c-1)*100'],
  ['home-appliance-shipments', 'x.idx[i]*x.weight},0)/w', 'x.idx[i]},0)/w'],
];

const run = (slug, env = {}) => new Promise((done) => {
  const full = { ...process.env, ...env };
  delete full.NODE_TEST_CONTEXT; // 남아 있으면 하위 node --test가 파일을 건너뛰고 0건으로 끝난다
  const p = spawn(process.execPath, ['--test', '--test-timeout=20000', fileURLToPath(new URL(`./${slug}.test.mjs`, import.meta.url))], { env: full, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => done({ code, out, ran: Number(/^(?:ℹ|#) tests (\d+)/m.exec(out)?.[1] ?? 0) }));
});

let bad = 0;
const say = (ok, line) => { if (!ok) bad++; console.log((ok ? '검출 ' : '실패 ') + line); };
const slugs = readdirSync(new URL('../curated/', import.meta.url)).map((f) => f.replace('.html', ''));
for (const s of slugs) if (!M.some((m) => m[0] === s)) say(false, s + ': 변이가 없다');

const jobs = [
  // 바꾸지 않았을 때는 통과해야 변이 실패가 뜻이 있다
  ...slugs.map((s) => async () => { const r = await run(s); if (r.code !== 0 || r.ran === 0) say(false, `${s}: 원본이 실패하거나 실행된 테스트가 없다(${r.ran}건)`); }),
  ...M.map(([slug, from, to]) => async () => {
    if (readFileSync(curated(slug), 'utf8').split(from).length !== 2) return say(false, `${slug}: 바꿀 식이 정확히 한 번 나오지 않는다: ${from}`);
    const r = await run(slug, { MUTATE_SLUG: slug, MUTATE_FROM: from, MUTATE_TO: to });
    say(r.ran > 0 && r.code !== 0 && /ERR_ASSERTION/.test(r.out), `${slug}: ${from}  →  ${to}`);
  }),
];
await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => { while (jobs.length) await jobs.shift()(); }));
console.log(`변이 ${M.length}건, 문제 ${bad}건`);
process.exit(bad ? 1 : 0);

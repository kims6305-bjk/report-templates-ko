// manifest 모양과 curated 1:1 검사. node tests/check.mjs
import { readFileSync, readdirSync } from 'node:fs';
const TOPIC = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '경제·산업 통계', '개발·AI 도구', '업무 도구'];
const SHAPE = ['trend', 'compare', 'cashflow', 'plan-actual', 'checklist', 'calculator', 'other'];
const root = new URL('../', import.meta.url), bad = [];
const m = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'));
const files = readdirSync(new URL('curated/', root)).map((f) => f.replace(/\.html$/, '')).sort();
if (!m.length || JSON.stringify(m.map((x) => x.slug).sort()) !== JSON.stringify(files)) bad.push('manifest와 curated가 1:1이 아님');
if (new Set(m.map((x) => x.source_id)).size !== m.length) bad.push('source_id 중복');
for (const x of m) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(x.slug)) bad.push(x.slug + ': slug 모양');
  for (const k of ['title', 'source_id', 'description']) if (!x[k]) bad.push(`${x.slug}: ${k} 없음`);
  if (!TOPIC.includes(x.topic)) bad.push(x.slug + ': topic');
  if (!SHAPE.includes(x.shape)) bad.push(x.slug + ': shape');
  if (!x.fixed?.length) bad.push(x.slug + ': fixed 없음');
  if (!Array.isArray(x.law_constants) || x.law_constants.some((l) => !l.name || !l.value || !l.basis || !["맞음", "틀림", "미확인", "수정함", "가정"].includes(l.verdict) || l.checked_at !== "2026-12-24" || !/^https:/.test(l.source_url))) bad.push(x.slug + ': law_constants');
}
console.log(bad.length ? bad.join('\n') : `통과: 화면 ${m.length}개`);
process.exit(bad.length ? 1 : 0);

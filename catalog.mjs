// examples/*/manifest.json → catalog.json, CATALOG.md, index.html. 화면을 더하거나 뺀 뒤 실행한다.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const at = (p) => new URL(p, import.meta.url);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const SHAPE = { trend: '연도·기간 추이', compare: '대상 비교', cashflow: '수입·지출·잔액', 'plan-actual': '계획 대비 실적', checklist: '체크리스트', calculator: '계산기', other: '기타' };
const TOPICS = ['결산·회계', '세무·신고', '급여·인사', '자금·채권', '공시·내부통제', '업무 도구', '개발·AI 도구', '경제·산업 통계'];
const TEMPLATES = [
  ['trend', '기간별 추이', '항목별 금액이나 수량이 기간마다 어떻게 바뀌는지 볼 때'], ['compare', '사업장·회사 비교', '여러 대상을 같은 지표로 나란히 볼 때'],
  ['cashflow', '수입·지출·잔액 흐름', '들어온 돈과 나간 돈, 남은 돈을 기간별로 볼 때'], ['plan-actual', '계획 대비 실적', '예산과 실적의 차이, 유리·불리를 볼 때'],
  ['checklist', '체크리스트·진행 현황', '담당자별 진행 상황과 지난 기한을 볼 때'],
];

const list = TEMPLATES.map(([slug, title, description]) => ({ slug, title, description, kind: 'template', topic: '공용 템플릿', shape: slug, path: `templates/dist/${slug}.html`, preview: `previews/template-${slug}.jpg`, law: 0 }));
for (const g of readdirSync(at('examples')).sort()) {
  for (const x of JSON.parse(readFileSync(at(`examples/${g}/manifest.json`), 'utf8'))) {
    if (!TOPICS.includes(x.topic) || !SHAPE[x.shape]) throw new Error(`${g}/${x.slug}: 주제나 모양이 목록에 없음 (${x.topic}, ${x.shape})`);
    list.push({ slug: x.slug, title: x.title.replace(/\s*\bv\d+\b/, ''), description: x.description, kind: 'example', topic: x.topic, shape: x.shape, path: `examples/${g}/curated/${x.slug}.html`, preview: `previews/${x.slug}.jpg`, law: x.law_constants.length });
  }
}
const ex = list.filter((c) => c.kind === 'example').sort((a, b) => TOPICS.indexOf(a.topic) - TOPICS.indexOf(b.topic) || a.title.localeCompare(b.title, 'ko'));
const tpl = list.filter((c) => c.kind === 'template');
const slugs = new Set(list.map((c) => c.path.split('/').pop()));
if (new Set(ex.map((c) => c.slug)).size !== ex.length) throw new Error('slug가 겹칩니다: ' + ex.map((c) => c.slug).filter((s, i, a) => a.indexOf(s) !== i));
for (const c of list) if (!existsSync(at(c.path)) || !existsSync(at(c.preview))) throw new Error(`파일 없음: ${c.path} 또는 ${c.preview}`);
writeFileSync(at('catalog.json'), JSON.stringify([...tpl, ...ex], null, 1) + '\n');

const by = TOPICS.map((t) => [t, ex.filter((c) => c.topic === t)]).filter(([, l]) => l.length);
writeFileSync(at('CATALOG.md'), `# 완성 예시 ${ex.length}개\n\n그림을 보고 고르려면 \`index.html\`을 여세요. 이름과 숫자는 모두 가상입니다. "법령"이 붙은 화면은 세율이나 기한 같은 값이 들어 있으니 쓰기 전에 원문을 확인하세요.\n\n${by.map(([t, l]) => `- ${t}: ${l.length}개`).join('\n')}\n\n${by.map(([t, l]) => `## ${t}\n\n${l.map((c) => `- [${c.title}](${c.path})${c.law ? ' (법령)' : ''}: ${c.description}`).join('\n')}`).join('\n\n')}\n`);

const item = (c) => `<li${c.kind === 'example' ? ` data-topic="${esc(c.topic)}" data-shape="${c.shape}" data-find="${esc(`${c.title} ${c.description}`.toLowerCase().replace(/\s/g, ''))}"` : ''}><a href="${c.path}"><img src="${c.preview}" alt="" width="800" height="500" loading="lazy" decoding="async"><strong>${esc(c.title)}</strong></a><p>${esc(c.description)}</p><p class="meta">${c.kind === 'example' ? esc(c.topic) + ', ' : ''}${SHAPE[c.shape]}${c.law ? ' <span class="law">법령·기준 값 포함, 쓰기 전 확인</span>' : ''}</p></li>`;
const opts = (xs) => xs.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
const css = /<style>([\s\S]*?)<\/style>/.exec(readFileSync(at('index.html'), 'utf8'))[1].trim();
writeFileSync(at('index.html'), `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>보고 화면 템플릿 모음</title>
<style>
${css}
</style>
<header><h1>보고 화면 템플릿 모음</h1><p>엑셀 표를 붙여넣고 제목과 단위만 바꾸면 보고 화면이 됩니다. 워드나 PDF라면 쓰고 있는 AI에게 정리를 맡기고 답을 붙여넣으세요. 템플릿은 설치도 인터넷 연결도 필요 없고, 넣은 자료를 밖으로 보내지 않습니다.</p>
<p>아래 화면의 이름과 숫자는 모두 가상입니다. 통계 화면은 맨 위 "내 자료 넣기"에 엑셀 표를 붙여넣어 바꿀 수 있습니다.</p></header>
<main><h2>공용 템플릿</h2><ul id="tpl">
${tpl.map(item).join('\n')}
</ul>
<h2>완성 예시 ${ex.length}개</h2><div class="bar"><label>찾기<input id="q" type="search" placeholder="예: 부가세, 재고, 환율" autocomplete="off"></label><label>주제<select id="t"><option value="">전체</option>${opts(by.map(([t, l]) => [t, `${t} (${l.length})`]))}</select></label>
<label>자료 모양<select id="s"><option value="">전체</option>${opts(Object.entries(SHAPE).filter(([k]) => ex.some((c) => c.shape === k)))}</select></label><p id="n" aria-live="polite">${ex.length}개</p></div>
<ul id="ex">
${ex.map(item).join('\n')}
</ul></main>
<footer>세율, 한도, 기한은 2026-12-24에 공개 원문과 대조했습니다. 확인하지 못한 값은 각 화면에 적었습니다. 신고나 결산에 쓰기 전에 원문을 다시 확인하세요.</footer>
<script>const $=i=>document.getElementById(i),L=[...document.querySelectorAll('#ex li')];function f(){const q=$('q').value.toLowerCase().replace(/\\s/g,'');let n=0;for(const x of L){x.hidden=!!($('t').value&&x.dataset.topic!==$('t').value||$('s').value&&x.dataset.shape!==$('s').value||q&&!x.dataset.find.includes(q));n+=!x.hidden}$('n').textContent=n?n+'개':'맞는 화면이 없습니다. 찾는 말을 줄이거나 주제를 전체로 바꿔 보세요.'}$('q').oninput=$('t').onchange=$('s').onchange=f;f()</script></html>
`);
console.log(`템플릿 ${tpl.length}개, 예시 ${ex.length}개`, by.map(([t, l]) => `${t} ${l.length}`).join(', '), slugs.size === list.length ? '' : '(파일 이름 겹침은 폴더가 달라 무방)');

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { build, IDS } from '../build.mjs';
import { open } from '../testlib/fake-dom.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url);
const page = (id) => readFileSync(at(`dist/${id}.html`), 'utf8');
const sample = (id) => readFileSync(at(`samples/${id}.tsv`), 'utf8');
const OK = {
  trend: '항목\t2025\t2026\n새항목\t10\t12', compare: '지점\t매출\n새항목\t10', cashflow: '기간\t수입\t지출\n새항목\t10\t3',
  'plan-actual': '항목\t계획\t실적\n새항목\t10\t12', checklist: '업무\t상태\n새항목\t완료',
};
const BAD = { trend: '항목\t2025\nX\t1x', compare: '지점\t매출\nX\t1x', cashflow: '기간\t수입\t지출\nX\t1x\t3', 'plan-actual': '항목\t계획\t실적\nX\t1x\t2', checklist: '업무\t기한\t상태\nX\t1x\t완료' };
const view = (w) => ['out-title', 'out-meta', 'out-desc', 'summary', 'chart', 'table', 'notes', 'view'].map((k) => w.els[k]?.innerHTML ?? '');
const paste = async (w, text) => { w.els.paste.value = text; await w.els.apply.fire('click'); if (!w.els.review.hidden) await w.els.confirm.fire('click'); };

test('dist 5개가 최신 소스와 같고 외부 주소가 없다', () => {
  assert.equal(readdirSync(at('dist')).filter((f) => f.endsWith('.html')).length, 5);
  for (const id of IDS) {
    const h = page(id);
    assert.equal(h, build(id).html, `${id}: node build.mjs를 다시 실행하세요`);
    assert.equal(sample(id), build(id).tsv);
    assert.ok(!/https?:|\/\/[a-z0-9-]+\.[a-z]|@import|\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|<link|\bsrc=/i.test(h), id);
    for (const t of ['paste', 'apply', 'title', 'unit', 'error', 'sample-badge', 'chart', 'table', 'save-html', 'export-csv']) assert.equal(h.split(`data-testid="${t}"`).length, 2, `${id}/${t}`);
    const js = /<script id="app-script">([\s\S]*?)<\/script>/.exec(h)[1];
    assert.ok(h.includes(`script-src 'sha256-${createHash('sha256').update(js).digest('base64')}'`));
    for (const m of h.matchAll(/<label for="([^"]+)"/g)) assert.ok(h.includes(` id="${m[1]}"`), m[1]);
  }
});

for (const id of IDS) {
  test(`${id}: 샘플 → 적용 → 오류 → 저장 → 복원 → 되돌리기`, async () => {
    const w = open(page(id));
    const { els } = w;
    assert.equal(els['sample-badge'].hidden, false);
    assert.ok(els.table.innerHTML.includes('<tbody>') && els.chart.innerHTML.includes('<svg'));
    const first = view(w);

    await paste(w, OK[id]);
    assert.equal(els.error.hidden, true, els.error.innerHTML);
    assert.equal(els['sample-badge'].hidden, true);
    assert.ok(els.table.innerHTML.includes('새항목'));
    assert.ok(!/가상|백만원/.test(view(w).join('')), '샘플의 제목·단위·출처가 남지 않는다');

    els.title.value = '내 <b>제목</b>'; await els.title.fire('input');
    els.unit.value = '천원'; await els.unit.fire('input');
    els.source.value = '내부 자료'; await els.source.fire('input');
    if (id === 'cashflow') { els.input.value = '△5'; await els.input.fire('change'); assert.ok(els.summary.innerHTML.includes('>-5<') && els.summary.innerHTML.includes('>2<')); }
    const good = view(w);

    await paste(w, BAD[id]);
    assert.equal(els.error.hidden, false);
    assert.match(els.error.innerHTML, /2행 2열/);
    assert.deepEqual(view(w), good, '오류 뒤에도 직전 화면 유지');

    await els.title.fire('input');
    assert.equal(els.error.hidden, false, '제목을 고쳐도 표 오류는 남는다');

    await els['save-html'].fire('click');
    assert.ok(els.status.innerHTML.includes('아직 적용하지 않은'));
    const saved = w.downloads.at(-1);
    assert.match(saved.name, /^내 _b_제목__b_\.html$/);
    const again = open(saved.text);
    assert.deepEqual(view(again), good, '다시 열면 그대로');
    assert.equal(again.els['sample-badge'].hidden, true);
    assert.equal(again.els.title.value, '내 <b>제목</b>');
    assert.equal(again.els.paste.value, OK[id]);
    await again.els['save-html'].fire('click');
    assert.equal(again.downloads[0].text, saved.text, '다시 저장해도 같은 파일');

    await again.els['export-csv'].fire('click');
    assert.ok(again.downloads.at(-1).text.includes('새항목'));
    await again.els.reset.fire('click');
    assert.deepEqual(view(again), first);
    assert.equal(again.els['sample-badge'].hidden, false);
  });

  test(`${id}: 붙여넣은 글자는 실행되지 않는다`, async () => {
    const evil = `</script><script>alert(1)</script><img src=x onerror=alert(1)>`;
    const w = open(page(id));
    await paste(w, OK[id].replaceAll('새항목', evil));
    assert.equal(w.els.error.hidden, true, w.els.error.innerHTML);
    for (const k of ['title', 'unit', 'source', 'desc']) { w.els[k].value = evil; await w.els[k].fire('input'); }
    await w.els['save-html'].fire('click');
    const text = w.downloads[0].text;
    assert.equal(text.split(/<script/i).length, page(id).split(/<script/i).length);
    assert.ok(!/<img|<script>alert/i.test(text));
    const again = open(text);
    const rendered = ['out-meta', 'summary', 'chart', 'table', 'notes', 'view'].map((k) => again.els[k]?.innerHTML ?? '').join('');
    assert.ok(rendered.includes('&lt;img') && !/<img|<script/i.test(rendered));
    await paste(again, BAD[id].replace('1x', evil));
    assert.ok(again.els.error.hidden === false && !/<img|<script/i.test(again.els.error.innerHTML));
  });

  test(`${id}: 샘플 표를 붙여넣어도 적용된다`, async () => {
    const w = open(page(id));
    await paste(w, sample(id));
    assert.equal(w.els.error.hidden, true);
    assert.equal(w.els['sample-badge'].hidden, true);
  });
}

test('적용한 표 위에 다시 붙여넣으면 덧붙지 않고 바뀐다', async () => {
  const w = open(page('trend'));
  await paste(w, OK.trend);
  await w.els.paste.fire('paste');
  assert.equal(w.els.paste.selected, true);
});

test('CSV 파일 열기, 손상된 저장 내용', async () => {
  const w = open(page('trend'));
  const bytes = new TextEncoder().encode('항목,2025,2026\r\n파일항목,"1,000","△2,000"\r\n');
  w.els.file.files = [{ size: bytes.length, arrayBuffer: async () => bytes.buffer }];
  await w.els.file.fire('change');
  await w.els.confirm.fire('click');
  assert.ok(w.els.table.innerHTML.includes('파일항목') && w.els.table.innerHTML.includes('-2,000'), w.els.error.innerHTML);
  const broken = open(page('trend').replace('id="app-state">null<', 'id="app-state">{"v":1}<'));
  assert.equal(broken.els.error.hidden, false);
  assert.equal(broken.els['sample-badge'].hidden, false);
});

test('USAGE.md와 샘플이 있다', () => {
  const u = readFileSync(at('USAGE.md'), 'utf8');
  for (const id of IDS) assert.ok(u.includes(`${id}.html`) && existsSync(at(`samples/${id}.tsv`)));
});

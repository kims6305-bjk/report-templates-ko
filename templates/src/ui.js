/* 화면 연결. 계산과 문자열 조립은 core.js와 템플릿이 맡는다. */
(function (root) {
  'use strict';
  const C = root.TplCore;
  const T = root.TplPage;
  const doc = root.document;
  const $ = (id) => doc.getElementById(id);
  const { html } = C;

  // 화면을 건드리기 전의 깨끗한 조각을 잡아 둔다. 저장 파일은 이것으로 다시 조립한다.
  const pieces = {
    css: $('app-style').textContent,
    js: $('app-script').textContent,
    shell: $('app').innerHTML,
    csp: doc.querySelector('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'),
  };

  let state;
  let result;
  let dirty = false;

  const say = (msg) => { $('status').textContent = msg; };
  const put = (id, safe) => { $(id).innerHTML = String(safe); };
  const today = () => {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  };

  function showErrors(errors) {
    const box = $('error');
    box.hidden = !errors.length;
    $('paste').setAttribute('aria-invalid', String(errors.length > 0));
    if (!errors.length) { box.innerHTML = ''; return; }
    $('paste-box').open = true;
    put('error', html`<p><b>고칠 곳 ${errors.length}군데.</b> 오른쪽(아래) 화면은 직전 정상 상태 그대로입니다.</p><ul>${errors.slice(0, 8).map((e) => html`<li>${C.errorText(e)}</li>`)}</ul>${errors.length > 8 ? html`<p>외 ${errors.length - 8}건</p>` : ''}`);
  }

  /** 새 상태를 계산해 보고 성공할 때만 화면에 반영한다. */
  function commit(next, keepErrors) {
    const r = C.evaluate(T, next);
    // 제목만 고쳤는데 아직 안 고친 표 오류가 사라지면 안 된다
    if (r.errors.length || !keepErrors) showErrors(r.errors);
    if (r.errors.length) return false;
    state = next;
    result = r;
    render();
    return true;
  }

  function drawChart() {
    put('chart', T.chart(result.model, state, $('chart').clientWidth || 900));
  }
  function render() {
    const m = state.meta;
    $('sample-badge').hidden = !state.sample;
    $('out-title').textContent = m.title || T.name;
    doc.title = m.title || T.name;
    const unit = m.unit || result.model.unit || '';
    put('out-meta', [
      T.needsDate ? '' : unit ? html`<span>단위: ${unit}</span>` : T.id === 'compare' ? '' : html`<span class="todo">단위를 넣어 주세요</span>`,
      m.asOf ? html`<span>기준일: ${m.asOf}</span>` : '',
      m.source ? html`<span>출처: ${m.source}</span>` : '',
    ].join(''));
    $('out-desc').textContent = m.desc;
    $('out-desc').hidden = !m.desc;
    put('summary', T.summary(result.model, state));
    if (T.view) {
      const opts = T.viewOptions(result.model);
      const now = opts.some((o) => o.value === state.view) ? state.view : opts[0].value;
      put('view', html`${opts.map((o) => html`<option value="${o.value}">${C.cut(o.label, 40)}</option>`)}`);
      $('view').value = now;
    }
    drawChart();
    put('table', C.renderTable(T.table(result.model, state), m.title || T.name));
    $('notes').hidden = !result.notices.length;
    put('notes', html`${result.notices.map((n) => html`<li>${n}</li>`)}`);
    const ev = result.review.evidence;
    $('evidence').hidden = !ev.length;
    $('evidence-title').textContent = `숫자 출처 ${ev.length}개`;
    put('evidence-body', ev.length ? C.renderEvidence(ev) : '');
  }
  /** 입력칸을 상태에 맞춘다. */
  function fill() {
    for (const k of C.META) $(k).value = state.meta[k];
    if (T.inputLabel) $('input').value = state.input;
    $('paste').value = state.sample ? '' : state.text;
    // 내 표가 들어 있으면 접고, 샘플이거나 고칠 오류가 있으면 펼친다
    $('paste-box').open = state.sample || !$('error').hidden;
  }

  const touched = () => { dirty = true; };
  const withMeta = (k, v) => Object.assign({}, state, { meta: Object.assign({}, state.meta, { [k]: v }) });

  /** 입력칸 전체로 만든 다음 상태. 확인할 때와 적용할 때 똑같이 다시 만든다. */
  function draft() {
    const text = C.normalizeText($('paste').value);
    // 아직 반영되지 않은 입력칸(오류로 거부된 값 포함)도 함께 읽는다
    let base = Object.assign({}, state, { meta: Object.assign({}, state.meta) });
    for (const k of C.META) base.meta[k] = $(k).value;
    if (T.inputLabel) base.input = $('input').value;
    return !text.trim() && state.sample ? null : C.nextState(T, base, text, today());
  }
  const closeReview = () => { $('review').hidden = true; };
  /** 화면을 바꾸기 전에 어떻게 읽었는지 먼저 보여 준다. */
  function check() {
    closeReview();
    const next = draft();
    if (!next) { showErrors(C.readGrid('').errors); return; }
    const r = C.evaluate(T, next);
    showErrors(r.errors);
    if (r.errors.length) { say('읽지 못했습니다. 고칠 곳을 확인하세요.'); return; }
    const n = r.review.attention;
    $('review-title').textContent = n ? `확인할 것이 ${n}개 있습니다` : '이렇게 읽었습니다';
    $('review').className = n ? 'review attention' : 'review';
    $('confirm').textContent = n ? '확인했고, 화면에 적용' : '화면에 적용';
    put('review-body', C.renderReview(r.review, next.meta.unit || r.model.unit || (T.id === 'compare' ? '지표별' : '')));
    $('review').hidden = false;
    $('review-title').focus();
    say('');
  }
  function apply() {
    const next = draft();
    if (!next || !commit(next)) { closeReview(); say('적용하지 못했습니다. 고칠 곳을 확인하세요.'); return; }
    closeReview();
    touched();
    fill();
    $('paste-toggle').focus(); // 방금 누른 단추가 접히면서 초점을 잃지 않게
    say(`표를 적용했습니다. 자료 ${C.readGrid(state.text).rows.length}행.`);
  }

  async function openFile(file) {
    if (!file) return;
    try {
      if (file.size > 5e6) throw new Error('파일이 5MB를 넘습니다. 필요한 표만 남겨 다시 저장해 주세요.');
      $('paste').value = C.normalizeText(C.decodeBytes(await file.arrayBuffer()));
      check();
    } catch (e) {
      showErrors([{ message: e.message }]);
    }
  }

  function download(name, text, type) {
    const url = root.URL.createObjectURL(new root.Blob([text], { type }));
    const a = doc.createElement('a');
    a.href = url;
    a.download = name;
    doc.body.appendChild(a);
    a.click();
    a.remove();
    root.setTimeout(() => root.URL.revokeObjectURL(url), 10000);
  }
  const baseName = () => (state.sample ? '샘플_' : '') + (state.meta.title || T.name);
  const pending = () => {
    const t = C.normalizeText($('paste').value);
    return t.trim() !== '' && t !== state.text ? ' 붙여넣고 아직 적용하지 않은 표는 들어 있지 않습니다.' : '';
  };

  $('apply').addEventListener('click', check);
  $('confirm').addEventListener('click', apply);
  $('cancel').addEventListener('click', () => { closeReview(); $('paste').focus(); });
  $('paste').addEventListener('input', closeReview); // 확인한 내용과 다른 글이 적용되지 않게
  $('copy-prompt').addEventListener('click', async () => {
    $('prompt').select();
    let ok = false;
    try { await root.navigator.clipboard.writeText($('prompt').value); ok = true; } catch (e) { ok = !!doc.execCommand && doc.execCommand('copy'); }
    say(ok ? '지시문을 복사했습니다. 쓰는 AI에 자료와 함께 붙여넣으세요.' : '자동 복사가 막혀 있습니다. 선택된 지시문을 Ctrl+C(맥은 ⌘C)로 복사하세요.');
  });
  $('paste').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); check(); } });
  // 이미 적용한 표 뒤에 새 표가 덧붙어 두 배가 되는 일을 막는다
  $('paste').addEventListener('paste', () => { if (!state.sample && C.normalizeText($('paste').value) === state.text) $('paste').select(); });
  $('file').addEventListener('change', async () => { await openFile($('file').files[0]); $('file').value = ''; });
  for (const k of C.META) {
    $(k).addEventListener(k === 'asOf' ? 'change' : 'input', () => { if (commit(withMeta(k, $(k).value), !(k === 'asOf' && T.needsDate))) touched(); });
  }
  if (T.inputLabel) $('input').addEventListener('change', () => { if (commit(Object.assign({}, state, { input: $('input').value }))) touched(); });
  if (T.view) $('view').addEventListener('change', () => { if (commit(Object.assign({}, state, { view: $('view').value }))) touched(); });

  $('save-html').addEventListener('click', () => {
    download(C.fileName(baseName()) + '.html', C.buildPage(Object.assign({}, pieces, { title: state.meta.title || T.name, state })), 'text/html;charset=utf-8');
    dirty = false;
    say('저장 파일을 만들었습니다. 내려받기 폴더를 확인하세요.' + pending());
  });
  $('export-csv').addEventListener('click', () => {
    download(C.fileName(baseName()) + '.csv', C.toCsv(T.table(result.model, state)), 'text/csv;charset=utf-8');
    say('CSV 파일을 만들었습니다. 내려받기 폴더를 확인하세요.' + pending());
  });
  $('print').addEventListener('click', () => root.print());
  $('reset').addEventListener('click', () => {
    if (!state.sample && !root.confirm('넣은 표와 제목을 지우고 샘플로 되돌릴까요? 필요하면 먼저 HTML로 저장하세요.')) return;
    commit(C.sampleState(T));
    fill();
    closeReview();
    dirty = false;
    say('샘플로 되돌렸습니다.');
  });

  let timer;
  root.addEventListener('resize', () => { root.clearTimeout(timer); timer = root.setTimeout(drawChart, 120); });
  root.addEventListener('beforeunload', (e) => { if (dirty && !state.sample) e.preventDefault(); });

  // 시작: 저장된 내용이 있으면 복원, 없으면 샘플
  let saved = null;
  let broken = false;
  try { saved = JSON.parse($('app-state').textContent); } catch (e) { broken = true; }
  if (saved && !C.validState(T, saved)) { saved = null; broken = true; }
  if (!saved || !commit(saved)) {
    const errors = saved ? C.evaluate(T, saved).errors : broken ? [{ message: '저장된 내용이 손상되어 읽지 못했습니다. 샘플을 대신 보여 줍니다.' }] : [];
    commit(C.sampleState(T));
    showErrors(errors);
  }
  fill();
})(globalThis);

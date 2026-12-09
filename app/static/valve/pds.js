/* PDS 분석 — Process Data Sheet screens (valve46, user 2026-11-27: 'PDS 분석되는 메뉴도 새로 만들자').
 * ?kind=pds : PDS 현황 (document numbers · uploaded Revs · tags · sections) · PDS Tag 목록 (what the newest Rev. says) ·
 * Rev. 비교 (two Revs. of one number, tag by tag · column by column — app/valve/pdsrev.py) · PDS 올리기 (Document Management).
 * Data: /api/valve/projects/{pid}/pds/* .  Uses the Valve page's helpers through window.VALVE (valve.js). */
(() => {
'use strict';
const V = window.VALVE;
if (!V) return;
const { S, Q, LS, api, esc, toast, download, $, $$ } = V;
if ((Q.get('kind') || '').toLowerCase() !== 'pds') return;

const P = { q: '', doc: '', sec: '', cdoc: Q.get('doc') || '', old: null, nw: null, st: '', lv: '', cq: '', open: new Set() };
const LV = { High: 'lv-h', Med: 'lv-m', Min: 'lv-n' };
const STC = { Changed: 'st-c', 'No Change': 'st-0', New: 'st-n', Delete: 'st-d', 'Tag 변경': 'st-r' };
const day = t => (t || '').replace('T', ' ').slice(0, 16);
const lv = l => l ? `<span class="plv ${LV[l] || ''}">${esc(l)}</span>` : '';
const stp = s => `<span class="pst ${STC[s] || ''}">${esc(s)}</span>`;

function buildMenu() {
  const M = [['pdash', '▦', 'PDS 현황'], ['pin', '⇪', '비교 검토 준비'], ['prv', '✔', '최종 검토 (PR Review)'], ['psum', 'Σ', '변경 Summary'], ['pcmp', '⇆', 'Rev. 비교'], ['ptags', '☷', 'PDS Tag 목록'], ['docs', '▤', 'PDS 올리기']];
  window.INST_VIEWS = M.map(m => m[0]);
  window.PDS_PAGE = true;
  window.DOC_KINDS = ['process'];                         // this page uploads PDS only (kept on the base project · 공통 자료)
  window.INST_CRUMB = 'PDS 분석';
  $('#menu').innerHTML = M.map(([v, ic, l]) => `<button data-v="${v}"><i>${ic}</i>${l}</button>`).join('');
  for (const [v] of M) if (!$('#v-' + v)) { const sec = document.createElement('section'); sec.className = 'view'; sec.id = 'v-' + v; $('#views').append(sec); }
  const sm = $('#nav .brand small'); if (sm) sm.textContent = 'PDS 분석';
  const bb = $('#nav .brand b'); if (bb) bb.textContent = 'Process Data Sheet';
  document.title = 'PDS 분석 — Process Data Sheet';
  const cb = $('#crumb > b:last-child'); if (cb) cb.textContent = 'PDS 분석';
}

const xl = (doc, lang, o, n) => download(`/projects/${S.pid}/pds_revcompare.xlsx?lang=${lang}` + (doc ? `&doc_no=${encodeURIComponent(doc)}` : '') + (o ? `&old=${o}` : '') + (n ? `&new=${n}` : ''))
  .then(r => toast(`PDS Rev. 비교 Excel (${lang === 'en' ? 'English' : '한글'}) — 문서 ${r.headers.get('X-Count')}개`)).catch(e => toast(e.message, 1));
const xlBtns = (doc, o, n) => `<button data-xl="ko" data-doc="${esc(doc || '')}" ${o ? `data-o="${o}" data-n="${n}"` : ''}>⇩ Excel (한글)</button>`
  + `<button data-xl="en" data-doc="${esc(doc || '')}" ${o ? `data-o="${o}" data-n="${n}"` : ''}>⇩ Excel (English)</button>`;
function bindXl(el) { $$('[data-xl]', el).forEach(b => b.onclick = e => { e.stopPropagation(); xl(b.dataset.doc, b.dataset.xl, +b.dataset.o || 0, +b.dataset.n || 0); }); }
/* valve58 (user 2026-11-28: '입력된 PDS title 별로 · 사용자 선택별로 · 전체를 볼 수 있도록') — one selector on every screen:
   [전체] and one chip per PDS (number · its title).  A chip's name = that PDS alone · its checkbox = add / remove (any set). */
P.docs = new Set(LS.get('pds.docs', []));                 // empty = all
const inSel = dn => !P.docs.size || P.docs.has(dn);
const short = t => { const m = String(t || '').match(/\b(?:IN|AT|FOR)\s+([A-Z0-9][A-Z0-9 \-]{2,40})$/i); return m ? m[1].trim() : ''; };   // '… IN <AREA>' → the area words
function docBar(docs, onlyRevised) {
  const list = docs.filter(d => !onlyRevised || d.revs.length >= 2);
  [...P.docs].forEach(dn => { if (!docs.some(d => d.doc_no === dn)) P.docs.delete(dn); });
  return `<div class="pdbar" title="PDS 고르기 — 이름을 누르면 그 PDS 만 · 네모를 누르면 여러 개 · '전체' 는 모두"><button data-pd="" class="${P.docs.size ? '' : 'on'}">전체 <b>${list.length}</b></button>
    ${list.map(d => `<span class="pdc ${P.docs.has(d.doc_no) ? 'on' : ''}" title="${esc(d.title || d.doc_no)}"><input type="checkbox" data-pdc="${esc(d.doc_no)}" ${P.docs.has(d.doc_no) ? 'checked' : ''}>
      <button data-pd="${esc(d.doc_no)}"><b>${esc(d.doc_no)}</b>${d.area ? ` <i>${esc(d.area)}</i>` : ''}${d.title ? ` <small>${esc(short(d.title) || d.title.slice(0, 44))}</small>` : ''}</button></span>`).join('')}</div>`;
}
function bindDocBar(el, redraw) {
  const done = () => { LS.set('pds.docs', [...P.docs]); redraw(); };
  $$('.pdbar [data-pd]', el).forEach(b => b.onclick = () => { P.docs = new Set(b.dataset.pd ? [b.dataset.pd] : []); done(); });
  $$('.pdbar [data-pdc]', el).forEach(c => c.onchange = () => { if (c.checked) P.docs.add(c.dataset.pdc); else P.docs.delete(c.dataset.pdc); done(); });
}
const getSum = async fresh => (!fresh && P.sumC) || (P.sumC = await api('GET', `/projects/${S.pid}/pds/summary`));
function goCmp(doc, o, n) { P.docs = new Set([doc]); LS.set('pds.docs', [doc]); P.cdoc = doc; P.old = o || null; P.nw = n || null; P.st = ''; P.lv = ''; P.only = null; P.sus = false; P.open = new Set(); V.go('pcmp'); }
const counts = c => c ? `<span class="pcnt">${['High', 'Med', 'Min'].map(l => c[`changed_${l.toLowerCase()}`] ? `${lv(l)} ${c[`changed_${l.toLowerCase()}`]}` : '').filter(Boolean).join(' ')}
  · ${stp('Changed')} ${c.Changed || 0} · ${stp('No Change')} ${c['No Change'] || 0} · ${stp('New')} ${c.New || 0} · ${stp('Delete')} ${c.Delete || 0}${c['Tag 변경'] ? ` · ${stp('Tag 변경')} ${c['Tag 변경']}` : ''}</span>` : '';

/* valve60: while the server (re)reads PDS PDFs (warm-up · first open after a reader upgrade) the loading line counts them */
function loading(el, title) {
  el.innerHTML = `<div class="vh"><h2>${title}</h2></div><div class="soft" data-ld>불러오는 중…</div>`;
  const t = setInterval(() => api('GET', `/projects/${S.pid}/pds/progress`).then(p => { const x = $('[data-ld]', el);
    if (!x) return clearInterval(t); if (p.reading) x.textContent = `PDS 읽는 중 ${p.done}/${p.total} — 처음 한 번만 (다음부터는 바로 열립니다)`; }).catch(() => clearInterval(t)), 700);
  return () => clearInterval(t);
}

/* ── PDS 현황 ─────────────────────────────────────────────────────────── */
/* valve65 (user 2026-12-05: '확정, 아님 누르고 나서 Ctrl+Z 누르면 돌아가도록' · '삭제할 수 있도록'): every confirm · dismiss · colour ·
   delete on the PDS screens leaves its opposite here; Ctrl+Z (or ↶) runs the last one */
P.undo = [];
const undoPush = (msg, run) => { P.undo.push({ msg, run }); if (P.undo.length > 40) P.undo.shift(); };
async function undoLast() {
  const u = P.undo.pop();
  if (!u) { toast('되돌릴 것이 없습니다'); return; }
  try { await u.run(); P.sumC = null; toast(`↶ 되돌렸습니다 — ${u.msg}`); await RUN[S.view]?.(true); } catch (e) { toast(e.message, 1); }
}
addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || (e.key !== 'z' && e.key !== 'Z') || !RUN[S.view]) return;
  if (e.target.matches?.('input:not([readonly]), textarea, [contenteditable=""], [contenteditable="true"]')) return;   // typing: the box's own undo
  if (!P.undo.length) return;
  e.preventDefault(); undoLast();
});
const undoBtn = () => `<button data-undo title="방금 한 확정 · 아님 · 색 · 삭제를 되돌립니다 (Ctrl+Z)">↶ 되돌리기</button>`;
const bindUndo = el => $$('[data-undo]', el).forEach(b => b.onclick = undoLast);
const UZ = ' · Ctrl+Z 되돌리기';
// a PDS file out of the project: its rows go to the trash (PDS 올리기 › 지운 문서) — pairs of the 검토 세트 that used it go too
async function delDocs(list, again) {
  const names = list.map(d => `· ${d.name}`).join('\n');
  if (!confirm(`PDS ${list.length}개를 지울까요?\n\n${names}\n\n이 PDS 의 Tag 가 검토 · 비교에서 빠집니다.\n바로 Ctrl+Z 로 되돌릴 수 있고, 나중에는 PDS 올리기 › 지운 문서에서 되살립니다.`)) return;
  const trash = []; let set0 = null;
  try {
    const set = await api('GET', `/projects/${S.pid}/pds/set`).catch(() => ({ pairs: [] })), ids = new Set(list.map(d => d.id));
    for (const d of list) trash.push((await api('DELETE', `/documents/${d.id}`)).trash);
    const left = (set.pairs || []).filter(p => !p.some(v => ids.has(v)));
    if (left.length !== (set.pairs || []).length) { set0 = set.pairs; await api('PUT', `/projects/${S.pid}/pds/set`, { pairs: left, force: true }); }
  } catch (e) { toast(e.message, 1); }
  if (trash.length) {
    undoPush(`PDS ${trash.length}개 삭제`, async () => {
      for (const t of trash) await api('POST', `/projects/${S.pid}/trash/${encodeURIComponent(t)}/restore`);
      if (set0) await api('PUT', `/projects/${S.pid}/pds/set`, { pairs: set0, force: true }); });
    toast(`PDS ${trash.length}개를 지웠습니다 (휴지통에 보관)${UZ}`);
  }
  P.sumC = null; P.sel = P.sel || {}; again();
}

// which of a comparison's files to delete: a small box of check marks (nothing chosen = nothing deleted)
function pickDel(fs, again) {
  const box = document.createElement('div'); box.className = 'pdlg';
  box.innerHTML = `<div class="pdlgin"><h3>지울 PDS 고르기</h3><div class="soft">고른 파일만 지웁니다 — 휴지통에 보관되고 Ctrl+Z 로 바로 되돌립니다</div>
    ${fs.map(f => `<label><input type="checkbox" value="${f.id}"> ${esc(f.name)}</label>`).join('')}
    <div class="pdlgb"><button data-x>취소</button><button class="pri" data-go>🗑 고른 파일 삭제</button></div></div>`;
  document.body.append(box);
  const close = () => box.remove();
  box.onclick = e => { if (e.target === box || e.target.closest('[data-x]')) close(); };
  $('[data-go]', box).onclick = () => { const ids = $$('input:checked', box).map(i => +i.value); close(); if (ids.length) delDocs(fs.filter(f => ids.includes(f.id)), again); else toast('고른 파일이 없습니다'); };
}

async function renderDash() {
  const el = $('#v-pdash');
  const done = loading(el, 'PDS 현황');
  const s0 = await getSum(true).finally(done);
  const sd = s0.documents.filter(d => inSel(d.doc_no));
  const s = { documents: sd, totals: { documents: sd.length, uploads: sd.reduce((a, d) => a + d.revs.length, 0), tags: sd.reduce((a, d) => a + d.revs[0].tags, 0), revised: sd.filter(d => d.compare).length } };
  const T = s.totals;
  const kpi = (l, n, sub) => `<div class="pk"><div class="pkl">${l}</div><div class="pkn">${n}</div>${sub ? `<div class="soft">${sub}</div>` : ''}</div>`;
  el.innerHTML = `<div class="vh"><h2>PDS 현황</h2><span class="soft">문서 번호마다 가장 새로 올린 Rev. 을 모든 Valve · Instrument 검토가 씁니다 · 같은 번호의 수정 PDS 를 올리면 앞 Rev. 과 비교합니다</span>
      <span class="sp"></span>${undoBtn()}${T.revised ? xlBtns('') : ''}</div>
    ${docBar(s0.documents)}
    <div class="pkpis">${kpi('PDS 문서', T.documents, '문서 번호 기준')}${kpi('올린 파일', T.uploads, 'Rev. 포함')}${kpi('Tag (최신 Rev.)', T.tags, '검토에 쓰는 Tag')}${kpi('수정본 있는 문서', T.revised, 'Rev. 비교 가능')}</div>
    ${s.documents.length ? s.documents.map(d => { const L = d.revs[0], tl = [...d.revs].reverse();
      const dup = d.revs.filter((r, i) => d.revs.findIndex(x => (x.rev || '') === (r.rev || '') && x.tags === r.tags) !== i);
      const secs = r => ['On-Off', 'MOV', 'Control Valve · PSV'].filter(k => r.sections[k]).map(k => `<span class="pdsec">${k === 'Control Valve · PSV' ? 'CV · PSV' : k} <b>${r.sections[k]}</b></span>`).join('');
      return `<div class="card pdoc pd2"><div class="pdh"><div class="pdno">${esc(d.doc_no)}</div>${d.area ? `<span class="parea">${esc(d.area)}</span>` : ''}
          <div class="pdtl" title="올린 순서 (왼쪽 = 먼저) · 초록 = 모든 검토가 쓰는 Rev.">${tl.map((r, i) => `<span class="pdrev${i === tl.length - 1 ? ' on' : ''}">Rev.${esc(r.rev || '?')}</span>`).join('<i>→</i>')}</div>
          <span class="sp"></span><div class="pdbig"><b>${L.tags}</b><small>Tag</small></div>
          ${d.compare ? `<button class="pri" data-cmp="${esc(d.doc_no)}">⇆ Rev. 비교 보기</button>${xlBtns(d.doc_no)}` : ''}
          <button class="pdel" data-delall="${esc(d.doc_no)}" title="이 문서 번호의 PDS 파일을 모두 지웁니다 (휴지통 · Ctrl+Z)">🗑 문서 삭제</button></div>
        ${d.title ? `<div class="pdtitle">${esc(d.title)}</div>` : ''}
        ${d.compare ? `<div class="pline"><span class="pdlab">Rev.${esc(d.revs[1].rev || '?')} → Rev.${esc(L.rev || '?')}</span> ${counts(d.compare.counts)}</div>` : '<div class="pline soft">Rev. 하나 — 수정 PDS 를 올리면 앞 Rev. 과 비교합니다</div>'}
        ${dup.length ? `<div class="pdwarn">⚠ 같은 Rev.${esc(dup[0].rev || '?')} · 같은 Tag 수의 파일이 ${dup.length + 1}개 있습니다 — 같은 파일을 두 번 올렸다면 아래에서 하나를 🗑 지우세요</div>` : ''}
        <table class="t pdt"><thead><tr><th>Rev.</th><th>파일</th><th>올린 날 · 사람</th><th>Tag</th><th>구분별 Tag</th><th>표</th><th></th></tr></thead><tbody>
        ${d.revs.map((r, i) => `<tr class="${i === 0 ? 'pduse' : ''}"><td><span class="pdrev${i === 0 ? ' on' : ''}">Rev.${esc(r.rev || '?')}</span></td><td class="pdfile" title="${esc(r.filename)}">${esc(r.filename)}</td><td class="mono">${esc(day(r.uploaded_at))} · ${esc(r.uploaded_by)}</td><td><b>${r.tags}</b></td>
          <td>${secs(r)}</td><td>${r.tables}</td>
          <td class="pdact">${i === 0 ? '<span class="puse">✔ 검토에 사용</span>' : `<button data-cmp="${esc(d.doc_no)}" data-o="${r.id}" data-n="${L.id}" title="이 Rev. 과 최신 Rev. 비교">⇆ 최신과 비교</button>`}
            <a class="pdview" href="/api/valve/documents/${r.id}/file" target="_blank" title="올린 PDF 열기">PDF</a>
            <button class="pdel" data-deldoc="${r.id}" data-name="${esc(`Rev.${r.rev || '?'} · ${r.filename}`)}" title="이 파일을 지웁니다 (휴지통 · Ctrl+Z)">🗑</button></td></tr>`).join('')}
        </tbody></table></div>`; }).join('')
      : `<div class="card"><div class="empty">아직 올린 PDS 가 없습니다 — 왼쪽 <b>PDS 올리기</b> 에서 PDF 를 넣으세요 (공통 자료와 같은 곳에 보관됩니다).</div></div>`}`;
  bindDocBar(el, renderDash);
  $$('[data-cmp]', el).forEach(b => b.onclick = () => goCmp(b.dataset.cmp, +b.dataset.o || null, +b.dataset.n || null));
  $$('[data-deldoc]', el).forEach(b => b.onclick = () => delDocs([{ id: +b.dataset.deldoc, name: b.dataset.name }], renderDash));
  $$('[data-delall]', el).forEach(b => b.onclick = () => { const d = s0.documents.find(x => x.doc_no === b.dataset.delall);
    if (d) delDocs(d.revs.map(r => ({ id: r.id, name: `${d.doc_no} Rev.${r.rev || '?'} · ${r.filename}` })), renderDash); });
  bindXl(el); bindUndo(el);
}

/* ── the grids (valve50: xgrid.js — every cell lives, only the rows on screen are drawn) ────────────────────────── */
const W = { location: 230, pid_no: 150, line_no: 190, notes: 200, remarks: 230, valve_type: 96, fluid: 110, fluid_state: 70 };
const fw = k => W[k] || 84;
const grids = {};
/* valve63 (user 2026-12-05: '서식 복사 · 셀 색 변경'): the colours painted on a sheet — kept on the server per screen (scope),
   keyed by the row's own name (PDS · Tag · Row) and the column name, so they stay on the same cell after a filter or a new upload */
P.mk = {};
const loadMarks = scope => api('GET', `/projects/${S.pid}/pds/marks?scope=${scope}`).then(j => { P.mk[scope] = j; }, () => { P.mk[scope] ||= { v: 0, m: {} }; });
const marksOf = scope => ({
  get(row, col) { return row && row.mk ? (P.mk[scope]?.m || {})[`${row.mk}|${col.label}`] || null : null; },
  async set(xs) {
    const M = P.mk[scope] ||= { v: 0, m: {} }, body = {}, was = {};
    xs.forEach(({ row, col, s }) => { if (!row?.mk) return; const k = `${row.mk}|${col.label}`; was[k] = M.m[k] || null; body[k] = s; if (s) M.m[k] = s; else delete M.m[k]; });
    if (!Object.keys(body).length) { toast('이 줄에는 색을 칠할 수 없습니다', 1); return; }
    try { const j = await api('PUT', `/projects/${S.pid}/pds/marks`, { scope, set: body }); M.v = j.v;
      undoPush(`셀 색 ${Object.keys(body).length}칸`, async () => { const r = await api('PUT', `/projects/${S.pid}/pds/marks`, { scope, set: was }); M.v = r.v;
        Object.entries(was).forEach(([k, v]) => { if (v) M.m[k] = v; else delete M.m[k]; }); }); } catch (e) { toast(e.message, 1); }
  } });
function grid(id, host, opt) { grids[id]?.destroy(); grids[id] = window.XGrid(host, { key: 'pds.' + id, ...opt }); return grids[id]; }   // key: the viewer's freeze is remembered
const lvC = l => l ? 'xl-' + l : '';
// valve51 · 52 (user 2026-11-27: '사이즈 이전 대비 변경되었을 때만 최신 사이즈 변경된 값을 파랑색만, 이전 값은 그대로'):
// a Line / Valve Size of the latest Rev. that changed = the number alone, in blue · every other size stays as written
const SIZEK = new Set(['line_size', 'valve_size']);
const num = v => String(v ?? '').replace(/["'″”“]|''/g, '').replace(/\s*(inch|in)\b\.?/gi, '').trim();
const sz = (k, v) => SIZEK.has(k) && v !== '' && v != null ? num(v) : (v ?? '');
const SIZE_ITEMS = new Set(['Line Size', 'Valve Size']);

/* ── PDS Tag 목록 ─────────────────────────────────────────────────────── */
async function renderTags() {
  const el = $('#v-ptags');
  el.innerHTML = '<div class="vh"><h2>PDS Tag 목록</h2></div><div class="soft">불러오는 중…</div>';
  const [D, sm] = await Promise.all([api('GET', `/projects/${S.pid}/pds/tags`), getSum()]);
  const secs = [...new Set(D.rows.map(r => r.section))];
  el.innerHTML = `<div class="vh"><h2>PDS Tag 목록</h2><span class="soft">각 문서 번호의 최신 Rev. 이 적은 값 그대로 (검토에 쓰는 값) · 셀을 누르고 화살표 · Shift · Ctrl+C 로 엑셀처럼</span></div>
    ${docBar(sm.documents)}
    <div class="ptools"><input class="tq" placeholder="Tag · Location · Line · P&ID 찾기 (입력하는 대로)" value="${esc(P.q)}">
      <select data-f="sec"><option value="">구분 전체</option>${secs.map(d => `<option ${P.sec === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select>
      <span class="soft" data-cnt></span></div><div data-grid></div>`;
  const cols = [{ label: 'Doc No.', w: 140 }, { label: 'Rev.', w: 52 }, { label: '구분', w: 72 }, { label: 'Tag', w: 120 }, ...D.fields.map(f => ({ label: f.label, w: fw(f.key) }))];
  const rowsOf = () => {
    const q = P.q.toUpperCase();
    const rs = D.rows.filter(r => inSel(r.doc_no) && (!P.sec || r.section === P.sec)
      && (!q || [r.tag, r.location, r.line_no, r.pid_no, r.fluid].join(' ').toUpperCase().includes(q)));
    $('[data-cnt]', el).textContent = `표시 ${rs.length} / ${D.rows.length}`;
    return rs.map(r => ({ cells: [{ v: r.doc_no }, { v: `Rev.${r.rev || '?'}` }, { v: r.section }, { v: r.tag, c: 'xb' }, ...D.fields.map(f => ({ v: r[f.key] ?? '' }))] }));
  };
  const g = grid('tags', $('[data-grid]', el), { cols, rows: rowsOf(), freeze: 4 });
  let tm = 0;
  $('.tq', el).oninput = e => { clearTimeout(tm); tm = setTimeout(() => { P.q = e.target.value; g.setRows(rowsOf()); }, 120); };
  $$('select[data-f]', el).forEach(s => s.onchange = () => { P[s.dataset.f] = s.value; g.setRows(rowsOf()); });
  bindDocBar(el, renderTags);
}

/* ── Rev. 비교 ────────────────────────────────────────────────────────── */
async function renderCmp(keep) {                          // keep = after a link: no blank screen, the same place (valve57)
  const el = $('#v-pcmp'), at = keep && grids.cmp ? grids.cmp.getScroll() : null;
  if (!keep) { el.innerHTML = '<div class="vh"><h2>Rev. 비교</h2></div><div class="soft">불러오는 중…</div>'; P.sumC = null; }
  const sum = await getSum();
  const many = sum.documents.filter(d => d.revs.length >= 2);
  if (!many.length) { el.innerHTML = `<div class="vh"><h2>Rev. 비교</h2></div><div class="card"><div class="empty">같은 문서 번호로 두 Rev. 이상 올린 PDS 가 없습니다 — 수정 PDS 를 <b>PDS 올리기</b> 에서 넣으면 여기서 비교합니다.</div></div>`; return; }
  let pick = many.filter(d => inSel(d.doc_no));
  if (!pick.length) pick = many;                            // a chosen PDS without a second Rev.: show what can be compared
  const one = pick.length === 1, D = pick[0];
  const nw = (one && D.revs.find(r => r.id === P.nw)) || D.revs[0];
  const old = (one && D.revs.find(r => r.id === P.old && r.id < nw.id)) || D.revs.find(r => r.id < nw.id) || D.revs[1];
  // one PDS: the two Revs. chosen · several / all: each PDS's newest against the one before, in one sheet
  const CS = await Promise.all(pick.map(d => api('GET', `/projects/${S.pid}/pds/compare?doc_no=${encodeURIComponent(d.doc_no)}` + (one ? `&old=${old.id}&new=${nw.id}` : ''))));
  CS.forEach(c => c.items.forEach(i => { i._doc = c.doc_no; i._or = c.old.rev; i._nr = c.new.rev; }));
  const C = one ? CS[0] : { doc_no: '', area: '', fields: CS[0].fields, items: CS.flatMap(c => c.items), excluded_columns: [...new Set(CS.flatMap(c => c.excluded_columns))],
    counts: { old_tags: CS.reduce((a, c) => a + c.counts.old_tags, 0), new_tags: CS.reduce((a, c) => a + c.counts.new_tags, 0) } };
  const docOf = tag => (C.items.find(i => i.tag === tag) || {})._doc || C.doc_no;
  const lab = Object.fromEntries(C.fields.map(f => [f.key, f.label])), keys = C.fields.map(f => f.key);
  const cnt = s => C.items.filter(i => i.status === s).length, cl = l => C.items.filter(i => i.overall === l).length;
  const revOpt = (sel, cond) => D.revs.filter(cond).map(r => `<option value="${r.id}" ${r.id === sel.id ? 'selected' : ''}>Rev.${esc(r.rev || '?')} · ${esc(r.filename)}</option>`).join('');
  el.innerHTML = `<div class="vh"><h2>Rev. 비교</h2><span class="soft">같은 Tag 번호끼리만 비교 · New 줄에서 '이전 Tag 지정' → Tag 변경 · 셀을 누르고 화살표 · Shift · Ctrl+C 로 엑셀처럼</span><span class="sp"></span>${undoBtn()}${one ? xlBtns(C.doc_no, old.id, nw.id) : xlBtns('')}</div>
    ${docBar(sum.documents, true)}
    <div class="ptools">${one ? `<label>이전 <select data-c="old">${revOpt(old, r => r.id < nw.id)}</select></label><button class="pdel" data-delrev="${old.id}" data-name="${esc(`${C.doc_no} Rev.${old.rev || '?'} (이전) · ${old.filename || ''}`)}" title="이 이전 Rev. 파일을 지웁니다 — 이 비교 결과도 없어집니다 (휴지통 · Ctrl+Z)">🗑</button>
      <label>최신 <select data-c="new">${revOpt(nw, r => r.id > D.revs[D.revs.length - 1].id)}</select></label><button class="pdel" data-delrev="${nw.id}" data-name="${esc(`${C.doc_no} Rev.${nw.rev || '?'} (최신) · ${nw.filename || ''}`)}" title="이 최신 Rev. 파일을 지웁니다 — 이 비교 결과도 없어집니다 (휴지통 · Ctrl+Z)">🗑</button>` : `<span class="soft">PDS ${pick.length}개 — 각 PDS 의 최신 Rev. vs 바로 앞 Rev. (Rev. 을 고르려면 PDS 하나만 선택)</span>`}
      ${C.area ? `<span class="parea">${esc(C.area)}</span>` : ''}<span class="soft">Tag ${C.counts.old_tags} → ${C.counts.new_tags}</span>
      ${C.excluded_columns.length ? `<span class="soft" title="한쪽 Rev. 에만 있는 열 — 비교하지 않고 값만 표시">비교 제외 열: ${esc(C.excluded_columns.join(', '))}</span>` : ''}</div>
    <div class="rchips"><button data-st="">전체<b>${C.items.length}</b></button>${['Changed', 'Tag 변경', 'No Change', 'New', 'Delete'].map(s => `<button data-st="${s}">${stp(s)}<b>${cnt(s)}</b></button>`).join('')}
      <button data-sus title="변경 의심 표시가 있는 New · Delete 만 — 줄의 ✓ 확정 / ✕ 아님 으로 정리"><span class="pst st-s">변경 의심</span><b>${C.items.filter(i => i.status === 'New' && (i.suspect || []).length).length}</b></button>
      <span class="sp" style="width:14px"></span>${['High', 'Med', 'Min'].map(l => `<button data-lv="${l}" title="종합 중요도">${lv(l)}<b>${cl(l)}</b></button>`).join('')}
      <label class="xchk"><input type="checkbox" data-only ${P.onlyChg ? 'checked' : ''}> 바뀐 열만</label>
      <input class="tq" placeholder="Tag · Location 찾기 (입력하는 대로)" value="${esc(P.cq)}"><span data-clr></span>
      <span class="xleg"><i class="xc">　</i> 변경된 셀 <b class="xr">붉은 글씨</b> 변경된 값 <b class="xbl">파랑 숫자</b> 변경된 Size</span><span class="soft" data-cnt></span></div>
    <div data-grid></div>
    <div class="soft" style="margin:6px 2px">중요도 기준: High = Size · Bore · 설계 P/T · Max ΔP · Pipe Class Rating 문자 / Med = 운전 P/T · 유량 · 밀도 · 점도 · 상 · Fluid · 운전 시간 · Tightness · Fail · Actuator · 수량 · Class 코드 체계 /
      Min = 문서 정합성 · 2% 이하 변화는 한 단계 낮춤.</div>`;
  const dels = C.items.filter(i => i.status === 'Delete'), delsOf = i => dels.filter(d => d._doc === i._doc);
  const prevH = i => i.status === 'Tag 변경'
    ? `<b>${esc(i.old_tag)}</b> <button class="xunl" data-unl="${esc(i.tag)}" title="Tag 변경 지정 해제 — 다시 New · Delete 로 (${esc(i.link?.by || '')} ${esc((i.link?.at || '').slice(0, 10))})">✕</button>`
    : i.status === 'New' && delsOf(i).length ? `<select class="xlink" data-new="${esc(i.tag)}" title="이 New Tag 가 이전 Rev. 의 어느 Tag 인지 지정 → Tag 변경으로 비교 · Summary 반영">
        <option value="">이전 Tag 지정…</option>${[...delsOf(i)].sort((a, b) => (i.suspect || []).includes(b.tag) - (i.suspect || []).includes(a.tag)).map(d => `<option value="${esc(d.tag)}">${(i.suspect || []).includes(d.tag) ? '★ 변경 의심 · ' : ''}${esc(d.tag)}${d.old?.location ? ' · ' + esc(String(d.old.location).slice(0, 28)) : ''}</option>`).join('')}</select>` : '';
  // valve55: the hint under the tag — same Location and Line Size as a tag of the other side (status unchanged)
  const susp = i => (i.suspect || []).length ? `(변경 의심 "${i.suspect.join('", "')}")` : '';
  const view = () => {
    const q = P.cq.toUpperCase();
    const items = C.items.filter(i => (!P.only || P.only.has(i.tag)) && (!P.sus || (i.suspect || []).length) && (!P.st || i.status === P.st) && (!P.lv || i.overall === P.lv)
      && (!q || [i.tag, i.old_tag, i.new?.location, i.old?.location].join(' ').toUpperCase().includes(q)));
    const fk = P.onlyChg ? keys.filter(k => items.some(i => i.imp[k])) : keys;
    const cols = [{ label: 'No', w: 40 }, ...(one ? [] : [{ label: 'Doc No.', w: 138 }]), { label: 'Status', w: 92 }, { label: 'Tag', w: 178 }, { label: '이전 Tag', w: 250 }, { label: 'Rev.', w: 54 }, { label: 'Row', w: 66 },
      ...fk.map(k => ({ label: lab[k], w: fw(k) })), { label: '중요도(종합)', w: 86 }, { label: '비고 / 사유', w: 300 }];
    const rows = [];
    items.forEach((i, n) => {
      const sc = STC[i.status] || '', o = i.old, nv = i.new;
      // valve56 (user 2026-11-27: '변경 의심 Tag 에 대해 이전 · 최신 · 변경 의심 값도 행을 추가'): one row per suspected tag, with its
      // own process data (New: the earlier tag in the earlier Rev. · Delete: the new tag in the latest Rev.) — orange where it differs
      const seq = ['o', 'n', ...(i.suspect_vals || []), 'i'];
      seq.forEach((kind, j) => {
        const m = j ? ' xm' : '', sv = typeof kind === 'object' ? kind : null;
        const rowLab = sv ? '변경 의심' : { o: '이전', n: '최신', i: '중요도' }[kind];
        const revLab = sv ? `Rev.${sv.side === 'old' ? i._or : i._nr}` : kind === 'o' ? `Rev.${i._or}` : kind === 'n' ? `Rev.${i._nr}` : '';
        const cells = [{ v: j ? '' : n + 1, c: 'xn' + m }, ...(one ? [] : [{ v: j ? '' : i._doc, c: 'xm0' + m, t: i._doc }]), { v: j ? '' : i.status + (i.sim ? ` (유사 Tag: ${i.sim})` : ''), c: `xs ${sc}${m}`, t: i.sim ? `${i.status} — 유사 Tag ${i.sim} (같은 Line Size · Pipe Class 의 기존 Tag, 참고)` : i.status },
          j === 1 && susp(i) ? { v: susp(i), c: 'xsus xm', t: `${susp(i)} — Location 이 비슷하고 Line Size · (Line 번호 또는 P&ID) 가 같음 · 참고 표시, 상태는 그대로 · ${i.status === 'New' ? "'이전 Tag 지정' 에서 확정" : '최신 Rev. 의 그 Tag 에서 확정'}` }
            : sv ? { v: `↳ ${sv.tag}`, c: 'xsusr xm', t: `변경 의심 Tag ${sv.tag} — 아래 칸은 이 Tag 의 Process Data` }
            : { v: j ? '' : i.tag, c: 'xb' + m, t: i.tag },
          sv ? { v: (sv.why || []).join(' + '), h: `<button class="xok" data-ok="${esc(i.status === 'New' ? i.tag : sv.tag)}" data-old="${esc(i.status === 'New' ? sv.tag : i.tag)}" title="Tag 변경으로 확정 — 이 두 Tag 를 값끼리 비교 · Summary · Excel 반영">✓ 확정</button><button class="xno" data-no="${esc(i.status === 'New' ? i.tag : sv.tag)}" data-old="${esc(i.status === 'New' ? sv.tag : i.tag)}" title="변경 의심 아님 — 이 짝의 표시를 지움 (기록됨)">✕ 아님</button> <span class="xwhy">${esc((sv.why || []).join(' + '))}</span>`,
              c: 'xprev xm', t: `근거: ${(sv.why || []).join(' + ')} 같음 — ✓ 확정 = Tag 변경 · ✕ 아님 = 표시 지움` }
          : j ? { v: '', c: 'xm' } : { v: i.old_tag || '', h: prevH(i), c: 'xprev', t: i.status === 'Tag 변경' ? `이전 Tag ${i.old_tag} (지정: ${i.link?.by || ''} ${(i.link?.at || '').slice(0, 10)})` : i.status === 'New' ? 'New — 이전 Tag 를 지정하면 Tag 변경' : '' },
          { v: revLab, c: sv ? 'xsusr' : '' }, { v: rowLab, c: sv ? 'xrow xsusr' : 'xrow', t: sv ? `변경 의심 Tag ${sv.tag} 의 Process Data (${revLab}) — 주황 = 이 Tag 의 값과 다른 칸` : rowLab }];
        fk.forEach((k, x) => {
          const ch = !!i.imp[k], fxT = ch ? `${lab[k]}: ${o?.[k] ?? ''} → ${nv?.[k] ?? ''} (${i.imp[k]})` : null;
          if (kind === 'i') { cells.push({ v: i.imp[k] || '', c: lvC(i.imp[k]), t: fxT }); return; }
          if (sv) { const v = sv.values[k] ?? '', own = (i.status === 'New' ? nv : o)?.[k] ?? '', df = sv.diff.includes(k);
            cells.push({ v, c: 'xsusv' + (df ? ' xsusd' : ''), t: df ? `${lab[k]}: ${i.tag} = ${own} · ${sv.tag} = ${v}` : v }); return; }
          const src = kind === 'n' ? nv : o, jn = kind === 'n';
          if (!src) { cells.push({ v: x ? '' : (jn ? `(Rev.${i._nr} 미확인)` : '(이전 Rev. 없음)'), c: 'xna' }); return; }
          const raw = src[k] ?? '', szc = SIZEK.has(k) && ch && jn && raw !== '';   // a changed size of the latest Rev.
          const v = szc ? sz(k, raw) : raw, red = !szc && jn && (ch || i.status === 'New') && v !== '';
          // valve51 (user 2026-11-27: '변경 사항 노랑색 음영은 최신 값에만'): the earlier row keeps no shading
          cells.push({ v, c: (ch && jn ? 'xc' : '') + (szc ? ' xsz' : red ? ' xr' : ''), t: fxT ?? raw });
        });
        cells.push({ v: j ? '' : (['New', 'Delete'].includes(i.overall) ? i.overall : i.overall || ''), c: (j ? 'xm ' : '') + (j ? '' : lvC(i.overall)) });
        cells.push({ v: j ? '' : i.note || '', c: 'xnote' + m, t: i.note || '' });
        rows.push({ cls: j ? (sv ? 'xsusrow' : '') : 'xt', cells, g: `${i._doc || C.doc_no}|${i.status}|${i.tag}`, mk: `${i._doc || C.doc_no}|${i.tag}|${sv ? '의심 ' + sv.tag : rowLab}` });
      });
    });
    $('[data-cnt]', el).textContent = `Tag ${items.length}개 · ${rows.length}줄`;
    $('[data-clr]', el).innerHTML = P.only ? `<button data-clrb title="변경 Summary 에서 고른 Tag 만 보는 중 — 누르면 모두">✕ 고른 Tag ${P.only.size}개만</button>` : '';
    $$('[data-st]', el).forEach(b => b.classList.toggle('on', b.dataset.st === P.st));
    $('[data-sus]', el).classList.toggle('on', !!P.sus);
    $$('[data-lv]', el).forEach(b => b.classList.toggle('on', b.dataset.lv === P.lv));
    return { cols, rows };
  };
  const setLink = async (nt, ot) => {
    const doc = docOf(nt), was = C.items.find(i => i.tag === nt && i.status === 'Tag 변경' && (i._doc || C.doc_no) === doc)?.old_tag || '';
    try { await api('PUT', `/projects/${S.pid}/pds/links`, { doc_no: doc, new_tag: nt, old_tag: ot });
      undoPush(ot ? `${nt} ← ${ot} Tag 변경 확정` : `${nt} Tag 변경 해제`, () => api('PUT', `/projects/${S.pid}/pds/links`, { doc_no: doc, new_tag: nt, old_tag: was }));
      toast((ot ? `${nt} ← 이전 ${ot} : Tag 변경으로 비교합니다 (Summary · Excel 반영)` : `${nt} Tag 변경 지정 해제`) + UZ); renderCmp(true); }
    catch (e) { toast(e.message, 1); } };
  const notThis = async (nt, ot) => {
    const doc = docOf(nt);
    try { await api('PUT', `/projects/${S.pid}/pds/links`, { doc_no: doc, new_tag: nt, old_tag: ot, dismiss: true });
      undoPush(`${nt} ↔ ${ot} 변경 의심 아님`, () => api('PUT', `/projects/${S.pid}/pds/links`, { doc_no: doc, new_tag: nt, old_tag: ot, dismiss: false }));
      toast(`${nt} ↔ ${ot} : 변경 의심 아님으로 기록${UZ}`); renderCmp(true); }
    catch (e) { toast(e.message, 1); } };
  const first = view();
  await loadMarks('cmp');
  const g = grid('cmp', $('[data-grid]', el), { cols: first.cols, rows: first.rows, freeze: one ? 3 : 4, key: one ? 'pds.cmp' : 'pds.cmpN', marks: marksOf('cmp'),
    onAction(t, e) { if (t.matches('select.xlink') && e.type === 'change' && t.value) setLink(t.dataset.new, t.value);
      else if (t.matches('[data-unl]') && e.type === 'click') setLink(t.dataset.unl, '');
      else if (t.matches('[data-ok]') && e.type === 'click') setLink(t.dataset.ok, t.dataset.old);
      else if (t.matches('[data-no]') && e.type === 'click') notThis(t.dataset.no, t.dataset.old); } });
  if (at) grids.cmp.setScroll(at[0], at[1]);
  const refresh = () => { const v = view(); g.setCols(v.cols, v.rows); };
  bindXl(el); bindUndo(el);
  $$('[data-delrev]', el).forEach(b => b.onclick = () => delDocs([{ id: +b.dataset.delrev, name: b.dataset.name }], () => { P.old = P.nw = null; P.ckey = null; renderCmp(); }));
  bindDocBar(el, () => { P.old = P.nw = null; P.only = null; renderCmp(); });
  if (one) { $('select[data-c="old"]', el).onchange = e => { P.old = +e.target.value; P.nw = nw.id; renderCmp(); };
    $('select[data-c="new"]', el).onchange = e => { P.nw = +e.target.value; P.old = null; renderCmp(); }; }
  $$('[data-st]', el).forEach(b => b.onclick = () => { P.st = b.dataset.st; refresh(); });
  $('[data-sus]', el).onclick = () => { P.sus = !P.sus; refresh(); };
  $$('[data-lv]', el).forEach(b => b.onclick = () => { P.lv = P.lv === b.dataset.lv ? '' : b.dataset.lv; refresh(); });
  $('[data-only]', el).onchange = e => { P.onlyChg = e.target.checked; refresh(); };
  $('[data-clr]', el).onclick = e => { if (e.target.closest('[data-clrb]')) { P.only = null; refresh(); } };
  let tm = 0;
  $('.rchips .tq', el).oninput = e => { clearTimeout(tm); tm = setTimeout(() => { P.cq = e.target.value; refresh(); }, 120); };
}

/* ── 변경 Summary (valve48 · 50) — the Excel's Summary · Sizing sheets on screen, every cell alive ─────────────── */
async function renderSum() {
  const el = $('#v-psum');
  el.innerHTML = '<div class="vh"><h2>변경 Summary</h2></div><div class="soft">불러오는 중…</div>';
  const X = await api('GET', `/projects/${S.pid}/pds/change_summary`);
  const sm = await getSum();
  const D = X.documents.filter(d => inSel(d.doc_no)).length ? X.documents.filter(d => inSel(d.doc_no)) : X.documents;
  if (!D.length) { el.innerHTML = `<div class="vh"><h2>변경 Summary</h2></div><div class="card"><div class="empty">같은 문서 번호로 두 Rev. 이상 올린 PDS 가 없습니다 — 수정 PDS 를 <b>PDS 올리기</b> 에서 넣으면 변경 Summary 가 나옵니다.</div></div>`; return; }
  const L = D.map((_, i) => String.fromCharCode(65 + i)), sum = f => D.reduce((a, d) => a + f(d), 0);
  const link = (d, n, a) => n ? { v: n, h: `<a class="xnum" data-go="${esc(d.doc_no)}" data-o="${d.old.id}" data-n="${d.new.id}" ${a}>${n}</a>`, c: 'xnc' } : { v: 0, c: 'xnc x0' };
  const CC = [['old_tags', '이전 Tag 수'], ['new_tags', '최신 Tag 수'], ['High', 'Changed (High)', '', 'High'], ['Med', 'Changed (Med)', '', 'Med'],
    ['Min', 'Changed (Min)', '', 'Min'], ['No Change', 'No Change', 'No Change'], ['New', 'New', 'New'], ['Delete', 'Delete', 'Delete'], ['Tag 변경', 'Tag 변경', 'Tag 변경']];
  const t1 = D.map((d, i) => ({ cells: [{ v: L[i] }, { v: d.doc_no, c: 'xb' }, { v: d.area || '' }, { v: `Rev.${d.old.rev || '?'}` }, { v: `Rev.${d.new.rev || '?'}` },
    ...CC.map(([k, , st, lvl]) => k.endsWith('_tags') ? { v: d.counts[k], c: 'xnc' } : { ...link(d, d.counts[k] || 0, `data-st="${st || ''}" data-lv="${lvl || ''}"`), c: 'xnc ' + (lvl ? lvC(lvl) : '') })] }));
  t1.push({ cls: 'xtot', cells: [{ v: '합계', c: 'xb' }, { v: '' }, { v: '' }, { v: '' }, { v: '' }, ...CC.map(([k]) => ({ v: sum(d => d.counts[k] || 0), c: 'xnc xb' }))] });
  const t2 = [{ cells: [{ v: 'Tag 수' }, { v: '이전 Rev. Tag 수' }, { v: '이전 Rev. 문서 기준' }, ...D.map(d => ({ v: d.counts.old_tags, c: 'xnc' })), { v: sum(d => d.counts.old_tags), c: 'xnc xb' }] },
    { cells: [{ v: 'Tag 수' }, { v: '최신 Rev. Tag 수' }, { v: '최신 Rev. 문서 기준' }, ...D.map(d => ({ v: d.counts.new_tags, c: 'xnc' })), { v: sum(d => d.counts.new_tags), c: 'xnc xb' }] },
    ...X.sizing_rows.map(r => ({ cells: [{ v: r.group, c: r.group === '추가/삭제' ? '' : 'xg-size' }, { v: r.item }, { v: r.basis, c: 'soft' },
      ...D.map(d => { const t = d.sizing[r.key] || []; return { ...link(d, t.length, `data-tags="${esc(t.join('|'))}"`), t: t.join(', ') || '0' }; }),
      { v: sum(d => (d.sizing[r.key] || []).length), c: 'xnc xb' }] }))];
  const size = D.flatMap((d, i) => d.size.map(r => ({ cells: [{ v: L[i] }, { v: r.tag, c: 'xb' }, { v: r.old_tag || '' }, { v: r.item }, { v: r.old ?? '' }, { v: num(r.new), c: 'xc xsz', t: r.new ?? '' }] })));
  const high = D.flatMap((d, i) => d.high.map(r => { const S_ = SIZE_ITEMS.has(r.item); return { cells: [{ v: L[i] }, { v: r.tag, c: 'xb' }, { v: r.old_tag || '' }, { v: r.item },
    { v: r.old ?? '' }, { v: S_ ? num(r.new) : r.new ?? '', c: S_ ? 'xc xsz' : 'xc xr', t: r.new ?? '' }, { v: r.status }] }; }));
  const ren = D.flatMap((d, i) => (d.renamed || []).map(r => ({ cells: [{ v: L[i] }, { v: r.tag, c: 'xb' }, { v: r.old_tag }, { v: r.overall || '', c: lvC(r.overall) }, { v: r.note }] })));
  el.innerHTML = `<div class="vh"><h2>변경 Summary</h2><span class="soft">문서 번호마다 최신 Rev. vs 바로 앞 Rev. · 파란 숫자를 누르면 Rev. 비교에서 그 Tag 들만 · 셀은 엑셀처럼 고르고 Ctrl+C</span><span class="sp"></span>${xlBtns('')}</div>
    ${docBar(sm.documents, true)}
    <h3 class="xh3">1. Rev. 비교 Summary</h3><div data-g1></div>
    <h3 class="xh3">2. Summary (Sizing 영향)</h3><div data-g2></div>
    <div class="xtwo"><div><h3 class="xh3">3. Line Size / Valve Size 변경 Tag 목록 <span class="soft">${size.length}</span></h3><div data-g3></div></div>
      <div><h3 class="xh3">4. High 변경 목록 <span class="soft">${high.length}</span></h3><div data-g4></div></div></div>
    <h3 class="xh3">5. Tag 변경 목록 (사용자 지정) <span class="soft">${ren.length} — Rev. 비교의 New 줄에서 '이전 Tag 지정' 으로 넣습니다</span></h3><div data-g5></div>`;
  const go = a => { P.docs = new Set([a.dataset.go]); LS.set('pds.docs', [a.dataset.go]); Object.assign(P, { cdoc: a.dataset.go, old: +a.dataset.o, nw: +a.dataset.n, st: a.dataset.st || '', lv: a.dataset.lv || '', cq: '',
    only: a.dataset.tags ? new Set(a.dataset.tags.split('|')) : null }); V.go('pcmp'); };
  const onAction = t => { if (t.matches('a.xnum')) go(t); };
  grid('s1', $('[data-g1]', el), { cols: [{ label: 'Doc', w: 44 }, { label: 'Doc No.', w: 150 }, { label: 'Area', w: 60 }, { label: '이전 Rev.', w: 70 }, { label: '최신 Rev.', w: 70 },
    ...CC.map(c => ({ label: c[1], w: 96 }))], rows: t1, freeze: 2, maxH: 60 + t1.length * 21, onAction });
  grid('s2', $('[data-g2]', el), { cols: [{ label: '구분', w: 90 }, { label: '항목', w: 230 }, { label: '판단 기준', w: 360 }, ...D.map((d, i) => ({ label: `${L[i]}. ${d.doc_no}`, w: 150 })), { label: '합계', w: 70 }],
    rows: t2, freeze: 2, maxH: 60 + t2.length * 21, onAction });
  const small = (k, cols, rows) => rows.length ? grid(k, $(`[data-${k}]`, el), { cols, rows, maxH: 360 }) : ($(`[data-${k}]`, el).innerHTML = '<div class="soft">없음</div>');
  small('g3', [{ label: 'Doc', w: 44 }, { label: 'Tag', w: 120 }, { label: '이전 Tag', w: 110 }, { label: '항목', w: 90 }, { label: '이전 Rev.', w: 80 }, { label: '최신 Rev.', w: 80 }], size);
  small('g4', [{ label: 'Doc', w: 44 }, { label: 'Tag', w: 120 }, { label: '이전 Tag', w: 110 }, { label: '항목', w: 130 }, { label: '이전 Rev. 값', w: 100 }, { label: '최신 Rev. 값', w: 100 }, { label: 'Status', w: 80 }], high);
  bindDocBar(el, renderSum);
  small('g5', [{ label: 'Doc', w: 44 }, { label: 'Tag (최신)', w: 130 }, { label: '이전 Tag', w: 130 }, { label: '중요도(종합)', w: 90 }, { label: '비고', w: 480 }], ren);
  bindXl(el);
}

/* ── 최종 검토 (PR Review) — valve59 (user 2026-12-03: 'PDS, Process Data 비교 검토하고 excel Q'ty, PDS Compare v9 와 같은 양식으로
   출력하는 메뉴') : 이전 (비교 기준) · 최신 · 최종 Rev. of each PDS → one item per tag with its 이전 / 최신 / 최종 (/ 사유) rows ──── */
const FST = { New: 'st-n', Delete: 'st-d', Changed: 'st-c', 'Changed (Tag 변경)': 'st-r', 'No Change': 'st-0', 'New (HOLD)': 'st-h' };
const fsp = s => `<span class="pst ${FST[s] || ''}">${esc(s)}</span>`;
P.sel = LS.get('pds.prsel', {}); P.fs = ''; P.body = ''; P.rq = '';
P.useSet = LS.get('pds.useset', 0);
const selQ = () => P.useSet && P.hasSet ? 'sel=set' : Object.keys(P.sel).length ? `sel=${encodeURIComponent(JSON.stringify(P.sel))}` : '';
const prXl = kind => {
  const docs = P.docs.size === 1 ? `&doc_no=${encodeURIComponent([...P.docs][0])}` : '';
  return download(`/projects/${S.pid}/pds_review.xlsx?kind=${kind}${docs}&${selQ()}`)
    .then(r => toast(`${kind === 'qty' ? "Valve Q'ty" : 'PDS Compare (PR Review)'} Excel — PDS ${r.headers.get('X-Count')}개`)).catch(e => toast(e.message, 1));
};
/* valve62 (user 2026-12-05: '실시간 링크'): windows of this browser hear each other at once (valve.js BroadcastChannel →
   PDS.changed); other PCs: every 5 s the screen asks the server with its ETag — only a change (304 otherwise) redraws */
function live(path) {
  clearInterval(P.liveT);
  const mark = () => { const b = $('#v-prv [data-live]'); if (b) b.textContent = `● 실시간 연결 · ${new Date().toTimeString().slice(0, 8)}`; };
  P.liveT = setInterval(async () => {
    if (S.view !== 'prv' || document.hidden || document.querySelector('.xgfbox') || P.busy) return;
    try {
      const r = await fetch('/api/valve' + path, { headers: P.etag ? { 'If-None-Match': P.etag } : {} });
      if (r.status === 200 && r.headers.get('etag') !== P.etag) { renderReview(true); return; }
      const v = P.mk.prv?.v;                                  // valve63: colours painted elsewhere — only the cells redraw
      await loadMarks('prv');
      if (P.mk.prv?.v !== v) grids.prv?.redraw();
      mark();
    } catch (_) { const b = $('#v-prv [data-live]'); if (b) { b.textContent = '○ 서버 연결 끊김'; b.classList.add('off'); } }
  }, 5000);
  setTimeout(mark, 0);
}
async function renderReview(keep) {
  const el = $('#v-prv'), at = keep && grids.prv ? grids.prv.getScroll() : null;
  const done = loading(el, '최종 검토 (PR Review)');
  const [set] = await Promise.all([api('GET', `/projects/${S.pid}/pds/set`).catch(() => ({ pairs: [] })), loadMarks('prv')]);
  P.hasSet = !!(set.pairs || []).length;
  const path = `/projects/${S.pid}/pds/review?${selQ()}`;
  const [sm, R0] = await Promise.all([getSum(true), api('GET', path, undefined, true).then(r => { P.etag = r.headers.get('etag'); return r.json(); })]).finally(done);
  live(path);
  const docsAll = R0.documents, docs = docsAll.filter(d => inSel(d.doc_no));
  if (!docsAll.length) {
    el.innerHTML = `<div class="vh"><h2>최종 검토 (PR Review)</h2></div>${docBar(sm.documents)}<div class="card"><div class="empty">같은 문서 번호로 두 Rev. 이상 올린 PDS 가 없습니다 —
      <b>PDS 올리기</b> 에서 이전 Rev. (예: Rev.B) · 최신 Rev. (예: Rev.0) · 최종 Rev. (예: Advance Copy) 를 넣으면 여기서 세 Rev. 을 한 번에 검토합니다.</div></div>`;
    bindDocBar(el, renderReview); return;
  }
  const F = R0.fields, lab = Object.fromEntries(F.map(f => [f.key, f.label]));
  const items = docs.flatMap(d => d.items.map(i => ({ ...i, _d: d })));
  const by = {}; items.forEach(i => { const c = by[i.body] ||= { New: 0, Delete: 0, Changed: 0, 'Changed (Tag 변경)': 0, 'No Change': 0, 'New (HOLD)': 0, prev: 0, live: 0 };
    c[i.final]++; c.prev += !!i.prev; c.live += i.final !== 'Delete'; });
  const bodies = Object.keys(by).sort((a, b) => (b === 'Ball') - (a === 'Ball') || (b === 'Butterfly') - (a === 'Butterfly') || a.localeCompare(b));
  const T = items.filter(i => !P.body || i.body === P.body).reduce((t, i) => { t[i.final] = (t[i.final] || 0) + 1; t.prev += !!i.prev; t.live += i.final !== 'Delete'; return t; }, { prev: 0, live: 0 });
  const kpi = (l, n, sub, cls) => `<div class="pk ${cls || ''}"><div class="pkl">${l}</div><div class="pkn">${n}</div>${sub ? `<div class="soft">${sub}</div>` : ''}</div>`;
  const dlt = T.live - T.prev;
  const opt = (d, slot) => {
    const cur = d.ids[slot];
    return (slot === 1 ? `<option value="0" ${cur ? '' : 'selected'}>— 없음 (두 Rev. 만) —</option>` : '') + d.choices.map(c => `<option value="${c.id}" ${c.id === cur ? 'selected' : ''}>Rev.${esc(c.rev || '?')} · ${esc(c.filename)}</option>`).join('');
  };
  el.innerHTML = `<div class="vh"><h2>최종 검토 (PR Review)</h2><span class="soft">이전 Rev. 을 기준으로 최신 · 최종 Rev. 을 Tag 마다 세 줄로 — 빨간 글씨 = 이전 Rev. 과 다른 값 · 최종 Rev. 의 'is missing' 표기는 HOLD 로 추가</span>
      <span class="sp"></span>${undoBtn()}<button class="pbig pri" data-prxl="compare" title="Tag 마다 이전 · 최신 · 최종 (· 사유) 행 · No. 와 최종 Status 셀 병합 · 바뀐 값 빨간 굵은 글씨 · Summary 시트">⇩ PDS Compare (v9 양식)</button>
      <button class="pbig pri" data-prxl="qty" title="왼쪽 이전 Rev. 목록 · 오른쪽 최종 목록 (Keep / New / Delete) · Size×Rating · Function · Area · Body Type 수량표 (COUNTIFS)">⇩ Valve Q'ty</button>
      <button class="pbig pri" data-iqy title="Excel 로 여는 '실시간 연결' 파일 (.iqy) — 열면 이 검토 표가 들어오고, Excel 의 데이터 › 모두 새로 고침 을 누를 때마다 지금 확정 · 매칭이 그대로 반영됩니다 (필터는 Excel 의 필터 그대로)">⇩ Excel 실시간 연결</button>
      <button class="pbig pri" data-pop title="이 화면을 새 창으로 — 두 창은 실시간으로 함께 바뀝니다 (확정 · 매칭 · 업로드)">⧉ 새 창</button></div>
    ${P.hasSet ? `<div class="card pset"><b>검토 세트</b> ${set.pairs.length}쌍 <span class="soft">— 비교 검토 준비에서 매칭 · ${esc(set.by || '')} ${esc(day(set.at))}</span>
      <button data-us="1" class="${P.useSet ? 'on' : ''}">세트만 보기</button><button data-us="0" class="${P.useSet ? '' : 'on'}">전체 PDS (문서 번호끼리)</button>
      <button data-topin>매칭 바꾸기 →</button><span class="sp"></span><span class="plive" data-live title="다른 창 · 다른 사람이 확정하면 몇 초 안에 이 화면도 바뀝니다">● 실시간 연결</span></div>`
    : `<div class="card pset"><span class="soft">이전 · 최신 PDF 를 직접 짝지어 검토하려면</span><button data-topin>⇪ 비교 검토 준비</button><span class="sp"></span><span class="plive" data-live>● 실시간 연결</span></div>`}
    ${docBar(sm.documents, true)}
    <div class="card prsel"><div class="prscroll"><table class="t"><thead><tr><th>PDS 문서</th><th>Area</th><th>이전 Rev. (비교 기준)</th><th>최신 Rev.</th><th>최종 Rev.</th><th>최종 Rev. 'is missing'</th><th>Tag 이전 → 최종</th><th>삭제</th></tr></thead><tbody>
      ${docs.map(d => `<tr><td class="prdoc" title="${esc(d.doc_no + (d.title ? ' — ' + d.title : ''))}"><b>${esc(d.doc_no)}</b>${d.title ? `<div class="soft">${esc(short(d.title) || d.title.slice(0, 50))}</div>` : ''}</td><td>${d.area ? `<span class="parea">${esc(d.area)}</span>` : ''}</td>
        ${[0, 1, 2].map(k => `<td class="prrev"><select data-rs="${esc(d.doc_no)}" data-k="${k}" ${P.useSet && P.hasSet ? 'disabled title="검토 세트 — 비교 검토 준비에서 매칭을 바꿉니다"' : ''}>${opt(d, k)}</select>${k === 0 && d.prev_doc_no && d.prev_doc_no !== d.doc_no ? `<div class="soft">이전 번호 ${esc(d.prev_doc_no)}</div>` : ''}</td>`).join('')}
        <td>${d.missing.length ? d.missing.map(t => `<span class="pst st-h">${esc(t)}</span>`).join(' ') : '<span class="soft">없음</span>'}</td>
        <td class="mono">${d.counts.prev_tags} → ${d.counts.final_tags}</td>
        <td class="prdel">${P.useSet && P.hasSet ? `<button class="pdel" data-delpair="${(d.ids || []).join(',')}" title="이 비교 결과를 검토 세트에서 뺍니다 — PDF 는 그대로 남습니다 (Ctrl+Z)">✕ 비교 삭제</button>` : ''}
          <button class="pdel" data-delpds="${esc(d.doc_no)}" title="이 비교에 쓴 PDS 파일을 골라 지웁니다 (휴지통 · Ctrl+Z)">🗑 PDS 삭제</button></td></tr>
        <tr class="pchkrow"><td colspan="8" title="파일 안의 TITLE NO. · REVISION NO. 로 확인한 결과 (파일 이름이 아니라)">${(d.idents || []).map((x, k) => x ? `<span class="pidn">${['이전', '중간', '최종'][k]} <b>${esc(x.doc_no || '?')}</b> ${esc(x.label || '')}</span>` : '').join(' → ')}
          ${(d.check || []).map(c => `<span class="pck pck-${c.lvl}">${{ ok: '✓', warn: '⚠', err: '✕' }[c.lvl]} ${esc(c.msg)}</span>`).join(' ')}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="prbody">${['', ...bodies].map(b => `<button data-body="${esc(b)}" class="${P.body === b ? 'on' : ''}">${b ? esc(b) : '전체 Body'} <b>${b ? by[b].live : items.filter(i => i.final !== 'Delete').length}</b></button>`).join('')}
      <span class="soft">Body 별 최종 수량 (삭제 제외) — HOLD 의 Body 는 유사 Tag 기준</span></div>
    <div class="pkpis prk">${kpi('이전 수량', T.prev, docs.map(d => d.revs[0]).filter((v, i, a) => a.indexOf(v) === i).join(' · '))}
      ${kpi('최종 수량', T.live, `${dlt >= 0 ? '+' : ''}${dlt} (이전 대비)`, 'pk-main')}
      ${kpi('추가 New', T.New || 0, '최종 Rev. 에만', 'pk-n')}${kpi('HOLD 추가', T['New (HOLD)'] || 0, "'is missing' 표기", 'pk-h')}
      ${kpi('삭제', T.Delete || 0, 'No. 없음', 'pk-d')}${kpi('변경', T.Changed || 0, '값이 바뀐 Tag', 'pk-c')}
      ${kpi('Tag 변경', T['Changed (Tag 변경)'] || 0, '이전 Tag 지정 (확정)', 'pk-r')}${kpi('변경 없음', T['No Change'] || 0, '', '')}</div>
    <div class="rchips"><button data-fs="">전체<b>${items.length}</b></button>${R0.finals.map(s => `<button data-fs="${esc(s)}">${fsp(s)}<b>${items.filter(i => i.final === s && (!P.body || i.body === P.body)).length}</b></button>`).join('')}
      <label class="xchk"><input type="checkbox" data-onlychg ${P.prOnly ? 'checked' : ''}> 바뀐 열만</label>
      <input class="tq" placeholder="Tag · Location 찾기" value="${esc(P.rq)}">
      <span class="xleg"><b class="xr">붉은 굵은 글씨</b> 이전 Rev. 과 다른 값 <i class="lg-f">최종</i> <i class="lg-h">HOLD</i> <i class="lg-w">사유</i> <s>취소선</s> 없어진 Tag</span>
      <span class="soft" title="New · HOLD 의 유사 Tag — 자동으로 고른 것 중 사용자가 ✓ 확정하거나 목록에서 바꾼 수">유사 Tag 확정 <b>${items.filter(i => i.sim_conf).length}</b> / ${items.filter(i => (i.sim_cands || []).length).length}</span><span class="soft" data-cnt></span></div>
    <div data-grid></div>`;
  // valve61 (user 2026-12-04: '유사태그 · 사용자의 확정 선택'): on the 최종 row — New: name its earlier tag (Tag 변경, as in
  // Rev. 비교) · Tag 변경: ✕ undo · New / HOLD: pick or ✓ confirm the similar tag (kept per PDS, shown '사용자 확정' in Excel)
  const delsOf = i => items.filter(d => d._d === i._d && d.final === 'Delete');
  const when = c => `${c?.by || ''} ${(c?.at || '').slice(0, 10)}`.trim();
  const prevCell = i => {
    if (i.final === 'Changed (Tag 변경)') return { v: i.old_tag, c: 'xb xprev', t: `이전 Tag ${i.old_tag} — ✕ 로 지정 해제`,
      h: `<b>${esc(i.old_tag)}</b> <button class="xunl" data-unl="${esc(i.tag)}" data-doc="${esc(i._d.doc_no)}" title="Tag 변경 지정 해제 — 다시 New · Delete 로">✕</button>` };
    if (i.final !== 'New' || !delsOf(i).length) return { v: '', c: 'xb' };
    const sus = i.suspect || [];
    return { v: '', c: 'xprev', t: 'New — 이전 Rev. 의 Tag 를 지정하면 Tag 변경 (값끼리 비교 · Summary · Excel 반영)',
      h: `<select class="xlink" data-new="${esc(i.tag)}" data-doc="${esc(i._d.doc_no)}"><option value="">이전 Tag 지정…</option>${[...delsOf(i)]
        .sort((a, b) => sus.includes(b.tag) - sus.includes(a.tag)).map(d => `<option value="${esc(d.tag)}">${sus.includes(d.tag) ? '★ 변경 의심 · ' : ''}${esc(d.tag)}</option>`).join('')}</select>` };
  };
  const simCell = i => {
    const cs = i.sim_cands || [];
    if (!cs.length) return { v: i.sim || '', c: 'xsim' };
    const ok = !!i.sim_conf;
    const tip = ok ? `유사 Tag ${i.sim} — 사용자 확정 (${when(i.sim_conf)}) · 목록에서 바꾸거나 '자동' 으로 되돌림`
      : `유사 Tag ${i.sim} — 자동 (같은 Body · Size 가장 가까운 · Pipe Class · MOV/On-Off · 이전 Rev. 에 있던 Tag 순) · ✓ 로 확정하거나 목록에서 다른 Tag 선택`;
    return { v: i.sim, c: 'xsim' + (ok ? ' xsimok' : ''), t: tip,
      h: `${ok ? '<b class="xsimv" title="사용자 확정">✓</b>' : `<button class="xok" data-simok="${esc(i.tag)}" data-sim="${esc(i.sim)}" data-doc="${esc(i._d.doc_no)}" title="이 유사 Tag 로 확정">✓</button>`}<select class="xsimsel" data-tag="${esc(i.tag)}" data-doc="${esc(i._d.doc_no)}">${
        cs.map((t, n) => `<option value="${esc(t)}" ${t === i.sim ? 'selected' : ''}>${esc(t)}${!ok && n === 0 ? ' (자동)' : ''}</option>`).join('')}${ok ? '<option value="">↺ 자동으로</option>' : ''}</select>` };
  };
  const itemOf = (doc, tag) => items.find(i => i._d.doc_no === doc && i.tag === tag);
  const put = async (path, body, msg) => {
    const i = itemOf(body.doc_no, path === 'sim' ? body.tag : body.new_tag);
    const back = path === 'sim' ? { ...body, sim: i?.sim_conf ? i.sim : '' } : { ...body, old_tag: i?.final === 'Changed (Tag 변경)' ? i.old_tag : '' };
    try { await api('PUT', `/projects/${S.pid}/pds/${path}`, body); undoPush(msg, () => api('PUT', `/projects/${S.pid}/pds/${path}`, back));
      toast(msg + UZ); renderReview(true); } catch (e) { toast(e.message, 1); } };
  const onAction = (t, e) => {
    if (t.matches('select.xlink') && e.type === 'change' && t.value)
      put('links', { doc_no: t.dataset.doc, new_tag: t.dataset.new, old_tag: t.value }, `${t.dataset.new} ← 이전 ${t.value} : Tag 변경으로 확정 (Summary · Excel 반영)`);
    else if (t.matches('[data-unl]') && e.type === 'click') put('links', { doc_no: t.dataset.doc, new_tag: t.dataset.unl, old_tag: '' }, `${t.dataset.unl} Tag 변경 지정 해제`);
    else if (t.matches('select.xsimsel') && e.type === 'change')
      put('sim', { doc_no: t.dataset.doc, tag: t.dataset.tag, sim: t.value }, t.value ? `${t.dataset.tag} 유사 Tag = ${t.value} (사용자 확정)` : `${t.dataset.tag} 유사 Tag 자동으로 되돌림`);
    else if (t.matches('[data-simok]') && e.type === 'click') put('sim', { doc_no: t.dataset.doc, tag: t.dataset.simok, sim: t.dataset.sim }, `${t.dataset.simok} 유사 Tag = ${t.dataset.sim} (사용자 확정)`);
  };
  let fresh = true;
  // valve65: the ▾ filter · sort of every column is the grid's own (xgrid.js) — a Tag's rows (이전 · 최신 · 최종 · 사유) stay together
  const base = () => { const q = P.rq.toUpperCase();
    return items.filter(i => (!P.fs || i.final === P.fs) && (!P.body || i.body === P.body)
      && (!q || [i.tag, i.old_tag, i.fin?.location, i.prev?.location].join(' ').toUpperCase().includes(q))); };
  const view = () => {
    const its = base();
    const keys = P.prOnly ? F.map(f => f.key).filter(k => its.some(i => i.final_diff.includes(k) || i.latest_diff.includes(k))) : F.map(f => f.key);
    const many = docs.length > 1;
    const cols = [{ label: 'No.', w: 44 }, { label: '최종 Status', w: 132 }, ...(many ? [{ label: 'PDS 문서', w: 140 }] : []), { label: 'Row', w: 48 }, { label: 'Status', w: 96 },
      { label: 'Tag', w: 120 }, { label: '이전 Tag', w: 170 }, { label: '유사 Tag', w: 178 }, { label: 'Rev.', w: 64 }, { label: 'Body', w: 70 },
      ...keys.map(k => ({ label: lab[k], w: fw(k) })), { label: '비고 / 사유', w: 360 }];
    const rows = [];
    its.forEach(i => {
      const d = i._d, rv = d.revs;
      const reason = ['Changed (Tag 변경)', 'Delete', 'New (HOLD)'].includes(i.final) || (i.suspect || []).length
        ? [i.note, (i.suspect || []).length && ['New', 'Delete'].includes(i.final) ? `변경 의심 (같은 Location · Line Size): ${i.suspect.join(', ')}` : ''].filter(Boolean).join(' · ') : '';
      const seq = [['이전', rv[0], i.prev, []], ...(rv[1] ? [['최신', rv[1], i.latest, i.latest_diff]] : []), ['최종', rv[2], i.fin, i.final_diff], ...(reason ? [['사유', '', null, []]] : [])];
      seq.forEach(([kind, rev, vals, dif], j) => {
        const gone = kind === '이전' && ['Delete', 'Changed (Tag 변경)'].includes(i.final);
        const st = kind === '이전' ? '' : kind === '사유' ? { 'Changed (Tag 변경)': 'Tag 변경', 'New (HOLD)': 'HOLD' }[i.final] || i.final
          : kind === '최종' ? (vals ? i.final : '(없음)') : vals ? (i.prev ? (dif.length ? 'Changed' : 'No Change') : 'New') : '(없음)';
        const cells = [{ v: j ? '' : (i.no ?? ''), c: 'xn' + (j ? ' xm' : ''), t: i.no == null ? 'No. 없음 = 삭제' : String(i.no) },
          { v: j ? '' : i.final, c: `xs ${FST[i.final] || ''}${j ? ' xm' : ''}`, t: i.final },
          ...(many ? [{ v: j ? '' : d.doc_no, c: j ? 'xm' : '' }] : []),
          { v: kind, c: 'xrow' }, { v: st, c: kind === '최종' ? 'xb' : '' },
          { v: kind === '사유' ? '' : vals?.tag || (kind === '이전' ? '(이전 Rev. 에 없음)' : ''), c: gone ? 'xstk' : vals ? 'xb' : 'xna' },
          kind === '최종' ? prevCell(i) : { v: '', c: 'xb' },
          kind === '최종' ? simCell(i) : { v: '', c: 'xsim' },
          { v: rev || '' }, { v: kind === '최종' || (kind === '이전' && !rv[1] && !i.fin) ? i.body : '' }];
        keys.forEach((k, x) => {
          if (kind === '사유') { cells.push({ v: '' }); return; }
          if (!vals) { cells.push({ v: '' }); return; }
          const v = vals[k] ?? '', red = dif.includes(k);
          cells.push({ v, c: (red ? 'xr' : '') + (v === 'HOLD' ? ' xhold' : ''), t: red ? `${lab[k]}: 이전 ${i.prev?.[k] ?? ''} → ${kind} ${v}` : v });
        });
        cells.push({ v: kind === '사유' ? reason : '', c: 'xnote', t: reason });
        rows.push({ cls: [j ? '' : 'xt', kind === '최종' ? (i.final === 'New (HOLD)' ? 'pr-hold' : 'pr-fin') : kind === '사유' ? 'pr-why' : ''].join(' '), cells, g: `${d.doc_no}|${i.final}|${i.tag}`, mk: `${d.doc_no}|${i.tag}|${kind}` });
      });
    });
    $('[data-cnt]', el).textContent = `Tag ${its.length}개 · ${rows.length}줄`;
    $$('[data-fs]', el).forEach(b => b.classList.toggle('on', b.dataset.fs === P.fs));
    if (!fresh && grids.prv && grids.prv._k === keys.join()) grids.prv.setRows(rows);
    else { grid('prv', $('[data-grid]', el), { cols, rows, freeze: many ? 7 : 6, onAction, marks: marksOf('prv') }); grids.prv._k = keys.join(); }
    fresh = false;
  };
  view();
  if (at) grids.prv.setScroll(at[0], at[1]);
  $$('[data-fs]', el).forEach(b => b.onclick = () => { P.fs = b.dataset.fs; view(); });
  $$('[data-body]', el).forEach(b => b.onclick = () => { P.body = b.dataset.body; renderReview(); });
  $('[data-onlychg]', el).onchange = e => { P.prOnly = e.target.checked; view(); };
  let tm = 0;
  $('.tq', el).oninput = e => { clearTimeout(tm); tm = setTimeout(() => { P.rq = e.target.value; view(); }, 120); };
  $$('[data-rs]', el).forEach(s => s.onchange = () => {
    const d = docs.find(x => x.doc_no === s.dataset.rs), ids = [...d.ids].map(v => v || 0); ids[+s.dataset.k] = +s.value;
    if (ids[0] === ids[2]) { toast('이전 Rev. 과 최종 Rev. 이 같습니다', 1); s.value = d.ids[+s.dataset.k] || 0; return; }
    P.sel[d.doc_no] = ids; LS.set('pds.prsel', P.sel); renderReview();
  });
  $$('[data-prxl]', el).forEach(b => b.onclick = () => prXl(b.dataset.prxl));
  $('[data-iqy]', el).onclick = () => download(`/projects/${S.pid}/pds/review.iqy?${selQ()}${P.docs.size === 1 ? `&doc_no=${encodeURIComponent([...P.docs][0])}` : ''}`)
    .then(() => toast("Excel 실시간 연결 파일 — Excel 로 열고 '데이터 › 모두 새로 고침' 을 누르면 최신 검토가 들어옵니다")).catch(e => toast(e.message, 1));
  $('[data-pop]', el).onclick = () => { const u = new URL(location.href); u.hash = '#prv';
    const w = window.open(u.toString(), 'pds-prv-' + Date.now(), 'popup=yes,width=1500,height=950');
    if (!w) toast('새 창이 막혔습니다 — 브라우저의 팝업 허용을 켜 주세요', 1); };
  $$('[data-us]', el).forEach(b => b.onclick = () => { P.useSet = +b.dataset.us; LS.set('pds.useset', P.useSet); renderReview(); });
  $$('[data-topin]', el).forEach(b => b.onclick = () => V.go('pin'));
  bindUndo(el);
  // valve65 ('비교 된 결과 삭제' · '입력된 pds 삭제'): ✕ = this pair out of the 검토 세트 (files stay) · 🗑 = the PDS files themselves
  $$('[data-delpair]', el).forEach(b => b.onclick = async () => { const ids = b.dataset.delpair.split(',').map(Number), was = set.pairs;
    const left = was.filter(p => !(p[0] === ids[0] && p[2] === ids[2]));
    if (left.length === was.length || !confirm('이 비교 결과를 검토 세트에서 뺄까요?\n\nPDF 는 지워지지 않습니다 — 비교 검토 준비에서 다시 짝지을 수 있고, Ctrl+Z 로 바로 되돌립니다.')) return;
    try { await api('PUT', `/projects/${S.pid}/pds/set`, { pairs: left, force: true });
      undoPush('비교 결과 삭제', () => api('PUT', `/projects/${S.pid}/pds/set`, { pairs: was, force: true }));
      toast(`비교 결과를 뺐습니다 (PDF 는 그대로)${UZ}`); renderReview(); } catch (e) { toast(e.message, 1); } });
  $$('[data-delpds]', el).forEach(b => b.onclick = () => { const d = docs.find(x => x.doc_no === b.dataset.delpds); if (!d) return;
    const fs = [...new Set((d.ids || []).filter(Boolean))].map(id => { const c = (d.choices || []).find(x => x.id === id) || {}; return { id, name: `${d.doc_no} Rev.${c.rev || '?'} · ${c.filename || ''}` }; });
    pickDel(fs, renderReview); });
  bindDocBar(el, renderReview);
}

buildMenu();
/* valve60: from the moment the page opens (its start-up also waits for the PDS), a line on top counts the PDS being read */
(function readBanner() {
  let n = 0;
  const tick = () => api('GET', `/projects/${S.pid || Q.get('pid') || 0}/pds/progress`).then(p => {
    let b = $('#pdsread');
    if (p.reading) {
      if (!b) { b = document.createElement('div'); b.id = 'pdsread'; b.className = 'banner info'; $('#views').prepend(b); }
      b.textContent = `PDS 읽는 중 ${p.done}/${p.total} — 프로그램이 새로 바뀐 뒤 처음 한 번만 읽습니다 (다음부터는 바로 열립니다)`;
    } else if (b) b.remove();
    if (p.reading || ++n < 8) setTimeout(tick, 800);
  }).catch(() => { if (++n < 8) setTimeout(tick, 800); });
  setTimeout(tick, 300);
})();
/* ── 비교 검토 준비 — valve62 (user 2026-12-05: '이전 pdf 넣는 곳과 최신 pdf 넣는 곳 · 여러 개를 넣으면 우선 list · 검토 시작을
   누르면 검토 · 사용자가 비교 대상을 서로 매칭'): files are only listed (their number · Rev. read from the first pages, nothing
   stored) until 검토 시작 — then the new ones are uploaded and the matched pairs become the 검토 세트 of 최종 검토 ──────────── */
P.stg = { old: [], new: [] }; P.mt = {}; P.ack = {};
let FK = 0;
// valve64: the order is what the FILE says (TITLE NO. · REVISION NO. read by the server: rank), never its name alone
const rankOf = f => f.rank ?? 50;
const fileOf = k => P.stg.old.find(f => f.k === k) || P.stg.new.find(f => f.k === k);
const flab = f => `${f.doc_no || '(TITLE NO. 못 읽음)'} · ${f.label || 'Rev.' + (f.rev || '?')} · ${f.name}`;
const identOf = f => f && { key: f.key, doc_no: f.doc_no, rev: f.rev, rank: f.rank, label: f.label, advance: f.advance, warn: f.warn || [] };
function plan() {
  const N = P.stg.new.filter(f => !f.err && !f.busy), O = P.stg.old.filter(f => !f.err && !f.busy), grp = {};
  N.forEach(f => (grp[f.doc_no || '#' + f.k] ||= []).push(f));
  Object.values(grp).forEach(g => g.sort((a, b) => rankOf(b) - rankOf(a)));
  const auto = f => { const g = grp[f.doc_no || '#' + f.k]; return g[0] === f && g[1] ? g[1].k : ''; };
  const midOf = f => { const o = P.mt[f.k]; return o && 'mid' in o ? o.mid : auto(f); };
  const mids = new Set(N.map(midOf).filter(Boolean));
  const rows = N.filter(f => !mids.has(f.k)).map(f => {
    const o = P.mt[f.k] || {}, same = O.filter(x => x.doc_no && x.doc_no === f.doc_no).sort((a, b) => rankOf(b) - rankOf(a));
    const prevK = 'prev' in o ? o.prev : (same.find(x => rankOf(x) < rankOf(f)) || same[same.length - 1])?.k || '';
    return { fin: f, prev: fileOf(prevK) || null, mid: fileOf(midOf(f)) || null, how: 'prev' in o || 'mid' in o ? 'user' : prevK ? 'auto' : 'none', off: !!o.off };
  });
  const used = new Set(rows.filter(r => !r.off).flatMap(r => [r.prev?.k, r.mid?.k]));
  return { rows, lone: O.filter(f => !used.has(f.k)) };
}
async function addFiles(side, files) {
  const xs = [...files].filter(f => /\.pdf$/i.test(f.name));
  if (xs.length < files.length) toast('PDF 만 넣을 수 있습니다 — PDF 가 아닌 파일은 뺐습니다', 1);
  if (!xs.length) return;
  const its = xs.map(file => ({ k: 'f' + (++FK), side, file, name: file.name, size: file.size, doc_no: '', rev: '', id: null, st: '파일 안의 TITLE NO. · REV. 읽는 중…', busy: true, err: '', fresh: true }));
  P.stg[side].push(...its); renderPin();
  const fd = new FormData(); xs.forEach(f => fd.append('files', f, f.name));
  try {
    const j = await api('POST', `/projects/${S.pid}/pds/peek`, fd);
    j.files.forEach((r, n) => Object.assign(its[n], r, { busy: false, err: r.error, st: r.error || (r.id ? '이미 올라온 파일 — 다시 올리지 않음' : '대기 — 검토 시작 때 올림') }));
  } catch (e) { its.forEach(f => { f.busy = false; f.err = e.message; f.st = e.message; }); }
  renderPin();
  // valve69 (user 2026-12-09: Brownfield_Total · requisition 'Process_Data'): a PDF that binds several PDS is uploaded now, split per PDS,
  // and each PDS takes its own line (and is matched by its own TITLE NO. · REV.)
  for (const f of its.filter(x => x.bundle?.length && !x.err)) {
    f.busy = true; f.st = `PDS ${f.bundle.length}개 묶음 — 나눠 올리는 중…`; renderPin();
    try {
      const fd2 = new FormData(); fd2.append('kind', 'process'); fd2.append('files', f.file, f.name);
      const j = await api('POST', `/projects/${S.pid}/upload`, fd2);
      for (let t = 0; t < 2400; t++) { const s2 = await api('GET', `/jobs/${j.id}`); if (s2.status !== 'running') break; f.st = `PDS ${f.bundle.length}개 묶음 — 읽는 중 ${s2.done || 0}/${s2.total || '?'}`; renderPin(); await new Promise(r => setTimeout(r, 500)); }
      P.stg[side] = P.stg[side].filter(x => x !== f);
      const names = Object.fromEntries((j.ids || []).map((id, n) => [id, `${f.name} › ${f.bundle[n]?.doc_no || n + 1}`]));
      toast(`${f.name} — PDS ${(j.ids || []).length}개로 나눠 올렸습니다`);
      await addUploaded(side, j.ids || [], names);
    } catch (e) { f.busy = false; f.err = e.message; f.st = e.message; renderPin(); }
  }
}
async function addUploaded(side, ids, names = {}) {
  const its = ids.map(id => ({ k: 'f' + (++FK), side, file: null, name: names[id] || '', id, st: '읽는 중…', busy: true, err: '', fresh: true }));
  P.stg[side].push(...its); renderPin();
  try { const j = await api('GET', `/projects/${S.pid}/pds/ident?ids=${ids.join(',')}`);
    its.forEach(f => { const r = j.files.find(x => x.id === f.id) || {}; Object.assign(f, r, { name: f.name, busy: false, st: '이미 올린 파일' }); }); }
  catch (e) { its.forEach(f => { f.busy = false; f.err = e.message; f.st = e.message; }); }
  renderPin();
}
const moveFile = (k, side) => { const f = fileOf(k); if (!f || f.side === side) return;
  P.stg[f.side] = P.stg[f.side].filter(x => x !== f); f.side = side; f.fresh = true; P.stg[side].push(f);
  Object.values(P.mt).forEach(o => { if (o.prev === k) delete o.prev; if (o.mid === k) delete o.mid; }); delete P.mt[k];
  toast(`${f.name} → ${side === 'old' ? '이전' : '최신'} Rev. 쪽으로 옮김`); renderPin(); };
/* valve67 (user 2026-12-09: 'PDF 를 넣으면 old / new 변경을 입력할 수 있는 GUI · 비교 시작 전에 적으면 출력에 반영'): the project's
   Old → New tag list — pasted ('Old / New' a line) or typed; every comparison · Excel shows those pairs as Tag 변경 */
P.ren = null;
const renParse = text => String(text || '').split(/\r?\n/).map(l => l.replace(/^[\s\-•*·]+/, '').trim()).filter(Boolean).map(l => {
  let ps = l.split(/\s*(?:\/|→|->|=>|\t|,|;)\s*/).filter(Boolean);
  if (ps.length < 2) ps = l.split(/\s+/).filter(Boolean);
  return ps.length >= 2 ? { old: ps[0].trim(), new: ps[1].trim() } : null;
}).filter(x => x && !/^(old|이전)$/i.test(x.old) && !/^(new|최신)$/i.test(x.new));
async function renSave(host, msg) {
  try { const j = await api('PUT', `/projects/${S.pid}/pds/renames`, { items: P.ren.filter(r => r.old || r.new).map(r => ({ old: r.old, new: r.new })) });
    P.ren = j.items; P.sumC = null;
    toast((msg || `Tag 변경 ${j.items.length}쌍 저장 — 비교 · Excel 에 반영됩니다`) + (j.skipped?.length ? ` · 빼놓은 줄 ${j.skipped.length}: ${j.skipped.slice(0, 3).join(' , ')}` : ''), j.skipped?.length ? 1 : 0);
  } catch (e) { toast(e.message, 1); }
  drawRen(host);
}
function drawRen(host) {
  if (!host) return;
  const R = P.ren || [];
  const st = r => r.docs?.length ? `<span class="pck pck-ok">✓ ${esc(r.docs.join(' · '))} 에 적용</span>`
    : r.docs == null ? '<span class="soft">저장하면 확인</span>'
    : !r.has_new && !r.has_old ? '<span class="soft">올린 PDS 에 아직 없음 (PDF 를 올리면 확인)</span>'
    : !r.has_old ? '<span class="pck pck-warn">⚠ 이전 Tag 를 올린 PDS 에서 못 찾음</span>'
    : !r.has_new ? '<span class="pck pck-warn">⚠ 최신 Tag 를 올린 PDS 에서 못 찾음</span>'
    : '<span class="pck pck-warn">⚠ 같은 PDS 의 이전 · 최신 Rev. 에 나뉘어 있지 않음</span>';
  const on = R.filter(r => r.docs?.length).length;
  host.innerHTML = `<h3 style="margin:0 0 6px">③ Tag 변경 입력 (Old → New) <span class="soft" style="font-weight:400">— 선택 · 이전 Rev. 의 Tag 가 최신 Rev. 에서 번호가 바뀐 경우.
      적어 두면 New · Delete 가 아니라 <b>Tag 변경</b> 으로 값끼리 비교하고 화면 · Excel 에 '이전 Tag' 로 표기합니다</span></h3>
    <div class="prenin"><textarea data-rentext rows="3" placeholder="여러 줄 붙여넣기 — 한 줄에 한 쌍:  98BDV102 / 98BDV107   (구분: / → , 탭)"></textarea>
      <div><button data-renadd class="pri">＋ 목록에 넣기</button><button data-renrow>＋ 빈 줄</button>${R.length ? '<button data-renclr class="pdel">모두 지우기</button>' : ''}
        <div class="soft" style="margin-top:6px">${R.length ? `${R.length}쌍 · 적용 ${on}` : '아직 없음'}</div></div></div>
    ${R.length ? `<div class="prenlist"><table class="t"><thead><tr><th>#</th><th>Old (이전 Rev. Tag)</th><th></th><th>New (최신 Rev. Tag)</th><th>확인</th><th></th></tr></thead><tbody>
      ${R.map((r, i) => `<tr><td class="mono">${i + 1}</td><td><input data-reno="${i}" value="${esc(r.old || '')}" placeholder="이전 Tag"></td><td class="parrow">→</td>
        <td><input data-renn="${i}" value="${esc(r.new || '')}" placeholder="최신 Tag"></td><td>${st(r)}</td><td><button data-renx="${i}" class="pdel" title="이 줄 지우기">✕</button></td></tr>`).join('')}</tbody></table></div>` : ''}`;
  $('[data-renadd]', host).onclick = () => { const xs = renParse($('[data-rentext]', host).value);
    if (!xs.length) { toast("한 줄에 'Old / New' 한 쌍씩 적어 주세요", 1); return; }
    const key = t => String(t).toUpperCase().replace(/[^0-9A-Z]/g, ''), have = new Set((P.ren || []).map(r => key(r.new) + '|' + key(r.old)));
    xs.forEach(x => { const k = key(x.new) + '|' + key(x.old); if (!have.has(k)) { have.add(k); (P.ren ||= []).push(x); } });
    renSave(host); };
  $('[data-renrow]', host).onclick = () => { (P.ren ||= []).push({ old: '', new: '' }); drawRen(host); $(`[data-reno="${P.ren.length - 1}"]`, host)?.focus(); };
  if ($('[data-renclr]', host)) $('[data-renclr]', host).onclick = () => { if (confirm(`Tag 변경 목록 ${R.length}쌍을 모두 지울까요?`)) { P.ren = []; renSave(host, 'Tag 변경 목록을 비웠습니다'); } };
  $$('[data-reno], [data-renn]', host).forEach(i => i.onchange = () => { const k = i.dataset.reno != null ? 'old' : 'new', r = P.ren[+(i.dataset.reno ?? i.dataset.renn)];
    r[k] = i.value.trim(); if (r.old && r.new) renSave(host); });
  $$('[data-renx]', host).forEach(b => b.onclick = () => { P.ren.splice(+b.dataset.renx, 1); renSave(host, 'Tag 변경 한 쌍을 지웠습니다'); });
}

/* valve70 (user 2026-12-09: '유사 tag 는 첨부(엔지니어 목록) 기준이 우선 · 오류면 사이즈 · 재질이 같은 유사 tag 를 부여'): the project's
   New → 유사 Tag list.  A pair whose Size · Pipe Class · Body differ is kept but not used — the tool shows why and gives its own */
P.sl = null;
async function simSave(host, msg) {
  try { const j = await api('PUT', `/projects/${S.pid}/pds/simlist`, { items: P.sl.filter(r => r.new || r.sim).map(r => ({ new: r.new, sim: r.sim })) });
    P.sl = j.items; P.sumC = null;
    const bad = j.items.filter(r => r.why).length;
    toast((msg || `유사 Tag ${j.items.length}쌍 저장${bad ? ` · 맞지 않는 ${bad}쌍은 같은 Size·재질 Tag 로 대신` : ''} — 비교 · Excel 에 반영됩니다`) + (j.skipped?.length ? ` · 빼놓은 줄 ${j.skipped.length}: ${j.skipped.slice(0, 3).join(' , ')}` : ''), j.skipped?.length ? 1 : 0);
  } catch (e) { toast(e.message, 1); }
  drawSim(host);
}
function drawSim(host) {
  if (!host) return;
  const R = P.sl || [];
  const st = r => r.why == null ? '<span class="soft">저장하면 확인</span>'
    : r.ok ? `<span class="pck pck-ok">✓ Size · 재질 맞음${r.docs?.length ? ' · ' + esc(r.docs.join(' · ')) : ''}</span>`
    : `<span class="pck pck-warn" title="이 쌍은 쓰지 않고 같은 Size · 재질의 Tag 를 자동으로 넣습니다">⚠ ${esc(r.why)} → 자동</span>`;
  const on = R.filter(r => r.ok).length;
  host.innerHTML = `<h3 style="margin:0 0 6px">④ 유사 Tag 입력 (New → 유사) <span class="soft" style="font-weight:400">— 선택 · 엔지니어가 정한 유사 Tag 가 <b>우선</b>.
      Size · Pipe Class(재질) · Ball/Butterfly 가 다르면 쓰지 않고 같은 Size · 재질의 Tag 를 자동으로 넣고 그 사유를 비고에 적습니다</span></h3>
    <div class="prenin"><textarea data-sltext rows="3" placeholder="여러 줄 붙여넣기 — 한 줄에 한 쌍:  98BDV004 / 98ESDV111   (New Tag / 유사 Tag · 구분: / → , 탭)"></textarea>
      <div><button data-sladd class="pri">＋ 목록에 넣기</button><button data-slrow>＋ 빈 줄</button>${R.length ? '<button data-slclr class="pdel">모두 지우기</button>' : ''}
        <div class="soft" style="margin-top:6px">${R.length ? `${R.length}쌍 · 맞음 ${on}` : '아직 없음 — 없으면 같은 Size · 재질의 Tag 를 자동으로'}</div></div></div>
    ${R.length ? `<div class="prenlist"><table class="t"><thead><tr><th>#</th><th>New Tag</th><th></th><th>유사 Tag</th><th>확인</th><th></th></tr></thead><tbody>
      ${R.map((r, i) => `<tr><td class="mono">${i + 1}</td><td><input data-sln="${i}" value="${esc(r.new || '')}" placeholder="New Tag"></td><td class="parrow">≈</td>
        <td><input data-sls="${i}" value="${esc(r.sim || '')}" placeholder="유사 Tag"></td><td>${st(r)}</td><td><button data-slx="${i}" class="pdel" title="이 줄 지우기">✕</button></td></tr>`).join('')}</tbody></table></div>` : ''}`;
  $('[data-sladd]', host).onclick = () => { const xs = renParse($('[data-sltext]', host).value).map(x => ({ new: x.old, sim: x.new }));
    if (!xs.length) { toast("한 줄에 'New / 유사' 한 쌍씩 적어 주세요", 1); return; }
    const key = t => String(t).toUpperCase().replace(/[^0-9A-Z]/g, '');
    xs.forEach(x => { const i = (P.sl ||= []).findIndex(r => key(r.new) === key(x.new)); if (i >= 0) P.sl[i] = x; else P.sl.push(x); });
    simSave(host); };
  $('[data-slrow]', host).onclick = () => { (P.sl ||= []).push({ new: '', sim: '' }); drawSim(host); $(`[data-sln="${P.sl.length - 1}"]`, host)?.focus(); };
  if ($('[data-slclr]', host)) $('[data-slclr]', host).onclick = () => { if (confirm(`유사 Tag 목록 ${R.length}쌍을 모두 지울까요?`)) { P.sl = []; simSave(host, '유사 Tag 목록을 비웠습니다'); } };
  $$('[data-sln], [data-sls]', host).forEach(i => i.onchange = () => { const k = i.dataset.sln != null ? 'new' : 'sim', r = P.sl[+(i.dataset.sln ?? i.dataset.sls)];
    r[k] = i.value.trim(); if (r.new && r.sim) simSave(host); });
  $$('[data-slx]', host).forEach(b => b.onclick = () => { P.sl.splice(+b.dataset.slx, 1); simSave(host, '유사 Tag 한 쌍을 지웠습니다'); });
}

async function renderPin() {
  const el = $('#v-pin');
  const { rows, lone } = plan(), act = rows.filter(r => !r.off);
  const [sm, set, ck] = await Promise.all([getSum(true), api('GET', `/projects/${S.pid}/pds/set`),
    act.length ? api('POST', `/projects/${S.pid}/pds/check`, { pairs: act.map(r => [identOf(r.prev), identOf(r.mid), identOf(r.fin)]) }) : { checks: [] }]);
  act.forEach((r, n) => { r.chk = r.prev ? ck.checks[n] : [{ lvl: 'err', msg: '이전 Rev. 파일을 고르세요 (목록에서 끌어다 놓거나 고르기)' }]; });
  const sig = r => `${r.fin.k}|${r.prev?.k}|${r.mid?.k}|` + r.chk.filter(c => c.lvl === 'warn').map(c => c.msg).join('/');
  act.forEach(r => { r.err = r.chk.some(c => c.lvl === 'err'); r.warn = r.chk.some(c => c.lvl === 'warn'); r.acked = !r.warn || !!P.ack[sig(r)]; });
  const ok = act.filter(r => !r.err && r.acked), need = act.filter(r => !r.err && !r.acked).length, bad = act.filter(r => r.err).length;
  const up = sm.documents.flatMap(d => d.revs.map(r => ({ ...r, doc_no: d.doc_no })));
  const src = (f, k) => { const s = f[k + '_src'] || ''; return s ? `<i class="psrc ${s === '파일 안' || s === '바닥글' || s === '표제란' ? 'in' : 'nm'}" title="${s === '파일 이름' ? '파일 안에서 못 읽어 파일 이름에서 가져옴' : '파일 안 (' + s + ') 에서 읽음'}">${s === '파일 이름' ? '이름' : '파일 안'}</i>` : ''; };
  const zone = (side, h, sub) => {
    const L = P.stg[side], have = new Set(L.map(f => f.id).filter(Boolean));
    return `<div class="card pzone" data-zone="${side}"><div class="pdrop ${side === 'old' ? 'p-old' : ''}" data-drop="${side}"><h3>${h}</h3><div class="soft">${sub}</div>
        <div class="soft">여러 개를 한꺼번에 — 끌어다 놓거나 눌러서 고르기 · 넣기만 하고 검토는 <b>검토 시작</b> 을 누를 때</div>
        <input type="file" accept=".pdf" multiple hidden data-in="${side}"></div>
      <div class="ptools" style="margin-top:6px"><select data-pick="${side}"><option value="">＋ 이미 올린 PDS 에서 넣기…</option>${up.filter(r => !have.has(r.id)).map(r => `<option value="${r.id}">${esc(r.doc_no)} · Rev.${esc(r.rev || '?')} · ${esc(r.filename)}</option>`).join('')}</select>
        ${L.length ? `<button data-clrz="${side}">목록 비우기</button>` : ''}<span class="soft">${L.length}개 · 줄을 끌어 다른 쪽이나 매칭 표에 놓을 수 있습니다</span></div>
      <div class="pfiles">${L.length ? `<table class="t"><thead><tr><th></th><th>파일</th><th>TITLE NO.</th><th>REV.</th><th>상태</th><th></th></tr></thead><tbody>${L.map(f => `<tr draggable="${f.busy || f.err ? 'false' : 'true'}" data-fk="${f.k}" class="${f.fresh ? 'pnew' : ''}${f.busy ? ' pbusy' : ''}">
        <td class="pgrip" title="끌어서 옮기기">⋮⋮</td>
        <td title="${esc(f.title || f.name)}"><a href="#" data-view="${f.k}" title="PDF 보기 (새 탭)">${esc(f.name || '')}</a></td>
        <td class="mono">${f.busy ? '<span class="pspin"></span>' : esc(f.doc_no || '—')} ${f.busy ? '' : src(f, 'doc')}</td>
        <td><b>${f.busy ? '' : esc(f.label || '')}</b> ${f.busy ? '' : src(f, 'rev')}</td>
        <td class="${f.err ? 'pf-err' : f.id ? 'pf-old' : ''}">${esc(f.st)}${(f.warn || []).length ? ` <span class="pwarn" title="${esc(f.warn.join('\n'))}">⚠ ${f.warn.length}</span>` : ''}${f.prog != null ? `<div class="pbar"><i style="width:${f.prog}%"></i></div>` : ''}</td>
        <td class="pact"><button class="xx" data-mv="${f.k}" title="${side === 'old' ? '최신' : '이전'} Rev. 쪽으로 옮기기">${side === 'old' ? '→' : '←'}</button><button class="xx" data-rm="${f.k}" title="목록에서 빼기">✕</button></td></tr>`).join('')}</tbody></table>`
        : '<div class="soft pempty">아직 없음 — 위 칸에 PDF 를 놓으세요</div>'}</div></div>`;
  };
  const optF = (L, cur, none) => `<option value="">${none}</option>` + L.filter(f => !f.err && !f.busy).map(f => `<option value="${f.k}" ${cur && cur.k === f.k ? 'selected' : ''}>${esc(flab(f))}</option>`).join('');
  const HOW = { auto: ['pm-auto', '자동'], user: ['pm-user', '사용자 지정'], none: ['pm-none', '짝 없음'] };
  const chk = r => r.off ? '<span class="soft">검토에서 뺌</span>' : r.chk.map(c => `<div class="pck pck-${c.lvl}">${{ ok: '✓', warn: '⚠', err: '✕' }[c.lvl]} ${esc(c.msg)}${c.fix === 'swap' ? ` <button data-swap="${r.fin.k}" title="이 두 파일의 이전 · 최신 칸을 바꿉니다">⇄ 이전 · 최신 바꾸기</button>` : ''}</div>`).join('')
    + (r.warn && !r.err ? `<label class="pack"><input type="checkbox" data-ack="${esc(sig(r))}" ${r.acked ? 'checked' : ''}> 위 내용을 확인했습니다 — 이대로 비교</label>` : '');
  const side = (f, cls) => f ? `<div class="pside ${cls}"><b>${esc(f.doc_no || '(TITLE NO. ?)')}</b> <span class="prev">${esc(f.label || '')}</span><div class="soft">${esc(f.name)}</div></div>` : '';
  el.innerHTML = `<div class="vh"><h2>비교 검토 준비</h2><span class="soft">① 이전 · 최신 PDF 넣기 → ② 매칭 확인 (파일 안의 TITLE NO. · REV. 로 확인) → ③ 검토 시작</span></div>
    ${set.pairs?.length ? `<div class="card pset"><b>지금 검토 세트</b> ${set.pairs.length}쌍 <span class="soft">${esc(set.by || '')} ${esc(day(set.at))}</span><span class="sp"></span>
      <button data-goprv>최종 검토에서 보기</button><button data-unset title="세트를 지우면 최종 검토는 올린 PDS 전체를 문서 번호끼리 비교합니다">세트 지우기</button></div>` : ''}
    <div class="pin2">${zone('old', '① 이전 Rev. PDF (비교 기준)', '예: Rev.B — 이 Rev. 을 기준으로 바뀐 값을 찾습니다')}${zone('new', '① 최신 Rev. PDF (검토 대상)', '예: Rev.0 · Advance Copy — 같은 TITLE NO. 가 둘이면 앞 Rev. 은 중간 Rev. 으로')}</div>
    <div class="card"><h3 style="margin:0 0 6px">② 비교 대상 매칭 <span class="soft" style="font-weight:400">— 파일 안의 TITLE NO. 가 같은 것끼리 자동으로 짝짓고, REVISION NO. 순서를 확인합니다. 바꾸려면 고르거나 이전 파일 줄을 끌어다 놓으세요</span></h3>
      ${rows.length ? `<table class="t pmatch"><thead><tr><th>검토</th><th>최신 Rev. (검토 대상)</th><th></th><th>이전 Rev. (비교 기준)</th><th>중간 Rev. (있으면)</th><th>확인 결과</th></tr></thead><tbody>
        ${rows.map(r => `<tr class="${r.off ? 'off' : r.err ? 'pm-err' : r.warn && !r.acked ? 'pm-warn' : 'pm-ok'}" data-row="${r.fin.k}" data-ks="${[r.fin.k, r.prev?.k, r.mid?.k].filter(Boolean).join(' ')}">
          <td><input type="checkbox" data-on="${r.fin.k}" ${r.off ? '' : 'checked'} title="이 짝을 검토에 넣기"></td>
          <td>${side(r.fin, 'pnewf')}</td><td class="parrow">⇆<div class="soft ${HOW[r.how][0]}">${HOW[r.how][1]}</div></td>
          <td class="pdropc" data-dropprev="${r.fin.k}">${side(r.prev, 'poldf')}<select data-mp="${r.fin.k}">${optF(P.stg.old, r.prev, '— 이전 파일 고르기 —')}</select></td>
          <td><select data-mm="${r.fin.k}">${optF([...P.stg.new.filter(f => f !== r.fin), ...P.stg.old], r.mid, '— 없음 —')}</select>${r.mid ? side(r.mid, 'pmidf') : ''}</td>
          <td class="pchk">${chk(r)}</td></tr>`).join('')}</tbody></table>`
        : '<div class="soft">최신 Rev. PDF 를 넣으면 여기에 짝이 나옵니다.</div>'}
      ${lone.length ? `<div class="soft" style="margin-top:6px">짝 없는 이전 파일: ${lone.map(f => `<span class="plone" draggable="true" data-fk="${f.k}">${esc(flab(f))}</span>`).join(' ')}</div>` : ''}</div>
    <div class="card pren" data-ren></div>
    <div class="card pren" data-sl></div>
    <div class="pstart"><button class="pbig pri pgo" data-go ${ok.length && !bad && !need ? '' : 'disabled'}>▶ 검토 시작 (${ok.length}쌍)</button>
      <span class="soft" data-gost>${bad ? `<b class="pf-err">✕ ${bad}쌍 — 파일 안의 TITLE NO. · REV. 가 짝과 맞지 않습니다 (빨간 줄)</b> ` : ''}${need ? `<b class="pwarn">⚠ ${need}쌍 확인 필요</b> ` : ''}${ok.length && !bad && !need ? '새 파일을 올리고 읽은 뒤 최종 검토 화면으로 갑니다' : ''}</span></div>`;
  P.stg.old.concat(P.stg.new).forEach(f => { f.fresh = false; });
  $$('[data-drop]', el).forEach(z => {
    const inp = $('[data-in]', z);
    z.onclick = e => { if (e.target !== inp) inp.click(); };
    inp.onchange = () => { addFiles(z.dataset.drop, inp.files); inp.value = ''; };
  });
  // drag & drop: PDFs from the desktop onto a zone (card) · a listed file onto the other zone · an earlier file onto a match row
  let drag = '';
  $$('[data-fk]', el).forEach(tr => { tr.ondragstart = e => { drag = tr.dataset.fk; e.dataTransfer.setData('text/plain', drag); e.dataTransfer.effectAllowed = 'move'; el.classList.add('pdragging'); };
    tr.ondragend = () => { drag = ''; el.classList.remove('pdragging'); $$('.over', el).forEach(x => x.classList.remove('over')); }; });
  $$('[data-zone]', el).forEach(z => {
    z.ondragover = e => { e.preventDefault(); $('.pdrop', z).classList.add('over'); };
    z.ondragleave = e => { if (!z.contains(e.relatedTarget)) $('.pdrop', z).classList.remove('over'); };
    z.ondrop = e => { e.preventDefault(); $('.pdrop', z).classList.remove('over');
      if (drag) moveFile(drag, z.dataset.zone); else if (e.dataTransfer.files.length) addFiles(z.dataset.zone, e.dataTransfer.files); };
  });
  $$('[data-dropprev]', el).forEach(c => {
    c.ondragover = e => { if (drag) { e.preventDefault(); c.classList.add('over'); } };
    c.ondragleave = () => c.classList.remove('over');
    c.ondrop = e => { e.preventDefault(); c.classList.remove('over'); const f = fileOf(drag); if (!f) return;
      if (f.side !== 'old') { P.stg.new = P.stg.new.filter(x => x !== f); f.side = 'old'; P.stg.old.push(f); }
      (P.mt[c.dataset.dropprev] ||= {}).prev = f.k; toast(`${f.name} → 이전 Rev. 으로 짝지음`); renderPin(); };
  });
  // a match row lights its files in the lists (and back)
  $$('[data-row]', el).forEach(tr => { const ks = tr.dataset.ks.split(' ');
    tr.onmouseenter = () => ks.forEach(k => $(`tr[data-fk="${k}"]`, el)?.classList.add('phl'));
    tr.onmouseleave = () => $$('.phl', el).forEach(x => x.classList.remove('phl')); });
  $$('.pfiles tr[data-fk]', el).forEach(tr => {
    tr.onmouseenter = () => $$('[data-row]', el).filter(r => r.dataset.ks.split(' ').includes(tr.dataset.fk)).forEach(r => r.classList.add('phl'));
    tr.onmouseleave = () => $$('.phl', el).forEach(x => x.classList.remove('phl')); });
  $$('[data-view]', el).forEach(a => a.onclick = e => { e.preventDefault(); const f = fileOf(a.dataset.view);
    const u = f.id ? `/api/valve/documents/${f.id}/file` : f.file ? URL.createObjectURL(f.file) : ''; if (u) window.open(u, '_blank'); });
  $$('[data-pick]', el).forEach(s => s.onchange = () => { const r = up.find(x => x.id === +s.value); if (r) addUploaded(s.dataset.pick, [r.id], { [r.id]: r.filename }); });
  $$('[data-mv]', el).forEach(b => b.onclick = () => { const f = fileOf(b.dataset.mv); moveFile(f.k, f.side === 'old' ? 'new' : 'old'); });
  $$('[data-rm]', el).forEach(b => b.onclick = () => { for (const s of ['old', 'new']) P.stg[s] = P.stg[s].filter(f => f.k !== b.dataset.rm); delete P.mt[b.dataset.rm]; renderPin(); });
  $$('[data-clrz]', el).forEach(b => b.onclick = () => { P.stg[b.dataset.clrz] = []; P.mt = {}; renderPin(); });
  $$('[data-on]', el).forEach(c => c.onchange = () => { (P.mt[c.dataset.on] ||= {}).off = !c.checked; renderPin(); });
  $$('[data-mp]', el).forEach(c => c.onchange = () => { (P.mt[c.dataset.mp] ||= {}).prev = c.value; renderPin(); });
  $$('[data-mm]', el).forEach(c => c.onchange = () => { (P.mt[c.dataset.mm] ||= {}).mid = c.value; renderPin(); });
  $$('[data-ack]', el).forEach(c => c.onchange = () => { if (c.checked) P.ack[c.dataset.ack] = 1; else delete P.ack[c.dataset.ack]; renderPin(); });
  $$('[data-swap]', el).forEach(b => b.onclick = () => { const r = rows.find(x => x.fin.k === b.dataset.swap); if (!r?.prev) return;
    const a = r.prev, f = r.fin;
    P.stg.old = P.stg.old.filter(x => x !== a); P.stg.new = P.stg.new.filter(x => x !== f);
    a.side = 'new'; f.side = 'old'; a.fresh = f.fresh = true; P.stg.new.push(a); P.stg.old.push(f);
    delete P.mt[f.k]; delete P.mt[a.k]; toast(`${a.label} ↔ ${f.label} 바꿈 — 파일 안 REV. 순서대로`); renderPin(); });
  if (P.ren == null) P.ren = await api('GET', `/projects/${S.pid}/pds/renames`).then(j => j.items, () => []);
  drawRen($('[data-ren]', el));
  if (P.sl == null) P.sl = await api('GET', `/projects/${S.pid}/pds/simlist`).then(j => j.items, () => []);
  drawSim($('[data-sl]', el));
  $('[data-goprv]', el)?.addEventListener('click', () => { P.useSet = 1; LS.set('pds.useset', 1); V.go('prv'); });
  $('[data-unset]', el)?.addEventListener('click', async () => { await api('PUT', `/projects/${S.pid}/pds/set`, { pairs: [] }); toast('검토 세트를 지웠습니다 — 최종 검토는 PDS 전체'); renderPin(); });
  $('[data-go]', el).onclick = () => startReview(ok, $('[data-gost]', el), $('[data-go]', el));
}
async function startReview(rows, st, btn) {
  btn.disabled = true;
  const paint = () => { $$('#v-pin .pfiles tr[data-fk]').forEach(tr => { const f = fileOf(tr.dataset.fk); if (!f) return;
    const c = tr.children[4]; c.innerHTML = `${esc(f.st)}${f.prog != null ? `<div class="pbar"><i style="width:${f.prog}%"></i></div>` : ''}`; }); };
  try {
    const need = [...new Set(rows.flatMap(r => [r.fin, r.prev, r.mid]).filter(f => f && !f.id && f.file))];
    need.forEach(f => { f.st = '올릴 차례'; f.prog = 0; }); paint();
    for (let n = 0; n < need.length; n++) {
      const f = need[n]; st.textContent = `올리는 중 ${n + 1}/${need.length} — ${f.name}`; f.st = '올리는 중'; f.prog = 30; paint();
      const fd = new FormData(); fd.append('kind', 'process'); fd.append('files', f.file, f.name);
      const j = await api('POST', `/projects/${S.pid}/upload`, fd);
      f.jid = j.id; f.id = (j.ids || [])[0] || null; f.st = '읽는 중'; f.prog = 60; paint();
    }
    for (let t = 0; need.some(f => f.jid && !f.done); t++) {
      for (const f of need.filter(x => x.jid && !x.done)) {
        const j = await api('GET', `/jobs/${f.jid}`);
        if (j.status !== 'running') { f.done = true; f.prog = 100; f.st = j.status === 'done' ? '✓ 올림 · 읽음' : `오류 — ${(j.errors || []).join(' ') || j.status}`; }
        else f.prog = Math.min(95, 60 + Math.round(35 * (j.done || 0) / Math.max(1, j.total || 1)));
      }
      paint(); st.textContent = `PDF 읽는 중 ${need.filter(f => f.done).length}/${need.length}`;
      if (need.some(f => !f.done)) await new Promise(r => setTimeout(r, 500));
      if (t > 1200) throw new Error('읽기가 너무 오래 걸립니다 — PDS 올리기 화면에서 상태를 확인하세요');
    }
    const pairs = rows.filter(r => r.fin.id && r.prev?.id).map(r => [r.prev.id, r.mid?.id || 0, r.fin.id]);
    if (!pairs.length) throw new Error('올리지 못한 파일이 있어 짝을 만들 수 없습니다');
    await api('PUT', `/projects/${S.pid}/pds/set`, { pairs });
    P.sumC = null; P.useSet = 1; LS.set('pds.useset', 1);
    toast(`검토 세트 ${pairs.length}쌍 — 최종 검토를 엽니다`); V.go('prv');
  } catch (e) { toast(e.message, 1); st.textContent = e.message; btn.disabled = false; }
}


const RUN = { pin: renderPin, pdash: renderDash, prv: renderReview, psum: renderSum, ptags: renderTags, pcmp: renderCmp };
window.PDS = { changed() { if (S.view === 'prv') renderReview(true); else if (S.view === 'pin') renderPin(); },
  render(v) { P.sum = null; P.tags = null; P.ckey = null; P.ren = null; P.sl = null;          // each menu visit reads afresh (a PDS just uploaded shows at once)
  (RUN[v] || renderDash)().catch(e => { console.error(e); toast(e.message, 1); }); } };
})();

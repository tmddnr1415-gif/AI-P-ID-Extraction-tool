/* XGrid — a light spreadsheet grid (valve50, user 2026-11-27: '모든 셀이 살아 있어야 하고 매우 가볍게 움직여야 한다').
 *
 *   const g = XGrid(host, { cols, rows, freeze, rowH, maxH, onAction });
 *   cols : [{ label, w }]                       rows : [{ cls, cells: [{ v, h, c, t }] }]
 *          v = text (copied · shown) · h = HTML instead of v (a link, a select) · c = cell class · t = the formula-bar text
 *   g.setRows(rows) · g.setCols(cols, rows) · g.destroy()
 *   valve65 — every column filters · sorts by itself (▾ on the header · the right-button menu); rows sharing  g  stay together
 *   and show when any of them holds a chosen value; opt.key keeps the filter · sort while the page lives; opt.nofilter = off.
 *   valve63 — cell colours: opt.marks = { get(row, col) → {bg, fg, b} | null, set([{row, col, s}]) } (the page keeps and saves them):
 *   the bar's 채우기 · 글자색 · 굵게 · 지우기 act on the selection, 🖌 서식 복사 takes the active cell's look (what it shows)
 *   and gives it to the next cells chosen (double click = keep painting until Esc).
 *
 * Every cell lives: click selects (green frame), drag / Shift+click selects a range, arrows · Tab · Enter · PgUp/PgDn ·
 * Home/End · Ctrl+Home/End move, Ctrl+A selects all, Ctrl+C copies the range as tab-separated text (paste into Excel),
 * a column letter or a row number selects the whole column or row, the header edge resizes a column, and the name box +
 * formula bar above show the address and the whole value.  Light: only the rows on screen are drawn (fixed row height),
 * one listener per grid, a scroll redraws at most once per frame, a filter replaces the rows without a page redraw. */
(() => {
'use strict';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const letter = j => { let x = j + 1, t = ''; while (x) { x--; t = String.fromCharCode(65 + x % 26) + t; x = Math.floor(x / 26); } return t; };
const GUT = 40;                                                // row-number column

const MEM = new Map();                                       // valve65: each grid's filter · sort, kept while the page lives (opt.key)
const CMP = new Intl.Collator('ko', { numeric: true, sensitivity: 'base' }).compare;
function XGrid(host, opt) {
  // valve54 (user 2026-11-27: '열 고정 기능과 고정된 열을 기준으로 좌우 이동'): the viewer's own freeze, remembered per grid
  const FK = opt.key ? `xgrid.freeze.${opt.key}` : '';
  const saved = (() => { try { const v = FK && localStorage.getItem(FK); return v == null || v === '' ? null : +v; } catch (_) { return null; } })();
  const G = { cols: opt.cols, all: opt.rows || [], rows: opt.rows || [], freeze: Math.min(saved ?? opt.freeze ?? 0, opt.cols.length), rowH: opt.rowH || 21, sel: null, act: null, drag: false, raf: 0, win: [-1, -1] };
  host.classList.add('xgw');
  host.innerHTML = `<div class="xgbar"><input class="xgname" readonly value=""><span class="xgfxi">fx</span><div class="xgfx"></div>
      ${opt.marks ? `<span class="xgfmt"><button class="xgpaint" title="서식 복사 — 고른 셀의 색을 다음에 고르는(끄는) 셀에 · 두 번 누르면 여러 번 (Esc 로 끝)">🖌 서식 복사</button>
        <button class="xgfill" data-pal="bg" title="채우기 색 — 고른 셀들의 배경"><span class="xgsw" data-sw="bg"></span>채우기 ▾</button><button class="xgfg" data-pal="fg" title="글자 색"><span class="xgsw" data-sw="fg"></span>글자색 ▾</button>
        <button class="xgbold" title="굵게 (고른 셀)"><b>B</b></button><button class="xgerase" title="고른 셀의 색 · 굵게 지우기">⌫ 색 지우기</button></span>` : ''}
      <span class="xgcnt"></span><span class="xgnav"><span class="xgfzt">열 고정</span><select class="xgfreeze" title="이 열까지 왼쪽에 고정 — 나머지 열이 그 오른쪽에서 좌우로 움직입니다 (Excel 의 틀 고정)"></select>
        <button class="xgfzb" title="고른 셀의 열까지 고정 (다시 누르면 해제)">❄</button><button class="xgl1" title="왼쪽으로 한 화면 (Alt+PgUp · Shift+휠)">◀</button><select class="xgjump" title="열로 가기"></select><button class="xgr1" title="오른쪽으로 한 화면 (Alt+PgDn · Shift+휠)">▶</button></span></div>
    <div class="xgs" tabindex="0"><table class="xgt"><colgroup></colgroup><thead></thead><tbody></tbody></table></div>`;
  const sc = host.querySelector('.xgs'), tb = host.querySelector('tbody'), th = host.querySelector('thead'), cg = host.querySelector('colgroup');
  const nameBox = host.querySelector('.xgname'), fx = host.querySelector('.xgfx');

  /* valve65 (user 2026-12-05: '각 열별 엑셀 필터 · 마우스 오른쪽 누르면 필터, 오름 내림 차순'): every column filters and sorts here.
     Rows that share  g  (one Tag = 이전 · 최신 · 최종 줄) stay together: a group shows when any of its rows holds a chosen value */
  const V = opt.key ? (MEM.get(opt.key) || MEM.set(opt.key, { f: {}, s: null }).get(opt.key)) : { f: {}, s: null };
  const cj = l => G.cols.findIndex(c => c.label === l);
  function groupsOf(rows) { const gs = []; let last = null;
    rows.forEach(R => { if (R.g != null && last && last.k === R.g) last.rows.push(R); else gs.push(last = { k: R.g ?? null, rows: [R] }); });
    return gs; }
  function gvals(g, j) { const s = new Set(); g.rows.forEach(R => { const v = text((R.cells || [])[j]); if (v !== '') s.add(v); }); if (!s.size) s.add(''); return s; }
  const passG = (g, skip) => Object.entries(V.f).every(([l, vs]) => { if (l === skip) return true; const j = cj(l); if (j < 0) return true; const S = gvals(g, j); return vs.some(v => S.has(v)); });
  function apply() {
    let gs = groupsOf(G.all); const nAll = gs.length;
    Object.keys(V.f).forEach(l => { const j = cj(l); if (j >= 0 && !gs.some(g => { const S = gvals(g, j); return V.f[l].some(v => S.has(v)); })) delete V.f[l]; });   // a filter none of today's rows meets = dropped
    if (Object.keys(V.f).length) gs = gs.filter(g => passG(g));
    if (V.s && cj(V.s.l) >= 0) { const j = cj(V.s.l), d = V.s.d, key = g => [...gvals(g, j)][0];
      gs = gs.map((g, i) => [g, i, key(g)]).sort((a, b) => (a[2] === '') - (b[2] === '') || d * CMP(a[2], b[2]) || a[1] - b[1]).map(x => x[0]); }
    G.rows = gs.flatMap(g => g.rows);
    const nf = Object.keys(V.f).length, cnt = host.querySelector('.xgcnt');
    if (cnt) cnt.innerHTML = nf || V.s ? `<span title="${esc([...Object.keys(V.f).map(l => '필터: ' + l), V.s ? `정렬: ${V.s.l} ${V.s.d > 0 ? '오름차순' : '내림차순'}` : ''].filter(Boolean).join(' · '))}">${nf ? `⧩ ${gs.length} / ${nAll}` : `${V.s.d > 0 ? '▲' : '▼'} 정렬`}</span><button class="xgclr" title="필터 · 정렬 모두 해제">✕ 해제</button>` : '';
  }
  function reapply() { apply(); G.sel = null; G.act = null; sc.scrollTop = 0; head(); size(); draw(true); status(); }
  const setF = (j, set) => { const l = G.cols[j].label; if (set) V.f[l] = [...set]; else delete V.f[l]; reapply(); };
  const setS = (j, d) => { V.s = d ? { l: G.cols[j].label, d } : null; reapply(); };
  const clearAll = () => { Object.keys(V.f).forEach(k => delete V.f[k]); V.s = null; reapply(); };
  const valuesOf = j => { const l = G.cols[j].label, m = new Map();
    groupsOf(G.all).filter(g => passG(g, l)).forEach(g => gvals(g, j).forEach(v => m.set(v, (m.get(v) || 0) + 1)));
    (V.f[l] || []).forEach(v => m.has(v) || m.set(v, 0));
    return [...m].sort((a, b) => CMP(a[0], b[0])); };
  const valAt = (r, j) => { const R = G.rows[r]; if (!R) return ''; let v = text((R.cells || [])[j]);
    if (v === '' && R.g != null) for (let k = r - 1; k <= r + 8 && v === ''; k++) { const X = G.rows[k]; if (X && X.g === R.g) v = text((X.cells || [])[j]); }
    return v; };

  const lefts = () => { const L = [GUT]; for (let j = 0; j < G.cols.length; j++) L.push(L[j] + (G.cols[j].w || 80)); return L; };
  function size() {
    const H = 2 * 22 + G.rows.length * G.rowH + 18;
    sc.style.height = Math.max(120, Math.min(opt.maxH || (innerHeight - sc.getBoundingClientRect().top - 40), H)) + 'px';
  }
  function head() {
    G.L = lefts();
    cg.innerHTML = `<col style="width:${GUT}px">` + G.cols.map(c => `<col style="width:${c.w || 80}px">`).join('');
    sc.querySelector('table').style.width = G.L[G.cols.length] + 'px';
    const fz = j => j < G.freeze ? ` xfz${j === G.freeze - 1 ? ' xfzl' : ''}" style="left:${G.L[j]}px` : '';
    th.innerHTML = `<tr class="xgl"><th class="xgc xgcorner" title="모두 고르기 (Ctrl+A)"></th>${G.cols.map((c, j) => `<th class="xgc${fz(j)}" data-col="${j}">${letter(j)}</th>`).join('')}</tr>
      <tr class="xgh"><th class="xgc xgcorner"></th>${G.cols.map((c, j) => `<th class="xgh1${fz(j)}" data-col="${j}" title="${esc(c.label)}">${esc(c.label)}${V.s && V.s.l === c.label ? `<span class="xgsort">${V.s.d > 0 ? '▲' : '▼'}</span>` : ''}${opt.nofilter ? '' : `<b class="xgf${V.f[c.label] ? ' on' : ''}" data-f="${j}" title="필터 · 정렬 (Excel 처럼 값 고르기) — 마우스 오른쪽 버튼으로도">${V.f[c.label] ? '⧩' : '▾'}</b>`}<i class="xrz" data-rz="${j}"></i></th>`).join('')}</tr>`;
  }
  function inSel(r, j) { const s = G.sel; return s && r >= Math.min(s.r0, s.r1) && r <= Math.max(s.r0, s.r1) && j >= Math.min(s.c0, s.c1) && j <= Math.max(s.c0, s.c1); }
  function draw(force) {
    const vh = sc.clientHeight, top = sc.scrollTop, H = G.rowH, n = G.rows.length, m = G.cols.length;
    const va = Math.floor(top / H), vb = Math.min(n, Math.ceil((top + vh) / H));
    // columns on screen (the frozen ones always): side scrolling is virtual too
    const x0 = sc.scrollLeft + (G.L[G.freeze] - GUT), x1 = sc.scrollLeft + sc.clientWidth;
    let ca = G.freeze; while (ca < m && G.L[ca + 1] - GUT <= x0) ca++;
    let cb = ca; while (cb < m && G.L[cb] - GUT < x1) cb++;
    // a buffer around the view: scrolling inside it draws nothing — a redraw only when the view nears its edge
    const W = G.win;
    if (!force && W[0] >= 0 && (va - W[0] >= 4 || W[0] === 0) && (W[1] - vb >= 4 || W[1] === n)
        && (ca - W[2] >= 1 || W[2] === G.freeze) && (W[3] - cb >= 1 || W[3] === m)) return;
    const a = Math.max(0, va - 14), b = Math.min(n, vb + 14), c0 = Math.max(G.freeze, ca - 6), c1 = Math.min(m, cb + 6);
    G.win = [a, b, c0, c1];
    const s = G.sel, rs = s ? Math.min(s.r0, s.r1) : -1, re = s ? Math.max(s.r0, s.r1) : -1, cs = s ? Math.min(s.c0, s.c1) : -1, ce = s ? Math.max(s.c0, s.c1) : -1;
    const ac = G.act, idx = [];
    for (let j = 0; j < G.freeze; j++) idx.push(j);
    for (let j = c0; j < c1; j++) idx.push(j);
    const pre = c0 > G.freeze ? `<td class="xgh0" colspan="${c0 - G.freeze}"></td>` : '', post = c1 < m ? `<td class="xgh0" colspan="${m - c1}"></td>` : '';
    const fzs = G.cols.map((_, j) => j < G.freeze ? ` xfz${j === G.freeze - 1 ? ' xfzl' : ''}" style="left:${G.L[j]}px` : '');
    const out = [];
    if (a) out.push(`<tr class="xgsp" style="height:${a * H}px"><td colspan="${m + 1}"></td></tr>`);
    for (let r = a; r < b; r++) {
      const R = G.rows[r], cells = R.cells, on = r >= rs && r <= re;
      let h = `<tr class="${R.cls || ''}" data-r="${r}"><th class="xgn${on ? ' xghl' : ''}">${r + 1}</th>`;
      for (let x = 0; x < idx.length; x++) {
        const j = idx[x];
        if (x === G.freeze) h += pre;
        const C = cells[j] || {};
        const mk = opt.marks && opt.marks.get(R, G.cols[j]);
        const ms = mk ? `${mk.bg ? `background:#${mk.bg};` : ''}${mk.fg ? `color:#${mk.fg};` : ''}${mk.b ? 'font-weight:700;' : ''}` : '';
        h += `<td data-c="${j}" class="${C.c || ''}${mk ? ' xmk' : ''}${on && j >= cs && j <= ce ? ' xsel' : ''}${ac && ac.r === r && ac.c === j ? ' xact' : ''}${fzs[j]}${ms ? (fzs[j] ? ';' : '" style="') + ms : ''}">${C.h ?? esc(C.v)}</td>`;
      }
      if (idx.length === G.freeze) h += pre;
      out.push(h + post + '</tr>');
    }
    if (b < n) out.push(`<tr class="xgsp" style="height:${(n - b) * H}px"><td colspan="${m + 1}"></td></tr>`);
    tb.innerHTML = out.join('');
    if (G.hl !== `${cs},${ce}`) { G.hl = `${cs},${ce}`; th.querySelectorAll('[data-col]').forEach(e => e.classList.toggle('xghl', s ? +e.dataset.col >= cs && +e.dataset.col <= ce : false)); }
  }
  const paint = () => { if (!G.raf) G.raf = requestAnimationFrame(() => { G.raf = 0; draw(); }); };
  function status() {
    if (!G.act) { nameBox.value = ''; fx.textContent = ''; return; }
    const { r, c } = G.act, C = (G.rows[r]?.cells || [])[c] || {}, s = G.sel;
    const w = s ? Math.abs(s.c1 - s.c0) + 1 : 1, hh = s ? Math.abs(s.r1 - s.r0) + 1 : 1;
    nameBox.value = w * hh > 1 ? `${hh}R × ${w}C` : `${letter(c)}${r + 1}`;
    fx.textContent = C.t ?? C.v ?? '';
  }
  function select(r, c, extend) {
    const n = G.rows.length, m = G.cols.length;
    if (!n || !m) return;
    r = Math.max(0, Math.min(n - 1, r)); c = Math.max(0, Math.min(m - 1, c));
    if (extend && G.sel) G.sel = { ...G.sel, r1: r, c1: c }; else { G.sel = { r0: r, c0: c, r1: r, c1: c }; G.act = { r, c }; }
    if (!extend) G.act = { r, c };
    show(extend ? { r, c } : G.act); draw(true); status();
  }
  function show({ r, c }) {                                 // keep the moved-to cell on screen
    const H = G.rowH, top = r * H, hd = 44;
    if (top < sc.scrollTop) sc.scrollTop = top;
    else if (top + H > sc.scrollTop + sc.clientHeight - hd) sc.scrollTop = top + H - sc.clientHeight + hd;
    const fzW = G.L[G.freeze] - GUT, x0 = G.L[c] - GUT, x1 = G.L[c + 1] - GUT;
    if (c >= G.freeze) {
      if (x0 - fzW < sc.scrollLeft) sc.scrollLeft = x0 - fzW;
      else if (x1 + GUT > sc.scrollLeft + sc.clientWidth) sc.scrollLeft = x1 + GUT - sc.clientWidth;
    }
  }
  function text(C) { return String(C?.v ?? '').replace(/\s+/g, ' ').trim(); }
  function copy() {
    const s = G.sel; if (!s) return;
    const out = [];
    for (let r = Math.min(s.r0, s.r1); r <= Math.max(s.r0, s.r1); r++) {
      const row = [];
      for (let j = Math.min(s.c0, s.c1); j <= Math.max(s.c0, s.c1); j++) row.push(text(G.rows[r].cells[j]));
      out.push(row.join('\t'));
    }
    const t = out.join('\n');
    const done = () => { host.classList.add('xgcopied'); setTimeout(() => host.classList.remove('xgcopied'), 500); };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(t).then(done, () => fallback(t, done)); else fallback(t, done);
  }
  function fallback(t, done) { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); try { document.execCommand('copy'); done(); } catch (_) {} a.remove(); sc.focus(); }
  const cellOf = e => { const td = e.target.closest('td[data-c]'), tr = td?.parentElement; return td && tr?.dataset.r != null ? { r: +tr.dataset.r, c: +td.dataset.c } : null; };
  const live = e => e.target.closest('a, button, select, input, .xglive');

  sc.addEventListener('scroll', paint, { passive: true });
  // valve53 (user 2026-11-27: '좌우로 이동도 가능하게 · 가볍게'): Shift+wheel or a wheel over the header rows moves sideways
  sc.addEventListener('wheel', e => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;            // zoom · a trackpad's own side swipe
    if (e.shiftKey || e.target.closest('thead')) { e.preventDefault(); sc.scrollLeft += e.deltaY || e.deltaX; }
  }, { passive: false });
  const pageW = () => Math.max(80, sc.clientWidth - (G.L[G.freeze] || GUT) - 40);
  host.querySelector('.xgl1').onclick = () => { sc.scrollLeft -= pageW(); };
  host.querySelector('.xgr1').onclick = () => { sc.scrollLeft += pageW(); };
  const jump = host.querySelector('.xgjump');
  const fillJump = () => { jump.innerHTML = '<option value="">열로 가기…</option>' + G.cols.map((c, j) => j < G.freeze ? '' : `<option value="${j}">${letter(j)} · ${esc(c.label)}</option>`).join('');
    fz.innerHTML = `<option value="0" ${G.freeze ? '' : 'selected'}>없음</option>` + G.cols.map((c, j) => `<option value="${j + 1}" ${G.freeze === j + 1 ? 'selected' : ''}>${letter(j)}까지 · ${esc(c.label)}</option>`).join('');
    fzb.classList.toggle('on', G.freeze > 0); };
  const fz = host.querySelector('.xgfreeze'), fzb = host.querySelector('.xgfzb');
  function setFreeze(n) {
    n = Math.max(0, Math.min(G.cols.length, n | 0));
    const keepCol = Math.max(0, Math.floor(sc.scrollLeft) ? (() => { let j = G.freeze; const x = sc.scrollLeft + G.L[G.freeze]; while (j < G.cols.length && G.L[j + 1] <= x) j++; return j; })() : n);
    if (n && G.L && G.L[n] > sc.clientWidth - 120) {                  // frozen columns wider than the screen leave nothing to move
      fx.textContent = `${letter(n - 1)}까지 고정하면 고정 열이 화면보다 넓어 움직일 칸이 없습니다 — 더 왼쪽 열까지 고정하거나 열 너비를 줄여 주세요`;
      n = G.freeze; fz.value = String(n); host.classList.add('xgwarn'); setTimeout(() => host.classList.remove('xgwarn'), 1500); return; }
    G.freeze = n;
    try { if (FK) localStorage.setItem(FK, String(n)); } catch (_) {}
    head(); fillJump(); draw(true); status();
    sc.scrollLeft = Math.max(0, G.L[Math.max(keepCol, n)] - G.L[n]);   // the first moving column stays where it was
  }
  fz.onchange = () => setFreeze(+fz.value);
  fzb.onclick = () => setFreeze(G.act && G.act.c + 1 !== G.freeze ? G.act.c + 1 : G.freeze ? 0 : 1);   // the chosen cell's column · again = off
  jump.onchange = () => { const j = +jump.value; if (jump.value !== '') { sc.scrollLeft = Math.max(0, G.L[j] - G.L[G.freeze]);
    if (G.rows.length) { const r = G.act ? G.act.r : Math.floor(sc.scrollTop / G.rowH); G.sel = { r0: r, c0: j, r1: r, c1: j }; G.act = { r, c: j }; draw(true); status(); } }
    jump.value = ''; sc.focus({ preventScroll: true }); };
  // valve63: colours — the selection's cells, the palette, the format painter
  const PAL = { bg: ['FFFF00', 'FFF2CC', 'FCE4D6', 'F8CBAD', 'FFC7CE', 'E2EFDA', 'C6EFCE', 'DDEBF7', 'BDD7EE', 'E4DFEC', 'D9D9D9', 'FFFFFF'],
    fg: ['C00000', 'FF0000', 'ED7D31', '00B050', '375623', '0070C0', '2F5597', '7030A0', '7F7F7F', '000000'] };
  const last = { bg: 'FFFF00', fg: 'C00000' };
  const cellsSel = () => { const s = G.sel || (G.act && { r0: G.act.r, r1: G.act.r, c0: G.act.c, c1: G.act.c }); if (!s) return [];
    const out = []; for (let r = Math.min(s.r0, s.r1); r <= Math.max(s.r0, s.r1); r++) for (let c = Math.min(s.c0, s.c1); c <= Math.max(s.c0, s.c1); c++) out.push({ r, c });
    return out; };
  function mark(fn) {
    const xs = cellsSel();
    if (!xs.length) { fx.textContent = '먼저 셀을 고르세요 (누르기 · 끌기 · Shift)'; return; }
    if (xs.length > 20000) { fx.textContent = `한 번에 ${xs.length}칸은 너무 많습니다 — 2만 칸 이하로 골라 주세요`; return; }
    opt.marks.set(xs.map(x => { const s = fn({ ...(opt.marks.get(G.rows[x.r], G.cols[x.c]) || {}) }); return { row: G.rows[x.r], col: G.cols[x.c], s: s && (s.bg || s.fg || s.b) ? s : null }; }));
    draw(true);
  }
  const hex = c => { const m = String(c).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/); if (!m || m[4] === '0') return '';
    return [m[1], m[2], m[3]].map(v => (+v).toString(16).padStart(2, '0')).join('').toUpperCase(); };
  function lookOf(r, c) {                                      // what the cell shows: the user's colour, else the sheet's own
    const own = opt.marks.get(G.rows[r], G.cols[c]); if (own) return { ...own };
    const td = tb.querySelector(`tr[data-r="${r}"] td[data-c="${c}"]`); if (!td) return {};
    const had = ['xsel', 'xact'].filter(k => td.classList.contains(k)); td.classList.remove(...had);   // not the selection's own tint
    const cs = getComputedStyle(td), base = getComputedStyle(tb), bg = hex(cs.backgroundColor) || hex(getComputedStyle(td.parentElement).backgroundColor), fg = hex(cs.color);
    td.classList.add(...had);
    const o = {}; if (bg && bg !== 'FFFFFF') o.bg = bg; if (fg && fg !== hex(base.color)) o.fg = fg; if (+cs.fontWeight >= 600 && +base.fontWeight < 600) o.b = 1;
    return o;
  }
  const pb = host.querySelector('.xgpaint');
  function setPaint(p) { G.pnt = p; pb?.classList.toggle('on', !!p); host.classList.toggle('xgpainting', !!p);
    if (p) fx.textContent = `서식 복사: ${p.s.bg ? '배경 #' + p.s.bg + ' ' : ''}${p.s.fg ? '글자 #' + p.s.fg + ' ' : ''}${p.s.b ? '굵게 ' : ''}${!p.s.bg && !p.s.fg && !p.s.b ? '(색 없음) ' : ''}— 칠할 셀을 누르거나 끄세요${p.keep ? ' · Esc 로 끝' : ''}`; }
  function paintSel() { const st = G.pnt.s; mark(() => ({ ...st })); if (!G.pnt.keep) setPaint(null); }
  function palette(kind, at) {
    closeF();
    fbox = document.createElement('div'); fbox.className = 'xgfbox xgpal'; fbox.dataset.j = 'pal-' + kind;
    const r = at.getBoundingClientRect(); fbox.style.left = Math.min(innerWidth - 240, r.left) + 'px'; fbox.style.top = (r.bottom + 2) + 'px';
    fbox.innerHTML = `<div class="xgfh">${kind === 'bg' ? '채우기 색' : '글자 색'}</div><div class="xgsws">${PAL[kind].map(c => `<button data-c="${c}" title="#${c}" style="background:#${c}${kind === 'fg' ? ';color:#fff' : ''}">${kind === 'fg' ? 'A' : ''}</button>`).join('')}</div>
      <div class="xgfb"><input type="color" value="#${last[kind]}" title="다른 색"><button data-none>${kind === 'bg' ? '채우기 없음' : '기본 글자색'}</button></div>`;
    const use = c => { last[kind] = c; host.querySelector(`[data-sw="${kind}"]`).style.background = '#' + c; mark(s => { if (c) s[kind] = c; else delete s[kind]; return s; }); closeF(); };
    fbox.querySelectorAll('[data-c]').forEach(b => b.onclick = () => use(b.dataset.c));
    fbox.querySelector('[data-none]').onclick = () => use('');
    fbox.querySelector('input[type=color]').onchange = e => use(e.target.value.slice(1).toUpperCase());
    document.body.append(fbox); addEventListener('mousedown', outF, true);
  }
  if (opt.marks) {
    host.querySelectorAll('[data-pal]').forEach(b => b.onclick = () => palette(b.dataset.pal, b));
    host.querySelectorAll('[data-sw]').forEach(sw => { sw.style.background = '#' + last[sw.dataset.sw]; });
    host.querySelector('.xgbold').onclick = () => { const xs = cellsSel(); const on = xs.length && xs.every(x => (opt.marks.get(G.rows[x.r], G.cols[x.c]) || {}).b); mark(s => { if (on) delete s.b; else s.b = 1; return s; }); };
    host.querySelector('.xgerase').onclick = () => mark(() => null);
    let clk = 0;
    pb.onclick = () => {                                        // one click: once · a second click within 0.4 s: keep painting
      const now = Date.now();
      if (G.pnt && now - clk < 400) { setPaint({ ...G.pnt, keep: true }); clk = 0; return; }
      clk = now;
      if (G.pnt) { setPaint(null); return; }
      if (!G.act) { fx.textContent = '서식을 가져올 셀을 먼저 누르세요'; return; }
      setPaint({ s: lookOf(G.act.r, G.act.c), keep: false }); sc.focus({ preventScroll: true });
    };
  }
  // valve62: the filter box under a header — search · (모두) · one box per value · 확인 / 지우기
  let fbox = null;
  const closeF = () => { if (fbox) { fbox.remove(); fbox = null; removeEventListener('mousedown', outF, true); } };
  const outF = e => { if (fbox && !fbox.contains(e.target) && !e.target.closest('[data-f]')) closeF(); };
  function openFilter(j, at) {
    if (fbox && fbox.dataset.j === String(j)) { closeF(); return; }
    closeF();
    const vals = valuesOf(j), cur = V.f[G.cols[j].label], on = new Set(cur || vals.map(v => v[0]));
    fbox = document.createElement('div'); fbox.className = 'xgfbox'; fbox.dataset.j = j;
    const r = at.getBoundingClientRect();
    fbox.style.left = Math.max(4, Math.min(innerWidth - 270, r.left - 200)) + 'px'; fbox.style.top = (r.bottom + 2) + 'px';
    fbox.innerHTML = `<div class="xgfh">${esc(G.cols[j].label)} — 필터 · 정렬</div>
      <div class="xgfs"><button data-sa>▲ 오름차순</button><button data-sd>▼ 내림차순</button>${V.s && V.s.l === G.cols[j].label ? '<button data-s0>정렬 해제</button>' : ''}</div><input class="xgfq" placeholder="값 찾기">
      <label class="xgfall"><input type="checkbox" data-all> (모두 선택)</label><div class="xgfl"></div>
      <div class="xgfb"><button data-ok class="pri">확인</button><button data-clr>필터 지우기</button><button data-x>취소</button></div>`;
    const list = fbox.querySelector('.xgfl'), q = fbox.querySelector('.xgfq'), all = fbox.querySelector('[data-all]');
    const shown = () => { const t = q.value.trim().toUpperCase(); return vals.filter(v => !t || String(v[0]).toUpperCase().includes(t)); };
    const paintL = () => { const xs = shown();
      list.innerHTML = xs.map(([v, n]) => `<label><input type="checkbox" data-v="${esc(v)}" ${on.has(v) ? 'checked' : ''}> ${v === '' ? '<i>(빈 칸)</i>' : esc(v)} <small>${n}</small></label>`).join('') || '<div class="xgfe">없음</div>';
      all.checked = xs.every(v => on.has(v[0])); };
    paintL();
    q.oninput = paintL;
    all.onchange = () => { shown().forEach(([v]) => all.checked ? on.add(v) : on.delete(v)); paintL(); };
    list.onchange = e => { const v = e.target.dataset.v; if (v == null) return; e.target.checked ? on.add(v) : on.delete(v); all.checked = shown().every(x => on.has(x[0])); };
    fbox.querySelector('[data-ok]').onclick = () => { const t = q.value.trim();
      const pick = t ? new Set(shown().map(v => v[0]).filter(v => on.has(v))) : on;      // Excel: a search keeps only what it shows
      closeF(); setF(j, pick.size === vals.length ? null : pick); };
    fbox.querySelector('[data-clr]').onclick = () => { closeF(); setF(j, null); };
    fbox.querySelector('[data-sa]').onclick = () => { closeF(); setS(j, 1); };
    fbox.querySelector('[data-sd]').onclick = () => { closeF(); setS(j, -1); };
    if (fbox.querySelector('[data-s0]')) fbox.querySelector('[data-s0]').onclick = () => { closeF(); setS(j, 0); };
    fbox.querySelector('[data-x]').onclick = closeF;
    q.onkeydown = e => { if (e.key === 'Enter') fbox.querySelector('[data-ok]').click(); if (e.key === 'Escape') closeF(); };
    document.body.append(fbox); q.focus();
    addEventListener('mousedown', outF, true);
  }
  // valve65: the right-button menu on a header, a cell or a row number — 정렬 · 필터 · 이 값만 보기 · 복사
  let menu = null;
  const closeM = () => { if (menu) { menu.remove(); menu = null; removeEventListener('mousedown', outM, true); } };
  const outM = e => { if (menu && !menu.contains(e.target)) closeM(); };
  sc.addEventListener('contextmenu', e => {
    if (live(e) || opt.nofilter) return;
    const hc = e.target.closest('th[data-col]'), rn = e.target.closest('th.xgn'), p = hc || rn ? null : cellOf(e);
    const j = hc ? +hc.dataset.col : p ? p.c : rn ? (G.act ? G.act.c : 0) : -1;
    if (j < 0) return;
    e.preventDefault(); closeM(); closeF();
    if (p && !inSel(p.r, p.c)) select(p.r, p.c);
    const r = p ? p.r : rn ? +rn.parentElement.dataset.r : -1, val = r >= 0 ? valAt(r, j) : null, l = G.cols[j].label;
    const sh = v => v === '' ? '(빈 칸)' : v.length > 18 ? v.slice(0, 18) + '…' : v;
    const items = [['sa', '▲ 오름차순 정렬'], ['sd', '▼ 내림차순 정렬'], ...(V.s ? [['s0', '정렬 해제']] : []), ['-'], ['f', '⧩ 필터 · 검색…'],
      ...(val != null ? [['only', `「${sh(val)}」 만 보기`], ['not', `「${sh(val)}」 빼고 보기`]] : []),
      ...(V.f[l] ? [['fc', '이 열 필터 지우기']] : []), ...(Object.keys(V.f).length || V.s ? [['all', '필터 · 정렬 모두 해제']] : []), ['-'], ['copy', '복사 (Ctrl+C)']];
    menu = document.createElement('div'); menu.className = 'xgmenu';
    menu.innerHTML = `<div class="xgmh">${esc(l)}</div>` + items.map(([k, t]) => k === '-' ? '<hr>' : `<button data-m="${k}">${esc(t)}</button>`).join('');
    document.body.append(menu);
    const x = Math.min(e.clientX, innerWidth - menu.offsetWidth - 6), y = Math.min(e.clientY, innerHeight - menu.offsetHeight - 6);
    menu.style.left = x + 'px'; menu.style.top = Math.max(4, y) + 'px';
    menu.onclick = ev => { const k = ev.target.closest('[data-m]')?.dataset.m; if (!k) return; closeM();
      if (k === 'sa') setS(j, 1); else if (k === 'sd') setS(j, -1); else if (k === 's0') setS(j, 0);
      else if (k === 'f') openFilter(j, { getBoundingClientRect: () => ({ left: x + 200, bottom: Math.min(y, innerHeight - 380) }) });
      else if (k === 'only') setF(j, new Set([val]));
      else if (k === 'not') { const vs = valuesOf(j).map(v => v[0]), cur = new Set(V.f[l] || vs); cur.delete(val); setF(j, cur); }
      else if (k === 'fc') setF(j, null); else if (k === 'all') clearAll(); else if (k === 'copy') copy(); };
    addEventListener('mousedown', outM, true);
  });
  host.querySelector('.xgbar').addEventListener('click', e => { if (e.target.closest('.xgclr')) clearAll(); });
  sc.addEventListener('mousedown', e => {
    if (e.button !== 0 || live(e)) return;
    const fb = e.target.closest('[data-f]');
    if (fb) { e.preventDefault(); e.stopPropagation(); openFilter(+fb.dataset.f, fb); return; }
    const rz = e.target.closest('[data-rz]');
    if (rz) { e.preventDefault(); const j = +rz.dataset.rz, x0 = e.clientX, w0 = G.cols[j].w || 80;
      const mv = ev => { G.cols[j].w = Math.max(36, w0 + ev.clientX - x0); head(); draw(true); };
      const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); };
      addEventListener('mousemove', mv); addEventListener('mouseup', up); return; }
    const hc = e.target.closest('th[data-col]');
    if (hc) { e.preventDefault(); const j = +hc.dataset.col; G.sel = { r0: 0, c0: j, r1: G.rows.length - 1, c1: j }; G.act = { r: 0, c: j }; draw(true); status(); sc.focus(); return; }
    if (e.target.closest('.xgcorner')) { e.preventDefault(); selectAll(); return; }
    const rn = e.target.closest('th.xgn');
    if (rn) { e.preventDefault(); const r = +rn.parentElement.dataset.r; G.sel = { r0: r, c0: 0, r1: r, c1: G.cols.length - 1 }; G.act = { r, c: 0 }; draw(true); status(); sc.focus(); return; }
    const p = cellOf(e); if (!p) return;
    e.preventDefault(); sc.focus({ preventScroll: true });
    select(p.r, p.c, e.shiftKey); G.drag = true;
  });
  sc.addEventListener('mousemove', e => { if (!G.drag) return; const p = cellOf(e); if (p && G.sel && (p.r !== G.sel.r1 || p.c !== G.sel.c1)) { G.sel = { ...G.sel, r1: p.r, c1: p.c }; draw(true); status(); } });
  const up = () => { const was = G.drag; G.drag = false; if (was && G.pnt) paintSel(); };
  addEventListener('mouseup', up);
  function selectAll() { if (!G.rows.length) return; G.sel = { r0: 0, c0: 0, r1: G.rows.length - 1, c1: G.cols.length - 1 }; G.act = G.act || { r: 0, c: 0 }; draw(true); status(); sc.focus(); }
  sc.addEventListener('keydown', e => {
    if (live(e)) return;
    const a = G.act || { r: 0, c: 0 }, end = G.sel && e.shiftKey ? { r: G.sel.r1, c: G.sel.c1 } : a, page = Math.max(1, Math.floor(sc.clientHeight / G.rowH) - 3);
    const k = e.key, ctrl = e.ctrlKey || e.metaKey;
    const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], PageUp: [-page, 0], PageDown: [page, 0] }[k];
    if (ctrl && (k === 'c' || k === 'C')) { e.preventDefault(); copy(); return; }
    if (ctrl && (k === 'a' || k === 'A')) { e.preventDefault(); selectAll(); return; }
    if (e.altKey && (k === 'PageDown' || k === 'PageUp')) { e.preventDefault(); sc.scrollLeft += (k === 'PageDown' ? 1 : -1) * pageW(); return; }
    if (mv) { e.preventDefault(); const big = ctrl && (k.startsWith('Arrow'));
      const r = big ? (mv[0] < 0 ? 0 : mv[0] > 0 ? G.rows.length - 1 : end.r) : end.r + mv[0], c = big ? (mv[1] < 0 ? 0 : mv[1] > 0 ? G.cols.length - 1 : end.c) : end.c + mv[1];
      select(r, c, e.shiftKey); return; }
    if (k === 'Tab') { e.preventDefault(); select(a.r, a.c + (e.shiftKey ? -1 : 1)); return; }
    if (k === 'Enter') { e.preventDefault(); const C = (G.rows[a.r]?.cells || [])[a.c];
      if (C?.h && opt.onAction) { const el = tb.querySelector(`tr[data-r="${a.r}"] td[data-c="${a.c}"]`)?.querySelector('a, button, select'); if (el) { el.focus(); if (el.tagName !== 'SELECT') el.click(); return; } }
      select(a.r + (e.shiftKey ? -1 : 1), a.c); return; }
    if (k === 'Home') { e.preventDefault(); select(ctrl ? 0 : a.r, 0, e.shiftKey); return; }
    if (k === 'End') { e.preventDefault(); select(ctrl ? G.rows.length - 1 : a.r, G.cols.length - 1, e.shiftKey); return; }
    if (k === 'Escape' && G.pnt) { setPaint(null); fx.textContent = ''; return; }
    if (k === 'Escape') { G.sel = null; G.act = null; draw(true); status(); }
  });
  if (opt.onAction) { host.addEventListener('click', e => { const t = live(e); if (t && host.contains(t)) opt.onAction(t, e); });
    host.addEventListener('change', e => { const t = e.target.closest('select, input'); if (t) opt.onAction(t, e); }); }
  const ro = new ResizeObserver(() => paint());
  ro.observe(sc);

  apply(); head(); fillJump(); size(); draw(true);
  return {
    setRows(rows) { G.all = rows; apply(); G.sel = null; G.act = null; sc.scrollTop = 0; size(); draw(true); status(); },
    setCols(cols, rows, freeze) { G.cols = cols; if (freeze != null) G.freeze = freeze; G.freeze = Math.min(G.freeze, cols.length); if (rows) G.all = rows; apply(); G.sel = null; G.act = null; head(); fillJump(); size(); draw(true); status(); },
    get rows() { return G.rows; }, focus() { sc.focus(); },
    getScroll() { return [sc.scrollTop, sc.scrollLeft]; }, setScroll(t, l) { sc.scrollTop = t; sc.scrollLeft = l; draw(true); },
    refreshHead() { head(); draw(true); }, redraw() { draw(true); },
    destroy() { closeF(); closeM(); ro.disconnect(); removeEventListener('mouseup', up); if (G.raf) cancelAnimationFrame(G.raf); host.innerHTML = ''; },
  };
}
window.XGrid = XGrid;
})();

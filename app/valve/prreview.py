"""valve59 — PDS 최종 검토 (PR Review): one PDS document number read in THREE Revs. — 이전 (the basis, e.g. Rev.B) ·
최신 (e.g. Rev.0) · 최종 (e.g. the Advance Copy) — and written out in the two layouts the engineers used by hand
(user 2026-12-03: 'PDS, Process Data 비교 검토하고 excel Q'ty, PDS Compare v9 와 같은 양식으로 출력하는 메뉴'):

* the Compare workbook (v9 layout): per item No. · 최종 Status merged over its 이전 / 최신 / 최종 (/ 사유) rows, every value
  that differs from the 이전 Rev. in red bold, a medium rule above and below each item, a Summary sheet (Ball / Butterfly);
* the Q'ty workbook: the 이전 list on the left, the 최종 list (Keep / New / Delete) on the right, COUNTIFS tables
  (Size × Rating · Function · Area · Function × Body Type) for each, with the change against the 이전 Rev.

Rules (pdsrev.compare is reused, nothing guessed):
* the status is 이전 vs 최종 by tag number; a New tag the engineer tied to a Delete tag (pdsrev links) is 'Changed (Tag 변경)';
* a tag the 최종 Rev. marks '<tag> is missing' (process.read_process_data → parsed['missing']) and does not list is
  'New (HOLD)' — its values are left 'HOLD', never borrowed; a SIMILAR tag of the 최종 Rev. is only named for reference;
* the Rating is read from the Pipe Class's first character ('1' 150# · '3' 300# · '6' 600# · '9' 900# · 'X' 1500#);
  any other class leaves the Rating blank (shown as 미분류) — not invented."""
from __future__ import annotations

import io
import re

from app.valve import pdsrev
from app.valve.pdsrev import FIELDS, RENAMED, judge

HOLD = "HOLD"
F_NEW, F_DEL, F_CHG, F_REN, F_SAME, F_HOLD = "New", "Delete", "Changed", "Changed (Tag 변경)", "No Change", "New (HOLD)"
FINALS = (F_NEW, F_DEL, F_CHG, F_REN, F_SAME, F_HOLD)
RATING = {"1": "150#", "3": "300#", "6": "600#", "9": "900#", "X": "1500#"}
RATINGS = ("150#", "300#", "600#", "900#", "1500#")
_MISSING = re.compile(r"\b(\d{2,3}\s?[A-Z]{1,5}\s?-?\s?\d{2,6}\s?[A-Z]?)\s+(?:is|are)\s+missing\b", re.I)


def missing_of(text: str) -> list[str]:
    """'98MOV303 is missing' (a reviewer's note in the PDS text or its comment boxes) → ['98MOV303']."""
    out = []
    for m in _MISSING.finditer(text or ""):
        t = re.sub(r"[\s-]", "", m.group(1)).upper()
        if t not in out:
            out.append(t)
    return out


def body_of(valve_type) -> str:
    return pdsrev.body(valve_type) or "미분류"


def function_of(tag: str) -> str:
    m = re.match(r"\d*([A-Z]+)", str(tag or "").upper())
    return m.group(1) if m else ""


def prefix_of(tag: str) -> str:
    m = re.match(r"(\d+)", str(tag or ""))
    return m.group(1) if m else ""


def rating_of(pclass) -> str:
    return RATING.get(str(pclass or "").strip().upper()[:1], "")


def size_of(v) -> str:
    s = pdsrev._size(v)
    return f'{s}"' if s and s.upper() != HOLD and re.fullmatch(r"[\d./ -]+", s) else s


def _num(v):
    m = re.search(r"\d+(?:\.\d+)?", str(v or ""))
    return float(m.group(0)) if m else None


def similar(target: dict, pool: dict, prev_keys: set, exclude: set) -> str:
    """The best of similar_list (one tag, or '')."""
    xs = similar_list(target, pool, prev_keys, exclude, 1)
    return xs[0] if xs else ""


def similar_list(target: dict, pool: dict, prev_keys: set, exclude: set, n: int = 5) -> list[str]:
    """The most similar tag of the 최종 Rev. (reference only): same body type, then the same Valve Size (else the nearest),
    Pipe Class, MOV/On-Off, a tag the 이전 Rev. already had, Service Fluid, function, Design Pressure."""
    fn, body, sec = function_of(target.get("tag")), body_of(target.get("valve_type")), target.get("section")
    size, ranked = _num(target.get("valve_size")), []
    for k, r in pool.items():
        if k in exclude:
            continue
        s = _num(r.get("valve_size"))
        score = (
            -(body_of(r.get("valve_type")) == body) if target.get("valve_type") else 0,
            abs((s or 0) - size) if size is not None and s is not None else 999,
            -(pdsrev._txt(r.get("piping_class")) == pdsrev._txt(target.get("piping_class"))) if target.get("piping_class") else 0,
            -(r.get("section") == sec),
            -(k in prev_keys),
            -(pdsrev._txt(r.get("fluid")) == pdsrev._txt(target.get("fluid"))) if target.get("fluid") else 0,
            -(function_of(r.get("tag")) == fn),
            abs((_num(r.get("design_pressure")) or 0) - (_num(target.get("design_pressure")) or 0)),
            k)
        ranked.append((score, r["tag"]))
    return [t for _, t in sorted(ranked)[:n]]


def _sims(target: dict, pool: dict, prev_keys: set, exclude: set, conf: dict | None, ref: dict | None = None) -> tuple[str, dict | None, list[str], str]:
    """valve69: (similar tag, confirmation, candidates).  The automatic pick is only a reasonable one (pdsrev.reasonable_like —
    same body type · size · Pipe Class · duty) — none such → '' (nothing made up).  The candidates list keeps the reasonable
    ones first, then the nearest others, for the engineer to choose from on the screen."""
    allc = similar_list(target, pool, prev_keys, exclude, 12)
    ok = [t for t in allc if pdsrev.reasonable_like(target, pool.get(pdsrev.tagkey(t)))]
    note = ""
    if conf and conf.get("sim"):                     # valve70: the engineer's tag — this PDS or any PDS of the project — if it fits
        k = pdsrev.tagkey(conf["sim"])
        cand = pool.get(k) or (ref or {}).get(k)
        why = pdsrev.sim_mismatch(target, cand)
        if not why:
            sim = cand.get("tag") or conf["sim"]
            return sim, {"by": conf.get("by", ""), "at": conf.get("at", "")}, list(dict.fromkeys([sim] + ok + allc))[:8], ""
        note = f"사용자 유사 Tag {conf['sim']} 는 {why}"
    sim = ok[0] if ok else ""
    if not sim and ref:                              # valve70: none in this PDS → the same size · material in another PDS
        sim = pdsrev.similar_tag(target, {k: r for k, r in ref.items() if k not in exclude and k not in pool})
    if note:
        note += " → 자동 " + (sim if sim else "(같은 Size·재질 Tag 없음)")
    cands = list(dict.fromkeys(([sim] if sim else []) + ok + allc))
    return sim, None, cands[:8], note


def _pick_sim(cands: list[str], conf: dict | None, pool: dict) -> tuple[str, dict | None]:
    """The engineer's confirmed similar tag when it is still a tag of the 최종 Rev. (else the automatic first candidate)."""
    if conf and conf.get("sim") and pdsrev.tagkey(conf["sim"]) in pool:
        t = pool[pdsrev.tagkey(conf["sim"])]["tag"]
        if t not in cands:
            cands.insert(0, t)
        return t, {"by": conf.get("by", ""), "at": conf.get("at", "")}
    return (cands[0] if cands else ""), None


def sim_text(x: dict) -> str:
    """'유사 Tag: X (참고)' · '유사 Tag: X (사용자 확정 · by date)' — the Excel 검토 의견 of a New / HOLD tag."""
    if not x.get("sim"):
        return x.get("sim_note") or ""
    c = x.get("sim_conf")
    who = " ".join(v for v in ((c or {}).get("by") or "", ((c or {}).get("at") or "")[:10]) if v)
    return (f"유사 Tag: {x['sim']} " + (f"(사용자 확정{' · ' + who if who else ''})" if c else "(참고)")
            + (f" — {x['sim_note']}" if x.get("sim_note") else ""))


def review(prev: dict, latest: dict | None, final: dict, links: dict | None = None, sims: dict | None = None, ref: dict | None = None) -> dict:
    """prev · latest · final = parsed PDS of one document number (latest may be None: two Revs. only).
    → {"items": [...], "counts": {...}} — one item per tag, the rows 이전 · 최신 · 최종 with the columns that differ from 이전.
    sims = the engineer's confirmed similar tag of a New / HOLD tag ({tag_key: {sim, by, at}} — valve61) — it replaces the automatic pick."""
    R = pdsrev.compare(prev, final, links)
    sims = sims or {}                                            # valve70: ref = {tag_key: row} of every PDS of the project
    O, fo = pdsrev._rows(prev)
    L, fl = pdsrev._rows(latest) if latest else ({}, {"columns": set()})
    F, ff = pdsrev._rows(final)
    cols = fo["columns"] & ff["columns"]
    items = []
    for it in R["items"]:
        st = it["status"]
        fin = {"Changed": F_CHG, "No Change": F_SAME, "New": F_NEW, "Delete": F_DEL, RENAMED: F_REN}[st]
        old, new = it["old"], it["new"]
        okey = (old or {}).get("tag_key")
        nkey = (new or {}).get("tag_key")
        lat = L.get(nkey) or L.get(okey) if latest else None
        diff = lambda row: [k for k, _ in FIELDS if row and old and k in cols and judge(k, old.get(k), row.get(k))]   # noqa: E731
        x = {"final": fin, "status": st, "tag": it["tag"], "old_tag": it.get("old_tag", "") or (old or {}).get("tag", ""),
             "section": it["section"], "prev": old, "latest": lat, "fin": new,
             "latest_diff": diff(lat), "final_diff": diff(new), "overall": it["overall"], "note": it.get("note", ""),
             "suspect": it.get("suspect", []), "sim": "", "sim_cands": [], "sim_conf": None}
        if st == "Delete":
            x["note"] = pdsrev.delete_note(it, final.get("rev", "")) or ("최종 Rev. 에 없음" + (" · 최신 Rev. 에는 있음" if lat else ""))
        if st == RENAMED:
            x["note"] = f"Tag 변경: 이전 Rev. {x['old_tag']} → 최종 Rev. {it['tag']}"
        items.append(x)
    have = {k for k in F} | {k for k in O}
    for t in final.get("missing", []) or []:                         # a reviewer's 'X is missing' on the 최종 Rev.
        k = pdsrev.tagkey(t)
        if k in F:
            continue
        o = O.get(k)
        target = dict(o) if o else {"tag": t, "section": "MOV" if function_of(t) == "MOV" else "On-Off"}
        sim, conf, cands, sim_note = _sims(target, F, set(O), {k}, sims.get(k), ref)
        hold = {fk: HOLD for fk, _ in FIELDS if fk in ("valve_size", "line_size", "piping_class")}
        hold.update(tag=t, tag_key=k, section=target["section"], valve_type=(F.get(pdsrev.tagkey(sim)) or {}).get("valve_type") if sim else None)
        prev_item = next((i for i in items if i["status"] == "Delete" and pdsrev.tagkey(i["tag"]) == k), None)
        if prev_item:
            items.remove(prev_item)
        items.append({"final": F_HOLD, "status": "New", "tag": t, "old_tag": o["tag"] if o else "", "section": target["section"],
                      "prev": o, "latest": L.get(k), "fin": hold, "latest_diff": [], "final_diff": [], "overall": "New",
                      "note": f"최종 Rev. 에 '{t} is missing' 표기 — 값은 공정팀 확인 전까지 HOLD" + (f" · 유사 Tag {sim} " + ("(사용자 확정)" if conf else "(참고)") if sim else ""),
                      "suspect": [], "sim": sim, "sim_cands": cands, "sim_conf": conf, "sim_note": sim_note, "hold": True})
        have.add(k)
    for x in items:                                                   # New: the most similar tag for the reviewer's reference
        if x["final"] == F_NEW and x["fin"]:
            k = pdsrev.tagkey(x["tag"])
            x["sim"], x["sim_conf"], x["sim_cands"], x["sim_note"] = _sims(x["fin"], F, set(O), {k}, sims.get(k), ref)
    # numbering (v9): the 이전 Rev.'s items 1..N in its order — a true Delete keeps its place but shows no No. —
    # then the New / HOLD items N+1…
    oorder = {k: i for i, k in enumerate(O)}
    forder = {k: i for i, k in enumerate(F)}
    items.sort(key=lambda x: (0, oorder[x["prev"]["tag_key"]]) if x["prev"] else (1, forder.get(pdsrev.tagkey(x["tag"]), 10 ** 6), x["tag"]))
    n = 0
    for x in items:
        n += 1
        x["no"] = None if x["final"] == F_DEL else n
        body_src = x["fin"] if x["fin"] and x["fin"].get("valve_type") else (x["prev"] or {})
        x["body"] = body_of(body_src.get("valve_type")) if body_src.get("valve_type") else "미분류"
    counts = {f: 0 for f in FINALS}
    for x in items:
        counts[x["final"]] += 1
    counts.update(prev_tags=len(O), latest_tags=len(L), final_tags=len(F))
    return {"items": items, "counts": counts}


def flat_rows(docs: list[dict]) -> tuple[list[str], list[list]]:
    """valve62: one line per Tag × Rev. with the item's No. · 최종 Status · Tag on every line (an Excel filter keeps whole
    items) — the live table Excel reads through '데이터 › 새로 고침' (pds/review.html · .iqy)."""
    head = ["PDS 문서", "No.", "최종 Status", "Tag", "Row", "Rev.", "Status", "이전 Tag", "유사 Tag", "유사 Tag 확정", "Body"] + [h for _, h in FIELDS] + ["바뀐 열", "비고 / 사유"]
    out = []
    for d in docs:
        r0, r1, r2 = d["revs"]
        for x in d["review"]["items"]:
            for kind, rev, vals, dif in (("이전", r0, x["prev"], []), ("최신", r1, x["latest"], x["latest_diff"]), ("최종", r2, x["fin"], x["final_diff"])):
                if kind == "최신" and not r1:
                    continue
                st = x["final"] if kind == "최종" else ("" if kind == "이전" else ("Changed" if dif else "No Change") if vals and x["prev"] else ("New" if vals else ""))
                c = x.get("sim_conf") or {}
                out.append([d["doc_no"], x["no"] if x["no"] is not None else "", x["final"], x["tag"], kind, rev,
                            st if vals else "(없음)", x["old_tag"] if kind == "최종" else "", x.get("sim", "") if kind == "최종" else "",
                            (f"{c.get('by') or ''} {(c.get('at') or '')[:10]}".strip() or "확정") if kind == "최종" and x.get("sim_conf") else "",
                            x["body"]] + [(vals or {}).get(k) if vals else "" for k, _ in FIELDS]
                           + [", ".join(h for k, h in FIELDS if k in dif), x["note"] if kind == "최종" else ""])
    return head, out


def counts_by_body(items: list[dict]) -> dict:
    """{body: {final status: n, 'live': n (all but Delete), 'prev': n (items the 이전 Rev. had)}}"""
    out: dict = {}
    for x in items:
        c = out.setdefault(x["body"], {f: 0 for f in FINALS} | {"live": 0, "prev": 0})
        c[x["final"]] += 1
        c["live"] += x["final"] != F_DEL
        c["prev"] += bool(x["prev"])
    return out


def qty_rows(docs: list[dict]) -> tuple[list[dict], list[dict]]:
    """(이전 list, 최종 list) for the Q'ty book — the 최종 list = Keep (in both) · New (incl. HOLD) · Delete."""
    before, after = [], []
    for d in docs:
        for x in d["review"]["items"]:
            p, f = x["prev"], x["fin"]
            if p:
                before.append({"area": d.get("area", ""), "tag": p["tag"], "doc_no": d["doc_no"], "rev": d["revs"][0], "prefix": prefix_of(p["tag"]),
                               "function": function_of(p["tag"]), "body": body_of(p.get("valve_type")), "size": size_of(p.get("valve_size")),
                               "rating": rating_of(p.get("piping_class")), "pclass": p.get("piping_class") or "", "note": ""})
            q = "Delete" if x["final"] == F_DEL else "New" if x["final"] in (F_NEW, F_HOLD) else "Keep"
            src = f if f else p
            note = {F_REN: x["note"], F_HOLD: x["note"], F_DEL: x["note"] or "최종 Rev. 에 없음"}.get(x["final"], "")
            if x["final"] == F_CHG:
                ch = [h for k, h in FIELDS if k in x["final_diff"] and k in ("valve_size", "piping_class", "valve_type", "line_size")]
                note = ("변경: " + ", ".join(ch)) if ch else ""
            hold = x["final"] == F_HOLD
            after.append({"status": q, "area": d.get("area", ""), "tag": x["tag"], "doc_no": d["doc_no"], "rev": d["revs"][-1],
                          "prefix": prefix_of(x["tag"]), "function": function_of(x["tag"]), "body": x["body"],
                          "size": HOLD if hold else size_of(src.get("valve_size")), "rating": HOLD if hold else rating_of(src.get("piping_class")),
                          "pclass": HOLD if hold else (src.get("piping_class") or ""), "note": note, "final": x["final"]})
    return before, after


# ── Excel ─────────────────────────────────────────────────────────────────────────
def _styles():
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    thin, med = Side(style="thin", color="FFBFBFBF"), Side(style="medium", color="FF404040")
    return {"thin": thin, "med": med, "Border": Border, "fill": lambda c: PatternFill("solid", fgColor=c) if c else PatternFill(),
            "f": lambda **k: Font(**({"name": "Malgun Gothic", "size": 9} | k)), "al": Alignment,
            "head": PatternFill("solid", fgColor="1F3864")}


FILL_ROW = {"최종": "DDEBF7", "사유": "FFF2CC"}
FILL_FINAL = {F_NEW: "C6E0B4", F_DEL: "D9D9D9", F_CHG: "FFF2CC", F_REN: "F8CBAD", F_SAME: "", F_HOLD: "FCE4D6"}


SCREEN = {"비고": "비고 / 사유"}
BODY_LOOK = {"Ball": ("1F4E79", "DDEBF7"), "Butterfly": ("7030A0", "E4DFEC")}   # valve69: (font, fill) of the Body Type cell                                   # Excel head → the 최종 검토 screen column (valve63 colours)


def compare_workbook(docs: list[dict], marks: dict | None = None) -> bytes:
    """docs: [{doc_no, area, title, revs: [이전, 최신, 최종 Rev. names], review: review(...)}] → the v9-layout workbook."""
    from openpyxl import Workbook
    from openpyxl.utils import get_column_letter
    S = _styles()
    Border, fill, f, al = S["Border"], S["fill"], S["f"], S["al"]
    from copy import copy
    made: dict = {}

    def style(cell, key):
        """valve60: each distinct look is built once and copied (openpyxl hashed every new style object per cell —
        15,000 tags took 4–5 minutes)."""
        if key in made:
            cell._style = copy(made[key])
            return
        top, bot = key[-2], key[-1]
        bd = Border(left=S["thin"], right=S["thin"], top=S["med"] if top else S["thin"], bottom=S["med"] if bot else S["thin"])
        if key[0] == "h":
            cell.font, cell.fill, cell.border = f(bold=True), fill(key[1]), bd
            cell.alignment = al(horizontal="center", vertical="center", wrap_text=True)
        elif key[0] == "b":                                  # valve69: Body Type cell
            fg, bg = BODY_LOOK.get(key[1], ("404040", ""))
            cell.font, cell.fill, cell.border = f(bold=True, color=fg), fill(bg), bd
            cell.alignment = al(horizontal="center", vertical="center", wrap_text=True)
        else:
            _, red, bold, gone, strike, row_fill, wrap = key[:7]
            cell.font = f(bold=red or bold, color="FF0000" if red else ("7F7F7F" if gone else None), strike=strike)
            cell.fill, cell.border = fill(row_fill), bd
            cell.alignment = al(vertical="center", wrap_text=wrap)
        made[key] = copy(cell._style)
    wb = Workbook()
    sm = wb.active
    sm.title = "Summary"
    _summary_sheet(sm, docs, S)
    head = ["No.", "최종 Status", "Status", "Tag", "Body Type", "이전 Tag", "검토 의견", "Source Doc", "Rev.", "Row"] + [h for _, h in FIELDS] + ["비고"]
    last, F0 = len(head), 11                                 # valve69: FIELDS start at column K (Body Type added after Tag)
    used = set()
    for d in docs:
        # valve69 (user 2026-12-09, Brownfield): the whole document number — '24-09-PR-DTS-00002', not 'PR-DTS-00002_4'
        name = re.sub(r"[\\/*?:\[\]]", "", f"{d.get('area') or ''} {d['doc_no']}".strip())[:31]
        while name in used:
            name = name[:28] + f"_{len(used)}"
        used.add(name)
        ws = wb.create_sheet(name)
        r0, r1, r2 = d["revs"]
        ws["A1"] = f"PDS Rev. 비교 (PR Review) — {d['doc_no']}" + (f" · {d['area']}" if d.get("area") else "")
        ws["A1"].font = f(bold=True, size=12)
        ws["A2"] = (f"이전 {r0} (비교 기준) · 최신 {r1 or '—'} · 최종 {r2}  |  빨간 굵은 글씨 = 이전 Rev. 과 다른 값 · "
                    f"파란 행 = 최종 · 노란 행 = 사유 · 주황 행 = HOLD (최종 Rev. 'is missing' 표기) · 취소선 = 없어진 Tag")
        ws["A2"].font = f(color="595959")
        if d.get("title"):
            ws["A3"] = d["title"]
            ws["A3"].font = f(italic=True, color="595959")
        for c, h in enumerate(head + ["필터: 최종 Status", "필터: Tag"], 1):      # valve62: filter columns (every row filled)
            x = ws.cell(4, c, h)
            x.font = f(bold=True, color="FFFFFF")
            x.fill = S["head"]
            x.alignment = al(horizontal="center", vertical="center", wrap_text=True)
            x.border = Border(left=S["thin"], right=S["thin"], top=S["thin"], bottom=S["thin"])
        ws.row_dimensions[4].height = 30
        r = 5
        for x in d["review"]["items"]:
            rows = [("이전", r0, x["prev"], []), ("최신", r1, x["latest"], x["latest_diff"]), ("최종", r2, x["fin"], x["final_diff"])]
            if not r1:
                rows.pop(1)
            reason = x["note"] if x["final"] in (F_REN, F_DEL, F_HOLD) or x.get("suspect") else ""
            if x.get("suspect") and x["final"] in (F_NEW, F_DEL):
                reason = (reason + " · " if reason else "") + "변경 의심 (같은 Location · Line Size): " + ", ".join(x["suspect"])
            if reason:
                rows.append(("사유", "", None, []))
            a, b = r, r + len(rows) - 1
            ffin = FILL_FINAL.get(x["final"], "")
            for kind, rev, vals, dif in rows:
                gone = kind == "이전" and x["final"] in (F_DEL, F_REN)
                row_fill = "FCE4D6" if kind == "최종" and x["final"] == F_HOLD else FILL_ROW.get(kind, "")
                status = {"이전": "", "최신": ("Changed" if dif else "No Change") if vals and x["prev"] else ("New" if vals else ("Delete" if x["prev"] else "")),
                          "최종": x["final"], "사유": {F_REN: "Tag 변경", F_HOLD: HOLD}.get(x["final"], x["final"])}.get(kind, "")
                cells = {3: status if vals or kind == "사유" else ("(없음)" if kind != "이전" else "(이전 Rev. 에 없음)"),
                         4: (vals or {}).get("tag") or (x["tag"] if kind != "이전" and vals else ""),
                         6: x["old_tag"] if kind == "최종" and x["final"] == F_REN else "",
                         7: reason if kind == "사유" else (sim_text(x) if kind == "최종" else ""),
                         8: d["doc_no"] if kind != "사유" else "", 9: rev, 10: kind}
                if r == a:
                    cells[1], cells[2], cells[5] = x["no"], x["final"].replace(" (", "\n("), x.get("body") or ""
                edge = (r == a, r == b)
                for c in range(1, last + 1):
                    v = cells.get(c)
                    if F0 <= c < last and vals:
                        v = vals.get(FIELDS[c - F0][0])
                    if v not in (None, ""):
                        ws.cell(r, c, v)
                    if c <= 2:                                           # No. · 최종 Status: merged over the item
                        style(ws.cell(r, c), ("h", ffin) + edge)
                        continue
                    if c == 5:                                           # valve69: Body Type — Ball blue · Butterfly purple, merged
                        style(ws.cell(r, c), ("b", x.get("body") or "") + edge)
                        continue
                    red = c < last and c >= F0 and FIELDS[c - F0][0] in dif
                    wrap = c in (7, last) or (c >= F0 and c < last and FIELDS[c - F0][0] in ("location", "notes", "remarks"))
                    style(ws.cell(r, c), ("c", red, kind == "최종" and c == 3, gone, gone and c == 4, row_fill, wrap) + edge)
                for c, v in ((last + 1, x["final"]), (last + 2, x["tag"])):   # valve62: a filter by status · tag keeps the whole item
                    style(ws.cell(r, c, v), ("c", False, False, False, False, "", False) + edge)
                if marks:                                            # valve63: the colours painted on the 최종 검토 screen
                    for c in range(3, last + 1):
                        mk = marks.get(f"{d['doc_no']}|{x['tag']}|{kind}|{SCREEN.get(head[c - 1], head[c - 1])}")
                        if mk:
                            cell = ws.cell(r, c)
                            if mk.get("bg"):
                                cell.fill = fill(mk["bg"])
                            if mk.get("fg") or mk.get("b"):
                                cell.font = f(bold=bool(mk.get("b")) or bool(cell.font.b), color=mk.get("fg") or (cell.font.color.rgb[-6:] if cell.font.color and isinstance(cell.font.color.rgb, str) else None), strike=cell.font.strike)
                if kind == "사유":
                    ws.row_dimensions[r].height = 15 * max(1, min(4, len(reason) // 40 + 1))
                r += 1
            if b > a:
                for c in (1, 2, 5):
                    ws.merge_cells(start_row=a, end_row=b, start_column=c, end_column=c)
            if x["final"] == F_DEL:
                ws.cell(b, last, "No. 없음 = 삭제 (이전 Rev. 번호 자리는 비워 둠)")
        widths = {1: 5, 2: 12, 3: 11, 4: 14, 5: 10, 6: 12, 7: 26, 8: 20, 9: 9, 10: 6}
        for c in range(1, last + 1):
            k = FIELDS[c - F0][0] if F0 <= c < last else None
            ws.column_dimensions[get_column_letter(c)].width = widths.get(c, 30 if k in ("location", "notes", "remarks") else 18 if k in ("line_no", "pid_no") else 28 if c == last else 10)
        ws.freeze_panes = "K5"
        for c in (last + 1, last + 2):
            ws.column_dimensions[get_column_letter(c)].width = 16
        ws.auto_filter.ref = f"A4:{get_column_letter(last + 2)}{max(5, r - 1)}"
    bio = io.BytesIO()
    wb.save(bio)
    return bio.getvalue()


def _summary_sheet(ws, docs, S):
    f, al, fill, Border = S["f"], S["al"], S["fill"], S["Border"]
    box = Border(left=S["thin"], right=S["thin"], top=S["thin"], bottom=S["thin"])
    ws["A1"] = "PDS Rev. 비교 Summary (PR Review)"
    ws["A1"].font = f(bold=True, size=13)
    ws["A2"] = "기준: 이전 Rev. 대비 최종 Rev. (공정팀 'is missing' 표기는 HOLD 로 추가) · Tag 변경은 변경으로 셈 · 숫자는 이 파일 작성 시점의 값"
    ws["A2"].font = f(color="595959")
    bodies = sorted({x["body"] for d in docs for x in d["review"]["items"]}, key=lambda b: (b not in ("Ball", "Butterfly"), b != "Ball", b))
    cols = [("추가", F_NEW), ("HOLD 추가", F_HOLD), ("삭제", F_DEL), ("변경", F_CHG), ("Tag 변경", F_REN), ("변경 없음", F_SAME)]
    head = ["PDS 문서", "Area", "이전 Rev.", "최신 Rev.", "최종 Rev.", "Body Type"] + [c for c, _ in cols] + ["이전 수량", "최종 수량", "증감"]
    r = 4
    for c, h in enumerate(head, 1):
        x = ws.cell(r, c, h)
        x.font, x.fill, x.border = f(bold=True, color="FFFFFF"), S["head"], box
        x.alignment = al(horizontal="center", vertical="center", wrap_text=True)
    tot = {b: [0] * (len(cols) + 2) for b in bodies}
    for d in docs:
        cb = counts_by_body(d["review"]["items"])
        for b in bodies:
            if b not in cb:
                continue
            r += 1
            c = cb[b]
            vals = [c[k] for _, k in cols] + [c["prev"], c["live"]]
            for i, v in enumerate(vals):
                tot[b][i] += v
            row = [d["doc_no"], d.get("area", ""), *d["revs"], b, *vals, c["live"] - c["prev"]]
            for i, v in enumerate(row, 1):
                x = ws.cell(r, i, v if v != "" else None)
                x.font, x.border = f(), box
                x.alignment = al(horizontal="center" if i > 2 else "left")
    for b in bodies:
        r += 1
        row = ["합계", "", "", "", "", b, *tot[b], tot[b][-1] - tot[b][-2]]
        for i, v in enumerate(row, 1):
            x = ws.cell(r, i, v if v != "" else None)
            x.font, x.border, x.fill = f(bold=True), box, fill("DDEBF7")
            x.alignment = al(horizontal="center" if i > 2 else "left")
    for i, w in enumerate([24, 10, 10, 10, 12, 11] + [9] * (len(cols) + 3), 1):
        ws.column_dimensions[chr(64 + i)].width = w
    ws.freeze_panes = "A5"


def _sizes(rows):
    def k(s):
        v = _num(s)
        return (v is None, v or 0, s)
    return sorted({x["size"] for x in rows if x["size"] and x["size"] != HOLD}, key=k)


def qty_workbook(docs: list[dict]) -> bytes:
    """The Q'ty layout: A..I 이전 tables · L..W 이전 list · Y..AJ 최종 tables (Status ≠ Delete, with the 이전 total and the
    change) · AM..AY 최종 list.  Every table cell is a COUNTIFS over the lists, so the engineer's edits recount."""
    from openpyxl import Workbook
    from openpyxl.styles import Font
    from openpyxl.utils import get_column_letter as L_
    S = _styles()
    f, al, fill, Border = S["f"], S["al"], S["fill"], S["Border"]
    box = Border(left=S["thin"], right=S["thin"], top=S["thin"], bottom=S["thin"])
    before, after = qty_rows(docs)
    wb = Workbook()
    ws = wb.active
    ws.title = "Summary"
    revs = docs[0]["revs"] if docs else ["", "", ""]
    b1, b2 = 3, 2 + max(1, len(before))
    a1, a2 = 3, 2 + max(1, len(after))
    ws["A1"] = f"Valve 총 수량 집계 (Size / Type / Area)  [이전 {revs[0]} 기준]"
    ws["L1"] = f"Valve List — 이전 {revs[0]} ({len(before)} Tag)"
    ws["Y1"] = f"Valve 총 수량 집계 [최종 {revs[-1]} 기준]"
    ws["AM1"] = f"Valve List — 최종 {revs[-1]} 기준 (이전 목록 + 신규, 삭제는 취소선)"
    for c in ("A1", "L1", "Y1", "AM1"):
        ws[c].font = f(bold=True, size=12)
    ws["A2"] = "출처: PDS 이전 Rev. 목록. 모든 수치는 오른쪽 Valve List 를 COUNTIFS 로 집계. 총 수량 ="
    ws["H2"] = f"=COUNTA($N${b1}:$N${b2})"
    ws["Y2"] = "출처: PDS 최종 Rev. (+ 'is missing' HOLD). Status ≠ Delete 기준 COUNTIFS. 총 수량 ="
    ws["AF2"] = f'=COUNTIFS($AN${a1}:$AN${a2},"<>Delete")'
    for c in ("H2", "AF2"):
        ws[c].font = f(bold=True, color="C00000")
    LH = ["No.", "Area", "Tag", "PDS Doc. No.", "PDS Rev.", "Area(Tag 접두)", "Function", "Body Type", "Size", "Rating", "Piping Class", "비고"]
    RH = ["No.", "Status", "Area", "Tag", "PDS Doc. No.", "PDS Rev.", "Area(Tag 접두)", "Function", "Body Type", "Size (최종)", "Rating (최종)",
          "Piping Class (최종)", "비고 (이전 Rev. 대비)"]
    for i, h in enumerate(LH):
        c = ws.cell(2, 12 + i, h)
        c.font, c.fill, c.border, c.alignment = f(bold=True, color="FFFFFF"), S["head"], box, al(horizontal="center", wrap_text=True)
    for i, h in enumerate(RH):
        c = ws.cell(2, 39 + i, h)
        c.font, c.fill, c.border, c.alignment = f(bold=True, color="FFFFFF"), S["head"], box, al(horizontal="center", wrap_text=True)
    from copy import copy
    made: dict = {}

    def look(c, key):                                    # valve60: each distinct look built once, then copied
        if key in made:
            c._style = copy(made[key])
            return
        strike, red, fl = key
        c.font, c.border, c.fill = f(strike=strike, color="C00000" if red else None), box, fill(fl)
        made[key] = copy(c._style)
    for n, x in enumerate(before, 1):
        for i, v in enumerate([n, x["area"], x["tag"], x["doc_no"], x["rev"], x["prefix"], x["function"], x["body"], x["size"], x["rating"], x["pclass"], x["note"]]):
            look(ws.cell(2 + n, 12 + i, v if v != "" else None), (False, False, ""))
    SF = {"New": "C6E0B4", "Delete": "D9D9D9"}
    for n, x in enumerate(after, 1):
        fl = "FCE4D6" if x["final"] == F_HOLD else SF.get(x["status"], "")
        for i, v in enumerate([n, x["status"], x["area"], x["tag"], x["doc_no"], x["rev"], x["prefix"], x["function"], x["body"], x["size"], x["rating"], x["pclass"], x["note"]]):
            look(ws.cell(2 + n, 39 + i, v if v != "" else None), (x["status"] == "Delete", v == HOLD, fl))
    # tables: (title, row values, column header, criteria builder)
    Lr = {"st": None, "size": f"$T${b1}:$T${b2}", "rating": f"$U${b1}:$U${b2}", "fn": f"$R${b1}:$R${b2}", "area": f"$M${b1}:$M${b2}", "body": f"$S${b1}:$S${b2}"}
    Rr = {"st": f"$AN${a1}:$AN${a2}", "size": f"$AV${a1}:$AV${a2}", "rating": f"$AW${a1}:$AW${a2}", "fn": f"$AT${a1}:$AT${a2}", "area": f"$AO${a1}:$AO${a2}", "body": f"$AU${a1}:$AU${a2}"}
    rows_all = before + [x for x in after if x["status"] != "Delete"]
    sizes = _sizes(rows_all)
    fns = sorted({x["function"] for x in rows_all if x["function"]})
    areas = sorted({x["area"] or "" for x in rows_all}) or [""]
    bodies = sorted({x["body"] for x in rows_all})

    def cnt(R, crit):
        parts = ([f'{R["st"]},"<>Delete"'] if R["st"] else []) + [f'{R[k]},{v}' for k, v in crit]
        return "=COUNTIFS(" + ",".join(parts) + ")"

    def table(col0, R, r, title, keys, colkeys, rowkey, colkey, with_prev):
        ws.cell(r, col0, title).font = f(bold=True, size=10, color="1F3864")
        r += 1
        hd = [rowkey[0]] + [c for c in colkeys] + ["합계"] + (["이전 합계", "증감"] if with_prev else [])
        for i, h in enumerate(hd):
            c = ws.cell(r, col0 + i, h)
            c.font, c.fill, c.border, c.alignment = f(bold=True), fill("D9E1F2"), box, al(horizontal="center")
        top = r + 1
        for k in keys:
            r += 1
            ws.cell(r, col0, k or "(미기재)").font = f(bold=True)
            ws.cell(r, col0).border = box
            ref = f"${L_(col0)}{r}"
            for i, ck in enumerate(colkeys):
                crit = [(rowkey[1], ref if k else '""')] + ([(colkey, f'"{ck}"')] if colkey else [])
                c = ws.cell(r, col0 + 1 + i, cnt(R, crit))
                c.font, c.border, c.alignment = f(), box, al(horizontal="center")
            n = len(colkeys)
            s = ws.cell(r, col0 + 1 + n, f"=SUM({L_(col0 + 1)}{r}:{L_(col0 + n)}{r})")
            s.font, s.border, s.alignment = f(bold=True), box, al(horizontal="center")
            if with_prev:
                p = ws.cell(r, col0 + 2 + n, cnt(Lr, [(rowkey[1], ref if k else '""')]))
                d = ws.cell(r, col0 + 3 + n, f"={L_(col0 + 1 + n)}{r}-{L_(col0 + 2 + n)}{r}")
                for c in (p, d):
                    c.font, c.border, c.alignment = f(), box, al(horizontal="center")
        r += 1
        ws.cell(r, col0, "합계").font = f(bold=True)
        for i in range(1, len(colkeys) + 2 + (2 if with_prev else 0)):
            c = ws.cell(r, col0 + i, f"=SUM({L_(col0 + i)}{top}:{L_(col0 + i)}{r - 1})")
            c.font, c.border, c.fill, c.alignment = f(bold=True), box, fill("DDEBF7"), al(horizontal="center")
        return r + 2

    for col0, R, wp, tag in ((1, Lr, False, ""), (25, Rr, True, " – 최종")):
        r = 4
        r = table(col0, R, r, "① Size별 수량 (Rating 교차)" + tag, sizes, RATINGS, ("Size", "size"), "rating", wp)
        r = table(col0, R, r, "② Function별 수량" + tag, fns, ["수량"], ("Function", "fn"), None, wp)
        r = table(col0, R, r, "③ Area별 수량" + tag, areas, ["수량"], ("Area", "area"), None, wp)
        r = table(col0, R, r, "④ Function × Body Type" + tag, fns, bodies, ("Function", "fn"), "body", wp)
        if R["st"]:
            ws.cell(r, col0, f"HOLD (값 미확정) {sum(1 for x in after if x['final'] == F_HOLD)} 건 — 값이 없어 Size × Rating 표에서는 빠짐 (값을 만들지 않음 · Function · Area 표에는 셈)").font = f(color="C00000")
    for c, w in {1: 10, 12: 5, 13: 10, 14: 14, 15: 20, 16: 8, 17: 7, 18: 8, 19: 10, 20: 7, 21: 7, 22: 11, 23: 30,
                 25: 10, 39: 5, 40: 8, 41: 10, 42: 14, 43: 20, 44: 8, 45: 7, 46: 8, 47: 10, 48: 8, 49: 8, 50: 12, 51: 40}.items():
        ws.column_dimensions[L_(c)].width = w
    ws.freeze_panes = "A3"
    _ = Font
    bio = io.BytesIO()
    wb.save(bio)
    return bio.getvalue()

"""valve59 — PDS 최종 검토 (PR Review): 이전 · 최신 · 최종 Rev. of one PDS number → the v9 Compare and the Q'ty workbooks
(user 2026-12-03).  Made-up PDS drawn by tests/test_valve_pdsrev.py (no client data)."""
from __future__ import annotations

import io
import time

import openpyxl
import pymupdf

from tests.test_valve_pdsrev import DN, NEW, OLD, _pds, _row

FINAL = [("Process Data for On-Off Valve", NEW[0][1][:6] + [_row("77XV200", line_no='P7799-2"(XC0KL-A)-N', line_size='2"', valve_size='3"')]),
         ("Process Data for Motor Operated Valve", [_row("77MOV001", line_no='P7790-6"(XC0KL-A)-N')])]


def _with_missing(data: bytes, note: str, as_annot: bool) -> bytes:
    doc = pymupdf.open(stream=data, filetype="pdf")
    pg = doc[1]
    if as_annot:
        pg.add_freetext_annot(pymupdf.Rect(700, 20, 900, 50), note, fontsize=6, text_color=(0, 0, 1))
    else:
        pg.insert_text((700, 40), note, fontsize=6, color=(0, 0, 1))
    out = doc.tobytes()
    doc.close()
    return out


def _parse(tmp_path, name, data):
    from app.valve import process
    f = tmp_path / name
    f.write_bytes(data)
    return process.read_process_data(str(f))


def _three(tmp_path):
    prev = _parse(tmp_path, "b.pdf", _pds(OLD, "B"))
    lat = _parse(tmp_path, "0.pdf", _pds(NEW, "0", extra=True))
    fin = _parse(tmp_path, "adv.pdf", _with_missing(_pds(FINAL, "0", extra=True), "77MOV002 is missing", as_annot=True))
    return prev, lat, fin


def test_missing_note_is_read_from_text_and_comment_boxes(tmp_path):
    from app.valve import prreview
    assert prreview.missing_of("98MOV303 is missing · 98 ESDV-110 A is missing") == ["98MOV303", "98ESDV110A"]
    t = _parse(tmp_path, "t.pdf", _with_missing(_pds(FINAL, "0"), "77XV900 is missing", as_annot=False))
    a = _parse(tmp_path, "a.pdf", _with_missing(_pds(FINAL, "0"), "77MOV002 is missing", as_annot=True))
    assert t["missing"] == ["77XV900"] and a["missing"] == ["77MOV002"] and a["v"] >= 5


def test_three_rev_review_statuses_numbering_and_hold(tmp_path):
    from app.valve import prreview
    prev, lat, fin = _three(tmp_path)
    R = prreview.review(prev, lat, fin, {"77XV104": {"old": "77XV004"}})
    by = {x["tag"]: x for x in R["items"]}
    assert by["77XV001"]["final"] == "Changed" and "valve_size" in by["77XV001"]["final_diff"] and "valve_size" in by["77XV001"]["latest_diff"]
    assert by["77XV104"]["final"] == "Changed (Tag 변경)" and by["77XV104"]["old_tag"] == "77XV004" and by["77XV104"]["no"] == 4
    assert by["77XV006"]["final"] == "Delete" and by["77XV006"]["no"] is None                  # a true delete keeps no No.
    assert by["77XV200"]["final"] == "New" and by["77XV200"]["latest"]["valve_size"] == '2"' and by["77XV200"]["fin"]["valve_size"] == '3"'
    h = by["77MOV002"]
    assert h["final"] == "New (HOLD)" and h["fin"]["valve_size"] == "HOLD" and h["sim"] == "77MOV001" and "is missing" in h["note"]
    nos = [x["no"] for x in R["items"]]
    assert nos[:7] == [1, 2, 3, 4, None, None, 7] and nos[-1] == len(nos)                         # 이전 order, then New / HOLD
    assert R["counts"]["New (HOLD)"] == 1 and R["counts"]["prev_tags"] == 7
    assert h["sim_cands"][0] == "77MOV001" and h["sim_conf"] is None
    # valve69: 77XV200 is the only 3" valve — no reasonable similar tag (size differs), so none is shown; the nearest stay as choices
    assert by["77XV200"]["sim"] == "" and by["77XV200"]["sim_cands"]
    assert prreview.rating_of("XC0K8") == "1500#" and prreview.rating_of("1C0K8") == "150#" and prreview.rating_of("YC0KL-N") == ""


def test_user_confirmed_similar_tag_replaces_the_automatic_pick(tmp_path):
    """valve61 (user 2026-12-04): the engineer picks / confirms the similar tag of a New · HOLD tag."""
    from app.valve import prreview
    prev, lat, fin = _three(tmp_path)
    auto = {x["tag"]: x for x in prreview.review(prev, lat, fin)["items"]}
    assert auto["77XV200"]["sim"] == ""                                       # the only 3" valve
    R = prreview.review(prev, lat, fin, None, {"77XV200": {"sim": "77XV001", "by": "kim", "at": "2026-12-04 10:00"},
                                               "77MOV002": {"sim": "77XV001", "by": "kim", "at": "2026-12-04"}})
    by = {x["tag"]: x for x in R["items"]}
    # valve70: the engineer's tag is used only when Size · Pipe Class · Body agree — 77XV001 is 4", 77XV200 3"
    assert by["77XV200"]["sim"] == "" and by["77XV200"]["sim_conf"] is None and 'Size 4"≠3"' in by["77XV200"]["sim_note"]
    assert "77XV001" in prreview.sim_text(by["77XV200"])
    h = by["77MOV002"]                                                          # a HOLD tag has no values yet → the engineer's stands
    assert h["sim"] == "77XV001" and "77XV001" in h["sim_cands"] and "(사용자 확정)" in h["note"] and h["body"] == "Ball"
    assert prreview.sim_text(h) == "유사 Tag: 77XV001 (사용자 확정 · kim 2026-12-04)" and len(set(h["sim_cands"])) == len(h["sim_cands"])
    gone = prreview.review(prev, lat, fin, None, {"77XV200": {"sim": "77XV999"}})               # no longer in the 최종 Rev.
    assert {x["tag"]: x for x in gone["items"]}["77XV200"]["sim_conf"] is None


def _docs(tmp_path):
    from app.valve import prreview
    prev, lat, fin = _three(tmp_path)
    return [{"doc_no": DN, "area": "North", "title": fin.get("title", ""), "revs": ["Rev.B", "Rev.0", "Rev.0 Adv."],
             "review": prreview.review(prev, lat, fin, {"77XV104": {"old": "77XV004"}})}]


def test_compare_workbook_is_the_v9_layout(tmp_path):
    from app.valve import prreview
    wb = openpyxl.load_workbook(io.BytesIO(prreview.compare_workbook(_docs(tmp_path))))
    assert wb.sheetnames[0] == "Summary" and len(wb.sheetnames) == 2
    ws = wb.worksheets[1]
    head = [ws.cell(4, c).value for c in range(1, 11)]
    assert head == ["No.", "최종 Status", "Status", "Tag", "Body Type", "이전 Tag", "검토 의견", "Source Doc", "Rev.", "Row"]
    assert ws.freeze_panes == "K5"
    assert ws.cell(5, 5).value == "Ball" and ws.cell(5, 5).font.b and (5, 7) in {(m.min_row, m.max_row) for m in ws.merged_cells.ranges if m.min_col == 5}
    merged = {(m.min_row, m.max_row) for m in ws.merged_cells.ranges if m.min_col == 1 == m.max_col}
    assert (5, 7) in merged                                                 # item 1: 이전 · 최신 · 최종 under one No.
    rows = {(ws.cell(r, 10).value, str(ws.cell(r, 4).value)): r for r in range(5, ws.max_row + 1)}
    r = rows[("최종", "77XV001")]
    vs = next(c for c in range(10, ws.max_column) if ws.cell(4, c).value == "Valve Size")
    assert ws.cell(r, vs).value == '4"' and ws.cell(r, vs).font.color.rgb.endswith("FF0000") and ws.cell(r, vs).font.b
    assert ws.cell(r, 3).fill.fgColor.rgb.endswith("DDEBF7") and ws.cell(5, 1).border.top.style == "medium"
    old = rows[("이전", "77XV004")]
    assert ws.cell(old, 4).font.strike and ws.cell(old, 1).value == 4                           # Tag 변경: struck, No. kept
    assert any(ws.cell(rr, 10).value == "사유" and "77XV004" in str(ws.cell(rr, 7).value) for rr in range(old, old + 5))
    hold = rows[("최종", "77MOV002")]
    assert ws.cell(hold, vs).value == "HOLD" and ws.cell(hold, 3).fill.fgColor.rgb.endswith("FCE4D6")
    sm = wb["Summary"]
    hdr = [sm.cell(4, c).value for c in range(1, sm.max_column + 1)]
    ball = next(r for r in range(5, sm.max_row + 1) if sm.cell(r, 1).value == "합계" and sm.cell(r, 6).value == "Ball")
    assert sm.cell(ball, hdr.index("Tag 변경") + 1).value == 1 and sm.cell(ball, hdr.index("HOLD 추가") + 1).value == 1    # body type of the similar tag
    assert sm.cell(ball, hdr.index("이전 수량") + 1).value == 7


def test_qty_workbook_layout_and_formulas(tmp_path):
    from app.valve import prreview
    wb = openpyxl.load_workbook(io.BytesIO(prreview.qty_workbook(_docs(tmp_path))))
    ws = wb.active
    assert ws["L2"].value == "No." and ws["N2"].value == "Tag" and ws["AM2"].value == "No." and ws["AN2"].value == "Status"
    tags = {ws.cell(r, 42).value: ws.cell(r, 40).value for r in range(3, ws.max_row + 1) if ws.cell(r, 42).value}
    assert tags["77XV006"] == "Delete" and tags["77XV104"] == "Keep" and tags["77XV200"] == "New" and tags["77MOV002"] == "New"
    assert ws["H2"].value.startswith("=COUNTA($N$3:") and '"<>Delete"' in ws["AF2"].value
    f = [ws.cell(r, c).value for r in range(6, 9) for c in range(26, 31) if isinstance(ws.cell(r, c).value, str) and ws.cell(r, c).value.startswith("=COUNTIFS")]
    assert f and all("$AN$3:" in x for x in f)
    hold = next(r for r in range(3, ws.max_row + 1) if ws.cell(r, 42).value == "77MOV002")
    assert ws.cell(hold, 48).value == "HOLD" and ws.cell(hold, 49).value == "HOLD"


def test_review_api_and_downloads(tmp_path, monkeypatch):
    monkeypatch.setenv("PID_DATA_DIR", str(tmp_path / "data"))
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from app.valve import api
    app = FastAPI()
    app.include_router(api.router)
    c = TestClient(app)
    pid = c.post("/api/valve/projects", json={"name": "PR REVIEW T"}).json()["id"]

    def up(name, data):
        j = c.post(f"/api/valve/projects/{pid}/upload", data={"kind": "process"}, files=[("files", (name, data, "application/pdf"))]).json()
        for _ in range(400):
            if c.get(f"/api/valve/jobs/{j['id']}").json()["status"] == "done":
                return
            time.sleep(0.05)
        raise AssertionError("job did not finish")
    assert c.get(f"/api/valve/projects/{pid}/pds_review.xlsx").status_code == 404
    up(f"{DN}_B.pdf", _pds(OLD, "B"))
    up(f"{DN}_0.pdf", _pds(NEW, "0", extra=True))
    up(f"{DN}_0_Advance_Copy.pdf", _with_missing(_pds(FINAL, "0", extra=True), "77MOV002 is missing", as_annot=True))
    j = c.get(f"/api/valve/projects/{pid}/pds/review").json()
    d = j["documents"][0]
    assert [x["rev"] for x in d["choices"]] == ["0", "0", "B"] and d["revs"][0] == "Rev.B" and d["missing"] == ["77MOV002"]
    assert d["counts"]["New (HOLD)"] == 1 and j["by_body"]["Ball"]["prev"] == 7
    two = c.get(f"/api/valve/projects/{pid}/pds/review", params={"sel": f'{{"{DN}": [{d["ids"][0]}, 0, {d["ids"][2]}]}}'}).json()
    assert two["documents"][0]["revs"][1] == "" and two["documents"][0]["items"][0]["latest"] is None
    # valve60: the answer is reused until a write — the same ETag (304), and a new one after a Tag 변경 link
    for _ in range(400):                                       # the background warm-up writes while it runs
        if not api._WARMING and not api._WARM_QUEUE:
            break
        time.sleep(0.05)
    r1 = c.get(f"/api/valve/projects/{pid}/pds/review")
    et = r1.headers["etag"]
    assert c.get(f"/api/valve/projects/{pid}/pds/review", headers={"if-none-match": et}).status_code == 304
    assert c.get(f"/api/valve/projects/{pid}/pds/progress").json() == {"reading": False, "done": 0, "total": 0}
    c.put(f"/api/valve/projects/{pid}/pds/links", json={"doc_no": DN, "new_tag": "77XV104", "old_tag": "77XV004"})
    r2 = c.get(f"/api/valve/projects/{pid}/pds/review", headers={"if-none-match": et})
    assert r2.status_code == 200 and r2.json()["documents"][0]["counts"]["Changed (Tag 변경)"] == 1
    # valve61: confirm the similar tag of the HOLD tag → '사용자 확정' on screen and in the Compare Excel · empty = automatic again
    it = next(x for x in r2.json()["documents"][0]["items"] if x["tag"] == "77MOV002")
    assert it["sim_cands"] and it["sim_conf"] is None
    assert c.put(f"/api/valve/projects/{pid}/pds/sim", json={"doc_no": DN, "tag": "77MOV002", "sim": "77MOV002"}).json().get("error")
    c.put(f"/api/valve/projects/{pid}/pds/sim", json={"doc_no": DN, "tag": "77MOV002", "sim": it["sim_cands"][0]})
    it = next(x for x in c.get(f"/api/valve/projects/{pid}/pds/review").json()["documents"][0]["items"] if x["tag"] == "77MOV002")
    assert it["sim_conf"] and it["sim"] == it["sim_cands"][0]
    wb = openpyxl.load_workbook(io.BytesIO(c.get(f"/api/valve/projects/{pid}/pds_review.xlsx").content))
    assert any("사용자 확정" in str(v) for row in wb.worksheets[1].iter_rows(values_only=True) for v in row if v)
    c.put(f"/api/valve/projects/{pid}/pds/sim", json={"doc_no": DN, "tag": "77MOV002", "sim": ""})
    it = next(x for x in c.get(f"/api/valve/projects/{pid}/pds/review").json()["documents"][0]["items"] if x["tag"] == "77MOV002")
    assert it["sim_conf"] is None
    for kind in ("compare", "qty"):
        r = c.get(f"/api/valve/projects/{pid}/pds_review.xlsx", params={"kind": kind})
        assert r.status_code == 200 and r.headers["x-count"] == "1" and r.content[:2] == b"PK"


def test_review_set_peek_and_live_table(tmp_path, monkeypatch):
    """valve62 (user 2026-12-05): 이전 / 최신 PDF → list (peek: nothing stored) → the user's pairs (any numbers) → 검토 세트 ·
    Excel filter columns · the live table Excel refreshes (review.html · .iqy)."""
    monkeypatch.setenv("PID_DATA_DIR", str(tmp_path / "data"))
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from app.valve import api
    app = FastAPI()
    app.include_router(api.router)
    c = TestClient(app)
    pid = c.post("/api/valve/projects", json={"name": "PR SET T"}).json()["id"]
    old, new = _pds(OLD, "B"), _pds(NEW, "0", extra=True)
    pk = c.post(f"/api/valve/projects/{pid}/pds/peek", files=[("files", ("a.pdf", old, "application/pdf")), ("files", ("x_Rev.0.pdf", new, "application/pdf"))]).json()["files"]
    assert [(f["doc_no"], f["rev"], f["id"]) for f in pk] == [(DN, "B", None), (DN, "0", None)]
    assert c.get(f"/api/valve/projects/{pid}/pds/summary").json()["documents"] == []          # a peek stores nothing

    def up(name, data):
        j = c.post(f"/api/valve/projects/{pid}/upload", data={"kind": "process"}, files=[("files", (name, data, "application/pdf"))]).json()
        for _ in range(400):
            if c.get(f"/api/valve/jobs/{j['id']}").json()["status"] == "done":
                return j["ids"][0]
            time.sleep(0.05)
        raise AssertionError("job did not finish")
    a, b = up("a.pdf", old), up("x_Rev.0.pdf", new)
    assert c.post(f"/api/valve/projects/{pid}/pds/peek", files=[("files", ("again.pdf", old, "application/pdf"))]).json()["files"][0]["id"] == a
    assert c.put(f"/api/valve/projects/{pid}/pds/set", json={"pairs": [[a, 0, b], [b, 0, b]]}).json()["pairs"] == [[a, 0, b]]
    j = c.get(f"/api/valve/projects/{pid}/pds/review", params={"sel": "set"}).json()
    assert len(j["documents"]) == 1 and j["documents"][0]["ids"] == [a, None, b] and j["documents"][0]["prev_doc_no"] == DN
    two = c.get(f"/api/valve/projects/{pid}/pds/review", params={"sel": f"[[{b}, 0, {a}]]"}).json()           # any order the user pairs
    assert two["documents"][0]["ids"] == [b, None, a]
    h = c.get(f"/api/valve/projects/{pid}/pds/review.html", params={"sel": "set"}).text
    assert "<th>최종 Status</th>" in h and "77XV001" in h and h.count("<tr>") > 10
    q = c.get(f"/api/valve/projects/{pid}/pds/review.iqy", params={"sel": "set"})
    assert q.text.startswith("WEB\r\n1\r\n") and "pds/review.html?sel=set" in q.text
    wb = openpyxl.load_workbook(io.BytesIO(c.get(f"/api/valve/projects/{pid}/pds_review.xlsx", params={"sel": "set"}).content))
    ws = wb.worksheets[1]
    hd = [ws.cell(4, k).value for k in range(1, ws.max_column + 1)]
    assert hd[-2:] == ["필터: 최종 Status", "필터: Tag"] and ws.auto_filter.ref.startswith("A4:")
    assert all(ws.cell(r, len(hd)).value for r in range(5, ws.max_row + 1))                 # every row carries its tag
    assert c.put(f"/api/valve/projects/{pid}/pds/set", json={"pairs": []}).json()["pairs"] == []


def test_cell_colours_are_kept_and_go_to_excel(tmp_path, monkeypatch):
    """valve63 (user 2026-12-05: '서식 복사 · 셀 색 변경'): painted cells — saved per screen, not a review change (same ETag),
    and the 최종 검토 colours land on the same cells of the PDS Compare Excel."""
    monkeypatch.setenv("PID_DATA_DIR", str(tmp_path / "data"))
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from app.valve import api
    app = FastAPI()
    app.include_router(api.router)
    c = TestClient(app)
    pid = c.post("/api/valve/projects", json={"name": "PR MARK T"}).json()["id"]
    for name, data in ((f"{DN}_B.pdf", _pds(OLD, "B")), (f"{DN}_0.pdf", _pds(NEW, "0", extra=True))):
        j = c.post(f"/api/valve/projects/{pid}/upload", data={"kind": "process"}, files=[("files", (name, data, "application/pdf"))]).json()
        for _ in range(400):
            if c.get(f"/api/valve/jobs/{j['id']}").json()["status"] == "done":
                break
            time.sleep(0.05)
    for _ in range(400):
        if not api._WARMING and not api._WARM_QUEUE:
            break
        time.sleep(0.05)
    et = c.get(f"/api/valve/projects/{pid}/pds/review").headers["etag"]
    k = f"{DN}|77XV001|최종|Valve Size"
    r = c.put(f"/api/valve/projects/{pid}/pds/marks", json={"scope": "prv", "set": {k: {"bg": "ffff00", "fg": "C00000", "b": True},
                                                                               f"{DN}|77XV001|최종|Tag": {"bg": "zz"}}}).json()
    assert r == {"v": 1, "n": 1}                                                      # a bad colour is dropped
    assert c.get(f"/api/valve/projects/{pid}/pds/marks", params={"scope": "prv"}).json()["m"] == {k: {"bg": "FFFF00", "fg": "C00000", "b": 1}}
    assert c.get(f"/api/valve/projects/{pid}/pds/review", headers={"if-none-match": et}).status_code == 304
    assert c.get(f"/api/valve/projects/{pid}/pds/marks", params={"scope": "../x"}).status_code == 400
    ws = openpyxl.load_workbook(io.BytesIO(c.get(f"/api/valve/projects/{pid}/pds_review.xlsx").content)).worksheets[1]
    vs = next(cc for cc in range(1, ws.max_column + 1) if ws.cell(4, cc).value == "Valve Size")
    row = next(rr for rr in range(5, ws.max_row + 1) if ws.cell(rr, 10).value == "최종" and ws.cell(rr, 4).value == "77XV001")
    x = ws.cell(row, vs)
    assert x.fill.fgColor.rgb.endswith("FFFF00") and x.font.color.rgb.endswith("C00000") and x.font.b
    assert not ws.cell(row - 1, vs).fill.fgColor.rgb.endswith("FFFF00")
    c.put(f"/api/valve/projects/{pid}/pds/marks", json={"scope": "prv", "set": {k: None}})
    assert c.get(f"/api/valve/projects/{pid}/pds/marks").json()["m"] == {}


def test_the_file_itself_says_its_title_no_and_revision(tmp_path):
    """valve64 (user 2026-12-05: '지정하더라도 실제 파일 내의 TITLE NO., REVISION NO 를 확인하고 명확하게 구분'): the file
    content wins over its name, an ADVANCE COPY comment box is read, and a pair in the wrong order is an error (swap)."""
    from app.valve import pdsrev
    from app.valve.api import _first_pages
    def idt(data, name):
        with pymupdf.open(stream=data, filetype="pdf") as d:
            t, n = _first_pages(d)
        return pdsrev.ident(t, name, n)
    b = idt(_pds(OLD, "B"), f"{DN}_Rev.0.pdf")                                   # misnamed: the file says Rev.B
    assert (b["doc_no"], b["rev"], b["rev_src"], b["label"]) == (DN, "B", "바닥글", "Rev.B") and any("파일 이름 Rev.0" in w for w in b["warn"])
    z = idt(_pds(NEW, "0", extra=True), "scan.pdf")
    adv = idt(_with_missing(_pds(NEW, "0", extra=True), "ADVANCE COPY", as_annot=True), "scan2.pdf")
    assert z["label"] == "Rev.0" and adv["label"] == "Rev.0 Adv." and adv["adv_src"] == "파일 안" and z["rank"] < adv["rank"]
    assert [c["lvl"] for c in pdsrev.pair_check(b, None, z)] == ["warn"]                # only the misnamed file's note
    rv = pdsrev.pair_check(z, None, b)
    assert rv[0]["lvl"] == "err" and rv[0]["fix"] == "swap" and "거꾸로" in rv[0]["msg"]
    assert pdsrev.pair_check(z, None, dict(z, key="other"))[0]["msg"].startswith("같은 REV.")
    assert any(c["lvl"] == "err" for c in pdsrev.pair_check(b, adv, z))                # 중간 must sit between
    assert pdsrev.pair_check(b, z, adv)[0]["lvl"] in ("ok", "warn") and not any(c["lvl"] == "err" for c in pdsrev.pair_check(b, z, adv))
    other = dict(z, doc_no="777-98-PR-DTS-00099")
    assert any("TITLE NO. 다름" in c["msg"] for c in pdsrev.pair_check(b, None, other))
    assert pdsrev.rev_rank("C") < pdsrev.rev_rank("C0") < pdsrev.rev_rank("D") < pdsrev.rev_rank("0") < pdsrev.rev_rank("0", True) < pdsrev.rev_rank("1")


def test_set_refuses_a_pair_the_files_contradict_and_revcompare_colours(tmp_path, monkeypatch):
    monkeypatch.setenv("PID_DATA_DIR", str(tmp_path / "data"))
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from app.valve import api
    app = FastAPI()
    app.include_router(api.router)
    c = TestClient(app)
    pid = c.post("/api/valve/projects", json={"name": "PR CHK T"}).json()["id"]

    def up(name, data):
        j = c.post(f"/api/valve/projects/{pid}/upload", data={"kind": "process"}, files=[("files", (name, data, "application/pdf"))]).json()
        for _ in range(400):
            if c.get(f"/api/valve/jobs/{j['id']}").json()["status"] == "done":
                return j["ids"][0]
            time.sleep(0.05)
        raise AssertionError("job did not finish")
    ob = _pds(OLD, "B")
    a, b = up(f"{DN}_Rev.0.pdf", ob), up("new.pdf", _pds(NEW, "0", extra=True))   # the first one is misnamed
    pk = c.post(f"/api/valve/projects/{pid}/pds/peek", files=[("files", ("x.pdf", ob, "application/pdf"))]).json()["files"][0]
    assert pk["rev"] == "B" and pk["label"] == "Rev.B" and pk["id"] == a and pk["key"]
    ids = {x["id"]: x for x in c.get(f"/api/valve/projects/{pid}/pds/ident", params={"ids": f"{a},{b}"}).json()["files"]}
    assert ids[a]["rev"] == "B" and ids[b]["rev"] == "0"
    ck = c.post(f"/api/valve/projects/{pid}/pds/check", json={"pairs": [[ids[b], None, ids[a]]]}).json()["checks"][0]
    assert ck[0]["fix"] == "swap"
    r = c.put(f"/api/valve/projects/{pid}/pds/set", json={"pairs": [[b, 0, a]]})            # 이전 = Rev.0, 최신 = Rev.B: refused
    assert r.status_code == 409 and "거꾸로" in r.json()["error"]
    assert c.put(f"/api/valve/projects/{pid}/pds/set", json={"pairs": [[a, 0, b]]}).status_code == 200
    d = c.get(f"/api/valve/projects/{pid}/pds/review", params={"sel": "set"}).json()["documents"][0]
    assert d["revs"] == ["Rev.B", "", "Rev.0"] and d["idents"][0]["rev"] == "B" and not any(x["lvl"] == "err" for x in d["check"])
    # Rev. 비교 colours land on the same cells of the Rev. comparison Excel
    k = f"{DN}|77XV001|최신|Valve Size"
    c.put(f"/api/valve/projects/{pid}/pds/marks", json={"scope": "cmp", "set": {k: {"bg": "C6EFCE", "b": 1}}})
    ws = next(w for w in openpyxl.load_workbook(io.BytesIO(c.get(f"/api/valve/projects/{pid}/pds_revcompare.xlsx").content)).worksheets
              if w.cell(4, 3).value == "Tag")
    vs = next(cc for cc in range(1, ws.max_column + 1) if ws.cell(4, cc).value == "Valve Size")
    row = next(rr for rr in range(5, ws.max_row + 1) if ws.cell(rr, 3).value == "77XV001")
    assert ws.cell(row + 1, 6).value == "최신" and ws.cell(row + 1, vs).fill.fgColor.rgb.endswith("C6EFCE") and ws.cell(row + 1, vs).font.b
    assert not ws.cell(row, vs).fill.fgColor.rgb.endswith("C6EFCE")


def test_review_page_is_wired():
    from pathlib import Path
    js = Path("app/static/valve/pds.js").read_text(encoding="utf-8")
    assert "'prv'" in js and "pds_review.xlsx" in js and 'data-prxl="qty"' in js
    assert "['pin', '⇪', '비교 검토 준비']" in js and "pds/peek" in js and "data-drop" in js and "sel=set" in js and "review.iqy" in js and "data-pop" in js
    x = Path("app/static/valve/xgrid.js").read_text(encoding="utf-8")
    assert "openFilter" in x and "valuesOf" in x          # valve65: the grid's own filter
    assert "data-dropprev" in js and "data-swap" in js and "pds/check" in js and "data-ack" in js and "pchkrow" in js   # valve64
    assert "xgpaint" in x and "opt.marks" in x and "marksOf('prv')" in js and "marksOf('cmp')" in js      # valve63
    assert "pds/${path}" in js and "select.xsimsel" in js and "data-simok" in js and "onAction }" in js   # valve61
    assert "'prv'" in Path("app/static/valve/valve.js").read_text(encoding="utf-8")


def test_valve65_undo_filter_sort_delete_wiring():
    """valve65 (user 2026-12-05): Ctrl+Z after 확정 · 아님, a filter · sort on every grid column with a right-button menu,
    deleting a comparison (pair) and an input PDS, and the PDS 현황 cards."""
    from pathlib import Path
    root = Path(__file__).resolve().parents[1] / "app" / "static" / "valve"
    xg = (root / "xgrid.js").read_text(encoding="utf-8")
    js = (root / "pds.js").read_text(encoding="utf-8")
    for w in ("contextmenu", "xgmenu", "오름차순", "내림차순", "만 보기", "groupsOf", "valuesOf", "xgclr"):
        assert w in xg, w
    assert "opt.filter" not in xg.split("function XGrid")[1]          # the filter is the grid's own now, for every column
    for w in ("undoPush", "undoLast", "e.key !== 'z'", "dismiss: false", "data-delpair", "data-delpds", "data-deldoc",
              "data-delall", "data-delrev", "/restore", "pd2"):
        assert w in js, w
    assert "passF" not in js and "P.cf" not in js


def test_valve66_tone_follows_dashboard():
    """valve66 (user 2026-12-05: '세션 1-7 의 UI UX 톤앤매너 참조'): the shell's (dashboard homeTone) navy · accent tokens,
    and the grid keeps its Excel colours."""
    from pathlib import Path
    css = (Path(__file__).resolve().parents[1] / "app" / "static" / "valve" / "valve.css").read_text(encoding="utf-8")
    tone = css.split("valve66 · 톤 맞춤")[1]
    for w in ("--navy: #1c1a5e", "--blue: #4f4ce0", "--bg: #f3f4fb", "border-radius: 18px", "prefers-reduced-motion"):
        assert w in tone, w
    assert "table.xgt td" not in tone and ".xc" not in tone          # cell colours of the sheets are not touched


def test_valve67_rev_order_is_the_files_not_the_upload_order_and_old_new_list(tmp_path, monkeypatch):
    """valve67 (user 2026-12-09): Rev.0 uploaded BEFORE Rev.B — the comparison · Excel still take Rev.B as 이전 and Rev.0 as 최신;
    the project's Old / New tag list (entered before the review) makes those pairs 'Tag 변경' everywhere; a header whose
    'Sr' sits a few points above 'Tag Number' is still read."""
    monkeypatch.setenv("PID_DATA_DIR", str(tmp_path / "data"))
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from app.valve import api, process
    app = FastAPI()
    app.include_router(api.router)
    c = TestClient(app)
    pid = c.post("/api/valve/projects", json={"name": "REV ORDER T"}).json()["id"]

    def up(name, data):
        j = c.post(f"/api/valve/projects/{pid}/upload", data={"kind": "process"}, files=[("files", (name, data, "application/pdf"))]).json()
        for _ in range(400):
            if c.get(f"/api/valve/jobs/{j['id']}").json()["status"] == "done":
                return j["ids"][0]
            time.sleep(0.05)
        raise AssertionError("job did not finish")
    n = up("x_0_review.pdf", _pds(NEW, "0", extra=True))                 # the newer Rev. first …
    o = up("x_B.pdf", _pds(OLD, "B"))                                    # … the earlier Rev. after it
    assert o > n
    d = c.get(f"/api/valve/projects/{pid}/pds/summary").json()["documents"][0]
    assert [r["rev"] for r in d["revs"]] == ["0", "B"] and (d["compare"]["old_id"], d["compare"]["new_id"]) == (o, n)
    C = c.get(f"/api/valve/projects/{pid}/pds/compare", params={"doc_no": DN}).json()
    st = {i["tag"]: i["status"] for i in C["items"]}
    assert st["77XV104"] == "New" and st["77XV004"] == "Delete"         # Rev.B → Rev.0, not the other way round
    wb = openpyxl.load_workbook(io.BytesIO(c.get(f"/api/valve/projects/{pid}/pds_revcompare.xlsx").content))
    assert "Rev.B vs Rev.0" in str(wb.worksheets[1].cell(1, 1).value)
    # the 검토 세트 wins over any order (what the engineer matched)
    assert c.put(f"/api/valve/projects/{pid}/pds/set", json={"pairs": [[n, 0, o]], "force": True}).status_code == 200
    wb = openpyxl.load_workbook(io.BytesIO(c.get(f"/api/valve/projects/{pid}/pds_revcompare.xlsx").content))
    assert "Rev.0 vs Rev.B" in str(wb.worksheets[1].cell(1, 1).value)
    c.put(f"/api/valve/projects/{pid}/pds/set", json={"pairs": []})
    # Old / New list
    j = c.put(f"/api/valve/projects/{pid}/pds/renames", json={"items": [{"old": "77XV 004", "new": "77XV104"}, {"old": "77XV004", "new": "77XV-104"},
                                                                       {"old": "77ZZ900", "new": "77ZZ901"}, {"old": "", "new": "77XV1"}]}).json()
    rows = {r["new"]: r for r in j["items"]}
    assert len(j["items"]) == 2 and rows["77XV104"]["docs"] == [DN] and rows["77ZZ901"]["docs"] == [] and not rows["77ZZ901"]["has_new"]
    assert len(j["skipped"]) == 1
    C = c.get(f"/api/valve/projects/{pid}/pds/compare", params={"doc_no": DN}).json()
    t = next(i for i in C["items"] if i["tag"] == "77XV104")
    assert t["status"] == "Tag 변경" and t["old_tag"] == "77XV004" and not any(i["tag"] == "77XV004" and i["status"] == "Delete" for i in C["items"])
    R = c.get(f"/api/valve/projects/{pid}/pds/review").json()
    assert any(i["tag"] == "77XV104" and i["final"] == "Changed (Tag 변경)" for i in R["documents"][0]["items"])
    ws = openpyxl.load_workbook(io.BytesIO(c.get(f"/api/valve/projects/{pid}/pds_revcompare.xlsx").content)).worksheets[1]
    assert any(ws.cell(r, 2).value == "Tag 변경" and ws.cell(r, 4).value == "77XV004" for r in range(5, ws.max_row + 1))
    # ✕ on the row takes the pair off the list
    c.put(f"/api/valve/projects/{pid}/pds/links", json={"doc_no": DN, "new_tag": "77XV104", "old_tag": ""})
    assert [r["new"] for r in c.get(f"/api/valve/projects/{pid}/pds/renames").json()["items"]] == ["77ZZ901"]
    # 'Sr' a few points above 'Tag Number'
    f = tmp_path / "split.pdf"
    f.write_bytes(_pds(OLD, "B", sr_dy=-3.2))
    g = tmp_path / "same.pdf"
    g.write_bytes(_pds(OLD, "B"))
    assert process.read_process_data(str(f))["n_tags"] == process.read_process_data(str(g))["n_tags"] > 0
    js = open("app/static/valve/pds.js", encoding="utf-8").read()
    assert "pds/renames" in js and "data-rentext" in js and "renParse" in js

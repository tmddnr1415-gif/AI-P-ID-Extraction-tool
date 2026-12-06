import importlib.util, os, sys
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill, Border, Side
from openpyxl.utils import get_column_letter
d = os.path.dirname(os.path.abspath(__file__))
def _l(n):
    s = importlib.util.spec_from_file_location(n, os.path.join(d, n + ".py")); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
mods = {n: _l(n) for n in ["tq_data_a","tq_data_b","tq_data_c","tq_data_d","reg_a","reg_b","reg_c","reg_d","reg_e","reg_f","reg_g","reg_h","reg_i"]}
TQ = sum((mods[n].TQ for n in ["tq_data_a","tq_data_b","tq_data_c","tq_data_d"]), [])
REG = {}
for n in ["reg_a","reg_b","reg_c","reg_d","reg_e","reg_f","reg_g","reg_h","reg_i"]:
    for r in mods[n].REG: REG[r[0]] = list(r)
for n in ["reg_c","reg_d","reg_e","reg_f","reg_g","reg_i"]:
    for k, v in getattr(mods[n], "PATCH", {}).items():
        if v: REG[k][11], REG[k][12], REG[k][13] = v
missing = [k for k, r in REG.items() if r[13] is None]
assert not missing, missing
assert sorted(REG) == list(range(1, 89)), sorted(set(range(1,89)) - set(REG))
assert [t[0] for t in TQ] == list(range(1, 85))
H = mods["tq_data_d"].HEADER

thin = Side(style="thin", color="000000"); B = Border(left=thin, right=thin, top=thin, bottom=thin)
WR = Alignment(wrap_text=True, vertical="top"); CT = Alignment(wrap_text=True, vertical="center", horizontal="center")
HF = PatternFill("solid", fgColor="D9D9D9"); GREEN = PatternFill("solid", fgColor="92D050")
OPEN = PatternFill("solid", fgColor="FFC7CE"); CLOSED = PatternFill("solid", fgColor="C6EFCE")
BOLD = Font(bold=True)

wb = Workbook()
# ---------- Sheet 1: TQ log ----------
ws = wb.active; ws.title = "Clarification List (TQ)"
r = 1
ws.cell(r, 1, H["Title"]).font = Font(bold=True, size=14); r += 1
for k in ["Company","Project","Location","Contract No.","MR No.","VENDOR NAME","QUOTATION NO.","Last updated"]:
    ws.cell(r, 1, k).font = BOLD; ws.cell(r, 2, H[k]); ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6); r += 1
r += 1
hdr = ["Item No.", "Reference (Spec / Section)", "Status", "Party", "Date", "Query / Reply"]
for c, h in enumerate(hdr, 1):
    x = ws.cell(r, c, h); x.font = BOLD; x.fill = HF; x.alignment = CT; x.border = B
ws.freeze_panes = ws.cell(r + 1, 1); hr = r; r += 1
for no, ref, st, ex in TQ:
    r0 = r
    for party, date, txt in ex:
        for c, v in enumerate([no, ref, st, party, date, txt], 1):
            x = ws.cell(r, c, v if c > 3 else None if r != r0 else v); x.alignment = WR if c in (2, 6) else CT; x.border = B
        if party.startswith("Vendor"): ws.cell(r, 6).fill = PatternFill("solid", fgColor="EBF1DE")
        r += 1
    for c in (1, 2, 3):
        if r - 1 > r0: ws.merge_cells(start_row=r0, start_column=c, end_row=r - 1, end_column=c)
    if st: ws.cell(r0, 3).fill = OPEN if st == "Open" else CLOSED
ws.auto_filter.ref = f"A{hr}:F{r-1}"
for c, w in enumerate([8, 30, 10, 16, 11, 110], 1): ws.column_dimensions[get_column_letter(c)].width = w

# ---------- Sheet 2: Register ----------
ws2 = wb.create_sheet("Clar-Dev Register")
ws2.cell(1, 1, "Clarification / Deviation Register – Baker Hughes (Bently Nevada) MMS  |  CO2S-SSG-IN-TBE-00003_0001 Rev.A").font = Font(bold=True, size=13)
cols = ["Item No.", "Specification Document Number", "Paragraph / Section Number", "Page", "Description", "Category", "Bidder Position", "Priority",
        "Clarification / Deviation Statement", "Clarification Update on 18th Nov 2026", "Technical / Commercial Impact",
        "Company / EPC Response Dtd. 17.11.2026", "Company / EPC Response Dtd. 01.12.2026", "Final Disposition", "Owner", "Due Date"]
for c, h in enumerate(cols, 1):
    x = ws2.cell(3, c, h); x.font = BOLD; x.fill = HF; x.alignment = CT; x.border = B
ws2.freeze_panes = "E4"
for i, k in enumerate(range(1, 89)):
    row = REG[k] + ["", ""]
    rr = 4 + i
    for c, v in enumerate(row, 1):
        x = ws2.cell(rr, c, v); x.border = B
        x.alignment = CT if c in (1, 2, 3, 4, 6, 7, 8, 14) else WR
    if row[9]: ws2.cell(rr, 10).fill = GREEN
    ws2.cell(rr, 14).fill = OPEN if row[13] == "Open" else CLOSED
ws2.auto_filter.ref = f"A3:P{3+88}"
for c, w in enumerate([7, 20, 11, 6, 80, 13, 14, 8, 50, 50, 12, 55, 40, 11, 8, 9], 1): ws2.column_dimensions[get_column_letter(c)].width = w

# ---------- Sheet 3: Summary ----------
ws3 = wb.create_sheet("Summary")
ws3.append(["구분", "Total", "Open", "Closed"])
tqo = sum(1 for t in TQ if t[2] == "Open"); tqc = sum(1 for t in TQ if t[2] == "Closed")
rgo = sum(1 for r in REG.values() if r[13] == "Open"); rgc = sum(1 for r in REG.values() if r[13] == "Closed")
ws3.append(["Clarification List (TQ 1~84)", len(TQ), tqo, tqc])
ws3.append(["Clarification/Deviation Register (1~88)", 88, rgo, rgc])
ws3.append([])
ws3.append(["01-Dec-26 EPC 'BN response not acceptable' 항목 (Register)"])
for k in range(1, 89):
    if "not accept" in (REG[k][12] or "").lower(): ws3.append([f"Item {k}", REG[k][1], REG[k][2], REG[k][12]])
ws3.append([])
ws3.append(["비고"]); 
for t in ["• 사진 49장(PDF p.20~39) 판독 기준. 저해상도/잘린 부분은 '(사진에서 잘림)' 등으로 표기.",
          "• TQ 83·84는 원본상 빈 항목, Register 71은 Description 행 사진 누락.",
          "• TQ 상태 공란 항목(32·33 등)은 원본 Status 기재값 그대로 반영."]:
    ws3.append([t])
for c in "ABCD": 
    for x in ws3[c]: x.alignment = Alignment(wrap_text=True, vertical="top")
for c in ws3[1]: c.font = BOLD; c.fill = HF
ws3.column_dimensions["A"].width = 45; ws3.column_dimensions["B"].width = 22; ws3.column_dimensions["C"].width = 10; ws3.column_dimensions["D"].width = 80

out = os.path.join(d, "CO2S-SSG-IN-TBE-00003_MMS_Clarification_Register.xlsx")
wb.save(out); print(out, "TQ", len(TQ), tqo, tqc, "REG", rgo, rgc)

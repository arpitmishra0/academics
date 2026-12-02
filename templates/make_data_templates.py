"""Build templates/Institute_Data_Templates.xlsx: the workbook the institute fills in with its real data.

One sheet per kind of record, with the same fields the app uses, dropdowns, and check columns that warn while
it is being filled (unknown IDs, duplicates, a batch's weekly plan not fitting its time window, a teacher's load).
Run: python templates/make_data_templates.py
"""
import pathlib
from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

OUT = pathlib.Path(__file__).resolve().parent / "Institute_Data_Templates.xlsx"
NAVY, RED = "0D2A62", "CB3438"
F = "Arial"
HEAD = Font(name=F, bold=True, color="FFFFFF", size=10)
HFILL = PatternFill("solid", fgColor=NAVY)
FILL_IN = PatternFill("solid", fgColor="FFF6D5")      # cells to fill
FILL_CHK = PatternFill("solid", fgColor="EEF0F4")     # check columns (formulas, do not edit)
EX = Font(name=F, italic=True, color="6B7280", size=10)
BODY = Font(name=F, size=10)
CHK = Font(name=F, size=9, color="B42318")
THIN = Side(style="thin", color="DDE2EC")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(wrap_text=True, vertical="top")

wb = Workbook()


def sheet(title, cols, examples, rows, checks=(), note=""):
    """cols: [(header, width, comment)], examples: list of example rows, rows: how many rows to prepare,
    checks: [(header, width, formula_template_with_{r})] added after the input columns."""
    ws = wb.create_sheet(title)
    ws.sheet_view.showGridLines = False
    ws["A1"] = note
    ws["A1"].font = Font(name=F, size=10, color="5B6476", italic=True)
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(cols) + len(checks))
    ws.row_dimensions[1].height = 30
    ws["A1"].alignment = WRAP
    for i, (h, w, c) in enumerate(list(cols) + [(h, w, None) for h, w, _ in checks], 1):
        cell = ws.cell(row=2, column=i, value=h)
        cell.font, cell.fill, cell.alignment, cell.border = HEAD, HFILL if i <= len(cols) else PatternFill("solid", fgColor="5B6476"), WRAP, BOX
        ws.column_dimensions[get_column_letter(i)].width = w
        if c:
            cell.comment = Comment(c, "Template")
    ws.row_dimensions[2].height = 32
    last = 2 + rows
    for r in range(3, last + 1):
        for i in range(1, len(cols) + 1):
            cell = ws.cell(row=r, column=i)
            cell.fill, cell.border, cell.font = FILL_IN, BOX, BODY
        for j, (_, _, fml) in enumerate(checks, len(cols) + 1):
            cell = ws.cell(row=r, column=j, value=fml.format(r=r))
            cell.fill, cell.border, cell.font = FILL_CHK, BOX, CHK
    for k, ex in enumerate(examples):
        for i, v in enumerate(ex, 1):
            cell = ws.cell(row=3 + k, column=i, value=v)
            cell.font = EX
    ws.freeze_panes = "B3"
    return ws, last


def dv_list(ws, rng, formula, prompt=None, strict=True):
    dv = DataValidation(type="list", formula1=formula, allow_blank=True, showErrorMessage=strict)
    dv.error = "Pick a value from the list (or add it on its own sheet first)."
    if prompt:
        dv.prompt, dv.showInputMessage = prompt, True
    ws.add_data_validation(dv)
    dv.add(rng)


# ---------------------------------------------------------------- Read me
rd = wb.active
rd.title = "Read me"
rd.sheet_view.showGridLines = False
rd.column_dimensions["A"].width = 4
rd.column_dimensions["B"].width = 30
rd.column_dimensions["C"].width = 92
lines = [
    ("title", "Institute data for the academics app"),
    ("text", "Fill these sheets once for the term. Keep the sheet names and column headings as they are, so the data can be loaded into the app without retyping."),
    ("gap", ""),
    ("head", "How to fill"),
    ("row", "Light yellow cells", "Type your data here. One row per record."),
    ("row", "Grey italic rows", "Examples showing the format (from the demo). Type over them or delete them."),
    ("row", "Grey 'Check' columns", "Formulas that warn while you type (for example an unknown batch, or a week that does not fit). Do not edit them. Empty = OK."),
    ("row", "Dropdowns", "Class, course, centre, batch, teacher, relation and yes/no cells offer a list."),
    ("row", "Notes on headings", "Hover over a heading with a small red corner for help."),
    ("gap", ""),
    ("head", "Order to fill"),
    ("row", "1  Days & periods", "Teaching days and the period times (same for every centre)."),
    ("row", "2  Centres & rooms", "Each centre, and each room with its seats."),
    ("row", "3  Travel", "Minutes between centres, normal and peak hours."),
    ("row", "4  Teachers", "Each teacher: subjects, centres, daily limit, transport, fixed unavailable times."),
    ("row", "5  Batches", "Each batch: class, course, centre, the periods it may have lectures in, students."),
    ("row", "6  Weekly plan", "For each batch, each subject: lectures a week and the teacher."),
    ("row", "7  Combined classes", "Only if two or more batches sit together for a subject (one lecture, one room)."),
    ("row", "8  Students", "Each student with date of birth and one or two parents. The roll number can be left empty (the app makes it)."),
    ("row", "9  Questions", "The institute's answers to the open questions."),
    ("gap", ""),
    ("head", "Rules that matter"),
    ("row", "IDs", "Short codes, no spaces: centre ALK, batch XI-JA, teacher T1. Each ID once only. Other sheets use these IDs."),
    ("row", "Lists in one cell", "Separate with commas: subjects 'Physics, Chemistry'; centres 'ALK, VAS'; periods 'P4, P5, P6'."),
    ("row", "Unavailable times", "Day-Period, separated by commas: 'Wed-P4, Wed-P5'. Leave empty if always available."),
    ("row", "Dates", "Date of birth as a date (DD-MM-YYYY). It becomes the student's first password (DDMMYYYY)."),
    ("row", "Mobiles", "10 digits, no +91 or spaces. A parent with two children uses the same mobile on both: one login shows both."),
    ("row", "Privacy", "This file holds students' and parents' personal data. Share it only with the person setting up the app, and delete copies after the import."),
]
r = 2
for kind, a, *rest in lines:
    if kind == "title":
        rd.cell(row=r, column=2, value=a).font = Font(name=F, bold=True, size=16, color=NAVY)
    elif kind == "text":
        rd.cell(row=r, column=2, value=a).font = Font(name=F, size=10, color="5B6476")
        rd.merge_cells(start_row=r, start_column=2, end_row=r, end_column=3)
    elif kind == "head":
        rd.cell(row=r, column=2, value=a).font = Font(name=F, bold=True, size=11, color=RED)
    elif kind == "row":
        rd.cell(row=r, column=2, value=a).font = Font(name=F, bold=True, size=10)
        c = rd.cell(row=r, column=3, value=rest[0])
        c.font, c.alignment = BODY, WRAP
        if a == "Light yellow cells":
            rd.cell(row=r, column=2).fill = FILL_IN
        if a == "Grey 'Check' columns":
            rd.cell(row=r, column=2).fill = FILL_CHK
    r += 1

# ---------------------------------------------------------------- Lists (hidden helper)
ls = wb.create_sheet("Lists")
lists = {"A": ("Class", ["6", "7", "8", "9", "10", "11", "12", "Dropper"]),
         "B": ("Course", ["JEE", "NEET", "Foundation", "Board", "Olympiad"]),
         "C": ("Yes/No", ["Yes", "No"]),
         "D": ("Transport", ["Own", "Public"]),
         "E": ("Relation", ["Mother", "Father", "Guardian"]),
         "F": ("Day", ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"])}
for col, (h, vals) in lists.items():
    ls[f"{col}1"] = h
    for i, v in enumerate(vals, 2):
        ls[f"{col}{i}"] = v
ls.sheet_state = "hidden"

# ---------------------------------------------------------------- 1 Days & periods
dp = wb.create_sheet("Days & periods")
dp.sheet_view.showGridLines = False
dp["A1"] = "Teaching days: Yes/No. Periods: name (P1, P2 …), start and end time (24-hour). The same periods apply at every centre."
dp["A1"].font = Font(name=F, size=10, color="5B6476", italic=True)
dp.merge_cells("A1:F1")
for c, (h, w) in enumerate([("Day", 10), ("Teaching day?", 14)], 1):
    x = dp.cell(row=2, column=c, value=h); x.font, x.fill, x.border = HEAD, HFILL, BOX
    dp.column_dimensions[get_column_letter(c)].width = w
for i, (d, y) in enumerate([("Mon", "Yes"), ("Tue", "Yes"), ("Wed", "Yes"), ("Thu", "Yes"), ("Fri", "Yes"), ("Sat", "Yes"), ("Sun", "No")], 3):
    dp.cell(row=i, column=1, value=d).font = Font(name=F, bold=True, size=10)
    x = dp.cell(row=i, column=2, value=y); x.fill, x.font, x.border = FILL_IN, BODY, BOX
dv_list(dp, "B3:B9", "=Lists!$C$2:$C$3")
for c, (h, w) in enumerate([("Period", 10), ("Start (HH:MM)", 14), ("End (HH:MM)", 14), ("Check", 34)], 4):
    x = dp.cell(row=2, column=c, value=h); x.font, x.border = HEAD, BOX
    x.fill = HFILL if c < 7 else PatternFill("solid", fgColor="5B6476")
    dp.column_dimensions[get_column_letter(c)].width = w
periods = [("P1", "07:30", "09:00"), ("P2", "09:15", "10:45"), ("P3", "11:00", "12:30"), ("P4", "15:00", "16:30"), ("P5", "16:45", "18:15"), ("P6", "18:30", "20:00")]
for i in range(3, 15):
    for c in range(4, 7):
        x = dp.cell(row=i, column=c); x.fill, x.font, x.border = FILL_IN, BODY, BOX
        x.number_format = "@"
    p = periods[i - 3] if i - 3 < len(periods) else None
    if p:
        for c, v in enumerate(p, 4):
            dp.cell(row=i, column=c, value=v).font = EX
    x = dp.cell(row=i, column=7, value=f'=IF(D{i}="","",IF(OR(LEN(E{i})<>5,LEN(F{i})<>5),"Times as HH:MM, e.g. 07:30",IF(F{i}<=E{i},"End must be after start",IF(AND(ROW()>3,E{i}<F{i - 1}),"Starts before the previous period ends",""))))')
    x.fill, x.font, x.border = FILL_CHK, CHK, BOX
dp.freeze_panes = "A3"

# ---------------------------------------------------------------- 2 Centres & rooms
ce, ce_last = sheet("Centres", [("Centre ID", 11, "Short code, e.g. ALK. Used on every other sheet."), ("Centre name", 22, None), ("City", 14, "Centres in the same city get 30/45 min travel by default; other cities 75/100.")],
                    [["ALK", "Alkapuri", "Vadodara"], ["VAS", "Vasna", "Vadodara"], ["AND", "Anand", "Anand"]], 20,
                    [("Check", 30, '=IF(A{r}="","",IF(COUNTIF($A$3:$A$22,A{r})>1,"Centre ID used twice",IF(COUNTIF(Rooms!$A$3:$A$202,A{r})=0,"No rooms on the Rooms sheet","")))')],
                    "One row per centre.")
ro, ro_last = sheet("Rooms", [("Centre ID", 11, None), ("Room name", 18, None), ("Seats", 9, "How many students fit. Each class gets a room big enough for its students.")],
                    [["ALK", "Room 1", 45], ["ALK", "Hall", 90], ["VAS", "Room A", 50], ["AND", "Room 1", 40]], 200,
                    [("Check", 30, '=IF(A{r}="","",IF(COUNTIF(Centres!$A$3:$A$22,A{r})=0,"Centre ID not on the Centres sheet",IF(NOT(ISNUMBER(C{r})),"Seats must be a number","")))')],
                    "One row per room. Every centre needs at least one room.")
dv_list(ro, f"A3:A{ro_last}", "=Centres!$A$3:$A$22")

# ---------------------------------------------------------------- 3 Travel
tr, tr_last = sheet("Travel", [("From centre", 12, None), ("To centre", 12, None), ("Normal minutes", 12, "Door to door between the two centres outside peak hours."), ("Peak minutes", 12, "During peak hours (set in the app: 17:00–20:00 by default).")],
                    [["ALK", "VAS", 30, 45], ["ALK", "AND", 75, 100]], 30,
                    [("Check", 30, '=IF(A{r}="","",IF(OR(COUNTIF(Centres!$A$3:$A$22,A{r})=0,COUNTIF(Centres!$A$3:$A$22,B{r})=0),"Unknown centre ID",IF(A{r}=B{r},"Same centre twice",IF(D{r}<C{r},"Peak is usually longer than normal",""))))')],
                    "One row per pair of centres (one direction is enough). Pairs left out get the default times.")
dv_list(tr, f"A3:B{tr_last}", "=Centres!$A$3:$A$22")

# ---------------------------------------------------------------- 4 Teachers
te, te_last = sheet("Teachers", [("Teacher ID", 11, "Short code, e.g. T1. Becomes the login TCH001."), ("Name", 20, None), ("Mobile", 13, "10 digits"),
                                 ("Subjects", 22, "Comma separated, e.g. Physics, Chemistry"), ("Centres", 16, "Centre IDs, comma separated, e.g. ALK, VAS"),
                                 ("Max lectures a day", 11, "The most lectures this teacher takes in one day"), ("Transport", 11, "Own or Public (public adds extra travel minutes)"),
                                 ("Unavailable times", 26, "Fixed times every week, e.g. Wed-P4, Wed-P5 (school duty). Leave empty if always free.")],
                    [["T1", "R. Rao", "9800000001", "Physics", "ALK, VAS", 3, "Own", ""], ["T3", "S. Shah", "9800000003", "Chemistry", "ALK, VAS", 3, "Own", "Wed-P4, Wed-P5, Wed-P6"]], 150,
                    [("Lectures a week (from Weekly plan)", 14, "=IF(A{r}=\"\",\"\",SUMIF('Weekly plan'!$D$3:$D$1002,A{r},'Weekly plan'!$C$3:$C$1002)+SUMIF('Combined classes'!$F$3:$F$52,A{r},'Combined classes'!$E$3:$E$52))"),
                     ("Check", 34, "=IF(A{r}=\"\",\"\",IF(COUNTIF($A$3:$A$152,A{r})>1,\"Teacher ID used twice\",IF(AND(C{r}<>\"\",LEN(C{r})<>10),\"Mobile must be 10 digits\",IF(I{r}>F{r}*COUNTIF('Days & periods'!$B$3:$B$9,\"Yes\"),\"More lectures a week than days × daily limit\",\"\"))))")],
                    "One row per teacher.")
dv_list(te, f"G3:G{te_last}", "=Lists!$D$2:$D$3")
for rr in range(3, te_last + 1):
    te.cell(row=rr, column=3).number_format = "@"

# ---------------------------------------------------------------- 5 Batches
ba, ba_last = sheet("Batches", [("Batch ID", 11, "Short code, e.g. XI-JA. Used on Weekly plan and Students."), ("Batch name", 18, None), ("Class", 9, None), ("Course", 11, None),
                                ("Centre ID", 10, None), ("Periods allowed", 15, "The periods this batch can have lectures in, e.g. P4, P5, P6 (school students: evening only)"),
                                ("Students (about)", 10, "How many students, for the room size"),
                                ("Days", 9, "MWF = Mon, Wed, Fri only; TTS = Tue, Thu, Sat only; blank = every teaching day")],
                    [["XI-JA", "XI JEE A", "11", "JEE", "ALK", "P4, P5, P6", 40, "MWF"], ["XI-JB", "XI JEE B", "11", "JEE", "ALK", "P4, P5, P6", 38, "TTS"]], 150,
                    [("Lectures a week", 10, "=IF(A{r}=\"\",\"\",SUMIF('Weekly plan'!$A$3:$A$1002,A{r},'Weekly plan'!$C$3:$C$1002))"),
                     ("Slots in the week", 10, "=IF(A{r}=\"\",\"\",IF(F{r}=\"\",0,LEN(F{r})-LEN(SUBSTITUTE(F{r},\",\",\"\"))+1)*IF(OR(H{r}=\"MWF\",H{r}=\"TTS\"),3,COUNTIF('Days & periods'!$B$3:$B$9,\"Yes\")))"),
                     ("Check", 36, "=IF(A{r}=\"\",\"\",IF(COUNTIF($A$3:$A$152,A{r})>1,\"Batch ID used twice\",IF(COUNTIF(Centres!$A$3:$A$22,E{r})=0,\"Centre ID not on the Centres sheet\",IF(AND(H{r}<>\"\",H{r}<>\"MWF\",H{r}<>\"TTS\"),\"Days: write MWF, TTS or leave blank\",IF(I{r}=0,\"No weekly plan yet\",IF(I{r}>J{r},\"More lectures than slots: widen the periods or choose every day\",\"\"))))))")],
                    "One row per batch.")
dv_list(ba, f"H3:H{ba_last}", '"MWF,TTS"')
dv_list(ba, f"C3:C{ba_last}", "=Lists!$A$2:$A$9")
dv_list(ba, f"D3:D{ba_last}", "=Lists!$B$2:$B$6")
dv_list(ba, f"E3:E{ba_last}", "=Centres!$A$3:$A$22")
for rr in range(3, ba_last + 1):
    ba.cell(row=rr, column=3).number_format = "@"

# ---------------------------------------------------------------- 6 Weekly plan
wp, wp_last = sheet("Weekly plan", [("Batch ID", 11, None), ("Subject", 14, None), ("Lectures a week", 10, None), ("Teacher ID", 11, "The teacher who always teaches this subject to this batch")],
                    [["XI-JA", "Physics", 4, "T1"], ["XI-JA", "Chemistry", 4, "T3"], ["XI-JB", "Physics", 3, "T1"]], 1000,
                    [("Check", 40, "=IF(A{r}=\"\",\"\",IF(COUNTIF(Batches!$A$3:$A$152,A{r})=0,\"Batch ID not on the Batches sheet\",IF(COUNTIF(Teachers!$A$3:$A$152,D{r})=0,\"Teacher ID not on the Teachers sheet\","
                      "IF(ISERROR(SEARCH(B{r},INDEX(Teachers!$D$3:$D$152,MATCH(D{r},Teachers!$A$3:$A$152,0)))),\"This teacher does not teach this subject\","
                      "IF(ISERROR(SEARCH(INDEX(Batches!$E$3:$E$152,MATCH(A{r},Batches!$A$3:$A$152,0)),INDEX(Teachers!$E$3:$E$152,MATCH(D{r},Teachers!$A$3:$A$152,0)))),\"This teacher does not go to the batch's centre\","
                      "IF(COUNTIFS($A$3:$A$1002,A{r},$B$3:$B$1002,B{r})>1,\"Subject listed twice for this batch\",\"\"))))))")],
                    "One row per batch and subject.")
dv_list(wp, f"A3:A{wp_last}", "=Batches!$A$3:$A$152")
dv_list(wp, f"D3:D{wp_last}", "=Teachers!$A$3:$A$152")

# ---------------------------------------------------------------- 7 Combined classes
cc, cc_last = sheet("Combined classes", [("ID", 8, None), ("Name", 24, None), ("Batch IDs", 18, "Two or more batches at the same centre, comma separated"), ("Subject", 13, None),
                                         ("Lectures a week", 10, "Together. Keep the rest of the subject's lectures on the Weekly plan."), ("Teacher ID", 11, None)],
                    [["C1", "XI JEE A + B · Physics", "XI-JA, XI-JB", "Physics", 1, "T1"]], 50,
                    [("Check", 32, "=IF(A{r}=\"\",\"\",IF(COUNTIF($A$3:$A$52,A{r})>1,\"ID used twice\",IF(COUNTIF(Teachers!$A$3:$A$152,F{r})=0,\"Teacher ID not on the Teachers sheet\",IF(ISERROR(SEARCH(\",\",C{r})),\"List at least two batches\",\"\"))))")],
                    "Optional. Two or more batches that sit together for a subject: one lecture, one room for all of them.")
dv_list(cc, f"F3:F{cc_last}", "=Teachers!$A$3:$A$152")

# ---------------------------------------------------------------- 8 Students
st, st_last = sheet("Students", [("Roll number", 13, "Leave empty: the app gives one (e.g. ALK26-0007). Fill only if the institute already has roll numbers."),
                                 ("Student name", 20, None), ("Batch ID", 10, None), ("Date of birth", 12, "DD-MM-YYYY. It is the first password (DDMMYYYY)."),
                                 ("School", 18, None), ("Student mobile", 13, "Optional, 10 digits"),
                                 ("Parent 1 name", 18, None), ("Parent 1 relation", 11, None), ("Parent 1 mobile", 13, "10 digits. Their login."),
                                 ("Parent 2 name", 18, None), ("Parent 2 relation", 11, None), ("Parent 2 mobile", 13, "Optional")],
                    [["", "Aarav M.", "XI-JA", None, "Navrachana School", "", "Mrs. Mehta", "Mother", "9824000101", "", "", ""]], 5000,
                    [("Check", 36, "=IF(B{r}=\"\",\"\",IF(COUNTIF(Batches!$A$3:$A$152,C{r})=0,\"Batch ID not on the Batches sheet\",IF(NOT(ISNUMBER(D{r})),\"Date of birth missing or not a date\","
                      "IF(I{r}=\"\",\"No parent mobile: no parent login\",IF(LEN(I{r})<>10,\"Parent 1 mobile must be 10 digits\",IF(AND(L{r}<>\"\",LEN(L{r})<>10),\"Parent 2 mobile must be 10 digits\",IF(AND(A{r}<>\"\",COUNTIF($A$3:$A$5002,A{r})>1),\"Roll number used twice\",\"\")))))))")],
                    "One row per student. Up to 5,000 rows are ready. A parent with two children: same mobile on both rows.")
import datetime as _dt
st.cell(row=3, column=4, value=_dt.date(2009, 3, 14)).font = EX
dv_list(st, f"C3:C{st_last}", "=Batches!$A$3:$A$152")
dv_list(st, f"H3:H{st_last}", "=Lists!$E$2:$E$4")
dv_list(st, f"K3:K{st_last}", "=Lists!$E$2:$E$4")
dvd = DataValidation(type="date", operator="between", formula1="DATE(1990,1,1)", formula2="DATE(2025,12,31)", allow_blank=True, showErrorMessage=True)
dvd.error = "Type the date of birth as DD-MM-YYYY."
st.add_data_validation(dvd); dvd.add(f"D3:D{st_last}")
for rr in range(3, st_last + 1):
    st.cell(row=rr, column=4).number_format = "DD-MM-YYYY"
    for c in (1, 6, 9, 12):
        st.cell(row=rr, column=c).number_format = "@"

# ---------------------------------------------------------------- 9 Questions
qs = wb.create_sheet("Questions")
qs.sheet_view.showGridLines = False
qs.column_dimensions["A"].width = 4; qs.column_dimensions["B"].width = 62; qs.column_dimensions["C"].width = 60
for c, h in ((2, "Question"), (3, "Institute's answer")):
    x = qs.cell(row=2, column=c, value=h); x.font, x.fill, x.border = HEAD, HFILL, BOX
qs["B1"] = "Answers decide some settings in the app. Short answers are fine."
qs["B1"].font = Font(name=F, size=10, color="5B6476", italic=True)
questions = [
    "Are period times, breaks and teaching days the same at every centre?",
    "Which batches are school students (evening only) and which can take morning lectures?",
    "Teachers' daily and weekly maximum lectures; who has fixed school or college duty, and when?",
    "Leave: notice periods, who approves which reason, and are leave balances tracked today?",
    "For each subject and centre, who is the backup (substitute) teacher?",
    "Is an online lecture acceptable as a fallback? For which batches?",
    "Is the weekly timetable the same every week of the term, or built week by week?",
    "How much notice do parents expect for a moved or cancelled lecture?",
    "Who at each centre owns the data and the timetable (the coordinator)? Name and mobile.",
    "Should parents see their ward's homework tracker (read only), or keep it private to the student?",
    "Should parents and students see the batch rank, or only marks and averages?",
    "Holidays for this term (dates), and planned test days.",
]
for i, q in enumerate(questions, 3):
    qs.cell(row=i, column=1, value=i - 2).font = BODY
    x = qs.cell(row=i, column=2, value=q); x.font, x.alignment, x.border = BODY, WRAP, BOX
    y = qs.cell(row=i, column=3); y.fill, y.alignment, y.border, y.font = FILL_IN, WRAP, BOX, BODY
    qs.row_dimensions[i].height = 34

# ---------------------------------------------------------------- red marks on rows with a warning
for ws, col, last in ((ce, "D", ce_last), (ro, "D", ro_last), (tr, "E", tr_last), (te, "J", te_last), (ba, "K", ba_last), (wp, "E", wp_last), (cc, "G", cc_last), (st, "M", st_last)):
    ws.conditional_formatting.add(f"{col}3:{col}{last}", FormulaRule(formula=[f'LEN({col}3)>0'], fill=PatternFill("solid", fgColor="FDE2E3")))
dp.conditional_formatting.add("G3:G14", FormulaRule(formula=['LEN(G3)>0'], fill=PatternFill("solid", fgColor="FDE2E3")))

order = ["Read me", "Days & periods", "Centres", "Rooms", "Travel", "Teachers", "Batches", "Weekly plan", "Combined classes", "Students", "Questions", "Lists"]
wb._sheets = [wb[n] for n in order]
for ws in wb.worksheets:
    ws.sheet_properties.tabColor = NAVY if ws.title not in ("Read me", "Questions") else RED
wb.active = 0
wb.save(OUT)
print("Saved", OUT)

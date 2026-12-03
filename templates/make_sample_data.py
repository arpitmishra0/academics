"""Sample institute workbook for testing at scale: templates/Institute_Data_Sample_20_batches.xlsx

4 centres, 20 batches (5 per centre: XI JEE, XII JEE, XI NEET, XII NEET, X Foundation), 40-60 students in each
(about 1,000), 24 teachers (6 per centre) and every batch's weekly plan, sized so a timetable fits the evening
periods. Import it on the app's Data tab (Super Admin). All names, dates of birth and mobile numbers are made up.

    python templates/make_sample_data.py
"""
import pathlib, random
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill

OUT = pathlib.Path(__file__).resolve().parent / "Institute_Data_Sample_20_batches.xlsx"
rnd = random.Random(2026)

PERIODS = [("P1", "07:00", "08:30"), ("P2", "08:40", "10:10"), ("P3", "10:20", "11:50"),
           ("P4", "15:00", "16:30"), ("P5", "16:45", "18:15"), ("P6", "18:25", "19:55")]
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
CENTRES = [("ALK", "Alkapuri", "Vadodara"), ("VAS", "Vasna", "Vadodara"), ("MAN", "Manjalpur", "Vadodara"), ("AND", "Anand", "Anand")]
TRAVEL = [("ALK", "VAS", 30, 45), ("ALK", "MAN", 25, 40), ("VAS", "MAN", 20, 35), ("ALK", "AND", 60, 80), ("VAS", "AND", 65, 85), ("MAN", "AND", 60, 80)]
# batch kind: (id suffix, name, class, course, weekly plan [(subject, lectures, teacher role)])
# classes are on alternate days only (Arpit 2026-12-03): each kind meets Mon-Wed-Fri or Tue-Thu-Sat; Sunday = holiday or test
DAYS_OF = {"11J": "MWF", "12J": "TTS", "11N": "MWF", "12N": "TTS", "10F": "TTS"}
KINDS = [("11J", "XI JEE", "11", "JEE", [("Physics", 3, "PJ"), ("Chemistry", 3, "CJ"), ("Maths", 3, "M")]),
         ("12J", "XII JEE", "12", "JEE", [("Physics", 3, "PJ"), ("Chemistry", 3, "CJ"), ("Maths", 3, "M")]),
         ("11N", "XI NEET", "11", "NEET", [("Physics", 3, "PN"), ("Chemistry", 3, "CN"), ("Biology", 3, "B")]),
         ("12N", "XII NEET", "12", "NEET", [("Physics", 3, "PN"), ("Chemistry", 3, "CN"), ("Biology", 3, "B")]),
         ("10F", "X Foundation", "10", "Foundation", [("Maths", 3, "M"), ("Science", 3, "B")])]
ROLES = {"PJ": ["Physics"], "PN": ["Physics"], "CJ": ["Chemistry"], "CN": ["Chemistry"], "M": ["Maths"], "B": ["Biology", "Science"]}
FIRST_M = "Aarav Vivaan Aditya Arjun Reyansh Krish Ishaan Shaurya Atharv Kabir Dhruv Rudra Vihaan Ayaan Harsh Parth Yash Om Dev Neel Jay Meet Het Rushil Tirth".split()
FIRST_F = "Diya Ananya Saanvi Aadhya Myra Kiara Riya Ira Navya Pari Anika Meera Kavya Jiya Prisha Khushi Hetvi Krisha Nidhi Siya Tanvi Vidhi Zara Isha Mahi".split()
LAST = "Patel Shah Mehta Desai Joshi Trivedi Pandya Bhatt Vyas Parikh Modi Thakkar Chauhan Rathod Solanki Dave Raval Mistry Soni Gandhi Amin Kapadia Jani Dalal Brahmbhatt".split()
SCHOOLS = ["Navrachana School", "Bright Day School", "Delhi Public School", "Ambe School", "Vibgyor High", "Podar International", "Kendriya Vidyalaya", "St. Xavier's"]
TFIRST = "Rakesh Nilesh Hemant Pooja Jignesh Kalpesh Bhavna Mehul Snehal Tushar Rupal Paresh Hiral Ketan Dipti Chirag Manish Nirav Sejal Vishal Amit Kinjal Mitesh Payal".split()
BIRTH = {"10": 2011, "11": 2010, "12": 2009}

def sheet(wb, title, note, head, rows):
    ws = wb.create_sheet(title)
    ws.append([note]); ws.append(head); [ws.append(r) for r in rows]
    ws["A1"].font = Font(italic=True, color="5B6478")
    for c in ws[2]:
        c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="2B3C88")
    for col, w in zip("ABCDEFGHIJKL", [14, 22, 14, 14, 14, 16, 16, 14, 14, 16, 14, 14]):
        ws.column_dimensions[col].width = w
    ws.freeze_panes = "A3"
    return ws

wb = Workbook(); wb.remove(wb.active)
read = wb.create_sheet("Read me")
for line in ["Sample institute data for testing (all names, dates and mobile numbers are made up).",
             "4 centres, 20 batches, 40-60 students each, 24 teachers with weekly plans.",
             "Import: app → Data tab (Super Admin) → choose this file → check → import. Importing starts the term fresh.",
             "Then on the office PC: python backend/admin/academics_admin.py sync-logins"]:
    read.append([line])
read.column_dimensions["A"].width = 110

dp = wb.create_sheet("Days & periods")
dp.append(["Teaching days and periods"]); dp.append(["Day", "Teaching day?", "", "Period", "Start (HH:MM)", "End (HH:MM)"])
for i, d in enumerate(DAYS):
    p = PERIODS[i] if i < len(PERIODS) else ("", "", "")
    dp.append([d, "No" if d == "Sun" else "Yes", "", *p])

sheet(wb, "Centres", "One row per centre.", ["Centre ID", "Centre name", "City"], [list(c) for c in CENTRES])
sheet(wb, "Rooms", "One row per room.", ["Centre ID", "Room name", "Seats"],
      [[c, f"Room {i}", 70] for c, _, _ in CENTRES for i in range(1, 5)])
sheet(wb, "Travel", "Minutes between centres.", ["From centre", "To centre", "Normal minutes", "Peak minutes"], [list(t) for t in TRAVEL])

teachers, tid_of, n = [], {}, 0
for c, cname, _ in CENTRES:
    for role, subs in ROLES.items():
        n += 1; tid = f"T{n:02d}"; tid_of[(c, role)] = tid
        nm = f"{TFIRST[(n - 1) % len(TFIRST)]} {LAST[(n * 7) % len(LAST)]}"
        teachers.append([tid, nm, f"98{rnd.randrange(10**7, 10**8)}", ", ".join(subs), c, 3, "Own", ""])
sheet(wb, "Teachers", "One row per teacher.", ["Teacher ID", "Name", "Mobile", "Subjects", "Centres", "Max lectures a day", "Transport", "Unavailable times"], teachers)

batches, plan = [], []
for c, cname, _ in CENTRES:
    for suf, name, cls, course, needs in KINDS:
        bid = f"{c}-{suf}"
        batches.append([bid, f"{name} {cname}", cls, course, c, "P4, P5, P6", 0, DAYS_OF[suf]])
        plan += [[bid, s, k, tid_of[(c, r)]] for s, k, r in needs]

students, mob_n = [], 0
for b in batches:
    size = rnd.randint(40, 60); b[6] = size
    for _ in range(size):
        girl = rnd.random() < 0.45
        first, last = rnd.choice(FIRST_F if girl else FIRST_M), rnd.choice(LAST)
        y = BIRTH[b[2]]; dob = f"{rnd.randint(1, 28):02d}-{rnd.randint(1, 12):02d}-{y if rnd.random() < .7 else y + 1}"
        mob_n += 1
        father, mother = f"{rnd.choice(TFIRST)} {last}", f"{rnd.choice(FIRST_F)} {last}"
        students.append(["", f"{first} {last}", b[0], dob, rnd.choice(SCHOOLS), "",
                         mother if girl else father, "Mother" if girl else "Father", f"97{mob_n:08d}", "", "", ""])
sheet(wb, "Batches", "One row per batch.", ["Batch ID", "Batch name", "Class", "Course", "Centre ID", "Periods allowed", "Students (about)", "Days (MWF or TTS)"], batches)
sheet(wb, "Weekly plan", "One row per batch and subject.", ["Batch ID", "Subject", "Lectures a week", "Teacher ID"], plan)
sheet(wb, "Combined classes", "Batches that sit together for a subject.", ["ID", "Name", "Batch IDs", "Subject", "Lectures a week", "Teacher ID"], [])
sheet(wb, "Students", "One row per student. Leave Roll number empty: the app gives one.",
      ["Roll number", "Student name", "Batch ID", "Date of birth", "School", "Student mobile", "Parent 1 name", "Parent 1 relation", "Parent 1 mobile", "Parent 2 name", "Parent 2 relation", "Parent 2 mobile"], students)
wb.save(OUT)
print(f"Saved {OUT.name}: {len(CENTRES)} centres, {len(batches)} batches, {len(teachers)} teachers, {len(students)} students "
      f"({min(b[6] for b in batches)}-{max(b[6] for b in batches)} per batch)")

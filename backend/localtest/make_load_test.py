"""Load test, step 1: a 5,000-student institute workbook for the LOCAL test server only (never the real Supabase).

4 centres x 25 batches = 100 batches of 45-55 students (about 5,000), full-day periods P1-P6, 12 rooms per centre,
alternate days (Mon-Wed-Fri or Tue-Thu-Sat, 3 lectures a subject a week; Sunday holiday or test),
teachers sized so no teacher has more than 6 batches (24 lectures a week). All names, dates and mobiles are made up.

    python backend/localtest/make_load_test.py        -> backend/localtest/loadtest_5000.xlsx
"""
import math, pathlib, random
from openpyxl import Workbook

OUT = pathlib.Path(__file__).resolve().parent / "loadtest_5000.xlsx"
rnd = random.Random(5000)
PERIODS = [("P1", "07:00", "08:30"), ("P2", "08:40", "10:10"), ("P3", "10:20", "11:50"),
           ("P4", "15:00", "16:30"), ("P5", "16:45", "18:15"), ("P6", "18:25", "19:55")]
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
CENTRES = [("ALK", "Alkapuri", "Vadodara"), ("VAS", "Vasna", "Vadodara"), ("MAN", "Manjalpur", "Vadodara"), ("AND", "Anand", "Anand")]
KINDS = [("11J", "XI JEE", "11", "JEE", [("Physics", 3, "PJ"), ("Chemistry", 3, "CJ"), ("Maths", 3, "M")]),
         ("12J", "XII JEE", "12", "JEE", [("Physics", 3, "PJ"), ("Chemistry", 3, "CJ"), ("Maths", 3, "M")]),
         ("11N", "XI NEET", "11", "NEET", [("Physics", 3, "PN"), ("Chemistry", 3, "CN"), ("Biology", 3, "B")]),
         ("12N", "XII NEET", "12", "NEET", [("Physics", 3, "PN"), ("Chemistry", 3, "CN"), ("Biology", 3, "B")]),
         ("10F", "X Foundation", "10", "Foundation", [("Maths", 3, "M"), ("Science", 3, "B")])]
ROLES = {"PJ": "Physics", "PN": "Physics", "CJ": "Chemistry", "CN": "Chemistry", "M": "Maths", "B": "Biology, Science"}
PER_CENTRE, MAX_BATCHES = 25, 6
NAMES_M = "Aarav Vivaan Aditya Arjun Reyansh Krish Ishaan Shaurya Atharv Kabir Dhruv Rudra Vihaan Ayaan Harsh Parth Yash Om Dev Neel".split()
NAMES_F = "Diya Ananya Saanvi Aadhya Myra Kiara Riya Ira Navya Pari Anika Meera Kavya Jiya Prisha Khushi Hetvi Krisha Nidhi Siya".split()
LAST = "Patel Shah Mehta Desai Joshi Trivedi Pandya Bhatt Vyas Parikh Modi Thakkar Chauhan Rathod Solanki Dave Raval Mistry Soni Gandhi".split()
BIRTH = {"10": 2011, "11": 2010, "12": 2009}


def add(wb, title, head, rows, note="Load test (made-up data)."):
    ws = wb.create_sheet(title); ws.append([note]); ws.append(head)
    for r in rows:
        ws.append(r)


wb = Workbook(); wb.remove(wb.active)
dp = wb.create_sheet("Days & periods"); dp.append(["Teaching days and periods"])
dp.append(["Day", "Teaching day?", "", "Period", "Start (HH:MM)", "End (HH:MM)"])
for i, d in enumerate(DAYS):
    dp.append([d, "No" if d == "Sun" else "Yes", "", *(PERIODS[i] if i < len(PERIODS) else ("", "", ""))])
add(wb, "Centres", ["Centre ID", "Centre name", "City"], [list(c) for c in CENTRES])
add(wb, "Rooms", ["Centre ID", "Room name", "Seats"], [[c, f"Room {i}", 70] for c, _, _ in CENTRES for i in range(1, 13)])
add(wb, "Travel", ["From centre", "To centre", "Normal minutes", "Peak minutes"],
    [["ALK", "VAS", 30, 45], ["ALK", "MAN", 25, 40], ["VAS", "MAN", 20, 35], ["ALK", "AND", 60, 80], ["VAS", "AND", 65, 85], ["MAN", "AND", 60, 80]])

batches, plan, teachers, tn = [], [], [], 0
for c, cname, _ in CENTRES:
    mine = []
    for k in range(PER_CENTRE):
        suf, name, cls, course, needs = KINDS[k % len(KINDS)]
        bid = f"{c}-{suf}{k // len(KINDS) + 1}"
        batches.append([bid, f"{name} {k // len(KINDS) + 1} {cname}", cls, course, c, "P1, P2, P3, P4, P5, P6", 0, "MWF" if k % 2 == 0 else "TTS"]); mine.append((bid, needs))
    for role, subs in ROLES.items():
        users = [(bid, s, n) for bid, needs in mine for s, n, r in needs if r == role]
        bids = list(dict.fromkeys(u[0] for u in users))
        ids = []
        for j in range(math.ceil(len(bids) / MAX_BATCHES)):
            tn += 1; tid = f"T{tn:03d}"; ids.append(tid)
            teachers.append([tid, f"Teacher {tn:03d}", f"98{rnd.randrange(10**7, 10**8)}", subs, c, 6, "Own", ""])
        for bid, s, n in users:
            plan.append([bid, s, n, ids[bids.index(bid) // MAX_BATCHES]])
add(wb, "Teachers", ["Teacher ID", "Name", "Mobile", "Subjects", "Centres", "Max lectures a day", "Transport", "Unavailable times"], teachers)

students, mob = [], 0
for b in batches:
    size = rnd.randint(45, 55); b[6] = size
    for _ in range(size):
        girl = rnd.random() < .45; first, last = rnd.choice(NAMES_F if girl else NAMES_M), rnd.choice(LAST); mob += 1
        y = BIRTH[b[2]]
        students.append(["", f"{first} {last}", b[0], f"{rnd.randint(1, 28):02d}-{rnd.randint(1, 12):02d}-{y}", "Test School", "",
                         f"Parent of {first}", "Mother" if girl else "Father", f"96{mob:08d}", "", "", ""])
add(wb, "Batches", ["Batch ID", "Batch name", "Class", "Course", "Centre ID", "Periods allowed", "Students (about)", "Days (MWF or TTS)"], batches)
add(wb, "Weekly plan", ["Batch ID", "Subject", "Lectures a week", "Teacher ID"], plan)
add(wb, "Combined classes", ["ID", "Name", "Batch IDs", "Subject", "Lectures a week", "Teacher ID"], [])
add(wb, "Students", ["Roll number", "Student name", "Batch ID", "Date of birth", "School", "Student mobile", "Parent 1 name",
                     "Parent 1 relation", "Parent 1 mobile", "Parent 2 name", "Parent 2 relation", "Parent 2 mobile"], students)
wb.save(OUT)
print(f"Saved {OUT.name}: {len(batches)} batches, {len(teachers)} teachers, {len(students)} students, {len(plan)} plan rows")

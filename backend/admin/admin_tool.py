"""Student Portal office tool: create and update accounts, classes and timetables in Supabase.

Run on the office PC only. It uses the Supabase *secret* (service role) key, which bypasses
all security rules, so keep backend/admin/.env private and never put that key in the app.

Usage (from this folder):
  python admin_tool.py check
  python admin_tool.py classes   classes.csv
  python admin_tool.py batches   batches.csv
  python admin_tool.py students  students.csv
  python admin_tool.py teachers  teachers.csv
  python admin_tool.py timetable timetable.csv
  python admin_tool.py reset-password STU26012            (prints a new temporary password)
  python admin_tool.py reset-password STU26012 14032009   (sets this password)

CSV columns (first row = headings, save from Excel as "CSV UTF-8"):
  classes.csv   : class_id, name, session
  batches.csv   : batch_id, class_id, name                           (e.g. XII26-MA, XII-B-2026, Morning A)
  students.csv  : login_id, name, batch_id, roll, dob, attendance     (first password = dob as DDMMYYYY; a new batch_id = promotion)
  teachers.csv  : login_id, name, password, role, classes            (role teacher/admin; classes separated by ;)
  timetable.csv : class_id, batch_id, day, period, start, end, subject (batch_id empty = whole class; "Break" for breaks)
Re-running a file is safe: existing people are updated, passwords are left alone.
"""
import csv, json, re, secrets, string, sys, urllib.error, urllib.parse, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent


def load_env():
    env_file = HERE / ".env"
    if not env_file.exists():
        sys.exit("Missing backend/admin/.env. Copy .env.example to .env and fill in your project URL and secret key.")
    env = {}
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    for k in ("SUPABASE_URL", "SUPABASE_SECRET_KEY"):
        if not env.get(k) or "xxxx" in env[k]:
            sys.exit(f"Fill in {k} in backend/admin/.env")
    env["SUPABASE_URL"] = env["SUPABASE_URL"].rstrip("/")
    env.setdefault("LOGIN_EMAIL_DOMAIN", "students.example.com")
    return env


ENV = None


def api(method, path, body=None, prefer=None):
    key = ENV["SUPABASE_SECRET_KEY"]
    headers = {"apikey": key, "Content-Type": "application/json"}
    if key.startswith("eyJ"):                      # legacy JWT service_role key
        headers["Authorization"] = "Bearer " + key
    if prefer:
        headers["Prefer"] = prefer
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(ENV["SUPABASE_URL"] + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            txt = r.read().decode("utf-8")
            return json.loads(txt) if txt else None
    except urllib.error.HTTPError as e:
        msg = e.read().decode("utf-8", "replace")
        raise RuntimeError(f"{method} {path} -> {e.code}: {msg[:300]}") from None


def rest_upsert(table, rows, on_conflict=None):
    if not rows:
        return
    q = f"?on_conflict={on_conflict}" if on_conflict else ""
    api("POST", f"/rest/v1/{table}{q}", rows, prefer="resolution=merge-duplicates,return=minimal")


def read_csv(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    norm = lambda s: re.sub(r"[^a-z0-9]", "_", (s or "").strip().lower()).strip("_")
    return [{norm(k): (v or "").strip() for k, v in r.items() if k} for r in rows if any((v or "").strip() for v in r.values())]


def email_for(login_id):
    return f"{login_id.lower()}@{ENV['LOGIN_EMAIL_DOMAIN']}"


def dob_password(dob):
    """14/03/2009, 14-03-2009, 14032009 or 2009-03-14 -> 14032009"""
    d = dob.strip()
    m = re.fullmatch(r"(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})", d)
    if m:
        return f"{int(m[3]):02d}{int(m[2]):02d}{m[1]}"
    m = re.fullmatch(r"(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})", d)
    if m:
        return f"{int(m[1]):02d}{int(m[2]):02d}{m[3]}"
    if re.fullmatch(r"\d{8}", d):
        return d
    raise ValueError(f"date of birth '{dob}' not understood (use DD/MM/YYYY)")


def temp_password():
    return "".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(10))


def existing_profiles(login_ids):
    out = {}
    ids = sorted(set(login_ids))
    for i in range(0, len(ids), 100):
        chunk = ",".join('"%s"' % x for x in ids[i:i + 100])
        rows = api("GET", f"/rest/v1/profiles?select=id,login_id,role&login_id=in.({urllib.parse.quote(chunk)})")
        out.update({r["login_id"]: r for r in rows})
    return out


def find_auth_user(email):
    page = 1
    while True:
        res = api("GET", f"/auth/v1/admin/users?page={page}&per_page=1000")
        users = res.get("users", res) if isinstance(res, dict) else res
        for u in users:
            if (u.get("email") or "").lower() == email.lower():
                return u
        if len(users) < 1000:
            return None
        page += 1


def ensure_auth_user(login_id, name, password):
    """Create the login (or find it if it already exists). Returns (user_id, created)."""
    email = email_for(login_id)
    try:
        u = api("POST", "/auth/v1/admin/users",
                {"email": email, "password": password, "email_confirm": True, "user_metadata": {"login_id": login_id, "name": name}})
        return u["id"], True
    except RuntimeError as e:
        if "already" in str(e).lower() or "exists" in str(e).lower() or " 422" in str(e):
            u = find_auth_user(email)
            if u:
                return u["id"], False
        raise


def cmd_check(_):
    api("GET", "/rest/v1/classes?select=id&limit=1")
    n = len(api("GET", "/rest/v1/profiles?select=id"))
    print(f"Connected to {ENV['SUPABASE_URL']}. {n} accounts so far. Login emails use @{ENV['LOGIN_EMAIL_DOMAIN']}.")


def cmd_classes(path):
    rows = read_csv(path)
    data = [{"id": r["class_id"], "name": r.get("name") or r["class_id"], "session": r.get("session") or None} for r in rows]
    rest_upsert("classes", data)
    print(f"{len(data)} classes saved.")


def cmd_batches(path):
    rows = read_csv(path)
    data = [{"id": r["batch_id"], "class_id": r["class_id"], "name": r.get("name") or r["batch_id"]} for r in rows]
    rest_upsert("batches", data)
    print(f"{len(data)} batches saved.")


def all_batches():
    return {b["id"]: b["class_id"] for b in api("GET", "/rest/v1/batches?select=id,class_id")}


def cmd_students(path):
    rows = read_csv(path)
    have = existing_profiles([r["login_id"].upper() for r in rows])
    batches = all_batches()
    created = updated = 0
    problems = []
    for n, r in enumerate(rows, start=2):
        lid = r.get("login_id", "").upper()
        try:
            batch = r.get("batch_id") or None
            if batch and batch not in batches:
                raise ValueError(f"batch {batch} not found (run: admin_tool.py batches batches.csv)")
            class_id = batches[batch] if batch else r.get("class_id")
            if not lid or not r.get("name") or not class_id:
                raise ValueError("login_id, name and batch_id (or class_id) are required")
            if lid in have:
                if have[lid]["role"] != "student":
                    raise ValueError(f"{lid} already exists as a {have[lid]['role']}")
                uid = have[lid]["id"]
            else:
                uid, new = ensure_auth_user(lid, r["name"], dob_password(r.get("dob", "")))
                created += new
            before = api("GET", f"/rest/v1/students?select=batch_id&id=eq.{uid}") if lid in have else []
            rest_upsert("profiles", [{"id": uid, "login_id": lid, "name": r["name"], "role": "student"}])
            row = {"id": uid, "class_id": class_id,
                   "roll": int(r["roll"]) if r.get("roll", "").isdigit() else None,
                   "attendance": float(r["attendance"]) if r.get("attendance") else None}
            if batch:
                row["batch_id"] = batch
            rest_upsert("students", [row])
            if batch and before and before[0].get("batch_id") != batch:   # moved: record the promotion
                api("POST", "/rest/v1/batch_history",
                    {"student_id": uid, "from_batch": before[0].get("batch_id"), "to_batch": batch}, prefer="return=minimal")
            if lid in have:
                updated += 1
        except Exception as e:  # keep going, report at the end
            problems.append(f"row {n} ({lid or '?'}): {e}")
    print(f"Students: {created} created, {updated} updated, {len(problems)} problems.")
    for p in problems:
        print("  -", p)


def cmd_teachers(path):
    rows = read_csv(path)
    have = existing_profiles([r["login_id"].upper() for r in rows])
    created = 0
    problems = []
    for n, r in enumerate(rows, start=2):
        lid = r.get("login_id", "").upper()
        try:
            role = (r.get("role") or "teacher").lower()
            if role not in ("teacher", "admin"):
                raise ValueError("role must be teacher or admin")
            if lid in have:
                uid = have[lid]["id"]
            else:
                if len(r.get("password", "")) < 8:
                    raise ValueError("password must be at least 8 characters")
                uid, new = ensure_auth_user(lid, r["name"], r["password"])
                created += new
            rest_upsert("profiles", [{"id": uid, "login_id": lid, "name": r["name"], "role": role}])
            classes = [c.strip() for c in re.split(r"[;,]", r.get("classes", "")) if c.strip()]
            api("DELETE", f"/rest/v1/teacher_classes?teacher_id=eq.{uid}")
            rest_upsert("teacher_classes", [{"teacher_id": uid, "class_id": c} for c in classes])
        except Exception as e:
            problems.append(f"row {n} ({lid or '?'}): {e}")
    print(f"Teachers: {created} created, {len(rows) - created - len(problems)} updated, {len(problems)} problems.")
    for p in problems:
        print("  -", p)


def cmd_timetable(path):
    rows = read_csv(path)
    # batch_id empty = the whole class; a batch's own rows replace the class row in the same period
    data = [{"class_id": r["class_id"], "batch_id": r.get("batch_id", ""), "day": r["day"].strip().capitalize(),
             "period": int(r["period"]), "start_time": r["start"], "end_time": r["end"], "subject": r["subject"]} for r in rows]
    for cid, bid in sorted({(d["class_id"], d["batch_id"]) for d in data}):
        api("DELETE", f"/rest/v1/timetable?class_id=eq.{urllib.parse.quote(cid)}&batch_id=eq.{urllib.parse.quote(bid)}")
    rest_upsert("timetable", data)
    print(f"{len(data)} timetable periods saved for {len({(d['class_id'], d['batch_id']) for d in data})} class/batch timetable(s).")


def cmd_reset(login_id, password=None):
    lid = login_id.upper()
    prof = existing_profiles([lid]).get(lid)
    if not prof:
        sys.exit(f"No account {lid}")
    pw = password or temp_password()
    if len(pw) < 6:
        sys.exit("Password must be at least 6 characters")
    api("PUT", f"/auth/v1/admin/users/{prof['id']}", {"password": pw})
    api("PATCH", f"/rest/v1/profiles?id=eq.{prof['id']}", {"must_change_password": True}, prefer="return=minimal")
    print(f"Password for {lid} reset to: {pw}\nThey will be asked to choose a new one when they sign in.")


def main(argv):
    global ENV
    if len(argv) < 2 or argv[1] in ("-h", "--help", "help"):
        print(__doc__)
        return
    ENV = load_env()
    cmd, args = argv[1], argv[2:]
    table = {"check": cmd_check, "classes": cmd_classes, "batches": cmd_batches, "students": cmd_students,
             "teachers": cmd_teachers, "timetable": cmd_timetable}
    try:
        if cmd == "reset-password":
            if not args:
                sys.exit("Give the login ID, e.g. reset-password STU26012")
            cmd_reset(*args[:2])
        elif cmd in table:
            if cmd != "check" and not args:
                sys.exit(f"Give the CSV file, e.g. python admin_tool.py {cmd} {cmd}.csv")
            table[cmd](args[0] if args else None)
        else:
            sys.exit(f"Unknown command '{cmd}'. Run: python admin_tool.py help")
    except RuntimeError as e:
        sys.exit(f"Supabase said: {e}")


if __name__ == "__main__":
    main(sys.argv)

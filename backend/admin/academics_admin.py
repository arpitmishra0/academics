"""Academics app office tool: logins and backups for the Supabase project behind app/academics_app.html.

Run on the office PC only. It uses the Supabase *secret* key, which bypasses every security rule,
so keep backend/admin/.env private and never put that key in the app or in a chat.
Standard Python only (no pip install). Settings in backend/admin/.env (copy .env.example).

Usage (from this folder):
  python academics_admin.py check
  python academics_admin.py make-admin ADM001 "Your name"              first Super Admin (prints a temporary password)
  python academics_admin.py make-admin CA001 "Alkapuri office" --ca ALK   a Centre Admin for one centre
  python academics_admin.py sync-logins     a login for every teacher, student and parent in the database that has none;
                                            writes logins_to_hand_out_<date>.csv with the first passwords
  python academics_admin.py reset ALK26-0001            new temporary password (a student goes back to the date of birth)
  python academics_admin.py backup                      every table to backups/academics_<date>.json (run weekly)

Logins: students = roll number (ALK26-0001), first password = date of birth DDMMYYYY;
teachers = TCH + the number of their id (T1 -> TCH001); parents = their 10-digit mobile number.
Teachers and parents get a temporary password that must be changed at the first sign-in.
"""
import csv, datetime, json, os, re, secrets, string, sys, urllib.error, urllib.parse, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
TABLES = ["settings", "centres", "teachers", "teacher_off", "batches", "combos", "students", "parents", "parent_wards",
          "timetable", "leaves", "topics", "exams", "marks", "answer_keys", "responses", "hw_plans", "app_users", "audit_log",
          "calendar", "daily", "attendance", "notes", "requests", "followups", "consents"]


def load_env():
    # ACADEMICS_ENV can point at another settings file, e.g. backend/localtest/local.env for the local test server
    f = Path(os.environ["ACADEMICS_ENV"]) if os.environ.get("ACADEMICS_ENV") else HERE / ".env"
    if not f.exists():
        sys.exit("Missing backend/admin/.env. Copy .env.example to .env and fill in the project URL and secret key.")
    env = {}
    for line in f.read_text(encoding="utf-8").splitlines():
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
    if key.startswith("eyJ"):                      # legacy service_role JWT
        headers["Authorization"] = "Bearer " + key
    if prefer:
        headers["Prefer"] = prefer
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(ENV["SUPABASE_URL"] + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            txt = r.read().decode("utf-8")
            return json.loads(txt) if txt else None
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{method} {path} -> {e.code}: {e.read().decode('utf-8', 'replace')[:300]}") from None


def get_all(table, select="*"):
    out, start = [], 0
    while True:
        key = ENV["SUPABASE_SECRET_KEY"]
        headers = {"apikey": key, "Range-Unit": "items", "Range": f"{start}-{start + 999}"}
        if key.startswith("eyJ"):
            headers["Authorization"] = "Bearer " + key
        req = urllib.request.Request(f"{ENV['SUPABASE_URL']}/rest/v1/{table}?select={select}", headers=headers)
        with urllib.request.urlopen(req, timeout=60) as r:
            rows = json.loads(r.read().decode("utf-8"))
        out += rows
        if len(rows) < 1000:
            return out
        start += 1000


def email_for(login):
    return f"{login.lower()}@{ENV['LOGIN_EMAIL_DOMAIN']}"


def dob_password(dob):
    d = (dob or "").strip()
    m = re.fullmatch(r"(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})", d)
    if m:
        return f"{int(m[3]):02d}{int(m[2]):02d}{m[1]}"
    m = re.fullmatch(r"(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})", d)
    if m:
        return f"{int(m[1]):02d}{int(m[2]):02d}{m[3]}"
    return None


def temp_password():
    a = string.ascii_letters + string.digits
    while True:
        p = "".join(secrets.choice(a) for _ in range(10))
        if re.search(r"\d", p) and re.search(r"[A-Za-z]", p):
            return p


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


def ensure_login(login, name, role, ref, password, centre=None):
    """Create (or find) the auth user and its app_users row. Returns (user_id, created)."""
    email = email_for(login)
    created = False
    try:
        u = api("POST", "/auth/v1/admin/users", {"email": email, "password": password, "email_confirm": True,
                                                 "user_metadata": {"login": login, "name": name}})
        uid, created = u["id"], True
    except RuntimeError as e:
        u = find_auth_user(email)
        if not u:
            raise
        uid = u["id"]
    api("POST", "/rest/v1/app_users?on_conflict=id",
        [{"id": uid, "login": login, "role": role, "ref": ref, "centre": centre, "name": name,
          **({"must_change_password": True} if created else {})}],
        prefer="resolution=merge-duplicates,return=minimal")
    return uid, created


def teacher_login(tid):
    m = re.fullmatch(r"T(\d+)", tid or "")
    return f"TCH{int(m[1]):03d}" if m else "TCH-" + tid


def cmd_check(_):
    for t in TABLES:
        api("GET", f"/rest/v1/{t}?select=*&limit=1")
    print("Connected. Tables found:", ", ".join(TABLES))
    print("Logins:", len(get_all("app_users", "id")))


def cmd_make_admin(args):
    if len(args) < 2:
        sys.exit('Usage: make-admin LOGIN "Name" [--ca CENTRE]')
    login, name = args[0].upper(), args[1]
    centre = args[args.index("--ca") + 1] if "--ca" in args else None
    pw = temp_password()
    uid, created = ensure_login(login, name, "ca" if "--ca" in args else "sa", None, pw, centre)
    if created:
        print(f"{login} created. Temporary password: {pw}  (it must be changed at the first sign-in)")
    else:
        print(f"{login} already existed; its role is now {'Centre Admin of ' + str(centre) if centre else 'Super Admin'}. Password unchanged.")


def cmd_sync(_):
    have = {u["login"]: u for u in get_all("app_users", "id,login,role,ref,active")}
    out, skipped = [], []
    for t in get_all("teachers"):
        login = teacher_login(t["id"])
        if login not in have:
            pw = temp_password(); ensure_login(login, t["data"].get("name", t["id"]), "teacher", t["id"], pw)
            out.append([login, t["data"].get("name", ""), "Teacher", pw])
    for s in get_all("students"):
        d, login = s["data"], (s["data"].get("roll") or "").upper()
        if not login:
            skipped.append(f"{d.get('name', s['id'])}: no roll number"); continue
        if d.get("status") == "left":
            if login in have and have[login]["active"]:
                api("PATCH", f"/rest/v1/app_users?id=eq.{have[login]['id']}", {"active": False}, prefer="return=minimal")
            continue
        if login not in have:
            pw = dob_password(d.get("dob"))
            if not pw:
                skipped.append(f"{d.get('name', s['id'])} ({login}): no date of birth"); continue
            ensure_login(login, d.get("name", s["id"]), "student", s["id"], pw)
            out.append([login, d.get("name", ""), "Student", pw + " (date of birth)"])
        elif have[login]["ref"] != s["id"]:
            # the roll number now belongs to another record (data imported again): point the login at it and go back to
            # the date of birth, so whoever used the old login cannot open the new record
            pw = dob_password(d.get("dob"))
            if not pw:
                skipped.append(f"{d.get('name', s['id'])} ({login}): no date of birth"); continue
            u = have[login]
            api("PUT", f"/auth/v1/admin/users/{u['id']}", {"password": pw})
            api("PATCH", f"/rest/v1/app_users?id=eq.{u['id']}", {"ref": s["id"], "role": "student", "name": d.get("name", s["id"]),
                                                                 "active": True, "must_change_password": True}, prefer="return=minimal")
            out.append([login, d.get("name", ""), "Student (login re-pointed)", pw + " (date of birth)"])
    for p in get_all("parents"):
        login = re.sub(r"\D", "", p["data"].get("mobile", ""))[-10:]
        if len(login) != 10:
            skipped.append(f"{p['data'].get('name', p['id'])}: no 10-digit mobile"); continue
        if login not in have:
            pw = temp_password(); ensure_login(login, p["data"].get("name", p["id"]), "parent", p["id"], pw)
            out.append([login, p["data"].get("name", ""), "Parent", pw])
        elif have[login]["ref"] != p["id"]:
            # same mobile = same parent: point the login at the new record and keep their password
            api("PATCH", f"/rest/v1/app_users?id=eq.{have[login]['id']}", {"ref": p["id"], "role": "parent", "active": True}, prefer="return=minimal")
            print(f"  {login}: parent login now shows {p['data'].get('name', p['id'])}'s ward(s)")
    # logins whose teacher / student / parent is no longer in the data (e.g. after importing a new workbook): switch off
    live_refs = {("teacher", t["id"]) for t in get_all("teachers", "id")} | {("student", s["id"]) for s in get_all("students", "id")} \
        | {("parent", p["id"]) for p in get_all("parents", "id")}
    for u in get_all("app_users", "id,login,role,ref,active"):
        if u["role"] in ("teacher", "student", "parent") and u["active"] and (u["role"], u["ref"]) not in live_refs:
            api("PATCH", f"/rest/v1/app_users?id=eq.{u['id']}", {"active": False}, prefer="return=minimal")
            print(f"  {u['login']}: switched off (no longer in the data)")
    if out:
        f = HERE / f"logins_to_hand_out_{datetime.date.today():%Y%m%d}.csv"
        with open(f, "a", encoding="utf-8-sig", newline="") as fh:
            w = csv.writer(fh)
            if fh.tell() == 0:
                w.writerow(["Login", "Name", "Role", "First password"])
            w.writerows(out)
        print(f"{len(out)} login(s) made or re-pointed. First passwords are in {f.name}: hand them out, then delete the file.")
    else:
        print("No new logins needed.")
    for s in skipped:
        print("  skipped:", s)


def cmd_reset(args):
    if not args:
        sys.exit("Usage: reset LOGIN [password]")
    login = args[0].upper()
    rows = api("GET", f"/rest/v1/app_users?select=id,role,ref&login=eq.{urllib.parse.quote(login)}")
    if not rows:
        sys.exit(f"No login {login}")
    u, pw = rows[0], (args[1] if len(args) > 1 else None)
    if not pw and u["role"] == "student":
        st = api("GET", f"/rest/v1/students?select=data&id=eq.{urllib.parse.quote(u['ref'])}")
        pw = dob_password(st[0]["data"].get("dob")) if st else None
    pw = pw or temp_password()
    api("PUT", f"/auth/v1/admin/users/{u['id']}", {"password": pw})
    api("PATCH", f"/rest/v1/app_users?id=eq.{u['id']}", {"must_change_password": True, "active": True}, prefer="return=minimal")
    print(f"{login}: password is now {pw} (must be changed at the next sign-in)")


def cmd_backup(_):
    d = HERE / "backups"; d.mkdir(exist_ok=True)
    data = {t: get_all(t) for t in TABLES}
    f = d / f"academics_{datetime.datetime.now():%Y%m%d_%H%M}.json"
    f.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    print(f"Saved {sum(len(v) for v in data.values())} rows to {f}")


def main(argv):
    global ENV
    cmds = {"check": cmd_check, "make-admin": cmd_make_admin, "sync-logins": cmd_sync, "reset": cmd_reset, "backup": cmd_backup}
    if not argv or argv[0] not in cmds:
        sys.exit(__doc__)
    ENV = load_env()
    cmds[argv[0]](argv[1:])


if __name__ == "__main__":
    main(sys.argv[1:])

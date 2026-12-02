"""Load test, step 4: what each role downloads when the app opens (LOCAL test server only).

Signs in as each role and fetches what app/academics_app.html fetches in loadAll() (the same tables, 1,000 rows a
page, plus my_attendance() and exam_stats() for students and parents), so the numbers are the app's real cost.
Reports requests, bytes as sent, and bytes after gzip (Supabase compresses responses; its egress is what leaves it).

    python backend/localtest/measure_load.py            (local server must be running: start_local.ps1)
"""
import gzip, json, re, sys, time, urllib.request, pathlib

URL, KEY = "http://localhost:54321", "local-publishable-key"
LOAD_LESS = "--old" not in sys.argv   # --old: measure the way the app loaded before 2026-12-02 (every row)
RECENT = 45                            # LV_RECENT in src/live/live.js
ROOT = pathlib.Path(__file__).resolve().parents[2]
APP = (ROOT / "app" / "academics_app_local.html").read_text(encoding="utf-8")
TABLES = re.findall(r"\['([a-z_]+)','[a-z_,]+'\]", APP.split("const LV_TABLES=")[1].split(";")[0])
LOGINS = [("Super Admin", "adm001", "LocalAdmin2026"), ("Centre Admin", "ca001", "LocalCentre2026"),
          ("Teacher", "lt-teacher", "LoadTest2026"), ("Student", "lt-student", "LoadTest2026"), ("Parent", "lt-parent", "LoadTest2026")]


def call(method, path, token=None, body=None, rng=None):
    h = {"apikey": KEY, "Content-Type": "application/json", "Accept-Encoding": "identity"}
    if token:
        h["Authorization"] = "Bearer " + token
    if rng:
        h["Range"] = rng
    req = urllib.request.Request(URL + path, data=json.dumps(body).encode() if body is not None else None, headers=h, method=method)
    with urllib.request.urlopen(req) as r:
        return r.read()


def measure(name, login, pw):
    tok = json.loads(call("POST", "/auth/v1/token?grant_type=password", body={"email": f"{login}@students.example.com", "password": pw}))["access_token"]
    me = json.loads(call("GET", "/rest/v1/app_users?select=*", tok))
    role = next((u["role"] for u in me if u["login"].lower() == login), "?")
    n, raw, gz, t0, per = 0, 0, 0, time.time(), {}
    def get(path, method="GET", body=None, rng=None, label=None):
        nonlocal n, raw, gz
        b = call(method, path, tok, body, rng); n += 1; raw += len(b); g = len(gzip.compress(b, 6)); gz += g
        k = label or path; per[k] = (per.get(k, (0, 0))[0] + len(b), per.get(k, (0, 0))[1] + g)
        return b
    def pages(t, filt=""):
        out, start = [], 0
        while True:
            rows = json.loads(get(f"/rest/v1/{t}?select=*{filt}", rng=f"{start}-{start + 999}", label=t))
            out += rows
            if len(rows) < 1000:
                return out
            start += 1000
    staff = role in ("sa", "ca", "teacher")
    cut = time.strftime("%Y-%m-%d", time.localtime(time.time() - RECENT * 86400))
    for t in TABLES:
        if staff and LOAD_LESS and t in ("marks", "responses"):
            continue
        exams = pages(t, f"&day=gte.{cut}" if staff and LOAD_LESS and t == "attendance" else "")
        if t == "exams":
            all_exams = exams
    if staff and LOAD_LESS:   # like the app: marks of recent or unpublished tests only, plus the term's attendance as counts
        ids = [e["id"] for e in all_exams if not e["published"] or str((e.get("data") or {}).get("date", "")) >= cut]
        for t in ("marks", "responses"):
            for i in range(0, len(ids), 40):
                pages(t, "&exam_id=in.(" + ",".join(ids[i:i + 40]) + ")")
        get("/rest/v1/rpc/att_summary", "POST", {"before": cut}, label="att_summary()")
    if role in ("student", "parent"):
        get("/rest/v1/rpc/my_attendance", "POST", {}, label="my_attendance()")
        exams = json.loads(call("GET", "/rest/v1/exams?select=id,published", tok))
        for e in [e for e in exams if e["published"]]:
            get("/rest/v1/rpc/exam_stats", "POST", {"e": e["id"]}, label="exam_stats()")
    top = sorted(per.items(), key=lambda kv: -kv[1][1])[:4]
    print(f"{name:13s} {n:4d} requests  {raw / 1024:9.0f} KB sent  {gz / 1024:8.0f} KB gzipped  {time.time() - t0:6.1f} s (local)   biggest: "
          + ", ".join(f"{k} {v[1] / 1024:.0f} KB" for k, v in top))
    return gz


if __name__ == "__main__":
    print(f"Tables the app loads: {len(TABLES)}")
    res = {name: measure(name, l, p) for name, l, p in LOGINS}
    s, p = res["Student"], res["Parent"]
    month = (2500 * s + 2500 * p) * 2 * 30 / 1024 ** 3
    print(f"\nIf 2,500 students and 2,500 parents each open the app twice a day: about {month:.1f} GB a month leaves the server.")

"""Make two extra copies of the built app (run after `python build_app.py`; build_app.py also calls this):
  app/academics_app_local.html  pointed at the LOCAL test server (http://localhost:54321)
  app/academics_app_demo.html   with no server: demo mode, dummy data on the device (for showing the app)
The real app/academics_app.html (pointed at the institute's Supabase project) is not changed."""
import pathlib, re
ROOT = pathlib.Path(__file__).resolve().parents[2]
src = (ROOT / "app" / "academics_app.html").read_text(encoding="utf-8")
pat = re.compile(r"const CONFIG=\{supabaseUrl:'[^']*',supabaseKey:'[^']*',loginDomain:'([^']*)'\};")
m = pat.search(src)
assert m and len(pat.findall(src)) == 1, "CONFIG line not found"
dom = m.group(1)
for name, url, key, tag in (("academics_app_local.html", "http://localhost:54321", "local-publishable-key", "LOCAL TEST · "),
                            ("academics_app_demo.html", "", "", "DEMO · ")):
    page = pat.sub(f"const CONFIG={{supabaseUrl:'{url}',supabaseKey:'{key}',loginDomain:'{dom}'}};", src, count=1)
    page = page.replace("<title>", "<title>" + tag, 1)
    (ROOT / "app" / name).write_text(page, encoding="utf-8", newline="\n")
    print(f"Made app/{name}")

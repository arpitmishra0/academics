"""Build the iPhone home-screen web app (PWA) of the combined academics app (../app/academics_app.html) into ./app_web,
plus AcademicsApp-iphone-web.zip. Upload the whole ./app_web folder to any HTTPS host, open it in Safari,
then Share -> Add to Home Screen. Reuses the icon drawing of make_web.py (the old Student Portal build stays as it is)."""
import json, pathlib, re, zipfile, runpy, sys, io, contextlib

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent
OUT = HERE / "app_web"
NAVY = "#0D2A62"
VERSION = "2"   # bump to make installed phones fetch the new page

# icon(): take it from make_web.py without running its build (read the functions only)
src = (HERE / "make_web.py").read_text(encoding="utf-8")
ns = {}
ns["__file__"] = str(HERE / "make_web.py"); exec(src.split("OUT.mkdir(exist_ok=True)")[0].replace('OUT = HERE / "web"', 'OUT = None'), ns)
icon = ns["icon"]

OUT.mkdir(exist_ok=True)
for s in (180, 192, 512):
    icon(s).save(OUT / f"icon-{s}.png")

manifest = {
    "name": "Academics", "short_name": "Academics",
    "start_url": "./index.html", "scope": "./", "display": "standalone",
    "background_color": "#F2F4F9", "theme_color": NAVY,
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}],
}
(OUT / "manifest.webmanifest").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

sw = """// Offline support: the app and its icons are cached on first visit.
const CACHE = "academics-v%s";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request).then(h => h || caches.match("./index.html"))));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r;
  })));
});
""" % VERSION
(OUT / "sw.js").write_text(sw, encoding="utf-8")

page = (ROOT / "app" / "academics_app.html").read_text(encoding="utf-8")
headx = f"""<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Academics">
<meta name="theme-color" content="{NAVY}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" type="image/png" href="icon-192.png">
<style>html{{background:{NAVY}}}body{{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}}</style>
"""
assert page.count("<title>") == 1
page = page.replace('content="width=device-width,initial-scale=1"', 'content="width=device-width,initial-scale=1,viewport-fit=cover"', 1)
page = page.replace("<title>", headx + "<title>", 1)
page = page.replace("</body>", """<script>
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
</script>
</body>""", 1)
(OUT / "index.html").write_text(page, encoding="utf-8")
for old in ("omr_checker.html", "omr_templates.js"):   # OMR checking removed from the app on 2026-11-24
    if (OUT / old).exists(): (OUT / old).unlink()

z = HERE / "AcademicsApp-iphone-web.zip"
with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as f:
    for p in sorted(OUT.iterdir()):
        f.write(p, p.name)
print("Built", OUT, sorted(p.name for p in OUT.iterdir()), "zip", z.stat().st_size)

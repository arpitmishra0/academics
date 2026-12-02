"""App icons for the iPhone home-screen web app. Only icon() is used now: make_app_web.py reads it from here.
(This file once built the old student portal, which was removed on 3 Dec 2026; do not run it on its own.)"""
import json, pathlib
from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).parent
OUT = HERE / "web"
SRC = HERE.parent / "student_portal.html"
NAVY, GOLD, RED, WHITE = "#0D2A62", "#E8A317", "#CB3438", "#FFFFFF"
VERSION = "7"   # bump to make installed phones fetch the new page

def quad(p0, c, p1, n=16):
    return [((1-t)**2*p0[0]+2*(1-t)*t*c[0]+t*t*p1[0], (1-t)**2*p0[1]+2*(1-t)*t*c[1]+t*t*p1[1]) for t in (i/n for i in range(n+1))]

# Same graduation cap as the Android icon, in a 108-unit box
SHAPES = [
    (WHITE, [(54,33),(84,46),(54,59),(24,46)]),
    (WHITE, [(37,53),(54,61),(71,53),(71,64)] + quad((71,64),(54,73),(37,64))),
    (GOLD,  [(82.5,46),(85.5,46),(85.5,63),(82.5,63)]),
    (GOLD,  [(80,62),(88,62),(86,70),(82,70)]),
    (RED,   [(38,76),(70,76),(70,79),(38,79)]),
]

def icon(size, zoom=1.3):
    ss = 4; S = size*ss
    img = Image.new("RGB", (S, S), NAVY); d = ImageDraw.Draw(img)
    k = S/108*zoom; off = S/2 - 56*k          # centre the artwork (its middle is ~y56)
    offx = S/2 - 54*k
    for col, pts in SHAPES:
        d.polygon([(offx+x*k, off+y*k) for x, y in pts], fill=col)
    return img.resize((size, size), Image.LANCZOS)

OUT.mkdir(exist_ok=True)
for s in (180, 192, 512):
    icon(s).save(OUT / f"icon-{s}.png")

manifest = {
    "name": "Student Progress Portal", "short_name": "Student Portal",
    "start_url": "./index.html", "scope": "./", "display": "standalone",
    "background_color": "#F2F4F9", "theme_color": NAVY,
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}],
}
(OUT / "manifest.webmanifest").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

sw = """// Offline support: page and icons are cached on first visit; fonts are cached when first loaded.
const CACHE = "student-portal-v%s";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate") {           // page: try network for updates, fall back to cache offline
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put("./index.html", c)); return r; })
      .catch(() => caches.match("./index.html")));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r;
  })));
});
""" % VERSION
(OUT / "sw.js").write_text(sw, encoding="utf-8")

body = SRC.read_text(encoding="utf-8").replace('<meta charset="utf-8">', "", 1)
head = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Student Portal">
<meta name="theme-color" content="{NAVY}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" type="image/png" href="icon-192.png">
<style>
:root{{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}}
html{{background:{NAVY}}}  /* paints the band behind the iPhone status bar / notch */
body{{margin:0;font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-tap-highlight-color:transparent;
  min-height:calc(100vh - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))}}
img{{max-width:100%}}
[hidden]{{display:none!important}}
</style>
"""
tail = """
<script>
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
</script>
</html>
"""
(OUT / "index.html").write_text(head + body + tail, encoding="utf-8")
print("Built", OUT, [p.name for p in OUT.iterdir()])

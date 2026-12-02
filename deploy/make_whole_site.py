"""Make ONE website with everything built so far: deploy/whole_site/ (+ deploy/whole_site_upload.zip).

    /                the academics app's sign-in (live, Supabase) = the first page; iPhone: Add to Home Screen
    /app/            old address, goes to /
    (no /demo/: Arpit removed it 2026-12-02, because its login list showed the dates of birth that are also the live
     server's first student passwords; the demo copy stays on the PC as app/academics_app_demo.html)
    /tools/timetable/  timetable builder        /tools/omr/  OMR checker
    /docs/           build document, requirements, wireframes, Super Admin dashboard, all design screens
    /downloads/      Android app (APK), institute data templates (Excel), OMR sheet, answer-key template

Not included on purpose: the proposal and the plan with costs and pricing (shared by hand), backups, the old
student portal, backend files and keys. Every page says "noindex" and robots.txt keeps search engines out.
Run after `python build_app.py --all` (it calls this at the end):  python deploy/make_whole_site.py
Netlify: drag the whole_site folder onto app.netlify.com/drop. cPanel: upload the zip into the (sub)domain folder, Extract.
"""
import pathlib, shutil, sys, zipfile

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = HERE / "whole_site"
NOINDEX = '<meta name="robots" content="noindex,nofollow">'

# (target in the site, source in the project, what it is)
FILES = [
    ("tools/timetable/index.html", "timetable/timetable_builder.html"),
    ("tools/omr/index.html", "omr/omr_checker.html"),
    ("tools/omr/omr_templates.js", "omr/omr_templates.js"),
    ("docs/Academics_Build_Document.pdf", "docs/academics/Academics_Module_Build_Document.pdf"),
    ("docs/Requirements_and_Features.pdf", "IIT-Ashram-Requirements-and-Features.pdf"),
    ("docs/Wireframes.pdf", "Academic Platform Wireframes.pdf"),
    ("docs/Super_Admin_Dashboard.pdf", "Super Admin dashboard.pdf"),
    ("docs/All_Screens.pdf", "design/pictures/Academic_Platform_all_screens.pdf"),
    ("downloads/AcademicsApp.apk", "android/AcademicsApp-demo.apk"),
    ("downloads/Institute_Data_Templates.xlsx", "templates/Institute_Data_Templates.xlsx"),
    ("downloads/OMR_sheet_A4.pdf", "omr/OMR_sheet_A4.pdf"),
    ("downloads/answer_key_template.csv", "answer_key_template.csv"),
]


def noindex(html):
    return html.replace("<head>", "<head>\n" + NOINDEX, 1) if NOINDEX not in html else html


def copy_html(src, dst):
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(noindex(src.read_text(encoding="utf-8")), encoding="utf-8", newline="\n")


def main():
    app = HERE / "app_subdomain"
    if not (app / "index.html").is_file():
        sys.exit("Run python deploy/make_upload_folder.py first (it makes the app folder).")
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    # the app IS the front page (Arpit 2026-12-02: "show login page as first, remove this page"): its page, icons and
    # manifest go at the top; its .htaccess/_headers are replaced by the site-wide ones below
    for p in app.iterdir():
        if p.name not in (".htaccess", "_headers", "robots.txt", "sw.js"):
            shutil.copy2(p, OUT / p.name)
    (OUT / "sw.js").write_text(SW, encoding="utf-8", newline="\n")
    # old links to /app/ still work: they go to the front page
    (OUT / "app").mkdir()
    (OUT / "app" / "index.html").write_text(REDIRECT, encoding="utf-8", newline="\n")
    for dst, src in FILES:
        s, d = ROOT / src, OUT / dst
        if not s.is_file():
            sys.exit(f"missing: {src}")
        d.parent.mkdir(parents=True, exist_ok=True)
        if s.suffix == ".html":
            copy_html(s, d)
        else:
            shutil.copy2(s, d)
    # design screens gallery (page + pictures)
    pics = ROOT / "design" / "pictures"
    (OUT / "docs" / "screens").mkdir(parents=True)
    for p in pics.iterdir():
        if p.suffix.lower() == ".png":
            shutil.copy2(p, OUT / "docs" / "screens" / p.name)
    copy_html(pics / "gallery.html", OUT / "docs" / "screens" / "index.html")
    (OUT / "robots.txt").write_text("User-agent: *\nDisallow: /\n", encoding="utf-8", newline="\n")
    (OUT / "404.html").write_text(NOT_FOUND, encoding="utf-8", newline="\n")
    (OUT / ".htaccess").write_text(HTACCESS, encoding="utf-8", newline="\n")
    (OUT / "_headers").write_text(HEADERS, encoding="utf-8", newline="\n")

    z = HERE / "whole_site_upload.zip"
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
        for p in sorted(OUT.rglob("*")):
            if p.is_file():
                zf.write(p, p.relative_to(OUT).as_posix())
    files = [p for p in OUT.rglob("*") if p.is_file()]
    print(f"Built {OUT.relative_to(ROOT)}: {len(files)} files, {sum(p.stat().st_size for p in files) / 1048576:.1f} MB")
    print(f"Zip {z.name}: {z.stat().st_size / 1048576:.1f} MB")


# offline helper for the app at the front: caches only the app's own files, never the tools, documents or downloads
SW = """// Offline support for the app: its page and icons are cached on first visit.
const CACHE = "academics-site-v1";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];
const mine = u => { const p = new URL(u).pathname, base = new URL(self.registration.scope).pathname;
  return p === base || CORE.some(c => c !== "./" && p === base + c.slice(2)); };
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !mine(e.request.url)) return;   // tools, documents, downloads: straight from the server
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request).then(h => h || caches.match("./index.html"))));
});
"""

REDIRECT = """<!doctype html><html lang="en"><head><meta charset="utf-8">
""" + NOINDEX + """<meta http-equiv="refresh" content="0; url=../"><title>Academics</title></head>
<body><a href="../">Open the academics app</a></body></html>
"""


NOT_FOUND = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
""" + NOINDEX + """<title>Not found</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F6F7FB;color:#0E1A3A;font:15px/1.5 Inter,system-ui,sans-serif;padding:16px}
@media (prefers-color-scheme:dark){body{background:#0B1220;color:#E6EAF2}}a{color:#2B3C88}@media (prefers-color-scheme:dark){a{color:#8FA3FF}}</style></head>
<body><div><h1>Page not found</h1><p><a href="#" onclick="var p=location.pathname.split('/');location.href=location.hostname.endsWith('github.io')?'/'+p[1]+'/':'/';return false">Open the academics app</a></p></div></body></html>
"""

HTACCESS = """# Academics platform (this folder only). Works on cPanel, Hostinger and other Apache / LiteSpeed hosting.
Options -Indexes
DirectoryIndex index.html
ErrorDocument 404 /404.html
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{HTTPS} off
  RewriteCond %{HTTP:X-Forwarded-Proto} !https
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
</IfModule>
AddType application/manifest+json .webmanifest
AddType application/vnd.android.package-archive .apk
<IfModule mod_headers.c>
  Header always set X-Robots-Tag "noindex, nofollow"
  Header always set X-Content-Type-Options "nosniff"
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"
  # pages and the offline helper must never be served stale, or phones keep an old version
  <FilesMatch "\\.(html|js|webmanifest)$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
  <FilesMatch "\\.(png|pdf)$">
    Header set Cache-Control "max-age=604800"
  </FilesMatch>
</IfModule>
"""

HEADERS = """# Academics platform: headers for Netlify / Cloudflare Pages (same rules as .htaccess)
/*
  X-Robots-Tag: noindex, nofollow
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Cache-Control: no-cache
/app/manifest.webmanifest
  Content-Type: application/manifest+json
/downloads/AcademicsApp.apk
  Content-Type: application/vnd.android.package-archive
"""

if __name__ == "__main__":
    main()

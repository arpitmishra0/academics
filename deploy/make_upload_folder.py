"""Make the ready-to-upload folder for app.<their domain>: deploy/app_subdomain/ plus deploy/app_subdomain_upload.zip.

Run again after every change to app/academics_app.html (and after filling CONFIG for live mode):
    python deploy/make_upload_folder.py
It rebuilds the phone-install files (iphone/make_app_web.py), then adds what a public host needs:
the "keep out of Google" line, robots.txt, .htaccess (HTTPS, no stale copies, safety headers) for cPanel/Apache
hosting, and _headers (the same rules) for Netlify. Netlify: drag the app_subdomain folder onto app.netlify.com/drop.
Upload the CONTENTS of app_subdomain/ (or the zip, then Extract) into the subdomain's own folder only.
"""
import pathlib, shutil, subprocess, sys, zipfile

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
SRC = ROOT / "iphone" / "app_web"
OUT = HERE / "app_subdomain"

subprocess.run([sys.executable, str(ROOT / "iphone" / "make_app_web.py")], check=True)

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir()
for p in SRC.iterdir():
    shutil.copy2(p, OUT / p.name)

page = (OUT / "index.html").read_text(encoding="utf-8")
assert page.count("<title>") == 1
page = page.replace("<title>", '<meta name="robots" content="noindex,nofollow">\n<title>', 1)
(OUT / "index.html").write_text(page, encoding="utf-8", newline="\n")
live = "supabaseUrl:''" not in page

(OUT / "robots.txt").write_text("User-agent: *\nDisallow: /\n", encoding="utf-8", newline="\n")

(OUT / ".htaccess").write_text("""# Academics app (this subdomain only). Works on cPanel, Hostinger and other Apache / LiteSpeed hosting.
# It affects only this folder, never the main website.
Options -Indexes
DirectoryIndex index.html

<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{HTTPS} off
  RewriteCond %{HTTP:X-Forwarded-Proto} !https
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
</IfModule>

AddType application/manifest+json .webmanifest

<IfModule mod_headers.c>
  Header always set X-Robots-Tag "noindex, nofollow"
  Header always set X-Content-Type-Options "nosniff"
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"
  # the page and the offline helper must never be served stale, or phones keep an old version
  <FilesMatch "^(index\\.html|sw\\.js|manifest\\.webmanifest)$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
  <FilesMatch "\\.png$">
    Header set Cache-Control "max-age=604800"
  </FilesMatch>
</IfModule>
""", encoding="utf-8", newline="\n")

# Netlify (and Cloudflare Pages) ignore .htaccess and read _headers instead; Apache hosting ignores _headers.
# Netlify always uses HTTPS, so no redirect rule is needed. Files are listed one by one (no wildcards in the middle).
(OUT / "_headers").write_text("""# Academics app: headers for Netlify / Cloudflare Pages (same rules as .htaccess)
/*
  X-Robots-Tag: noindex, nofollow
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

# the page and the offline helper must never be served stale, or phones keep an old version
/
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/manifest.webmanifest
  Content-Type: application/manifest+json
  Cache-Control: no-cache

/icon-180.png
  Cache-Control: public, max-age=604800
/icon-192.png
  Cache-Control: public, max-age=604800
/icon-512.png
  Cache-Control: public, max-age=604800
""", encoding="utf-8", newline="\n")
icons = sorted(p.name for p in OUT.glob("icon-*.png"))
assert icons == ["icon-180.png", "icon-192.png", "icon-512.png"], f"icons changed, update _headers: {icons}"

z = HERE / "app_subdomain_upload.zip"
with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as f:
    for p in sorted(OUT.iterdir()):
        f.write(p, p.name)
print("Built", OUT, sorted(p.name for p in OUT.iterdir()))
print("Zip", z.name, z.stat().st_size, "bytes")
print("Mode:", "LIVE (Supabase CONFIG filled)" if live else "DEMO (CONFIG empty: dummy data on each device)")

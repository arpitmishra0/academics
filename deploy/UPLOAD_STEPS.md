# Putting the app on app.&lt;their domain&gt; (without touching their website)

**Ask the institute first.** Tell whoever manages the website that you will add one subdomain with its own folder. Nothing of theirs changes.

## What to upload
Everything **inside** `deploy/app_subdomain/` (or `deploy/app_subdomain_upload.zip`, then Extract):

| File | What it is |
|---|---|
| `index.html` | the app (with the "keep out of Google" line) |
| `manifest.webmanifest`, `sw.js`, `icon-*.png` | home-screen install and offline use on phones |
| `.htaccess` | HTTPS only, no stale copies on phones, safety headers. Affects this folder only |
| `robots.txt` | tells search engines not to list the app |

`.htaccess` starts with a dot, so some file managers hide it. Turn on "Show hidden files" to check it is there.

## Steps
1. **Backup:** in the hosting panel, download a full backup of the website (just in case).
2. **Subdomain:** cPanel → *Domains* (or *Subdomains*); Hostinger hPanel → *Domains → Subdomains*; enter `app`.
   Note the folder it creates (for example `public_html/app` or `app.theirdomain.com`). **Use only that folder.**
3. **HTTPS:** cPanel → *SSL/TLS Status* → *Run AutoSSL*; hPanel → *Security → SSL* → install the free one for `app.theirdomain.com`.
   It can take up to an hour to appear.
4. **Upload:** *File Manager* → open the subdomain's folder → *Upload* `app_subdomain_upload.zip` → right-click → *Extract*
   → delete the zip. The folder should now hold the 8 files in the table above, directly (not inside another folder).
5. **Check:** open `https://app.theirdomain.com` on a computer and a phone. The sign-in screen should appear with a padlock.
   - Android (Chrome): menu → *Add to Home screen* / *Install app*.
   - iPhone (Safari): Share → *Add to Home Screen*.
6. **Optional link:** ask the website manager to add a menu item "Student / Parent login" → `https://app.theirdomain.com`.
   It's the only change to their site, and it's easy to remove.

## Or: Netlify (free, no hosting panel needed)
1. Run `python deploy/make_upload_folder.py` (the folder already has `_headers`, Netlify's version of `.htaccess`).
2. Sign in at netlify.com, open **app.netlify.com/drop**, and drag the `deploy/app_subdomain` folder onto it.
3. You get `https://<name>.netlify.app`. **Site configuration → Change site name** picks the name.
4. Own subdomain: **Domain management → Add a domain** → `app.theirdomain.com`, then add the CNAME record
   Netlify shows at the domain's DNS. HTTPS is switched on by Netlify.
5. Updating: rebuild the folder, then drag it onto the site's **Deploys** page. The link stays the same.

## Updating later
1. Change `app/academics_app.html`.
2. Run `python deploy/make_upload_folder.py`.
3. Upload only the new `index.html` (and `sw.js` if it changed), replacing the old one.

Bump `VERSION` in `iphone/make_app_web.py` when you want installed phones to drop their offline copy at once. Otherwise phones pick up the new page the next time they open it online.

## Demo or live
- **Live mode:** set `CONFIG` in `app/academics_app.html` (the Supabase Project URL and the publishable key only) and rebuild. The script prints `Mode: LIVE` or `Mode: DEMO` at the end.
- **Demo mode (CONFIG empty):** each phone keeps its own dummy data, so it's fine for showing the institute but not for real use.

The data stays on Supabase. Their hosting only serves these 8 small files (about 250 KB), so its speed and limits don't matter.

## Removing it
Delete the subdomain in the panel, then delete its folder. The main website is unaffected.

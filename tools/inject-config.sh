#!/bin/sh
# Fills the Supabase address and key into index.html at deploy time (GitHub Pages workflow and Vercel build).
# Needs SUPABASE_URL and SUPABASE_KEY (the publishable / anon key, never the secret service key).
# Stops the deploy if they are missing, so a site never goes out without its server.
set -eu
: "${SUPABASE_URL:?SUPABASE_URL is not set (GitHub: Settings > Secrets > Actions; Vercel: Settings > Environment Variables)}"
: "${SUPABASE_KEY:?SUPABASE_KEY is not set (GitHub: Settings > Secrets > Actions; Vercel: Settings > Environment Variables)}"
case "$SUPABASE_URL" in https://*) ;; *) echo "SUPABASE_URL must start with https://" >&2; exit 1;; esac
case "$SUPABASE_KEY" in *[!A-Za-z0-9._-]*) echo "SUPABASE_KEY has unexpected characters" >&2; exit 1;; esac
case "$SUPABASE_URL" in *[!A-Za-z0-9.:/_-]*) echo "SUPABASE_URL has unexpected characters" >&2; exit 1;; esac
grep -q "__SUPABASE_URL__" index.html || { echo "index.html has no __SUPABASE_URL__ placeholder" >&2; exit 1; }
sed -i.bak -e "s|__SUPABASE_URL__|$SUPABASE_URL|" -e "s|__SUPABASE_KEY__|$SUPABASE_KEY|" index.html && rm -f index.html.bak
echo "Supabase settings filled in."

"""Wrap student_portal.html in a full HTML document (doctype, viewport, base reset) for the Android WebView.
The published web page gets this skeleton from the host; the APK has to bring its own."""
import sys, pathlib

src, dst = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
body = src.read_text(encoding="utf-8").replace('<meta charset="utf-8">', '', 1)
head = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>
:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
body{margin:0;font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-tap-highlight-color:transparent}
img{max-width:100%}
[hidden]{display:none!important}
</style>
"""
dst.parent.mkdir(parents=True, exist_ok=True)
dst.write_text(head + body + "\n</html>\n", encoding="utf-8")
print("wrote", dst)

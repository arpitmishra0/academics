"""Join the feature files in src/ into the single app page app/academics_app.html.

    python build_app.py          build the page only
    python build_app.py --all    build the page, then the iPhone web app, the upload folder, the Android APK and the
                                 whole website (deploy/whole_site: app, demo, tools, documents, downloads)

Edit the files in src/, never app/academics_app.html (it is overwritten by every build).
The order of the parts is in src/build_order.txt. All parts share one page, so a function in one file
can call a function in any other file; only code that runs at once (start.js) needs the others loaded first.
"""
import pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
OUT = ROOT / "app" / "academics_app.html"
BANNER = b"<!-- Built from src/ by build_app.py: edit the files in src/, not this file. -->\n"


def parts():
    out = []
    for n, line in enumerate((SRC / "build_order.txt").read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        p = SRC / line
        if not p.is_file():
            sys.exit(f"build_order.txt line {n}: {line} not found")
        out.append(p)
    listed = {p.resolve() for p in out}
    for p in SRC.rglob("*"):
        if p.is_file() and p.suffix in (".js", ".css", ".html") and p.resolve() not in listed:
            print(f"  note: {p.relative_to(SRC).as_posix()} is not in build_order.txt, so it is not in the app")
    return out


def join(banner=True):
    chunks = []
    for p in parts():
        b = p.read_bytes().replace(b"\r\n", b"\n")
        chunks.append(b if b.endswith(b"\n") else b + b"\n")
    page = b"".join(chunks)
    if banner:
        first = page.index(b"\n") + 1          # after <!doctype html>
        page = page[:first] + BANNER + page[first:]
    return page


def main():
    page = join()
    OUT.write_bytes(page)
    n = page.count(b"\n")
    print(f"Built {OUT.relative_to(ROOT)}  ({len(page) // 1024} KB, {n} lines)")
    subprocess.run([sys.executable, str(ROOT / "backend" / "localtest" / "make_local_page.py")], check=True)   # local-test and demo copies
    if "--all" in sys.argv:
        py = sys.executable
        subprocess.run([py, str(ROOT / "deploy" / "make_upload_folder.py")], check=True)   # also rebuilds iphone/app_web
        subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
                        str(ROOT / "android" / "build_app_apk.ps1")], check=True)
        subprocess.run([py, str(ROOT / "deploy" / "make_whole_site.py")], check=True)   # one website with everything


if __name__ == "__main__":
    main()

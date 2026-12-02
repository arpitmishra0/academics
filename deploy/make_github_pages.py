"""Copy the website (deploy/whole_site) into deploy/github_pages, the ONLY folder that goes to GitHub.

The project folder itself is never pushed: it holds backend/admin/.env (the secret key), the logins_to_hand_out
files with first passwords, backups and the proposal. Only the finished website is copied here.

    python deploy/make_whole_site.py      (or build_app.py --all)
    python deploy/make_github_pages.py    copies the site in and makes a commit
    git -C deploy/github_pages push      sends it to GitHub (GitHub Pages then publishes it in about a minute)
Live at https://arpitmishra0.github.io/academics/ (repo github.com/arpitmishra0/academics).
"""
import pathlib, shutil, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
SITE = HERE / "whole_site"
OUT = HERE / "github_pages"
NEVER = (".env", "logins_to_hand_out", ".sql", ".py", ".pptx")   # safety net: none of these belong on the website

if not (SITE / "index.html").is_file():
    sys.exit("Run python deploy/make_whole_site.py first.")
bad = [p for p in SITE.rglob("*") if p.is_file() and any(n in p.name for n in NEVER)]
if bad:
    sys.exit("Stopped: these must not go public: " + ", ".join(str(p) for p in bad))

OUT.mkdir(exist_ok=True)
for p in OUT.iterdir():                      # clear the old copy, keep git's folder and GitHub's publish workflow
    if p.name not in (".git", ".github"):
        shutil.rmtree(p) if p.is_dir() else p.unlink()
for p in SITE.iterdir():
    (shutil.copytree if p.is_dir() else shutil.copy2)(p, OUT / p.name)
(OUT / ".nojekyll").write_text("", encoding="utf-8")   # GitHub Pages: serve files as they are
(OUT / "README.md").write_text("# Academics platform\n\nThe website: start page, the academics app (`app/`), a demo (`demo/`), "
                               "tools, documents and downloads.\nBuilt on the office PC; do not edit here.\n", encoding="utf-8", newline="\n")
print(f"Copied the website into {OUT}")

if (OUT / ".git").is_dir():
    git = lambda *a: subprocess.run(["git", "-C", str(OUT), *a], check=True)
    subprocess.run(["git", "-C", str(OUT), "pull", "-q", "--ff-only", "origin", "main"])   # take anything GitHub added first
    git("add", "-A")
    if subprocess.run(["git", "-C", str(OUT), "diff", "--cached", "--quiet"]).returncode:
        git("commit", "-q", "-m", "Update the website\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>")
        print("Committed. Send it with:  git -C deploy/github_pages push")
    else:
        print("Nothing changed since the last commit.")

"""Make a 100-sheet test batch for the OMR checker, from the institute's real sheet PDFs.

samples/batch100/
  scans_60.pdf     60 scanner-style pages (150 dpi greyscale, small skew, some upside down)
  photos/*.jpg     40 phone-style photos (table background, perspective, uneven light, blur)
  keys.json        answer key per sheet type
  truth.json       what was filled on every sheet + which problems were planted on purpose

Planted problems: double marks, faint marks, erased marks (light smudge next to an answer),
missing roll digits, sloppy off-centre marks, upside-down pages.
"""
import io, json, os, random
import numpy as np
import pymupdf as fitz
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = r"D:\Live_Profile\Downloads"
PDFS = {"khoj": "Khoj OMR_5 to 11 std_Single Col. convert.pdf",
        "jee": "JEE Mains_Section 1 & 2_PCM.pdf",
        "found": "Foundation_112040 Standard 200B.pdf"}
OUT = os.path.join(HERE, "samples", "batch100")
NUMS = ["12", "45", "4.5", "-3", "3/4", "7", "2.5", "-12", "100", "9/2"]
random.seed(2026)
np.random.seed(2026)

js = open(os.path.join(HERE, "omr_templates.js"), encoding="utf-8").read()
T = {t["id"]: t for t in json.loads(js[js.index("=") + 1: js.rindex(";")])}
os.makedirs(os.path.join(OUT, "photos"), exist_ok=True)

# ---------- answer keys ----------
keys = {}
for tid, t in T.items():
    qs = sorted({g["n"] for g in t["groups"] if g["t"] == "q"})
    nums = sorted({g["n"] for g in t["groups"] if g["t"] == "nc"})
    letters = [random.choice("ABCD") for _ in qs]
    keys[tid] = {"mcq": " ".join("".join(letters[i:i + 5]) for i in range(0, len(letters), 5)),
                 "num": ", ".join(f"{n}={random.choice(NUMS)}" for n in nums),
                 "A": dict(zip(qs, ["ABCD".index(c) for c in letters]))}


def render(tid, pxmm):
    page = fitz.open(os.path.join(SRC, PDFS[tid]))[0]
    z = pxmm * 25.4 / 72
    pix = page.get_pixmap(matrix=fitz.Matrix(z, z), colorspace=fitz.csGRAY, alpha=False)
    return Image.frombytes("L", (pix.width, pix.height), pix.samples)


BASE = {}


def fill_sheet(tid, pxmm, sloppy):
    t = T[tid]
    G = t["groups"]
    if (tid, pxmm) not in BASE:
        BASE[(tid, pxmm)] = render(tid, pxmm)
    im = BASE[(tid, pxmm)].copy()
    d = ImageDraw.Draw(im)
    truth = [None] * len(G)
    expect = {}
    marks = []  # (gi, oi, grey)
    # fields
    for gi, g in enumerate(G):
        if g["t"] == "f":
            truth[gi] = random.randrange(len(g["o"]))
    # multiple choice
    qgi = {g["n"]: gi for gi, g in enumerate(G) if g["t"] == "q"}
    for n, gi in qgi.items():
        key, r = keys[tid]["A"][n], random.random()
        truth[gi] = key if r < 0.7 else (key + random.randint(1, 3)) % 4 if r < 0.88 else None
    # numeric
    if tid == "jee":
        knum = dict(p.split("=") for p in keys[tid]["num"].split(", "))
        for n in sorted({g["n"] for g in G if g["t"] == "nc"}):
            val = knum[str(n)] if random.random() < 0.7 else random.choice(NUMS)
            cols = sorted([(g["i"], gi) for gi, g in enumerate(G) if g["t"] == "nc" and g["n"] == n])
            mg = next(gi for gi, g in enumerate(G) if g["t"] == "nm" and g["n"] == n)
            s = val
            if s.startswith("-"):
                truth[mg] = 0
                s = s[1:]
            for i, ch in enumerate(s):
                gi = cols[i][1]
                truth[gi] = [o[2] for o in G[gi]["o"]].index(ch)
    for gi, v in enumerate(truth):
        if v is not None:
            marks.append([gi, v, random.randint(25, 85)])
    # planted problems
    plain = [gi for gi in qgi.values() if truth[gi] is not None]
    random.shuffle(plain)
    if random.random() < 0.25:  # double mark
        gi = plain.pop()
        other = (truth[gi] + random.randint(1, 3)) % 4
        marks.append([gi, other, random.randint(30, 80)])
        truth[gi] = None
        expect[gi] = "More than one answer"
    if random.random() < 0.25:  # faint mark
        gi = plain.pop()
        for m in marks:
            if m[0] == gi:
                m[2] = random.randint(172, 182)
        expect[gi] = "Faint mark"
    if random.random() < 0.2:  # erased mark left as a light smudge
        gi = plain.pop()
        other = (truth[gi] + random.randint(1, 3)) % 4
        marks.append([gi, other, random.randint(196, 204)])
        expect[gi] = "Second light mark (erased?)"
    if random.random() < 0.12:  # roll digit left blank
        rg = [gi for gi, g in enumerate(G) if g["t"] == "f" and g["f"] == "roll"]
        gi = random.choice(rg)
        marks = [m for m in marks if m[0] != gi]
        truth[gi] = None
        expect[gi] = "Not marked"
    r = t["r"] * pxmm
    off = 0.45 if sloppy else 0.2
    for gi, oi, grey in marks:
        x, y = G[gi]["o"][oi][:2]
        cx = (x + random.uniform(-off, off)) * pxmm
        cy = (y + random.uniform(-off, off)) * pxmm
        rx, ry = r * random.uniform(0.78, 0.95), r * random.uniform(0.72, 0.9)
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=grey)
    return im, truth, expect


def noise(im, amp):
    a = np.asarray(im).astype(np.int16) + np.random.randint(-amp, amp + 1, (im.height, im.width))
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def persp_coeffs(dst, src):
    """PIL wants coefficients mapping OUTPUT points (dst) to INPUT points (src)."""
    A, b = [], []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); b.append(v)
    return np.linalg.solve(np.array(A, float), np.array(b, float)).tolist()


types = ["khoj", "jee", "found"]
truth_all, pdf = [], fitz.open()
for i in range(100):
    tid = types[i % 3]
    photo = i >= 60
    sloppy = random.random() < 0.15
    flip = random.random() < 0.12
    if not photo:
        im, truth, expect = fill_sheet(tid, 150 / 25.4, sloppy)
        im = im.filter(ImageFilter.GaussianBlur(0.5))
        im = im.rotate(random.uniform(-2, 2) + (180 if flip else 0), resample=Image.BICUBIC, fillcolor=255)
        im = noise(im, 6)
        buf = io.BytesIO(); im.save(buf, "JPEG", quality=80)
        p = pdf.new_page(width=595.3, height=841.9); p.insert_image(p.rect, stream=buf.getvalue())
        name = f"scans_60.pdf · page {i + 1}"
    else:
        im, truth, expect = fill_sheet(tid, 6, sloppy)
        if flip:
            im = im.rotate(180)
        W, H = 1600, 2100
        bg = Image.new("L", (W, H), random.randint(70, 140))
        bg = noise(bg, 25).filter(ImageFilter.GaussianBlur(2))
        sw, sh = im.size
        sc = 0.86 * H / sh * random.uniform(0.9, 1.0)
        cw, ch = sw * sc, sh * sc
        x0, y0 = (W - cw) / 2 + random.uniform(-40, 40), (H - ch) / 2 + random.uniform(-40, 40)
        j = lambda: random.uniform(-0.035, 0.035) * cw
        quad = [(x0 + j(), y0 + j()), (x0 + cw + j(), y0 + j()), (x0 + cw + j(), y0 + ch + j()), (x0 + j(), y0 + ch + j())]
        warped = im.transform((W, H), Image.PERSPECTIVE, persp_coeffs(quad, [(0, 0), (sw, 0), (sw, sh), (0, sh)]), Image.BICUBIC, fillcolor=0)
        mask = Image.new("L", im.size, 255).transform((W, H), Image.PERSPECTIVE, persp_coeffs(quad, [(0, 0), (sw, 0), (sw, sh), (0, sh)]), Image.BILINEAR, fillcolor=0)
        bg.paste(warped, (0, 0), mask)
        gx, gy = np.meshgrid(np.linspace(0, 1, W), np.linspace(0, 1, H))
        a0, ax, ay = random.uniform(0.85, 1.0), random.uniform(-0.18, 0.05), random.uniform(-0.18, 0.05)
        light = a0 + ax * gx + ay * gy
        out = (np.asarray(bg).astype(np.float32) * light).clip(0, 255).astype(np.uint8)
        im = noise(Image.fromarray(out).filter(ImageFilter.GaussianBlur(random.uniform(0.6, 1.1))), 8)
        name = f"photo_{i + 1:03d}.jpg"
        im.save(os.path.join(OUT, "photos", name), "JPEG", quality=85)
    truth_all.append({"i": i, "name": name, "tid": tid, "style": "photo" if photo else "scan",
                      "flip": flip, "sloppy": sloppy, "v": truth, "expect": expect})
    if i % 10 == 9:
        print("made", i + 1)
pdf.save(os.path.join(OUT, "scans_60.pdf"), deflate=True)
json.dump(truth_all, open(os.path.join(OUT, "truth.json"), "w"))
json.dump({k: {"mcq": v["mcq"], "num": v["num"]} for k, v in keys.items()}, open(os.path.join(OUT, "keys.json"), "w"), indent=1)
print("done:", os.path.getsize(os.path.join(OUT, "scans_60.pdf")) // 1024 // 1024, "MB pdf")

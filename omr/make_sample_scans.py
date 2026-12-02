"""Make samples/sample_scans.pdf: one filled sheet of each institute OMR type, like a 200 dpi
scanner PDF (greyscale, slightly skewed, the JEE page upside down), plus samples/sample_truth.json
with what was filled. Used to test the checker's PDF path."""
import io, json, os, random
import numpy as np
import pymupdf as fitz
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = r"D:\Live_Profile\Downloads"
PDFS = {"khoj": "Khoj OMR_5 to 11 std_Single Col. convert.pdf",
        "jee": "JEE Mains_Section 1 & 2_PCM.pdf",
        "found": "Foundation_112040 Standard 200B.pdf"}
DPI = 200
PXMM = DPI / 25.4
random.seed(7)

js = open(os.path.join(HERE, "omr_templates.js"), encoding="utf-8").read()
T = {t["id"]: t for t in json.loads(js[js.index("=") + 1: js.rindex(";")])}
os.makedirs(os.path.join(HERE, "samples"), exist_ok=True)
out = fitz.open()
truth = []
for tid, fn in PDFS.items():
    t = T[tid]
    page = fitz.open(os.path.join(SRC, fn))[0]
    z = DPI / 72
    pix = page.get_pixmap(matrix=fitz.Matrix(z, z), colorspace=fitz.csGRAY, alpha=False)
    im = Image.frombytes("L", (pix.width, pix.height), pix.samples).convert("L")
    d = ImageDraw.Draw(im)
    picks = {}
    for gi, g in enumerate(t["groups"]):
        if g["t"] in ("f", "q"):
            if g["t"] == "q" and random.random() < 0.1:
                continue
            picks[gi] = random.randrange(len(g["o"]))
    if tid == "jee":  # numeric answers: Q21 = 4.5, Q46 = -12, Q71 = 3/4
        def col(n, i): return next(gi for gi, g in enumerate(t["groups"]) if g["t"] == "nc" and g["n"] == n and g["i"] == i)
        def minus(n): return next(gi for gi, g in enumerate(t["groups"]) if g["t"] == "nm" and g["n"] == n)
        for n, s in [(21, "4.5"), (46, "-12"), (71, "3/4")]:
            if s[0] == "-":
                picks[minus(n)] = 0
                s = s[1:]
            for i, ch in enumerate(s):
                gi = col(n, i)
                picks[gi] = [o[2] for o in t["groups"][gi]["o"]].index(ch)
    r = t["r"] * 0.85 * PXMM
    for gi, oi in picks.items():
        x, y = t["groups"][gi]["o"][oi][:2]
        cx, cy = x * PXMM + random.uniform(-1, 1), y * PXMM + random.uniform(-1, 1)
        d.ellipse([cx - r, cy - r * 0.95, cx + r, cy + r * 0.95], fill=random.randint(35, 70))
    im = im.filter(ImageFilter.GaussianBlur(0.7))
    ang = random.uniform(-1.5, 1.5) + (180 if tid == "jee" else 0)
    im = im.rotate(ang, resample=Image.BICUBIC, expand=False, fillcolor=255)
    a = np.asarray(im).astype(np.int16) + np.random.randint(-6, 7, (im.height, im.width))
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=85)
    p = out.new_page(width=595.3, height=841.9)
    p.insert_image(p.rect, stream=buf.getvalue())
    truth.append({"tid": tid, "v": [picks.get(gi) for gi in range(len(t["groups"]))]})
out.save(os.path.join(HERE, "samples", "sample_scans.pdf"))
json.dump(truth, open(os.path.join(HERE, "samples", "sample_truth.json"), "w"))
print("wrote samples/sample_scans.pdf,", len(truth), "pages")

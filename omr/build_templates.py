"""Build omr_templates.js from the institute's OMR sheet PDFs.

Reads the vector circles in each PDF (exact positions in mm), groups them into
fields and questions, measures each empty circle's printed darkness (letters
inside circles), and stores a small reference picture for orientation and
sheet-type detection plus a sheet image for the demo generator.

Usage:  python build_templates.py   (PDF paths below)
"""
import base64, io, json, os
import numpy as np
import pymupdf as fitz
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = r"D:\Live_Profile\Downloads"
PDFS = {
    "khoj": os.path.join(SRC, "Khoj OMR_5 to 11 std_Single Col. convert.pdf"),
    "jee": os.path.join(SRC, "JEE Mains_Section 1 & 2_PCM.pdf"),
    "found": os.path.join(SRC, "Foundation_112040 Standard 200B.pdf"),
}
MM = 25.4 / 72
PXMM = 12  # analysis render, px per mm


def circles(page):
    seen = {}
    for dr in page.get_drawings():
        r = dr["rect"]
        w, h = r.width * MM, r.height * MM
        if 1.2 < w < 9 and abs(w - h) < 0.35 and any(it[0] == "c" for it in dr["items"]):
            cx, cy = (r.x0 + r.x1) / 2 * MM, (r.y0 + r.y1) / 2 * MM
            k = (round(cx, 1), round(cy, 1))
            if k not in seen or w > seen[k][2]:
                seen[k] = (cx, cy, w)
    return list(seen.values())


def near(cs, x, y, tol=0.8):
    best = min(cs, key=lambda c: (c[0] - x) ** 2 + (c[1] - y) ** 2)
    assert abs(best[0] - x) < tol and abs(best[1] - y) < tol, (x, y, best)
    return best


def col(cs, x, y0, y1, tol=0.5):
    return sorted([c for c in cs if abs(c[0] - x) < tol and y0 < c[1] < y1], key=lambda c: c[1])


def khoj(cs):
    G, S = [], []
    for i, x in enumerate([61.88, 66.88, 71.88, 76.88, 81.88]):
        c = col(cs, x, 30, 82)
        assert len(c) == 10, (x, len(c))
        G.append({"t": "f", "f": "roll", "i": i, "o": [(p[0], p[1], str(d)) for d, p in enumerate(c)]})
    c = col(cs, 99.3, 30, 70, 0.7)
    assert len(c) == 7, len(c)
    G.append({"t": "f", "f": "class", "i": 0, "o": [(p[0], p[1], f"{5 + d}th") for d, p in enumerate(c)]})
    rows = [p[1] for p in col(cs, 39.22, 95, 285)]
    assert len(rows) == 40
    for part, bx in enumerate([39.22, 80.22, 121.22, 162.22]):
        for r, y in enumerate(rows):
            G.append({"t": "q", "n": part * 40 + r + 1,
                      "o": [(*near(cs, bx + o * 5, y)[:2], "ABCD"[o]) for o in range(4)]})
        S.append({"name": f"Part {['I','II','III','IV'][part]}", "from": part * 40 + 1, "to": part * 40 + 40})
    F = [{"id": "roll", "label": "Roll number"}, {"id": "class", "label": "Class"}]
    return G, S, F


def jee(cs):
    G, S = [], []
    xs = [14.74, 19.15, 23.55, 27.95, 32.36, 36.76, 41.16, 45.56, 49.97, 54.37]
    for i, x in enumerate(xs):
        c = col(cs, x, 20, 75)
        assert len(c) == 10, (x, len(c))
        G.append({"t": "f", "f": "roll", "i": i, "o": [(p[0], p[1], str(d)) for d, p in enumerate(c)]})
    for s, (name, y0, y1) in enumerate([("Physics", 80, 150), ("Chemistry", 150, 220), ("Mathematics", 220, 290)]):
        base = s * 25
        rows = [p[1] for p in col(cs, 16.95, y0, y1)]
        assert len(rows) == 10, len(rows)
        for half, ox in enumerate([16.95, 43.36]):
            for r, y in enumerate(rows):
                G.append({"t": "q", "n": base + half * 10 + r + 1,
                          "o": [(*near(cs, ox + o * 4.4, y)[:2], "ABCD"[o]) for o in range(4)]})
        # numeric grids: rows are '/', '.', '0', '1'..'9'
        ry = sorted({round(p[1], 1) for p in cs if 74 < p[0] < 92 and y0 < p[1] < y1})
        assert len(ry) == 12, ry
        labels = ["/", "."] + [str(d) for d in range(10)]
        for b, bx in enumerate([76.38, 102.8, 129.21, 155.63, 182.05]):
            n = base + 21 + b
            for i in range(4):
                c = col(cs, bx + i * 4.4, y0, y1, 0.6)
                c = [p for p in c if p[1] < max(ry) + 1]
                o = [(p[0], p[1], labels[min(range(12), key=lambda k: abs(ry[k] - p[1]))]) for p in c]
                G.append({"t": "nc", "n": n, "i": i, "o": o})
            m = [p for p in cs if abs(p[0] - (bx - 4.4)) < 0.7 and y0 < p[1] < y1 and p[2] > 2.8]
            assert len(m) == 1, (bx, m)
            G.append({"t": "nm", "n": n, "o": [(m[0][0], m[0][1], "-")]})
        S.append({"name": name, "from": base + 1, "to": base + 25})
    F = [{"id": "roll", "label": "Roll number"}]
    return G, S, F


def found(cs):
    G = []
    xs = [26.26 + i * 5.08 for i in range(10)]
    lab = [str(d) for d in range(1, 10)] + ["0"]
    for fid, (y0, y1) in [("roll", (90, 142)), ("testid", (160, 211))]:
        for i, x in enumerate(xs):
            c = col(cs, x, y0, y1)
            assert len(c) == 10, (fid, x, len(c))
            G.append({"t": "f", "f": fid, "i": i, "o": [(p[0], p[1], lab[d]) for d, p in enumerate(c)]})
    rows = [p[1] for p in col(cs, 87.22, 25, 275)]
    assert len(rows) == 50, len(rows)
    for b, bx in enumerate([87.22, 117.7, 148.18, 178.66]):
        for r, y in enumerate(rows):
            G.append({"t": "q", "n": b * 50 + r + 1,
                      "o": [(*near(cs, bx + o * 5.08, y)[:2], "ABCD"[o]) for o in range(4)]})
    S = [{"name": f"Q {a}–{a + 49}", "from": a, "to": a + 49} for a in (1, 51, 101, 151)]
    F = [{"id": "roll", "label": "Roll number"}, {"id": "testid", "label": "Test ID"}]
    return G, S, F


SPEC = {
    "khoj": dict(name="Khoj · classes 5–11 · 160 questions", fn=khoj, shape="circle", mk_mm=6.25,
                 markers=[(13.17, 13.79), (196.69, 13.79), (13.17, 280.49), (196.69, 280.49)],
                 mark=dict(c=4, w=-1, nc=4, nw=0)),
    "jee": dict(name="JEE Main · PCM · 60 MCQ + 15 numeric", fn=jee, shape="square", mk_mm=1.8,
                markers=[(5.9, 15.2), (204.1, 15.2), (5.9, 288.1), (204.1, 288.1)],
                mark=dict(c=4, w=-1, nc=4, nw=-1)),
    "found": dict(name="Foundation 200B · 200 questions", fn=found, shape="square", mk_mm=1.8,
                  markers=[(11.0, 26.2), (199.0, 26.2), (11.0, 276.6), (199.0, 276.6)],
                  mark=dict(c=4, w=-1, nc=4, nw=0)),
}


def render(page, pxmm):
    z = pxmm * MM  # px per point
    pix = page.get_pixmap(matrix=fitz.Matrix(z, z), colorspace=fitz.csGRAY, alpha=False)
    return np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width).astype(np.float32)


def base_dark(img, x, y, r):
    """Printed darkness inside an empty circle, same formula as the checker."""
    pts_in, pts_ring = [], []
    ri = r * 0.62
    step = r / 6
    a = -ri
    while a <= ri + 1e-6:
        b = -ri
        while b <= ri + 1e-6:
            if a * a + b * b <= ri * ri:
                pts_in.append((x + a, y + b))
            b += step
        a += step
    for k in range(24):
        t = k / 24 * 2 * np.pi
        pts_ring.append((x + np.cos(t) * r * 1.3, y + np.sin(t) * r * 1.3))
    v = lambda p: img[int(round(p[1] * PXMM)), int(round(p[0] * PXMM))]
    mean = np.mean([v(p) for p in pts_in])
    paper = np.median([v(p) for p in pts_ring])
    return float(max(0.0, min(1.0, (paper - mean) / max(30.0, paper - 20.0))))


def b64(img, fmt, **kw):
    buf = io.BytesIO()
    img.save(buf, fmt, **kw)
    return f"data:image/{fmt.lower()};base64," + base64.b64encode(buf.getvalue()).decode()


def main():
    out = []
    for tid, sp in SPEC.items():
        page = fitz.open(PDFS[tid])[0]
        cs = circles(page)
        G, S, F = sp["fn"](cs)
        diam = sorted(c[2] for c in cs)[len(cs) // 2]
        r = round(diam / 2, 2)
        img = render(page, PXMM)
        for g in G:
            g["o"] = [[round(x, 2), round(y, 2), v, round(base_dark(img, x, y, r), 3)] for x, y, v in g["o"]]
        # reference: 2 mm cells
        h, w = img.shape
        cw = PXMM * 2
        ref = img[: h // cw * cw, : w // cw * cw].reshape(h // cw, cw, w // cw, cw).mean(axis=(1, 3))
        ref_img = Image.fromarray(ref.clip(0, 255).astype(np.uint8))
        demo = Image.fromarray(render(page, 5).clip(0, 255).astype(np.uint8))
        out.append({
            "id": tid, "name": sp["name"], "markers": sp["markers"], "shape": sp["shape"], "mkmm": sp["mk_mm"],
            "r": r, "groups": G, "sections": S, "fields": F, "mark": sp["mark"],
            "ref": b64(ref_img, "PNG"), "refCell": 2, "img": b64(demo, "JPEG", quality=82),
        })
        nq = len({g["n"] for g in G if g["t"] in ("q", "nc")})
        print(tid, "groups", len(G), "questions", nq, "r", r,
              "max empty darkness", max(o[3] for g in G for o in g["o"]))
    with open(os.path.join(HERE, "omr_templates.js"), "w", encoding="utf-8") as f:
        f.write("// Generated by build_templates.py from the institute's OMR sheet PDFs. Do not edit by hand.\n")
        f.write("window.OMR_TEMPLATES=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("wrote omr_templates.js", os.path.getsize(os.path.join(HERE, "omr_templates.js")) // 1024, "KB")


if __name__ == "__main__":
    main()

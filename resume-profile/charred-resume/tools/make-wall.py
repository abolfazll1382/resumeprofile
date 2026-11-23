#!/usr/bin/env python3
"""
make-wall.py: build a wide, seam-aligned charred-wood wall from a small plank photo.

    python3 tools/make-wall.py tools/wood-reference.png assets/img/charred-wood.webp

Options
    --planks N        planks visible across SOURCE                    (default 5)
    --out-planks N    planks across the finished wall (use an even number)  (default 16)
    --plank-px N      width of one finished plank, in image pixels    (default 120)
    --rows A:B        source rows to use; skip very dark/cut-off rows (default 4:480)
    --tone X          brightness of the finished wall, 0 to 1         (default 0.085)
    --cap X           brightest any pixel may be, 0 to 1; tames glints (default 0.32)
    --seed N         changes the random plank order                  (default 7)
    --quality N       WebP quality                                    (default 80)

Why this exists: the reference photo is only 400 px wide. Stretching it over a desktop
screen would look blurry and show five giant planks. Instead this script finds the dark
seams between the planks, cuts out each complete plank, straightens it, evens out its
brightness from top to bottom, and lays out a wider wall from them (random plank, random
mirror, random vertical offset). Every finished plank is exactly --plank-px wide, so the
seams sit at exact multiples of that width and css/styles.css can line its layout grid up
with them (see --wall-planks in the CSS).

Needs: Python 3, Pillow, NumPy.
"""
import argparse
import random

import numpy as np
from PIL import Image, ImageFilter


def luma(a):
    return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722


def moving_avg(v, k):
    k = max(1, int(k) | 1)
    pad = k // 2
    vp = np.pad(v, (pad, pad), mode="edge")
    c = np.cumsum(np.insert(vp, 0, 0.0))
    return (c[k:] - c[:-k]) / k


def refine_min(v, i):
    """Sub-pixel position of the local minimum at index i (parabola through 3 points)."""
    if i <= 0 or i >= len(v) - 1:
        return float(i)
    a, b, c = v[i - 1], v[i], v[i + 1]
    d = a - 2 * b + c
    return float(i) if abs(d) < 1e-12 else i + 0.5 * (a - c) / d


def find_seams(a, planks, y0, y1, band=40):
    """Fit a straight line x = slope*y + intercept to every seam between planks."""
    h, w, _ = a.shape
    lum = luma(a)
    pitch = w / planks
    fits = []
    for s in range(1, planks):
        expect = s * pitch
        ys, xs = [], []
        for yb in range(y0, y1 - band + 1, band // 2):
            col = lum[yb:yb + band, :].mean(axis=0)
            rel = col / (moving_avg(col, 21) + 1e-4)  # narrow dark valleys come out small
            lo = int(max(2, expect - pitch * 0.2))
            hi = int(min(w - 3, expect + pitch * 0.1))
            i = lo + int(np.argmin(rel[lo:hi]))
            ys.append(yb + band / 2)
            xs.append(refine_min(rel, i))
        ys, xs = np.array(ys), np.array(xs)
        keep = np.ones(len(ys), bool)
        p = np.polyfit(ys, xs, 1)
        for _ in range(3):  # throw away bands that a knot or crack pulled off the line
            res = np.abs(np.polyval(p, ys) - xs)
            keep = res < max(1.5, 2 * np.median(res))
            if keep.sum() < 4:
                break
            p = np.polyfit(ys[keep], xs[keep], 1)
        res = np.abs(np.polyval(p, ys) - xs)
        fits.append((float(p[0]), float(p[1]), float(np.median(res[keep]))))
    return fits


def extract_plank(up, fl, fr, fx, fy, r0, r1, out_w):
    """Cut one plank between two fitted seams and straighten it to exactly out_w pixels."""
    wup = up.shape[1]
    idx = np.arange(wup)
    t = (np.arange(out_w) + 0.5) / out_w
    rows = []
    for Y in range(int(round(r0 * fy)), int(round(r1 * fy))):
        y_src = (Y + 0.5) / fy
        xl = (fl[0] * y_src + fl[1]) * fx
        xr = (fr[0] * y_src + fr[1]) * fx
        xs = xl + (xr - xl) * t - 0.5
        rows.append(np.stack([np.interp(xs, idx, up[Y, :, c]) for c in range(3)], axis=-1))
    return np.asarray(rows, dtype=np.float32)


def flatten_rows(plank, sigma_rows):
    """Remove the top-to-bottom light falloff of the photo but keep the grain and knots."""
    m = luma(plank).mean(axis=1)
    ms = moving_avg(m, int(sigma_rows * 2) | 1)
    gain = np.clip(ms.mean() / (ms + 1e-4), 0.6, 1.8)
    return plank * gain[:, None, None]


def quiet_start(plank, length):
    """Choose where a loop of `length` rows should start so both of its ends are plain wood.

    The plank is mirrored at the first and last row of the loop. Picking rows without
    knots or glints there stops knots from showing up as mirrored twins on the mirror line.
    """
    lum = luma(plank)
    hi, lo = np.percentile(lum, 98), np.percentile(lum, 2)
    busy = moving_avg(((lum > hi) | (lum < lo * 0.6)).mean(axis=1), 21)
    starts = np.arange(0, len(busy) - length + 1)
    return int(starts[np.argmin(busy[starts] + busy[starts + length - 1])])


def balance(a, keep_colour=0.3, warm=0.02):
    """Strip most of the colour cast (the photo drifts green and magenta), add a hint of warmth."""
    lum = luma(a)[..., None]
    a = lum + (a - lum) * keep_colour
    return a * np.array([1 + warm, 1.0, 1 - warm], dtype=np.float32)


def soft_clip(a, cap):
    """Roll bright pixels off smoothly so that no pixel is brighter than `cap`.

    The reference has a few glints and sharpening halos. On a dark wall they sparkle and
    make the text on top of them harder to read. Below the knee nothing changes.
    """
    knee = max(0.05, cap - 0.12)
    lum = luma(a)[..., None]
    over = np.maximum(lum - knee, 0.0)
    new = knee + (cap - knee) * (1.0 - np.exp(-over / (cap - knee)))
    gain = np.where(lum > knee, new / np.maximum(lum, 1e-6), 1.0).astype(np.float32)
    return a * gain


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("source")
    ap.add_argument("output")
    ap.add_argument("--planks", type=int, default=5)
    ap.add_argument("--out-planks", type=int, default=16)
    ap.add_argument("--plank-px", type=int, default=120)
    ap.add_argument("--rows", default="4:480")
    ap.add_argument("--tone", type=float, default=0.085)
    ap.add_argument("--cap", type=float, default=0.32)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--quality", type=int, default=80)
    args = ap.parse_args()

    im = Image.open(args.source).convert("RGB")
    w, h = im.size
    r0, r1 = (int(v) for v in args.rows.split(":"))
    src = balance(np.asarray(im).astype(np.float32) / 255.0)

    fits = find_seams(src, args.planks, r0, r1)
    for n, (sl, ic, res) in enumerate(fits, 1):
        print(f"seam {n}: x = {ic:6.1f} {sl:+.4f}*y   (median fit error {res:.2f}px, drift over rows {sl * (r1 - r0):+.1f}px)")

    # Upscale once with Lanczos, then straighten each plank by interpolating along its rows.
    pitch = w / args.planks
    scale = args.plank_px / pitch
    up_w, up_h = round(w * scale), round(h * scale)
    fx, fy = up_w / w, up_h / h
    src_img = Image.fromarray((np.clip(src, 0, 1) * 255 + 0.5).astype(np.uint8))
    up = np.asarray(src_img.resize((up_w, up_h), Image.LANCZOS)).astype(np.float32) / 255.0

    # Only complete planks (between two seams) are used. The two edge planks are cut off.
    planks = []
    for j in range(len(fits) - 1):
        p = extract_plank(up, fits[j], fits[j + 1], fx, fy, r0, r1, args.plank_px)
        p = flatten_rows(p, 60 * scale)
        length = int(round(len(p) * 0.9))  # every plank loops over the same number of rows
        a = quiet_start(p, length)
        print(f"plank {j + 1}: loop rows {a}..{a + length} of {len(p)}")
        planks.append(p[a:a + length])
    means = [float(luma(p).mean()) for p in planks]
    planks = [p * (args.tone / m) for p, m in zip(planks, means)]
    print("plank mean tone before ->", [round(m, 3) for m in means], "after:", args.tone)

    # Lay out the wall. A plank is mirrored top-to-bottom to make a tile that repeats cleanly.
    rng = random.Random(args.seed)
    tones = [0.74, 0.86, 1.0, 1.12]
    tiles, prev = [], [(-1, False), (-1, False)]
    for _ in range(args.out_planks):
        while True:
            s = rng.randrange(len(planks))
            flip = rng.random() < 0.5
            if s != prev[-1][0] and (s, flip) != prev[-2]:
                break
        prev.append((s, flip))
        p = planks[s][:, ::-1] if flip else planks[s]
        tile = np.vstack([p, p[::-1]])
        tile = np.roll(tile, rng.randrange(tile.shape[0]), axis=0) * rng.choice(tones)
        tiles.append(tile)
    wall = np.hstack(tiles)

    # Crisp up the Lanczos softness, then add fine grain so dark areas never band.
    img = Image.fromarray((np.clip(wall, 0, 1) * 255 + 0.5).astype(np.uint8))
    img = img.filter(ImageFilter.UnsharpMask(radius=1.1, percent=60, threshold=2))
    arr = soft_clip(np.asarray(img).astype(np.float32) / 255.0, args.cap)
    arr += np.random.default_rng(args.seed).normal(0, 1.4 / 255, size=arr.shape[:2] + (1,))
    out = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8))
    out.save(args.output, "WEBP", quality=args.quality, method=6)
    print(f"wrote {args.output}: {out.width}x{out.height}px, {args.out_planks} planks of {args.plank_px}px, "
          f"mean luma {luma(arr).mean():.3f}")


if __name__ == "__main__":
    main()

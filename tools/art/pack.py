"""Packs the rendered sprites into the files the game loads. Run by build.ts: blender -b -P pack.py -- <cache folder> <output folder>

atlas.webp   colour and coverage
relief.webp  which way each pixel faces (x, y) and how much sky light reaches it
air.webp     three kinds of drifting noise that repeat in both directions: clouds, mist, detail
atlas.json   where everything is
"""
import glob
import json
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from kit import save

WIDTH, GAP = 4096, 8  # the gap keeps neighbours from mixing when pictures are drawn small
REPEATED = ('ground', 'hillFar', 'hillMid', 'hillNear', 'peaks', 'crags')  # strips whose ends meet


def tiled_noise(size, cells, seed):
    """Smooth noise with `cells` bumps across, repeating at the edges."""
    rng = np.random.default_rng(seed)
    a = rng.uniform(0, 2 * np.pi, (cells, cells))
    gx, gy = np.cos(a), np.sin(a)
    t = np.arange(size) * cells / size
    i = t.astype(int)
    f = t - i
    s = f * f * f * (f * (f * 6 - 15) + 10)
    x0, y0, fx, fy = i[None, :], i[:, None], f[None, :], f[:, None]
    x1, y1 = (x0 + 1) % cells, (y0 + 1) % cells
    dot = lambda yy, xx, dy, dx: gx[yy, xx] * (fx - dx) + gy[yy, xx] * (fy - dy)
    top = dot(y0, x0, 0, 0) * (1 - s) + dot(y0, x1, 0, 1) * s
    low = dot(y1, x0, 1, 0) * (1 - s) + dot(y1, x1, 1, 1) * s
    return top * (1 - s[:, None]) + low * s[:, None]


def tiled_fbm(size, cells, octaves, seed, gain=0.52, billow=False):
    total, amp = 0, 1.0
    for o in range(octaves):
        n = tiled_noise(size, cells * 2 ** o, seed + o) * 1.5
        total = total + amp * (np.abs(n) * 2 - 0.45 if billow else n)
        amp *= gain
    return total


def warped(picture, dx, dy):
    n = len(picture)
    y, x = np.mgrid[0:n, 0:n]
    fx, fy = x + dx, y + dy
    x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int)
    u, v = fx - x0, fy - y0
    p = lambda yy, xx: picture[yy % n, xx % n]
    return (p(y0, x0) * (1 - u) + p(y0, x0 + 1) * u) * (1 - v) + (p(y0 + 1, x0) * (1 - u) + p(y0 + 1, x0 + 1) * u) * v


def stretch(p):
    lo, hi = np.percentile(p, (1, 99))
    return ((p - lo) / (hi - lo)).clip(0, 1)


def air(path, size=1024):
    w = lambda seed, k: tiled_fbm(size, 3, 4, seed) * size * k
    clouds = warped(tiled_fbm(size, 3, 8, 1, 0.55) - 0.35 * tiled_fbm(size, 6, 7, 20, 0.55, True), w(40, 0.09), w(50, 0.09))
    mist = warped(tiled_fbm(size, 4, 7, 60, 0.5), w(70, 0.16), w(80, 0.05))
    detail = warped(tiled_fbm(size, 9, 6, 90, 0.6), w(95, 0.03), w(99, 0.03))
    save(path, np.stack([stretch(clouds), stretch(mist), stretch(detail)], 2).astype(np.float32), 90)


class Sheet:
    """Places rectangles as high up as they fit, in the holes between earlier ones too."""

    def __init__(self, width):
        self.free = np.array([[0, 0, width, 1 << 20]])  # the largest empty rectangles, which overlap: left, top, right, bottom
        self.height = 0

    def place(self, w, h):
        left, top, right, bottom = self.free.T
        fits = self.free[(right - left >= w) & (bottom - top >= h)]
        x, y = (int(v) for v in fits[np.lexsort((fits[:, 0], fits[:, 1]))[0]][:2])
        x1, y1 = x + w, y + h
        self.height = max(self.height, y1)
        hit = (left < x1) & (right > x) & (top < y1) & (bottom > y)
        l, t, r, b = self.free[hit].T
        full = lambda v: np.full(len(l), v)
        parts = np.concatenate([np.stack(p, 1) for p in ((l, t, full(x), b), (full(x1), t, r, b), (l, t, r, full(y)), (l, full(y1), r, b))])
        parts = parts[(parts[:, 2] > parts[:, 0]) & (parts[:, 3] > parts[:, 1])]
        every = np.unique(np.concatenate([self.free[~hit], parts]), axis=0)
        l, t, r, b = every.T
        inside = (l[:, None] >= l) & (t[:, None] >= t) & (r[:, None] <= r) & (b[:, None] <= b)
        self.free = every[inside.sum(1) == 1]  # only itself holds it
        return x, y


cache, out = sys.argv[sys.argv.index('--') + 1:]
os.makedirs(out, exist_ok=True)
items = []
for path in glob.glob(os.path.join(cache, '*.npz')):
    d = np.load(path, allow_pickle=True)
    name = os.path.basename(path)[:-4]
    x, y, w, h = d['rect']
    items.append((name, d['colour'], d['alpha'], d['relief'], (x, y, w, h), {k: v for k, *v in d['points']}))
    glow = d['emit']
    if glow.max() > 8:  # what shines goes in a picture of its own, added on top of the light
        rows, cols = np.flatnonzero(glow.max((1, 2)) > 4), np.flatnonzero(glow.max((0, 2)) > 4)
        r0, r1, c0, c1 = max(0, rows[0] - 1), rows[-1] + 2, max(0, cols[0] - 1), cols[-1] + 2
        part = glow[r0:r1, c0:c1]
        ph, pw = part.shape[:2]
        k = w / glow.shape[1]
        flat = np.full(part.shape, 128, np.uint8)
        items.append((name + 'Glow', part, part.max(2, keepdims=True), flat, (x + c0 * k, y + r0 * k, pw * k, ph * k), {}))

# a soft round shadow, to ground whatever stands on the Road
d = np.hypot(*np.mgrid[-1:1:64j, -1:1:64j]).clip(0, 1)
items.append(('shadow', np.zeros((64, 64, 3), np.uint8), (255 * (1 - d) ** 1.4).astype(np.uint8)[..., None], np.dstack([np.full((64, 64), 128, np.uint8), np.full((64, 64), 20, np.uint8), np.full((64, 64), 60, np.uint8)]), (-0.5, -0.5, 1, 1), {}))

items.sort(key=lambda i: (-i[1].shape[0], i[0]))
sheet, places = Sheet(WIDTH), {}
for name, colour, *_ in items:
    h, w = colour.shape[:2]
    places[name] = sheet.place(w + GAP, h + GAP)
height = int(np.ceil(sheet.height / 4) * 4)
atlas, relief = np.zeros((height, WIDTH, 4), np.float32), np.full((height, WIDTH, 3), 0.5, np.float32)
sprites = {}
for name, colour, alpha, facing, rect, points in items:
    x, y = (v + GAP // 2 for v in places[name])
    h, w = colour.shape[:2]
    x0, columns = x, np.arange(w)
    if name in REPEATED:  # each end continues into the other, so that no seam shows
        x0, columns = x - GAP // 2, np.arange(-GAP // 2, w + GAP // 2) % w
    x1 = x0 + len(columns)
    atlas[y:y + h, x0:x1, :3], atlas[y:y + h, x0:x1, 3:] = colour[:, columns] / 255, alpha[:, columns] / 255
    relief[y:y + h, x0:x1] = facing[:, columns] / 255
    sprites[name] = {'at': [int(x), int(y), w, h], 'rect': [round(float(v), 3) for v in rect]}
    if points:
        sprites[name]['points'] = {k: [round(float(a), 3), round(-float(b), 3)] for k, (a, b) in points.items()}
save(os.path.join(out, 'atlas.webp'), atlas, 86)
save(os.path.join(out, 'relief.webp'), relief, 74)
air(os.path.join(out, 'air.webp'))
with open(os.path.join(out, 'atlas.json'), 'w') as f:
    f.write('{"width":%d,"height":%d,"sprites":{\n' % (WIDTH, height) + ',\n'.join(f'{json.dumps(k)}:{json.dumps(sprites[k], separators=(",", ":"))}' for k in sorted(sprites)) + '\n}}\n')
used = sum(c.shape[0] * c.shape[1] for _, c, *_ in items) / (WIDTH * height)
print(f'PACKED {len(items)} pictures into {WIDTH}x{height}, {used:.0%} used')

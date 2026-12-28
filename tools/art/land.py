"""The strip of ground the Road runs on, the wooded hills behind it, the ruined castle and the broken viaduct,
one arch of which stands across the Road; the bare mountains of Cairnwick, its cairns, its beacon and its overhanging rock.

Strips repeat along x: whatever crosses one end is drawn again at the other.
"""
import math

import numpy as np
from mathutils import kdtree
from kit import blob, fbm, join, material, mesh, noise, plank, plank_geometry, rotation, sheet, sphere, triangles
from people import limb
from props import blades, cut_ground, log, palette, stones

GROUND_WIDTH = 480
GROUND_TILT = math.radians(17)
HILL_TILT = math.radians(5)


def ring_noise(x, y, width, scale, octaves, seed, ridged=False):
    """Noise that repeats every `width` along x."""
    a = np.asarray(x) / width * 2 * math.pi
    r = width * scale / (2 * math.pi)
    shape = np.shape(x)
    p = np.stack([np.cos(a) * r, np.sin(a) * r, np.asarray(y) * scale], -1).reshape(-1, 3)
    return fbm(p + 40, octaves, seed, ridged).reshape(shape)


def repeated(points, faces_or_none, width):
    """Copies of loose triangles that stick out of either end."""
    left, right = points[..., 0].min(1) < -width / 2 + 8, points[..., 0].max(1) > width / 2 - 8
    shift = np.array([width, 0, 0])
    return np.concatenate([points, points[left] + shift, points[right] - shift])


def ground():
    """Mud with ruts where the Cart rolls, wet stones and dry grass towards the viewer."""
    m = palette()
    W = GROUND_WIDTH
    mud = material('mud', '#0d0a08', '#241c15', '#40342a', scale=0.16, bump=0.9, bump_scale=4)
    rng = np.random.default_rng(12)
    near = -330.0
    far = 12.0

    def height(x, y):
        h = (ring_noise(x, y, W, 0.05, 4, 3) - 0.5) * 5 + (ring_noise(x, y, W, 0.35, 3, 9) - 0.5) * 1.2
        road = np.exp(-((y + 6) / 17) ** 2)
        h = h * (1 - 0.8 * road)
        for rut in (-15, 3):  # the ruts of many carts
            wander = (ring_noise(x, 0 * x, W, 0.03, 2, int(rut) + 30) - 0.5) * 5
            h = h - 0.9 * np.exp(-((y - rut - wander) / 1.7) ** 2) * (0.5 + ring_noise(x, y, W, 0.12, 2, 5))
        return h

    for x0 in np.arange(-W / 2 - 60, W / 2 + 60, 60):  # in pieces, to keep every mesh small
        x, y = np.meshgrid(np.linspace(x0, x0 + 60, 90), np.r_[np.linspace(near, -60, 130), np.linspace(-59, far, 130)])
        sheet(np.stack([x, y, height(x, y)], 2), mud, rest=np.stack([x, y, 0 * x], 2))

    # grass: none on the Road, thick beside it, taller towards the viewer
    n = 150000
    x, y = rng.uniform(-W / 2, W / 2, n), near + (far - near) * rng.uniform(0, 1, n) ** 0.85
    clump = ring_noise(x, y, W, 0.09, 3, 17)
    bare = np.exp(-((y + 6) / 13) ** 4)
    keep = (clump > 0.40 + 0.75 * bare) & (rng.random(n) < 0.95)
    keep |= (y > far - 5) & (rng.random(n) < 0.8)
    x, y, clump = x[keep], y[keep], clump[keep]
    h = (1.8 + 4.2 * np.clip((clump - 0.4) * 4, 0, 1)) * rng.uniform(0.5, 1.25, len(x)) * np.interp(y, [near, -60, -20, far], [1.9, 1.35, 0.75, 0.9])
    g = blades(np.stack([x, y, height(x, y) - 0.2], 1), h, rng.uniform(0.07, 0.17, len(x)), 0.55, rng)
    g = repeated(g, None, W)
    triangles(g, m['weed'], np.repeat(g[:, :1] * 0.12 + rng.uniform(0, 5, (len(g), 1, 3)), 3, 1))

    # stones, half buried
    for k in range(230):
        x, y = rng.uniform(-W / 2, W / 2), rng.uniform(near, far - 4)
        big = rng.random() < 0.16 and y < -34
        s = rng.uniform(3.5, 9) if big else rng.uniform(0.4, 1.7)
        if abs(y + 6) < 14:
            s = min(s, 0.9)
        z = float(height(np.array([x]), np.array([y]))[0])
        for dx in (-W, 0, W):
            if abs(x + dx) < W / 2 + 16:
                blob((x + dx, y, z + s * 0.12), (s * 1.3, s, s * 0.72), m['rock'], 5 if big else 3, s * 0.2, 1.5 / s, k, square=0.42, ridged=True)
    return {}


def hillside():
    return material('hill', '#0c100f', '#1b211e', '#2d332d', scale=0.12, bump=0.8, bump_scale=3)


def forest(rng, x, y, z, sizes, tint, lean=0.0):
    """Many small conifers as one mesh. Far away only their ragged outline matters."""
    tris = []
    for tier in range(7):
        t0 = tier / 7
        for k in range(6):
            a = k * math.pi / 3 + tier * 0.7 + rng.uniform(0, 1, len(x))
            reach = sizes * 0.20 * (1 - t0) ** 0.8 * rng.uniform(0.6, 1.25, len(x))
            root = np.stack([x, y, z + sizes * (0.13 + 0.87 * t0 + 0.17)], 1)
            d = np.stack([np.cos(a), np.sin(a), 0 * a], 1)
            side = np.stack([-d[:, 1], d[:, 0], 0 * a], 1)
            tip = np.stack([x, y, z + sizes * (0.10 + 0.87 * t0)], 1) + d * reach[:, None]
            tris.append(np.stack([root, tip - side * reach[:, None] * 0.4, tip + side * reach[:, None] * 0.4], 1))
    top = np.stack([x, y, z + sizes * 1.12], 1)
    w = np.stack([sizes * 0.035, 0 * x, 0 * x], 1)
    base = np.stack([x, y, z], 1)
    tris.append(np.stack([base - w, base + w, top], 1))
    return np.concatenate(tris)


def hill(width, tall, depth, seed, trees, tree_size, shape):
    """A wooded slope that repeats along x."""
    m = palette()
    earth = hillside()
    rng = np.random.default_rng(seed)

    def height(x, y):
        t = (y + depth) / depth  # 0 at the foot, 1 at the crest
        crest = shape(x) + (ring_noise(x, 0 * x, width, 0.03, 4, seed) - 0.5) * 0.22
        return tall * crest * np.sin(np.clip(t, 0, 1) * math.pi / 2) ** 1.15 + (ring_noise(x, y, width, 0.09, 3, seed + 4) - 0.5) * tall * 0.10

    x, y = np.meshgrid(np.linspace(-width / 2 - 8, width / 2 + 8, 420), np.linspace(-depth, 6, 70))
    sheet(np.stack([x, y, height(x, y)], 2), earth)
    x, y = rng.uniform(-width / 2, width / 2, trees), -depth * rng.uniform(0, 1, trees) ** 1.25
    x[: trees // 7], y[: trees // 7] = np.linspace(-width / 2, width / 2, trees // 7) + rng.normal(0, 1, trees // 7), rng.uniform(-4, 0, trees // 7)
    keep = ring_noise(x, y, width, 0.06, 3, seed + 8) > 0.36
    x, y = x[keep], y[keep]
    size = tree_size * rng.uniform(0.55, 1.25, len(x))
    g = repeated(forest(rng, x, y, height(x, y) - 0.3, size, None), None, width)
    triangles(g, m['needle'], np.repeat(rng.uniform(0, 60, (len(g), 1, 3)), 3, 1))
    return {}


def wave(width, *parts):
    return lambda x: sum(a * np.sin(np.asarray(x) / width * 2 * math.pi * k + p) for a, k, p in parts) + 0.66


def castle():
    """A keep that lost its roof, broken walls and what is left of the towers."""
    m = palette()
    rng = np.random.default_rng(9)
    out = []

    def tower(x, y, w, d, h, ruin, seed):
        r = np.random.default_rng(seed)
        across, along = np.arange(-w / 2, w / 2 + 0.1, 1.55), np.arange(-d / 2, d / 2, 1.55)
        broken = lambda u, line: h * (1 - ruin * noise(np.stack([u * 0.35 + seed, 0 * u + line, 0 * u + seed * 3.1], 1)))
        front, sides = broken(across, 0), {s: broken(along, 5 * s) for s in (-1, 1)}
        for z in np.arange(0, h * 1.12, 1.25):
            for u, top in zip(across, front):
                battlement = z > top - 1.6 and int((u + w) / 2.1) % 2 == 0
                if z > top or battlement:
                    continue
                if h > 9 and abs(u) < 0.8 and any(abs(z - q) < 1.3 for q in np.arange(5, h - 2, 6)):
                    continue  # a window
                stones([(x + u + (int(z / 1.25) % 2) * 0.7, y - d / 2, z)], 1, 0.95, m, r, out, 1)
            for s in (-1, 1):
                for v, top in zip(along, sides[s]):
                    if z < top:
                        stones([(x + s * w / 2, y + v, z)], 0, 0.95, m, r, out, 1)
        plank((x, y + 0.6, h * 0.4), (w - 1, d - 1.5, h * 0.8), m['wall'], seed, None, 0)

    tower(0, 0, 13, 11, 27, 0.42, 1)
    tower(9.5, 3, 7, 7, 18, 0.75, 2)
    tower(-17, 0, 7, 7, 17, 0.8, 3)
    tower(-32, 1, 6, 6, 10, 0.8, 4)
    tower(27, 1, 6, 6, 11, 0.7, 5)
    for x0, x1, h, s in ((-14, -6, 9, 6), (-29, -20, 6.5, 7), (13, 24, 7, 8), (-45, -35, 4, 9), (30, 40, 4, 10)):
        tower((x0 + x1) / 2, 0, x1 - x0, 2.5, h, 0.75, s)
    join(out, m['wall'])
    earth = hillside()
    x, y = np.meshgrid(np.linspace(-110, 110, 260), np.linspace(-46, 14, 60))
    z = 1.2 - 20 * np.abs(x / 90) ** 1.7 - 0.9 * np.clip(-y - 6, 0, 99) + (fbm(np.stack([x, y, 0 * x], 2).reshape(-1, 3) * 0.16, 5, 4, True).reshape(x.shape) - 0.5) * 4
    sheet(np.stack([x, y, z], 2), earth)
    tx, ty = rng.uniform(-108, 108, 620), rng.uniform(-45, -7, 620)
    tz = 1.2 - 20 * np.abs(tx / 90) ** 1.7 - 0.9 * np.clip(-ty - 6, 0, 99)
    g = forest(rng, tx, ty, tz - 1, rng.uniform(3, 6.5, 620), None)
    triangles(g, m['needle'], np.repeat(rng.uniform(0, 60, (len(g), 1, 3)), 3, 1))
    return {}


def viaduct():
    """Tall arches from one side of a valley to the other. The middle has fallen: one pier still stands there."""
    m = palette()
    rng = np.random.default_rng(21)
    out = []
    span, thick, deck, count = 15.0, 3.6, 42.0, 11
    end, radius = span * count / 2, (span - thick) / 2
    spring = deck - 4.2 - radius  # where the arches begin
    gap = (-1.5 * span, 0.5 * span)  # the piers on either side of what has fallen

    def ground(x):
        past_end = np.abs(x) - end - 6  # negative over the valley
        far = np.abs(past_end)
        valley = 41 * (1 - np.exp(-(far / 36) ** 1.5))
        outer = 95 * (1 - np.exp(-(far / np.where(x < 0, 52, 45)) ** 1.5))
        bumps = (noise(np.stack([x * 0.07, 0 * x, 0 * x], -1).reshape(-1, 3), 8).reshape(np.shape(x)) - 0.5) * 5
        return deck - 1.2 - np.where(past_end < 0, valley, outer) + bumps * np.clip(far / 12, 0, 1)

    ragged = lambda v, line: noise(np.array([[v * 0.45, line, 3.7]]), 6)[0]

    def standing(x, z):
        """Is there masonry here, seen from the front?"""
        c = (x + end) % span - span / 2
        if z > deck + 1.4 and (abs(x) > end or ragged(x, 40) < 0.45):
            return False  # the parapet has lost pieces
        if abs(c) < radius and z < spring + math.sqrt(radius ** 2 - c ** 2) + 0.4:
            return False
        if gap[0] < x < gap[1]:
            reach = thick / 2 + 3.6 * max(0, (z - spring) / (deck - spring)) ** 1.5 + 2.4 * (ragged(z, 10 + (x > -span / 2)) - 0.5)
            alone = abs(x + span / 2) < thick / 2 + 0.3 and z < spring + 4.5 - 6 * ragged(x, 20)
            return alone or x - gap[0] < reach or gap[1] - x < reach
        return True

    for row, z in enumerate(np.arange(-2, deck + 2.6, 1.0)):
        for x in np.arange(-end - 6, end + 6, 1.2) + (row % 2) * 0.6:
            if z > ground(np.array([x]))[0] - 2 and standing(x, z):
                proud = 0.35 if abs(z - deck) < 0.5 or abs(z - spring) < 0.5 else 0  # a ledge along the deck and on every pier
                stones([(x, -3 - proud, z)], 1, 0.74, m, rng, out, 1)
                if z < deck + 1.3:  # what fills the wall behind its face
                    out.append(plank_geometry((x, 0, z), (1.3, 5, 1.2), row, None, 0))
    for k in range(count):  # the ring of wedge stones around every arch
        middle = -end + span * (k + 0.5)
        for a in np.linspace(0.04, math.pi - 0.04, 19):
            x, z = middle + math.cos(a) * (radius + 0.7), spring + math.sin(a) * (radius + 0.7)
            if standing(middle + math.cos(a) * (radius + 1.4), spring + math.sin(a) * (radius + 1.4)):
                stones([(x, -3.3, z)], 1, 0.7, m, rng, out, 1)
    for _ in range(70):  # what fell
        x = rng.uniform(gap[0] + 2, gap[1] - 2)
        stones([(x, rng.uniform(-9, 3), float(ground(np.array([x]))[0]) + rng.uniform(0, 2))], 1, rng.uniform(0.8, 1.7), m, rng, out, 1)
    solid, boxes = [p for p in out if p[1].shape[1] == 3], [p for p in out if p[1].shape[1] == 4]
    join(solid, m['wall'])
    join(boxes, m['wall'])

    earth = hillside()
    slope = lambda x, y: ground(x) - 0.9 * np.clip(-y - 6, 0, 99)
    x, y = np.meshgrid(np.linspace(-172, 172, 410), np.linspace(-84, 14, 108))
    z = slope(x, y) + (fbm(np.stack([x, y, 0 * x], 2).reshape(-1, 3) * 0.16, 5, 4, True).reshape(x.shape) - 0.5) * 4
    sheet(np.stack([x, y, z], 2), earth)
    tx, ty = rng.uniform(-170, 170, 2300), rng.uniform(-82, 10, 2300)
    clear = (np.abs(tx) > end + 9) | (ty < -9)
    tx, ty = tx[clear], ty[clear]
    g = forest(rng, tx, ty, slope(tx, ty) - 1, rng.uniform(3, 6.5, len(tx)), None)
    triangles(g, m['needle'], np.repeat(rng.uniform(0, 60, (len(g), 1, 3)), 3, 1))
    return {}


# ---------------------------------------------------------------- the arch across the Road

# One bay of the viaduct, seen from close by. The Road runs through it lengthwise, between a far side
# that is whole and a near one that has mostly fallen, so that what happens under it is seen.
ARCH = {'half': 32.0, 'thick': 7.5, 'deck': 96.0, 'side': 17.0}  # half: as far as RAIN.SHELTER; deck: ROOF, in scene.ts
COURSE, STONE = 1.9, 2.7  # how tall and how long its stones are


def arch_opening(x, z, wider=0.0):
    radius = ARCH['half'] - ARCH['thick'] + wider
    spring = ARCH['deck'] - 5 - (ARCH['half'] - ARCH['thick'])
    return abs(x) < radius and z < spring + math.sqrt(radius ** 2 - x ** 2)


def arch_stone(centre, size, rng):
    """A hewn stone with worn corners; size is its whole length, depth and height."""
    q, f = sphere(2)
    q = np.sign(q) * np.abs(q) ** 0.5 * np.asarray(size) / 2 * rng.uniform(0.94, 1.04, 3)
    q = q + (noise(q * 0.9 + rng.uniform(0, 99, 3), 3)[:, None] - 0.5) * 0.55
    return q + np.asarray(centre), f, q + rng.uniform(0, 80, 3)


def arch_wall(standing, face, back, bottom, m, rng, out):
    """Courses of stone wherever `standing(x, z)`; `face(x, z)` is how near its front is, `back` where it ends."""
    half, thick, deck = ARCH['half'], ARCH['thick'], ARCH['deck']
    spring = deck - 5 - (half - thick)
    for row, z in enumerate(np.arange(bottom, deck + 7, COURSE)):
        for start, end in [(-half, -half + thick), (half - thick, half)] if z < spring else [(-half, half)]:
            joints = np.arange(start + (1 + row % 2) * STONE / 2, end - STONE * 0.45, STONE) + rng.uniform(-0.3, 0.3)
            joints = np.r_[start, joints, end]
            for x, long in zip((joints[1:] + joints[:-1]) / 2, np.diff(joints)):
                if not standing(x, z):
                    continue
                y = face(x, z)
                ledge = 0.9 if abs(z - deck + 1) < 1 or abs(z - spring) < 1 or z < 5 else 0  # as on the viaduct
                out.append(arch_stone((x, y - ledge + rng.uniform(-0.25, 0.25), z), (long * 1.06, 2.2, COURSE * 1.08), rng))
                if z < deck:
                    out.append(plank_geometry((x, (y + back) / 2 + 0.7, z), (long + 0.05, back - y, COURSE + 0.2), row, None, 0))
    radius = half - thick
    for a in np.linspace(0.03, math.pi - 0.03, 33):  # the ring of wedge stones
        c, s = math.cos(a), math.sin(a)
        if standing(c * (radius + 3), spring + s * (radius + 3)):
            x, z = c * (radius + 1.9), spring + s * (radius + 1.9)
            p, f, r = plank_geometry((0, 0, 0), (4.0, 2.4, 2.25), int(a * 1000), rotation((0, 1, 0), -a), 0.35)
            out.append((p + (x, face(x, z) - 1.1, z), f, r))


def arch_deck(x0, x1, near, far, m, rng, out):
    """What is left of the way on top, and the grass that grows there."""
    top, roots = ARCH['deck'], []
    for x in np.arange(x0, x1, 2.6):
        for y in np.arange(near(x), far, 2.6):
            stones([(x + rng.uniform(-0.3, 0.3), y, top + rng.uniform(-0.3, 0.2))], 2, 1.6, m, rng, out)
            if noise(np.array([[x * 0.16, y * 0.2, 5.5]]), 3)[0] > 0.45:
                roots.append(np.stack([x + rng.uniform(-1.3, 1.3, 16), y + rng.uniform(-1.3, 1.3, 16), np.full(16, top + 0.3)], 1))
    if roots:
        arch_grass(np.concatenate(roots), 2.6, m, rng)


def arch_grass(roots, height, m, rng):
    g = blades(roots, height * rng.uniform(0.5, 1.3, len(roots)), rng.uniform(0.08, 0.17, len(roots)), 0.5, rng)
    triangles(g, m['weed'], np.repeat(g[:, :1] * 0.12 + rng.uniform(0, 5, (len(g), 1, 3)), 3, 1))


def arch_join(out, m):
    for sides in (3, 4):
        join([p for p in out if p[1].shape[1] == sides], m['wall'])


def arch_foot(x, y, wide, count, m, rng):
    """Fallen stones and grass where the wall meets the ground."""
    for k in range(count):
        s = rng.uniform(0.7, 2.3)
        blob((x + rng.normal(0, wide * 0.55), y - rng.uniform(1.5, 6), s * 0.3), (s * 1.25, s, s * 0.75), m['wall'], 4, s * 0.16, 1.5 / s, k + int(x) + 90, square=0.42, ridged=True)
    n = 420
    arch_grass(np.stack([rng.normal(x, wide * 0.7, n), y - rng.uniform(1, 7, n), np.zeros(n)], 1), 3.4, m, rng)


def arch_far():
    """The far side, whole, and as much of the vault as still hangs from it. It goes down below the ground that hides its feet."""
    m, rng, out = palette(), np.random.default_rng(31), []
    side, deck = ARCH['side'], ARCH['deck']
    ragged = lambda x, z: noise(np.array([[x * 0.13, z * 0.17, 2.3]]), 12)[0]

    def standing(x, z):
        if z > deck:  # the parapet has lost pieces
            return z < deck + 16 * (ragged(x * 1.6, 200) - 0.45)
        return abs(x) < ARCH['half'] and not arch_opening(x, z, 0.3)

    spring = deck - 5 - (ARCH['half'] - ARCH['thick'])
    vault = lambda x, z: side - 16 * min(1, max(0, (z - spring - 5) / 14)) * (0.35 + 0.9 * ragged(x, z))
    arch_wall(standing, vault, side + 6, -17, m, rng, out)
    arch_deck(-ARCH['half'] + 1, ARCH['half'], lambda x: vault(x, deck), side + 6, m, rng, out)
    arch_join(out, m)
    return {}


def arch_near():
    """The one pier of the near side that still stands, with the first stones of its arch."""
    m, rng, out = palette(), np.random.default_rng(47), []
    half, thick, deck, side = (ARCH[k] for k in ('half', 'thick', 'deck', 'side'))
    spring = deck - 5 - (half - thick)
    ragged = lambda v, line: noise(np.array([[v * 0.19, line, 3.7]]), 6)[0]

    def reach(z):
        return thick + 17 * min(1, max(0, (z - spring) / (deck - spring))) ** 1.3 + 7 * (ragged(z, 10) - 0.5) * (z > spring)

    def standing(x, z):
        if x < half - reach(z) or z > deck + 10 * (ragged(x, 50) - 0.4):
            return False
        return x < half and not arch_opening(x, z, 0.3)

    arch_wall(standing, lambda x, z: -side, -side + 6, -3, m, rng, out)
    arch_deck(half - reach(deck) + 2, half, lambda x: -side, -side + 9, m, rng, out)
    arch_join(out, m)
    arch_foot(half - thick / 2, -side, 7, 9, m, rng)
    cut_ground()
    return {}


def arch_stump():
    """What is left of the other pier of the near side. It stands on (0, 0), as the ground there may be higher or lower."""
    m, rng, out = palette(), np.random.default_rng(53), []
    middle, side = -ARCH['half'] + ARCH['thick'] / 2, ARCH['side']
    top = lambda x: 5 + 7 * noise(np.array([[x * 0.3, 1.7, 8.1]]), 5)[0]
    arch_wall(lambda x, z: x < 0 and z < top(x), lambda x, z: -side, -side + 6, -3, m, rng, out)
    arch_join([(p - (middle, 0, 0), f, r) for p, f, r in out], m)
    arch_foot(0, -side, 8, 15, m, rng)
    cut_ground()
    return {}


# ---------------------------------------------------------------- Cairnwick: bare stone

def crag():
    """Bare grey stone."""
    return material('crag', '#15181b', '#2a2f33', '#484e52', scale=0.14, stretch=(1, 1, 1.8), bump=0.9, bump_scale=3.5)


def summits(width, *peaks):
    """The outline of a range: every peak is (where, how high, how far its sides reach). It repeats along x."""
    def shape(x):
        x, out = np.asarray(x, float), 0.0
        for at, high, reach in peaks:
            away = np.abs((x - at + width / 2) % width - width / 2) / reach
            out = np.maximum(out, high * (1 - away))
        return out
    return shape


def mountain(width, tall, depth, seed, shape, gullies, boulders):
    """A bare slope that repeats along x: sharp crests, gullies that run down from them, and what has fallen."""
    m, rng = crag(), np.random.default_rng(seed)

    def height(x, y):
        t = np.clip((y + depth) / depth, 0, 1)  # 0 at the foot, 1 at the crest
        crest = shape(x) + (ring_noise(x, 0 * x, width, 0.045, 4, seed, True) - 0.5) * 0.26
        ribs = ring_noise(x, y, width, 0.024, 4, seed + 4, True) - 0.5  # crests that come down towards the viewer
        broken = ring_noise(x, y, width, 0.12, 5, seed + 6, True) - 0.5
        return tall * (crest * t ** 0.85 + gullies * ribs * (0.3 + 3.2 * t * (1 - t)) + 0.085 * broken)

    x, y = np.meshgrid(np.linspace(-width / 2 - 8, width / 2 + 8, 1100), np.linspace(-depth, 5, 170))
    z = height(x, y)
    z[-6:] -= np.linspace(0, 12, 6)[:, None]  # it goes down behind the crest
    sheet(np.stack([x, y, z], 2), m)
    for k in range(boulders):
        x, t = rng.uniform(-width / 2, width / 2), rng.uniform(0, 1)
        y, s = -depth * t, rng.uniform(0.4, 1.3)
        z = float(height(np.array([x]), np.array([y]))[0])
        for dx in (-width, 0, width):
            if abs(x + dx) < width / 2 + 12:
                blob((x + dx, y, z + s * 0.2), (s * 1.3, s, s * 0.8), m, 3, s * 0.2, 1.5 / s, k, square=0.45, ridged=True)
    return {}


def cairn_stones(x, y, z, high, wide, seed, m):
    """Flat stones laid one on another, smaller and smaller. Returns how high the pile is."""
    rng, top, k = np.random.default_rng(seed), 0.0, 0
    while top < high:
        t = top / high
        s = wide * (1 - 0.68 * t) * rng.uniform(0.85, 1.1)
        thick = max(0.7, s * rng.uniform(0.26, 0.38))
        lean = rotation((rng.normal(), rng.normal(), 0.1), rng.normal(0, 0.09))
        blob((x + rng.normal(0, wide * 0.07), y, z + top + thick * 0.8), (s, s * 0.85, thick), m, 5, s * 0.10, 1.6 / s, seed * 40 + k, lean, square=0.36, ridged=True)
        top += thick * 1.5
        k += 1
    return top


def cairn(seed, high, wide):
    m, rng = palette(), np.random.default_rng(seed)
    cairn_stones(0, 0, -0.4, high, wide, seed, m['rock'])
    for k in range(7):
        s = rng.uniform(0.5, 1.5)
        blob((rng.choice([-1, 1]) * wide * rng.uniform(0.8, 1.7), -rng.uniform(0, 3), s * 0.25), (s * 1.3, s, s * 0.7), m['rock'], 4, s * 0.2, 1.5 / s, seed * 9 + k, square=0.42, ridged=True)
    cut_ground()
    return {}


# The Shelter of the pass. half: as far as RAIN.SHELTER; top: `roof` of Cairnwick's shelter, in src/render/places.ts
OVERHANG = {'half': 31.5, 'top': 88.0}


def ledge():
    """The stone of the mountains, seen from close by."""
    return material('ledge', '#1f2326', '#42484c', '#70767a', scale=0.22, stretch=(0.8, 0.8, 1.5), bump=0.8, bump_scale=2.6)


def broken(p, seed, size):
    """How far each block of cracked stone sticks out. The blocks are wider than they are tall; the cracks between them are
    deep in some places and closed in others."""
    rng, squeeze = np.random.default_rng(seed), np.array([0.62, 0.62, 1.25]) / size
    q = p * squeeze + (np.stack([noise(p * 0.09 + 31 * i, seed + i) for i in range(3)], 1) - 0.5) * 0.9
    lo, hi = q.min(0) - 0.5, q.max(0) + 0.5
    cells = rng.uniform(lo, hi, (int(np.prod(hi - lo)) + 1, 3))
    lean, proud = rng.normal(0, 0.9, (len(cells), 3)), rng.uniform(-1, 1, len(cells))
    tree = kdtree.KDTree(len(cells))
    for i, cell in enumerate(cells):
        tree.insert(cell, i)
    tree.balance()
    near = [tree.find_n(point, 2) for point in q]
    first, gap = np.array([n[0][1] for n in near]), np.array([n[1][2] - n[0][2] for n in near])
    crack = np.exp(-((gap / 0.07) ** 2)) * np.clip(noise(p * 0.11 + 9, seed + 5) * 2 - 0.5, 0, 1)
    return proud[first] + ((q - cells[first]) * lean[first]).sum(1) - 0.8 * crack


def worn_stone(rings, out, seed):
    """A solid swept through rings of points (ring, point, 3), pushed along `out`, which points away from its middle."""
    flat, away = rings.reshape(-1, 3), out.reshape(-1, 3)
    push = (fbm(flat * 0.06, 4, seed, True) - 0.5) * 7 + (fbm(flat * 0.42, 4, seed + 9, True) - 0.5) * 1.4
    push += 1.7 * broken(flat, seed, 13) + 0.55 * broken(flat, seed + 50, 5)
    return (flat + away * push[:, None]).reshape(rings.shape), flat


def outline(corners, n):
    """n points evenly around a polygon, and which way is out at each."""
    c = np.asarray(corners, float)
    c = np.vstack([c, c[:1]])
    d = np.r_[0, np.linalg.norm(np.diff(c, axis=0), axis=1).cumsum()]
    t = np.linspace(0, d[-1], n, endpoint=False)
    p = np.stack([np.interp(t, d, c[:, k]) for k in (0, 1)], 1)
    for _ in range(3):  # the corners are worn
        p = (np.roll(p, 1, 0) + 2 * p + np.roll(p, -1, 0)) / 4
    along = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    away = np.stack([along[:, 1], -along[:, 0]], 1)
    away /= np.linalg.norm(away, axis=1, keepdims=True) + 1e-9
    return p, away * np.sign(((p - p.mean(0)) * away).sum(1).mean())


def overhang():
    """A slab that juts out over the Road from a crag behind it. The crag stands under one end only: under the other the
    sky is seen, so that it is read as a roof from far away. Its underside rises towards the viewer, and takes the light
    of whoever passes under it. Nothing of it stands in front of the Road."""
    stone, rng = ledge(), np.random.default_rng(83)
    half, top = OVERHANG['half'], OVERHANG['top']
    rings, out = [], []
    for x in np.linspace(-half, half, 330):
        t = (x + half) / (2 * half)  # 0 over the crag, 1 at the free end
        lip, back = top - 14 + 6.5 * t, top - 33 + 21 * t ** 0.8  # thin at the free end
        p, away = outline([(29, top + 1), (-20 + 5 * t, top - 1), (-22 + 6 * t, lip), (13, back), (29, back - 3)], 340)
        end = max(0, 1 - (half - abs(x)) / 6)  # the ends are rounded, not sawn
        middle = np.array([4, (top + lip) / 2 - 3 + 4 * t])
        p = middle + (p - middle) * (1 - 0.45 * (1 - math.sqrt(1 - end * end)))
        rings.append(np.stack([np.full(len(p), x), p[:, 0], p[:, 1]], 1))
        out.append(np.stack([0 * p[:, 0], away[:, 0], away[:, 1]], 1))
    rings, rest = worn_stone(np.array(rings), np.array(out), 17)
    sheet(rings, stone, closed=True, rest=rest.reshape(rings.shape))

    rings, out = [], []
    peak = top + 15
    for z in np.linspace(-20, peak, 380):
        t = (z + 20) / (peak + 20)
        carries = min(1, max(0, (z - 36) / (top - 50)))  # it leans out, wider and wider, until it is the slab
        above = min(1, max(0, (z - top + 13) / (peak - top + 13)))  # and goes on behind it, up to a blunt peak
        start = -half + 2.5 + 13 * above ** 2.4
        edge = (3 + 7 * (1 - t) ** 2 + 18 * carries ** 2.4) * (1 - above ** 0.5) - 13.5 * above ** 1.6
        p, away = outline([(start, 30), (start, 23 - 3 * t), (min(start + 8, (start + edge) / 2), 15), (max(edge - 9, (start + edge) / 2), 14), (edge, 23), (edge, 30)], 300)
        rings.append(np.stack([p[:, 0], p[:, 1], np.full(len(p), z)], 1))
        out.append(np.stack([away[:, 0] * np.where(away[:, 0] > 0, 1, 0.6), away[:, 1], 0 * p[:, 0]], 1))
    rings, rest = worn_stone(np.array(rings), np.array(out), 29)
    sheet(rings, stone, closed=True, rest=rest.reshape(rings.shape))

    for k in range(16):  # what has come to rest on top
        s, x = rng.uniform(0.8, 2.6), rng.uniform(-half + 5, half - 6)
        blob((x, rng.uniform(-8, 20), top + s * 0.4), (s * 1.4, s, s * 0.8), stone, 4, s * 0.2, 1.5 / s, k + 400, square=0.42, ridged=True)
    for k in range(11):  # what has fallen at its foot
        s = rng.uniform(1.5, 4.8)
        blob((rng.uniform(4, half - 6), rng.uniform(14, 22), s * 0.3 - 2), (s * 1.4, s, s * 0.85), stone, 5, s * 0.2, 1.5 / s, k + 440, square=0.42, ridged=True)
    return {}


def old_beacon():
    """The great beacon of the pass: the shape of the one in every Village, but as tall as a tower. Its basket
    holds only burnt logs, and soot has run down its stones."""
    m, rng = palette(), np.random.default_rng(61)
    clean, sooty = [], []
    tall = 56.0
    radius = lambda z: 8.6 - 2.9 * min(1, z / 44) + (1.9 if z > tall - 5 else 0) + (1.3 if z < 4 else 0)
    for row, z in enumerate(np.arange(-3, tall, 1.75)):
        r = radius(z)
        count = int(2 * math.pi * r / 2.35)
        for q in np.linspace(0, 2 * math.pi, count, endpoint=False) + (row % 2) * math.pi / count:
            if math.sin(q) > 0.45:
                continue  # the side that is not seen
            if 8 < z < 14.5 and abs(math.cos(q) * r) < 2.2:
                continue  # the door
            streak = tall - 9 - 26 * noise(np.array([[q * 2.6, 3.3, 1.0]]), 4)[0] ** 1.5
            p, f, rest = plank_geometry((0, 0, 0), (2.5, 1.7, 1.85), int(rng.integers(1e6)), rotation((0, 0, 1), q + math.pi / 2), 0.4)
            (sooty if z > streak else clean).append((p + (math.cos(q) * r, math.sin(q) * r, z), f, rest))
    join(clean, m['wall'])
    join(sooty, m['char'])
    limb([(0, 0, -3), (0, 0, tall * 0.7), (0, 0, tall)], [7.4, 4.8, 5.8], m['char'], 20, 8)
    # the basket: a bowl, bars that open outwards, two hoops, and one bar that has given way
    a = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    bowl = np.array([np.stack([np.cos(a) * r, np.sin(a) * r, np.full(48, tall + z)], 1) for r, z in ((2.5, 0), (7.5, 0.9), (10.4, 3.4), (11.6, 6.2))])
    sheet(bowl, m['iron'], closed=True, solid=0.6)
    bars = 12
    for k in range(bars):
        q = (k + 0.5) * 2 * math.pi / bars
        c, s = math.cos(q), math.sin(q)
        points = [(c * 11.4, s * 11.4, tall + 5.5), (c * 13.0, s * 13.0, tall + 12), (c * 13.2, s * 13.2, tall + 17), (c * 12.2, s * 12.2, tall + 21.5)]
        if k == bars - 1:
            points = [(c * 11.4, s * 11.4, tall + 5.5), (c * 14.5, s * 14.5, tall + 9), (c * 18, s * 18, tall + 9.5), (c * 20, s * 20, tall + 6)]
        limb(points, [0.75, 0.68, 0.6, 0.25], m['iron'], 7, 14, 0.1, k)
    for z, r, start, end in ((9.5, 12.5, 0, 2 * math.pi), (15.5, 13.2, 0.35, 5.6)):
        q = np.linspace(start, end, 40)
        limb(np.stack([np.cos(q) * r, np.sin(q) * r, np.full(40, tall + z)], 1), np.full(40, 0.5), m['iron'], 6, 60, 0.1)
    for k in range(34):  # what is left of the last fire
        q, tilt = rng.uniform(0, math.pi), rng.normal(0, 0.35)
        d = np.array([math.cos(q), math.sin(q), tilt]) * rng.uniform(3, 6.5)
        c = np.array([rng.normal(0, 3), rng.normal(0, 3), tall + 5 + abs(rng.normal(0, 2.6))])
        log(m, c - d, c + d, rng.uniform(0.7, 1.3), 300 + k, False, 'char')
    # the bare shoulder of the pass, and the cairns around the beacon
    ground = lambda x, y: 0.4 - 26 * np.abs(x / 62) ** 1.7 - 0.7 * np.clip(-y - 8, 0, 99)
    x, y = np.meshgrid(np.linspace(-66, 66, 420), np.linspace(-46, 12, 170))
    z = ground(x, y) + (fbm(np.stack([x, y, 0 * x], 2).reshape(-1, 3) * 0.11, 6, 4, True).reshape(x.shape) - 0.5) * 6
    sheet(np.stack([x, y, z], 2), crag())
    for k, (at, high, wide) in enumerate(((-31, 12, 3.4), (-20, 7, 2.4), (21, 10, 3.0), (36, 14, 3.8), (45, 6, 2.2))):
        cairn_stones(at, -6, float(ground(np.array(at), -6.0)) - 0.6, high, wide, 70 + k, m['rock'])
    return {}


def strip(width, bottom, top):
    return (-width / 2, bottom, width / 2, top)


SPRITES = {
    'ground': (ground, 5.5, {'tilt': GROUND_TILT, 'frame': strip(GROUND_WIDTH, -95, 9), 'samples': 5}),
    'hillFar': (lambda: hill(700, 62, 90, 5, 9000, 5.0, wave(700, (0.20, 1, 0.6), (0.13, 2, 2.2), (0.06, 5, 1.0))), 3.4, {'tilt': HILL_TILT, 'frame': strip(700, -8, 78), 'samples': 5}),
    'hillMid': (lambda: hill(620, 46, 70, 9, 5200, 8.5, wave(620, (0.22, 1, 3.4), (0.14, 3, 0.4), (0.05, 7, 2.0))), 4, {'tilt': HILL_TILT, 'frame': strip(620, -7, 66), 'samples': 5}),
    'hillNear': (lambda: hill(560, 22, 50, 14, 1500, 17.0, wave(560, (0.24, 2, 1.2), (0.12, 5, 4.0))), 4.5, {'tilt': HILL_TILT, 'frame': strip(560, -6, 48), 'samples': 5}),
    'castle': (castle, 5, {'tilt': HILL_TILT}),
    'viaduct': (viaduct, 4, {'tilt': HILL_TILT, 'frame': (-170, -50, 170, 50)}),
    'peaks': (lambda: mountain(600, 66, 120, 5, summits(600, (-210, 0.80, 150), (-95, 1.0, 130), (20, 0.66, 140), (120, 0.90, 120), (235, 0.62, 150)), 0.62, 0), 2.8, {'tilt': HILL_TILT, 'frame': strip(600, -8, 80), 'samples': 5}),
    'crags': (lambda: mountain(560, 40, 80, 12, summits(560, (-190, 0.9, 210), (-40, 0.62, 190), (110, 1.0, 180), (230, 0.6, 180)), 0.62, 260), 3.6, {'tilt': HILL_TILT, 'frame': strip(560, -6, 46), 'samples': 5}),
    'oldBeacon': (old_beacon, 4.5, {'tilt': HILL_TILT, 'frame': (-60, -30, 60, 79)}),
    'cairn0': (lambda: cairn(4, 15, 4.6), 6.5),
    'cairn1': (lambda: cairn(9, 9, 3.6), 6.5),
    'cairn2': (lambda: cairn(13, 21, 5.6), 6.5),
    'overhang': (overhang, 5.5),
    'archFar': (arch_far, 5.5),
    'archNear': (arch_near, 5.5),
    'archStump': (arch_stump, 5.5),
}

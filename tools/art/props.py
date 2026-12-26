"""The Cart, what lies along the Road, trees and the Village."""
import math

import numpy as np
from kit import (blob, fbm, grid_faces, join, material, mesh, noise, plank, plank_geometry, project, rotation, sheet, smooth_path, sphere, triangles,
                 tube, tube_geometry, unit)
from people import limb, turn_all


def palette():
    return {
        'plank': material('plank', '#1a110b', '#443020', '#71543a', scale=0.7, stretch=(1.5, 1.5, 0.14), bump=0.7, bump_scale=3),
        'beam': material('beam', '#130d09', '#33241a', '#57402d', scale=0.7, stretch=(1.5, 1.5, 0.14), bump=0.7, bump_scale=3),
        'bark': material('bark', '#0d0b0a', '#29231f', '#4c433b', scale=0.55, stretch=(1.3, 1.3, 0.35), bump=1.0, bump_scale=2.2),
        'cut': material('cut', '#3a2817', '#6f5030', '#9b7549', scale=1.4, bump=0.4),
        'iron': material('iron', '#17181a', '#36383a', '#5c5d5c', scale=0.9, bump=0.4, bump_scale=4),
        'rope': material('rope', '#241c13', '#574632', '#7d6849', scale=2.5, bump=0.8, bump_scale=2),
        'char': material('char', '#040303', '#100c0a', '#2b211b', scale=1.0, bump=1.0, bump_scale=2, cracks=1.6),
        'coal': material('coalGlow', '#000000', '#000000', '#000000', glow='#ff7a22', cracks=0.55),
        'hot': material('hot', '#000000', '#000000', '#000000', glow='#ffc060'),
        'rock': material('rock', '#17181a', '#37393b', '#5f605d', scale=0.32, bump=0.8, bump_scale=2.4),
        'wall': material('wall', '#1c1c1c', '#403f3d', '#66635d', scale=0.4, bump=0.7, bump_scale=2.5),
        'thatch': material('thatch', '#17130e', '#3b3226', '#5f5340', scale=0.8, stretch=(2.4, 2.4, 0.25), bump=0.9, bump_scale=2.5),
        'needle': material('needle', '#0a0e0b', '#18211a', '#2a362a', scale=0.3, bump=0.0),
        'weed': material('weed', '#14130c', '#37331f', '#605535', scale=0.3, bump=0.0),
        'twig': material('twig', '#100d0a', '#2a231c', '#473c30', scale=0.6, bump=0.6),
        'window': material('window', '#000000', '#000000', '#000000', glow='#ffb357'),
        'cold': material('cold', '#000000', '#000000', '#000000', glow='#8fc4ff'),
    }


# ---------------------------------------------------------------- the Cart

def log(m, a, b, r, seed, cut=True, bark='bark'):
    a, b = np.asarray(a, float), np.asarray(b, float)
    rng = np.random.default_rng(seed)
    mid = (a + b) / 2 + rng.normal(0, r * 0.25, 3)
    limb([a, mid, b], [r, r * 0.97, r * 0.92], m[bark], 12, 12, 0.35, seed)
    if cut:
        d = unit(b - a)
        for end, s in ((a, -1), (b, 1)):
            limb([end - d * s * 0.1, end + d * s * 0.12], [r * 0.8, r * 0.78], m['cut'], 12, 3, 0.1, seed)


def cart():
    """The bed, its shafts and the burning pile. Wheels are separate, so that they can turn."""
    m = palette()
    rng = np.random.default_rng(5)
    half, floor, top = 20.5, 12.0, 24.0
    # frame under the bed
    for y in (-5.5, 5.5):
        plank((0, y, floor - 0.9), (43, 1.7, 1.7), m['beam'], int(y) + 9)
    for x in (-11.5, 11.5):
        plank((x, 0, 9.3), (2.0, 19, 1.9), m['beam'], int(x) + 40)
        limb([(x, -10.5, 8.5), (x, 10.5, 8.5)], [0.65, 0.65], m['iron'], 8, 4, 0)
        plank((x, -4, 10.6), (2.6, 1.6, 2.2), m['beam'], int(x) + 44)
    # sides of overlapping boards, leaning a little outwards
    lean = rotation((1, 0, 0), 0.14)
    for side in (-1, 1):
        for k in range(4):
            z = floor + 1.4 + k * 3.0
            y = side * (7.2 + (z - floor) * 0.14)
            turn = rotation((1, 0, 0), -side * 0.14) @ rotation((0, 1, 0), rng.normal(0, 0.006))
            plank((rng.normal(0, 0.4), y, z), (2 * half + rng.uniform(-0.6, 0.8), 0.8, 2.85), m['plank'], 50 + k + side * 7, turn, 0.2)
        for k, x in enumerate((-19.2, -10, 0, 10, 19.2)):
            plank((x, side * 8.35, 18.4), (1.35, 0.7, 14.2 + (k % 2) * 0.8), m['beam'], 70 + k + side * 9, rotation((1, 0, 0), -side * 0.14), 0.18)
            for z in (13.4, 16.4, 19.4, 22.4):
                blob((x, side * (7.85 + (z - floor) * 0.14) + side * 0.75, z), 0.24, m['iron'], 1)
        plank((0, side * 9.1, top + 0.4), (43.5, 1.5, 1.0), m['beam'], 90 + side, None, 0.25)
    for end in (-1, 1):
        for k in range(4):
            plank((end * half, 0, floor + 1.4 + k * 3.0), (0.8, 15.4 + k * 0.6, 2.85), m['plank'], 100 + k + end * 5)
    # iron straps, a rope and a rag thrown over the side
    for x in (-15, 15):
        plank((x, -8.55, 18.0), (0.8, 0.25, 12.4), m['iron'], int(x) + 130, lean, 0.05)
    for x0, x1, sag in ((-19, -10, 3.6), (-10, 0, 4.4), (0, 10, 3.8), (10, 19, 4.2)):
        t = np.linspace(0, 1, 16)
        p = np.stack([x0 + (x1 - x0) * t, np.full(16, -9.9) + 0.25 * np.sin(t * 9), 23.6 - sag * 4 * t * (1 - t)], 1)
        tube(p, 0.3, m['rope'], 6, 0.3, 3)
    u, v = np.meshgrid(np.linspace(-1, 1, 40), np.linspace(0, 1, 30))
    y = np.where(v < 0.25, -8 - v * 9, -10.3 + (v - 0.25) * 0.9 + 0.35 * np.sin(u * 9 + v * 3))
    z = np.where(v < 0.25, 25.4 - 0.4 * v, 25.3 - (v - 0.25) * (9.5 + 2 * np.sin(u * 3 + 1)))
    sheet(np.stack([-15.4 + u * (2.6 + 0.6 * v), y, z], 2), m['rope'], solid=0.2)
    # the pile: a bed of coals, then split logs, the upper ones charred
    x, yy = np.meshgrid(np.linspace(-19.4, 19.4, 60), np.linspace(-7.8, 7.8, 24))
    heap = 23.2 + 4.0 * np.exp(-(x / 11) ** 2) * np.exp(-(yy / 7) ** 2) + (noise(np.stack([x, yy, 0 * x], 2).reshape(-1, 3) * 0.6).reshape(x.shape) - 0.5) * 1.6
    sheet(np.stack([x, yy, heap], 2), m['coal'])
    for k in range(150):
        cx, cy = (rng.normal(0, 7) if k % 2 else rng.uniform(-17.5, 17.5)), rng.uniform(-6.6, 6.6)
        cx = float(np.clip(cx, -17.5, 17.5))
        base = 23.4 + 4.6 * math.exp(-(cx / 10.5) ** 2) * math.exp(-(cy / 7) ** 2)
        a, tilt = rng.uniform(0, math.pi), rng.normal(0, 0.32)
        length, r = rng.uniform(3.2, 6.2), rng.uniform(0.5, 1.05)
        d = np.array([math.cos(a) * math.cos(tilt), math.sin(a) * math.cos(tilt) * 0.7, math.sin(tilt)]) * length
        c = np.array([cx, cy, base + rng.uniform(0.2, 1.4)])
        burnt = abs(cx) < 9 + rng.normal(0, 3)
        log(m, c - d / 2, c + d / 2, r, 200 + k, not burnt, 'char' if burnt else 'bark')
    # shafts to pull it by, resting low in front
    for y in (-4.2, 4.2):
        limb([(19, y, 11), (25, y * 0.8, 9.2), (31.5, y * 0.55, 6.4)], [0.75, 0.62, 0.42], m['beam'], 8, 14, 0.3, 7)
    limb([(29.5, -2.6, 7.2), (29.5, 2.6, 7.2)], [0.4, 0.4], m['beam'], 8, 5, 0.2)
    limb([(-18, -9.4, 12), (-18.4, -9.7, 8.2), (-18.2, -9.6, 6.6)], [0.2, 0.2, 0.2], m['rope'], 6, 8, 0.2)
    blob((-18.2, -9.6, 5.6), (1.3, 1.1, 1.6), m['iron'], 3, 0.2, 1, 3)
    return {'flame': project((0, 0, 28.2)), 'near': project((0, -10, 8.5)), 'far': project((0, 10, 8.5))}


def wheel():
    m = palette()
    a = np.linspace(0, 2 * math.pi, 73)
    ring = lambda r: np.stack([np.cos(a) * r, 0 * a, np.sin(a) * r], 1)
    n = 6  # the rim is made of curved segments
    for k in range(n):
        b = np.linspace(k * 2 * math.pi / n + 0.03, (k + 1) * 2 * math.pi / n - 0.03, 14)
        outline = [(6.6, -0.8), (7.9, -0.8), (7.9, 0.8), (6.6, 0.8)]
        grid = np.array([[(math.cos(t) * r, y, math.sin(t) * r) for r, y in outline] for t in b])
        sheet(grid, m['plank'], closed=True, rest=np.array([[(r, y, t * 7 + k * 13) for r, y in outline] for t in b]))
    tube(ring(8.1), 0.36, m['iron'], 6, 0.25)
    for k in range(10):
        t = k * 2 * math.pi / 10
        d = np.array([math.cos(t), 0, math.sin(t)])
        limb([d * 1.4, d * 4, d * 6.9], [0.62, 0.48, 0.56], m['plank'], 8, 8, 0.2, k)
    blob((0, -0.3, 0), (1.8, 1.7, 1.8), m['beam'], 4, 0.1)
    tube(ring(1.7) * 0.95 + (0, -1.1, 0), 0.26, m['iron'], 6)
    blob((0, -1.9, 0), (0.75, 0.6, 0.75), m['iron'], 3)
    return {}


# ---------------------------------------------------------------- along the Road

def fire_pit(big):
    m = palette()
    rng = np.random.default_rng(4 + big)
    n, wide = (16, 3.4) if big else (8, 1.9)
    for k in range(n):
        a, r = rng.uniform(0, 2 * math.pi), wide * math.sqrt(rng.uniform(0, 1))
        s = rng.uniform(0.45, 0.95) * (1.15 if big else 1)
        blob((math.cos(a) * r, math.sin(a) * r * 0.7, s * 0.6 + (wide - r) * 0.42), (s, s, s * 0.85), m['char'], 3, 0.35, 1, k, square=0.35)
    for k in range(n * 2):
        a, r = rng.uniform(0, 2 * math.pi), wide * 0.8 * math.sqrt(rng.uniform(0, 1))
        blob((math.cos(a) * r, math.sin(a) * r * 0.7, 0.5 + (wide - r) * 0.5), rng.uniform(0.3, 0.6), m['hot' if k % 3 == 0 else 'coal'], 2, 0.15, 1.5, k)
    for k in range(3 + 2 * big):
        a = rng.uniform(0, math.pi)
        d = np.array([math.cos(a), math.sin(a) * 0.5, 0.25]) * wide * 0.9
        log(m, -d + (0, 0, 1), d + (0, 0, 1.2), 0.36, k, False, 'char')
    return {'flame': project((0, 0, 1.8 if big else 1.1))}


def woodpile():
    m = palette()
    rng = np.random.default_rng(8)
    for row, n in enumerate((4, 3, 2)):
        for i in range(n):
            x, z = (i - (n - 1) / 2) * 4.3 + rng.normal(0, 0.2), 2.0 + row * 3.55
            y = rng.uniform(-1, 1)
            log(m, (x, -5 + y, z), (x + rng.normal(0, 0.4), 6 + y, z), rng.uniform(1.85, 2.2), row * 5 + i)
    log(m, (9.0, -5, 1.2), (12.5, 4, 1.4), 1.2, 40)
    # an axe left in a log
    limb([(1.2, -4.5, 11.4), (4.6, -4.8, 15.2)], [0.28, 0.32], m['plank'], 8, 8, 0.1)
    plank((0.9, -4.5, 10.9), (2.6, 0.6, 1.5), m['iron'], 3, rotation((0, 1, 0), -0.8))
    turn_all(math.radians(-32))
    return {}


def barricade():
    m = palette()
    rng = np.random.default_rng(6)
    top = None
    for k in range(9):
        y = -6 + k * 1.5
        forward = k % 2 == 0
        foot = np.array([(-6.0 if forward else 4.4) + rng.normal(0, 0.5), y, -0.6])
        tip = np.array([(8.4 if forward else -2.4) + rng.normal(0, 0.8), y + rng.normal(0, 0.8), (14.5 if forward else 11.5) + rng.normal(0, 1.2)])
        limb([foot, (foot + tip) / 2 + rng.normal(0, 0.25, 3), tip - (tip - foot) * 0.16, tip], [0.85, 0.8, 0.7, 0.05], m['plank' if k % 3 else 'bark'], 9, 18, 0.3, k)
    limb([(0.6, -8, 6.6), (1.2, 0, 7.0), (0.6, 8, 6.7)], [0.8, 0.85, 0.75], m['bark'], 10, 14, 0.3, 30)
    log(m, (-8, -4, 1.1), (7, -7.5, 1.3), 1.05, 33)
    for y in (-5.8, -2.6, 0.6, 3.6):
        for j in range(3):
            a = np.linspace(0, 2 * math.pi, 14)
            tube(np.stack([0.9 + np.cos(a) * 1.35, y + 0.3 * j + 0.2 * np.sin(a), 6.8 + np.sin(a) * 1.3], 1), 0.2, m['rope'], 5, 0.2)
    turn_all(math.radians(-26))
    # a rag burns at the top
    top = np.array([3.2, -1.5, 11.5])
    blob(top, (0.9, 0.9, 1.0), m['char'], 3, 0.4, 1)
    return {'flame': project(top)}


def lantern():
    m = palette()
    for dx, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        limb([(dx, dy, 0.4), (dx, dy, 4.0)], [0.2, 0.2], m['iron'], 6, 4, 0)
    plank((0, 0, 0.3), (2.9, 2.9, 0.6), m['iron'], 1, None, 0.05)
    plank((0, 0, 4.2), (2.8, 2.8, 0.45), m['iron'], 2, None, 0.05)
    limb([(0, 0, 4.4), (0, 0, 5.1), (0, 0, 5.6)], [1.1, 0.7, 0.15], m['iron'], 8, 8, 0)
    a = np.linspace(0, math.pi, 14)
    tube(np.stack([np.cos(a) * 1.1, 0 * a, 5.2 + np.sin(a) * 1.8], 1), 0.13, m['iron'], 5)
    blob((0, 0, 1.9), (0.42, 0.42, 0.95), m['cold'], 3)
    turn_all(0.5)
    return {'flame': project((0, 0, 2.0))}


def rock(seed, size, flat=0.7):
    m = palette()
    rng = np.random.default_rng(seed)
    n = 1 + seed % 3
    for k in range(n):
        s = size * (1 if k == 0 else rng.uniform(0.3, 0.55))
        at = (0, 0, s * flat * 0.35) if k == 0 else (rng.choice([-1, 1]) * size * rng.uniform(0.8, 1.15), -rng.uniform(0, 3), s * flat * 0.3)
        blob(at, (s * rng.uniform(1, 1.3), s, s * flat), m['rock'], 6, s * 0.22, 1.6 / s, seed * 3 + k, square=0.42, ridged=True)
    grass(m, rng, size * 1.5, 190, 3.0, m['weed'], size)
    cut_ground()
    return {}


def cut_ground():
    """Hides whatever is below the ground."""
    import bpy
    for ob in bpy.context.scene.objects:
        if ob.type != 'MESH':
            continue
        n = len(ob.data.vertices)
        p = np.empty(n * 3, np.float32)
        ob.data.vertices.foreach_get('co', p)
        p[2::3] = np.maximum(p[2::3], -0.25)
        ob.data.vertices.foreach_set('co', p)
        ob.data.update()


def blades(roots, heights, widths, lean, rng):
    """Curved blades of grass, three triangles each."""
    n = len(roots)
    a = rng.uniform(0, 2 * math.pi, n)
    side = np.stack([np.cos(a), np.sin(a), 0 * a], 1) * widths[:, None]
    b = rng.uniform(0, 2 * math.pi, n)
    bend = np.stack([np.cos(b) * lean + 0.12, np.sin(b) * lean * 0.7, 0 * b], 1) * heights[:, None]
    up = np.zeros((n, 3))
    up[:, 2] = heights
    mid = roots + up * 0.6 + bend * 0.3
    tip = roots + up * rng.uniform(0.8, 1, n)[:, None] + bend
    return np.concatenate([np.stack([roots - side, roots + side, mid + side * 0.7], 1), np.stack([roots - side, mid + side * 0.7, mid - side * 0.7], 1), np.stack([mid - side * 0.7, mid + side * 0.7, tip], 1)])


def grass(m, rng, wide, count, height, mat, avoid=0.0):
    x = rng.normal(0, wide * 0.5, count)
    y = rng.uniform(-3, 3, count) - (np.abs(x) < avoid) * avoid * 0.8
    h = height * rng.uniform(0.35, 1.2, count) * np.exp(-(x / wide) ** 2)
    g = blades(np.stack([x, y, 0 * x - 0.2], 1), h, rng.uniform(0.06, 0.14, count), 0.5, rng)
    rest = np.repeat(rng.uniform(0, 60, (3 * count, 1, 3)), 3, 1)
    triangles(g, mat, rest)


def tuft(seed, wide, count, height):
    m = palette()
    rng = np.random.default_rng(seed)
    grass(m, rng, wide, count, height, m['weed'])
    for k in range(int(count / 40)):  # dry stalks with seeds
        x, h = rng.normal(0, wide * 0.4), height * rng.uniform(1.0, 1.6)
        d = rng.normal(0, 0.25)
        p = smooth_path([(x, 0, 0), (x + d * h * 0.4, 0, h * 0.6), (x + d * h, 0, h)], 8)
        tube(p, np.linspace(0.12, 0.05, 8), m['twig'], 5)
        for j in range(5):
            blob(p[-1] - (d * j * 0.3, 0, j * 0.42), (0.16, 0.16, 0.3), m['twig'], 1)
    return {}


def branches(start, direction, length, radius, rng, depth, out, wobble=0.22, up=0.03, fork=0.62, thin=0.62):
    """A gnarled branch and everything that grows from it."""
    n = max(7, int(length / 1.0))
    wobble = wobble if radius > 0.5 else wobble * 0.6
    p, d, path = np.asarray(start, float), unit(direction), []
    turn = rng.normal(0, 1, 3)
    radii = np.linspace(radius, radius * (0.55 if depth else 0.12), n)
    for i in range(n):
        path.append(p)
        turn = turn * 0.72 + rng.normal(0, 1, 3) * 0.6
        d = unit(d + turn * wobble + np.array([0, 0, up]))
        p = p + d * length / n
        if depth and i > n * 0.3 and rng.random() < 0.16:
            q = unit(np.cross(d, rng.normal(0, 1, 3)))
            branches(p, unit(d * 0.5 + q * 0.9), length * rng.uniform(0.3, 0.55), radii[i] * 0.45, rng, max(0, depth - 2), out, wobble, up, fork, thin)
    path.append(p)
    out.append((np.array(path), np.r_[radii, radii[-1]]))
    if depth:
        for s in (-1, 1) if rng.random() < 0.85 else (-1, 1, 0.2):
            q = unit(np.cross(d, unit(np.array([rng.normal(0, 0.35), 1, rng.normal(0, 0.35)]))))
            branches(p, unit(d + q * s * rng.uniform(0.45, 0.95) + np.array([0, rng.normal(0, 0.4), 0])), length * rng.uniform(fork, fork + 0.28), radii[-1] * rng.uniform(0.85, 1.1), rng, depth - 1, out, wobble, up, fork, thin)


def dead_tree(seed, height, depth=6, thick=3.6):
    m = palette()
    rng = np.random.default_rng(seed)
    out = []
    branches((0, 0, height * 0.02), (rng.normal(0, 0.14), 0, 1), height * 0.27, thick, rng, depth, out, 0.13, 0.05)
    parts = [tube_geometry(p, r.clip(0.11), 14 if r[0] > 1 else 7 if r[0] > 0.35 else 4, 0.55 if r[0] > 1 else 0.2, k) for k, (p, r) in enumerate(out)]
    for k in range(8):  # roots
        a = k * math.pi / 4 + rng.normal(0, 0.25)
        d = np.array([math.cos(a), math.sin(a), 0])
        q = smooth_path(np.column_stack([[d * 0.4 * thick + (0, 0, thick * 1.7), d * thick * 1.0 + (0, 0, thick * 0.6), d * thick * 1.9 + (0, 0, 0.35), d * thick * 3.0 + (0, 0, -0.4)], [thick * 0.5, thick * 0.42, thick * 0.26, 0.1]]), 14)
        parts.append(tube_geometry(q[:, :3], q[:, 3].clip(0.1), 9, 0.5, 60 + k))
    join(parts, m['bark'])
    grass(m, rng, thick * 4, 220, 3.4, m['weed'])
    cut_ground()
    return {}


def pine(seed, height, wide):
    """Drooping boughs, each fringed with twigs."""
    m = palette()
    rng = np.random.default_rng(seed)
    lean = rng.normal(0, 0.0016)
    trunk = np.array([(lean * z * z / height * 10, 0, z) for z in np.linspace(0, height, 24)])
    tube(trunk, np.linspace(height * 0.018, 0.08, 24), m['bark'], 8, 0.3)
    tris = []
    z = height * 0.10
    while z < height * 0.985:
        t = z / height
        reach = wide * (1 - t) ** 0.82 * rng.uniform(0.75, 1.1) + 0.35
        for k in range(rng.integers(8, 13)):
            if rng.random() < 0.10:
                continue  # a broken bough
            a, r = rng.uniform(0, 2 * math.pi), reach * rng.uniform(0.6, 1.12)
            d = np.array([math.cos(a), math.sin(a), 0])
            side = np.array([-d[1], d[0], 0])
            n = max(5, int(r * 3.4))
            s = np.linspace(0, 1, n)
            spine = np.outer(s * r, d) + np.array([lean * z * z / height * 10, 0, z]) + np.outer(-0.42 * r * s ** 1.3 + 0.16 * r * s ** 4, (0, 0, 1))
            size = (0.8 + r * 0.2) * (1 - s * 0.7)
            for e in (-1, 1):
                root = np.repeat(spine, 2, 0)
                w = np.repeat(size, 2) * rng.uniform(0.5, 1.2, 2 * n)
                tip = root + np.outer(w, d) * 0.7 + np.outer(w * e, side) + np.stack([0 * w, 0 * w, -w * rng.uniform(0.3, 1.1, 2 * n)], 1)
                tris.append(np.stack([root - d * 0.14, root + d * 0.2 + (0, 0, 0.1), tip], 1))
            tris.append(np.stack([spine[:-1] + (0, 0, 0.14), spine[1:], spine[:-1] - (0, 0, 0.14)], 1))
        z += height * 0.021 * rng.uniform(0.75, 1.3) + 0.12
    t = np.concatenate(tris)
    triangles(t, m['needle'], np.repeat(rng.uniform(0, 40, (len(t), 1, 3)), 3, 1))
    return {}


def bush(seed, wide):
    m = palette()
    rng = np.random.default_rng(seed)
    out = []
    for k in range(9):
        a = rng.uniform(0, math.pi)
        branches((rng.normal(0, wide * 0.16), rng.normal(0, 1), -0.2), (math.cos(a) * 0.9, rng.normal(0, 0.5), 0.9 * math.sin(a) + 0.35), wide * 0.26, 0.24, rng, 3, out, 0.2, 0.02)
    join([tube_geometry(p, r.clip(0.06), 4, 0.1, k) for k, (p, r) in enumerate(out)], m['twig'])
    ends = np.array([p[-1] for p, r in out] + [p[len(p) // 2] for p, r in out])
    ends = ends[rng.integers(0, len(ends), len(ends) * 3)] + rng.normal(0, 0.4, (len(ends) * 3, 3))
    leaf = rng.normal(0, 0.42, (len(ends), 3, 3)) + ends[:, None, :]
    triangles(leaf, m['weed'], np.repeat(rng.uniform(0, 60, (len(leaf), 1, 3)), 3, 1))
    grass(m, rng, wide * 0.6, 260, 3.0, m['weed'])
    cut_ground()
    return {}


# ---------------------------------------------------------------- the Village

def stones(points, normal_axis, size, m, rng, out, detail=2):
    for p in points:
        s = np.array([size, size, size * 0.62]) * rng.uniform(0.75, 1.15, 3)
        s[normal_axis] = size * 0.45
        q, f = sphere(detail)
        q = np.sign(q) * np.abs(q) ** 0.6 * s
        q = q + (noise(q * 1.1 + rng.uniform(0, 99, 3), 3)[:, None] - 0.5) * 0.5
        out.append((q + p, f, q + rng.uniform(0, 80, 3)))


def house(seed, w, wall, roof, d=22):
    """Stone below, dark timber, and a sagging thatched roof with its gable to the Road."""
    m = palette()
    rng = np.random.default_rng(seed)
    # everything is built with its front towards the camera
    front = -d / 2
    door, windows = w * 0.17, [-w * 0.26]
    if w > 48:
        windows.append(w * 0.40)
    out = []
    for z in np.arange(0.8, wall, 1.75):
        shift = rng.uniform(0, 2)
        for x in np.arange(-w / 2 + 1 + shift * 0.4, w / 2 - 0.5, 2.5):
            if abs(x - door) < 3.6 and z < 12 or any(abs(x - q) < 2.9 and 6 < z < 12.6 for q in windows):
                continue
            stones([(x, front, z)], 1, 1.32, m, rng, out)
        for y in np.arange(front + 1, -front, 2.5):
            for x in (-w / 2, w / 2):
                stones([(x, y, z)], 0, 1.32, m, rng, out)
    join(out, m['wall'])
    plank((0, 0, wall / 2), (w - 1.2, d - 1.2, wall), m['wall'], 3, None, 0)
    for x in windows:
        plank((x, front - 0.2, 9.4), (4.6, 0.5, 5.2), m['window'], 1, None, 0)
        for dx in (-2.5, 0, 2.5):
            plank((x + dx, front - 0.7, 9.4), (0.8 if dx else 0.45, 0.9, 6.4), m['beam'], int(x + dx) + 80)
        for z in (6.3, 9.4, 12.5):
            plank((x, front - 0.75, z), (6.2, 0.9, 0.9 if z != 9.4 else 0.4), m['beam'], int(z) + 90)
        plank((x - 4.3, front - 0.9, 9.4), (2.7, 0.4, 5.8), m['plank'], 5, rotation((0, 0, 1), 0.25))
    plank((door, front - 0.1, 5.7), (5.8, 0.5, 11.2), m['window'], 2, None, 0)
    for k in range(3):  # the door stands ajar
        plank((door - 1.75 + k * 1.45, front - 0.9, 5.6), (1.4, 0.45, 10.9), m['plank'], 20 + k)
    for x in (-3.4, 3.4):
        plank((door + x, front - 0.7, 6), (1.2, 1.2, 12.4), m['beam'], int(x) + 30)
    plank((door, front - 0.7, 12.2), (8.8, 1.3, 1.2), m['beam'], 33)
    # timber above the stone
    for x in np.linspace(-w / 2, w / 2, 5):
        plank((x, front - 0.6, wall * 0.5 + 0.4), (1.3, 1.2, wall + 0.6), m['beam'], int(x) + 60)
    plank((0, front - 0.6, wall), (w + 3, 1.5, 1.5), m['beam'], 61)
    # the roof slopes towards the Road: layers of thatch over a sagging ridge
    tris, eave = [], 3.4
    for k in range(int(w * 210)):
        x, t = rng.uniform(-w / 2 - 2.4, w / 2 + 2.4), rng.uniform(0, 1)
        sag = 1.3 * (1 - (2 * x / w) ** 2)
        wave = noise(np.array([[x * 0.25, t * 4, seed]]))[0]
        p = np.array([x, (front - eave) * (1 - t), wall - 1.4 + (roof - sag) * t + 0.9 * wave + 0.4 * ((t * 7) % 1)])
        dn = unit(np.array([rng.normal(0, 0.12), (front - eave), -(roof)]))
        s = np.array([rng.uniform(0.1, 0.24), 0, 0])
        tris.append((p - s, p + s, p + dn * rng.uniform(2, 4.5) + (0, 0, -0.1)))
    tris = np.array(tris)
    triangles(tris, m['thatch'], np.repeat(tris[:, :1] * 0.6 + rng.uniform(0, 9, (len(tris), 1, 3)), 3, 1))
    x, t = np.meshgrid(np.linspace(-w / 2 - 2.4, w / 2 + 2.4, 60), np.linspace(-1, 1, 41))
    sag = 1.3 * (1 - (2 * x / w) ** 2)
    sheet(np.stack([x, (front - eave) * t, wall - 1.6 + (roof - sag) * (1 - np.abs(t))], 2), m['thatch'])
    for k in range(6):  # crossed poles hold the ridge
        x = -w / 2 + (k + 0.5) * w / 6
        for s in (-1, 1):
            limb([(x - s * 1.6, -2.5, wall + roof - 5), (x + s * 1.0, 0, wall + roof + 1.6)], [0.4, 0.34], m['beam'], 7, 6, 0.2, k)
    c = np.array([w * 0.3, 3, 0])
    out = []
    for z in np.arange(wall + roof * 0.35, wall + roof + 6, 1.7):
        for q in np.linspace(0, 2 * math.pi, 9)[:-1] + z:
            stones([c + (math.cos(q) * 2.6, math.sin(q) * 2.6, z)], 1, 1.25, m, rng, out)
    join(out, m['wall'])
    x = rng.uniform(-w / 2 - 2, w / 2 + 2, 700)
    x = x[abs(x - door) > 4]
    g = blades(np.stack([x, np.full(len(x), front - 1.5) - rng.uniform(0, 1.5, len(x)), 0 * x - 0.2], 1), rng.uniform(1, 4, len(x)), np.full(len(x), 0.1), 0.4, rng)
    triangles(g, m['weed'])
    return {'light': project((windows[0], front - 1, 9.4))}


def beacon():
    m = palette()
    rng = np.random.default_rng(3)
    out = []
    for z in np.arange(0.7, 27, 1.7):
        r = 3.4 if z < 25 and z > 4 else 4.7
        n = 8 if r < 4 else 11
        for q in np.linspace(0, 2 * math.pi, n + 1)[:-1] + z * 0.9:
            stones([(math.cos(q) * r, math.sin(q) * r, z)], 1, 1.5, m, rng, out)
    join(out, m['wall'])
    limb([(0, 0, 0), (0, 0, 27)], [3.6, 3.4], m['wall'], 16, 4)
    a = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    bowl = np.array([np.stack([np.cos(a) * r, np.sin(a) * r, np.full(40, z)], 1) for r, z in ((1.6, 27.2), (4.4, 27.8), (6.4, 29.4), (7.2, 31.6), (7.6, 32.0))])
    sheet(bowl, m['iron'], closed=True, solid=0.35)
    for k in range(10):
        q = k * math.pi / 5
        limb([(math.cos(q) * 7.2, math.sin(q) * 7.2, 31), (math.cos(q) * 7.9, math.sin(q) * 7.9, 33.4), (math.cos(q) * 7.5, math.sin(q) * 7.5, 35)], [0.4, 0.34, 0.08], m['iron'], 6, 8, 0)
    for k in range(18):
        q, tilt = rng.uniform(0, math.pi), rng.normal(0, 0.25)
        d = np.array([math.cos(q), math.sin(q), tilt]) * rng.uniform(3, 5.2)
        c = np.array([rng.normal(0, 1.4), rng.normal(0, 1.4), 31.4 + rng.uniform(0, 2.2)])
        log(m, c - d, c + d, rng.uniform(0.5, 0.9), k, True, 'bark')
    grass(m, rng, 9, 260, 3.2, m['weed'], 3)
    cut_ground()
    return {'flame': project((0, 0, 32.5))}


SPRITES = {
    'cart': (cart, 8),
    'wheel': (wheel, 8, {'tilt': 0.0}),
    'ember': (lambda: fire_pit(0), 9),
    'hoard': (lambda: fire_pit(1), 9),
    'wood': (woodpile, 7),
    'barricade': (barricade, 7),
    'lantern': (lantern, 10),
    'rock0': (lambda: rock(3, 6.0), 6.5),
    'rock1': (lambda: rock(7, 8.5, 0.6), 6.5),
    'rock2': (lambda: rock(11, 4.0, 0.75), 6.5),
    'tuft0': (lambda: tuft(1, 9, 420, 4.6), 7),
    'tuft1': (lambda: tuft(2, 6, 260, 6.0), 7),
    'tuft2': (lambda: tuft(5, 13, 620, 3.8), 7),
    'bush0': (lambda: bush(4, 20), 6.5),
    'bush1': (lambda: bush(9, 15), 6.5),
    'tree0': (lambda: dead_tree(17, 100, 6, 4.0), 5.5),
    'tree1': (lambda: dead_tree(33, 78, 6, 2.8), 5.5),
    'tree2': (lambda: dead_tree(44, 60, 5, 2.0), 5.5),
    'pine0': (lambda: pine(3, 74, 14), 5.5),
    'pine1': (lambda: pine(8, 58, 11.5), 5.5),
    'pine2': (lambda: pine(15, 88, 15), 5.5),
    'house0': (lambda: house(3, 46, 17, 24), 5.5),
    'house1': (lambda: house(9, 38, 15, 20), 5.5),
    'house2': (lambda: house(21, 56, 18, 27), 5.5),
    'beacon': (beacon, 7),
}

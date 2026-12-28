"""The Bearer, the Followers and the Shades, one builder per frame."""
import math

import numpy as np
from kit import (blob, bpy, fbm, material, mesh, noise, plank, project, rotation, sheet, smooth_path, triangles, tube, unit)

TURN = math.radians(-24)  # everybody is turned a little towards the camera


def pose(t, *keys):
    """The pose at moment t, easing from one key to the next. A key: its moment, then numbers or points."""
    k = next((i for i in range(1, len(keys)) if t <= keys[i][0]), len(keys) - 1)
    (t0, *a), (t1, *b) = keys[k - 1], keys[k]
    f = min(1, max(0, (t - t0) / (t1 - t0)))
    f = f * f * (3 - 2 * f)
    return [np.asarray(u, float) * (1 - f) + np.asarray(v, float) * f for u, v in zip(a, b)]


def cloth(name, dark, mid, light):
    return material(name, dark, mid, light, scale=0.55, stretch=(1, 1, 0.45), bump=0.35, bump_scale=5)


def palette():
    return {
        'red': cloth('red', '#1d0b09', '#481a15', '#6a2d24'),
        'wine': cloth('wine', '#1f0b0a', '#431613', '#5f231c'),
        'brown': cloth('brown', '#1d1712', '#40342a', '#5e4d3d'),
        'grey': cloth('grey', '#1e1e1f', '#444340', '#66635c'),
        'green': cloth('green', '#161a12', '#353c28', '#525a3e'),
        'leather': material('leather', '#140d08', '#38261a', '#5b412c', scale=0.8, bump=0.4, bump_scale=4),
        'skin': material('skin', '#5a3a2a', '#8a6048', '#a97b5f', scale=0.8, bump=0.1),
        'iron': material('iron', '#25272a', '#56595c', '#8b8c8a', scale=0.9, bump=0.3, bump_scale=4),
        'mail': material('mail', '#1b1c1e', '#47494b', '#77787a', scale=3.2, bump=0.9, bump_scale=2),
        'wood': material('wood', '#1d130c', '#4a3321', '#7c5a3a', scale=0.8, stretch=(1.6, 1.6, 0.16), bump=0.5),
        'black': material('black', '#020202', '#040404', '#070606'),
        'coal': material('coal', '#060505', '#15110f', '#2a211c', scale=1.5, bump=0.9),
        'ember': material('ember', '#000000', '#000000', '#000000', glow='#ff8a35'),
        'linen': cloth('linen', '#4a4335', '#8a7f68', '#b5a98d'),
        'felt': cloth('felt', '#15120f', '#2f2923', '#4a4138'),
        'glass': material('glass', '#20282c', '#20282c', '#20282c', glow='#c9661f'),
        'glassBright': material('glassBright', '#2b3539', '#2b3539', '#2b3539', glow='#ffb95a'),
    }


def limb(points, radii, mat, sides=10, steps=14, rough=0.12, seed=0):
    p = smooth_path(np.column_stack([np.asarray(points, float), radii]), steps)
    return tube(p[:, :3], p[:, 3].clip(0.03), mat, sides, rough, seed)


def turn_all(angle, extra=()):
    """Turns the whole scene around the vertical axis; returns the extra points turned with it."""
    r = rotation((0, 0, 1), angle)
    move_all(r)
    return [r @ np.asarray(p, float) for p in extra]


def move_all(matrix, shift=(0, 0, 0)):
    for ob in bpy.context.scene.objects:
        if ob.type != 'MESH':
            continue
        p = np.empty(len(ob.data.vertices) * 3, np.float32)
        ob.data.vertices.foreach_get('co', p)
        ob.data.vertices.foreach_set('co', (p.reshape(-1, 3) @ np.asarray(matrix).T + shift).astype(np.float32).ravel())
        ob.data.update()


def cloak(mat, top=20.4, hem=2.4, opening=0.55, wide=(2.0, 3.3), low=(4.0, 4.3), phase=None, seed=0, centre=(0, 0), folds=8, ragged=0.9):
    """A cloak hangs from the shoulders in folds that deepen towards the hem."""
    rows, cols = 44, 150
    v = np.linspace(0, 1, rows)[:, None]
    a = np.linspace(-math.pi + opening, math.pi - opening, cols)[None, :] + math.pi  # the front is open
    swell = np.sin(np.clip(v * 5, 0, 1) * math.pi / 2)  # from the neck out to the shoulders
    rx = (0.9 + (wide[0] - 0.9) * swell) + (low[0] - wide[0]) * v ** 1.2
    ry = (0.9 + (wide[1] - 0.9) * swell) + (low[1] - wide[1]) * v ** 1.2
    deep = 0.15 * np.clip(v * 1.6 - 0.12, 0, 1)
    wander = 0.5 * np.sin(v * 3 + seed)
    f = (0.6 * np.sin(a * folds + seed + wander) + 0.4 * np.sin(a * folds * 1.7 + 2.1 * seed - wander * 1.5) + 0.25 * np.sin(a * folds * 3.1 + seed * 4))
    k = 1 + deep * f
    x, y = centre[0] + np.cos(a) * rx * k, centre[1] + np.sin(a) * ry * k
    z = top - (top - hem) * v - 0.6 * (1 - np.cos(a)) * 0.5 * swell * 0.6
    back = 0.5 - 0.5 * np.cos(a)  # 1 behind, 0 in front
    if phase is not None:
        x = x - (1.1 + 0.5 * math.sin(2 * phase)) * v ** 2 * (0.5 + back) - 0.45 * v * np.sin(a * 2 + phase * 2 + v * 4) * back
        z = z + 0.7 * v ** 3 * back * (1 + math.sin(2 * phase))
    grid = np.stack([x, y, z + 0 * x], 2)
    n = fbm(np.stack([a.repeat(rows, 0).ravel() * 6, np.full(rows * cols, seed), np.zeros(rows * cols)], 1), 3, seed).reshape(rows, cols)
    grid[:, :, 2] += (n - 0.5) * 2 * ragged * np.clip(v * 4 - 3, 0, 1)
    grid += (fbm(grid.reshape(-1, 3) * 0.7, 3, seed + 5).reshape(rows, cols, 1) - 0.5) * 0.35
    rest = np.stack([a.repeat(rows, 0) * 3.5, np.zeros((rows, cols)), v.repeat(cols, 1) * (top - hem)], 2)
    return sheet(grid, mat, solid=0.22, rest=rest)


def skirt(mat, top, hem, r0, r1, phase=None, seed=0, folds=7):
    rows, cols = 24, 80
    v = np.linspace(0, 1, rows)[:, None]
    a = np.linspace(0, 2 * math.pi, cols, endpoint=False)[None, :]
    k = 1 + 0.10 * v * np.sin(a * folds + seed) + 0.05 * v * np.sin(a * folds * 2.3 + seed)
    rx, ry = r0[0] + (r1[0] - r0[0]) * v, r0[1] + (r1[1] - r0[1]) * v
    x, y = np.cos(a) * rx * k, np.sin(a) * ry * k
    if phase is not None:
        x = x + 0.5 * v * np.sin(phase + (y > 0) * math.pi) * np.cos(a)
    z = top - (top - hem) * v + 0 * a + 0.25 * v * np.sin(a * 5 + seed)
    return sheet(np.stack([x, y, z], 2), mat, closed=True, solid=0.15)


def hood(mat, centre, size=1.0, seed=0):
    """Rings from the opening around the face back to the drooping point."""
    c = np.asarray(centre, float)
    rings = [(1.55, -0.1, 1.25, 1.75), (1.35, 0, 1.6, 2.1), (0.4, 0.15, 1.95, 2.4), (-0.7, 0.1, 1.95, 2.35), (-1.7, -0.15, 1.5, 1.85), (-2.5, -0.5, 0.8, 1.1), (-3.1, -1.0, 0.15, 0.3)]
    p = smooth_path(np.array(rings), 26)
    a = np.linspace(0, 2 * math.pi, 56, endpoint=False)
    grid = np.zeros((26, 56, 3))
    for i, (x, dz, ry, rz) in enumerate(p):
        k = 1 + 0.05 * np.sin(a * 5 + x * 2 + seed) + 0.03 * np.sin(a * 9 - x * 3)
        peak = 0.25 * np.clip(np.sin(a), 0, 1) ** 4
        grid[i] = np.stack([x + 0.35 * np.sin(a) * (1 if i < 6 else 0.3), np.cos(a) * ry * k, dz + np.sin(a) * rz * k + peak], 1) * size
    grid += (fbm(grid.reshape(-1, 3) * 0.9, 3, seed).reshape(26, 56, 1) - 0.5) * 0.35
    return sheet(grid + c, mat, closed=True, solid=0.22)


def legs(mat, boots, phase, hip=11.6, stride=0.46, spread=1.05, seed=0, step=1):
    """Two legs in step; step 0 is standing still, 1 the full step. Returns how far the body must move so that a foot stands on the ground."""
    feet = []
    built = []
    for side in (-1, 1):
        if phase is None:
            thigh, bend = 0.10 * -side, 0.10
        else:
            a = phase + (0 if side < 0 else math.pi)
            thigh = (stride * math.sin(a) + 0.08) * step - 0.10 * side * (1 - step)
            bend = (0.12 + 0.95 * max(0, math.cos(a)) ** 1.4) * step + 0.10 * (1 - step)
        knee = np.array([math.sin(thigh) * 5.6, side * spread, hip - math.cos(thigh) * 5.6])
        shin = thigh - bend
        ankle = knee + np.array([math.sin(shin) * 5.2, 0, -math.cos(shin) * 5.2])
        pitch = max(-0.7, min(0.35, shin * 0.8 + (0.1 if phase is not None else 0)))
        toe = ankle + np.array([math.cos(pitch) * 2.1, 0, math.sin(pitch) * 2.1 - 0.35])
        built.append((side, knee, ankle, toe))
        feet.append(min(ankle[2], toe[2]) - 0.62)
    drop = -min(feet)
    for side, knee, ankle, toe in built:
        up = np.array([0, 0, drop])
        limb([(0, side * spread, hip) + up, (knee + (0, side * spread, hip)) / 2 + up + (0.15, 0, 0), knee + up, (knee + ankle) / 2 + up - (0.15, 0, 0), ankle + up], [1.45, 1.4, 1.0, 0.95, 0.72], mat, seed=seed + side)
        limb([(knee + ankle) / 2 + up, ankle + up, (ankle + toe) / 2 + up + (0, 0, 0.1), toe + up], [1.08, 0.95, 0.85, 0.5], boots, seed=seed + 3)
    return drop


def arm(shoulder, elbow, hand, mat, skin, thick=1.05, seed=0):
    s, e, h = (np.asarray(v, float) for v in (shoulder, elbow, hand))
    limb([s, (s + e) / 2, e, (e + h) / 2, h - unit(h - e) * 0.7], [thick * 1.1, thick * 1.05, thick * 0.95, thick * 0.9, thick * 0.95], mat, seed=seed, rough=0.3)
    blob(h, (0.62, 0.55, 0.7), skin, 3, 0.1, 1, seed)


def torch(m, low, high):
    low, high = np.asarray(low, float), np.asarray(high, float)
    d = unit(high - low)
    limb([low, (low + high) / 2 + (0.12, 0, 0), high], [0.34, 0.36, 0.42], m['wood'], 8, 14, 0.25, 2)
    side = unit(np.cross(d, (0, 1, 0)))
    for k in range(6):
        a = k * math.pi / 3
        o = math.cos(a) * side + math.sin(a) * np.cross(d, side)
        limb([high - d * 0.5, high + o * 0.85 + d * 0.4, high + o * 1.0 + d * 1.7], [0.13, 0.13, 0.1], m['iron'], 5, 6, 0)
    for k in range(5):
        blob(high + d * (0.5 + 0.25 * k) + (math.sin(k * 2.4) * 0.4, math.cos(k * 2.4) * 0.4, 0), 0.6, m['coal'], 2, 0.2, 1.5, k)
    blob(high + d * 1.1, 0.62, m['ember'], 2)
    return high + d * 1.5


def bearer(phase=None, strike=None):
    """strike: 0..1, from rest over the shoulder, down in front and back to rest."""
    m = palette()
    up = legs(m['brown'], m['leather'], phase, seed=1)
    lean = 0.35 if phase is not None else 0.1
    if strike is not None:
        rest, down = (0.1, (4.6, -2.6, 15.4), (1.7, -4.0, 15.0), 87, 9.5), (1.3, (6.4, -2.4, 16.2), (3.4, -3.6, 16.6), -6, 4.5)
        lean, reach, elbow, angle, below = pose(strike, (0, *rest), (0.16, -0.1, (2.6, -2.6, 19.8), (2.0, -4.3, 17.6), 112, 5.5), (0.42, *down), (0.55, *down), (1, *rest))
    c = np.array([lean, 0, up])
    skirt(m['brown'], 19 + up, 7.2 + up, (1.5, 2.5), (2.6, 3.0), phase, 2)
    limb([c + (1.6, -2.4, 11.9), c + (2.1, 0, 11.7), c + (1.6, 2.4, 11.9)], [0.42, 0.42, 0.42], m['leather'], 6)
    cloak(m['red'], 20.6 + up, 2.6 + up, phase=phase, seed=3, centre=(lean * 0.6 - 0.2, 0))
    cloak(m['wine'], 21.0 + up, 15.2 + up, opening=0.35, wide=(2.35, 3.6), low=(3.1, 4.1), seed=8, centre=(lean, 0), folds=6, ragged=0.5)
    head = c + (0.7, 0, 22.4)
    blob(head + (0.15, 0, -0.1), (1.25, 1.1, 1.5), m['skin'], 4, 0.1, 1, 1)
    blob(head + (1.38, 0, -0.15), (0.35, 0.24, 0.38), m['skin'], 3)
    limb([head + (0.75, -0.5, -1.1), head + (1.1, 0, -1.6), head + (0.75, 0.5, -1.1)], [0.35, 0.5, 0.35], m['leather'], 6)
    hood(m['red'], head, 1.02, 4)
    swing = 0 if phase is None else math.sin(phase * 2) * 0.25
    if strike is None:
        hand = c + (4.6, -2.6, 15.4 + swing)
        arm(c + (0.6, -3.0, 18.6), c + (1.7, -4.0, 15.0), hand, m['wine'], m['skin'], seed=5)
        flame = torch(m, hand + (-0.55, 0, -9.5 if phase is None else -7.5), hand + (0.5, 0, 9.2))
    else:
        hand, angle = c + reach, math.radians(angle)
        arm(c + (0.7, -3.0, 18.7), c + elbow, hand, m['wine'], m['skin'], seed=5)
        d = np.array([math.cos(angle), 0, math.sin(angle)])
        flame = torch(m, hand - d * below, hand + d * 9.4)
    return {'flame': project(turn_all(TURN, [flame])[0])}


def bearer_fallen():
    m = palette()
    rows, cols = 60, 90
    v, u = np.meshgrid(np.linspace(0, 1, rows), np.linspace(-1, 1, cols), indexing='ij')
    x = -10 + 17 * v
    body = np.interp(v, [0, 0.12, 0.4, 0.7, 0.86, 1], [0.5, 1.1, 2.2, 3.1, 2.6, 0.8])
    wide = np.interp(v, [0, 0.3, 0.75, 1], [4.8, 4.4, 4.0, 2.0])
    z = body * np.clip(1 - u ** 2 * 1.4, 0, 1) ** 0.6 + 0.25 + 0.35 * np.sin(u * 13 + v * 5) * np.clip(1.2 - v, 0, 1) * np.exp(-u * u)
    grid = np.stack([x + 0.7 * np.sin(u * 5), u * wide + 0.4 * np.sin(v * 9), z], 2)
    grid += (fbm(grid.reshape(-1, 3) * 0.6, 4, 2).reshape(rows, cols, 1) - 0.5) * 0.9
    sheet(grid, m['red'], solid=0.25)
    hood(m['red'], (7.3, -0.4, 1.9), 0.95, 4)
    blob((8.1, -0.4, 1.6), (1.1, 1.0, 1.1), m['skin'], 3)
    arm((4.5, -2.6, 1.6), (7.5, -4.2, 0.9), (10.4, -3.4, 0.7), m['wine'], m['skin'])
    limb([(-9, -0.8, 0.8), (-12, -1.2, 0.8), (-13.2, -1.3, 1.7)], [1.0, 0.9, 0.55], m['leather'])
    limb([(-9, 1.2, 0.8), (-11.6, 1.6, 0.8), (-12.6, 1.8, 1.5)], [1.0, 0.9, 0.55], m['leather'])
    torch_low, torch_high = (9.5, -5.6, 0.4), (17, -4.4, 0.5)
    limb([torch_low, torch_high], [0.35, 0.4], m['wood'], 8, 8, 0.2)
    blob(torch_high, (0.9, 0.7, 0.7), m['coal'], 3, 0.3, 1.5)
    return {}


def guard(phase=None, level=0, thrust=0):
    """level: 0 the spear stands upright, 1 it points at the enemy, drawn back. thrust: 1 all the way out."""
    m = palette()
    walks = phase is not None
    up = legs(m['brown'], m['leather'], phase if walks else 0.35 + 0.65 * thrust, seed=11, spread=1.25, step=1 if walks else level, stride=0.36 if walks else 0.46)
    swing = math.sin(phase * 2) * 0.25 if walks else 0
    lean, reach, elbow, angle, below, above, shield = pose(level,
        (0, 0.35 if walks else 0.0, (4.2, 2.6, 14.8 + swing), (1.6, 4.0, 15.0), 87, 14.4 + up, 12.5, (1.7, -4.4, 13.0)),
        (1, -0.5 + 1.8 * thrust, (0.6 + 6.8 * thrust, -1.2, 15.0 + 0.6 * thrust), (-2.4 + 6.0 * thrust, 3.4 - 1.2 * thrust, 15.4), 3 - 6.5 * thrust, 10, 12, (2.6, -3.9, 13.8)))
    c = np.array([lean, 0, up])
    skirt(m['mail'], 19.4 + up, 8.4 + up, (1.9, 2.9), (2.9, 3.5), phase, 5)
    limb([c + (1.5, -2.8, 12.2), c + (2.5, 0, 12.0), c + (1.5, 2.8, 12.2)], [0.45] * 3, m['leather'], 6)
    cloak(m['grey'], 20.4 + up, 5.5 + up, opening=1.15, wide=(2.2, 3.7), low=(3.8, 4.4), phase=phase, seed=13, centre=(lean - 0.4, 0))
    cloak(m['brown'], 20.9 + up, 16.6 + up, opening=0.3, wide=(2.4, 3.6), low=(2.8, 4.0), seed=15, centre=(lean, 0), folds=5, ragged=0.4)
    head = c + (0.6, 0, 22.2)
    blob(head, (1.3, 1.15, 1.6), m['skin'], 4, 0.1, 1, 1)
    blob(head + (0.7, 0, -1.1), (0.95, 0.95, 1.0), m['leather'], 3, 0.35, 1.2, 4)  # beard
    # an old helmet with a nose guard, over a mail hood
    blob(head + (-0.45, 0, -0.5), (1.45, 1.4, 2.0), m['mail'], 4, 0.1, 1, 2)
    a = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    dome = np.array([np.stack([np.cos(a) * r, np.sin(a) * r * 0.92, np.full(40, h)], 1) for h, r in [(0.25, 1.78), (0.45, 1.72), (1.0, 1.55), (1.6, 1.15), (2.1, 0.6), (2.45, 0.05)]])
    sheet(dome + head, m['iron'], closed=True, solid=0.12)
    limb([head + (1.55, 0, 0.5), head + (1.75, 0, -0.1), head + (1.72, 0, -0.75)], [0.2, 0.2, 0.17], m['iron'], 5, 5, 0)
    hand, angle = c + reach, math.radians(angle)
    arm(c + (0.4, 2.9, 18.6), c + elbow, hand, m['mail'], m['leather'], seed=17)
    d = np.array([math.cos(angle), 0, math.sin(angle)])
    low, high = hand - d * below, hand + d * above
    limb([low, hand, high], [0.3, 0.32, 0.28], m['wood'], 8, 14, 0.15)
    side = np.cross(d, (0, 1, 0))
    tip = np.array([high, high + d * 0.9 + side * 0.62, high + d * 3.6, high + d * 0.9 - side * 0.62, high + d * 1.2 + np.array([0, -0.22, 0]), high + d * 1.2 + np.array([0, 0.22, 0])])
    mesh(tip, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)], m['iron'], smooth=False)
    # the shield hangs on the near arm
    s = c + shield
    r = np.linspace(0, 1, 12)
    a = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    face = np.array([np.stack([np.cos(a) * k * 4.0, np.full(48, -0.9 * (1 - k * k)), np.sin(a) * k * 4.0], 1) for k in r])
    sheet(face + s, m['wood'], closed=True, solid=0.3, rest=np.stack([face[:, :, 0] * 1.0, face[:, :, 1], face[:, :, 2]], 2))
    ring = np.stack([np.cos(a) * 4.05, np.zeros(48), np.sin(a) * 4.05], 1) + s
    tube(np.vstack([ring, ring[:1]]), 0.3, m['iron'], 6, 0.2)
    blob(s + (0, -0.95, 0), (1.1, 0.7, 1.1), m['iron'], 3)
    for k in range(8):
        blob(s + (math.cos(k * math.pi / 4) * 2.7, -0.55, math.sin(k * math.pi / 4) * 2.7), 0.2, m['iron'], 1)
    turn_all(TURN * 0.8)
    return {}


def slinger(phase=None, ready=0, whirl=0, cast=None):
    """ready: 0 the sling hangs, 1 it is up overhead. whirl: its angle there. cast: 0..1, the
    stone flies at once, the arm follows through and comes back up."""
    m = palette()
    walks = phase is not None
    swing = math.sin(phase) * 1.4 if walks else 0
    out = np.array([math.cos(whirl), math.sin(whirl), 0])
    overhead = (0.0, 0, (1.4, -2.6, 25.4) + out * 0.5, (1.9, -4.3, 21.8), out * 6.5 + (0, 0, 0.8), 1)
    if cast is None:
        lean, step, reach, elbow, sling, big = pose(ready, (0, 0.3 if walks else 0.0, 0, (2.4 + swing, -3.5, 11.6), (0.4 + swing * 0.4, -4.1, 14.8), (0.1, 0, -5.1), 0), (0.55, 0.0, 0, (4.4, -3.4, 18.6), (2.0, -4.6, 17.4), (4.4, 0, -2.6), 1), (1, *overhead))
    else:
        lean, step, reach, elbow, sling, big = pose(cast, (0, 0.6, 0.7, (4.4, -2.6, 24.4), (2.6, -4.1, 21.4), (4.6, 0, 3.4), 1), (0.16, 1.1, 1, (5.8, -2.6, 22.4), (3.0, -3.8, 20.6), (6.0, 0, 0.4), 1), (0.45, 0.8, 1, (5.4, -2.4, 14.6), (3.2, -3.9, 17.0), (3.2, 0, -5.0), 1), (0.72, 0.4, 0.5, (4.6, -3.2, 19.6), (2.4, -4.5, 18.4), (5.4, 0, -2.2), 1), (1, *overhead))
    up = legs(m['brown'], m['leather'], phase if walks else 0.9, seed=21, step=1 if walks else step, stride=0.36 if walks else 0.46)
    c = np.array([lean, 0, up - 0.9])
    skirt(m['brown'], 19 + up, 8.6 + up, (1.5, 2.3), (2.4, 2.8), phase, 7)
    limb([c + (1.6, -2.3, 12.6), c + (2.0, 0, 12.4), c + (1.6, 2.3, 12.6)], [0.4] * 3, m['leather'], 6)
    cloak(m['green'], 20.4 + up - 0.9, 7.2 + up, opening=0.8, wide=(2.0, 3.2), low=(3.4, 4.0), phase=phase, seed=23, centre=(lean - 0.3, 0), ragged=1.4)
    head = c + (0.6, 0, 22.2)
    blob(head + (0.15, 0, -0.1), (1.2, 1.05, 1.45), m['skin'], 4, 0.1, 1, 1)
    blob(head + (1.3, 0, -0.1), (0.35, 0.22, 0.36), m['skin'], 3)
    hood(m['green'], head, 0.98, 9)
    blob(c + (-0.4, -3.7, 11.4), (1.7, 0.9, 1.6), m['leather'], 4, 0.3, 0.8, 3)  # a bag of stones
    limb([c + (-0.4, -3.6, 12.6), c + (0.8, -2.9, 16.5), c + (0.6, 0.5, 20.0)], [0.2] * 3, m['leather'], 5)
    hand = c + reach
    arm(c + (0.4, -2.75, 18.6), c + elbow, hand, m['brown'], m['skin'], 0.9)
    pouch, sag = hand + sling, np.array([0, 0, 0.5])
    for side in (-1, 1):  # two straps; a fighting sling is thicker, to be seen from afar
        limb([hand, hand + sling * 0.5 + sag + (0.25 * side, 0, 0.2 * side), pouch], [0.12 + 0.12 * big] * 3, m['leather'], 5, 10, 0)
    blob(pouch, np.array((0.75, 0.6, 0.55)) * (1 + 0.5 * big), m['leather'], 3, 0.15, 1)
    turn_all(TURN)
    return {}


def hat(mat, band, head):
    """A felt hat with a wide brim that droops a little."""
    a = np.linspace(0, 2 * math.pi, 56, endpoint=False)
    rings = [(3.7, -0.35), (3.2, 0.0), (2.4, 0.25), (1.62, 0.4), (1.55, 1.1), (1.35, 1.9), (0.9, 2.35), (0.05, 2.45)]
    grid = np.array([np.stack([np.cos(a) * r, np.sin(a) * r * 0.95, h + 0.05 * r * np.sin(a * 2 + 0.7) + 0.03 * r * np.sin(a * 5)], 1) for r, h in rings])
    tilt = rotation((0, 1, 0), 0.10)
    sheet(grid @ tilt.T + head + (-0.1, 0, 0.75), mat, closed=True, solid=0.22)
    ring = np.stack([np.cos(a) * 1.66, np.sin(a) * 1.58, np.full(56, 0.62)], 1) @ tilt.T + head + (-0.1, 0, 0.75)
    tube(np.vstack([ring, ring[:1]]), 0.2, band, 6, 0.1)


def hanging_lantern(m, hook, sway):
    """A big lantern hanging from the hook; returns the middle of its flame. What shines is the glass,
    brightest in the middle of each pane; out, it is dark."""
    r = rotation((0, 1, 0), sway)
    at = lambda *p: np.asarray(hook) + r @ np.asarray(p, float)
    a = np.linspace(0, 2 * math.pi, 9)[:-1]
    ring = np.stack([np.cos(a) * 0.4, 0 * a, -0.35 + np.sin(a) * 0.4], 1)
    tube(np.array([at(*p) for p in np.vstack([ring, ring[:1]])]), 0.13, m['iron'], 5)
    limb([at(0, 0, -0.7), at(0, 0, -1.2), at(0, 0, -1.9)], [0.25, 0.8, 1.75], m['iron'], 8, 8, 0)
    for z, size in ((-2.0, 3.5), (-5.9, 3.3)):
        plank(at(0, 0, z), (size, size, 0.42), m['iron'], 1, r, 0.04)
    for dx, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        limb([at(dx * 1.4, dy * 1.4, -2.0), at(dx * 1.4, dy * 1.4, -5.9)], [0.2, 0.2], m['iron'], 6, 4, 0)
    plank(at(0, 0, -3.95), (2.6, 2.6, 3.7), m['glass'], 1, r, 0)
    blob(at(0, 0, -4.1), (1.55, 1.55, 1.6), m['glassBright'], 4, turn=r)  # comes through the panes
    return at(0, 0, -4.1)


def lamplighter(phase=None):
    """No weapon and no hood: a wide hat, a long pale coat, and a big lantern on a crook held out in front."""
    m = palette()
    walks = phase is not None
    up = legs(m['brown'], m['leather'], phase if walks else 0.5, seed=31, step=1 if walks else 0, stride=0.36 if walks else 0.46)
    lean = 0.45 if walks else 0.2
    c = np.array([lean, 0, up - 0.6])
    skirt(m['linen'], 19.6 + up - 0.6, 4.6 + up, (1.75, 2.7), (3.0, 3.4), phase, 33, folds=6)
    limb([c + (1.9, -2.6, 12.6), c + (2.35, 0, 12.4), c + (1.9, 2.6, 12.6)], [0.42] * 3, m['leather'], 6)
    cloak(m['felt'], 20.9 + up - 0.6, 16.2 + up - 0.6, opening=0.3, wide=(2.2, 3.4), low=(2.7, 3.8), seed=35, centre=(lean, 0), folds=5, ragged=0.3)
    head = c + (0.8, 0, 22.1)
    blob(head + (0.1, 0, -0.1), (1.25, 1.1, 1.5), m['skin'], 4, 0.1, 1, 1)
    blob(head + (1.32, 0, -0.2), (0.38, 0.24, 0.36), m['skin'], 3)
    limb([head + (0.6, 0, -1.0), head + (0.95, 0, -2.0), head + (0.8, 0, -3.0)], [0.95, 0.75, 0.2], m['grey'], 9, 10, 0.35, 4)  # a grey beard
    hat(m['felt'], m['leather'], head)
    # the crook, held with both hands
    swing = math.sin(phase * 2) * 0.25 if walks else 0
    low, high = c + (4.5, -3.0, 12.6 + swing), c + (5.0, -3.0, 16.6 + swing)
    d = unit(high - low)
    foot, neck = low - d * (low[2] - (1.6 if walks else 0.3)) / d[2], high + d * 9.6
    limb([foot, low, high, neck, neck + (1.2, 0, 2.2), neck + (3.4, 0, 2.7), neck + (5.0, 0, 1.5), neck + (5.1, 0, 0.5)], [0.32, 0.34, 0.33, 0.3, 0.28, 0.26, 0.22, 0.2], m['wood'], 8, 40, 0.15, 6)
    arm(c + (0.6, 2.8, 18.4), c + (2.6, 2.6, 13.6), low + (0, 0.4, 0), m['linen'], m['skin'], seed=36)
    arm(c + (0.6, -2.9, 18.5), c + (1.9, -4.1, 15.2), high, m['linen'], m['skin'], seed=37)
    flame = hanging_lantern(m, neck + (5.1, 0, 0.5), 0 if not walks else 0.13 * math.sin(phase * 2 - 0.9))
    return {'flame': project(turn_all(TURN, [flame])[0])}


# ---------------------------------------------------------------- Shades

def ash():
    return material('ash', '#050506', '#131317', '#2e2d33', scale=0.9, stretch=(1, 1, 0.3), bump=1.0, bump_scale=2.4)


def tatters(points, count, length, mat, seed, width=0.5, sweep=-0.5):
    """Strips of something that is neither skin nor cloth, hanging and trailing behind."""
    rng = np.random.default_rng(seed)
    points = np.asarray(points, float)
    strips = []
    for k in range(count):
        t = rng.uniform(0, len(points) - 1.001)
        i = int(t)
        p = points[i] + (points[i + 1] - points[i]) * (t - i) + rng.normal(0, 0.5, 3)
        n = length * rng.uniform(0.35, 1.1)
        w = width * rng.uniform(0.5, 1.5)
        out = rng.uniform(-math.pi, math.pi)
        side = np.array([math.cos(out), math.sin(out), 0]) * w
        steps = 6
        path = [p + np.array([sweep * n * (s / steps) ** 1.7 + 0.35 * math.sin(s * 1.7 + k), 0.2 * math.sin(s + k * 2), -n * s / steps]) for s in range(steps + 1)]
        for s in range(steps):
            a, b = 1 - s / steps, 1 - (s + 1) / steps
            q0, q1, r0, r1 = path[s] - side * a, path[s] + side * a, path[s + 1] - side * b, path[s + 1] + side * b
            strips += [(q0, q1, r1), (q0, r1, r0)]
    s = np.array(strips)
    s[:, :, 2] = s[:, :, 2].clip(0.05)
    return triangles(s, mat)


def claw(hand, size, direction, m):
    d = unit(direction)
    for j in (-1, 0, 1):
        tip = hand + d * size + np.array([0, j * size * 0.35, -abs(j) * size * 0.1])
        limb([hand, (hand + tip) / 2 + (0, 0, size * 0.18), tip], [size * 0.16, size * 0.12, 0.03], m, 6, 8, 0.1)


def shade(kind, phase):
    m, eye = ash(), material('eye', '#000000', '#000000', '#000000', glow='#e8ecff')
    red = material('eyeRed', '#000000', '#000000', '#000000', glow='#ff7a45')
    s, k = math.sin(phase), math.cos(phase)
    bob = 0.35 * math.sin(phase * 2)

    def leg(hip, reach, side, thick, tall):
        a = phase + (0 if side < 0 else math.pi)
        lift = max(0, math.cos(a)) * tall * 0.16
        foot = np.array([hip[0] + 0.3 + reach * math.sin(a), side * abs(hip[1]) * 1.15, 0.5 + lift])
        knee = (np.asarray(hip) + foot) / 2 + (tall * 0.24, 0, tall * 0.08)
        hock = foot * 0.72 + knee * 0.28 + (-tall * 0.13, 0, tall * 0.07)
        limb([hip, knee, hock, foot, foot + (thick * 1.7, 0, -0.25)], [thick * 1.25, thick, thick * 0.55, thick * 0.6, 0.12], m, 9, 20, 0.6, int(side + 3))

    if kind == 'prowler':
        hips, neck = np.array([-3.4, 0, 9.4 + bob]), np.array([3.3, 0, 15.2 + bob])
        limb([hips - (0.6, 0, 1), hips + (0.8, 0, 2.6), (0.4, 0, 14.6 + bob), neck, neck + (1.6, 0, -0.3)], [1.7, 2.2, 3.1, 2.0, 1.2], m, 14, 26, 0.8, 1)
        head = neck + (3.2, 0, -0.1)
        blob(head, (2.0, 1.3, 1.45), m, 4, 0.7, 0.8, 5)
        limb([head + (0.4, 0, -0.9), head + (1.9, 0, -1.6)], [0.75, 0.3], m, 8, 8, 0.3)
        for side in (-1, 1):
            leg(hips + (0, side * 1.5, 0), 3.0, side, 1.15, 9.4)
            a = -s * side
            shoulder = np.array([1.8, side * 2.5, 14.4 + bob])
            hand = np.array([5.6 + 2.0 * a, side * 3.2, 4.4 + 0.8 * k * side])
            limb([shoulder, (3.4 + a, side * 4.0, 9.8), hand], [1.3, 0.75, 0.5], m, 9, 18, 0.6, 7 + side)
            claw(hand, 2.6, (0.6, 0, -0.8), m)
        tatters([hips, (-1, 0, 13.5), (1.2, 0, 15.5), neck], 90, 7.5, m, 3)
        tatters([(2.5, -3.6, 12), (4.2, -3.8, 8)], 16, 4, m, 4, 0.3)
        eyes = [(head + (1.45, side * 0.62, 0.45), 0.21, eye) for side in (-1, 1)]
    elif kind == 'thief':
        hips, neck = np.array([-3.6, 0, 6.6 + bob]), np.array([2.8, 0, 8.8 + bob])
        limb([hips - (0.5, 0, 0.6), hips + (1.4, 0, 1.6), (0.4, 0, 9.0 + bob), neck], [1.1, 1.5, 1.75, 1.0], m, 12, 22, 0.6, 1)
        head = neck + (1.9, 0, 0.9)
        blob(head, (1.6, 1.0, 1.05), m, 4, 0.45, 0.9, 6)
        for side in (-1, 1):
            limb([head + (-0.6, side * 0.7, 0.6), head + (-2.4, side * 1.3, 2.0)], [0.5, 0.05], m, 6, 8, 0.2)
            leg(hips + (0, side * 1.2, 0), 3.2, side, 0.75, 6.6)
            a = s * side
            hand = np.array([4.6 + 3.0 * a, side * 1.9, 0.9 + 1.3 * max(0, k * side)])
            limb([(1.8, side * 1.4, 8.4 + bob), (2.4 + a * 0.7, side * 2.5, 5.0), hand], [0.85, 0.5, 0.36], m, 8, 16, 0.5, 4 + side)
            claw(hand, 1.8, (1, 0, -0.35), m)
        tatters([hips, (-1, 0, 8.6), (1.2, 0, 9.4)], 60, 4.6, m, 5, 0.35, -1.1)
        eyes = [(head + (1.2, side * 0.5, 0.3), 0.17, eye) for side in (-1, 1)]
    else:
        hips, neck = np.array([-3.2, 0, 13.2 + bob]), np.array([5.4, 0, 23.4 + bob])
        limb([hips - (0.4, 0, 1.4), hips + (0.8, 0, 3.6), (0.2, 0, 21.5 + bob), (3.4, 0, 24.0 + bob), neck], [3.6, 4.4, 6.6, 5.2, 2.6], m, 20, 34, 0.9, 1)
        blob((-1.2, 0, 23.5 + bob), (4.6, 5.6, 4.2), m, 5, 1.6, 0.35, 8)
        head = neck + (1.9, 0, -1.0)
        blob(head, (2.1, 1.7, 1.9), m, 4, 0.8, 0.7, 6)
        limb([head + (0.6, 0, -1.0), head + (2.2, 0, -2.0)], [1.2, 0.6], m, 8, 8, 0.4)
        for side in (-1, 1):
            leg(hips + (0, side * 2.6, 0), 3.0, side, 2.5, 13.2)
            a = -s * side
            hand = np.array([5.8 + 2.4 * a, side * 6.6, 4.0 + 0.8 * k * side])
            limb([(1.6, side * 5.2, 22.4 + bob), (2.6, side * 7.2, 17), (3.8 + a, side * 7.4, 11.4), hand], [3.2, 2.7, 2.3, 1.7], m, 14, 26, 0.8, 9 + side)
            claw(hand, 3.8, (0.5, 0, -0.8), m)
        tatters([hips, (-4.4, 0, 19), (-2.6, 0, 25), (2, 0, 27)], 130, 9.5, m, 7, 0.7)
        tatters([(2, -8.4, 19), (4, -8.6, 9)], 40, 6, m, 8, 0.5)
        eyes = [(head + (1.55, side * 0.8, 0.45), 0.3, red) for side in (-1, 1)]
    for at, r, mat in eyes:
        blob(at, r, mat, 2)
    turn_all(TURN * 1.1)
    return {}


def joint(root, end, upper, lower, pole):
    """Where a knee or an elbow is, between two bones of these lengths, on the side of `pole`. Returns it and where the end really gets."""
    root, end = np.asarray(root, float), np.asarray(end, float)
    way, d = min(np.linalg.norm(end - root), (upper + lower) * 0.998), unit(end - root)
    along = (upper ** 2 - lower ** 2 + way ** 2) / (2 * way)
    side = unit(np.asarray(pole, float) - d * np.dot(pole, d))
    return root + d * along + side * math.sqrt(max(0, upper ** 2 - along ** 2)), root + d * way


# The hurl of a Hurler, moment by moment: how high its hips are, how far it leans (radians, forwards),
# then its near arm: the angle from hanging down, forwards, and how much the elbow bends; then the
# angle of the far arm, and where the near and the far foot stand.
AT_REST = (21.1, 0.10, -0.12, 0.36, 0.06, -1.6, 1.8)
ARM_BACK = (20.0, -0.34, -2.30, -0.30, 1.35, -5.0, 4.6)
ROUND = -2 * math.pi  # the arm goes over the head, all the way around
RAISING = [(0, *AT_REST), (0.22, 18.0, 0.36, -0.28, 0.10, 0.25, -3.6, 3.4), (0.8, *ARM_BACK), (1, 19.6, -0.40, -2.42, -0.38, 1.45, -5.0, 4.6)]
HURLING = [(0, *RAISING[-1][1:]), (0.14, 20.4, -0.05, -3.35, 0.35, 0.9, -4.6, 4.8), (0.30, 19.6, 0.42, -4.75, 0.25, -0.5, -4.0, 5.0),
           (0.45, 18.8, 0.55, -5.45, -0.10, -0.9, -3.8, 5.0), (0.60, 19.2, 0.45, -5.75, 0.0, -0.7, -3.4, 4.4), (1, *AT_REST[:2], ROUND + AT_REST[2], *AT_REST[3:])]


def hurler(phase=None, keys=None, t=0):
    """Tall and thin, with arms that nearly reach the ground: it walks when it has a phase, or it is at moment t of `keys`."""
    m, eye = ash(), material('eye', '#000000', '#000000', '#000000', glow='#e8ecff')
    walks = phase is not None
    if walks:
        s, k = math.sin(phase), math.cos(phase)
        hip, lean, bend = 20.4 + 0.5 * math.cos(phase * 2), 0.16 + 0.03 * math.sin(phase * 2), 0.42
        swing = {-1: -0.10 + 0.24 * math.sin(phase + 0.5), 1: -0.10 - 0.24 * math.sin(phase + 0.5)}
        feet = {-1: (-5.6 * s, max(0, -k) * 2.6), 1: (5.6 * s, max(0, k) * 2.6)}
    else:
        hip, lean, near, bend, far, near_foot, far_foot = (float(v) for v in pose(t, *keys))
        swing, feet = {-1: near, 1: far}, {-1: (near_foot, 0), 1: (far_foot, 0)}
    hips = np.array([-0.6 - 3.0 * lean, 0, hip])
    c, n = math.cos(lean), math.sin(lean)
    up = lambda x, y, z: hips + (x * c + z * n, y, z * c - x * n)  # a place on the body, which leans from the hips
    limb([up(-0.5, 0, -1.2), up(0.2, 0, 1.6), up(-0.5, 0, 6.5), up(-0.9, 0, 11.5), up(0.1, 0, 15.2), up(1.9, 0, 17.6), up(3.3, 0, 19.0)],
         [1.3, 1.75, 1.35, 2.15, 2.0, 0.85, 0.7], m, 14, 30, 0.7, 1)
    limb([up(0.1, -3.1, 14.6), up(-0.5, 0, 15.6), up(0.1, 3.1, 14.6)], [0.9, 1.35, 0.9], m, 10, 12, 0.5, 2)
    head = up(4.3, 0, 19.6)
    blob(head, (1.75, 1.05, 1.35), m, 4, 0.5, 0.8, 5)
    limb([head + (0.5, 0, -0.7), head + (1.6, 0, -1.9)], [0.6, 0.2], m, 8, 8, 0.3)
    hands = {}
    for side in (-1, 1):
        x, lift = feet[side]
        root, foot = hips + (0, side * 1.3, -0.4), np.array([hips[0] + x + 0.9, side * 1.7, 0.6 + lift])
        knee, foot = joint(root, foot, 10.4, 10.2, (1, 0, 0.1))
        limb([root, (root + knee) / 2, knee, (knee + foot) / 2 - (0.35, 0, 0), foot, foot + (2.6, 0, -0.3 - 0.25 * lift)], [1.3, 0.95, 0.72, 0.6, 0.48, 0.1], m, 9, 26, 0.5, side + 3)
        shoulder, a = up(0.1, side * 3.2, 14.6), swing[side]
        b = a + (bend if side < 0 or walks else 0.30)
        elbow = shoulder + (15.2 * math.sin(a), side * 0.9, -15.2 * math.cos(a))
        hand = elbow + (16.2 * math.sin(b), -side * 0.5, -16.2 * math.cos(b))
        limb([shoulder, (shoulder + elbow) / 2, elbow, (elbow + hand) / 2, hand], [1.15, 0.85, 0.78, 0.66, 0.5], m, 9, 28, 0.5, 7 + side)
        claw(hand, 3.0, (math.sin(b + 0.25), 0, -math.cos(b + 0.25)), m)
        tatters([shoulder + (0, 0, -0.6), elbow, elbow * 0.4 + hand * 0.6], 14, 4.2, m, 5 + side, 0.32)
        hands[side] = hand + 1.7 * np.array([math.sin(b), 0, -math.cos(b)])
    tatters([hips, up(-1.2, 0, 7), up(-1.0, 0, 13), up(0.6, 0, 16)], 46, 6.5, m, 3, 0.4)
    for side in (-1, 1):
        blob(head + (1.25, side * 0.55, 0.35), 0.22, eye, 2)
    return {'hand': project(turn_all(TURN * 1.1, [hands[-1]])[0])}


def stone():
    """What a Hurler hurls: pale, to be seen in the dark. It stands around (0, 0), so that it can spin."""
    blob((0, 0, 0), (2.9, 2.5, 2.5), material('pale', '#4a4d52', '#7f838a', '#b4b8bd', scale=0.7, bump=0.8, bump_scale=2.5), 4, 0.35, 0.5, 4, square=0.35)
    return {}


def cycle(name, count, build, density):
    """An animation that ends where it begins."""
    return {f'{name}{i}': (lambda i=i: build(2 * math.pi * i / count), density) for i in range(count)}


def action(name, count, build, density):
    """An animation from 0 to 1, both included."""
    return {f'{name}{i}': (lambda i=i: build(i / (count - 1)), density) for i in range(count)}


def spear(t):
    """How far the spear is out during a blow. The same keys as `lunge` in scene.ts."""
    return float(pose(t, (0, 0.3), (0.15, 1), (0.4, 1), (1, 0))[0])


SPRITES = {
    'bearer0': (lambda: bearer(), 8),
    **cycle('bearerWalk', 24, lambda a: bearer(a), 8),
    **action('bearerStrike', 12, lambda t: bearer(strike=t), 8),
    'bearerFallen0': (bearer_fallen, 8),
    'guard0': (lambda: guard(), 7),
    **cycle('guardWalk', 32, lambda a: guard(a), 7),
    **action('guardReady', 8, lambda t: guard(level=t), 7),
    **action('guardAttack', 12, lambda t: guard(level=1, thrust=spear(t)), 7),
    'slinger0': (lambda: slinger(), 7),
    **cycle('slingerWalk', 32, lambda a: slinger(a), 7),
    **action('slingerReady', 8, lambda t: slinger(ready=t), 7),
    **cycle('slingerWhirl', 16, lambda a: slinger(ready=1, whirl=-a), 7),
    **action('slingerAttack', 12, lambda t: slinger(cast=t), 7),
    'lamplighter0': (lambda: lamplighter(), 7),
    **cycle('lamplighterWalk', 32, lambda a: lamplighter(a), 7),
    **{k: v for kind in ('prowler', 'thief', 'brute') for k, v in cycle(kind, 24, lambda a, kind=kind: shade(kind, a), 6.5).items()},
    **cycle('hurler', 20, hurler, 6),
    **action('hurlerRaise', 9, lambda t: hurler(keys=RAISING, t=t), 6),
    **action('hurlerThrow', 10, lambda t: hurler(keys=HURLING, t=t), 6),
    'stone0': (stone, 8),
}

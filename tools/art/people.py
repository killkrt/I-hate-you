"""The Bearer, the Followers and the Shades, one builder per frame."""
import math

import numpy as np
from kit import (blob, bpy, fbm, material, mesh, noise, plank, project, rotation, sheet, smooth_path, triangles, tube, unit)

TURN = math.radians(-24)  # everybody is turned a little towards the camera
WALK = 8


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


def legs(mat, boots, phase, hip=11.6, stride=0.46, spread=1.05, seed=0):
    """Two legs in step. Returns how far the body must move so that a foot stands on the ground."""
    feet = []
    built = []
    for side in (-1, 1):
        if phase is None:
            thigh, bend = 0.10 * -side, 0.10
        else:
            a = phase + (0 if side < 0 else math.pi)
            thigh = stride * math.sin(a) + 0.08
            bend = 0.12 + 0.95 * max(0, math.cos(a)) ** 1.4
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
    m = palette()
    up = legs(m['brown'], m['leather'], phase, seed=1)
    lean = 0.35 if phase is not None else 0.1
    if strike is not None:
        lean = 0.9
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
    else:  # 0: raised behind the shoulder, 1: brought down in front
        angle = (math.radians(62), math.radians(2))[strike]
        hand = c + ((3.6, -2.6, 19.4), (6.2, -2.4, 16.6))[strike]
        arm(c + (0.8, -2.9, 18.8), c + ((2.6, -4.2, 17.4), (3.4, -3.6, 16.6))[strike], hand, m['wine'], m['skin'], seed=5)
        d = np.array([math.cos(angle), 0, math.sin(angle)])
        flame = torch(m, hand - d * 4.5, hand + d * 9.5)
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


def guard(phase=None, thrust=False):
    m = palette()
    up = legs(m['brown'], m['leather'], phase if not thrust else 0.9, seed=11, spread=1.25)
    lean = 1.0 if thrust else 0.35 if phase is not None else 0.0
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
    swing = 0 if phase is None else math.sin(phase * 2) * 0.25
    hand = c + ((7.4, -1.2, 15.6) if thrust else (4.2, 2.6, 14.8 + swing))
    arm(c + (0.4, 2.9, 18.6), c + ((3.6, 2.2, 15.6) if thrust else (1.6, 4.0, 15.0)), hand, m['mail'], m['leather'], seed=17)
    d = unit([1, 0, -0.06]) if thrust else unit([0.05, 0, 1])
    low, high = hand - d * (10 if thrust else 14.4 + up), hand + d * (12 if thrust else 12.5)
    limb([low, hand, high], [0.3, 0.32, 0.28], m['wood'], 8, 14, 0.15)
    side = np.cross(d, (0, 1, 0))
    tip = np.array([high, high + d * 0.9 + side * 0.62, high + d * 3.6, high + d * 0.9 - side * 0.62, high + d * 1.2 + np.array([0, -0.22, 0]), high + d * 1.2 + np.array([0, 0.22, 0])])
    mesh(tip, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)], m['iron'], smooth=False)
    # the shield hangs on the near arm
    s = c + ((2.6, -3.9, 13.8) if thrust else (1.7, -4.4, 13.0))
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


def slinger(phase=None, cast=False):
    m = palette()
    up = legs(m['brown'], m['leather'], phase, seed=21)
    lean = 0.3 if phase is not None else 0.0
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
    if cast:
        hand = c + (3.0, -2.6, 25.6)
        arm(c + (0.5, -2.7, 18.7), c + (2.4, -4.2, 21.6), hand, m['brown'], m['skin'], 0.9)
        ends = [(hand, hand + (-3.6, 0, 1.8), hand + (-6.6, 0, 0.6)), (hand, hand + (-3.4, 0.4, 1.2), hand + (-6.4, 0.3, 0.2))]
        pouch = hand + (-6.8, 0.1, 0.3)
    else:
        swing = 0 if phase is None else math.sin(phase) * 1.4
        hand = c + (2.4 + swing, -3.5, 11.6)
        arm(c + (0.3, -2.8, 18.4), c + (0.4 + swing * 0.4, -4.1, 14.8), hand, m['brown'], m['skin'], 0.9)
        ends = [(hand, hand + (0.5, 0, -2.4), hand + (0.2, 0, -4.8)), (hand, hand + (-0.4, 0, -2.4), hand + (0, 0, -4.8))]
        pouch = hand + (0.1, 0, -5.1)
    for e in ends:
        limb(e, [0.12] * 3, m['leather'], 5, 10, 0)
    blob(pouch, (0.75, 0.6, 0.55), m['leather'], 3, 0.15, 1)
    turn_all(TURN)
    return {}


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

    def claw(hand, size, direction):
        d = unit(direction)
        for j in (-1, 0, 1):
            tip = hand + d * size + np.array([0, j * size * 0.35, -abs(j) * size * 0.1])
            limb([hand, (hand + tip) / 2 + (0, 0, size * 0.18), tip], [size * 0.16, size * 0.12, 0.03], m, 6, 8, 0.1)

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
            claw(hand, 2.6, (0.6, 0, -0.8))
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
            claw(hand, 1.8, (1, 0, -0.35))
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
            claw(hand, 3.8, (0.5, 0, -0.8))
        tatters([hips, (-4.4, 0, 19), (-2.6, 0, 25), (2, 0, 27)], 130, 9.5, m, 7, 0.7)
        tatters([(2, -8.4, 19), (4, -8.6, 9)], 40, 6, m, 8, 0.5)
        eyes = [(head + (1.55, side * 0.8, 0.45), 0.3, red) for side in (-1, 1)]
    for at, r, mat in eyes:
        blob(at, r, mat, 2)
    turn_all(TURN * 1.1)
    return {}


SPRITES = {
    'bearer0': (lambda: bearer(), 8),
    **{f'bearerWalk{i}': (lambda i=i: bearer(2 * math.pi * i / WALK), 8) for i in range(WALK)},
    'bearerStrike0': (lambda: bearer(strike=0), 8),
    'bearerStrike1': (lambda: bearer(strike=1), 8),
    'bearerFallen0': (bearer_fallen, 8),
    'guard0': (lambda: guard(), 7),
    **{f'guardWalk{i}': (lambda i=i: guard(2 * math.pi * i / 6), 7) for i in range(6)},
    'guardAttack0': (lambda: guard(thrust=True), 7),
    'slinger0': (lambda: slinger(), 7),
    **{f'slingerWalk{i}': (lambda i=i: slinger(2 * math.pi * i / 6), 7) for i in range(6)},
    'slingerAttack0': (lambda: slinger(cast=True), 7),
    **{f'{kind}{i}': (lambda kind=kind, i=i: shade(kind, 2 * math.pi * i / 6), 6.5) for kind in ('prowler', 'thief', 'brute') for i in range(6)},
}

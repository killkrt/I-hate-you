"""Shared kit for the art: noise, geometry builders, materials and the camera.

One Blender unit is one world unit of the game (a person is about 24 tall).
Things face right (+x), up is +z, and the camera looks along +y, slightly down.
"""
import math
import os
import tempfile

import bpy
import numpy as np
import OpenImageIO as oiio

TILT = math.radians(9)  # how much the camera looks down


# ---------------------------------------------------------------- noise

def _hash(ix, iy, iz, seed):
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + iz.astype(np.int64) * 2147483647 + seed * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 16)) * 2246822519) & 0xFFFFFFFF
    return ((n ^ (n >> 15)) & 0xFFFFFF) / 0xFFFFFF


def noise(p, seed=0):
    """Value noise in 0..1 at points p (n, 3)."""
    p = np.asarray(p, float)
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out = out + w * _hash(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz, seed)
    return out


def fbm(p, octaves=4, seed=0, ridged=False):
    p = np.asarray(p, float)
    total, amp, norm = 0, 1.0, 0.0
    for o in range(octaves):
        n = noise(p * 2.03 ** o + o * 17.1, seed + o)
        total = total + amp * (1 - np.abs(2 * n - 1) if ridged else n)
        norm += amp
        amp *= 0.5
    return total / norm


# ---------------------------------------------------------------- scene

def clear():
    for collection in (bpy.data.objects, bpy.data.meshes, bpy.data.lights, bpy.data.cameras):
        for item in list(collection):
            collection.remove(item)


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'  # sprites are small: a GPU loses more time starting up than it saves
    scene.cycles.max_bounces = 3
    scene.cycles.use_adaptive_sampling = False
    scene.render.film_transparent = True
    scene.render.resolution_percentage = 100
    scene.render.use_persistent_data = False
    layer = scene.view_layers[0]
    layer.use_pass_combined = True
    for name in ('diffuse_color', 'diffuse_direct', 'diffuse_indirect', 'normal', 'emit'):
        setattr(layer, f'use_pass_{name}', True)
    # A dome brighter at the top: the soft, colourless light of an overcast sky.
    world = bpy.data.worlds.new('Dome')
    scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    nodes.clear()
    coords = nodes.new('ShaderNodeTexCoord')
    split = nodes.new('ShaderNodeSeparateXYZ')
    ramp = nodes.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value = -0.35
    ramp.inputs['From Max'].default_value = 1
    ramp.inputs['To Min'].default_value = 0.12
    ramp.inputs['To Max'].default_value = 1.7
    background = nodes.new('ShaderNodeBackground')
    output = nodes.new('ShaderNodeOutputWorld')
    links.new(coords.outputs['Generated'], split.inputs[0])
    links.new(split.outputs['Z'], ramp.inputs['Value'])
    links.new(ramp.outputs['Result'], background.inputs['Color'])
    links.new(background.outputs[0], output.inputs[0])


# ---------------------------------------------------------------- materials

def srgb(colour):
    c = np.array([int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return tuple(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)) + (1.0,)


_materials = {}


def material(name, dark, mid, light, scale=1.0, stretch=(1, 1, 1), bump=0.5, bump_scale=3.0, cracks=0.0, glow=None):
    """Colour and relief from layered noise in the mesh's own 'rest' space, so
    that the texture follows a limb or a cloak when it moves."""
    key = (name, dark, mid, light, scale, stretch, bump, bump_scale, cracks, glow)  # two palettes may use the same name
    if key in _materials:
        return _materials[key]
    m = bpy.data.materials.new(name)
    _materials[key] = m
    m.use_fake_user = True
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    output = nodes.new('ShaderNodeOutputMaterial')
    if glow:
        e = nodes.new('ShaderNodeEmission')
        e.inputs['Color'].default_value = srgb(glow)
        path = nodes.new('ShaderNodeLightPath')  # seen by the camera, but casts no light on its surroundings
        strength = path.outputs['Is Camera Ray']
        if cracks:  # coals: hot cracks between dark lumps
            where = nodes.new('ShaderNodeTexCoord')
            v = nodes.new('ShaderNodeTexNoise')
            v.inputs['Scale'].default_value = cracks
            v.inputs['Detail'].default_value = 5
            links.new(where.outputs['Object'], v.inputs['Vector'])
            heat = nodes.new('ShaderNodeMapRange')
            heat.inputs['From Min'].default_value = 0.4
            heat.inputs['From Max'].default_value = 0.68
            links.new(v.outputs[0], heat.inputs['Value'])
            both = nodes.new('ShaderNodeMath')
            both.operation = 'MULTIPLY'
            links.new(strength, both.inputs[0])
            links.new(heat.outputs['Result'], both.inputs[1])
            strength = both.outputs[0]
        links.new(strength, e.inputs['Strength'])
        shader = e.outputs[0]
        if mid != '#000000':  # it has a colour of its own, seen when the glow is out
            surface = nodes.new('ShaderNodeBsdfDiffuse')
            surface.inputs['Color'].default_value = srgb(mid)
            add = nodes.new('ShaderNodeAddShader')
            links.new(shader, add.inputs[0])
            links.new(surface.outputs[0], add.inputs[1])
            shader = add.outputs[0]
        links.new(shader, output.inputs[0])
        return m
    rest = nodes.new('ShaderNodeAttribute')
    rest.attribute_name = 'rest'
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = tuple(scale * s for s in stretch)
    links.new(rest.outputs['Vector'], mapping.inputs['Vector'])

    def tex(k, detail, rough=0.6):
        t = nodes.new('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value = k
        t.inputs['Detail'].default_value = detail
        t.inputs['Roughness'].default_value = rough
        links.new(mapping.outputs[0], t.inputs['Vector'])
        return t.outputs[0]

    ramp = nodes.new('ShaderNodeValToRGB')
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.32, srgb(dark)
    e[1].position, e[1].color = 0.70, srgb(light)
    middle = e.new(0.5)
    middle.color = srgb(mid)
    links.new(tex(1.0, 8, 0.68), ramp.inputs[0])
    diffuse = nodes.new('ShaderNodeBsdfDiffuse')
    height = tex(bump_scale, 6)
    colour = ramp.outputs[0]
    if cracks:
        v = nodes.new('ShaderNodeTexVoronoi')
        v.feature = 'DISTANCE_TO_EDGE'
        v.inputs['Scale'].default_value = cracks
        links.new(mapping.outputs[0], v.inputs['Vector'])
        edge = nodes.new('ShaderNodeMapRange')
        edge.inputs['From Max'].default_value = 0.08
        links.new(v.outputs['Distance'], edge.inputs['Value'])
        join = nodes.new('ShaderNodeMath')
        join.operation = 'MULTIPLY'
        links.new(edge.outputs['Result'], join.inputs[0])
        links.new(height, join.inputs[1])
        height = join.outputs[0]
    b = nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = bump
    b.inputs['Distance'].default_value = 1.0
    links.new(height, b.inputs['Height'])
    links.new(colour, diffuse.inputs['Color'])
    links.new(b.outputs[0], diffuse.inputs['Normal'])
    links.new(diffuse.outputs[0], output.inputs[0])
    return m


# ---------------------------------------------------------------- geometry

def mesh(points, faces, mat, rest=None, smooth=True, solid=0.0):
    points = np.asarray(points, float)
    me = bpy.data.meshes.new('m')
    if isinstance(faces, np.ndarray):  # in bulk: hills and grass have a million triangles
        n, sides = faces.shape
        me.vertices.add(len(points))
        me.vertices.foreach_set('co', points.astype(np.float32).ravel())
        me.loops.add(n * sides)
        me.loops.foreach_set('vertex_index', faces.astype(np.int32).ravel())
        me.polygons.add(n)
        me.polygons.foreach_set('loop_start', np.arange(0, n * sides, sides, dtype=np.int32))
    else:
        me.from_pydata(points.tolist(), [], [tuple(int(i) for i in f) for f in faces])
    a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
    a.data.foreach_set('vector', np.asarray(points if rest is None else rest, np.float32).ravel())
    me.materials.append(mat)
    me.polygons.foreach_set('use_smooth', np.full(len(me.polygons), smooth))
    me.update()
    ob = bpy.data.objects.new('o', me)
    bpy.context.scene.collection.objects.link(ob)
    if solid:
        s = ob.modifiers.new('s', 'SOLIDIFY')
        s.thickness = solid
        s.offset = 0
    return ob


def triangles(points, mat, rest=None):
    """A soup of loose triangles: needles, leaves, blades of grass. points: (n, 3, 3)."""
    n = len(points)
    return mesh(points.reshape(-1, 3), np.arange(n * 3).reshape(n, 3), mat, None if rest is None else rest.reshape(-1, 3), smooth=False)


def grid_faces(rows, cols, closed):
    r, c = np.meshgrid(np.arange(rows - 1), np.arange(cols if closed else cols - 1), indexing='ij')
    r, c = r.ravel(), c.ravel()
    d = (c + 1) % cols
    return np.stack([r * cols + c, r * cols + d, (r + 1) * cols + d, (r + 1) * cols + c], 1)


def sheet(grid, mat, closed=False, solid=0.0, rest=None):
    """A surface through a grid of points (rows, columns, 3)."""
    rows, cols = grid.shape[:2]
    if rest is None:
        across = np.linalg.norm(np.diff(grid, axis=1), axis=2).mean(0).cumsum()
        down = np.linalg.norm(np.diff(grid, axis=0), axis=2).mean(1).cumsum()
        u, v = np.meshgrid(np.r_[0, across], np.r_[0, down])
        rest = np.stack([u, np.zeros_like(u), v], 2)
    return mesh(grid.reshape(-1, 3), grid_faces(rows, cols, closed), mat, rest.reshape(-1, 3), solid=solid)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


def smooth_path(points, n):
    """Catmull-Rom through a few points; radii can ride along as extra columns."""
    p = np.asarray(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, len(p) - 3 - 1e-6, n)
    i = t.astype(int)
    f = (t - i)[:, None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def tube_geometry(path, radii, sides=8, rough=0.0, seed=0):
    path = np.asarray(path, float)
    radii = np.broadcast_to(np.asarray(radii, float), (len(path),))
    path = np.vstack([path[0], path, path[-1]])
    radii = np.r_[radii[0] * 0.02, radii, radii[-1] * 0.02]
    tangents = unit(np.gradient(path, axis=0) + 1e-9)
    side = np.cross(tangents[1], [0.13, 0.97, 0.2])
    rings, normals = [], []
    for t in tangents:
        side = unit(side - t * np.dot(side, t))
        normals.append((side, np.cross(t, side)))
    a = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    length = np.r_[0, np.linalg.norm(np.diff(path, axis=0), axis=1).cumsum()]
    rest = []
    for k, (c, r, (u, w)) in enumerate(zip(path, radii, normals)):
        ring = c + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w) * r
        rings.append(ring)
        rest.append(np.stack([np.cos(a) * max(r, .3) + seed * 3.1, np.sin(a) * max(r, .3), np.full(sides, length[k])], 1))
    rings, rest = np.array(rings), np.array(rest)
    if rough:
        flat = rings.reshape(-1, 3)
        n = fbm(rest.reshape(-1, 3) * [1.2, 1.2, 0.35], 3, seed).reshape(rings.shape[:2]) - 0.5
        rings = rings + (rings - path[:, None]) * (n * rough * 2)[:, :, None]
    return rings.reshape(-1, 3), grid_faces(len(path), sides, True), rest.reshape(-1, 3)


def tube(path, radii, mat, sides=8, rough=0.0, seed=0, smooth=True):
    return mesh(*(lambda p, f, r: (p, f, mat, r))(*tube_geometry(path, radii, sides, rough, seed)), smooth=smooth)


def join(parts, mat, smooth=True):
    """Many (points, faces, rest) as one mesh: Blender is slow with thousands of objects."""
    points, faces, rest, base = [], [], [], 0
    for p, f, r in parts:
        points.append(p)
        faces.append(np.asarray(f) + base)
        rest.append(r)
        base += len(p)
    width = {f.shape[1] for f in faces}
    flat = np.vstack(faces) if len(width) == 1 else [tuple(x) for f in faces for x in f]
    return mesh(np.vstack(points), flat, mat, np.vstack(rest), smooth)


_spheres = {}


def sphere(detail):
    if detail not in _spheres:
        import bmesh
        b = bmesh.new()
        bmesh.ops.create_icosphere(b, subdivisions=detail, radius=1)
        _spheres[detail] = (np.array([v.co[:] for v in b.verts]), np.array([[v.index for v in f.verts] for f in b.faces]))
        b.free()
    return _spheres[detail]


def rotation(axis, angle):
    x, y, z = unit(axis)
    c, s = math.cos(angle), math.sin(angle)
    k = 1 - c
    return np.array([[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]])


def blob(centre, radii, mat, detail=4, rough=0.0, freq=0.4, seed=0, turn=None, ridged=False, square=0.0):
    """An ellipsoid with a noisy surface: rocks, heads, muscles. square > 0 gives it facets."""
    p, f = sphere(detail)
    r = np.asarray(radii, float) * np.ones(3)
    q = p
    if square:
        rng = np.random.default_rng(seed)
        planes = unit(rng.normal(size=(int(18), 3)))
        cut = rng.uniform(1 - square, 1 - square * 0.3, 18)
        d = p @ planes.T
        q = p * np.min(np.where(d > 1e-3, cut / np.maximum(d, 1e-3), 9), axis=1).clip(0, 1)[:, None]
    q = q * r
    if rough:
        q = q + unit(p) * ((fbm(q * freq + seed * 7.3, 5, seed, ridged) - 0.5) * 2 * rough)[:, None]
    rest = q + seed * 5.3
    if turn is not None:
        q = q @ turn.T
    return mesh(q + np.asarray(centre), f, mat, rest)


def plank_geometry(centre, size, seed=0, turn=None, wear=0.12):
    """A hand-cut board: a box with worn edges. The grain runs along the longest side."""
    rng = np.random.default_rng(seed)
    long_axis = int(np.argmax(size))
    n = 9
    s = np.asarray(size, float) / 2
    a, b = [k for k in range(3) if k != long_axis]
    e = min(s[a], s[b]) * 0.3
    outline = np.array([[-s[a] + e, -s[b]], [s[a] - e, -s[b]], [s[a], -s[b] + e], [s[a], s[b] - e], [s[a] - e, s[b]], [-s[a] + e, s[b]], [-s[a], s[b] - e], [-s[a], -s[b] + e]])
    t = np.r_[-1, np.linspace(-1, 1, n), 1]
    rows = []
    for k, v in enumerate(t):
        ring = np.zeros((8, 3))
        shrink = 0.05 if k in (0, len(t) - 1) else 1
        ring[:, a], ring[:, b] = outline[:, 0] * shrink, outline[:, 1] * shrink
        ring[:, long_axis] = v * s[long_axis]
        rows.append(ring)
    grid = np.array(rows)
    flat = grid.reshape(-1, 3)
    move = np.stack([noise(flat * 0.35 + rng.uniform(0, 99, 3) + 31 * i, seed + i) - 0.5 for i in range(3)], 1) * wear * 2
    flat = flat + move
    rest = np.zeros_like(flat)
    rest[:, 0], rest[:, 1], rest[:, 2] = flat[:, a] + rng.uniform(0, 50), flat[:, b], flat[:, long_axis] + rng.uniform(0, 50)
    if turn is not None:
        flat = flat @ turn.T
    return flat + np.asarray(centre), grid_faces(len(t), 8, True), rest


def plank(centre, size, mat, seed=0, turn=None, wear=0.12):
    p, f, r = plank_geometry(centre, size, seed, turn, wear)
    return mesh(p, f, mat, r)


# ---------------------------------------------------------------- the camera

def project(p, tilt=TILT):
    """World point to picture plane: x to the right, y up."""
    x, y, z = p
    return x, z * math.cos(tilt) + y * math.sin(tilt)


def bounds(tilt):
    lo, hi = np.full(2, 1e9), np.full(2, -1e9)
    graph = bpy.context.evaluated_depsgraph_get()
    for ob in bpy.context.scene.objects:
        if ob.type != 'MESH' or not len(ob.data.vertices):
            continue
        me = ob.evaluated_get(graph).to_mesh()
        p = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', p)
        p = p.reshape(-1, 3)
        q = np.stack([p[:, 0], p[:, 2] * math.cos(tilt) + p[:, 1] * math.sin(tilt)], 1)
        lo, hi = np.minimum(lo, q.min(0)), np.maximum(hi, q.max(0))
    return lo, hi


def shoot(density, tilt=TILT, frame=None, samples=12, oversample=2):
    """Renders the scene. Returns colour (linear) + alpha, normals (x right, y down),
    sky light and glow, and the picture's rectangle (left, top, width, height) in world units, y down."""
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    if frame is None:
        lo, hi = bounds(tilt)
        pad = 2 / density
        frame = (lo[0] - pad, lo[1] - pad, hi[0] + pad, hi[1] + pad)
    x0, y0, x1, y1 = frame
    w, h = max(2, math.ceil((x1 - x0) * density)), max(2, math.ceil((y1 - y0) * density))
    x1, y0 = x0 + w / density, y1 - h / density
    camera = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = max(w, h) / density
    camera.data.sensor_fit = 'AUTO'
    camera.data.clip_end = 5000
    camera.rotation_euler = (math.pi / 2 - tilt, 0, 0)
    up, back = np.array([0, math.sin(tilt), math.cos(tilt)]), np.array([0, -math.cos(tilt), math.sin(tilt)])
    camera.location = np.array([(x0 + x1) / 2, 0, 0]) + up * (y0 + y1) / 2 + back * 1500
    scene.render.resolution_x, scene.render.resolution_y = w * oversample, h * oversample
    scene.cycles.samples = samples
    scene.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    scene.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
    scene.render.image_settings.color_depth = '32'
    path = os.path.join(tempfile.gettempdir(), f'art-{os.getpid()}.exr')
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    channels = _read(path)
    os.remove(path)
    bpy.data.objects.remove(camera)

    def layer(name, suffix):
        planes = []
        for s in suffix:
            key = next(k for k in channels if k.endswith(f'{name}.{s}'))
            planes.append(channels[key])
        big = np.stack(planes, 2)
        k = oversample
        return big.reshape(h, k, w, k, len(suffix)).mean((1, 3))

    alpha = layer('Combined', 'A')
    a = np.maximum(alpha, 1e-4)
    colour = layer('Diffuse Color', 'RGB') / a
    light = ((layer('Diffuse Direct', 'RGB') + layer('Diffuse Indirect', 'RGB')).mean(2, keepdims=True)) / a
    normal = layer('Normal', 'XYZ')
    normal = np.stack([normal[..., 0], -(normal @ up), normal @ back], 2)
    normal = normal / np.maximum(np.linalg.norm(normal, axis=2, keepdims=True), 1e-4)
    return {
        'colour': colour.clip(0, 1), 'alpha': alpha.clip(0, 1), 'normal': normal, 'light': light.clip(0, 2), 'emit': layer('Emission', 'RGB'),
        'rect': (float(x0), float(-y1), w / density, h / density),
    }


def _read(path):
    source, out = oiio.ImageInput.open(path), {}
    part = 0
    while source.seek_subimage(part, 0):
        spec = source.spec()
        pixels = source.read_image(part, 0, 0, spec.nchannels, 'float')
        for i, name in enumerate(spec.channelnames):
            out[name if '.' in name and len(name.split('.')) > 1 and spec.nchannels != 4 else f"{spec.getattribute('name') or ''}.{name.split('.')[-1]}"] = pixels[:, :, i]
        part += 1
    source.close()
    return out


def bleed(picture, alpha, steps=6):
    """Spreads colours past the silhouette so that filtering does not darken the edges."""
    out, known = picture.copy(), (alpha[..., 0] > 0.02).astype(float)
    for _ in range(steps):
        total, weight = np.zeros_like(out), np.zeros_like(known)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            k = np.roll(known, (dy, dx), (0, 1))
            total += np.roll(out, (dy, dx), (0, 1)) * k[..., None]
            weight += k
        fill = (known == 0) & (weight > 0)
        out[fill] = total[fill] / weight[fill][:, None]
        known = np.maximum(known, fill.astype(float))
    out[known == 0] = 0
    return out


def encode(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def save(path, pixels, quality=None):
    """pixels: (h, w, 3 or 4) in 0..1, already in the space they should be stored in."""
    h, w, n = pixels.shape
    spec = oiio.ImageSpec(w, h, n, 'uint8')
    if quality:
        spec.attribute('Compression', f'webp:{quality}')
    spec.attribute('oiio:UnassociatedAlpha', 1)
    out = oiio.ImageOutput.create(path)
    if not out or not out.open(path, spec):
        raise RuntimeError(f'cannot write {path}: {oiio.geterror()}')
    out.write_image((np.clip(pixels, 0, 1) * 255 + 0.5).astype(np.uint8))
    out.close()

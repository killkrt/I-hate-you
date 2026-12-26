"""Renders sprites into a cache. Run by build.ts: blender -b -P render.py -- <cache folder> <sprite>..."""
import os
import sys
import time

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import kit
import land
import people
import props

SPRITES = {**people.SPRITES, **props.SPRITES, **land.SPRITES}
cache, *names = sys.argv[sys.argv.index('--') + 1:]
if names == ['list']:
    print('SPRITES ' + ' '.join(SPRITES))
    sys.exit()
os.makedirs(cache, exist_ok=True)
kit.setup()
for name in names:
    start = time.time()
    kit.clear()
    build, density, *options = SPRITES[name]
    points = build()
    built = time.time()
    picture = kit.shoot(density, **(options[0] if options else {}))
    alpha = picture['alpha']
    x, y, w, h = picture['rect']
    np.savez(
        os.path.join(cache, name + '.npz'),
        colour=(kit.encode(kit.bleed(picture['colour'], alpha)) * 255 + 0.5).astype(np.uint8),
        alpha=(alpha * 255 + 0.5).astype(np.uint8),
        # normals x, y and the light of the sky; full light is stored as 0.8
        relief=(np.concatenate([kit.bleed(picture['normal'][..., :2], alpha) * 0.5 + 0.5, kit.bleed(picture['light'], alpha) * 0.55], 2).clip(0, 1) * 255 + 0.5).astype(np.uint8),
        emit=(kit.encode(picture['emit']) * 255 + 0.5).astype(np.uint8),
        rect=np.array([x, y, w, h]),
        points=np.array([(k, *[float(c) for c in v]) for k, v in points.items()], dtype=object),
    )
    print(f'RENDERED {name} {alpha.shape[1]}x{alpha.shape[0]} in {time.time() - start:.1f} s, building {built - start:.1f}', flush=True)

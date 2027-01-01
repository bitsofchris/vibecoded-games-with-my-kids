"""Makes ../../js/models.js from the models in this folder.
  pip install bpy==5.2.6     (Blender as a Python package, needs Python 3.13)
  python build.py            all models (about a minute)
  python build.py engine oak only these; the others stay as they are"""
import base64, json, os, struct, subprocess, sys, tempfile
from pathlib import Path
HERE = Path(__file__).resolve().parent
OUT = HERE / '../../js/models.js'
#  name: (file, function, arguments)
LIST = {
    'engine': ('vehicles', 'engine'), 'brush': ('vehicles', 'brush'), 'tender': ('vehicles', 'tender'), 'dozer': ('vehicles', 'dozer'), 'heli': ('vehicles', 'heli'), 'plane': ('vehicles', 'plane'),
    'fireboat': ('vehicles', 'fireboat'), 'car0': ('vehicles', 'car', 0), 'car1': ('vehicles', 'car', 1), 'car2': ('vehicles', 'car', 2), 'gas': ('vehicles', 'gas'),
    'fireman': ('people', 'fireman'), 'shovel': ('people', 'shovel'), 'saw': ('people', 'saw'), 'man': ('people', 'resident', 0), 'woman': ('people', 'resident', 1), 'child': ('people', 'resident', 2), 'dog': ('people', 'dog'), 'cat': ('people', 'cat'),
    'oak': ('places', 'oak'), 'pine': ('places', 'pine'), 'farpine': ('places', 'farpine'), 'bush': ('places', 'bush'), 'rock': ('places', 'rock'),
    'win0': ('places', 'win', 0), 'win1': ('places', 'win', 1), 'win2': ('places', 'win', 2), 'win3': ('places', 'win', 3), 'door0': ('places', 'door', 0), 'door1': ('places', 'door', 1), 'door2': ('places', 'door', 2), 'door3': ('places', 'door', 3), 'door4': ('places', 'door', 4),
    'chimney': ('places', 'chimney'), 'dormer': ('places', 'dormer'), 'ridge': ('places', 'ridge'), 'eave': ('places', 'eave'), 'verge': ('places', 'verge'), 'cupola': ('places', 'cupola'), 'roof0': ('places', 'rooftop', 0), 'roof1': ('places', 'rooftop', 1), 'roof2': ('places', 'rooftop', 2), 'cornice': ('places', 'cornice'), 'chute': ('places', 'chute'), 'balcony': ('places', 'balcony'),
    'bay0': ('places', 'bay', 0), 'bay1': ('places', 'bay', 1), 'upper': ('places', 'upper'), 'shed': ('places', 'shed'), 'watertank': ('places', 'watertank'), 'lookout': ('places', 'lookout'),
    'fishing': ('boats', 'fishing'), 'houseboat': ('boats', 'houseboat'), 'ferry': ('boats', 'ferry'), 'hydrant': ('boats', 'hydrant'),
}
PLAIN = {'win0', 'win1', 'win2', 'win3', 'door0', 'door2', 'door3', 'door4', 'ridge', 'eave', 'verge', 'cornice', 'balcony', 'chimney', 'dormer', 'cupola', 'roof0', 'roof1', 'roof2', 'oak', 'pine', 'farpine', 'bush', 'rock'}  # many of each: no extra points for shade


def pack(name):
    import importlib
    import kit
    f, fn, *a = LIST[name]
    kit.reset()
    P, V = getattr(importlib.import_module(f), fn)(*a)
    d = kit.collect(P, V, fine=None if name in PLAIN else 1.7, ground=name not in ('heli', 'plane', 'win0', 'win1', 'win2', 'win3'), rays=32)
    big = max(abs(c) for v, _ in d.values() for p in v for c in p[:3])
    parts, blob = [], b''
    for n, (v, t) in d.items():
        assert len(v) < 65536, name
        for p in v:
            blob += struct.pack('<3h3bBB', *[round(c / big * 32767) for c in p[:3]], *[max(-127, min(127, round(c * 127))) for c in p[3:6]], p[6], round(p[7] * 255))
        if len(blob) % 2:
            blob += b'\0'
        for q in t:
            blob += struct.pack('<3H', *q)
        x, y, z = V.get(n, (0, 0, 0))
        parts.append([n, len(v), len(t), [round(x, 4), round(z, 4), round(-y, 4)]])
    return dict(s=round(big, 5), p=parts, d=base64.b64encode(blob).decode())


if __name__ == '__main__':
    if sys.argv[1:2] == ['--one']:
        json.dump({n: pack(n) for n in sys.argv[3:]}, open(sys.argv[2], 'w'))
        sys.exit()
    todo = sys.argv[1:] or list(LIST)
    old = {}
    if OUT.exists() and sys.argv[1:]:
        old = json.loads(OUT.read_text().split('\nself.MODELS = ')[1].rstrip().rstrip(';'))
    n = min(4, os.cpu_count() or 1)
    with tempfile.TemporaryDirectory() as tmp:
        jobs = [(f'{tmp}/{i}.json', subprocess.Popen([sys.executable, __file__, '--one', f'{tmp}/{i}.json', *todo[i::n]], stdout=subprocess.DEVNULL)) for i in range(n) if todo[i::n]]
        for f, j in jobs:
            if j.wait():
                sys.exit('a model failed')
            old.update(json.load(open(f)))
    import kit
    paint = {k: [c, r, m, g] for k, (c, r, m, g) in kit.PAINT.items()}
    OUT.write_text('// Made by dev/models/build.py in Blender: do not edit by hand\nself.MODEL_PAINT = ' + json.dumps(paint, separators=(',', ':')) + ';\nself.MODELS = ' + json.dumps({k: old[k] for k in LIST if k in old}, separators=(',', ':')) + ';\n')
    print(f'{len(old)} models, {sum(p[2] for m in old.values() for p in m["p"])} triangles, {OUT.stat().st_size // 1024} KB')

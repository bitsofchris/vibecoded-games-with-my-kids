"""Renders the pictures in the menus from the same models: ../../pics/NAME.webp
  python pictures.py            all (half a minute)
  python pictures.py crew heli  only these          (needs pillow too)"""
import os, subprocess, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
OUT = HERE / '../../pics'
NAMES = 'truck brush tender dozer heli plane fireboat crew jumpers hose power wide reach blast foam radio tank saw torch tower'.split()


def nozzle(y=0, z=.5, k=1.25, lift=14):
    from kit import moved, cyl, box, tube, lathe, Matrix, math
    o = [cyl(.15, .9, (0, .0, 0), 'gold', 'y', n=24, bevel=.03), cyl(.24, .34, (0, .58, 0), 'chrome', 'y', n=28, bevel=.06, seg=3), cyl(.2, .2, (0, .82, 0), 'dark', 'y', n=28, bevel=.04), cyl(.2, .14, (0, -.42, 0), 'chrome', 'y', n=24), box(.11, .2, .46, (0, -.12, -.3), 'dark', .05, 3), cyl(.03, .4, (0, .16, .2), 'dark', 'x', n=10), tube([(0, -.46, 0), (0, -.8, -.02), (.05, -1.2, -.12), (.1, -1.5, -.35)], .16, 'hose', 16)]
    return moved(o, Matrix.Translation((0, y, z)) @ Matrix.Rotation(math.radians(lift), 4, 'X') @ Matrix.Scale(k, 4))


def scene(n):
    import random
    from kit import at, ball, box, cyl, tube, cloud, text, lathe, moved, Matrix, math
    import boats, people, places, vehicles
    def flat(m, paint=None):
        o = [o for q in m[0].values() for o in q]
        for q in o:
            if paint and q['mat'] == 'paint':
                q.data.materials[0] = __import__('kit').MATS[paint]
        return o
    drop = lambda *a, r=.1: ball(r, a, 'glassl', n=3)
    spray = lambda L: [drop(*p, r=r) for p, r in L]
    if n in ('truck', 'brush', 'tender', 'dozer', 'plane', 'fireboat'):
        return flat(getattr(vehicles, 'engine' if n == 'truck' else n)()), (24, 38)
    if n == 'heli':
        return flat(vehicles.heli()), (18, 40)
    if n == 'tower':
        return flat(places.lookout()), (12, 28)

    def man(x, y, rz, coat=None, tool='tool', arms=(64, 52), up=0):
        P, V = people.fireman()
        for k, a, z in (('a1', arms[0], 30), ('a2', arms[1], -10)):
            p = Matrix.Translation(V[k])
            moved(P[k], p @ Matrix.Rotation(math.radians(a), 4, 'X') @ Matrix.Rotation(math.radians(-z), 4, 'Y') @ p.inverted())
        if tool != 'tool':
            P.pop('tool')
        o = flat((P,))
        for q in o:
            if coat and q['mat'] == 'coat':
                q['mat'] = coat
                q.data.materials[0] = __import__('kit').MATS[coat]
        return at(o, x, y, up, rz)
    if n == 'crew':
        return man(0, .5, 0) + man(-.95, -.35, 12) + man(.95, -.35, -12), (12, 14)
    if n == 'hose':
        return man(0, 0, 0) + spray([((.2, 1.1 + i * .33, .86 + i * .05 - i * i * .012), .08 + i * .022) for i in range(7)]), (16, 62)
    if n == 'jumpers':
        return man(0, 0, 0, 'orange', '', (150, 150)) + at(flat(places.chute(), 'orange'), 0, 0, 2.1, 0, .62), (8, 24)
    r = random.Random(6)
    if n == 'power':
        return nozzle() + spray([((r.uniform(-.1, .1), 1.3 + i * .16, .78 + i * .04 + r.uniform(-.08, .08)), .15 + r.random() * .07) for i in range(11)]), (20, 62)
    if n == 'wide':
        return nozzle() + spray([((math.sin(a) * d * .95, 1.15 + d * math.cos(a), .75 + d * .2 + r.uniform(-.06, .06)), .09 + d * .035) for d in (.35, .8, 1.25, 1.7) for a in [(-.75 + 1.5 * i / (2 + int(d * 4))) for i in range(3 + int(d * 4))]]), (34, 52)
    if n == 'reach':
        return nozzle(lift=34) + spray([((0, 1.05 + i * .27, 1.1 + i * .235 - i * i * .0145), .15 + .004 * i) for i in range(16)]), (12, 84)
    if n == 'blast':
        return at(vehicles.cannon(), 0, 0, 0, 0, 1.6) + spray([((r.gauss(0, .12 + i * .02), 1.75 + i * .09, 1.5 + i * .035 + r.gauss(0, .1 + i * .02)), .2 + r.random() * .16) for i in range(26)]), (18, 62)
    if n == 'foam':
        return [ball(.2 + r.random() * .34, (r.gauss(0, .55), r.gauss(0, .4), .25 + r.random() * .9), 'white', n=3) for _ in range(34)], (20, 30)
    if n == 'radio':
        o = [box(.9, .45, 1.6, (0, 0, .8), 'dark', .12, 4), cyl(.07, .95, (-.28, 0, 2.0), 'dark', n=16), ball(.1, (-.28, 0, 2.48), 'red'), cyl(.13, .2, (.2, 0, 1.68), 'gold', n=16), box(.66, .06, .4, (0, .22, 1.25), 'lime', .04, 3)] + [cyl(.045, .05, (-.22 + i * .15, .24, .8 - j * .15), 'greyl', 'y', n=10) for i in range(4) for j in range(4)] + [box(.06, .3, .5, (.48, 0, 1.0), 'red', .03)]
        return o, (14, 28)
    if n == 'tank':
        return flat(places.watertank(), 'blue'), (10, 30)
    if n == 'saw':
        return at(flat(people.saw()), 0, 0, 0, 0, 1), (26, 66)
    if n == 'torch':
        return [cyl(.42, 1.0, (0, 0, .5), 'red', n=28, bevel=.08, seg=3), cyl(.3, .12, (0, 0, 1.05), 'chrome', n=24), tube([(0, 0, 1.1), (0, .1, 1.35), (0, .5, 1.45), (0, .85, 1.35)], .06, 'steel', 10), tube([(0, -.42, .2), (0, -.72, .3), (0, -.72, .8), (0, -.42, .9)], .06, 'dark', 10), ball(.24, (0, 1.0, 1.4), 'orange', (1, 1, 1.5), 3), ball(.15, (0, 1.02, 1.42), 'lamp', (1, 1, 1.5), 3), ball(.13, (0, .95, 1.78), 'orange', (1, 1, 1.5), 3)], (16, 62)


if __name__ == '__main__':
    if sys.argv[1:2] == ['--one']:
        import kit
        from PIL import Image
        for n in sys.argv[2:]:
            kit.reset()
            o, v = scene(n)
            f = str(OUT / f'{n}.png')
            kit.picture(f, view=v, size=(480, 384), samples=40, floor=False, transparent=True, margin=1.02)
            im = Image.open(f)
            im = im.crop(im.getbbox())
            k = min(240 / im.width, 192 / im.height)
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            c = Image.new('RGBA', (240, 192))
            c.paste(im, ((240 - im.width) // 2, (192 - im.height) // 2))
            c.save(OUT / f'{n}.webp', quality=86, method=6)
            os.remove(f)
        sys.exit()
    OUT.mkdir(exist_ok=True)
    todo = sys.argv[1:] or NAMES
    n = min(4, os.cpu_count() or 1)
    jobs = [subprocess.Popen([sys.executable, __file__, '--one', *todo[i::n]], stdout=subprocess.DEVNULL) for i in range(n) if todo[i::n]]
    if any([j.wait() for j in jobs]):
        sys.exit('a picture failed')
    print(len(todo), 'pictures,', sum(f.stat().st_size for f in OUT.glob('*.webp')) // 1024, 'KB')

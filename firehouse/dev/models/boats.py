from vehicles import *


def _tyres(w, ys, z=-.1):
    return [lathe([(.16, -.09), (.32, -.08), (.32, .08), (.16, .09)], (s * (w / 2 + .03), y, z), 'rubber', 14, (0, 90, 0)) for s in (-1, 1) for y in ys]


def _rail(w, d, z, y0=.1, h=.75):
    """round the bow"""
    a, b = w / 2 * .93, d / 2 * .95
    P = [(-a, b * y0, z + h)] + [(-a * math.cos(t) ** .8 if t < math.pi / 2 else a * math.cos(math.pi - t) ** .8, b * .3 + b * .68 * math.sin(t), z + h + .2 * math.sin(t)) for t in [i * math.pi / 12 for i in range(13)]] + [(a, b * y0, z + h)]
    return [tube(P, .04, 'white', 6)] + [cyl(.03, h + .2, (x, y, z + h / 2), 'white', n=6, bevel=0) for x, y, _ in P[::2]]


def fishing():
    """5.6 x 10; the cabin in the middle is made by the game. deck at 0"""
    w, d = 5.6, 10
    o = [hull(w, d, 1, -1.3, 1.25, 'paint', flare=.78), hull(w, d, 1.02, -.16, .2, 'white'), hull(w, d, .92, -.02, .08, 'woodl'), hull(w, d, .97, -1.32, .3, 'redd', flare=.94)]
    o += [box(w * .8, .04, .03, (0, -4.3 + i * .8, .065), 'wood', 0) for i in range(9)] + _rail(w, d, 0) + _tyres(w, (-3.4, -1.6, .2), -.35)
    o += [cyl(.13, 4.6, (0, 3.1, 2.3), 'wood', n=10), cyl(.08, 3.2, (0, 2.3, 3.6), 'wood', rot=(-52, 0, 0), n=8), tube([(0, 3.1, 4.5), (0, 1.1, 4.6)], .02, 'dark', 5), ball(.14, (0, 3.1, 4.65), 'gold', n=1), prism([(0, 0), (-.9, -.25), (0, -.5)], .03, (0, 3.1, 4.5), 'red', 0)]
    # nets, crates of fish, buoys
    o += [cloud([(1.1, 2.3, .1, .45), (1.5, 1.95, .05, .4), (.9, 1.9, .05, .35)], 'teal', .14, 2, .25)] + [ball(.13, (1.1 + math.cos(i * 1.3) * .5, 2.15 + math.sin(i * 1.3) * .4, .42), 'orange', n=1) for i in range(5)]
    for x, y, c in ((1.5, -3.7, 'yellow'), (.5, -3.9, 'blue'), (1.45, -3.0, 'blue')):
        o += [box(.9, .7, .45, (x, y, .26), c, .05, 1), box(.76, .56, .1, (x, y, .46), 'glassl', .03, 1)] + [ball(.13, (x - .2 + i * .2, y + .1 * (i % 2), .52), 'steel', (1.6, .7, .6), 1) for i in range(3)]
    o += [cyl(.3, .8, (-1.6, -3.7, .42), 'red', n=14)] + [lathe([(.2, -.06), (.36, -.055), (.36, .055), (.2, .06)], (-1.55, 2.3, .12), 'orange', 14)]
    return dict(body=o), {}


def houseboat():
    w, d = 6.6, 11.5
    o = [hull(w, d, 1, -1.3, 1.25, 'paint', flare=.85), hull(w, d, 1.02, -.16, .2, 'white'), hull(w, d, .94, -.02, .08, 'woodl')]
    o += [box(w * .84, .04, .03, (0, -5 + i * .8, .065), 'wood', 0) for i in range(11)] + _rail(w, d, 0, .25, .65) + _tyres(w, (-3.6, 0), -.4)
    # a parasol over a table, plants in tubs, a washing line
    o += [cyl(.05, 2.3, (0, 3.9, 1.15), 'white', n=8)]
    for i in range(8):
        a, b = math.radians(i * 45), math.radians(i * 45 + 45)
        bm = bmesh.new()
        q = [bm.verts.new(v) for v in ((0, 3.9, 2.75), (1.5 * math.cos(a), 3.9 + 1.5 * math.sin(a), 2.15), (1.5 * math.cos(b), 3.9 + 1.5 * math.sin(b), 2.15), (0, 3.9, 2.25))]
        for f in ((0, 1, 2), (3, 2, 1), (0, 3, 1), (0, 2, 3)):
            bm.faces.new([q[k] for k in f])
        o.append(obj(bm, 'red' if i % 2 else 'white'))
    o += [cyl(.55, .08, (0, 3.9, .75), 'white', n=16)] + [cyl(.22, .45, (x, y, .28), 'orange', n=12) for x, y in ((-.95, 3.6), (.95, 3.6))]
    for x in (-2.1, -.7, .7, 2.1):
        o += [box(1.1, .5, .42, (x, -5.0, .27), 'wood', .04, 1), cloud([(x - .3, -5, .55, .26), (x, -4.95, .68, .3), (x + .3, -5, .55, .26)], 'green', .1, 1, .25)] + [ball(.09, (x - .35 + i * .22, -5.05 + (i % 2) * .15, .86 - abs(i - 1.5) * .06), ('tail', 'yellow', 'white', 'redl')[i % 4], n=1) for i in range(4)]
    o += [lathe([(.3, -.07), (.48, -.06), (.48, .06), (.3, .07)], (-2.6, 2.3, .14), 'orange', 16)]
    return dict(body=o), {}


def ferry():
    w, d = 8.4, 17.5
    o = [hull(w, d, 1, -1.3, 1.25, 'white', flare=.86), hull(w, d, 1.02, -.5, .24, 'paint', flare=.99), hull(w, d, 1.02, -.16, .2, 'white'), hull(w, d, .94, -.02, .08, 'teal'), hull(w, d, .99, -1.32, .35, 'redd', flare=.96)]
    o += _rail(w, d, 0, .0, .8) + _tyres(w, (-6, -3.5, -1), -.5)
    o += [box(.1, 2.6, .02, (x, 5.1, .07), 'yellow', 0) for x in (-2.6, 0, 2.6)]
    for s in (-1, 1):
        for y in (-3, 2.2):
            o += [shape(ball(.5, (s * 3.75, y, .75), 'orange', n=3), lambda v, y=y: Vector((v.x, y + (v.y - y) * 2.1, min(v.z, .92)))), box(.1, 1.6, .5, (s * 3.75, y, .3), 'white', .02, 1)]
    o += [cyl(.55, 1.7, (x, -7.0, .9), 'paint', r2=.46, n=18, bevel=.05) for x in (-1, 1)] + [cyl(.53, .3, (x, -7.0, 1.4), 'white', r2=.51, n=18) for x in (-1, 1)] + [cyl(.48, .14, (x, -7.0, 1.78), 'dark', n=18) for x in (-1, 1)]
    return dict(body=o), {}


def hydrant():
    o = [cyl(.34, .1, (0, 0, .05), 'redd', n=16), lathe([(.22, .1), (.22, .75), (.27, .76), (.27, .84), (.23, .86), (.17, 1.0), (.07, 1.06), (.07, 1.14), (0, 1.15)], mat='red', n=16, angle=30), cyl(.13, .66, (0, 0, .58), 'red', 'x', n=12), cyl(.16, .1, (.34, 0, .58), 'gold', 'x', n=6), cyl(.16, .1, (-.34, 0, .58), 'gold', 'x', n=6), cyl(.17, .22, (0, .24, .5), 'red', 'y', n=12), cyl(.2, .1, (0, .36, .5), 'gold', 'y', n=6)]
    return dict(body=o), {}

from kit import *


# ---------- trees: only shape and shade are used, the game colours them ----------
def oak():
    """leaves only, about 2 wide, from -.7 to 1.9"""
    r = random.Random(3)
    B = [(0, 0, .55, .8), (.5, .15, .3, .55), (-.48, .1, .25, .55), (.05, -.5, .3, .52), (-.05, .5, .35, .52), (.28, .25, 1.05, .52), (-.3, -.1, 1.1, .5), (.1, -.25, 1.3, .42)]
    for i in range(16):
        a, z = i * 2.4, -.05 + (i % 8) * .19
        k = .92 * math.sqrt(max(.1, 1 - ((z - .45) / 1.15) ** 2))
        B.append((math.cos(a) * k, math.sin(a) * k, z, .23 + r.random() * .09))
    return dict(body=[cloud(B, 'leaf', .1, 2, .2)]), {}


def pine():
    """four skirts with points that hang, from -.85 to 1.75"""
    o = []
    for z, r, h in ((-.85, 1.08, .95), (-.3, .9, .9), (.28, .68, .82), (.82, .46, .93)):
        bm = bmesh.new()
        n = 11
        top = bm.verts.new((0, 0, z + h))
        rings = []
        for k, (q, zz) in enumerate(((.42, .62), (1, .0), (.72, .06))):
            ring = []
            for i in range(n * 2):
                a = math.pi * i / n + z
                out = i % 2 == 0
                rr = r * q * ((1.08 if out else .84) if k else 1)
                ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), z + h * zz - ((.13 if out else -.02) * r if k == 1 else 0))))
            rings.append(ring)
        c = bm.verts.new((0, 0, z + h * .3))
        m = n * 2
        for i in range(m):
            j = (i + 1) % m
            bm.faces.new((top, rings[0][i], rings[0][j]))
            for a, b in zip(rings, rings[1:]):
                bm.faces.new((a[i], b[i], b[j], a[j]))
            bm.faces.new((rings[2][i], c, rings[2][j]))
        o.append(obj(bm, 'leaf'))
    return dict(body=o), {}


def bush():
    r = random.Random(8)
    B = [(0, 0, .1, .7), (.45, .1, 0, .5), (-.45, -.1, .05, .5), (.0, .45, .0, .45), (.05, -.45, .1, .45), (.1, .1, .5, .42)]
    B += [(math.cos(i * 2.4) * .8, math.sin(i * 2.4) * .75, -.1 + (i % 4) * .2, .2 + r.random() * .08) for i in range(10)]
    return dict(body=[cloud(B, 'leaf', .15, 2, .15)]), {}


def rock():
    return dict(body=[shape(cloud([(0, 0, 0, .8), (.45, .2, -.1, .55), (-.4, -.25, .05, .5)], 'leaf', .14, 1, .14), lambda v: Vector((v.x, v.y, max(-.5, v.z * .9))))]), {}


# ---------- parts of a house: origin on the wall, y = 0 is the wall, out is +y ----------
def win(kind=0):
    """.9 x 1.15. 0 shutters, 1 flower box, 2 plain with a deep sill, 3 tall city window with a lintel"""
    w, h = .92, 1.16
    o = [box(w, .06, h, (0, .0, 0), 'pane', 0)]
    o += [box(.1, .16, h + .2, (s * (w / 2 + .03), .05, 0), 'white', .025, 1) for s in (-1, 1)] + [box(w + .24, .17, .11, (0, .05, h / 2 + .05), 'white', .025, 1), box(w + .34, .26, .1, (0, .09, -h / 2 - .05), 'white', .03, 1)]
    o += [box(.05, .1, h, (0, .03, 0), 'white', .0), box(w, .1, .05, (0, .03, .06), 'white', 0)]
    if kind == 0:
        for s in (-1, 1):
            x = s * (w / 2 + .31)
            o += [box(.4, .08, h + .1, (x, .05, 0), 'paint', .02, 1)] + [box(.28, .05, .1, (x, .1, -.44 + i * .175), 'paint', .015, 1, rot=(25, 0, 0)) for i in range(6)]
    if kind == 1:
        o += [box(w + .3, .32, .26, (0, .2, -h / 2 - .2), 'paint', .03, 1), cloud([(-.48 + i * .16, .22 + (i % 2) * .05, -h / 2 - .02, .13) for i in range(7)], 'green', .07, 1, .25)]
        o += [ball(.085, (-.5 + i * .165, .27 - (i % 2) * .1, -h / 2 + .09 + (i % 3) * .04), ('tail', 'yellow', 'white')[i % 3], n=1) for i in range(7)]
    if kind == 3:
        o += [box(w + .5, .24, .2, (0, .09, h / 2 + .2), 'stone', .04, 1), box(.2, .28, .28, (0, .11, h / 2 + .22), 'stone', .03, 1)]
    return dict(body=o), {}


def door(kind=0):
    """origin on the ground. 0 with a small roof, 1 with a porch, 2 shop front with awning, 3 city steps, 4 barn doors"""
    o = []
    if kind < 2 or kind == 3:
        o += [box(1.0, .08, 2.05, (0, .03, 1.03), 'paint', .02, 1), box(.13, .18, 2.2, (-.57, .06, 1.1), 'white', .02, 1), box(.13, .18, 2.2, (.57, .06, 1.1), 'white', .02, 1), box(1.34, .2, .14, (0, .07, 2.17), 'white', .03, 1)]
        o += [box(.34, .04, .5, (x, .08, .55), 'paint', .03, 1) for x in (-.23, .23)] + [box(.8, .04, .55, (0, .07, 1.55), 'pane', .0), box(.04, .07, .55, (0, .08, 1.55), 'white', 0), ball(.06, (.38, .14, 1.05), 'gold', n=1)]
    if kind == 0:
        o += [prism([(-.95, 0), (0, .5), (.95, 0), (.85, -.08), (0, .38), (-.85, -.08)], .9, (0, .45, 2.45), 'paint2', .02, 1, 'y'), prism([(-.8, 0), (0, .4), (.8, 0)], .06, (0, .8, 2.43), 'white', .0, 1, 'y')]
        o += mirror(lambda s: [box(.08, .7, .08, (s * .74, .4, 2.36), 'white', .01, 1), box(.08, .08, .75, (s * .74, .68, 2.05), 'white', .01, 1) if 0 else box(.07, .85, .07, (s * .74, .36, 2.08), 'white', .01, 1, rot=(40, 0, 0))]) + [box(1.5, .7, .16, (0, .4, .08), 'stone', .04, 1)]
    if kind == 1:
        w = 3.4
        o += [box(w, 1.5, .2, (0, .78, .12), 'woodl', .03, 1), box(1.3, .4, .1, (0, 1.7, .05), 'stone', .03, 1), prism([(0, .32), (0, .5), (1.75, .12), (1.75, -.02)], w + .3, (0, 0, 2.35), 'paint2', .03, 1), box(w + .3, .1, .14, (0, 1.72, 2.36), 'white', .03, 1)]
        o += [box(.14, .14, 2.15, (x, 1.45, 1.25), 'white', .03, 1) for x in (-1.55, -.72, .72, 1.55)] + [box(.8, .07, .08, (s * 1.13, 1.45, 1.0), 'white', .01, 1) for s in (-1, 1)] + [box(.05, .05, .75, (s * (.82 + i * .2), 1.45, .62), 'white', 0) for s in (-1, 1) for i in range(4)]
        o += [cyl(.18, .3, (1.2, .9, .36), 'orange', r2=.22, n=10), cloud([(1.2, .9, .65, .25), (1.1, .95, .8, .16), (1.3, .85, .82, .16)], 'green', .09, 1, .25)]
    if kind == 2:
        o += [box(5.4, .1, 1.7, (0, .03, 1.35), 'pane', 0), box(5.7, .2, .5, (0, .08, .28), 'paint', .03, 1), box(5.7, .2, .16, (0, .08, 2.25), 'white', .02, 1)] + [box(.13, .18, 2.1, (x, .07, 1.25), 'white', .02, 1) for x in (-2.78, -1.75, -.6, .6, 1.75, 2.78)]
        o += [box(1.06, .1, 2.05, (0, .07, 1.04), 'paint', .02, 1), box(.76, .08, 1.3, (0, .1, 1.3), 'pane', 0), ball(.06, (.4, .18, 1.05), 'gold', n=1)]
        for i in range(12):
            o.append(prism([(0, .0), (1.15, -.5), (1.15, -.72), (1.1, -.74), (1.1, -.55), (0, -.06)], .48, (-2.64 + i * .48, .05, 2.95), 'paint' if i % 2 else 'white', 0))
    if kind == 3:
        o += [box(1.9, .9 - i * .28, .16, (0, .45 - i * .14, .08 + i * .15), 'stone', .03, 1) for i in range(2)] + [box(1.7, .7, .14, (0, .32, 2.5), 'stone', .04, 1), box(1.5, .5, .16, (0, .25, 2.36), 'stone', .03, 1)]
        o += mirror(lambda s: [cyl(.13, 2.1, (s * .74, .5, 1.3), 'white', n=10), box(.34, .34, .14, (s * .74, .5, .24), 'white', .03, 1)])
    if kind == 4:
        for s in (-1, 1):
            o += [box(1.4, .1, 2.6, (s * .72, .05, 1.32), 'paint', .02, 1)] + [box(1.4, .06, .15, (s * .72, .12, z), 'white', 0) for z in (.1, 1.32, 2.54)] + [box(.15, .06, 2.6, (s * (.72 + k * .63), .12, 1.32), 'white', 0) for k in (-1, 1)]
            for z in (.71, 1.93):
                o += [box(.12, .05, 1.62, (s * .72, .12, z), 'white', 0, rot=(0, s * 45 * (1 if z < 1 else -1), 0))]
        o += [box(3.2, .12, .12, (0, .1, 2.76), 'dark', .01, 1), box(.1, .12, .3, (-.12, .2, 1.3), 'dark', .02, 1), box(.1, .12, .3, (.12, .2, 1.3), 'dark', .02, 1)]
    return dict(body=o), {}


def chimney():
    """origin where it meets the roof"""
    o = [box(.8, .7, 1.9, (0, 0, .35), 'brick', .03, 1), box(.98, .88, .16, (0, 0, 1.18), 'brickd', .03, 1), box(.9, .8, .12, (0, 0, 1.34), 'stone', .03, 1)] + [cyl(.14, .35, (x, 0, 1.5), 'orange', r2=.11, n=10) for x in (-.2, .2)]
    r = random.Random(2)
    for z in range(6):
        for s in (-1, 1):
            o += [box(.24, .03, .12, (-.26 + (z % 2) * .13 + r.randrange(3) * .2, s * .35, -.35 + z * .25), 'brickd', 0), box(.03, .22, .12, (s * .4, -.15 + r.randrange(3) * .15, -.35 + z * .25), 'brickd', 0)]
    return dict(body=o), {}


def dormer():
    """a window that stands out of a roof sloping down to +y; origin on the roof line under its front"""
    o = [prism([(.0, -.3), (0, 1.1), (-1.5, 1.1)], 1.3, mat='paint2', bevel=0), prism([(-.95, 0), (0, .7), (.95, 0), (.95, -.12), (0, .56), (-.95, -.12)], 1.75, (0, -.7, 1.1), 'paint', .0, 1, 'y'), prism([(-.68, 0), (.68, 0), (0, .5)], .1, (0, -.04, 1.05), 'paint2', 0, 1, 'y')]
    q = [box(.72, .05, .76, (0, .02, .55), 'pane', 0), box(.05, .09, .76, (0, .04, .55), 'white', 0), box(.72, .09, .05, (0, .04, .57), 'white', 0), box(.95, .16, .1, (0, .05, .12), 'white', .02, 1), box(.95, .14, .1, (0, .05, .98), 'white', .02, 1)] + [box(.1, .14, .95, (s * .42, .05, .55), 'white', .02, 1) for s in (-1, 1)]
    return dict(body=o + q), {}


def ridge():
    """.9 long along x, sits on the ridge"""
    return dict(body=[prism(arc(0, -.05, .2, -10, 190, 7), .84, mat='paint', bevel=.0), prism(arc(0, -.05, .235, -10, 190, 7), .14, (.38, 0, 0), 'paint', .0)]), {}


def eave():
    """1 long along x: a board and a gutter at the edge of a roof, out is +y"""
    return dict(body=[box(1.0, .07, .26, (0, .0, -.06), 'white', 0), prism([(.03, .05), (.03, -.07), (.08, -.13), (.17, -.13), (.22, -.06), (.22, .05), (.18, .05), (.18, -.05), (.07, -.05), (.07, .05)], 1.0, mat='white', bevel=0)]), {}


def verge():
    """1 long along y: the board along the sloping end of a roof, out is +x"""
    return dict(body=[box(.1, 1.0, .32, (0, 0, -.04), 'white', 0), box(.2, 1.0, .07, (-.03, 0, .13), 'white', 0)]), {}


def cupola():
    """on a barn: a little tower with a weather cock"""
    o = [box(1.0, 1.0, 1.1, (0, 0, .25), 'white', .03, 1)] + [box(.6, 1.04, .09, (0, 0, .15 + i * .15), 'dark', 0) for i in range(4)] + [box(1.04, .6, .09, (0, 0, .15 + i * .15), 'dark', 0) for i in range(4)]
    o += [lathe([(.95, 0), (.9, .08), (0, .75)], (0, 0, .8), 'paint', 4, (0, 0, 45), angle=20), cyl(.03, .7, (0, 0, 1.85), 'dark', n=6, bevel=0), box(.9, .04, .04, (0, 0, 1.95), 'dark', 0), prism([(-.35, 0), (-.5, .3), (-.25, .18), (.05, .16), (.2, .4), (.32, .42), (.38, .3), (.3, .25), (.2, 0), (0, -.1)], .05, (0, 0, 2.15), 'gold', .01, 1, 'y')]
    return dict(body=o), {}


def rooftop(kind=0):
    """on flat roofs: 0 an air unit, 1 a round skylight, 2 a water tank on legs"""
    if kind == 0:
        o = [box(1.5, 1.1, .75, (0, 0, .42), 'greyl', .06, 2), cyl(.4, .08, (0, 0, .83), 'dark', n=16), box(.8, .1, .05, (0, 0, .89), 'greyl', 0), box(.1, .8, .05, (0, 0, .89), 'greyl', 0)] + [box(1.2, .03, .05, (0, .56, .25 + i * .12), 'grey', 0) for i in range(4)] + [tube([(.7, 0, .5), (1.1, 0, .5), (1.1, 0, .0)], .08, 'steel', 7)]
    elif kind == 1:
        o = [cyl(.62, .24, (0, 0, .1), 'white', n=18), ball(.52, (0, 0, .2), 'pane', (1, 1, .6), 2)]
    else:
        o = [cyl(.9, 1.5, (0, 0, 1.75), 'wood', n=18, bevel=.03)] + [lathe([(.905, -.04), (.94, -.03), (.94, .03), (.905, .04)], (0, 0, z), 'dark', 18) for z in (1.2, 1.7, 2.25)] + [lathe([(1.02, 0), (0, .6)], (0, 0, 2.5), 'paint', 18)]
        o += [box(.1, .1, 1.05, (x, y, .5), 'dark', .01, 1) for x in (-.6, .6) for y in (-.6, .6)]
    return dict(body=o), {}


def cornice():
    """1 long along x: the top edge of a city building, out is +y"""
    return dict(body=[box(1.0, .34, .22, (0, .14, .1), 'stone', 0), box(1.0, .2, .16, (0, .08, -.08), 'stone', 0), box(.16, .26, .2, (-.25, .1, -.24), 'stone', 0), box(.16, .26, .2, (.25, .1, -.24), 'stone', 0), box(1.0, .16, .5, (0, -.06, .42), 'stone', 0)]), {}


def balcony():
    """a fire escape: 2.2 wide, out is +y"""
    o = [box(2.2, .95, .06, (0, .5, 0), 'dark', 0)] + [box(2.2, .05, .05, (0, .95, z), 'dark', 0) for z in (.4, .85)] + [box(.05, .95, .05, (s * 1.08, .5, z), 'dark', 0) for s in (-1, 1) for z in (.4, .85)] + [box(.04, .04, .85, (-1.08 + i * .36, .95, .43), 'dark', 0) for i in range(7)]
    return dict(body=o), {}


# ---------- the station ----------
def _bricks(o, w, z0, z1, y, n, seed=1, gap=()):
    """a few raised bricks, so a wall is not flat"""
    r = random.Random(seed)
    for _ in range(n):
        x, z = r.uniform(-w / 2 + .3, w / 2 - .3), z0 + .1 + round(r.uniform(0, z1 - z0 - .3) / .22) * .22
        if any(a <= x <= b and c <= z <= d for a, b, c, d in gap):
            continue
        o.append(box(.42, .05, .17, (x, y, z), 'redd' if r.random() < .5 else 'brick', 0))


def bay(kind=0):
    """a garage 5.4 wide, front at y = 1.9, back at -5.1, 5 high"""
    o = []
    w = 5.4
    o += [cut(box(w, 7, 5, (0, -1.6, 2.5), 'brick', .05, 1), box(3.9, 1.2, 3.9, (0, 1.9, 1.75), 'dark', 0)), box(3.9, .1, 3.7, (0, 1.32, 1.85), 'dark', 0)]
    # a folding door, half a metre open, with glass
    for i in range(4):
        z = 1.0 + i * .74
        o += [box(3.86, .1, .7, (0, 1.5, z), 'white', .03, 1)] + [box(.78, .06, .42, (-1.38 + k * .92, 1.57, z), 'pane' if i in (1, 2) else 'greyl', .03, 1) for k in range(4)]
    # stone round the door, a keystone, corner stones
    o += [box(.34, .24, 3.7, (s * 2.1, 1.95, 1.85), 'stone', .04, 1) for s in (-1, 1)] + [prism([(-2.3, 0), (2.3, 0), (2.3, .3), (1.2, .62), (-1.2, .62), (-2.3, .3)], .28, (0, 1.96, 3.66), 'stone', .04, 1, 'y'), prism([(-.22, 0), (.22, 0), (.32, .75), (-.32, .75)], .4, (0, 1.97, 3.62), 'gold', .04, 1, 'y')]
    for s in (-1, 1):
        o += [box(.5 if i % 2 else .36, .1, .3, (s * (2.48 if i % 2 else 2.55), 1.93, .2 + i * .42), 'cream', .02, 1) for i in range(12)]
    o += [box(w + .5, 7.5, .24, (0, -1.6, 5.05), 'cream', .05, 1), box(w + .3, 7.3, .35, (0, -1.6, 5.3), 'brickd', .04, 1), box(w + .5, 7.5, .12, (0, -1.6, 5.52), 'cream', .03, 1), box(w - .2, 6.9, .1, (0, -1.6, 5.56), 'grey', 0)]
    o += mirror(lambda s: [box(.16, .2, .34, (s * 2.45, 2.0, 4.0), 'dark', .03, 1), ball(.15, (s * 2.45, 2.12, 3.86), 'lamp', n=2)])
    _bricks(o, w, .1, 4.8, 1.9, 60, 2 + kind, [(-2.3, 2.3, 0, 4.5)])
    for s in (-1, 1):
        for y in (-3.6, -1.2):
            o += [box(.1, 1.1, 1.3, (s * 2.7, y, 2.6), 'pane', .02, 1), box(.2, 1.4, .14, (s * 2.72, y, 1.88), 'stone', .03, 1), box(.2, 1.4, .18, (s * 2.72, y, 3.34), 'stone', .03, 1), box(.14, .07, 1.3, (s * 2.71, y, 2.6), 'white', 0)]
    if kind == 0:
        o += [box(4.3, .2, .8, (0, 2.06, 4.62), 'white', .08, 2), text('FIREHOUSE', .56, (0, 2.18, 4.6), 'red', (90, 0, 180), .03)]
    else:
        o += [cyl(.55, .18, (0, 2.0, 4.6), 'gold', 'y', n=22), cyl(.45, .2, (0, 2.02, 4.6), 'red', 'y', n=22), text('2', .6, (0, 2.14, 4.6), 'white', (90, 0, 180), .03)]
    return dict(body=o), {}


def upper():
    """the floor above both bays: 10.6 wide, 3 high, front at y = 1"""
    w = 10.6
    o = [box(w, 6, 3, (0, -2, 1.5), 'brick', .05, 1), box(w + .5, 6.5, .26, (0, -2, 3.05), 'cream', .05, 1)]
    for i in range(5):
        x = -4.2 + i * 2.1
        o += [box(1.1, .1, 1.5, (x, 1.0, 1.5), 'pane', 0), box(1.4, .3, .14, (x, 1.08, .7), 'stone', .03, 1), prism([(-.7, 0), (.7, 0), (.7, .15), (0, .42), (-.7, .15)], .24, (x, 1.06, 2.26), 'stone', .03, 1, 'y'), box(.08, .16, 1.5, (x, 1.03, 1.5), 'white', 0), box(1.1, .16, .08, (x, 1.03, 1.6), 'white', 0)] + [box(.1, .18, 1.55, (x + s * .58, 1.04, 1.5), 'white', .02, 1) for s in (-1, 1)]
    _bricks(o, w, .1, 2.9, 1.0, 90, 5, [(-4.95 + i * 2.1, -3.45 + i * 2.1, .5, 2.8) for i in range(5)])
    # a pitched roof with a gable in the middle and a clock
    o += [prism([(1.3, 0), (1.3, .15), (-2, 2.3), (-5.3, .15), (-5.3, 0)], w + .5, (0, 0, 3.15), 'navy', .03, 1)]
    for i in range(8):
        y = 1.25 - i * .41
        o += [box(w + .56, .07, .1, (0, y, 3.35 + i * .267), 'dark', 0, rot=(-33, 0, 0))]
    o += [prism([(-1.9, 0), (1.9, 0), (0, 1.9)], 1.6, (0, .55, 3.15), 'brick', 0, 1, 'y')] + mirror(lambda s: box(2.9, 1.9, .16, (s * 1.05, .55, 4.15), 'cream', .02, 1, rot=(0, s * 45, 0)))
    o += [cyl(.62, .16, (0, 1.4, 3.85), 'gold', 'y', n=24), cyl(.52, .18, (0, 1.42, 3.85), 'white', 'y', n=24), box(.06, .05, .36, (0, 1.53, 4.0), 'dark', 0), box(.28, .05, .06, (-.13, 1.53, 3.86), 'dark', 0)]
    # a bell tower
    o += [box(1.5, 1.5, 1.2, (3.6, -2, 5.5), 'brick', .04, 1), box(1.8, 1.8, .16, (3.6, -2, 6.15), 'cream', .03, 1)] + [box(.18, .18, 1.1, (3.6 + x, -2 + y, 6.75), 'white', .02, 1) for x in (-.65, .65) for y in (-.65, .65)]
    o += [lathe([(1.3, 0), (1.25, .1), (.5, .8), (0, 1.7)], (3.6, -2, 7.3), 'red', 4, (0, 0, 45), angle=20), lathe([(.08, .55), (.2, .5), (.28, .2), (.42, 0), (.36, 0), (0, .3)], (3.6, -2, 6.45), 'gold', 16), cyl(.04, 1.1, (3.6, -2, 9.4), 'gold', n=8), ball(.12, (3.6, -2, 9.95), 'gold', n=2)]
    return dict(body=o), {}


def shed():
    """5 x 4.4, front at y = 2.2"""
    o = [box(5, 4.4, 2.7, (0, 0, 1.35), 'brickd', .03, 1)] + [box(.05, .06, 2.7, (-2.4 + i * .4, 2.2, 1.35), 'brick', 0) for i in range(13)]
    o += [prism([(-2.2, 0), (2.2, 0), (0, 1.35)], 5, (0, 0, 2.7), 'brickd', 0)]
    for s in (-1, 1):
        o += [box(5.8, 2.95, .16, (0, s * 1.28, 3.38), 'navy', .03, 1, rot=(-s * 31.5, 0, 0))] + [box(.07, 2.9, .1, (-2.7 + i * .6, s * 1.3, 3.45), 'dark', 0, rot=(-s * 31.5, 0, 0)) for i in range(10)]
    o += [box(5.85, .3, .12, (0, 0, 4.18), 'dark', .03, 1)]
    o += at(door(4)[0]['body'], 0, 2.2, 0, 0, .86)
    for q in o:
        if q['mat'] == 'paint':
            q['mat'] = 'red'
    o += [box(.9, .08, .8, (x, 2.22, 1.6), 'pane', 0) for x in (-1.95, 1.95)] + [box(1.1, .14, .12, (x, 2.25, 1.14), 'white', .02, 1) for x in (-1.95, 1.95)]
    # tools leaning on the wall, a barrel, a hose on a hook
    for i in range(3):
        o += [cyl(.04, 1.9, (1.75 + i * .3, 2.5, .95), 'wood', rot=(7, 0, 0), n=8), box(.28, .05, .36, (1.75 + i * .3, 2.6, .24), 'steel', .03, 1)]
    o += [cyl(.36, .9, (-2.9, 2.0, .45), 'wood', n=16, bevel=.05)] + [lathe([(.365, -.04), (.39, -.03), (.39, .03), (.365, .04)], (-2.9, 2.0, z), 'dark', 16) for z in (.2, .7)] + [lathe([(.2, -.1), (.36, -.09), (.36, .09), (.2, .1)], (-1.2 - .75, 2.36, 2.25), 'hose', 18, (90, 0, 0))]
    return dict(body=o), {}


def watertank():
    """1 m of radius, standing on 4 m of legs; the game scales it"""
    o = [cyl(1.5, 2.0, (0, 0, 5.1), 'paint', n=26, bevel=.08, seg=2), lathe([(1.68, 0), (1.62, .1), (.7, .7), (.18, .85), (0, .86)], (0, 0, 6.08), 'red', 26, angle=25), ball(.15, (0, 0, 7.0), 'gold', n=2), cyl(1.62, .14, (0, 0, 4.03), 'dark', n=26)]
    o += [lathe([(1.505, -.05), (1.55, -.04), (1.55, .04), (1.505, .05)], (0, 0, z), 'greyl', 26) for z in (4.45, 5.75)] + [prism([(-.3, 0), (.0, -.28), (.3, 0), (.0, .6)], .06, (0, 1.53, 5.0), 'white', .05, 1, 'y')]
    for a in range(4):
        x, y = (1 if a in (0, 3) else -1), (1 if a < 2 else -1)
        o += [tube([(x * 1.3, y * 1.3, 0), (x * 1.0, y * 1.0, 4.0)], .11, 'steel', 8), box(.5, .5, .14, (x * 1.3, y * 1.3, .06), 'stone', .03, 1)]
    for z, k in ((1.35, 1.2), (2.7, 1.1)):
        o += [tube([(-k, -k, z), (k, -k, z)], .05, 'steel', 6), tube([(-k, k, z), (k, k, z)], .05, 'steel', 6), tube([(-k, -k, z), (-k, k, z)], .05, 'steel', 6), tube([(k, -k, z), (k, k, z)], .05, 'steel', 6)]
    for s in (-1, 1):
        o += [tube([(s * 1.2, 1.2, 1.35), (-s * 1.1, 1.1, 2.7)], .03, 'steel', 5), tube([(s * 1.2, -1.2, 1.35), (-s * 1.1, -1.1, 2.7)], .03, 'steel', 5)]
    o += [cyl(.16, 4, (0, 0, 2), 'blue', n=10, bevel=0)] + [box(.05, .05, 5.9, (1.72 + 0, s * .2, 3.0), 'greyl', 0) for s in (-1, 1)] + [box(.05, .4, .05, (1.72, 0, .3 + i * .42), 'greyl', 0) for i in range(14)]
    return dict(body=o), {}


def lookout():
    """a wooden tower, floor at 7"""
    o = []
    H = 7
    for x in (-1, 1):
        for y in (-1, 1):
            o += [tube([(x * 1.45, y * 1.45, 0), (x * 1.0, y * 1.0, H)], .13, 'wood', 7)]
    for i, z in enumerate((.9, 2.9, 4.9)):
        k, j = 1.45 - .45 * z / H, 1.45 - .45 * (z + 2) / H
        for s in (-1, 1):
            o += [box(2 * k, .1, .14, (0, s * k, z), 'woodd', 0), box(.1, 2 * k, .14, (s * k, 0, z), 'woodd', 0), tube([(-k, s * k, z), (j, s * j, z + 2)], .05, 'woodd', 5), tube([(s * k, k, z), (s * j, -j, z + 2)], .05, 'woodd', 5)]
    o += [box(3.3, 3.3, .2, (0, 0, H), 'woodl', .03, 1), box(2.2, 2.2, .95, (0, 0, H + .55), 'wood', .04, 1), box(2.1, 2.1, .85, (0, 0, H + 1.42), 'pane', 0), lathe([(2.35, 0), (2.25, .12), (.0, 1.4)], (0, 0, H + 1.85), 'red', 4, (0, 0, 45), angle=20), ball(.12, (0, 0, H + 3.3), 'gold', n=2)]
    o += [box(.14, .14, .95, (x, y, H + 1.42), 'white', 0) for x in (-1.05, 0, 1.05) for y in (-1.05, 0, 1.05) if x or y]
    o += [box(3.2, .07, .07, (0, s * 1.58, H + .85), 'woodd', 0) for s in (-1, 1)] + [box(.07, 3.2, .07, (s * 1.58, 0, H + .85), 'woodd', 0) for s in (-1, 1)] + [box(.08, .08, .8, (x * 1.58, y * 1.58, H + .45), 'woodd', 0) for x in (-1, 0, 1) for y in (-1, 0, 1) if x or y]
    o += [box(.07, .07, H, (s * .25, 1.62 - .0, H / 2), 'woodl', 0) for s in (-1, 1)] + [box(.5, .07, .07, (0, 1.62, .4 + i * .5), 'woodl', 0) for i in range(13)]
    return dict(body=o), {}


def farpine():
    """for the woods far away: cheap"""
    o = []
    for z, r, h in ((-.85, 1.08, 1.25), (-.1, .84, 1.1), (.6, .55, 1.15)):
        bm = bmesh.new()
        n = 6
        top, low = bm.verts.new((0, 0, z + h)), bm.verts.new((0, 0, z + h * .25))
        ring = [bm.verts.new((r * (1.08 if i % 2 else .8) * math.cos(math.pi * i / n + z), r * (1.08 if i % 2 else .8) * math.sin(math.pi * i / n + z), z - (.1 if i % 2 else -.05))) for i in range(n * 2)]
        for i in range(n * 2):
            j = (i + 1) % (n * 2)
            bm.faces.new((top, ring[i], ring[j]))
            bm.faces.new((low, ring[j], ring[i]))
        o.append(obj(bm, 'leaf', smooth=False))
    return dict(body=o), {}


def chute():
    """a striped canopy, 4.4 across, its lines meet at the origin"""
    o = []
    n, R = 12, 2.2
    for i in range(n):
        bm = bmesh.new()
        rows = []
        for j in range(6):
            b = math.radians(8 + j * 15.5)
            row = []
            for k in range(4):
                a = 2 * math.pi * (i + k / 3) / n
                puff = 1 + .05 * math.sin(math.pi * k / 3)
                row.append(bm.verts.new((R * puff * math.sin(b) * math.cos(a), R * puff * math.sin(b) * math.sin(a), 2.0 + 1.45 * math.cos(b) * puff)))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for k in range(3):
                bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
        q = obj(bm, 'paint' if i % 2 else 'white')
        m = q.modifiers.new('t', 'SOLIDIFY')
        m.thickness = .06
        o.append(q)
        a = 2 * math.pi * i / n
        o.append(tube([(.28 * math.cos(a), .0, .0), (R * .985 * math.cos(a), R * .985 * math.sin(a), 2.12)], .016, 'cream', 4))
    return dict(body=o), {}

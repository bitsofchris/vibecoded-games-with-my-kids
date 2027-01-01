from kit import *


def wheel(r=.58, w=.42, hub='white'):
    """on its side along x, outside at +x"""
    t = lathe([(r * .55, -w / 2), (r * .86, -w / 2), (r * .97, -w * .36), (r, -w * .2), (r, w * .2), (r * .97, w * .36), (r * .86, w / 2), (r * .62, w / 2), (r * .58, w * .36), (0, w * .30)], mat='rubber', n=20, rot=(0, 90, 0), angle=50)
    o = [t, lathe([(r * .60, w * .30), (r * .60, w * .44), (r * .50, w * .47), (r * .44, w * .30), (r * .30, w * .28), (r * .24, w * .50), (0, w * .54)], mat=hub, n=14, rot=(0, 90, 0), angle=35)]
    o += [box(.06, r * .13, r * .13, (w * .36, math.cos(i * 1.2566) * r * .37, math.sin(i * 1.2566) * r * .37), 'chrome', 0) for i in range(5)]
    return o


def wheels(at, r, w=.42, hub='white'):
    """four or six wheels as one part each side is not worth it: all in one part per axle end"""
    P, V = {}, {}
    for i, (x, y) in enumerate(at):
        q = wheel(r, w, hub)
        M = Matrix.Translation((x, y, r)) @ (Matrix.Rotation(math.pi, 4, 'Z') if x < 0 else Matrix.Identity(4))
        for o in q:
            o.matrix_world = M @ o.matrix_world
        P[f'w{i}'], V[f'w{i}'] = q, (x, y, r)
    return P, V


def lightbar(z, y, w=1.5):
    base = [box(w, .42, .12, (0, y, z), 'greyl', .05)]
    b = [box(w * .44, .36, .3, (-w * .25, y, z + .2), 'bluel', .12, 3)]
    r = [box(w * .44, .36, .3, (w * .25, y, z + .2), 'redl', .12, 3)]
    return base, b, r


def cannon():
    """water gun on a turntable, pointing to +y, pivot at its foot"""
    return [cyl(.36, .16, (0, 0, .08), 'dark', bevel=.05), cyl(.24, .3, (0, 0, .28), 'gold', bevel=.05), ball(.27, (0, 0, .5), 'gold'),
            cyl(.15, .75, (0, .42, .68), 'gold', rot=(-68, 0, 0), r2=.12), cyl(.2, .2, (0, .8, .83), 'chrome', rot=(-68, 0, 0), bevel=.05), cyl(.13, .22, (0, .9, .87), 'dark', rot=(-68, 0, 0))] \
        + mirror(lambda s: tube([(s * .2, -.05, .5), (s * .34, -.35, .62), (s * .34, -.5, .66)], .045, 'dark'))


def cab(y0, y1, w, z0, z1, mat, slant=.42, glass='glass', stripe='white'):
    """a rounded cab from y0 (back) to y1 (front)"""
    d = y1 - y0
    zb = z0 + (z1 - z0) * .47
    pts = [(y0, z0), (y1 - .06, z0), (y1, z0 + .2), (y1, zb), (y1 - slant, z1), (y0, z1)]
    o = [prism(pts, w, mat=mat, bevel=.2, seg=4)]
    # windscreen: a slab on the slanted face, with a lighter band of sky in it
    a = math.degrees(math.atan2(slant, z1 - zb))
    L = math.hypot(slant, z1 - zb)
    cy, cz = y1 - slant / 2, (zb + z1) / 2
    n = Vector((0, (z1 - zb) / L, slant / L))
    up = Vector((0, -slant / L, (z1 - zb) / L))
    at = lambda u, k: tuple(Vector((0, cy, cz)) + up * u + n * k)
    o += [box(w * .86, .08, L * .74, at(-.02, .0), glass, .05, 3, rot=(a, 0, 0))]
    for s, ww in ((-.16, .16), (.02, .07)):
        g = at(.0, .045)
        q = L * .29
        o.append(prism([((s - ww / 2) * w - .09, -q), ((s + ww / 2) * w - .09, -q), ((s + ww / 2) * w + .09, q), ((s - ww / 2) * w + .09, q)], .012, (0, g[1], g[2]), 'glassl', 0, axis='y', rot=(a, 0, 0)))
    o += mirror(lambda s: tube([at(-L * .33, .07)[0:1] + at(-L * .33, .07)[1:] if False else (s * w * .30, *at(-L * .36, .06)[1:]), (s * w * .12, *at(L * .05, .06)[1:])], .02, 'dark', 6))
    # side windows and doors
    for s in (-1, 1):
        x = s * (w / 2 + .005)
        o.append(prism([(y0 + .28, zb + .05), (y1 - .24, zb + .05), (y1 - .24 - slant * .72, z1 - .2), (y0 + .28, z1 - .2)], .07, (x, 0, 0), glass, .05, 3))
        o.append(box(.05, d * .5, .07, (x, y0 + d * .46, zb - .14), 'chrome', .02))
        for yy in (y0 + d * .18, y0 + d * .78):
            o.append(box(.02, .03, zb - z0 - .12, (x, yy, (z0 + zb) / 2 - .02), 'dark', .005, 1))
        o.append(tube([(s * w * .47, y1 - .25, zb + .1), (s * (w / 2 + .22), y1 - .05, zb + .18)], .03, 'dark', 6))
        o.append(box(.1, .09, .42, (s * (w / 2 + .26), y1 - .04, zb + .28), 'dark', .04))
        o.append(box(.07, .02, .34, (s * (w / 2 + .26), y1 - .095, zb + .28), 'chrome', .008, 1))
    return o


def face(y, w, z, grille=True):
    """bumper, lamps and grille at the front"""
    o = [box(w * 1.04, .34, .36, (0, y + .06, z), 'chrome', .1, 3), box(w * .5, .1, .12, (0, y + .22, z), 'dark', .03)]
    o += mirror(lambda s: [cyl(.2, .12, (s * w * .36, y + .0, z + .44), 'chrome', 'y', bevel=.03), cyl(.155, .12, (s * w * .36, y + .035, z + .44), 'lamp', 'y', bevel=.04), box(.16, .08, .1, (s * w * .36, y + .0, z + .72), 'orange', .03)])
    if grille:
        o.append(box(w * .42, .08, .5, (0, y + .0, z + .46), 'chrome', .05))
        o += [box(w * .36, .06, .055, (0, y + .035, z + .30 + i * .105), 'dark', .012, 1) for i in range(4)]
    return o


def arches(body, at, r):
    for x, y in at:
        if x > 0:
            body = cut(body, cyl(r * 1.22, 9, (0, y, r), 'dark', 'x', n=28, bevel=0))
    return body


def fenders(at, r, w, mat='white'):
    o = []
    for x, y in at:
        s = 1 if x > 0 else -1
        p = arc(y, r, r * 1.3, 8, 172, 12) + arc(y, r, r * 1.14, 172, 8, 12)
        o.append(prism(p, .16, (s * (w / 2 - .02), 0, 0), mat, .03, 2, angle=50))
    return o


def shutters(x, ys, w, z0, z1, mat='steel'):
    o = []
    for y in ys:
        o.append(box(.08, w + .1, z1 - z0 + .1, (x, y, (z0 + z1) / 2), 'chrome', .04))
        n = max(3, round((z1 - z0) / .13))
        for i in range(n):
            o.append(box(.1, w, (z1 - z0) / n * .84, (x, y, z0 + (i + .5) * (z1 - z0) / n), mat, .025, 1))
        o.append(box(.16, w * .35, .05, (x, y, z0 + .1), 'dark', .015, 1))
    return o


def hosebed(w, d, loc, n=7):
    """folded hose seen from above"""
    o = [box(w + .1, d + .1, .1, (loc[0], loc[1], loc[2] - .1), 'dark', .03)]
    for j, zz in enumerate((0, .1)):
        p = []
        for i in range(n):
            x = loc[0] - w / 2 + (i + .5) * w / n
            e = d / 2 - .12 - j * .1
            q = [(x, loc[1] - e, loc[2] + zz), (x, loc[1] + e, loc[2] + zz)]
            p += q if i % 2 == 0 else q[::-1]
        r = []
        for a, b in zip(p, p[1:]):
            r += [a, tuple((Vector(a) * .5 + Vector(b) * .5))]
        r.append(p[-1])
        o.append(tube(r, w / n * .46, 'hose' if j == 0 else 'yellow', 8, flat=.62))
    return o


def ladder(L, w=.72, rungs=9, mat='white'):
    """lies along y from 0 to L"""
    o = mirror(lambda s: [box(.1, L, .2, (s * w / 2, L / 2, 0), mat, .03), box(.07, L * .96, .07, (s * w / 2, L / 2, .2), mat, .02)] + [box(.05, .05, .2, (s * w / 2, L * (i + .5) / 6, .1), mat, .01, 1) for i in range(6)])
    o += [cyl(.045, w, (0, L * (i + .5) / rungs, 0), 'greyl', 'x', n=8, bevel=0) for i in range(rungs)]
    return o


def engine():
    w, R = 2.5, .6
    at = [(x, y) for y in (2.05, -2.0) for x in (-1.02, 1.02)]
    low = arches(prism([(-3.6, .62), (-3.6, 1.25), (3.35, 1.25), (3.35, .62)], w, mat='red', bevel=.1), at, R)
    body = [low] + cab(.95, 3.5, w, 1.05, 2.95, 'red')
    body += face(3.5, w, .78)
    # the back: lockers with roller shutters, a step, a rail
    body += [box(w, 4.2, 1.35, (0, -1.5, 1.72), 'red', .12, 3), box(w * .7, .5, 1.5, (0, .8, 1.75), 'redd', .05)]
    for s in (-1, 1):
        body += shutters(s * w / 2, (-.1, -3.05), .95, 1.32, 2.15) + shutters(s * w / 2, (-1.6,), 1.5, 1.55, 2.15)
        body += [box(.05, 6.9, .13, (s * (w / 2 + .012), -.1, 1.16), 'white', .02, 1), box(.05, 6.9, .05, (s * (w / 2 + .014), -.1, 1.02), 'gold', .01, 1)]
        body += [box(.07, 4.15, .1, (s * (w / 2 - .06), -1.5, 2.44), 'chrome', .03)]
        body += [text('FIRE', .52, (s * (w / 2 + .012), 2.05, 1.42), 'white', (90, 0, 90 * s))]
    body += fenders(at, R, w)
    body += [box(w * 1.02, .36, .2, (0, -3.68, .74), 'chrome', .06)]
    for i in range(6):
        body += [box(w / 6 * .9, .04, .24, (-w / 2 + (i + .5) * w / 6, -3.62, 1.02), 'yellow' if i % 2 else 'redd', .01, 1)]
    body += mirror(lambda s: [box(.16, .08, .3, (s * .98, -3.62, 1.45), 'tail', .03), box(.1, .05, 1.0, (s * .7, -3.62, 1.85), 'chrome', .03)])
    body += [box(1.0, .06, 1.0, (0, -3.61, 1.75), 'steel', .03)] + [box(.9, .05, .05, (0, -3.645, 1.35 + i * .16), 'greyl', .01, 1) for i in range(6)]
    # roof: hose bed, deck plates, a number you can read from above
    body += hosebed(1.15, 2.1, (-.5, -2.35, 2.46), 6)
    body += [box(2.2, .9, .05, (0, -.55, 2.42), 'steel', .02)] + [box(2.1, .03, .03, (0, -.9 + i * .14, 2.45), 'greyl', .005, 1) for i in range(6)]
    body += [cyl(.3, .07, (0, 1.35, 2.98), 'white', bevel=.02), text('1', .46, (0, 1.35, 3.02), 'red', (0, 0, 0))]
    base, b, r = lightbar(2.98, 2.35, 1.7)
    body += base
    body += mirror(lambda s: [lathe([(.05, 0), (.09, .12), (.17, .3), (.15, .3), (0, .1)], (s * .75, 1.5, 3.05), 'gold', 14, (-90, 0, 0))])
    # ladder on a cradle
    lad = moved(ladder(4.35, .62, 8), Matrix.Translation((.62, -3.5, 2.78)) @ Matrix.Rotation(math.radians(1.5), 4, 'X'))
    body += [box(.74, .12, .24, (.62, -3.1, 2.58), 'dark', .03), box(.74, .12, .3, (.62, .3, 2.6), 'dark', .03)]
    gun = moved(cannon(), Matrix.Translation((-.35, -.3, 2.46)) @ Matrix.Scale(1.25, 4))
    P, V = wheels(at, R)
    P.update(body=body, ladder=lad, gun=gun, blue=b, redl=r)
    V.update(gun=(-.35, -.3, 2.46), ladder=(.62, -3.5, 2.78))
    return P, V


def brush():
    """a wildland truck: high, short, a water tank and roll bar behind"""
    w, R = 2.3, .68
    at_ = [(x, y) for y in (1.5, -1.5) for x in (-1.0, 1.0)]
    low = arches(prism([(-2.55, .8), (-2.55, 1.35), (2.62, 1.35), (2.62, .8)], w, mat='lime', bevel=.1), at_, R)
    body = [low] + cab(-.35, 1.55, w, 1.15, 2.75, 'lime', .36)
    body += [prism([(1.3, 1.15), (2.66, 1.15), (2.72, 1.5), (2.6, 1.72), (1.3, 1.86)], w * .96, mat='lime', bevel=.14, seg=3), box(w * .5, .9, .07, (0, 1.95, 1.84), 'white', .03, rot=(-6, 0, 0))]
    body += moved(face(2.68, w * .94, .9), Matrix.Identity(4))
    body += mirror(lambda s: tube([(s * .75, 2.95, .8), (s * .75, 3.05, 1.35), (s * .3, 3.05, 1.5)], .055, 'dark')) + [tube([(-.3, 3.05, 1.5), (.3, 3.05, 1.5)], .055, 'dark'), cyl(.13, .5, (0, 2.95, .98), 'steel', 'x')]
    body += fenders(at_, R, w, 'dark')
    # bed: sides, tank, pump, hose reel, tools, spare wheel
    body += mirror(lambda s: [box(.1, 2.1, .55, (s * 1.1, -1.5, 1.6), 'lime', .04), box(.06, 2.0, .12, (s * 1.16, -1.5, 1.55), 'white', .02)]) + [box(w, .1, .55, (0, -2.52, 1.6), 'lime', .04)]
    body += [box(1.55, 1.15, .78, (0, -.95, 1.82), 'white', .16, 3), cyl(.17, .1, (0, -.95, 2.24), 'dark'), box(1.58, .1, .8, (0, -.7, 1.82), 'steel', .02), box(1.58, .1, .8, (0, -1.2, 1.82), 'steel', .02)]
    body += [cyl(.36, .62, (-.5, -2.0, 1.85), 'hose', 'x', n=18, bevel=.05)] + [cyl(.43, .06, (-.5 + s * .34, -2.0, 1.85), 'red', 'x', n=18, bevel=.01) for s in (-1, 1)]
    body += [cyl(.03, 1.5, (.9, -1.7, 2.1), 'wood', 'y', n=8), box(.26, .3, .05, (.9, -2.5, 2.1), 'steel', .01), cyl(.03, 1.5, (1.02, -1.75, 2.0), 'wood', 'y', n=8)]
    body += mirror(lambda s: tube([(s * .98, -.42, 1.9), (s * .98, -.42, 2.95), (s * .8, -.42, 3.02)], .06, 'dark')) + [tube([(-.8, -.42, 3.02), (.8, -.42, 3.02)], .06, 'dark')]
    body += [cyl(.13, .12, (x, -.32, 3.12), 'lamp', 'y', n=12) for x in (-.55, .55)]
    body += mirror(lambda s: box(.2, .08, .26, (s * .95, -2.57, 1.35), 'tail', .03)) + [text('2', .5, (0, .45, 2.79), 'white', (0, 0, 0))]
    base, b, r = lightbar(2.78, 1.0, 1.4)
    gun_ = moved(cannon(), Matrix.Translation((.45, -1.95, 1.7)) @ Matrix.Scale(1.2, 4))
    body += base + [cyl(.1, .5, (.45, -1.95, 1.55), 'dark')]
    P, V = wheels(at_, R, .46, 'greyl')
    P.update(body=body, gun=gun_, blue=b, redl=r)
    V.update(gun=(.45, -1.95, 1.7))
    return P, V


def tender():
    w, R = 2.45, .58
    at_ = [(x, y) for y in (2.35, -1.55, -2.8) for x in (-1.0, 1.0)]
    low = arches(prism([(-3.75, .62), (-3.75, 1.1), (3.6, 1.1), (3.6, .62)], w, mat='red', bevel=.08), at_, R)
    body = [low] + cab(1.55, 3.75, w, .95, 2.85, 'red') + face(3.75, w, .76)
    # the tank: rounded, with bands, a big window of blue to read as water from above
    y0, y1 = -3.6, 1.3
    L = y1 - y0
    body += [lathe([(0, 0), (.72, .0), (1.02, .12), (1.12, .34), (1.12, L - .34), (1.02, L - .12), (.72, L), (0, L)], (0, y1, 2.2), 'chrome', 26, (90, 0, 0), angle=25)]
    for y in (-3.05, -1.7, -.35, .85):
        body += [lathe([(1.125, -.07), (1.155, -.06), (1.155, .06), (1.125, .07)], (0, y, 2.2), 'red', 26, (90, 0, 0), angle=20)]
    body += [lathe([(1.128, -.38), (1.14, -.38), (1.14, .38), (1.128, .38)], (0, y, 2.2), 'blue', 26, (90, 0, 0), angle=20) for y in (-2.38, -1.02)]
    body += [cyl(.36, .2, (0, y, 3.34), 'greyl', bevel=.05) for y in (-2.38, -1.02)] + [box(.5, 4.3, .05, (.0, -1.15, 3.33), 'dark', .01)]
    body += mirror(lambda s: [tube([(s * .5, -3.4, 3.28), (s * .5, -3.4, 3.5), (s * .5, .9, 3.5), (s * .5, .9, 3.28)], .03, 'white', 6), box(.3, 4.7, .1, (s * 1.05, -1.2, 1.16), 'white', .03)])
    body += [text('WATER', .6, (s * 1.16, -.35 * 0 - 1.05, 2.25), 'white', (90, 0, 90 * s), .03) for s in (-1, 1)]
    body += fenders([a for a in at_ if a[1] > 0], R, w) + [box(.3, 2.7, .1, (s * 1.08, -2.18, 1.28), 'white', .04) for s in (-1, 1)]
    body += mirror(lambda s: box(.2, .08, .2, (s * .95, -3.77, .95), 'tail', .03)) + [cyl(.16, .3, (0, -3.72, 1.5), 'gold', 'y')]
    base, b, r = lightbar(2.88, 2.65, 1.6)
    gun_ = moved(cannon(), Matrix.Translation((0, .75, 3.3)))
    P, V = wheels(at_, R)
    P.update(body=body + base, gun=gun_, blue=b, redl=r)
    V.update(gun=(0, .75, 3.3))
    return P, V


def dozer():
    y = 'yellow'
    body = [prism([(-1.75, .85), (-1.75, 1.75), (.25, 1.75), (.25, .85)], 1.5, mat='dark', bevel=.08), prism([(.0, .85), (.0, 1.85), (1.55, 1.68), (1.75, 1.45), (1.75, .85)], 1.35, mat=y, bevel=.14, seg=3)]
    body += [box(1.0, .06, .62, (0, 1.76, 1.15), 'dark', .03)] + [box(.9, .05, .05, (0, 1.79, .93 + i * .11), 'steel', .01) for i in range(5)]
    body += [box(1.36, .5, .05, (0, .85, 1.5), 'dark', .01)] + [cyl(.09, .75, (.4, 1.0, 2.1), 'dark'), cyl(.11, .1, (.4, 1.0, 2.45), 'steel'), cyl(.14, .3, (-.35, .95, 1.9), 'dark')]
    # cab with real windows
    body += [box(1.5, 1.45, .95, (0, -.85, 1.95 + .55), 'glass', .1, 2), box(1.62, 1.6, .14, (0, -.85, 3.05), y, .06, 2), box(1.56, 1.5, .5, (0, -.85, 1.85), y, .08)]
    body += [box(.12, .12, 1.0, (sx * .73, -.85 + sy * .7, 2.5), y, .03) for sx in (-1, 1) for sy in (-1, 1)] + [cyl(.1, .1, (x, -.1, 3.16), 'lamp', 'y', n=12) for x in (-.5, .5)] + [cyl(.11, .18, (0, -.95, 3.2), 'orange')]
    body += [box(1.3, .5, .6, (0, -1.85, 1.45), y, .08), text('3', .6, (0, -.85, 3.13), 'dark', (0, 0, 0))]
    # tracks
    def track(s):
        x = s * 1.02
        out = [(-1.6, .42)] + []
        loop = arc(-1.35, .45, .42, 90, 270, 6) + arc(1.35, .45, .42, -90, 90, 6)
        q = [prism(loop, .5, (x, 0, 0), 'rubber', .05, 2, angle=50), prism([(a * .86, .45 + (b - .45) * .62) for a, b in loop], .54, (x, 0, 0), 'steel', .02)]
        q += [cyl(.24, .58, (x, yy, .45), y, 'x', n=14) for yy in (-1.35, 1.35)] + [cyl(.14, .58, (x, yy, .33), y, 'x', n=12) for yy in (-.6, 0, .6)]
        n = 26
        P = []
        per = 2 * 2.7 + 2 * math.pi * .44
        for i in range(n):
            d = i / n * per
            if d < 2.7: a, b, r = -1.35 + d, .45 + .44, 0
            elif d < 2.7 + math.pi * .44: t_ = (d - 2.7) / .44; a, b, r = 1.35 + .44 * math.sin(t_), .45 + .44 * math.cos(t_), -math.degrees(t_)
            elif d < 5.4 + math.pi * .44: a, b, r = 1.35 - (d - 2.7 - math.pi * .44), .01, 180
            else: t_ = (d - 5.4 - math.pi * .44) / .44; a, b, r = -1.35 - .44 * math.sin(t_), .45 - .44 * math.cos(t_), 180 - math.degrees(t_)
            q.append(box(.56, .1, .09, (x, a, b), 'dark', 0, rot=(r, 0, 0)))
        return q + [box(.3, 2.6, .18, (s * .78, 0, .62), y, .04)]
    body += mirror(track)
    blade = [shape(box(3.2, .16, 1.1, (0, 2.3, .58), 'greyl', .04, 2), lambda v: Vector((v.x, v.y + .32 * ((v.z - .58) / .55) ** 2 + .12 * abs(v.x / 1.6) ** 3, v.z))), box(3.24, .2, .14, (0, 2.56, .08), 'steel', .02)]
    blade += mirror(lambda s: [box(.16, 2.3, .2, (s * .93, 1.25, .5), y, .04), cyl(.06, 1.1, (s * .5, 1.9, 1.05), 'chrome', rot=(60, 0, 0), n=10)])
    return dict(body=body, blade=blade), dict(blade=(0, 2.3, .58))


def heli():
    b = [shape(ball(1.35, (0, 0, 0), 'red', n=4), lambda v: Vector((v.x * (.98 if v.y > 0 else 1 - min(.45, -v.y * .16)), v.y * (1.35 if v.y > 0 else 1.7), v.z * (1 if v.z < 0 else .96) + (.1 * -v.y if v.y < 0 else 0))))]
    b += [shape(ball(1.38, (0, 0, 0), 'glass', n=4), lambda v: Vector((v.x * .97, max(.35, v.y) * 1.335, max(-.5, v.z) * .965)))]
    b += [tube([(0, 1.9 - .0, -.45), (0, 1.86, .1), (0, 1.55, .8), (0, .95, 1.17), (0, .4, 1.34)], .05, 'red', 6), tube([(-1.3, .42, -.45), (-1.22, .42, .5), (-.8, .42, 1.08), (0, .42, 1.33), (.8, .42, 1.08), (1.22, .42, .5), (1.3, .42, -.45)], .06, 'white', 6)]
    b += [lathe([(.52, 0), (.4, 1.2), (.24, 3.0), (.18, 3.3), (0, 3.36)], (0, -1.6, .35), 'red', 18, (82, 0, 0)), lathe([(.455, .75), (.462, .75), (.40, 1.25), (.39, 1.25)], (0, -1.6, .35), 'white', 18, (82, 0, 0))]
    b += [prism([(-4.5, .7), (-5.0, .8), (-5.4, 2.0), (-5.0, 2.0), (-4.3, 1.0)], .14, mat='red', bevel=.04), box(1.9, .5, .08, (0, -4.35, .98), 'white', .03), prism([(-5.18, 1.55), (-5.4, 2.0), (-5.0, 2.0), (-4.75, 1.55)], .16, mat='white', bevel=.03)]
    b += [box(.9, 1.7, .5, (0, -.35, 1.35), 'red', .18, 3), cyl(.16, .5, (0, -.2, 1.75), 'dark'), cyl(.13, .5, (.3, -1.25, 1.4), 'dark', 'y')]
    b += mirror(lambda s: [tube([(s * 1.05, 1.9, -1.45), (s * 1.05, 1.6, -1.62), (s * 1.05, -1.3, -1.62)], .075, 'dark'), tube([(s * .6, .6, -1.0), (s * 1.05, .7, -1.6)], .055, 'dark', 6), tube([(s * .6, -.7, -1.0), (s * 1.05, -.8, -1.6)], .055, 'dark', 6), text('FIRE', .55, (s * 1.27, -.55, -.1), 'white', (90, 0, 90 * s + s * -9), .05)])
    b += [ball(.16, (0, 1.2, -1.15), 'lamp', n=2), cyl(.06, .2, (.18, -5.0, 1.45), 'dark', 'x'), box(.04, .12, 1.2, (.3, -5.0, 1.45), 'greyl', .01)]
    rot = [cyl(.2, .16, (0, -.2, 1.98), 'dark')] + [box(.34, 8.4, .05, (0, -.2, 2.02), 'dark', .02, rot=(0, 0, a)) for a in (0, 90)] + [box(.345, .5, .055, (Matrix.Rotation(math.radians(a), 3, 'Z') @ Vector((0, 3.8, 0)) + Vector((0, -.2, 2.02))), 'yellow', .02, rot=(0, 0, a)) for a in (0, 90, 180, 270)]
    k = [cyl(.025, 2.6, (0, 0, -2.3), 'dark', n=6, bevel=0)] + [tube([(0, 0, -3.3), (math.cos(a) * .9, math.sin(a) * .9, -3.95)], .02, 'dark', 5) for a in (0, 1.571, 3.1416, 4.712)]
    k += [lathe([(0, 0), (.62, .0), (.78, .25), (.95, 1.15), (1.0, 1.2), (.9, 1.2), (.88, 1.05), (0, 1.02)], (0, 0, -5.1), 'orange', 20), lathe([(0, 0), (.88, 0), (0, .01)], (0, 0, -4.06), 'blue', 20), lathe([(.975, -.05), (1.01, -.04), (1.01, .05), (.975, .05)], (0, 0, -3.98), 'dark', 20)]
    return dict(body=b, rotor=rot, bucket=k), dict(rotor=(0, -.2, 1.98), bucket=(0, 0, -1))


def plane():
    b = [lathe([(0, 0), (.3, .05), (.62, .4), (.86, 1.1), (.9, 2.2), (.86, 4.4), (.6, 6.4), (.3, 8.2), (.12, 8.6), (0, 8.62)], (0, 4.2, 0), 'white', 22, (90, 0, 0), angle=60)]
    b += [lathe([(0, -.01), (.31, .04), (.632, .39), (.80, .84), (.79, .86)], (0, 4.21, 0), 'red', 22, (90, 0, 0), angle=60), shape(ball(.8, (0, 2.3, .55), 'glass', n=3), lambda v: Vector((v.x * .86, 2.3 + (v.y - 2.3) * 1.35, max(.5, v.z))))]
    wing = [(-6, -.1), (-5.9, .5), (-1, 1.25), (1, 1.25), (5.9, .5), (6, -.1), (5.6, -.55), (1, -.75), (-1, -.75), (-5.6, -.55)]
    b += [prism(wing, .2, (0, .5, .75), 'red', .07, 2, 'z')] + mirror(lambda s: [prism([(s * 4.4, -.68), (s * 4.4, .78), (s * 5.3, .62), (s * 5.3, -.6)], .215, (0, .5, .75), 'white', .02, 1, 'z'), text('FIRE', .8, (s * 3.3, .55, .86), 'white', (0, 0, 180 if 0 else 0))])
    b += [prism([(-2.1, -.1), (-1.9, .4), (-.3, .65), (.3, .65), (1.9, .4), (2.1, -.1), (1.9, -.35), (-1.9, -.35)], .14, (0, -3.7, .35), 'red', .05, 2, 'z'), prism([(-4.5, .2), (-4.25, 1.9), (-3.75, 1.95), (-3.0, .3)], .16, mat='red', bevel=.05), prism([(-4.33, 1.35), (-4.25, 1.9), (-3.75, 1.95), (-3.52, 1.4)], .18, mat='yellow', bevel=.03)]
    b += mirror(lambda s: [lathe([(0, 0), (.25, .03), (.42, .25), (.46, .8), (.36, 1.6), (.1, 2.1), (0, 2.1)], (s * 2.3, 2.05, .6), 'white', 16, (90, 0, 0), angle=60), lathe([(0, -.02), (.2, .0), (.26, .05), (0, .1)], (s * 2.3, 2.1, .6), 'dark', 12, (90, 0, 0)), box(.1, 5.2, .1, (s * .8, .2, -.1), 'red', .02)])
    b += [box(.9, 2.4, .35, (0, .3, -.85), 'yellow', .12)]
    P = dict(body=b)
    V = {}
    for i, s in enumerate((-1, 1)):
        P[f'p{i}'] = [ball(.16, (s * 2.3, 2.2, .6), 'yellow', (1, 1.5, 1), 2)] + [box(.2, .05, 2.1, (s * 2.3, 2.25, .6), 'dark', .02, rot=(0, a, 0)) for a in (0, 90)]
        V[f'p{i}'] = (s * 2.3, 2.2, .6)
    return P, V


def hull(w, d, k, z, h, mat, n=9, flare=1, bevel=.05):
    """a boat seen from above, bow at +y"""
    a, b = w / 2 * k, d / 2 * k
    pts = [(-a * .84, -b), (a * .84, -b), (a, -b * .9), (a, b * .3)]
    pts += [(a * math.cos(t * math.pi / 2 / n) ** .8, b * .3 + b * .7 * math.sin(t * math.pi / 2 / n)) for t in range(1, n)] + [(0, b)]
    pts += [(-x, y) for x, y in pts[:1:-1][1:]]
    o = prism(pts, h, (0, 0, z + h / 2), mat, bevel, 2, 'z', angle=30)
    return shape(o, lambda v: Vector((v.x * (1 - (1 - flare) * (1 - (v.z - z) / h)), v.y * (1 - (1 - flare) * .6 * (1 - (v.z - z) / h)), v.z + .28 * max(0, v.y / b) ** 3 * (v.z - z) / h))) if flare != 1 else o


def fireboat():
    w, d = 3.1, 7.8
    b = [hull(w, d, 1, -.5, 1.05, 'red', flare=.72), hull(w, d, 1.03, .42, .16, 'white'), hull(w, d, .9, .56, .07, 'woodl'), hull(w, d, .96, -.52, .2, 'white', flare=.9)]
    b += [prism([(-2.0, .6), (-2.0, 2.0), (.1, 2.0), (.45, 1.35), (.8, 1.3), (.8, .6)], 1.95, mat='white', bevel=.12, seg=3), prism([(-1.75, 1.32), (-1.75, 1.85), (.05, 1.85), (.37, 1.36)], 2.0, mat='glass', bevel=.04), box(1.7, .07, .5, (0, .27, 1.66), 'glass', .03, rot=(28, 0, 0)), box(2.2, 2.5, .14, (0, -.95, 2.05), 'red', .06, 2)]
    b += [box(.12, .1, .6, (s * .98, y, 1.6), 'white', .02) for s in (-1, 1) for y in (-1.1, -.4)]
    b += [cyl(.32, .8, (0, -1.6, 2.45), 'yellow', r2=.28, bevel=.05), cyl(.33, .16, (0, -1.6, 2.6), 'red'), cyl(.05, 1.3, (0, -.9, 2.7), 'greyl', n=8), box(.9, .06, .06, (0, -.9, 3.1), 'greyl', .01), text('5', .7, (0, -.5, 2.13), 'white')]
    # tyres along the sides, a rail at the bow, cleats
    b += [lathe([(.16, -.09), (.3, -.08), (.3, .08), (.16, .09)], (s * 1.56, y, .18), 'rubber', 14, (0, 90, 0)) for s in (-1, 1) for y in (-2.4, -.9, .6)]
    rail = [(1.28 * math.cos(t), 1.2 + 2.25 * math.sin(t), 1.2 + .1 * math.sin(t)) for t in [i * math.pi / 10 for i in range(11)]]
    b += [tube(rail, .035, 'white', 6)] + [cyl(.03, .6, (x, y, .95), 'white', n=6, bevel=0) for x, y, z in rail[::2]]
    b += [lathe([(.2, -.05), (.34, -.045), (.34, .045), (.2, .05)], (s * 1.03, -1.5, 1.05), 'orange', 14, (0, 90, 0)) for s in (-1, 1)]
    base, bl, r = lightbar(2.12, -.05, 1.3)
    g = moved(cannon(), Matrix.Translation((0, 1.9, .65)) @ Matrix.Scale(1.5, 4))
    return dict(body=b + base, gun=g, blue=bl, redl=r), dict(gun=(0, 1.9, .65))


def car(kind=0):
    """0 small car, 1 pickup, 2 van. colour: paint"""
    w, R = 1.8, .36
    at_ = [(x, y) for y in (1.25, -1.25) for x in (-.8, .8)]
    if kind == 0:
        low = prism([(-2.0, .3), (-2.05, .62), (-1.95, .92), (2.0, .84), (2.08, .6), (2.0, .3)], w, mat='paint', bevel=.13, seg=3)
        top = [prism([(-1.55, .8), (-1.05, 1.42), (.45, 1.42), (1.1, .8)], w * .88, mat='glass', bevel=.1, seg=3), prism([(-1.13, 1.32), (-1.05, 1.46), (.42, 1.46), (.55, 1.32)], w * .86, mat='paint', bevel=.06)]
        top += [box(w * .9, .1, .62, (0, -.3, 1.1), 'paint', .02)]
    elif kind == 1:
        low = prism([(-2.15, .42), (-2.15, .98), (2.05, .96), (2.14, .7), (2.1, .42)], w, mat='paint', bevel=.1, seg=3)
        top = [prism([(-.3, .9), (-.25, 1.62), (.7, 1.62), (1.15, .9)], w * .88, mat='glass', bevel=.08, seg=3), prism([(-.35, 1.5), (-.3, 1.68), (.68, 1.68), (.8, 1.5)], w * .88, mat='paint', bevel=.06), box(w * .78, 1.6, .05, (0, -1.25, 1.0), 'dark', .01), box(.5, .6, .4, (.3, -1.3, 1.2), 'wood', .04), box(.45, .45, .3, (-.35, -1.0, 1.15), 'woodl', .04)]
        top += mirror(lambda s: box(.1, 1.75, .26, (s * .83, -1.25, 1.08), 'paint', .03)) + [box(w * .9, .1, .26, (0, -2.1, 1.08), 'paint', .03)]
    else:
        low = prism([(-2.1, .36), (-2.15, 1.75), (-1.95, 1.9), (.9, 1.9), (1.55, 1.15), (2.05, 1.0), (2.1, .36)], w, mat='paint', bevel=.13, seg=3)
        top = [prism([(.25, 1.15), (.25, 1.72), (.92, 1.72), (1.42, 1.15)], w * 1.01, mat='glass', bevel=.05), box(w * .8, .06, .8, (0, 1.24, 1.5), 'glass', .05, rot=(41, 0, 0)), box(w * .7, 2.2, .06, (0, -.7, 1.92), 'white', .03)]
    low = arches(low, at_, R)
    b = [low] + top + mirror(lambda s: [ball(.14, (s * .62, 2.02, .7), 'lamp', (1.3, .5, 1), 2), box(.3, .08, .16, (s * .64, -2.08, .78 if kind else .74), 'tail', .03), box(.1, .14, .12, (s * 1.0, .75, .98), 'paint', .03)])
    b += [box(w * .9, .16, .16, (0, 2.06, .42), 'greyl', .05), box(w * .9, .16, .16, (0, -2.08, .46), 'greyl', .05), box(.7, .05, .12, (0, 2.07, .62), 'dark', .02)]
    P, V = wheels(at_, R, .28, 'greyl')
    b += [o for q in P.values() for o in q]
    return dict(body=b), dict(body=(0, 0, .74))


def gas():
    L = 2.9
    b = [lathe([(0, 0), (.3, .02), (.52, .14), (.62, .34), (.62, L - .34), (.52, L - .14), (.3, L - .02), (0, L)], (-L / 2, 0, .74), 'white', 22, (0, 90, 0), angle=60)]
    b += [lathe([(.625, -.06), (.645, -.05), (.645, .05), (.625, .06)], (s * .75, 0, .74), 'red', 22, (0, 90, 0)) for s in (-1, 1)] + [prism([(-.5, 0), (.5, 0), (.4, .42), (-.4, .42)], .22, (s * .75, 0, 0), 'stone', .04) for s in (-1, 1)]
    b += [cyl(.2, .2, (0, 0, 1.42), 'greyl'), cyl(.05, .2, (0, 0, 1.56), 'dark'), lathe([(.1, -.02), (.16, -.02), (.16, .02), (.1, .02)], (0, 0, 1.66), 'red', 12)]
    for s in (-1, 1):
        b += [prism([(-.3, -.26), (.3, -.26), (0, .28)], .03, (0, s * .63, .78), 'yellow', .03, 1, 'y'), box(.06, .03, .2, (0, s * .655, .78), 'dark', .0), box(.06, .03, .06, (0, s * .655, .6), 'dark', .0)]
    return dict(body=b), dict(body=(0, 0, .74))

"""Small modelling kit on top of Blender (pip package bpy). Front is +Y, up is +Z, metres.
A model is a dict of parts; each part is a list of Blender objects around its own pivot."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

# name: (colour, roughness, metal, glow)
PAINT = {
    'red': ('#e0301e', .28, 0, 0), 'redd': ('#b3211a', .35, 0, 0), 'white': ('#fbf6ea', .35, 0, 0), 'cream': ('#f3e4c4', .6, 0, 0),
    'yellow': ('#ffc21f', .35, 0, 0), 'gold': ('#f5b32c', .25, .6, 0), 'orange': ('#ff8a1f', .4, 0, 0), 'blue': ('#2f7fe0', .35, 0, 0),
    'navy': ('#2c3e66', .6, 0, 0), 'teal': ('#2fa39a', .45, 0, 0), 'green': ('#3f9a48', .4, 0, 0), 'lime': ('#9ccf3a', .45, 0, 0),
    'glass': ('#2d4f66', .06, .1, 0), 'glassl': ('#8fd0ea', .08, 0, 0), 'chrome': ('#e6ebee', .16, .9, 0), 'steel': ('#aeb6ba', .35, .6, 0),
    'dark': ('#33302f', .6, 0, 0), 'rubber': ('#262223', .8, 0, 0), 'grey': ('#8c8a86', .6, 0, 0), 'greyl': ('#c9c6be', .55, 0, 0),
    'lamp': ('#fff3c4', .3, 0, 1.3), 'tail': ('#ff3a26', .3, 0, .8), 'bluel': ('#3f8bff', .2, 0, 2.2), 'redl': ('#ff4a36', .2, 0, 2.2),
    'skin': ('#f4c09a', .6, 0, 0), 'blush': ('#ee9c80', .6, 0, 0), 'eye': ('#241b1a', .2, 0, 0), 'hair': ('#6b3f22', .7, 0, 0),
    'coat': ('#f2b430', .7, 0, 0), 'hat': ('#e0301e', .3, 0, 0), 'reflex': ('#f4ff9a', .3, 0, .18), 'boot': ('#2c2726', .55, 0, 0),
    'glove': ('#8a5a34', .7, 0, 0), 'tank': ('#ffd23a', .25, .1, 0), 'mask': ('#3a4148', .4, 0, 0),
    'wood': ('#a9713f', .75, 0, 0), 'woodd': ('#74492a', .8, 0, 0), 'woodl': ('#d3a467', .75, 0, 0), 'bark': ('#7a5234', .9, 0, 0),
    'leaf': ('#ffffff', .85, 0, 0), 'leafd': ('#b9c6ae', .9, 0, 0), 'hose': ('#f0dcae', .8, 0, 0), 'brick': ('#b5573c', .85, 0, 0), 'brickd': ('#8f4230', .85, 0, 0),
    'stone': ('#b9b3a6', .85, 0, 0), 'paint': ('#ffffff', .35, 0, 0), 'paint2': ('#ffffff', .45, 0, 0), 'pane': ('#9fd4e8', .1, 0, 0),
}
NAMES = list(PAINT)
MATS = {}


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    for n, (c, r, m, g) in PAINT.items():
        q = bpy.data.materials.new(n)
        q.use_nodes = True
        b = q.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*lin(c), 1)
        b.inputs['Roughness'].default_value = r
        b.inputs['Metallic'].default_value = m
        if g:
            b.inputs['Emission Color'].default_value = (*lin(c), 1)
            b.inputs['Emission Strength'].default_value = g
        MATS[n] = q


def obj(bm, mat, bevel=0, seg=2, angle=35, sub=0, smooth=True):
    me = bpy.data.meshes.new('m')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('o', me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(MATS[mat])
    for p in me.polygons:
        p.use_smooth = smooth
    if not bevel and smooth:
        me.set_sharp_from_angle(angle=math.radians(angle))
    if sub:
        m = o.modifiers.new('s', 'SUBSURF')
        m.levels = m.render_levels = sub
    if bevel:
        ext = [max(v.co[i] for v in me.vertices) - min(v.co[i] for v in me.vertices) for i in range(3)]
        if min(ext) < .22 or max(ext) < .5:
            seg = 1  # nobody sees a second step on something this small
        m = o.modifiers.new('b', 'BEVEL')
        m.width, m.segments, m.limit_method, m.angle_limit = bevel, seg, 'ANGLE', math.radians(angle)
        m.harden_normals = True
    o['mat'] = mat
    return o


def xf(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    M = Matrix.Translation(loc) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
    if scale:
        M = M @ Matrix.Diagonal((*scale, 1))
    o.matrix_world = M
    return o


def box(w, d, h, loc=(0, 0, 0), mat='red', bevel=.06, seg=2, rot=(0, 0, 0), taper=None, sub=0):
    """w along x, d along y, h along z, centred. taper = (x, y) share the top keeps"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if taper and v.co.z > 0 else (1, 1)
        v.co = Vector((v.co.x * w * k[0], v.co.y * d * k[1], v.co.z * h))
    return xf(obj(bm, mat, min(bevel, w * .49, d * .49, h * .49), seg, 25), loc, rot)


def cyl(r, h, loc=(0, 0, 0), mat='steel', axis='z', n=20, r2=None, bevel=.03, seg=2, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
    ro = rot or {'z': (0, 0, 0), 'x': (0, 90, 0), 'y': (-90, 0, 0)}[axis]
    return xf(obj(bm, mat, min(bevel, h * .45, r * .45), seg, 40), loc, ro)


def ball(r, loc=(0, 0, 0), mat='white', scale=(1, 1, 1), n=3, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=n, radius=r)
    return xf(obj(bm, mat), loc, rot, scale)


def prism(pts, w, loc=(0, 0, 0), mat='red', bevel=.08, seg=3, axis='x', rot=(0, 0, 0), angle=12):
    """a side view (list of (y, z) for axis x, (x, y) for axis z), w thick"""
    bm = bmesh.new()
    V = []
    for s in (-.5, .5):
        V.append([bm.verts.new((s * w, a, b) if axis == 'x' else (a, b, s * w) if axis == 'z' else (a, s * w, b)) for a, b in pts])
    n = len(pts)
    bm.faces.new(V[0][::-1])
    bm.faces.new(V[1])
    for i in range(n):
        bm.faces.new((V[0][i], V[0][(i + 1) % n], V[1][(i + 1) % n], V[1][i]))
    return xf(obj(bm, mat, bevel, seg, angle), loc, rot)


def lathe(prof, loc=(0, 0, 0), mat='white', n=24, rot=(0, 0, 0), angle=40, bevel=0, scale=None):
    """prof = list of (radius, z), turned round z"""
    bm = bmesh.new()
    R = []
    for r, z in prof:
        R.append([bm.verts.new((0, 0, z))] if r < 1e-4 else [bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)])
    for a, b in zip(R, R[1:]):
        for i in range(n):
            j = (i + 1) % n
            f = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            f = [v for k, v in enumerate(f) if v not in f[:k]]
            if len(f) > 2:
                bm.faces.new(f)
    for q in (R[0], R[-1]):
        if len(q) > 2:
            bm.faces.new(q)
    return xf(obj(bm, mat, bevel, 2, angle), loc, rot, scale)


def tube(pts, r, mat='steel', n=8, closed=False, loc=(0, 0, 0), flat=1):
    """a round bar along points; flat < 1 squashes it in z"""
    P = [Vector(p) for p in pts]
    bm = bmesh.new()
    R = []
    m = len(P)
    up = Vector((0, 0, 1))
    for i, p in enumerate(P):
        a = P[(i - 1) % m] if closed or i else P[i]
        b = P[(i + 1) % m] if closed or i < m - 1 else P[i]
        t = (b - a).normalized()
        s = t.cross(up)
        s = s.normalized() if s.length > 1e-3 else Vector((1, 0, 0))
        u = s.cross(t)
        R.append([bm.verts.new(p + s * (r * math.cos(2 * math.pi * k / n)) + u * (r * flat * math.sin(2 * math.pi * k / n))) for k in range(n)])
    for i in range(m if closed else m - 1):
        a, b = R[i], R[(i + 1) % m]
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if not closed:
        bm.faces.new(R[0][::-1])
        bm.faces.new(R[-1])
    return xf(obj(bm, mat), loc)


def arc(cx, cy, r, a0, a1, n=10):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def text(s, size, loc, mat='white', rot=(0, 0, 0), depth=.02):
    c = bpy.data.curves.new('t', 'FONT')
    c.body, c.size, c.extrude, c.align_x, c.align_y = s, size, depth, 'CENTER', 'CENTER'
    c.resolution_u = 2
    c.offset = size * .03
    o = bpy.data.objects.new('t', c)
    bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    return xf(obj(bm, mat, smooth=False), loc, rot)


def cut(o, tool):
    """takes tool out of o"""
    m = o.modifiers.new('c', 'BOOLEAN')
    m.object, m.operation, m.solver = tool, 'DIFFERENCE', 'EXACT'
    mods = list(o.modifiers)
    o.modifiers.move(len(mods) - 1, 0)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    mw = o.matrix_world.copy()
    bpy.data.objects.remove(tool)
    n = bpy.data.objects.new('o', me)
    bpy.context.scene.collection.objects.link(n)
    n.matrix_world = mw
    n['mat'] = o['mat']
    bpy.data.objects.remove(o)
    return n


def mirror(f):
    """f(s) for both sides, s = -1 and 1"""
    return [q for s in (-1, 1) for q in (lambda r: r if isinstance(r, list) else [r])(f(s))]


def shape(o, fn):
    """moves every point of the finished mesh: fn(Vector) -> Vector, in world space"""
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    for v in me.vertices:
        v.co = fn(o.matrix_world @ v.co)
    n = bpy.data.objects.new('o', me)
    bpy.context.scene.collection.objects.link(n)
    n['mat'] = o['mat']
    bpy.data.objects.remove(o)
    return n


# ---------- out of Blender ----------
def dense(bm, size):
    """cuts long edges, so that soft shadows have points to live on"""
    for _ in range(4):
        e = [x for x in bm.edges if x.calc_length() > size]
        if not e:
            break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1, use_grid_fill=False)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])


def collect(parts, pivots, ground=True, rays=40, reach=1.6, ao=True, fine=.7):
    """-> {part: (verts [x, y, z, nx, ny, nz, mat, shade], tris)} in game axes (x, y up, z back), each part round its pivot"""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    raw = {}
    allv, allf = [], []
    for name, objs in parts.items():
        P = Vector(pivots.get(name, (0, 0, 0)))
        L = []
        for o in objs:
            ev = o.evaluated_get(dg)
            me = bpy.data.meshes.new_from_object(ev)
            me.transform(o.matrix_world)
            if o.matrix_world.determinant() < 0:
                me.flip_normals()
            bm = bmesh.new()
            bm.from_mesh(me)
            if fine and ao:
                dense(bm, fine)
            bmesh.ops.triangulate(bm, faces=bm.faces)
            bm.to_mesh(me)
            bm.free()
            # smooth, but hard where faces meet at more than 40 degrees
            if o['mat'] not in ('leaf', 'hair', 'green'):
                me.set_sharp_from_angle(angle=math.radians(42))
            k = len(allv)
            allv += [v.co + P * 0 for v in me.vertices]
            allf += [[k + i for i in t.vertices] for t in me.polygons]
            L.append((me, NAMES.index(o['mat'])))
        raw[name] = (L, P)
    tree = BVHTree.FromPolygons(allv, allf) if ao else None
    rnd = random.Random(4)
    dirs = []
    for i in range(rays):
        z = (i + .5) / rays
        a = i * 2.39996
        dirs.append(Vector((math.sqrt(1 - z) * math.cos(a), math.sqrt(1 - z) * math.sin(a), math.sqrt(z))))  # cosine weighted
    low = min(v.z for v in allv)
    out = {}
    for name, (L, P) in raw.items():
        V, T, seen, memo = [], [], {}, {}
        for me, m in L:
            cn = me.corner_normals
            for t in me.polygons:
                tri = []
                for li in t.loop_indices:
                    vi = me.loops[li].vertex_index
                    c, nn = me.vertices[vi].co, Vector(cn[li].vector)
                    key = (round(c.x, 4), round(c.y, 4), round(c.z, 4), round(nn.x, 2), round(nn.y, 2), round(nn.z, 2), m)
                    if key not in seen:
                        sh = 1
                        if ao:
                            q = nn.to_track_quat('Z', 'Y')
                            hit = 0
                            o = c + nn * .012
                            for d in dirs:
                                w = q @ d
                                h = tree.ray_cast(o, w, reach)
                                if h[0] is not None:
                                    hit += 1 - (h[3] / reach) ** 1 * .8
                                elif ground and w.z < 0 and (o.z - low) / -w.z < reach:
                                    hit += .75 * (1 - (o.z - low) / -w.z / reach)
                            sh = max(0, 1 - hit / rays)
                        p = c - P
                        seen[key] = len(V)
                        V.append((p.x, p.z, -p.y, nn.x, nn.z, -nn.y, m, sh))
                    tri.append(seen[key])
                T.append(tri)
        out[name] = (V, T)
    return out


def picture(path, objs=None, view=(38, -32), size=(700, 700), fit=None, samples=48, floor=True, bg='#8fb56a', transparent=False, lens=70, margin=1.12):
    """renders what is in the scene. view = (height angle, turn)"""
    s = bpy.context.scene
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in (objs or [o for o in s.objects if o.type == 'MESH']) for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    mid = (lo + hi) / 2
    tmp = []
    add = lambda d, n='x': (tmp.append(bpy.data.objects.new(n, d)), s.collection.objects.link(tmp[-1]), tmp[-1])[2]
    cam = bpy.data.cameras.new('c')
    cam.lens = lens
    co = add(cam)
    e, t = math.radians(view[0]), math.radians(view[1])
    d = Vector((math.sin(t) * math.cos(e), math.cos(t) * math.cos(e), math.sin(e)))
    co.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    R = co.rotation_euler.to_matrix().transposed()
    q = [R @ (p - mid) for p in pts]
    asp = size[0] / size[1]
    fx = 18 / lens * (1 if asp >= 1 else asp)
    fy = 18 / lens * (1 / asp if asp >= 1 else 1)
    dist = max(max(abs(p.x) / fx, abs(p.y) / fy) + p.z for p in q) * margin if fit is None else fit
    co.location = mid + d * dist
    s.camera = co
    sun = bpy.data.lights.new('s', 'SUN')
    sun.energy, sun.angle, sun.color = 4.2, .12, (1, .9, .74)
    so = add(sun)
    so.rotation_euler = (math.radians(42), math.radians(-28), math.radians(20) + t * 0 + math.pi)
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .76, 1, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .75
    if floor:
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, size=60)
        me = bpy.data.meshes.new('f')
        bm.to_mesh(me)
        fo = add(me)
        fo.location.z = lo.z - .005
        fm = bpy.data.materials.new('fl')
        fm.use_nodes = True
        fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lin(bg), 1)
        fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9
        me.materials.append(fm)
    s.render.engine = 'CYCLES'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.render.film_transparent = transparent
    s.render.resolution_x, s.render.resolution_y = size
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    s.render.filepath = path
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    bpy.ops.render.render(write_still=True)
    for o in tmp:
        bpy.data.objects.remove(o)


def moved(os, M):
    bpy.context.view_layer.update()
    for o in os:
        o.matrix_world = M @ o.matrix_world
    return os


def at(os, x=0, y=0, z=0, rz=0, s=1):
    return moved(os, Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Scale(s, 4))


def cloud(balls, mat='leaf', voxel=.12, smooth=6, keep=.4, flat=None):
    """balls [(x, y, z, r)] melted into one soft shape"""
    bm = bmesh.new()
    for x, y, z, r in balls:
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r, matrix=Matrix.Translation((x, y, z)))
    o = obj(bm, mat)
    m = o.modifiers.new('r', 'REMESH')
    m.mode, m.voxel_size, m.use_smooth_shade = 'VOXEL', voxel, True
    m = o.modifiers.new('s', 'SMOOTH')
    m.factor, m.iterations = .5, smooth
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = keep
    return shape(o, lambda v: v)

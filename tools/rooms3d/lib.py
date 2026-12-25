"""Shared modelling kit for WallMuse's 3D rooms. Metres; the art wall is the plane y=0, the room is y<0, z is up."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler, noise

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(7)

def link(o):
    bpy.context.scene.collection.objects.link(o); return o

def rgb(h, a=1):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple((v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4) for v in c) + (a,)

# ---------- materials ----------
class NT:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True
        s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.n('ShaderNodeOutputMaterial')
    def n(s, k, **kw):
        x = s.t.nodes.new(k)
        for a, v in kw.items():
            if a.startswith('i_'):
                x.inputs[a[2:].replace('_', ' ')].default_value = v
            else: setattr(x, a, v)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def pbr(s, **kw):
        p = s.n('ShaderNodeBsdfPrincipled')
        for k, v in kw.items(): p.inputs[k.replace('_', ' ')].default_value = v
        s.l(p.outputs[0], s.out.inputs[0]); s.p = p; return p
    def coord(s, scale=(1, 1, 1), kind='Object', offset=None):
        c = s.n('ShaderNodeTexCoord'); m = s.n('ShaderNodeMapping'); m.inputs['Scale'].default_value = scale
        src = c.outputs[kind]
        if offset is not None:
            a = s.n('ShaderNodeVectorMath', operation='ADD'); s.l(src, a.inputs[0]); s.l(offset, a.inputs[1]); src = a.outputs[0]
        s.l(src, m.inputs[0]); return m.outputs[0]
    def noise(s, vec, scale=5, detail=6, rough=.55, dist=0):
        x = s.n('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail
        x.inputs['Roughness'].default_value = rough; x.inputs['Distortion'].default_value = dist; s.l(vec, x.inputs['Vector']); return x.outputs[0]
    def ramp(s, fac, stops):
        r = s.n('ShaderNodeValToRGB'); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for el, (p, c) in zip(e, stops): el.position = p; el.color = c if len(c) == 4 else (*c, 1)
        s.l(fac, r.inputs[0]); return r.outputs[0]
    def mix(s, a, b, fac, mode='MIX'):
        x = s.n('ShaderNodeMix', data_type='RGBA', blend_type=mode)
        for v, i in ((fac, 0), (a, 6), (b, 7)):
            if hasattr(v, 'links'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[2]
    def bump(s, h, strength=.3, dist=.002, prev=None):
        b = s.n('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
        s.l(h, b.inputs['Height'])
        if prev: s.l(prev, b.inputs['Normal'])
        return b.outputs[0]

def plaster(name, col, mottled=.04, bump=.25):
    t = NT(name); p = t.pbr(Roughness=.92)
    v = t.coord(); c = rgb(col)
    n = t.noise(v, 1.1, 5, .6, .4)
    d = tuple(x*(1-mottled*2.2) for x in c[:3]); b = tuple(min(1, x*(1+mottled)) for x in c[:3])
    t.l(t.ramp(n, [(.3, d), (.7, b)]), p.inputs['Base Color'])
    b1 = t.bump(t.noise(v, 9, 8, .62, .6), bump, .006)
    t.l(t.bump(t.noise(v, 190, 3), bump*.5, .0009, b1), p.inputs['Normal'])
    return t.m

def wood(name, dark, light, axis='X', rough=.45, scale=1, per_island=False):
    """Long grain running along the given axis, with pores and growth-ring streaks."""
    t = NT(name); p = t.pbr(Roughness=rough)
    def ax(l, c): return {'X': (l, c, c), 'Y': (c, l, c), 'Z': (c, c, l)}[axis]
    off = None
    if per_island:
        g = t.n('ShaderNodeNewGeometry'); m = t.n('ShaderNodeVectorMath', operation='SCALE'); m.inputs[3].default_value = 1
        cx = t.n('ShaderNodeCombineXYZ'); mu = []
        for i, k in enumerate((37., 91., 53.)):
            q = t.n('ShaderNodeMath', operation='MULTIPLY'); q.inputs[1].default_value = k; t.l(g.outputs['Random Per Island'], q.inputs[0]); t.l(q.outputs[0], cx.inputs[i])
        off = cx.outputs[0]; isl = g.outputs['Random Per Island']
    big = t.noise(t.coord(tuple(scale*x for x in ax(.55, 7)), offset=off), 1.6, 3, .5, 1.1)
    w = t.n('ShaderNodeMath', operation='MULTIPLY'); w.inputs[1].default_value = 6; t.l(big, w.inputs[0])
    fr = t.n('ShaderNodeMath', operation='PINGPONG'); fr.inputs[1].default_value = 1; t.l(w.outputs[0], fr.inputs[0])
    fine = t.noise(t.coord(tuple(scale*x for x in ax(3, 130)), offset=off), 1.5, 5, .65)
    d, l = rgb(dark), rgb(light)
    mid = tuple((a+b)/2 for a, b in zip(d, l))
    soft = tuple(.72*a+.28*b for a, b in zip(l, d)); base = t.ramp(fr.outputs[0], [(0, soft), (.55, l), (1, tuple(.55*a+.45*b for a, b in zip(l, d)))])
    fcol = t.ramp(fine, [(.34, (.58, .55, .52, 1)), (.58, (1, 1, 1, 1))])
    c = t.mix(base, fcol, .55, 'MULTIPLY')
    if per_island:
        c = t.mix(c, t.ramp(isl, [(0, (.74, .72, .7, 1)), (1, (1.0, 1.0, 1.0, 1))]), 1.0, 'MULTIPLY')
    hs = t.n('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = .74; hs.inputs['Value'].default_value = 1.08; t.l(c, hs.inputs['Color']); c = hs.outputs[0]
    t.l(c, p.inputs['Base Color'])
    t.l(t.ramp(fine, [(.3, (rough+.2,)*3), (.7, (rough,)*3)]), p.inputs['Roughness'])
    t.l(t.bump(fine, .25, .0006), p.inputs['Normal'])
    return t.m

def fabric(name, col, kind='linen', var=.12):
    t = NT(name); p = t.pbr(Roughness=.95); p.inputs['Sheen Weight'].default_value = .25; p.inputs['Sheen Roughness'].default_value = .5
    v = t.coord(); c = rgb(col)
    if kind == 'boucle':
        x = t.n('ShaderNodeTexVoronoi', feature='SMOOTH_F1'); x.inputs['Scale'].default_value = 230; x.inputs['Smoothness'].default_value = .4
        dv = t.n('ShaderNodeVectorMath', operation='ADD'); nn = t.n('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 70; t.l(v, nn.inputs['Vector'])
        sc = t.n('ShaderNodeVectorMath', operation='SCALE'); sc.inputs[3].default_value = .02; t.l(nn.outputs[1], sc.inputs[0]); t.l(v, dv.inputs[0]); t.l(sc.outputs[0], dv.inputs[1]); t.l(dv.outputs[0], x.inputs['Vector'])
        inv = t.n('ShaderNodeMath', operation='SUBTRACT'); inv.inputs[0].default_value = 1; t.l(x.outputs[0], inv.inputs[1])
        h = inv.outputs[0]
        col2 = t.ramp(h, [(.35, tuple(a*.78 for a in c[:3])), (.85, c)])
        t.l(col2, p.inputs['Base Color']); t.l(t.bump(h, .75, .004), p.inputs['Normal'])
    else:
        a = t.noise(t.coord((900, 45, 45)), 1, 3); b = t.noise(t.coord((45, 45, 900)), 1, 3); d = t.noise(t.coord((45, 900, 45)), 1, 3)
        s1 = t.n('ShaderNodeMath', operation='ADD'); s2 = t.n('ShaderNodeMath', operation='ADD')
        t.l(a, s1.inputs[0]); t.l(b, s1.inputs[1]); t.l(s1.outputs[0], s2.inputs[0]); t.l(d, s2.inputs[1])
        q = t.n('ShaderNodeMath', operation='DIVIDE'); q.inputs[1].default_value = 3; t.l(s2.outputs[0], q.inputs[0])
        t.l(t.ramp(q.outputs[0], [(.36, tuple(x*(1-var*2.4) for x in c[:3])), (.62, tuple(min(1, x*(1+var*.5)) for x in c[:3]))]), p.inputs['Base Color'])
        t.l(t.bump(q.outputs[0], .55, .0016), p.inputs['Normal'])
    return t.m

def simple(name, col, rough=.5, metal=0, bump=0, bscale=60, coat=0, speckle=0):
    t = NT(name); p = t.pbr(Roughness=rough, Metallic=metal); p.inputs['Coat Weight'].default_value = coat
    c = rgb(col); p.inputs['Base Color'].default_value = c
    if bump: t.l(t.bump(t.noise(t.coord(), bscale, 6, .65), bump, .004), p.inputs['Normal'])
    if speckle:
        t.l(t.ramp(t.noise(t.coord(), 260, 2), [(.34, tuple(x*(1-speckle) for x in c[:3])), (.42, c)]), p.inputs['Base Color'])
    return t.m

def travertine(name, col='#d9cbb5'):
    t = NT(name); p = t.pbr(Roughness=.55); c = rgb(col)
    n = t.noise(t.coord((.7, .7, 6)), 3, 8, .62, .7)
    holes = t.noise(t.coord((14, 14, 60)), 1.6, 4, .6)
    b = t.ramp(n, [(.3, tuple(x*.68 for x in c[:3])), (.5, c), (.72, tuple(min(1, x*1.12) for x in c[:3]))])
    hm = t.ramp(holes, [(.29, (0, 0, 0, 1)), (.35, (1, 1, 1, 1))])
    t.l(t.mix(b, t.mix((.45, .36, .27, 1), (1, 1, 1, 1), hm), .8, 'MULTIPLY'), p.inputs['Base Color'])
    t.l(t.bump(hm, .6, .003), p.inputs['Normal']); return t.m

def translucent(name, col, amt=.5, weave=True):
    t = NT(name); d = t.n('ShaderNodeBsdfDiffuse'); r = t.n('ShaderNodeBsdfTranslucent'); m = t.n('ShaderNodeMixShader'); m.inputs[0].default_value = amt
    c = rgb(col); d.inputs[0].default_value = c; r.inputs[0].default_value = c
    if weave:
        b = t.bump(t.noise(t.coord((60, 60, 700)), 1, 3), .4, .001); t.l(b, d.inputs['Normal'])
    t.l(d.outputs[0], m.inputs[1]); t.l(r.outputs[0], m.inputs[2]); t.l(m.outputs[0], t.out.inputs[0]); return t.m

def leafmat(name, c1, c2, trans=.35):
    t = NT(name); p = t.pbr(Roughness=.45); oi = t.n('ShaderNodeNewGeometry')
    col = t.ramp(oi.outputs['Random Per Island'], [(0, rgb(c1)), (1, rgb(c2))]); t.l(col, p.inputs['Base Color'])
    tr = t.n('ShaderNodeBsdfTranslucent'); t.l(col, tr.inputs[0]); m = t.n('ShaderNodeMixShader'); m.inputs[0].default_value = trans
    t.l(p.outputs[0], m.inputs[1]); t.l(tr.outputs[0], m.inputs[2]); t.l(m.outputs[0], t.out.inputs[0]); return t.m

def glass(name, col='#ffffff', rough=0):
    t = NT(name); p = t.pbr(Roughness=rough, IOR=1.45); p.inputs['Transmission Weight'].default_value = 1; p.inputs['Base Color'].default_value = rgb(col); return t.m

def emit(name, col, s):
    t = NT(name); e = t.n('ShaderNodeEmission'); e.inputs[0].default_value = rgb(col); e.inputs[1].default_value = s; t.l(e.outputs[0], t.out.inputs[0]); return t.m

# ---------- meshes ----------
def obj(name, bm, mat=None, smooth=True, loc=(0, 0, 0), rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smooth: me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    o = link(bpy.data.objects.new(name, me)); o.location = loc; o.rotation_euler = rot
    if mat: me.materials.append(mat)
    return o

def box(name, size, loc, mat, bevel=.004, seg=3, rot=(0, 0, 0)):
    """loc is the centre of the box."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size)*.45), segments=seg, affect='EDGES', profile=.5)
    o = obj(name, bm, mat, True, loc, rot); wn(o); return o

def wn(o):
    m = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.keep_sharp = True

def cyl(name, r, h, loc, mat, bevel=.004, r2=None, seg=96, rot=(0, 0, 0)):
    """loc is the centre of the base."""
    r2 = r if r2 is None else r2; b = min(bevel, h*.4, r*.4, r2*.4)
    pr = [(0, 0)] + [(r-b+b*math.sin(a), b-b*math.cos(a)) for a in [i*math.pi/8 for i in range(5)]] + [(r2-b+b*math.cos(a), h-b+b*math.sin(a)) for a in [i*math.pi/8 for i in range(5)]] + [(0, h)]
    return lathe(name, pr, loc, mat, seg, rot)

def lathe(name, prof, loc, mat, seg=96, rot=(0, 0, 0), sub=0):
    bm = bmesh.new(); rings = []
    for r, z in prof:
        rings.append([bm.verts.new((0, 0, z))] if r < 1e-6 else [bm.verts.new((r*math.cos(2*math.pi*i/seg), r*math.sin(2*math.pi*i/seg), z)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i+1) % seg
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj(name, bm, mat, True, loc, rot)
    if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub
    else: wn(o)
    return o

def smooth_prof(pts, n=8):
    """Catmull-Rom through profile points."""
    out = []; P = [pts[0]]+list(pts)+[pts[-1]]
    for i in range(1, len(P)-2):
        for k in range(n):
            t = k/n; q = []
            for d in (0, 1):
                a, b, c, e = P[i-1][d], P[i][d], P[i+1][d], P[i+2][d]
                q.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-e)*t*t+(3*b-a-3*c+e)*t**3))
            out.append((max(0, q[0]), q[1]))
    out.append(pts[-1]); return out

def vase(name, outer, loc, mat, wall=.006):
    """outer: profile bottom to top; the vase is made hollow."""
    o = smooth_prof(outer); inner = [(max(0, r-wall), max(z, outer[0][1]+wall)) for r, z in reversed(o)]
    return lathe(name, [(0, outer[0][1])]+o+inner+[(0, outer[0][1]+wall)], loc, mat)

def tube(name, pts, r, mat, loc=(0, 0, 0), taper=None, cyclic=False, smooth=True):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 6; cu.use_fill_caps = True; cu.resolution_u = 10
    s = cu.splines.new('BEZIER' if smooth else 'POLY')
    P = s.bezier_points if smooth else s.points; P.add(len(pts)-1)
    for i, (p, q) in enumerate(zip(P, pts)):
        if smooth: p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
        else: p.co = (*q, 1)
        if taper: p.radius = 1+(taper-1)*i/max(1, len(pts)-1)
    s.use_cyclic_u = cyclic
    o = link(bpy.data.objects.new(name, cu)); o.location = loc; cu.materials.append(mat); return o

def rounded(name, size, loc, mat, r=.05, n=14, soft=.006, seed=0, crown=0, rot=(0, 0, 0)):
    """A soft upholstered block: rounded box with gentle unevenness; crown puffs the top."""
    sx, sy, sz = [s/2 for s in size]; bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=n*2, use_grid_fill=True)
    for v in bm.verts:
        p = Vector((v.co.x*sx, v.co.y*sy, v.co.z*sz)); 
        q = Vector((max(-sx+r, min(sx-r, p.x)), max(-sy+r, min(sy-r, p.y)), max(-sz+r, min(sz-r, p.z)))); d = p-q
        if d.length > 1e-9: p = q+d.normalized()*r
        u, w = p.x/sx, p.y/sy
        if crown and p.z > 0: p.z += crown*(1-u*u)*(1-w*w)*(p.z/sz)
        e = noise.noise(p*3.2+Vector((seed*7.3, seed*3.1, 0)))*soft + noise.noise(p*11+Vector((seed, 0, seed)))*soft*.35
        v.co = p + (p-Vector((0, 0, 0))).normalized()*e
    o = obj(name, bm, mat, True, loc, rot); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1; return o

def freeze(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = me; return o

def cushion(name, w, h, t, mat, loc=(0, 0, 0), rot=(0, 0, 0), seed=0, puff=3.6, shrink=-.1, frames=34, res=.0165):
    """A real sewn cushion: a flat case inflated with a cloth simulation. Lies in XZ, thickness along Y."""
    bm = bmesh.new(); nx, nz = max(8, round(w/res)), max(8, round(h/res)); rnd = random.Random(seed)
    def side(y):
        return [[bm.verts.new(((i/nx-.5)*w, y*t*.12, (j/nz-.5)*h)) for i in range(nx+1)] for j in range(nz+1)]
    F, B = side(-1), side(1)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((F[j][i], F[j][i+1], F[j+1][i+1], F[j+1][i])); bm.faces.new((B[j][i], B[j+1][i], B[j+1][i+1], B[j][i+1]))
    ring = lambda G: [G[0][i] for i in range(nx+1)]+[G[j][nx] for j in range(1, nz+1)]+[G[nz][i] for i in range(nx-1, -1, -1)]+[G[j][0] for j in range(nz-1, 0, -1)]
    a, b = ring(F), ring(B)
    for i in range(len(a)):
        k = (i+1) % len(a); bm.faces.new((a[k], a[i], b[i], b[k]))
    for v in bm.verts: v.co.y += rnd.uniform(-1, 1)*.0012
    o = obj(name, bm, mat); m = o.modifiers.new('c', 'CLOTH'); s = m.settings
    s.quality = 6; s.mass = .25; s.use_pressure = True; s.uniform_pressure_force = puff; s.shrink_min = shrink; s.shrink_max = shrink
    s.tension_stiffness = s.compression_stiffness = 14; s.shear_stiffness = 5; s.bending_stiffness = .12; s.effector_weights.gravity = 0; s.air_damping = 3
    m.collision_settings.use_collision = False
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames+1
    sc = bpy.context.scene
    for f in range(1, frames+1): sc.frame_set(f); bpy.context.view_layer.update()
    freeze(o); sc.frame_set(1)
    # exact thickness
    ys = [v.co.y for v in o.data.vertices]; k = t/max(1e-6, max(ys)-min(ys)); cy = (max(ys)+min(ys))/2
    for v in o.data.vertices: v.co.y = (v.co.y-cy)*k
    o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons))
    x = o.modifiers.new('s', 'SUBSURF'); x.levels = x.render_levels = 1
    o.location = loc; o.rotation_euler = rot; return o

def drape(name, w, l, centre, mat, colliders, rot=0, seed=0, res=.03, frames=60, thick=.008, bend=.6, grow=0.):
    """A blanket or duvet dropped on the given objects."""
    bm = bmesh.new(); nx, ny = round(w/res), round(l/res); rnd = random.Random(seed)
    G = [[bm.verts.new(((i/nx-.5)*w, (j/ny-.5)*l, noise.noise(Vector((i*res*2.3+seed, j*res*2.3, 0)))*.03)) for i in range(nx+1)] for j in range(ny+1)]
    for j in range(ny):
        for i in range(nx): bm.faces.new((G[j][i], G[j][i+1], G[j+1][i+1], G[j+1][i]))
    o = obj(name, bm, mat, True, centre, (0, 0, rot)); cs = []
    for c in colliders:
        k = c.modifiers.new('col', 'COLLISION'); c.collision.thickness_outer = .006; c.collision.cloth_friction = 25; cs.append((c, k))
    m = o.modifiers.new('c', 'CLOTH'); s = m.settings; s.quality = 8; s.mass = .35; s.shrink_min = -grow; s.shrink_max = -grow; s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 8; s.bending_stiffness = bend; s.air_damping = 1.5
    m.collision_settings.distance_min = .006; m.collision_settings.collision_quality = 3; m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .006
    m.point_cache.frame_end = frames+1; sc = bpy.context.scene
    for f in range(1, frames+1): sc.frame_set(f); bpy.context.view_layer.update()
    freeze(o); sc.frame_set(1)
    for c, k in cs: c.modifiers.remove(k)
    o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons))
    if thick: x = o.modifiers.new('t', 'SOLIDIFY'); x.thickness = thick; x.offset = 1
    x = o.modifiers.new('s', 'SUBSURF'); x.levels = x.render_levels = 1; return o

def curtain(name, w, h, loc, mat, folds=9, depth=.05, seed=0, rot=0):
    bm = bmesh.new(); nx, nz = folds*16, 40; rnd = random.Random(seed); ph = [rnd.uniform(-.5, .5) for _ in range(folds+2)]
    G = []
    for j in range(nz+1):
        z = j/nz; row = []
        for i in range(nx+1):
            u = i/nx; f = u*folds; k = int(f); jit = ph[k]*(1-(f-k))+ph[min(k+1, folds)]*(f-k)
            am = depth*(.75+.35*jit)*(1-.25*z)
            row.append(bm.verts.new(((u-.5)*w+.012*math.sin(f*2*math.pi*2+jit*3)*(1-z*.5), am*math.sin(f*2*math.pi+jit*1.2+.25*math.sin(z*3+k)), z*h)))
        G.append(row)
    for j in range(nz):
        for i in range(nx): bm.faces.new((G[j][i], G[j][i+1], G[j+1][i+1], G[j+1][i]))
    o = obj(name, bm, mat, True, loc, (0, 0, rot)); return o

def planks(x0, x1, y0, y1, mat, w=.18, l=1.9, gap=.0012):
    """Oak boards as separate pieces, so each one gets its own grain and tone."""
    bm = bmesh.new(); rnd = random.Random(3)
    def board(cx, cy, L, W):
        r = bmesh.ops.create_cube(bm, size=1)['verts']
        bmesh.ops.scale(bm, vec=(L-gap, W-gap, .02), verts=r)
        bmesh.ops.translate(bm, vec=(cx, cy, -.01+rnd.uniform(-.0002, .0002)), verts=r)
    y = y0; 
    while y < y1:
        x = x0-rnd.uniform(0, l)
        while x < x1:
            L = l*rnd.uniform(.75, 1.15); board(x+L/2, y+w/2, L, w); x += L
        y += w
    box('underfloor', (x1-x0, y1-y0, .02), ((x0+x1)/2, (y0+y1)/2, -.04), simple('gap', '#2a1d13', .9), 0)
    o = obj('floor', bm, mat, False); m = o.modifiers.new('b', 'BEVEL'); m.width = .0012; m.segments = 2; return o

def rug(name, w, d, loc, mat, h=.018, strands=140000, length=.009, round_=False, seed=1):
    bm = bmesh.new()
    if round_: 
        R = [[bm.verts.new((w/2*k/30*math.cos(a*math.pi/64), w/2*k/30*math.sin(a*math.pi/64), 0)) for a in range(128)] for k in range(1, 31)]; bm.faces.new(R[0])
        for A, B in zip(R, R[1:]):
            for i in range(128): bm.faces.new((A[i], B[i], B[(i+1) % 128], A[(i+1) % 128]))
    else: bmesh.ops.create_grid(bm, x_segments=60, y_segments=60, size=.5); bmesh.ops.scale(bm, vec=(w, d, 1), verts=bm.verts)
    o = obj(name, bm, mat, True, (loc[0], loc[1], h*.4)); 
    if strands:
        bpy.context.view_layer.objects.active = o
        ps = o.modifiers.new('pile', 'PARTICLE_SYSTEM').particle_system; s = ps.settings; s.type = 'HAIR'; s.count = strands; s.hair_length = length; s.hair_step = 3
        s.brownian_factor = .0025; s.root_radius = .22; s.tip_radius = .12; s.radius_scale = .008; s.child_type = 'SIMPLE'; s.rendered_child_count = 6; s.child_radius = .009; s.roughness_2 = .003
        ps.seed = seed; s.use_advanced_hair = True
    return o

def branch(name, base, direction, length, stem, leaf, rnd, leaf_len=.05, leaf_w=.018, density=26, curve=.35, depth=2, r=.003, droop=0., pair=False):
    """A stem with side twigs and folded leaves."""
    lb = bmesh.new(); stems = []
    def leafat(p, d, s):
        d = d.normalized(); up = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.2, 1.2))); side = d.cross(up); side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0)); nrm = side.cross(d)
        L, W = leaf_len*s, leaf_w*s; rows = 7; mid = []; le = []; ri = []
        bend = rnd.uniform(-.25, .5)
        for i in range(rows+1):
            t = i/rows; wd = W*math.sin(math.pi*min(1, t*.96+.02))**.75*(1-.25*t); c = p+d*L*t-nrm*bend*L*t*t
            mid.append(lb.verts.new(c)); le.append(lb.verts.new(c+side*wd/2+nrm*wd*.16)); ri.append(lb.verts.new(c-side*wd/2+nrm*wd*.16))
        for i in range(rows):
            lb.faces.new((mid[i], mid[i+1], le[i+1], le[i])); lb.faces.new((mid[i], ri[i], ri[i+1], mid[i+1]))
    def grow(p, d, L, r, lev):
        n = max(5, int(L/.03)); pts = [p.copy()]; d = d.normalized(); ax = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.4, .4)))
        for i in range(n):
            d = (d+ax*curve*(1/n)+Vector([rnd.uniform(-1, 1) for _ in range(3)])*.05-Vector((0, 0, droop/n))).normalized(); p = p+d*L/n; pts.append(p.copy()); t = i/n
            if lev > 0 and t > .22 and rnd.random() < 3.6/n*1.6:
                s = Vector([rnd.uniform(-1, 1) for _ in range(3)]); grow(p, d*.8+s*.6, L*rnd.uniform(.3, .55)*(1.1-t*.5), r*.6, lev-1)
            if (lev < depth or t > .3) and leaf:
                for _ in range(2 if pair else 1):
                    if rnd.random() < density*L/n: leafat(p, d*.6+Vector([rnd.uniform(-1, 1) for _ in range(3)])*.8, rnd.uniform(.6, 1.15))
        if leaf: leafat(p, d, .9)
        stems.append(tube(name+'_s', pts, r, stem, taper=.35, smooth=False))
    grow(Vector(base), Vector(direction), length, r, depth)
    if leaf: return obj(name+'_l', lb, leaf)
    lb.free()

def book(name, w, d, h, loc, cover, rot=0):
    pm = bpy.data.materials.get('paper') or simple('paper', '#e9e2d3', .9, bump=.3, bscale=300)
    x, y, z = loc; e = Euler((0, 0, rot))
    def at(p): return tuple((Matrix.Rotation(rot, 3, 'Z') @ Vector(p))+Vector(loc))
    box(name+'p', (w-.008, d-.008, h-.006), at((.002, .0, h/2)), pm, .0005, 1, e)
    for zz in (.0015, h-.0015): box(name+'c', (w, d, .003), at((0, 0, zz)), cover, .001, 2, e)
    box(name+'s', (w, .003, h), at((0, -d/2, h/2)), cover, .0012, 2, e)

# ---------- light and camera ----------
def shell(wallmat, x0, x1, depth, h, ceil=True, skirting=True, window=None, right=False, othermat=None):
    """The art wall plus floor-to-ceiling returns outside the picture. window = list of (y0,y1,z0,z1) openings in the left wall."""
    m2 = othermat or simple('other', '#e8e4dc', .9)
    w = box('WALL', (x1-x0, .1, h), ((x0+x1)/2, .05, h/2), wallmat, 0)
    if skirting: box('skirting', (x1-x0, .014, .09), ((x0+x1)/2, -.007, .045), simple('skirt', '#efece6', .45), .003)
    if ceil: box('ceiling', (x1-x0, depth, .1), ((x0+x1)/2, -depth/2, h+.05), m2, 0)
    def sidewall(x):
        if window and x == x0:
            ops = sorted(window); y = 0.; t = .16
            for a, b, z0, z1 in ops:   # a,b = distance from the art wall
                box('lw', (t, a-y, h), (x-t/2, -(y+a)/2, h/2), m2, 0)
                box('lw', (t, b-a, z0), (x-t/2, -(a+b)/2, z0/2), m2, 0); box('lw', (t, b-a, h-z1), (x-t/2, -(a+b)/2, (h+z1)/2), m2, 0); y = b
            box('lw', (t, depth-y, h), (x-t/2, -(y+depth)/2, h/2), m2, 0)
        else: box('sw', (.1, depth, h), (x+(.05 if x > 0 else -.05), -depth/2, h/2), m2, 0)
    sidewall(x0)
    if right: sidewall(x1)
    return w

def mullions(x, y0, y1, z0, z1, nv, nh, mat, t=.035):
    for i in range(nv+1): y = y0+(y1-y0)*i/nv; box('mul', (.05, t, z1-z0), (x, -y, (z0+z1)/2), mat, .003)
    for i in range(nh+1): z = z0+(z1-z0)*i/nh; box('mul', (.05, y1-y0, t), (x, -(y0+y1)/2, z), mat, .003)

def sun(to, frm, strength=4, angle=.6, col=(1, .86, .7)):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = strength; l.angle = math.radians(angle); l.color = col
    o = link(bpy.data.objects.new('sun', l)); o.rotation_euler = (Vector(to)-Vector(frm)).to_track_quat('-Z', 'Y').to_euler(); return o

def area(loc, to, size, power, col=(1, 1, 1), sy=None):
    l = bpy.data.lights.new('area', 'AREA'); l.energy = power; l.color = col; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = link(bpy.data.objects.new('area', l)); o.location = loc; o.rotation_euler = (Vector(to)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o

def point(loc, power, col=(1, .72, .45), r=.03):
    l = bpy.data.lights.new('pt', 'POINT'); l.energy = power; l.color = col; l.shadow_soft_size = r; o = link(bpy.data.objects.new('pt', l)); o.location = loc; return o

def world(col=(.8, .88, 1), s=.6):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background'] if 'Background' in w.node_tree.nodes else w.node_tree.nodes.new('ShaderNodeBackground')
    b.inputs[0].default_value = (*col, 1); b.inputs[1].default_value = s

def straight_cam(cx, z0, width, aspect, dist=4.2, eye=1.3):
    """Camera square to the wall showing cx +- width/2 and z0 .. z0 + width/aspect at the wall."""
    c = bpy.data.cameras.new('straight'); c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36*dist/width
    height = width/aspect; c.shift_y = (z0+height/2-eye)/width; o = link(bpy.data.objects.new('straight', c)); o.location = (cx, -dist, eye); o.rotation_euler = (math.pi/2, 0, 0); return o

def angled_cam(loc, target, lens, shift_y=0.):
    """Level camera (verticals stay vertical) turned towards the target."""
    c = bpy.data.cameras.new('angled'); c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = lens; c.shift_y = shift_y
    o = link(bpy.data.objects.new('angled', c)); o.location = loc; d = Vector((target[0]-loc[0], target[1]-loc[1], 0)); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return o

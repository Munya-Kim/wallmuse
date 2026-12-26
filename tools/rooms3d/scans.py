"""Scanned materials and models from Poly Haven (CC0). Run fetch_assets.py first; they are too big to keep in the repo."""
import os
from lib import *
ASSETS = os.environ.get('ASSETS', '/tmp/assets')

def scan(name, id, size, tint=None, axis='Z', rough=None, bump=.4, depth=.002, contrast=1., per_island=False, sheen=0., value=1.):
    """A photographed surface wrapped at real size. size = metres one picture covers; tint keeps the detail and swaps the colour;
    axis = the direction the picture's vertical (wood grain) runs along."""
    t = NT(name); p = t.pbr(Roughness=.8); off = None
    if per_island:
        g = t.n('ShaderNodeNewGeometry'); cx = t.n('ShaderNodeCombineXYZ')
        for i, k in enumerate((37.1, 91.7, 53.3)):
            q = t.n('ShaderNodeMath', operation='MULTIPLY'); q.inputs[1].default_value = k; t.l(g.outputs['Random Per Island'], q.inputs[0]); t.l(q.outputs[0], cx.inputs[i])
        off = cx.outputs[0]
    v = t.coord((1/size,)*3, offset=off)
    if axis == 'X':   # box projection already runs the grain along x on tops and floors; only faces that look into the room need turning
        m = t.n('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, math.pi/2, 0); t.l(v, m.inputs[0]); c = t.n('ShaderNodeTexCoord'); sp = t.n('ShaderNodeSeparateXYZ'); t.l(c.outputs['Normal'], sp.inputs[0])
        a = t.n('ShaderNodeMath', operation='ABSOLUTE'); t.l(sp.outputs[1], a.inputs[0]); q = t.n('ShaderNodeMath', operation='GREATER_THAN'); q.inputs[1].default_value = .7; t.l(a.outputs[0], q.inputs[0])
        x = t.n('ShaderNodeMix', data_type='VECTOR'); t.l(q.outputs[0], x.inputs[0]); t.l(v, x.inputs[4]); t.l(m.outputs[0], x.inputs[5]); v = x.outputs[1]
    def tex(f, data):
        im = bpy.data.images.load(f'{ASSETS}/{id}/{f}.jpg', check_existing=True)
        if data: im.colorspace_settings.name = 'Non-Color'
        x = t.n('ShaderNodeTexImage', image=im, projection='BOX', projection_blend=.25); t.l(v, x.inputs[0]); return x, im
    d, im = tex('Diffuse', False); col = d.outputs[0]
    if tint:
        import numpy as np
        px = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(px); lum = px.reshape(-1, 4)[::97, :3] @ np.array((.2126, .7152, .0722)); lin = np.where(lum <= .04045, lum/12.92, ((lum+.055)/1.055)**2.4).mean()
        bw = t.n('ShaderNodeRGBToBW'); t.l(col, bw.inputs[0]); q = t.n('ShaderNodeMath', operation='DIVIDE'); q.inputs[1].default_value = float(lin); t.l(bw.outputs[0], q.inputs[0])
        pw = t.n('ShaderNodeMath', operation='POWER'); pw.inputs[1].default_value = contrast; t.l(q.outputs[0], pw.inputs[0])
        s = t.n('ShaderNodeVectorMath', operation='SCALE'); s.inputs[0].default_value = rgb(tint)[:3]; t.l(pw.outputs[0], s.inputs[3]); col = s.outputs[0]
    if value != 1: h = t.n('ShaderNodeHueSaturation'); h.inputs['Value'].default_value = value; h.inputs['Saturation'].default_value = .85; t.l(col, h.inputs['Color']); col = h.outputs[0]
    if per_island: col = t.mix(col, t.ramp(g.outputs['Random Per Island'], [(0, (.78, .76, .74, 1)), (1, (1.06, 1.05, 1.03, 1))]), 1., 'MULTIPLY')
    t.l(col, p.inputs['Base Color'])
    if rough is None: t.l(tex('Rough', True)[0].outputs[0], p.inputs['Roughness'])
    else: p.inputs['Roughness'].default_value = rough
    if bump: t.l(t.bump(tex('Displacement', True)[0].outputs[0], bump, depth), p.inputs['Normal'])
    p.inputs['Sheen Weight'].default_value = sheen; return t.m

def place(id, loc, rot=0, scale=1, only=None, mats=None):
    """Drops a scanned model with its footprint centred on loc and its lowest point at loc's height. only = part of the object names."""
    with bpy.data.libraries.load(f'{ASSETS}/{id}/{id}.blend') as (a, b): b.objects = [n for n in a.objects if not only or n.endswith(only)]
    obs = [o for o in b.objects if o and o.type == 'MESH']
    for o in obs: link(o); o.parent = None
    bpy.context.view_layer.update()
    ps = [o.matrix_world @ Vector(c) for o in obs for c in o.bound_box]; lo, hi = [Vector(f(q[j] for q in ps) for j in range(3)) for f in (min, max)]
    M = Matrix.Translation(loc) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Scale(scale, 4) @ Matrix.Translation((-(lo.x+hi.x)/2, -(lo.y+hi.y)/2, -lo.z))
    for o in obs:
        o.matrix_world = M @ o.matrix_world
        if mats: o.data.materials.clear(); o.data.materials.append(mats)
    print(id, [round(v*scale, 2) for v in hi-lo]); return obs

def pad(name, size, loc, mat, rot=(0, 0, 0), seed=0, puff=2.2, grow=.03, res=.022, piping=True, frames=30, sag=0.):
    """An upholstered cushion: a sewn box cover, slightly too big, filled by a cloth simulation, with piped seams."""
    bm = bmesh.new(); n = [max(3, round(s/res)) for s in size]; vs = {}; rnd = random.Random(seed)
    def V(i, j, k):
        if (i, j, k) not in vs: vs[i, j, k] = bm.verts.new([(c/m-.5)*s+rnd.uniform(-1, 1)*.0015 for c, m, s in zip((i, j, k), n, size)])
        return vs[i, j, k]
    for ax in range(3):
        u, w = [a for a in range(3) if a != ax]
        for end in (0, n[ax]):
            for a in range(n[u]):
                for b in range(n[w]):
                    q = []
                    for da, db in ((0, 0), (1, 0), (1, 1), (0, 1)): c = [0]*3; c[ax] = end; c[u] = a+da; c[w] = b+db; q.append(V(*c))
                    bm.faces.new(q)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.verts.index_update()
    loops = []
    for k in (0, n[2]):
        L = [(i, 0, k) for i in range(n[0])]+[(n[0], j, k) for j in range(n[1])]+[(i, n[1], k) for i in range(n[0], 0, -1)]+[(0, j, k) for j in range(n[1], 0, -1)]
        loops.append([vs[c].index for c in L])
    o = obj(name, bm, mat); m = o.modifiers.new('c', 'CLOTH'); s = m.settings
    s.quality = 6; s.mass = .3; s.use_pressure = True; s.uniform_pressure_force = puff; s.shrink_min = s.shrink_max = -grow
    s.tension_stiffness = s.compression_stiffness = 22; s.shear_stiffness = 9; s.bending_stiffness = .25; s.effector_weights.gravity = sag; s.air_damping = 4
    g = o.vertex_groups.new(name='pin'); g.add([i for L in loops for i in L], .35, 'REPLACE'); s.vertex_group_mass = 'pin'; s.pin_stiffness = .5
    m.collision_settings.use_collision = False; m.point_cache.frame_end = frames+1
    for f in range(1, frames+1): bpy.context.scene.frame_set(f); bpy.context.view_layer.update()
    freeze(o); bpy.context.scene.frame_set(1); o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons))
    x = o.modifiers.new('s', 'SUBSURF'); x.levels = x.render_levels = 1; o.location = loc; o.rotation_euler = rot
    if piping:
        for L in loops:
            t = tube(name+'_pipe', [o.data.vertices[i].co*1.002 for i in L[::2]], .0042, mat, cyclic=True); t.location = loc; t.rotation_euler = rot
    return o

"""Furniture, plants, lamps and daylight that catalog.py puts together into rooms. x is along the wall, metres."""
from lib import *
from scans import scan, place, pad
from rooms import slim_sofa, basket, jute_rug, round_table, egg_chair

# ---------- surfaces ----------
def calm(col):
    """Dyed cloth looks stronger once lit, so strong colours are toned down first."""
    c = [int(col[i:i+2], 16)/255 for i in (1, 3, 5)]; sat = (max(c)-min(c))/max(max(c), .01); g = sum(c)/3; k = 1-.42*min(1, sat*1.5); return '#'+''.join('%02x' % round(255*(g+(v-g)*k)*(1-.12*min(1, sat*1.5))) for v in c)

def cloth(col, kind='linen'):
    n = f'{kind}{col}'; col = calm(col)
    if n in bpy.data.materials: return bpy.data.materials[n]
    return {'linen': lambda: scan(n, 'hessian_230', .26, col, rough=.95, bump=.7, depth=.0012, contrast=.45, sheen=.1),
            'weave': lambda: scan(n, 'poly_wool_herringbone', .3, col, rough=.95, bump=.7, depth=.001, contrast=.6, sheen=.1),
            'cord': lambda: scan(n, 'ribbed_corduroy', .22, col, axis='Z', rough=.95, bump=.9, depth=.002, contrast=.6, sheen=.3),
            'boucle': lambda: scan(n, 'curly_teddy_natural', .22, col, rough=1, bump=.8, depth=.003, contrast=.6, sheen=.1),
            'teddy': lambda: scan(n, 'curly_teddy_natural', .33, col, rough=1, bump=.9, depth=.004, contrast=.9, sheen=.2),
            'velvet': lambda: scan(n, 'velour_velvet', .3, col, rough=.7, bump=.4, depth=.0008, contrast=.7, sheen=.3),
            'leather': lambda: scan(n, 'leather_white', .5, col, rough=.42, bump=.6, depth=.0012, contrast=.6)}[kind]()

WOODS = dict(oak=('oak_veneer_01', None, 1.3), pale=('white_oak_veneer', None, 1.15), walnut=('walnut_veneer', None, .68), dark=('mocha_oak_veneer', None, .5),
             black=('black_oak_veneer', None, .7), white=('oak_veneer_01', '#e9e5dc', 1), green=('oak_veneer_01', '#5f6b58', 1), blue=('oak_veneer_01', '#5b6b7a', 1), clay=('oak_veneer_01', '#97705e', 1), sand=('oak_veneer_01', '#cdbda4', 1))
def timber(kind, axis='X'):
    n = f'wood-{kind}-{axis}'
    if n in bpy.data.materials: return bpy.data.materials[n]
    i, t, v = WOODS[kind]; return scan(n, i, 1.2, t, axis=axis, rough=.4, bump=.12, depth=.0005, value=v, contrast=.25 if t else 1.)

def stone(kind='travertine'):
    n = 'stone-'+kind
    if n in bpy.data.materials: return bpy.data.materials[n]
    return travertine(n) if kind == 'travertine' else scan(n, 'concrete_floor_02', 1.6, '#aaa69f', rough=.7, bump=.2, depth=.001, contrast=.5) if kind == 'concrete' else scan(n, 'marble_01', 1.4, rough=.18, bump=.05, depth=.0003, value=1.25)

BRASS = lambda: simple('brass', '#a08455', .3, 1)
BLACK = lambda: simple('blackm', '#1b1917', .42, .5)
WHITE = lambda: simple('whitem', '#ece9e2', .4)
METAL = dict(brass=BRASS, black=BLACK, white=WHITE, chrome=lambda: simple('chrome', '#c9c9c9', .15, 1))
def glaze(col, rough=.5): return simple('cer'+col, col, rough, bump=.3, bscale=30, speckle=.25)

def wall(col, kind='paint'):
    seed = int(col[1:], 16); col = calm(col)
    m = {'paint': lambda: scan('wall', 'painted_plaster_wall', 2.6, col, rough=.92, bump=.12, depth=.003, contrast=.18),
            'lime': lambda: scan('wall', 'beige_wall_001', 2.8, col, rough=.95, bump=.25, depth=.004, contrast=.75),
            'clay': lambda: scan('wall', 'clay_plaster', 2.2, col, rough=.95, bump=.5, depth=.005, contrast=.55),
            'concrete': lambda: scan('wall', 'concrete_wall_006', 2.6, col, rough=.85, bump=.35, depth=.004, contrast=.7),
            'brick': lambda: scan('wall', 'painted_brick', 1.7, col, rough=.85, bump=1, depth=.012, contrast=.5)}[kind]()
    for n in m.node_tree.nodes:   # a different piece of the scan for each wall, so marks do not repeat from room to room
        if n.type == 'MAPPING': n.inputs['Location'].default_value = (seed % 97/97, 0, seed % 89/89)
    return m

def floor(kind, x0, x1, d):
    P = dict(per_island=True, axis='X', bump=.15, depth=.0006)
    if kind in ('oak', 'pale', 'ash', 'walnut', 'dark', 'grey'):
        m = dict(oak=lambda: scan('fl', 'oak_veneer_01', 1.83, rough=.45, value=1.4, **P), pale=lambda: scan('fl', 'white_oak_veneer', 1.83, rough=.45, value=1.25, **P),
                 ash=lambda: scan('fl', 'oak_veneer_01', 1.83, '#cdbfab', rough=.45, contrast=.5, **P), walnut=lambda: scan('fl', 'walnut_veneer', 1.8, rough=.32, value=.62, **P),
                 dark=lambda: scan('fl', 'mocha_oak_veneer', 1.8, rough=.35, value=.6, **P), grey=lambda: scan('fl', 'oak_veneer_01', 1.83, '#a8a199', rough=.5, contrast=.5, **P))[kind]()
        planks(x0, x1, -d, 0, m, .17); return
    m = dict(herringbone=lambda: scan('fl', 'herringbone_parquet', 2.0, rough=.4, bump=.3, depth=.002, value=1.25), terrazzo=lambda: scan('fl', 'terrazzo_tiles', 2.4, rough=.3, bump=.1, depth=.001, value=1.1),
             concrete=lambda: scan('fl', 'concrete_floor_02', 2.6, '#b3aea6', rough=.55, bump=.2, depth=.002, contrast=.6), terracotta=lambda: scan('fl', 'terracotta_floor_tiles', 1.8, rough=.6, bump=.5, depth=.004, value=2.3),
             marble=lambda: scan('fl', 'marble_01', 2.2, rough=.15, bump=.03, depth=.0003, value=1.2), white=lambda: simple('fl', '#dcdad5', .22), carpet=lambda: scan('fl', 'curly_teddy_natural', .4, '#cfc6b8', rough=1, bump=.8, depth=.003, contrast=.5))[kind]()
    box('floor', (x1-x0, d, .04), ((x0+x1)/2, -d/2, -.02), m, 0)

# ---------- seats ----------
def cushions(x, W, y, z, cols, kind='linen', size=.45, seed=1):
    """Loose cushions at the two ends of a seat, first colours outside."""
    n = len(cols)
    for i, c in enumerate(cols):
        s = -1 if i % 2 == 0 else 1; k = i//2; q = size*(1-.12*k)
        cushion(f'cu{i}', q, q, .15, cloth(c, kind), (x+s*(W/2-.14-q/2-k*.24), y-k*.09, z+q/2-.01), (-.36-.05*k, -s*.1, -s*(.1+.04*k)), seed+i, 4.2, -.12)

def sofa(x, W, col, kind='linen', legs='oak', cus=(), cuk='linen', backs=2, seed=0):
    slim_sofa(W, x, cloth(col, kind), timber(legs, 'Z'), seed=seed, backs=backs); cushions(x, W-.2, -.5, .485, cus, cuk, seed=seed+40)

def block_sofa(x, W, col, kind='boucle', cus=(), cuk='linen', seats=2, seed=0):
    """A deep, low sofa of soft blocks that stands on the floor."""
    m = cloth(col, kind); D = .95; y = -.07-D/2; sw = (W-.44)/seats
    pad('base', (W-.02, D-.02, .2), (x, y, .13), m, seed=seed, puff=.6, grow=.012, res=.035, piping=False)
    pad('back', (W-.4, .22, .52), (x, -.19, .42), m, seed=seed+1, puff=.9, grow=.03, res=.035, piping=False)
    for s in (-1, 1): pad('arm', (.23, D, .42), (x+s*(W/2-.115), y, .34), m, seed=seed+2+s, puff=.9, grow=.03, res=.03, piping=False)
    for i in range(seats): pad('seat', (sw-.01, D-.24, .2), (x+(i-(seats-1)/2)*sw, y-.11, .33), m, seed=seed+6+i, puff=1.5, grow=.035, piping=False)
    cushions(x, W-.36, -.47, .43, cus, cuk, .48, seed+40)

def round_sofa(x, W, col, kind='boucle', cus=(), seed=0):
    """A sofa with one curved back that wraps round the ends."""
    m = cloth(col, kind); D = .5; cy = -.72; pts = []
    a, b = W/2-.13, .5
    for i in range(65):
        t = math.pi*(-.12+1.24*i/64); pts.append((x+a*math.copysign(abs(math.cos(t))**.75, math.cos(t)), cy+b*math.copysign(abs(math.sin(t))**.75, math.sin(t))))
    bm = bmesh.new(); G = []; M = 24
    for i, (px, py) in enumerate(pts):
        q0, q1 = pts[max(0, i-1)], pts[min(64, i+1)]; tx, ty = q1[0]-q0[0], q1[1]-q0[1]; l = math.hypot(tx, ty); nx, ny = -ty/l, tx/l
        e = math.sqrt(max(0, 1-max(0, abs(i/64-.5)*2-.94)**2/.0036)); row = []
        for k in range(M):
            q = 2*math.pi*k/M; u = math.copysign(abs(math.cos(q))**.6, math.cos(q)); v = math.copysign(abs(math.sin(q))**.6, math.sin(q)); row.append(bm.verts.new((px+nx*.11*u*max(.05, e), py+ny*.11*u*max(.05, e), .4+.3*v*(.8+.2*e))))
        G.append(row)
    for A, B in zip(G, G[1:]):
        for k in range(M): j = (k+1) % M; bm.faces.new((A[k], B[k], B[j], A[j]))
    bm.faces.new(G[0]); bm.faces.new(G[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = obj('rback', bm, m); s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1
    for z0, h, k in ((.06, .2, .98), (.25, .2, 1.)):
        pr = smooth_prof([(0, 0), (.9*k, 0), (.985*k, .1*h/.2), (k, h*.5), (.985*k, h*.85), (.9*k, h), (0, h*1.04)]); o = lathe('rseat', pr, (x, cy-.04, z0), m, 128)
        for v in o.data.vertices:
            r = math.hypot(v.co.x, v.co.y)
            if r > 1e-6: c, s_ = v.co.x/r, v.co.y/r; v.co.x = (W/2-.1)*r*math.copysign(abs(c)**.7, c); v.co.y = .47*r*math.copysign(abs(s_)**.7, s_)
    cushions(x, W-.45, -.5, .46, cus, 'linen', .42, seed+40)

def tub_chair(x, y, col, kind='velvet', rot=0, legs='walnut', cus=None):
    """A rounded armchair on four legs, back and arms in one piece."""
    m = cloth(col, kind); bm = bmesh.new(); N, M = 72, 26; G = []
    for i in range(N+1):
        a = math.radians(-32+244*i/N); u = abs(i/N-.5)*2; end = math.sqrt(max(0, 1-(max(0, u-.9)/.1)**2)); hh = .34+.17*(1-u**2.4); row = []
        for k in range(M):
            q = 2*math.pi*k/M; sx = math.copysign(abs(math.cos(q))**.7, math.cos(q)); sz = math.copysign(abs(math.sin(q))**.6, math.sin(q)); R = .33+.065*sx*max(.02, end)+.035*sz
            row.append(bm.verts.new((R*math.cos(a), R*math.sin(a), .22+hh*.5*(1+sz*(.8+.2*end)))))
        G.append(row)
    for A, B in zip(G, G[1:]):
        for k in range(M): j = (k+1) % M; bm.faces.new((A[k], B[k], B[j], A[j]))
    bm.faces.new(G[0]); bm.faces.new(G[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = obj('tub', bm, m, True, (x, y, 0), (0, 0, rot)); s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1
    lathe('tubb', smooth_prof([(0, .2), (.28, .2), (.33, .23), (.335, .3), (.3, .34), (0, .34)]), (x, y, 0), m)
    lathe('tubs', smooth_prof([(0, .33), (.24, .33), (.29, .35), (.305, .4), (.29, .45), (.2, .47), (0, .478)]), (x+.03*math.sin(rot), y-.03*math.cos(rot), 0), m)
    for sx in (-1, 1):
        for sy in (-1, 1): p = Matrix.Rotation(rot, 3, 'Z') @ Vector((sx, sy, 0)); tube('tleg', [(x+p.x*.19, y+p.y*.19, .24), (x+p.x*.24, y+p.y*.24, 0)], .017, timber(legs, 'Z'), taper=.6, smooth=False)
    if cus: cushion('tc', .4, .4, .14, cloth(cus), (x+.04*math.sin(rot), y+.1, .64), (-.4, .06, rot), 5, 4.2, -.12)

def wood_chair(x, y, rot=0, kind='oak', seat='#cfc6b6', sk='linen', h=.45):
    """A dining chair: slim frame, padded seat, one curved back rail."""
    z, zh = timber(kind, 'Z'), timber(kind, 'X'); R = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rot, 4, 'Z'); f = lambda *p: tuple(R @ Vector(p))
    for s in (-1, 1): tube('cl', [f(s*.2, -.19, h-.03), f(s*.215, -.215, 0)], .015, z, taper=.75, smooth=False); tube('cl', [f(s*.215, .24, 0), f(s*.2, .19, h-.03), f(s*.205, .225, h+.2), f(s*.2, .25, h+.35)], .015, z, taper=.8)
    for a, b in (((-.2, -.19), (.2, -.19)), ((-.2, .19), (.2, .19)), ((-.2, -.19), (-.2, .19)), ((.2, -.19), (.2, .19))): tube('cr', [f(*a, h-.05), f(*b, h-.05)], .012, zh, smooth=False)
    rounded('cs', (.45, .43, .05), f(0, 0, h-.005), cloth(seat, sk), .022, 10, .002, 3, .012, (0, 0, rot))
    bm = bmesh.new(); G = [[bm.verts.new((.225*u, .25+.05*(1-u*u)+t*.02-.02*zz, h+.27+zz*.12)) for zz in (0, .25, .5, .75, 1)] for t in (0, 1) for u in [i/10-1 for i in range(21)]]
    for t in (0, 21):
        for i in range(20):
            for k in range(4): bm.faces.new((G[t+i][k], G[t+i+1][k], G[t+i+1][k+1], G[t+i][k+1]))
    for i in range(20):
        for k in (0, 4): bm.faces.new((G[i][k], G[i+1][k], G[21+i+1][k], G[21+i][k]))
    for i in (0, 20):
        for k in range(4): bm.faces.new((G[i][k], G[i][k+1], G[21+i][k+1], G[21+i][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = obj('cb', bm, zh, True); o.matrix_world = R; b = o.modifiers.new('b', 'BEVEL'); b.width = .005; b.segments = 3; b.limit_method = 'ANGLE'

def pouf(x, y, col='#b99f78', kind='cord', r=.27, h=.36):
    lathe('pouf', smooth_prof([(0, 0), (r*.8, 0), (r*.97, h*.18), (r*1.02, h*.5), (r*.97, h*.82), (r*.78, h*.98), (0, h)]), (x, y, 0), cloth(col, kind))

def bench(x, W, kind='oak', col=None, y=-.24, D=.36, h=.44):
    m = timber(kind); box('bt', (W, D, .04), (x, y, h-.02), m, .008)
    for s in (-1, 1): box('bl', (.04, D-.04, h-.04), (x+s*(W/2-.12), y, (h-.04)/2), timber(kind, 'Z'), .006)
    if col: rounded('bc', (W-.04, D-.02, .06), (x, y, h+.03), cloth(col), .026, 22, .003, 2, .008)

def daybed(x, W, frame='oak', col='#ded5c6', cus=(), kind='linen'):
    m, mz = timber(frame), timber(frame, 'Z'); D = .84; y = -.06-D/2
    box('df', (W, D, .07), (x, y, .27), m, .01)
    for s in (-1, 1):
        for q in (-1, 1): box('dl', (.05, .05, .56 if q > 0 else .24), (x+s*(W/2-.03), y+q*(D/2-.03), .28 if q > 0 else .12), mz, .008)
    box('dr', (W-.06, .03, .1), (x, -.085, .5), m, .008)
    pad('dm', (W-.08, D-.06, .16), (x, y, .385), cloth(col, kind), seed=4, puff=.8, grow=.014, res=.035)
    cushions(x, W-.06, -.26, .47, cus, 'linen', .47, 50)

def bed(x, W, sheet='#efebe3', duvet='#e6dfd3', throw='#8d8a78', pillows='#b7a78f', head='oak', hc=None, hh=1.05):
    """head: a wood name, 'pad' (upholstered in hc), or 'channel' (upright padded channels in hc)."""
    m = timber(head if head in WOODS else 'dark')
    if head == 'pad': pad('head', (W+.16, .1, hh-.25), (x, -.07, .25+(hh-.25)/2), cloth(hc), seed=9, puff=.8, grow=.02, res=.035)
    elif head == 'channel':
        n = round((W+.2)/.14)
        for i in range(n): w = (W+.2)/n; rounded('ch', (w-.004, .1, hh-.2), (x+(i-(n-1)/2)*w, -.07, .2+(hh-.2)/2), cloth(hc, 'velvet'), .045, 6, .001, i)
    else: box('head', (W+.14, .05, hh-.1), (x, -.045, .1+(hh-.1)/2), m, .02, 5)
    box('bf', (W+.06, 2.1, .16), (x, -1.14, .24), cloth(hc) if hc else m, .02, 4)
    for s in (-1, 1): cyl('l', .028, .17, (x+s*(W/2-.08), -2.05, 0), timber('dark', 'Z'))
    mt = rounded('matt', (W, 2.0, .26), (x, -1.13, .43), cloth(sheet), .07, 16, .004, 1); two = W > 1.2
    for i, s in enumerate((-1, 1) if two else (0,)):
        cushion('p', .7, .48, .2, cloth(sheet), (x+s*W*.25, -.24, .77), (-.28, 0, s*.02), 10+i, 3.2); cushion('q', .62, .42, .18, cloth(pillows), (x+s*W*.235, -.41, .73), (-.42, s*.03, -s*.05), 20+i, 3.2)
    dv = drape('duvet', W+.8, 1.5, (x+.02, -1.58, .68), cloth(duvet), [mt], 0, 3, .028, 45, .03, .5, .07); rounded('fold', (W+.1, .3, .07), (x, -.95, .615), cloth(sheet), .033, 22, .02, 8)
    if throw: drape('throw', W+.62, .6, (x+.03, -1.7, .86), cloth(throw, 'boucle'), [mt, dv], .05, 6, .028, 45, .012, .4, .05)

# ---------- tables and storage ----------
def drum(x, y, r=.4, h=.34, m=None, foot=.6):
    m = m or timber('oak'); cyl('dt', r, .04, (x, y, h-.04), m, .012); cyl('dp', r*foot, h-.04, (x, y, 0), m, .006, r*foot*.8)

def side_table(x, y, h=.5, r=.2, metal='black', top=None):
    b = METAL[metal](); cyl('st', r, .016, (x, y, h-.016), top or b, .004); cyl('sp', .011, h-.02, (x, y, .01), b, .001); cyl('sb', r*.78, .012, (x, y, 0), b, .004)

def credenza(x, W, H=.7, D=.42, kind='oak', front='doors', legs=.16, metal=None, y=None):
    """A low cabinet. front: doors, slats, cane or drawers."""
    y = -.03-D/2 if y is None else y; m, mz = timber(kind), timber(kind, 'Z'); b = H-legs; zc = legs+b/2; f = y-D/2
    box('cb', (W, D-.02, b), (x, y+.01, zc), m, .005); n = max(2, round(W/.5)); w = (W-.05)/n
    for i in range(n):
        cx = x+(i-(n-1)/2)*w
        if front == 'drawers':
            for k in range(3): h = (b-.05)/3; box('dw', (w-.006, .02, h-.006), (cx, f+.004, legs+.025+h*(k+.5)), m, .003); cyl('kn', .011, .022, (cx, f-.006, legs+.025+h*(k+.5)), METAL[metal or 'brass'](), .003, rot=(math.pi/2, 0, 0))
        elif front == 'slats':
            box('dk', (w-.004, .01, b-.05), (cx, f+.012, zc), simple('gapw', '#2a2019', .8), 0); q = round(w/.024)
            for k in range(q): box('sl', (.016, .018, b-.05), (cx+(k-(q-1)/2)*w/q, f+.004, zc), mz, .004, 2)
        elif front == 'cane':
            box('cn', (w-.09, .008, b-.14), (cx, f+.006, zc), scan('cane', 'hessian_230', .1, '#cdb184', rough=.8, bump=1, depth=.003, contrast=1.), 0)
            for s in (-1, 1): box('cf', (.045, .02, b-.05), (cx+s*(w/2-.026), f+.004, zc), mz, .003); box('cf', (w-.09, .02, .045), (cx, f+.004, zc+s*(b/2-.048)), m, .003)
        else:
            box('dr', (w-.005, .02, b-.05), (cx, f+.004, zc), mz, .003); s = 1 if i % 2 == 0 else -1
            if metal: box('hd', (.01, .02, .16), (cx+s*(w/2-.04), f-.014, zc+.05), METAL[metal](), .004)
    if legs:
        for s in (-1, 1):
            for q in (-1, 1): cyl('cl', .013, legs, (x+s*(W/2-.12), y+q*(D/2-.07), 0), METAL[metal]() if metal else mz, .001, .019)
    return y

def console(x, W, H=.78, D=.34, kind='oak', metal=None, y=None):
    y = -.03-D/2 if y is None else y; top = stone(kind) if kind in ('travertine', 'marble', 'concrete') else timber(kind)
    if metal:
        m = METAL[metal](); box('ct', (W, D, .03), (x, y, H-.015), top, .005)
        for s in (-1, 1):
            for q in (-1, 1): box('cl', (.02, .02, H-.03), (x+s*(W/2-.015), y+q*(D/2-.015), (H-.03)/2), m, .002)
            box('cx', (.02, D-.04, .02), (x+s*(W/2-.015), y, .11), m, .002)
        for q in (-1, 1): box('cx', (W-.04, .02, .02), (x, y+q*(D/2-.015), .11), m, .002)
        box('ct2', (W-.02, D-.02, .02), (x, y, .13), top, .003)
    else:
        box('ct', (W, D, .06), (x, y, H-.03), top, .01)
        for s in (-1, 1): cyl('cl', D*.32, H-.06, (x+s*W*.32, y, 0), top, .004) if kind in ('travertine', 'marble', 'concrete') else box('cl', (.06, D-.02, H-.06), (x+s*(W/2-.1), y, (H-.06)/2), timber(kind, 'Z'), .008)
    return y

def shelf(x, z, W, kind='oak', D=.22, t=.035): box('shelf', (W, D, t), (x, -D/2, z-t/2), timber(kind), .004); return -D/2

def desk(x, W=1.4, H=.74, D=.62, kind='oak', metal='black', y=None, drawers=0):
    y = -.05-D/2 if y is None else y; box('dt', (W, D, .028), (x, y, H-.014), timber(kind), .005); m = METAL[metal]() if metal else timber(kind, 'Z')
    for s in (-1, 1):
        if s == drawers:
            box('dd', (.38, D-.08, .54), (x+s*(W/2-.23), y, H-.3), timber(kind), .006)
            for k in range(3): box('ddf', (.366, .018, .172), (x+s*(W/2-.23), y-D/2+.036, H-.12-.18*k), timber(kind), .003); box('dh', (.1, .012, .008), (x+s*(W/2-.23), y-D/2+.02, H-.09-.18*k), METAL['black'](), .002)
        for q in (-1, 1): box('dl', (.03, .03, H-.028), (x+s*(W/2-.03), y+q*(D/2-.03), (H-.028)/2), m, .003)
    return y

def laptop(x, y, z, rot=0):
    a = simple('alu', '#b9babc', .35, .9); k = simple('keys', '#1c1c1e', .5); R = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Z')
    for n, s, p, m, e in (('lb', (.31, .215, .012), (0, 0, .006), a, 0), ('lk', (.27, .1, .001), (0, .03, .0124), k, 0), ('ls', (.31, .007, .205), (0, .143, .108), a, -.3), ('lg', (.298, .001, .19), (0, .1392, .1085), simple('scr', '#0e1013', .12), -.3)):
        o = box(n, s, (0, 0, 0), m, .003 if n in ('lb', 'ls') else 0, 2); o.matrix_world = R @ Matrix.Translation(p) @ Matrix.Rotation(e, 4, 'X')

def dining(x, y, r=.5, h=.74, top=None, base=None, foot=.42):
    t = top or timber('oak'); cyl('dtop', r, .032, (x, y, h-.032), t, .012); b = base or t; lathe('dped', smooth_prof([(r*foot, 0), (r*foot, .02), (r*foot*.55, .09), (.05, .3), (.055, .55), (r*.34, h-.032)]), (x, y, 0), b)

def rect_table(x, y, W, D, h=.74, kind='oak'):
    box('rt', (W, D, .035), (x, y, h-.0175), timber(kind), .008)
    for s in (-1, 1):
        for q in (-1, 1): cyl('rl', .022, h-.035, (x+s*(W/2-.07), y+q*(D/2-.07), 0), timber(kind, 'Z'), .001, .032)

def plinth(x, y, w=.34, h=.9, col='#e7e4de'): box('pl', (w, w, h), (x, y, h/2), simple('pl'+col, col, .8, bump=.1), .003)

def fireplace(x, W=1.4, H=1.12, col='#e9e6df', kind='classic'):
    m = simple('mantel', col, .55, bump=.05) if kind != 'stone' else stone('travertine'); w = .22 if kind != 'plain' else .3; D = .2; ow = W-2*w-.02
    for s in (-1, 1):
        box('fj', (w, D, H-.05), (x+s*(W/2-w/2-.01), -D/2, (H-.05)/2), m, .004)
        if kind == 'classic': box('fp', (w-.09, .014, H-.42), (x+s*(W/2-w/2-.01), -D-.006, (H-.42)/2+.1), m, .006); box('fb', (w+.03, D+.03, .1), (x+s*(W/2-w/2-.01), -D/2, .05), m, .006)
    box('fl', (ow+.004, D-.006, .26), (x, -D/2, H-.18), m, .004); box('ft', (W+.12, D+.08, .045), (x, -(D+.08)/2, H-.022), m, .01)
    if kind == 'classic': box('ft2', (W+.05, D+.04, .03), (x, -(D+.04)/2, H-.06), m, .008)
    s2 = simple('soot', '#1a1714', .95, bump=.6, bscale=20); box('fo', (ow, .02, H-.3), (x, -.011, (H-.3)/2), s2, 0)
    box('hearth', (W+.2, .42, .03), (x, -.21, .015), stone('concrete') if kind != 'stone' else m, .004); bk = timber('oak', 'X')
    for i, (dx, z, a) in enumerate(((-.12, .08, .1), (.1, .08, -.15), (0, .16, .05))): cyl('log', .042, .42, (x+dx*.5-.21, -.12-dx*.3, z), simple('bark', '#5b4736', .95, bump=1, bscale=40), .006, rot=(0, math.pi/2, a))
    return -.12

def tub(x, y=-.62, W=1.6, col='#eeece7'):
    """A freestanding oval bath."""
    pr = smooth_prof([(.62, 0), (.68, .02), (.78, .2), (.9, .42), (1.0, .57), (1.0, .585), (.96, .58), (.86, .42), (.74, .2), (.6, .12), (0, .11)]); o = lathe('tub', [(0, 0)]+pr, (x, y, 0), simple('acr', col, .18, coat=.6), 128)
    for v in o.data.vertices: v.co.x *= W/2; v.co.y *= .4
    m = METAL['brass'](); fx = x+W/2-.28; tube('tap', [(fx, y+.47, 0), (fx, y+.47, .8), (fx, y+.44, .9), (fx, y+.32, .93), (fx, y+.24, .9), (fx, y+.23, .85)], .013, m); cyl('tapb', .035, .012, (fx, y+.47, 0), m, .003); box('taph', (.012, .012, .1), (fx+.03, y+.47, .72), m, .004)

def counter(x, W, kind='white', top='marble', H=.9, D=.6, metal='brass'):
    credenza(x, W, H-.03, D, kind, 'doors', .1, metal, -.01-D/2); box('kick', (W-.06, D-.12, .1), (x, -D/2+.02, .05), BLACK(), 0); box('ktop', (W+.02, D+.03, .03), (x, -(D+.03)/2, H-.015), stone(top), .004); return -D/2

def stool(x, y, h=.66, kind='oak', seat=None):
    m = timber(kind, 'Z'); (cyl('ss', .17, .035, (x, y, h-.035), timber(kind), .012) if not seat else lathe('ss', smooth_prof([(0, h-.05), (.16, h-.05), (.18, h-.025), (.16, h), (0, h+.008)]), (x, y, 0), cloth(seat, 'leather')))
    for i in range(4): a = math.pi/4+i*math.pi/2; tube('sl', [(x+.11*math.cos(a), y+.11*math.sin(a), h-.03), (x+.19*math.cos(a), y+.19*math.sin(a), 0)], .014, m, taper=.8, smooth=False)
    ring = [(x+.158*math.cos(t*math.pi/16), y+.158*math.sin(t*math.pi/16), h*.38) for t in range(32)]; tube('sr', ring, .007, METAL['brass'](), cyclic=True)

def side_shelves(x, zs=(.45, .95, 1.45, 1.95, 2.45), W=.6, kind='oak', D=.28):
    """A tall open bookcase. Returns its depth position and shelf heights."""
    for z in zs: box('ssh', (W-.05, D, .03), (x, -D/2, z-.015), timber(kind), .003)
    for s in (-1, 1): box('ssu', (.03, D, zs[-1]+.02), (x+s*(W/2-.012), -D/2, (zs[-1]+.02)/2), timber(kind, 'Z'), .003)
    return -D/2, zs

def panels(x0, x1, H=.95, col='#e6e2da', style='low'):
    """Painted wall mouldings. low = panelling under a rail, arch = a big plaster arch, frames = tall picture-rail frames."""
    m = simple('mould', col, .6)
    if style == 'low':
        box('wr', (x1-x0, .03, .05), ((x0+x1)/2, -.015, H), m, .008); box('wp', (x1-x0, .008, H), ((x0+x1)/2, -.004, H/2), m, 0); n = max(1, round((x1-x0)/.55)); w = (x1-x0)/n
        for i in range(n):
            cx = x0+(i+.5)*w; a, b = w/2-.06, (.17, H-.08)
            tube('wm', [(cx-a, -.012, b[0]), (cx+a, -.012, b[0]), (cx+a, -.012, b[1]), (cx-a, -.012, b[1])], .009, m, cyclic=True, smooth=False)
    elif style == 'arch':
        a = (x1-x0)/2; cx = (x0+x1)/2; zt = H-a
        for d in (0, .045): tube('arch', [(x0+d, -.008, .09)]+[(cx-(a-d)*math.cos(math.pi*i/48), -.008, zt+(a-d)*math.sin(math.pi*i/48)) for i in range(49)]+[(x1-d, -.008, .09)], .013 if not d else .007, m, smooth=False)
    else:
        for d in (0, .04): tube('frm', [(x0+d, -.008, .32+d), (x1-d, -.008, .32+d), (x1-d, -.008, H-d), (x0+d, -.008, H-d)], .012 if not d else .007, m, cyclic=True, smooth=False)

# ---------- lamps ----------
def pendant(x, y, z, r=.17, col='#a08455', kind='dome', power=4, top=4):
    m = simple('pend'+col, col, .3 if col == '#a08455' else .45, 1 if col == '#a08455' else 0); cyl('cord', .003, top-z-.15, (x, y, z+.15), simple('cord', '#1c1613', .6), .0005)
    if kind == 'globe': lathe('gl', [(max(0, r*math.sin(math.pi*i/40)), r-r*math.cos(math.pi*i/40)) for i in range(41)], (x, y, z), emit('glow', '#ffe6c4', 1.6)); cyl('cap', .03, .04, (x, y, z+2*r-.01), BRASS(), .003); point((x, y, z-.03), power*.5)
    elif kind == 'paper':
        q = [(max(.03, r*math.sin(math.pi*i/160))+.0022*abs(math.sin(math.pi*i/10)), r*.92-r*.92*math.cos(math.pi*i/160)) for i in range(161)]; lathe('pp', q, (x, y, z), translucent('paperm', '#f6ecd9', .6)); point((x, y, z+r*.92), power*1.6, r=.05)
    elif kind == 'rattan':
        for i in range(15): t = i/14; q = r*(.32+.68*math.sin(math.pi*(.12+.42*t))); tube('rr', [(x+q*math.cos(a*math.pi/12), y+q*math.sin(a*math.pi/12), z+r*1.25*(1-t)) for a in range(24)], .006, scan('ratt', 'hessian_230', .2, '#b18d5c', rough=.8, bump=.8, depth=.002), cyclic=True)
        for a in range(28): tube('rv', [(x+r*(.32+.68*math.sin(math.pi*(.12+.42*t)))*math.cos(a*math.pi/14), y+r*(.32+.68*math.sin(math.pi*(.12+.42*t)))*math.sin(a*math.pi/14), z+r*1.25*(1-t)) for t in (0, .25, .5, .75, 1)], .003, bpy.data.materials['ratt'])
        point((x, y, z+r*.6), power)
    else:
        h = r*{'dome': .85, 'cone': 1.1, 'bell': 1.0}[kind]; pr = {'dome': [(r*math.sin(a), h*math.cos(a)) for a in [math.pi/2*i/24 for i in range(1, 25)]], 'cone': [(.03, h), (r, 0)], 'bell': smooth_prof([(.018, h*1.1), (.03, h*.85), (r*.62, h*.55), (r*.95, h*.2), (r, 0)])}[kind]
        lathe('pd', [(0, pr[0][1])]+pr+[(max(0, q-.004), z_-.003) for q, z_ in reversed(pr)], (x, y, z), m); cyl('cap', .014, .15-h if h < .14 else .01, (x, y, z+h), m, .001); point((x, y, z+h*.4), power)

def table_lamp(x, y, z, col='#ece6da', h=.5, power=7, shade_col='#f5ead6', kind='gourd', r=.15):
    m = glaze(col, .4); b = h-.2
    pr = {'gourd': [(.055, 0), (.082, .05), (.075, .11), (.036, .19), (.018, .25), (.014, b)], 'ball': [(.04, 0), (.085, .04), (.1, .095), (.08, .155), (.02, .19), (.014, b)], 'column': [(.06, 0), (.062, .02), (.045, .04), (.042, b-.03), (.014, b)]}[kind]; vase('lb', pr, (x, y, z), m, .004)
    lathe('sh', [(r, 0), (r*.86, .19), (r*.86-.002, .19), (r-.002, 0), (r, 0)], (x, y, z+b), translucent('sh'+shade_col, shade_col, .55)); point((x, y, z+b+.09), power, (1, .7, .42), .035)

def mushroom(x, y, z, col='#e9dfcf', r=.14, power=4):
    m = simple('mush'+col, col, .3, coat=.3); lathe('ms', smooth_prof([(.07, 0), (.066, .012), (.03, .05), (.024, .14), (.03, .2)]), (x, y, z), m); q = [(r*math.sin(a), .1*math.cos(a)) for a in [math.pi/2*i/20 for i in range(21)]]
    lathe('mc', q+[(max(0, a-.004), b-.004) for a, b in reversed(q)], (x, y, z+.18), m); point((x, y, z+.205), power, (1, .74, .48), .02)

def desk_lamp(x, y, z, metal='black', flip=1):
    m = METAL[metal](); cyl('dlb', .075, .018, (x, y, z), m, .004); a, b, c = (x, y, z+.018), (x+flip*.1, y, z+.3), (x-flip*.12, y-.02, z+.47)
    tube('dla', [a, b], .006, m, smooth=False); tube('dla', [b, c], .006, m, smooth=False); lathe('dls', [(.012, .1), (.03, .09), (.065, 0), (.062, 0), (.026, .086)], (c[0]-flip*.03, c[1]-.02, c[2]-.09), m, rot=(0, flip*.45, 0)); point((c[0]-flip*.05, c[1]-.02, c[2]-.08), 2.2, r=.02)

def floor_lamp(x, y=-.34, h=1.5, kind='shade', metal='black', power=8, dx=-.4, col='#f5e9d4'):
    m = METAL[metal](); cyl('lb', .14, .02, (x, y, 0), m, .006)
    if kind == 'arc':
        r = abs(dx)/2; s = 1 if dx > 0 else -1; tube('arc', [(x, y, .02), (x, y, h-.3)]+[(x+s*(r-r*math.cos(t*math.pi/32)), y, h-.3+.3*math.sin(t*math.pi/32)) for t in range(1, 25)]+[(x+dx, y, h-.12)], .009, m, smooth=False)
        q = [(.16*math.sin(a), .13*math.cos(a)) for a in [math.pi/2*i/24 for i in range(24, -1, -1)]]; lathe('dome', q+[(max(0, a-.004), b-.004) for a, b in reversed(q)], (x+dx, y, h-.25), simple('dm'+col, col, .45)); point((x+dx, y, h-.21), power*.6)
    elif kind == 'tripod':
        for i in range(3): a = i*2.094+.5; tube('tri', [(x, y, h-.25), (x+.25*math.cos(a), y+.2*math.sin(a), 0)], .012, timber('oak', 'Z'), smooth=False)
        bpy.data.objects.remove([o for o in bpy.data.objects if o.name.startswith('lb')][-1]); lathe('sh', [(.22, 0), (.18, .27), (.178, .27), (.218, 0), (.22, 0)], (x, y, h-.27), translucent('sh'+col, col, .55)); point((x, y, h-.13), power)
    elif kind == 'globe': cyl('lp', .009, h-.2, (x, y, .02), m, .001); lathe('gl', [(max(0, .12*math.sin(math.pi*i/40)), .12-.12*math.cos(math.pi*i/40)) for i in range(41)], (x, y, h-.2), emit('glow', '#ffe6c4', 1.6)); point((x, y-.16, h-.08), power*.5)
    elif kind == 'paper':
        cyl('lp', .008, h-.36, (x, y, .02), m, .001); q = [(max(.02, .18*math.sin(math.pi*i/160))+.0022*abs(math.sin(math.pi*i/10)), .19-.18*math.cos(math.pi*i/160)) for i in range(161)]; lathe('paper', q, (x, y, h-.38), translucent('paperm', '#f6ecd9', .6)); point((x, y, h-.19), power*.7, r=.05)
    else: cyl('lp', .009, h-.2, (x, y, .02), m, .001); lathe('sh', [(.19, 0), (.145, .24), (.143, .24), (.188, 0), (.19, 0)], (x, y, h-.24), translucent('sh'+col, col, .55)); point((x, y, h-.12), power)

# ---------- plants ----------
def pot(x, y, r=.17, h=.32, col='#e3dacb', z=0, kind='pot'):
    if kind == 'basket': basket((x, y, z), r, h); return z+h*.8
    vase('pot', [(r*.7, 0), (r*.88, h*.25), (r, h*.75), (r*.98, h)], (x, y, z), simple('pt'+col, col, .8, bump=.4, bscale=30) if col != 'brass' else METAL['brass'](), .012); cyl('soil', r*.9, .02, (x, y, z+h*.84), simple('soil', '#2e2118', 1, bump=1, bscale=90), .004); return z+h*.85

def leafgreen(c1='#2c4429', c2='#56733f', t=.22):
    n = 'lf'+c1; return bpy.data.materials.get(n) or leafmat(n, c1, c2, t)
def veined(c1, c2):
    """Big-leaf material: a pale midrib and side veins, drawn from each leaf's own coordinates (u across, v along)."""
    n = 'vl'+c1
    if n in bpy.data.materials: return bpy.data.materials[n]
    t = NT(n); p = t.pbr(Roughness=.38); g = t.n('ShaderNodeNewGeometry'); uv = t.n('ShaderNodeUVMap', uv_map='leaf'); sp = t.n('ShaderNodeSeparateXYZ'); t.l(uv.outputs[0], sp.inputs[0])
    def m(op, a, b=0):
        x = t.n('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b)): t.l(v, x.inputs[i]) if hasattr(v, 'links') else setattr(x.inputs[i], 'default_value', v)
        return x.outputs[0]
    a = m('ABSOLUTE', sp.outputs[0]); base = t.ramp(g.outputs['Random Per Island'], [(0, rgb(c1)), (1, rgb(c2))]); w = m('PINGPONG', m('SUBTRACT', m('MULTIPLY', sp.outputs[1], 22), m('MULTIPLY', a, 7)), 1)
    v = t.ramp(w, [(0, (1.0, 1.0, 1.0, 1)), (.16, (0, 0, 0, 1))]); rib = t.ramp(a, [(.02, (1, 1, 1, 1)), (.07, (0, 0, 0, 1))]); pale = rgb('#a3b56c'); mott = t.ramp(t.noise(t.coord(), 9, 4), [(.3, (.8, .8, .8, 1)), (.7, (1.0, 1.0, 1.0, 1))])
    col = t.mix(t.mix(t.mix(base, mott, 1., 'MULTIPLY'), pale, m('MULTIPLY', v, .16)), pale, m('MULTIPLY', rib, .6)); t.l(col, p.inputs['Base Color']); t.l(t.bump(m('ADD', w, m('MULTIPLY', rib, -.8)), .35, .002), p.inputs['Normal'])
    tr = t.n('ShaderNodeBsdfTranslucent'); t.l(col, tr.inputs[0]); mx = t.n('ShaderNodeMixShader'); mx.inputs[0].default_value = .2; t.l(p.outputs[0], mx.inputs[1]); t.l(tr.outputs[0], mx.inputs[2]); t.l(mx.outputs[0], t.out.inputs[0]); return t.m

STEM = lambda: bpy.data.materials.get('gstem') or simple('gstem', '#5f7441', .6)

def blade(bm, p, d, L, W, bend, side_tilt=0, n=16, kind='oval', wave=.0, seed=0):
    """One big leaf from point p along d, drooping by bend."""
    d = Vector(d).normalized(); side = d.cross(Vector((0, 0, 1))); side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0)); side = Matrix.Rotation(side_tilt, 3, d) @ side; up = side.cross(d); c = Vector(p); rows = []
    for i in range(n+1):
        t = i/n; q = (d-Vector((0, 0, 1))*bend*t*1.6).normalized(); c = c+q*L/n if i else c; u = side.cross(q).normalized()
        w = W/2*(math.sin(math.pi*min(1, t*.985+.015))**.62*(1-.18*t) if kind == 'oval' else math.sin(math.pi*t**.7)**.8)
        if i == n: w = .0008
        rows.append([bm.verts.new(c+side*w*k/3+u*(abs(k)/3*w*.42+wave*math.sin(i*2.1+k+seed)*abs(k)/3)) for k in range(-3, 4)])
    ul = bm.loops.layers.uv.get('leaf') or bm.loops.layers.uv.new('leaf')
    for j, (a, b) in enumerate(zip(rows, rows[1:])):
        for k in range(6):
            f = bm.faces.new((a[k], a[k+1], b[k+1], b[k]))
            for lp, (q, e) in zip(f.loops, ((k, 0), (k+1, 0), (k+1, 1), (k, 1))): lp[ul].uv = ((q-3)/3, (j+e)/n)

def bigleaf(x, y, z=.3, n=9, H=1.4, L=.5, W=.2, spread=.5, seed=1, c=('#2c4a2a', '#5c7d43')):
    """Bird of paradise or banana: paddle leaves on long stalks."""
    r = random.Random(seed); bm = bmesh.new()
    for i in range(n):
        a = i*2.4+r.uniform(-.3, .3); k = (i+.5)/n; h = H*(1-.55*k)*r.uniform(.92, 1.06); s = spread*(.3+.7*k); e = Vector((x+s*.55*math.cos(a), y+s*.4*math.sin(a)-.02, z+h-L*.45)); b = Vector((x+.02*math.cos(a), y+.02*math.sin(a), z)); mid = b.lerp(e, .55)+Vector((-.1*s*math.cos(a), -.07*s*math.sin(a), .04))
        tube('bs', [b, mid, e], .009, STEM(), taper=.55); d = Vector((math.cos(a)*(.3+k*.7), math.sin(a)*(.22+k*.5), 1.15-k*.6)); blade(bm, e, d, L*r.uniform(.85, 1.1), W*r.uniform(.85, 1.1), .45+.5*k, r.uniform(-.7, .7), 18, 'oval', .004, i)
    o = obj('bigleaf', bm, veined(*c)); s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1; clamp_wall(o)

def clamp_wall(o):
    for v in o.data.vertices:
        if v.co.y > -.015: v.co.y = -.015-(v.co.y+.015)*.03

def palm(x, y, z=.3, n=11, H=1.6, L=.8, seed=1, c=('#2f5030', '#66874a')):
    r = random.Random(seed); bm = bmesh.new()
    for i in range(n):
        a = i*2.4+r.uniform(-.3, .3); k = (i+.5)/n; d = Vector((math.cos(a)*(.25+k*.6), math.sin(a)*(.18+k*.4), 1.2-k*.35)).normalized(); p = Vector((x, y, z)); pts = [p.copy()]; q = d; st = H*(.62-.3*k); tot = st+L
        for j in range(26): q = (q-Vector((0, 0, .055+.03*k))*(1 if j > 8 else .3)).normalized(); p = p+q*tot/26; pts.append(p.copy())
        tube('pf', pts, .006, STEM(), taper=.25, smooth=False)
        for j in range(8, 26):
            t = (j-8)/18; q = (pts[j+1]-pts[j]).normalized(); s = q.cross(Vector((0, 0, 1))).normalized()
            for h in (0, .5):
                for g in (-1, 1): blade(bm, pts[j].lerp(pts[j+1], h), q*(.75+.5*t)+s*g*(1.05-.35*t)+Vector((0, 0, .15)), (.3*math.sin(math.pi*(t*.8+.16))+.06)*L/.8, .02, .5, g*.5, 5, 'strip')
    o = obj('palm', bm, leafgreen(*c)); clamp_wall(o)

def monstera(x, y, z=.3, n=9, H=.7, S=.3, spread=.42, seed=1, c=('#27472b', '#4b7340')):
    r = random.Random(seed); bm = bmesh.new()
    for i in range(n):
        a = i*2.4+r.uniform(-.3, .3); k = (i+.5)/n; e = Vector((x+spread*(.25+.75*k)*math.cos(a), y+spread*.7*(.25+.75*k)*math.sin(a), z+H*(1-.6*k))); b = Vector((x, y, z)); tube('mn', [b, b.lerp(e, .6)+Vector((0, 0, .1)), e], .006, STEM(), taper=.7)
        out = Vector((math.cos(a), math.sin(a)*.6-.5, -.15-.3*k)).normalized(); nrm = (Vector((0, 0, 1))*.75+out*.55).normalized(); side = out.cross(nrm).normalized(); fw = nrm.cross(side).normalized()*-1; fw = fw if fw.dot(out) > 0 else -fw; s = S*r.uniform(.8, 1.1); c0 = bm.verts.new(e); ring = []; N = 132; ul = bm.loops.layers.uv.get('leaf') or bm.loops.layers.uv.new('leaf'); co = []
        for j in range(N+1):
            th = math.pi*(2*j/N-1); u = abs(th)/math.pi; R = (.62+.38*math.cos(th*.9))*(1-.35*u**6) if u < .97 else .12
            for q in (.2, .34, .48, .62):
                if abs(u-q) < .018: R *= .5
            px, pz = R*math.sin(th)*.72, R*math.cos(th); co.append((px*1.4, pz*.4)); ring.append(bm.verts.new(e+side*px*s+fw*pz*s-nrm*(.22*pz*pz*(1 if pz > 0 else .3)-.25*abs(px))*s))
        for j in range(N):
            f = bm.faces.new((c0, ring[j], ring[j+1]))
            for lp, q in zip(f.loops, ((0, 0), co[j], co[j+1])): lp[ul].uv = q
    o = obj('monstera', bm, veined(*c)); clamp_wall(o)

def twigs(x, y, z, kind='dry', n=4, L=.5, seed=3, c=None):
    """Cut stems for a vase: dry, euca, olive, blossom, pampas, pods or bare."""
    r = random.Random(seed); st = simple('tw', '#6b563d', .9)
    if kind == 'pampas':
        bm = bmesh.new(); col = c or ('#c9b08c', '#e2d0b2')
        for i in range(n):
            a = i*2.4; d = Vector((math.cos(a)*.42, math.sin(a)*.22-.04, 1)).normalized(); p = Vector((x, y, z)); pts = [p.copy()]
            for j in range(20): d = (d+Vector((math.cos(a)*.03, math.sin(a)*.012, -.022))).normalized(); p = p+d*L*r.uniform(.96, 1.04)/20; pts.append(p.copy())
            tube('ps', pts, .0022, simple('pst', '#b59a6d', .9), smooth=False)
            for _ in range(1500):
                t = r.random(); j = 9+t*10.9; q = pts[int(j)].lerp(pts[int(j)+1], j % 1); w = math.sin(math.pi*min(1, t*.85+.12))**.7; e = Vector([r.gauss(0, 1) for _ in range(3)]).normalized(); v = (pts[int(j)+1]-pts[int(j)]).normalized()*.9+e*.62; blade(bm, q, v, .085*w*r.uniform(.6, 1.2)*L/.7, .0022, .9, 0, 3, 'strip')
        o = obj('pampas', bm, bpy.data.materials.get('pamp') or leafmat('pamp', *col, .45)); clamp_wall(o); return
    if kind == 'pods':
        m = simple('pod', c[0] if c else '#e6dccb', .95, bump=.8, bscale=60)
        for i in range(n*3):
            a = i*2.4; k = r.uniform(.15, .5); e = Vector((x+k*L*math.cos(a), y+k*.6*L*math.sin(a), z+L*r.uniform(.6, 1.05))); tube('pq', [(x, y, z), Vector((x, y, z)).lerp(e, .6)+Vector((0, 0, .05)), e], .0016, st); q = r.uniform(.011, .019); lathe('pd', [(max(0, q*math.sin(math.pi*t/14)), q-q*math.cos(math.pi*t/14)) for t in range(15)], tuple(e), m, 20)
        return
    lf, ll, lw, de, dep = {'dry': (('#a88a58', '#cdb98c', .35), .03, .013, 60, 1), 'euca': (('#667a63', '#9aa88f', .25), .042, .034, 42, 0), 'olive': (('#4a5540', '#8c947c', .25), .05, .013, 60, 1), 'blossom': (('#e3c7bd', '#f3e6df', .4), .017, .016, 90, 1), 'bare': (None, 0, 0, 0, 2), 'green': (('#355033', '#66854c', .25), .055, .03, 40, 1)}[kind]
    m = leafmat('tl'+kind, *(c+(lf[2],) if c else lf)) if lf else None
    for i in range(n): a = i*2.4+.4; branch('tw', (x, y, z), (math.cos(a)*.42, math.sin(a)*.25-.04, 1), L*r.uniform(.75, 1.1), st, m, r, ll, lw, de, .5, dep, .0024, .1, kind == 'euca')

def tree(x, y, z=.3, kind='olive', H=1.5, seed=5):
    r = random.Random(seed); bark = simple('bark', '#6e5c49', .9, bump=.8, bscale=90)
    if kind == 'olive':
        lf = leafmat('olive', '#4a5540', '#8c947c', .25); tube('trunk', [(x, y, z-.05), (x+.02, y+.01, z+H*.22), (x-.015, y, z+H*.42), (x+.01, y, z+H*.56)], .014, bark, taper=.75)
        for i in range(14): a = i*2.4; branch('ol', (x, y, z+H*(.4+.17*i/13)), (math.cos(a)*.75, math.sin(a)*.5-.05, .7+.6*i/13), r.uniform(.28, .46)*H, bark, lf, r, .05, .014, 75, .6, 2, .0045, .5, True)
    else:   # fiddle leaf or rubber plant
        lf = leafmat('fid', *(('#2b4427', '#5f7d43') if kind == 'fiddle' else ('#1f3325', '#3f5a3c')), .18)
        for d, k in (((-.12, -.05, 1), .95), ((.15, -.08, 1), .8), ((.02, .02, 1), .62), ((-.22, -.12, 1), .5)): branch('fd', (x, y, z-.03), d, H*k, bark, lf, r, .2 if kind == 'fiddle' else .17, .12 if kind == 'fiddle' else .08, 30, .22, 0, .007, 0)

def pachira(x, y, z=.26, s=1.12, rot=1.2): place('pachira_aquatica_01', (x, y, z), rot, s, only='_a')

def trailing(x, y, z, n=9, L=.5, seed=2):
    """A hanging plant spilling over a pot's rim."""
    pot(x, y, .075, .11, '#d9cbb7', z); r = random.Random(seed); lf = leafgreen('#3d5b34', '#7a9a58'); bm = bmesh.new()
    for i in range(n):
        a = i*2.4; p = Vector((x, y, z+.1)); pts = [p.copy()]; d = Vector((math.cos(a), math.sin(a)*.7-.25, .9)); l = L*r.uniform(.4, 1)
        for j in range(int(l/.02)): d = (d*.8+Vector((r.uniform(-.12, .12), r.uniform(-.1, .05), -.36))).normalized(); p = p+d*.02; pts.append(p.copy()); blade(bm, p, (r.uniform(-1, 1), r.uniform(-1, .2), r.uniform(-.6, .3)), r.uniform(.03, .05), .034, .5, 0, 5, 'oval')
        tube('tr', pts, .0013, STEM(), smooth=False)
    clamp_wall(obj('trail', bm, lf))

# ---------- small things ----------
VASES = dict(bottle=[(.045, 0), (.07, .04), (.066, .1), (.028, .17), (.018, .21), (.024, .235)], round=[(.04, 0), (.095, .05), (.105, .11), (.065, .175), (.034, .2), (.04, .215)], tall=[(.055, 0), (.075, .06), (.085, .2), (.07, .31), (.04, .36), (.048, .385)], jar=[(.07, 0), (.1, .05), (.108, .15), (.085, .22), (.075, .25)], slim=[(.03, 0), (.034, .06), (.03, .2), (.02, .26), (.024, .28)], moon=[(.03, 0), (.08, .03), (.115, .1), (.08, .175), (.022, .2), (.026, .23)])
def pottery(x, y, z, kind='round', s=1, col='#e9e2d5', stems=None, **k):
    vase('v', [(a*s, b*s) for a, b in VASES[kind]], (x, y, z), glaze(col), .005)
    if stems: twigs(x, y, z+VASES[kind][-1][1]*s*.75, stems, **k)

BOOKS = ('#cfc7b8', '#5f6157', '#a57d66', '#e2dacb', '#46505a', '#8a7a62', '#b9b2a4', '#6d4f42')
def books(x, y, z, n=2, seed=0, w=.26):
    r = random.Random(seed+x)
    for i in range(n): h = r.uniform(.02, .034); book(f'bk{i}', w*(1-.09*i), w*.74*(1-.08*i), h, (x, y, z), simple(f'bkc{seed}{i}', r.choice(BOOKS), .75, bump=.2, bscale=400), r.uniform(-.25, .25)); z += h
    return z

def book_row(x, y, z, W, seed=0):
    r = random.Random(seed); q = x-W/2
    while q < x+W/2-.02:
        t, h, d = r.uniform(.016, .036), r.uniform(.18, .25), r.uniform(.14, .18); box('br', (t-.001, d, h), (q+t/2, y+.02, z+h/2), simple('brc%d' % r.randrange(8), BOOKS[r.randrange(8)], .75), .002, 2); q += t

def bowl(x, y, z, r=.13, col='#d9cbb5'): vase('bowl', [(r*.35, 0), (r*.7, r*.17), (r*.95, r*.5), (r, r*.62)], (x, y, z), glaze(col), .006)
def candles(x, y, z, hs=(.2, .28, .14), metal='brass'):
    for i, h in enumerate(hs): q = x+(i-(len(hs)-1)/2)*.075; cyl('ch', .026, .01, (q, y-.02*(i % 2), z), METAL[metal](), .002); cyl('cs', .005, h*.45, (q, y-.02*(i % 2), z), METAL[metal](), .001); cyl('cd', .0095, h*.55, (q, y-.02*(i % 2), z+h*.45), simple('wax', '#efe6d3', .5), .002)

def throw(x, y, z, col='#8d8a78', w=.45, l=1.2, rot=0): drape('throw', w, l, (x, y, z), cloth(col, 'boucle'), [o for o in bpy.data.objects if o.type == 'MESH' and o.name.split('.')[0] in ('seat', 'arm', 'back', 'bk', 'base')], rot, 6, .026, 50, .01, .35, .02)

def carpet(x, y, W, D, col='#ddd5c6', kind='pile', round_=False):
    if kind == 'jute': jute_rug((x, y, 0), W/2)
    elif kind == 'flat': rounded_rug(x, y, W, D, cloth(col, 'weave'))
    else: rug('rug', W, D, (x, y, 0), fabric('wool'+col, col), strands=round(min(150000, 30000*W*D)), length=.007, round_=round_)
def rounded_rug(x, y, W, D, m): box('flatrug', (W, D, .009), (x, y, .0055), m, .004, 2)

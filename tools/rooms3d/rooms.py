import bpy, math, random
from mathutils import Vector
from lib import *
from scans import scan, place, pad

def lamp_table(loc, base_mat, shade_mat, h=.52, power=9, r=.17):
    x, y, z = loc
    vase('lampbase', [(.075, 0), (.105, .05), (.12, .12), (.095, .2), (.045, .26), (.022, .3), (.018, h-.2)], loc, base_mat, .004)
    shade(x, y, z+h-.2, r, r*.82, .21, shade_mat); point((x, y, z+h-.1), power)

def shade(x, y, z, r1, r2, h, mat):
    lathe('shade', [(r1, 0), (r2, h), (r2-.002, h), (r1-.002, 0), (r1, 0)], (x, y, z), mat)

def linen_sofa():
    """Sunny living room: a low cream sofa, oak table and olive tree."""
    shell(plaster('wall', '#ddd3c4'), -3.1, 3.0, 5.6, 2.85, right=True, window=[(.55, 1.55, .3, 2.45), (1.95, 2.95, .3, 2.45)])
    fr = simple('frame', '#f2efe9', .4)
    mullions(-3.13, .55, 1.55, .3, 2.45, 2, 3, fr); mullions(-3.13, 1.95, 2.95, .3, 2.45, 2, 3, fr)
    planks(-3.1, 3.0, -5.6, 0, wood('oak', '#7d5a3a', '#c49c6d', 'X', .42, 1, True))
    rug('rug', 3.3, 2.1, (.05, -1.75, 0), fabric('wool', '#e6dfd2'), strands=150000)
    b = fabric('boucle', '#e4dccd', 'boucle'); D = .98; y = -.1-D/2; W = 2.5
    rounded('base', (W, D, .24), (0, y, .2), b, .07, 16, .004, 1)
    rounded('back', (W, .24, .5), (0, -.1-.12, .5), b, .1, 16, .005, 2)
    for s in (-1, 1): rounded('arm', (.27, D, .5), (s*(W/2-.13), y, .36), b, .11, 14, .005, 3+s)
    sw = (W-.54)/2
    for i in (0, 1):
        x = -sw/2+i*sw
        rounded('seat', (sw-.008, D-.27, .19), (x, y-.115, .4), b, .07, 16, .007, 7+i, .022)
        rounded('bk', (sw-.02, .2, .44), (x, -.42, .66), b, .09, 16, .01, 11+i, .02, (-.16, 0, 0))
    for sx in (-1, 1):
        for sy in (-1, 1): cyl('leg', .025, .1, (sx*1.1, y+sy*.38, 0), wood('lg', '#4a3322', '#7a5638', 'Z'))
    cushion('c1', .52, .52, .17, fabric('rust', '#96705a'), (-.76, -.66, .73), (-.3, .1, .12), 1)
    cushion('c2', .5, .5, .16, fabric('sand', '#cfc4b2'), (-.47, -.76, .7), (-.42, -.12, -.1), 2)
    cushion('c3', .62, .38, .15, fabric('olive', '#77776a'), (.72, -.7, .66), (-.36, .05, -.08), 3)
    # round table on a thick pedestal, books and a bowl
    o = wood('walnut', '#4b2f1d', '#8c6040', 'X', .35)
    cyl('top', .46, .045, (.12, -1.85, .33), o, .018); cyl('ped', .17, .33, (.12, -1.85, 0), o, .01, .15)
    cyl('top2', .3, .035, (.72, -2.1, .25), travertine('trav'), .012); cyl('ped2', .11, .25, (.72, -2.1, 0), travertine('trav2'), .01)
    book('b1', .3, .23, .03, (0, -1.83, .375), simple('bk1', '#d8d1c3', .6), .25); book('b2', .26, .2, .024, (.0, -1.83, .405), simple('bk2', '#83604f', .6), .1)
    vase('bowl', [(.05, 0), (.1, .025), (.135, .07), (.14, .085)], (.3, -1.95, .375), simple('cer', '#efe9de', .55, bump=.3, bscale=30, speckle=.35), .007)
    # olive tree
    cx, cy = 1.88, -.55; pot = simple('pot', '#b8aa97', .85, bump=.5, bscale=40)
    vase('pot', [(.14, 0), (.19, .1), (.215, .25), (.19, .37), (.18, .4)], (cx, cy, 0), pot, .014)
    cyl('soil', .18, .02, (cx, cy, .33), simple('soil', '#2e2118', 1, bump=1, bscale=90), .004)
    bark = simple('bark', '#6e5c49', .9, bump=.8, bscale=90); lf = leafmat('olive', '#4a5540', '#8c947c', .25); r = random.Random(5)
    tube('trunk', [(0, 0, .3), (.02, .01, .6), (-.015, .02, .9), (.01, 0, 1.12)], .015, bark, (cx, cy, 0), .75)
    for i in range(15):
        a = i*2.4; z = .85+.27*(i/14); branch('ol', (cx, cy, z), (math.cos(a)*.8, math.sin(a)*.62, .75+.6*i/14), r.uniform(.45, .7), bark, lf, r, .055, .015, 75, .6, 2, .005, .5, True)
    # paper floor lamp
    lx, ly = -1.72, -.42; blk = simple('blk', '#1d1b19', .4, .6)
    cyl('lb', .14, .02, (lx, ly, 0), blk); cyl('lp', .008, 1.35, (lx, ly, .02), blk, .001)
    lathe('paper', [(max(.02, .195*math.sin(math.pi*i/48)), .19-.18*math.cos(math.pi*i/48)) for i in range(49)], (lx, ly, 1.3), translucent('paperm', '#fbf3e3', .6, False)); point((lx, ly, 1.49), 7, r=.05)
    sun((.7, 0, .9), (-3.13, -2.05, 2.25), 6.5, .7); world((.82, .9, 1), .75)
    area((.6, -5.3, 2.5), (0, 0, 1.0), 3.4, 75, (1, .96, .9), 2)
    return dict(aspect=1.6, straight=dict(cx=0, z0=-.52, width=4.4, dist=4.6, eye=1.25), angled=dict(loc=(-2.2, -4.2, 1.3), target=(-.02, -.4), lens=31, shift_y=-.035))

def stone_console():
    """Quiet hallway: travertine console, table lamp and dry branches."""
    shell(plaster('wall', '#cfc6b9', .05, .35), -2.2, 2.2, 5, 2.9, right=True, window=[(.5, 1.5, .5, 2.6)])
    mullions(-2.23, .5, 1.5, .5, 2.6, 2, 3, simple('frame', '#f2efe9', .4))
    planks(-2.2, 2.2, -5, 0, wood('oak', '#6b4a2e', '#ab8055', 'X', .4, 1, True), .2)
    t = travertine('trav'); H = .78; y = -.24
    box('top', (1.5, .4, .07), (.0, y, H-.035), t, .008); 
    for x in (-.5, .5): cyl('leg', .125, H-.07, (x, y, 0), t, .004)
    lamp_table((-.5, y, H), simple('cer', '#ece5d9', .6, bump=.5, bscale=25, speckle=.3), translucent('sh', '#f4e8d2', .55), .56, 7)
    v = simple('dark', '#3b332c', .75, bump=.7, bscale=35)
    vase('v', [(.07, 0), (.125, .06), (.145, .15), (.115, .24), (.05, .29), (.042, .32), (.055, .345)], (.5, y, H), v, .008)
    r = random.Random(9); st = simple('stem', '#5d4632', .9); lf = leafmat('dry', '#7d6248', '#b0946f', .35)
    for i, d in enumerate([(-.35, .05, 1), (.12, -.1, 1), (.42, .02, 1), (-.08, -.15, 1), (.6, -.1, .85)]):
        branch('br', (.5+d[0]*.03, y, H+.2), d, [.62, .85, .74, .6, .6][i], st, lf, r, .062, .034, 26, .5, 1, .0032, .15)
    book('b1', .3, .22, .032, (.05, y, H), simple('c1', '#e2dacb', .7), .06); book('b2', .27, .2, .026, (.04, y, H+.032), simple('c2', '#6f7a68', .7), -.05); book('b3', .23, .17, .022, (.055, y+.005, H+.058), simple('c3', '#a57d66', .7), .12)
    vase('cup', [(.03, 0), (.05, .02), (.058, .05), (.055, .07)], (.05, y, H+.08), simple('cup', '#f1ece2', .5, speckle=.4), .004)
    # woven stool tucked under
    sb = fabric('seat', '#b79b74', 'boucle'); wl = wood('sw', '#4b3423', '#80593a', 'Z')
    rounded('stool', (.4, .34, .07), (0, -.42, .43), sb, .032, 12, .003, 4, .015)
    for sx in (-1, 1):
        for sy in (-1, 1): tube('sl', [(sx*.16, sy*.13, .4), (sx*.185, sy*.15, 0)], .015, wl, (0, -.42, 0), .75, smooth=False)
    sun((.2, 0, 1.45), (-2.23, -1.0, 2.5), 5.5, .8); world((.85, .92, 1), .6); area((.9, -4.6, 2.4), (0, 0, 1.1), 2.6, 44, (1, .95, .88))
    return dict(aspect=.8, straight=dict(cx=0, z0=-.3, width=2.05, dist=3.9, eye=1.25), angled=dict(loc=(-1.75, -2.95, 1.3), target=(.05, -.12), lens=54, shift_y=-.02))

def calm_bedroom():
    """Bedroom: oak headboard, linen bedding and a small pendant."""
    shell(plaster('wall', '#c9c6bb', .035), -2.6, 2.0, 5.2, 2.9, right=True, window=[(1.0, 2.5, .4, 2.6)])
    planks(-2.6, 2.0, -5.2, 0, wood('oak', '#8a6848', '#cfaa7c', 'X', .45, 1, True), .18)
    ok = wood('oak2', '#8d6640', '#c89c69', 'X', .42)
    bx = -.42; W = 1.7
    box('head', (W+.14, .05, .98), (bx, -.045, .53), ok, .02, 5); box('frame', (W+.06, 2.1, .16), (bx, -1.12, .24), ok, .02, 4)
    for sx in (-1, 1):
        cyl('l', .028, .18, (bx+sx*(W/2-.08), -2.05, 0), ok)
    mt = rounded('matt', (W, 2.0, .26), (bx, -1.1, .43), fabric('sheet', '#f1ede5'), .07, 16, .004, 1)
    pf = fabric('pillow', '#f4f0e8'); pg = fabric('pillow2', '#b7a78f')
    for i, s in enumerate((-1, 1)):
        cushion('p', .72, .5, .2, pf, (bx+s*.42, -.2, .77), (-.28, 0, s*.02), 10+i, 3.2)
        cushion('q', .68, .46, .19, pg, (bx+s*.4, -.37, .74), (-.42, s*.03, -s*.05), 20+i, 3.2)
    cushion('r', .6, .32, .14, fabric('clay', '#9c7663'), (bx+.04, -.54, .69), (-.55, .03, .04), 31)
    dv = drape('duvet', 2.5, 1.5, (bx+.02, -1.55, .68), fabric('duvet', '#ebe5da'), [mt], 0, 3, .026, 50, .03, .5, .07)
    rounded('fold', (W+.1, .3, .07), (bx, -.92, .615), fabric('fold', '#f1ece3'), .033, 26, .02, 8)
    drape('throw', 2.3, .62, (bx+.03, -1.72, .86), fabric('throw', '#8d8a78', 'boucle'), [mt, dv], .05, 6, .026, 50, .012, .4, .05)
    # bedside table
    nx = .86; box('nt', (.46, .38, .3), (nx, -.25, .36), ok, .014, 4)
    box('dr', (.42, .006, .2), (nx, -.443, .37), ok, .003); cyl('kn', .012, .02, (nx, -.446, .37), simple('br', '#a58d63', .3, 1), .003, rot=(math.pi/2, 0, 0))
    for sx in (-1, 1):
        for sy in (-1, 1): cyl('nl', .013, .22, (nx+sx*.19, -.25+sy*.14, 0), ok, .001)
    book('b', .22, .16, .026, (nx-.06, -.25, .51), simple('c', '#4d5752', .7), .2); book('b', .2, .15, .02, (nx-.055, -.25, .536), simple('cc', '#ded5c4', .7), .05)
    vase('v', [(.035, 0), (.06, .04), (.058, .09), (.025, .14), (.022, .17), (.028, .18)], (nx+.12, -.24, .51), simple('v', '#efe8dc', .55, bump=.3, speckle=.3), .004)
    r = random.Random(4)
    for d in [(-.15, 0, 1), (.2, -.1, 1), (.05, .1, 1)]: branch('e', (nx+.12, -.24, .62), d, r.uniform(.26, .4), simple('st', '#6a6a4a', .8), leafmat('euc', '#667a63', '#9aa88f', .25), r, .036, .03, 45, .5, 0, .002, .1, True)
    # pendant over the table
    br = simple('brass', '#a58d63', .28, 1); cyl('cord', .0025, 1.7, (nx, -.27, 1.42), simple('cord', '#2a2622', .7), .0005)
    lathe('pend', smooth_prof([(.015, .2), (.05, .185), (.095, .13), (.12, .0)])[::-1]+[(.117, 0)], (nx, -.27, 1.22), simple('pm', '#e9e1d3', .55)); cyl('cap', .017, .03, (nx, -.27, 1.415), br, .003); point((nx, -.27, 1.28), 6)
    curtain('cur', 1.2, 2.75, (-2.42, -.6, .02), translucent('cm', '#f2ece1', .45), 7, .05, 2, math.pi/2)
    sun((.6, 0, 1.2), (-2.6, -2.2, 2.5), 5, 1.8, (1, .9, .78)); world((.86, .92, 1), .85); area((-.3, -4.8, 2.5), (0, 0, 1), 3, 52, (1, .96, .91))
    return dict(aspect=.8, straight=dict(cx=.1, z0=-.42, width=2.35, dist=4.4, eye=1.35), angled=dict(loc=(2.0-.12, -3.7, 1.42), target=(.1, -.25), lens=50, shift_y=0))

def reading_corner():
    """Reading corner: a round bouclé chair, arc of sun and a tall plant on a clay-coloured wall."""
    shell(plaster('wall', '#b39a86', .05, .3), -2.4, 2.4, 5, 2.9, right=True, window=[(.6, 1.5, .1, 2.6)])
    mullions(-2.43, .6, 1.5, .1, 2.6, 2, 4, simple('frame', '#efe8de', .4))
    planks(-2.4, 2.4, -5, 0, wood('oak', '#77543a', '#b98d63', 'X', .4, 1, True), .16)
    rug('rug', 2.1, 2.1, (.15, -1.05, 0), fabric('wool', '#ddd0bd'), strands=110000, round_=True)
    b = fabric('bou', '#ece4d6', 'boucle'); cx, cy = .12, -.72; rot = -.35
    # barrel back: a padded band swept around the seat
    bm = bmesh.new(); N, M = 72, 28; G = []
    for i in range(N+1):
        a = math.radians(-28+236*i/N); u = abs(i/N-.5)*2; end = max(0, (u-.9)/.1); end = math.sqrt(max(0, 1-end*end)); hh = (.33+.12*(1-u**2.2)); row = []
        for k in range(M):
            q = 2*math.pi*k/M; sx = math.copysign(abs(math.cos(q))**.7, math.cos(q)); sz = math.copysign(abs(math.sin(q))**.6, math.sin(q))
            R = .345+(.085*sx)*max(.02, end)+.03*sz; z = .13+(hh*.5)*(1+sz*(.75+.25*end))
            p = Vector((R*math.cos(a), R*math.sin(a), z)); p += p.normalized()*noise.noise(p*7)*.005; row.append(bm.verts.new(p))
        G.append(row)
    for i in range(N):
        for k in range(M): j = (k+1) % M; bm.faces.new((G[i][k], G[i+1][k], G[i+1][j], G[i][j]))
    bm.faces.new(G[0]); bm.faces.new(G[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj('barrel', bm, b, True, (cx, cy, 0), (0, 0, rot)); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1
    lathe('seatb', smooth_prof([(0, .1), (.3, .1), (.345, .13), (.35, .2), (.345, .27), (.3, .3), (0, .3)]), (cx, cy, 0), b)
    lathe('seat', smooth_prof([(0, .29), (.25, .29), (.3, .31), (.318, .36), (.3, .415), (.22, .435), (0, .445)]), (cx+.03*math.sin(rot), cy-.03, 0), b)
    cyl('plinth', .26, .1, (cx, cy, 0), wood('pl', '#40291a', '#6f4a30', 'X'), .01)
    cushion('cu', .44, .44, .15, fabric('gr', '#77796b'), (cx+.03, cy+.1, .6), (-.5, .1, -.3), 5)
    # side table with a book and glass
    o = wood('wal', '#4b2f1d', '#8c6040', 'X', .35); tx, ty = -.62, -.62
    cyl('t', .2, .028, (tx, ty, .47), o, .01); cyl('tp', .035, .45, (tx, ty, .02), o, .004); cyl('tb', .15, .025, (tx, ty, 0), o, .008)
    book('b', .21, .15, .024, (tx-.02, ty, .498), simple('c', '#e0d6c4', .7), .3)
    vase('mug', [(.03, 0), (.04, .012), (.043, .05), (.042, .085)], (tx+.05, ty-.01, .522), simple('mg', '#3f4a44', .45, speckle=.3), .004)
    # floor lamp behind the table
    br = simple('brass', '#9c8560', .3, 1); lx, ly = -.8, -.3
    cyl('lb', .13, .02, (lx, ly, 0), br, .005); cyl('lp', .009, 1.36, (lx, ly, .02), br, .001); shade(lx, ly, 1.27, .19, .14, .24, translucent('sh', '#f5e9d4', .55)); point((lx, ly, 1.4), 8)
    # rubber plant
    px, py = .92, -.36; vase('pot', [(.12, 0), (.155, .08), (.17, .22), (.165, .3)], (px, py, 0), simple('pt', '#e6ddcf', .8, bump=.4, bscale=30), .012)
    cyl('soil', .15, .02, (px, py, .25), simple('soil', '#2e2118', 1, bump=1, bscale=90), .004)
    r = random.Random(12); st = simple('stem', '#5b4a35', .85); lf = leafmat('rub', '#26382a', '#4f6647', .15)
    for d, L in [((-.12, -.03, 1), 1.1), ((.14, -.08, 1), .9), ((.02, .06, 1), .72), ((-.3, -.18, 1), .62)]: branch('rb', (px, py, .26), d, L, st, lf, r, .19, .1, 34, .25, 0, .007, 0)
    sun((.35, 0, 1.25), (-2.43, -1.05, 2.45), 7, .7); world((.85, .92, 1), .65); area((.9, -4.6, 2.4), (0, 0, 1.1), 2.6, 58, (1, .95, .88))
    return dict(aspect=.8, straight=dict(cx=.05, z0=-.42, width=2.3, dist=4.3, eye=1.3), angled=dict(loc=(-2.0, -3.3, 1.35), target=(.08, -.3), lens=48, shift_y=-.02))

def scanned_sofa():
    """The sofa room again, with scanned oak, plaster, linen, table and plant, and cushions with real seams."""
    wallm = scan('wall', 'painted_plaster_wall', 2.6, '#d9cfc1', rough=.92, bump=.25, depth=.004, contrast=.35)
    shell(wallm, -3.1, 3.0, 5.6, 2.85, right=True, window=[(.55, 1.55, .3, 2.45), (1.95, 2.95, .3, 2.45)])
    fr = simple('frame', '#f2efe9', .4)
    mullions(-3.13, .55, 1.55, .3, 2.45, 2, 3, fr); mullions(-3.13, 1.95, 2.95, .3, 2.45, 2, 3, fr)
    planks(-3.1, 3.0, -5.6, 0, scan('oak', 'oak_veneer_01', 1.83, axis='X', rough=.42, bump=.15, depth=.0006, per_island=True, value=1.35), .19)
    rug('rug', 3.3, 2.1, (.05, -1.75, 0), fabric('wool', '#ddd5c6'), strands=150000)
    li = scan('linen', 'hessian_230', .3, '#beb3a0', rough=.95, bump=.8, depth=.0014, contrast=.55, sheen=.1); W, D = 2.5, .98; y = -.1-D/2
    pad('base', (W-.42, D-.04, .24), (0, y, .24), li, seed=1, puff=.5, grow=.012, res=.035)
    pad('back', (W-.4, .2, .62), (0, -.2, .47), li, seed=2, puff=.6, grow=.015, res=.035)
    for s in (-1, 1): pad('arm', (.21, D, .52), (s*(W/2-.105), y, .38), li, seed=3+s, puff=.7, grow=.02, res=.03)
    sw = (W-.42)/2
    for i, x in enumerate((-sw/2, sw/2)):
        pad('seat', (sw-.012, D-.24, .17), (x, y-.115, .44), li, seed=7+i, puff=1.7, grow=.055, rot=(.012, 0, (-1)**i*.004))
        pad('bk', (sw-.03, .17, .46), (x, -.415, .72), li, seed=11+i, puff=2.2, grow=.085, rot=(-.2, (-1)**i*.012, 0))
    for sx in (-1, 1):
        for sy in (-1, 1): cyl('leg', .022, .13, (sx*1.05, y+sy*.38, 0), wood('lg', '#4a3322', '#7a5638', 'Z'))
    ru = scan('rust', 'hessian_230', .3, '#7d5a47', rough=.95, bump=.8, depth=.0016, contrast=.6); sd = scan('sand', 'hessian_230', .55, '#a99a82', rough=.95, bump=.8, depth=.002, contrast=.6); ol = scan('olive', 'hessian_230', .3, '#67684f', rough=.95, bump=.8, depth=.0016, contrast=.6)
    cushion('c1', .52, .52, .18, ru, (-.75, -.6, .77), (-.36, .14, .16), 1, 4.5, -.13); cushion('c2', .5, .5, .17, sd, (-.42, -.69, .74), (-.46, -.1, -.12), 2, 4.5, -.13)
    cushion('c3', .6, .38, .16, ol, (.7, -.66, .7), (-.42, .06, -.1), 3, 4.5, -.13)
    place('coffee_table_round_01', (.2, -1.95, 0), .5, .85)
    place('wooden_bowl_01', (.38, -2.0, .42), .4, .95)
    book('b1', .3, .23, .03, (-.02, -1.9, .42), simple('bk1', '#cfc7b8', .7, bump=.2, bscale=400), .25); book('b2', .26, .2, .024, (-.02, -1.9, .45), simple('bk2', '#5f6157', .7, bump=.2, bscale=400), .1)
    place('ceramic_vase_02', (1.86, -.5, 0), .3, 1.5)
    place('pachira_aquatica_01', (1.86, -.5, .34), 2.2, 1.12, only='_a')
    lx, ly = -1.72, -.42; blk = simple('blk', '#1d1b19', .4, .6)
    cyl('lb', .14, .02, (lx, ly, 0), blk); cyl('lp', .008, 1.35, (lx, ly, .02), blk, .001)
    ribs = [(max(.02, .195*math.sin(math.pi*i/160))+.0022*abs(math.sin(math.pi*i/10)), .19-.18*math.cos(math.pi*i/160)) for i in range(161)]
    lathe('paper', ribs, (lx, ly, 1.3), translucent('paperm', '#f6ecd9', .6)); point((lx, ly, 1.49), 5, r=.05)
    sun((.7, 0, .9), (-3.13, -2.05, 2.25), 6.5, 1.1); world((.82, .9, 1), .75)
    area((.6, -5.3, 2.5), (0, 0, 1.0), 3.4, 75, (1, .96, .9), 2)
    return dict(aspect=1.6, straight=dict(cx=0, z0=-.52, width=4.4, dist=4.6, eye=1.25), angled=dict(loc=(-2.2, -4.2, 1.3), target=(-.02, -.4), lens=31, shift_y=-.035))

def slim_sofa(W, x, mat, legs, D=.86, seed=0, seat=.42, backs=2):
    """A light modern sofa on slim legs: thin arms, loose seat and back cushions with piped seams. Stands 8 cm off the wall."""
    y = -.08-D/2; arm = .13; sw = (W-2*arm)/backs
    pad('base', (W-.03, D-.06, .13), (x, y, seat-.2), mat, seed=seed, puff=.4, grow=.008, res=.035)
    pad('back', (W-2*arm+.02, .13, .5), (x, -.08-.075, seat+.1), mat, seed=seed+1, puff=.5, grow=.01, res=.035)
    for s in (-1, 1): pad('arm', (arm, D, .4), (x+s*(W-arm)/2, y, seat-.06), mat, seed=seed+3+s, puff=.6, grow=.012, res=.028)
    for i in range(backs):
        cx = x+(i-(backs-1)/2)*sw
        pad('seat', (sw-.008, D-.17, .15), (cx, y-.075, seat-.055), mat, seed=seed+7+i, puff=1.3, grow=.022, rot=(.01, 0, 0))
        pad('bk', (sw-.02, .14, .42), (cx, -.31, seat+.225), mat, seed=seed+11+i, puff=1.6, grow=.035, rot=(-.17, 0, 0))
    for sx in (-1, 1):
        for sy in (-1, 1): cyl('leg', .012, seat-.26, (x+sx*(W/2-.12), y+sy*(D/2-.1), 0), legs, .001, .02)
    return y

def basket(loc, r, h):
    m = scan('bask', 'hessian_230', .16, '#a1835a', rough=.95, bump=1, depth=.006, contrast=.8); pr = [(0, 0)]
    for i in range(121):
        t = i/120; pr.append((r*(.82+.2*math.sin(math.pi*min(1, t*.9+.08)))+.006*abs(math.sin(t*math.pi*h/.026)), t*h))
    pr += [(r*.84, h), (r*.8, h*.8), (0, h*.8)]
    lathe('basket', pr, loc, m); cyl('soil', r*.82, .02, (loc[0], loc[1], loc[2]+h*.8), simple('soil', '#2e2118', 1, bump=1, bscale=90), .004)

def jute_rug(loc, r):
    pr = [(0, .0)]+[(r*i/900, .008+.0045*abs(math.sin(i/900*r*math.pi/.021))) for i in range(1, 900)]+[(r, .001)]
    lathe('jute', pr, (loc[0], loc[1], .001), scan('jute', 'hessian_230', .2, '#d3c19f', rough=1, bump=1, depth=.004, contrast=.5), 160)

def round_table(loc, r, h, mat, legs=3, splay=.07):
    x, y, z = loc; cyl('top', r, .028, (x, y, h-.028), mat, .01)
    for i in range(legs):
        a = 2*math.pi*(i+.25)/legs; c, s = math.cos(a), math.sin(a); tube('tl', [(x+c*r*.62, y+s*r*.62, h-.02), (x+c*(r*.62+splay), y+s*(r*.62+splay), 0)], .019, mat, taper=.6, smooth=False)

def arc_lamp_sofa():
    """Cream sofa under a wide empty wall, with a brass arc lamp, a plant in a basket and a jute rug."""
    shell(scan('wall', 'painted_plaster_wall', 2.6, '#dccfbd', rough=.92, bump=.15, depth=.003, contrast=.2), -2.3, 2.3, 5, 3.1, right=True, window=[(.7, 1.9, .3, 2.8)])
    planks(-2.3, 2.3, -5, 0, scan('oak', 'oak_veneer_01', 1.83, axis='X', rough=.45, bump=.15, depth=.0006, per_island=True, value=1.45), .16)
    ok = scan('oakf', 'oak_veneer_01', 1.2, axis='X', rough=.4, bump=.12, depth=.0005, value=1.3); okz = scan('oakz', 'oak_veneer_01', 1.2, axis='Z', rough=.4, bump=.12, depth=.0005, value=1.3)
    li = scan('linen', 'hessian_230', .26, '#c9bfae', rough=.95, bump=.7, depth=.0012, contrast=.45, sheen=.1)
    slim_sofa(1.8, 0, li, okz)
    cushion('c1', .46, .46, .15, scan('sand', 'hessian_230', .4, '#a59a86', rough=.95, bump=.8, depth=.002, contrast=.6), (-.52, -.5, .7), (-.36, .1, .1), 1, 4.2, -.12)
    cushion('c2', .44, .44, .15, scan('rust', 'hessian_230', .3, '#80604f', rough=.95, bump=.8, depth=.0016, contrast=.6), (.5, -.5, .69), (-.36, -.08, -.08), 2, 4.2, -.12)
    jute_rug((.05, -1.35, 0), 1.15); round_table((.12, -1.42, 0), .4, .36, ok)
    vase('v', [(.035, 0), (.075, .05), (.08, .11), (.045, .17), (.028, .2), (.034, .215)], (.2, -1.4, .36), simple('cer', '#e9e2d5', .5, bump=.3, bscale=30, speckle=.25), .005)
    r = random.Random(8); st = simple('st', '#6d5a40', .9)
    for d in ((-.3, 0, 1), (.2, .1, 1), (.05, -.2, 1)): branch('tw', (.2, -1.4, .5), d, r.uniform(.24, .34), st, leafmat('dry', '#a88a58', '#cdb98c', .35), r, .028, .012, 60, .5, 1, .0016, .1)
    book('b', .24, .18, .024, (-.06, -1.46, .36), simple('bk', '#b7ab97', .8, bump=.2, bscale=400), .3)
    basket((-1.06, -.36, 0), .19, .34); place('pachira_aquatica_01', (-1.06, -.36, .26), 1.2, 1.12, only='_a')
    br = simple('brass', '#a08455', .3, 1); lx, ly = 1.1, -.34
    cyl('lb', .14, .022, (lx, ly, 0), br, .006); tube('arc', [(lx, ly, .02), (lx, ly, 1.25)]+[(lx-.2+.2*math.cos(t*math.pi/32), ly, 1.25+.29*math.sin(t*math.pi/32)) for t in range(1, 25)]+[(lx-.4, ly, 1.43)], .009, br, smooth=False)
    dome = [(.165*math.sin(a), .13*math.cos(a)) for a in [math.pi/2*i/24 for i in range(24, -1, -1)]]
    lathe('dome', dome+[(max(0, q-.004), z-.004) for q, z in reversed(dome)], (lx-.4, ly, 1.3), simple('dm', '#efe8dc', .45)); point((lx-.4, ly, 1.34), 5)
    sun((.35, 0, 1.7), (-2.3, -1.6, 3.15), 2.6, 5, (1, .88, .74)); world((.86, .92, 1), .85); area((.4, -4.7, 2.6), (0, 0, 1.2), 3, 74, (1, .95, .88))
    return dict(aspect=.8, straight=dict(cx=0, z0=-.5, width=2.8, dist=4.6, eye=1.2), angled=dict(loc=(-1.9, -3.9, 1.25), target=(.02, -.3), lens=48, shift_y=.03), exposure=.45)

def egg_chair(loc, mat, legm, rot=0):
    """A round shell chair: a bowl that rises at the back, with a loose seat cushion."""
    bm = bmesh.new(); N, M = 96, 30; G = []
    for j in range(M+1):
        row = []
        for i in range(N):
            a = 2*math.pi*i/N; back = (1+math.sin(a))/2; T = math.radians(62+66*back**1.25); t = T*j/M
            row.append(bm.verts.new((.43*math.sin(t)*math.cos(a), .40*math.sin(t)*math.sin(a)+.05*back*(j/M)**2, .36*(1-math.cos(t)))))
        G.append(row)
    for j in range(M):
        for i in range(N):
            k = (i+1) % N
            if j == 0:
                if i == 0: bm.faces.new(G[1])
            else: bm.faces.new((G[j][i], G[j][k], G[j+1][k], G[j+1][i]))
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj('egg', bm, mat, True, (loc[0], loc[1], loc[2]+.2), (0, 0, rot)); x = o.modifiers.new('t', 'SOLIDIFY'); x.thickness = .05; x.offset = -1
    x = o.modifiers.new('b', 'BEVEL'); x.width = .02; x.segments = 4; x.limit_method = 'ANGLE'; x = o.modifiers.new('s', 'SUBSURF'); x.levels = x.render_levels = 1
    lathe('eggseat', smooth_prof([(0, .1), (.24, .1), (.31, .13), (.325, .165), (.29, .2), (.18, .218), (0, .222)]), (loc[0], loc[1]-.03, loc[2]+.26), mat)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p = Matrix.Rotation(rot, 3, 'Z') @ Vector((sx, sy, 0)); tube('el', [(loc[0]+p.x*.13, loc[1]+p.y*.13, .235), (loc[0]+p.x*.27, loc[1]+p.y*.25, 0)], .014, legm, taper=.65, smooth=False)

def brown_lounge():
    """A round chair and a walnut table against a deep brown wall, with one patch of sun."""
    shell(scan('wall', 'painted_plaster_wall', 2.6, '#665a50', rough=.9, bump=.12, depth=.003, contrast=.18), -2.2, 2.2, 5, 3.1, right=True, window=[(1.35, 2.15, .7, 2.5)])
    planks(-2.2, 2.2, -5, 0, scan('ash', 'oak_veneer_01', 1.83, '#cdbfab', axis='X', rough=.45, bump=.15, depth=.0006, per_island=True, contrast=.5), .17)
    te = scan('teddy', 'curly_teddy_natural', .33, '#cbb699', rough=1, bump=.9, depth=.004, contrast=.9, sheen=.2); wa = scan('wal', 'walnut_veneer', .9, axis='X', rough=.35, bump=.12, depth=.0005, value=.62)
    dk = simple('dk', '#2b1d15', .45); egg_chair((-.5, -.72, 0), te, dk, -.45)
    round_table((.42, -.62, 0), .27, .44, wa, 3, .06)
    book('b', .24, .17, .02, (.42, -.62, .44), simple('bk', '#ddd4c5', .7, bump=.2, bscale=400), .25); book('b2', .2, .15, .016, (.43, -.62, .46), simple('bk2', '#e9e3d8', .7), .05)
    px, py = .72, -.4; cyl('cord', .003, 1.3, (px, py, 1.8), simple('cord', '#1c1613', .6), .0005)
    pr = smooth_prof([(.016, .17), (.03, .14), (.1, .1), (.15, .05), (.158, .0)]); lathe('pend', pr+[(q-.004, z) for q, z in reversed(pr)], (px, py, 1.63), simple('pm', '#5f4a3a', .4)); point((px, py, 1.68), 3.5)
    sun((.62, 0, 1.0), (-2.2, -1.75, 1.65), 6.5, .9, (1, .84, .66)); world((.86, .92, 1), .6); area((.6, -4.7, 2.5), (0, 0, 1.2), 2.8, 78, (1, .95, .88))
    return dict(aspect=.8, straight=dict(cx=-.03, z0=-.45, width=2.45, dist=4.4, eye=1.15), angled=dict(loc=(-1.75, -3.6, 1.2), target=(.08, -.25), lens=50, shift_y=.0), exposure=.45)

def twin_lamps():
    """Evening light: a taupe sofa between two ceramic lamps on slim black tables."""
    shell(scan('wall', 'painted_plaster_wall', 2.6, '#d9d3c8', rough=.92, bump=.12, depth=.003, contrast=.15), -2.4, 2.4, 5, 3.1, right=True)
    planks(-2.4, 2.4, -5, 0, scan('walf', 'walnut_veneer', 1.8, axis='X', rough=.3, bump=.12, depth=.0005, per_island=True, value=.6), .15)
    slim_sofa(1.62, 0, scan('taupe', 'hessian_230', .26, '#a1988b', rough=.95, bump=.7, depth=.0012, contrast=.5, sheen=.1), simple('dk', '#2b1d15', .45), seed=30)
    cm = scan('cush', 'hessian_230', .3, '#b3a99a', rough=.95, bump=.8, depth=.0016, contrast=.6)
    for s in (-1, 1):
        cushion('c', .44, .44, .15, cm, (s*.48, -.5, .69), (-.36, -s*.12, -s*.12), 40+s, 4.2, -.12)
        x, y = s*1.08, -.36; bl = simple('blk', '#191715', .4, .5); cyl('tt', .19, .014, (x, y, .5), bl, .004); cyl('tp', .011, .49, (x, y, .01), bl, .001); cyl('tb', .15, .012, (x, y, 0), bl, .004)
        vase('lb', [(.055, 0), (.082, .05), (.075, .11), (.036, .19), (.018, .25), (.014, .29)], (x, y, .514), simple('cer', '#ece6da', .3, bump=.15, bscale=20), .004)
        lathe('sh', [(.145, 0), (.14, .18), (.138, .18), (.143, 0), (.145, 0)], (x, y, .8), translucent('shm', '#f5ead6', .55)); point((x, y, .89), 9, (1, .7, .42), .035)
    rug('rug', 2.9, 1.5, (0, -1.15, 0), fabric('wool', '#ece7de'), strands=130000, length=.006)
    world((.8, .87, 1), .5); area((-.8, -4.7, 2.7), (0, 0, 1.2), 3, 62, (1, .96, .92))
    return dict(aspect=.8, straight=dict(cx=0, z0=-.5, width=2.8, dist=4.6, eye=1.15), angled=dict(loc=(-1.9, -3.9, 1.2), target=(.02, -.3), lens=48, shift_y=.03), exposure=.6)

ROOMS = {f.__name__.replace('_', '-'): f for f in (linen_sofa, stone_console, calm_bedroom, reading_corner, scanned_sofa, arc_lamp_sofa, brown_lounge, twin_lamps)}

import catalog
ROOMS.update(catalog.ROOMS)

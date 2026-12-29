"""Turns finished renders into the files the app loads.

Usage: python3 tools/rooms3d/pack.py <renders folder> [photos folder] [room ...]      (needs: pip install numpy opencv-python-headless)

[photos folder] holds <room>-straight.png and <room>-angled.png: the renders after an image model gave them a photo look.
They are drawn over the renders and already mirrored where a room is. Rooms without them use the plain render.
Naming rooms only rewrites those rooms' picture files, for a quick look; rooms3d.js is then left alone.

<renders folder>/<room>/ is what render.py wrote. Writes rooms/<room>.js, rooms/<room>-angled.js rooms/thumbs/<room>.jpg and rooms/rooms3d.js."""
import base64, json, pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = pathlib.Path(sys.argv[1])
PHOTOS = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
ONLY = sys.argv[3:]
# artX, artY = where art hangs by default (1600 x 1000 units, tall rooms fill 400 to 1200)
# shadow = what a framed picture throws on the wall, in cm: sun from the left, so to the right and down
ROOMS = [
    dict(id='arc-lamp-sofa', kind='living', name='Arc lamp sofa', artX=800, artY=270, shadow=dict(x=2.4, y=2.4, blur=5, a=.28), note='The sofa is 71 inches wide.'),
    dict(id='brown-lounge', kind='living', name='Brown lounge', artX=690, artY=330, shadow=dict(x=2.4, y=2.6, blur=5, a=.42), note='The table is 21 inches wide and 17 inches tall.'),
    dict(id='twin-lamps', kind='living', name='Twin lamps', artX=800, artY=290, shadow=dict(x=0, y=3.2, blur=6, a=.3), note='The sofa is 64 inches wide.'),
]
# The rooms of catalog.py come after these, as soon as they are rendered at full size.
CATALOG = json.loads(pathlib.Path(__file__).with_name('catalog.json').read_text())
ROOMS += [dict(m, id=k) for k, m in CATALOG.items() if (SRC / k / 'done').exists()]
# Finished rooms that are not in the app. Move one up to ROOMS to add it.
HELD_BACK = [
    dict(id='scanned-sofa', name='Scanned sofa', artY=235, shadow=dict(x=3.2, y=2.2, blur=2.6, a=.34), note='The sofa is 98 inches wide.'),
    dict(id='linen-sofa', name='Linen sofa', artY=235, shadow=dict(x=3.2, y=2.2, blur=2.6, a=.34), note='The sofa is 98 inches wide.'),
    dict(id='stone-console', name='Stone console', artX=745, artY=235, shadow=dict(x=3.2, y=2.2, blur=2.6, a=.34), note='The console is 59 inches wide and 31 inches tall.'),
    dict(id='calm-bedroom', name='Calm bedroom', artX=745, artY=270, shadow=dict(x=2.6, y=2.2, blur=4, a=.3), note='The headboard is 72 inches wide.'),
    dict(id='reading-corner', name='Reading corner', artX=810, artY=245, shadow=dict(x=3.2, y=2.2, blur=2.6, a=.36), note='The chair is 34 inches wide.'),
]
url = lambda kind, b: f'data:image/{kind};base64,{base64.b64encode(b).decode()}'
jpg = lambda im, q=88: url('jpeg', cv2.imencode('.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, q, cv2.IMWRITE_JPEG_PROGRESSIVE, 1, cv2.IMWRITE_JPEG_OPTIMIZE, 1])[1].tobytes())
png = lambda im: url('png', cv2.imencode('.png', np.round(im / 17).astype(np.uint8) * 17, [cv2.IMWRITE_PNG_COMPRESSION, 9])[1].tobytes())
hexa = lambda c: '#%02x%02x%02x' % tuple(int(v) for v in c[::-1])


def put(name, data):
    f = ROOT / f'rooms/{name}.js'
    f.write_text(f'(window.WM_MODEL_DATA = window.WM_MODEL_DATA || {{}})[{json.dumps(name)}] = {json.dumps(data)};\n')
    print(f'{name:24} {f.stat().st_size // 1024} KB')


def follow(render, photo, mask):
    """Moves the mask the way outlines moved between the render and the photo (a few pixels at most)."""
    def lines(im):
        g = cv2.createCLAHE(3, (8, 8)).apply(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)); return cv2.GaussianBlur(g, (0, 0), 1.2)
    f = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f.setVariationalRefinementAlpha(40)
    v = f.calc(lines(render), lines(photo), None); back = f.calc(lines(photo), lines(render), None)   # back: where each photo pixel was in the render
    yy, xx = np.mgrid[:mask.shape[0], :mask.shape[1]].astype(np.float32)
    miss = np.hypot(*(cv2.remap(v, xx + back[..., 0], yy + back[..., 1], cv2.INTER_LINEAR) + back).transpose(2, 0, 1))
    edge = cv2.dilate(cv2.morphologyEx(mask, cv2.MORPH_GRADIENT, np.ones((3, 3))), np.ones((7, 7))) > 40
    ok = (edge & (miss < 1.5) & (np.hypot(*back.transpose(2, 0, 1)) < mask.shape[1] / 60)).astype(np.float32)   # trust it only on outlines where both directions agree
    s = mask.shape[1] / 100; n = cv2.GaussianBlur(ok, (0, 0), s); back = cv2.GaussianBlur(back * ok[..., None], (0, 0), s) / (n + .01)[..., None]
    return cv2.remap(mask, xx + back[..., 0], yy + back[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def borders(photo, wall):
    """The straight lines where the wall meets skirting, ceiling and side walls, as (point, point, inward normal), moved to where the photo has them."""
    h, w = wall.shape; hull = cv2.convexHull(cv2.findNonZero((wall > 127).astype(np.uint8)))
    p = cv2.approxPolyDP(hull, w / 250, True)[:, 0].astype(np.float32); mid = p.mean(0)
    im = cv2.GaussianBlur(photo, (0, 0), 1).astype(np.float32); W = cv2.GaussianBlur(wall, (0, 0), 1); found = []
    for a, b in zip(p, np.roll(p, -1, 0)):
        size = np.hypot(*(b - a)); edge = any(max(a[i], b[i]) < 3 or min(a[i], b[i]) > z - 4 for i, z in ((0, w), (1, h)))
        if size < w / 12 or edge: continue
        n = np.array([a[1] - b[1], b[0] - a[0]]) / size; n = n if (mid - a) @ n > 0 else -n
        t = np.linspace(.02, .98, 400)[:, None]; look = lambda im, q: cv2.remap(im, q[:, 0].astype(np.float32), q[:, 1].astype(np.float32), cv2.INTER_LINEAR).reshape(len(q), -1)
        bare = look(W, a + (b - a) * t + n * w / 90)[:, 0] > 200   # where no furniture stands in front of the line
        if bare.sum() < 40: continue
        t = t[bare]; reach = max(4, round(w / 130)); o = np.arange(-reach * 2, reach * 2 + 1) / 2
        step = np.stack([np.abs(look(im, a + (b - a) * t + n * (d + 1.5)) - look(im, a + (b - a) * t + n * (d - 1.5))).max(1).clip(0, 40) for d in o])
        best = max(((step[np.clip(np.round((i + (j - i) * t[:, 0])).astype(int), 0, len(o) - 1), np.arange(len(t))].mean() - .25 * (abs(o[i]) + abs(o[j])) / 2, i, j) for i in range(len(o)) for j in range(len(o)) if abs(i - j) <= reach))
        a2, b2 = a + n * o[best[1]], b + n * o[best[2]]; n = np.array([a2[1] - b2[1], b2[0] - a2[0]]) / np.hypot(*(b2 - a2)); found.append((a2, b2, n if (mid - a2) @ n > 0 else -n))
    return found


def cutout(photo, wall, render, things):
    """The wall mask of a render, fitted to the photo made from it, where outlines moved by a few pixels.
    Near each outline a pixel counts as wall as far as its colour is nearer the wall's than the object's, both measured close by."""
    h, w = photo.shape[:2]
    lines = borders(photo, cv2.resize(wall, (w, h), interpolation=cv2.INTER_LINEAR))
    wall = follow(cv2.resize(render, (w, h), interpolation=cv2.INTER_AREA), photo, cv2.resize(wall, (w, h), interpolation=cv2.INTER_LINEAR))
    r = max(3, round(w / 200)); k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    yes = (cv2.erode(wall, k) > 250).astype(np.float32); no = (cv2.dilate(wall, k) < 5).astype(np.float32)
    im = photo.astype(np.float32)
    def near(sure):
        s = r * 1.6; n = cv2.GaussianBlur(sure, (0, 0), s)
        return cv2.GaussianBlur(im * sure[..., None], (0, 0), s) / np.maximum(n, 1e-4)[..., None], n
    (a, na), (b, nb) = near(yes), near(no)
    d = a - b; t = ((im - b) * d).sum(2) / np.maximum((d * d).sum(2), 1)
    t = np.clip((t - .15) / .7, 0, 1)
    sure = np.clip((np.sqrt((d * d).sum(2)) - 12) / 25, 0, 1) * (na > .004) * (nb > .004)   # too alike to tell, or thin twigs: keep the render's outline
    m = sure * t + (1 - sure) * wall / 255
    m = np.where(yes > 0, 1, np.where(no > 0, 0, m))
    # outline.py's furniture cut-out is sharper, so it decides close to the furniture it found; what it missed (some plants, twigs) keeps the outline above
    if things is not None:
        things = cv2.resize(things, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        disc = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * round(n) + 1,) * 2)
        hull = np.zeros((h, w), np.uint8); cv2.fillConvexPoly(hull, cv2.convexHull(cv2.findNonZero((wall > 127).astype(np.uint8))), 1)
        R = w / 55; close = cv2.dilate((things > .5).astype(np.uint8), disc(R))
        missed = cv2.morphologyEx(((wall < 127) & (hull > 0) & (close == 0)).astype(np.uint8), cv2.MORPH_OPEN, disc(2))
        # bare wall that a leaf covered in the render: as smooth and nearly the same colour as the wall beside it
        wide = cv2.GaussianBlur(im * yes[..., None], (0, 0), R) / np.maximum(cv2.GaussianBlur(yes, (0, 0), R), 1e-3)[..., None]
        plain = (np.abs(im - wide).max(2) < 16) & (cv2.dilate(photo, disc(2)).max(2).astype(int) - cv2.erode(photo, disc(2)).max(2) < 14)
        plain = cv2.morphologyEx((plain & (things < .2) & (hull > 0) & (cv2.dilate(yes, disc(R)) > 0)).astype(np.uint8), cv2.MORPH_OPEN, disc(3))
        m = np.maximum(m, cv2.GaussianBlur(cv2.dilate(plain, disc(3)).astype(np.float32), (0, 0), 1) * (things < .3))
        use = cv2.GaussianBlur((close & hull & (1 - cv2.dilate(missed, disc(R * 1.3)))).astype(np.float32), (0, 0), 1)
        m = m * (1 - use) + use * np.clip((1 - things) * 1.6 - .3, 0, 1) * hull
    # inside anything broad (a lamp shade, a globe, a chair) there is no wall, even where it is as pale and plain as one
    disc = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * round(n) + 1,) * 2)
    solid = cv2.erode(cv2.morphologyEx((wall < 100).astype(np.uint8), cv2.MORPH_OPEN, disc(w / 100)), disc(w / 300))
    # a woven lampshade: many small holes, but round and full as a whole, so it is kept as it is
    fine = cv2.GaussianBlur((cv2.morphologyEx(wall, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 100).astype(np.float32), (0, 0), w / 80)
    full = cv2.morphologyEx(cv2.morphologyEx((wall < 100).astype(np.uint8), cv2.MORPH_CLOSE, disc(w / 70)), cv2.MORPH_OPEN, disc(w / 35))
    for c in cv2.findContours(full, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
        blob = cv2.drawContours(np.zeros((h, w), np.uint8), [c], -1, 1, -1); x, y, bw, bh = cv2.boundingRect(c)
        if y > h * .02 and y + bh < h * .5 and cv2.contourArea(c) > .93 * cv2.contourArea(cv2.convexHull(c)) and fine[blob > 0].mean() > .15 and (wall[blob > 0] < 100).mean() > .5: solid = np.maximum(solid, blob)
    m = np.where(solid > 0, 0, m).astype(np.float32)
    # and a gap between two things that shows wall in the render, in the wall's colour, is wall
    n = cv2.GaussianBlur(yes, (0, 0), w / 55); wide = cv2.GaussianBlur(im * yes[..., None], (0, 0), w / 55) / np.maximum(n, 1e-3)[..., None]
    gap = cv2.erode((wall > 200).astype(np.uint8), disc(w / 250)) & (np.abs(cv2.GaussianBlur(im, (0, 0), 1) - wide).max(2) < 30)
    m = np.maximum(m, cv2.GaussianBlur(gap.astype(np.float32), (0, 0), 1))
    # between the fronds of a palm: whatever has the wall's colour is wall
    m = np.maximum(m, np.clip((42 - np.abs(im - wide).max(2)) / 22, 0, 1) * np.clip((fine - .15) / .06, 0, 1) * (cv2.dilate(solid, disc(w / 100)) == 0))
    # rule the wall's own borders straight: just inside one, a pixel is wall when the wall a little further in is
    yy, xx = np.mgrid[:h, :w].astype(np.float32); D = w / 70; clear = 1 if things is None else 1 - things
    for a, b, n in lines:
        d = (xx - a[0]) * n[0] + (yy - a[1]) * n[1]; band = (d > -1) & (d < D)
        inner = cv2.remap(m, (xx + n[0] * (D - d)).astype(np.float32), (yy + n[1] * (D - d)).astype(np.float32), cv2.INTER_LINEAR)
        m = np.where(band, np.maximum(m, inner * clear * (solid == 0)), m)
    for a, b, n in lines: m = (m * np.clip((xx - a[0]) * n[0] + (yy - a[1]) * n[1] + .5, 0, 1)).astype(np.float32)
    return (cv2.GaussianBlur(m.astype(np.float32), (0, 0), .8) * 255).astype(np.uint8)


THUMBS = ROOT / 'rooms/thumbs'
THUMBS.mkdir(exist_ok=True)


def pack(r):
    """Writes one room's files and returns its line in rooms3d.js."""
    d = SRC / r['id']
    info = json.loads((d / 'room.json').read_text())
    img, ang, light = (cv2.imread(str(d / f'{n}.png')) for n in ('straight', 'angled', 'light'))
    wall, awall = (cv2.imread(str(d / f'{n}-wall.png'), 0) for n in ('straight', 'angled'))
    tall = info['aspect'] < 1
    if r.get('flip'):   # mirrored, so the light comes from the right
        img, ang, light, wall, awall = (a[:, ::-1].copy() for a in (img, ang, light, wall, awall))
        q = [[1 - x, y] for x, y in info['quad']]; info['quad'] = [q[1], q[0], q[3], q[2]]
        r = dict(r, artX=1600 - r['artX'], shadow=dict(r['shadow'], x=-r['shadow']['x']))
    photo = PHOTOS and (PHOTOS / f"{r['id']}-straight.png").exists()
    if photo:
        size, asize, msize, amsize = ((a.shape[1], a.shape[0]) for a in (img, ang, wall, awall))
        old = img, ang
        img, ang = (cv2.resize(cv2.imread(str(PHOTOS / f"{r['id']}-{v}.png")), z, interpolation=cv2.INTER_AREA) for v, z in (('straight', size), ('angled', asize)))
        wall, awall = (cv2.resize(cutout(i, m, o, cv2.imread(str(PHOTOS / f"{r['id']}-{v}-obj.png"), 0)), z, interpolation=cv2.INTER_AREA) for i, m, o, z, v in ((img, wall, old[0], msize, 'straight'), (ang, awall, old[1], amsize, 'angled')))
    w, h, x0, uw = (400, 500, 400, 800) if tall else (800, 500, 0, 1600)
    small = cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
    lm = cv2.resize(light, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
    bare = cv2.erode(cv2.resize(wall, (w, h), interpolation=cv2.INTER_AREA), np.ones((5, 5))) > 250
    # white wall = 255 x gain x (this wall / 255) ^ power, fitted per colour channel
    if photo:   # a photo's light is not the render's: keep most of its own contrast (less on dark walls, where noise would show) and match only the brightness
        lum = float(np.median(small[bare])) / 255; q = float(np.interp(lum, [.15, .3, .6], [.4, .6, .85]))
        fit = [(q, np.log(np.percentile(lm[bare][:, c], 80) / 255) - q * np.log(max(np.percentile(small[bare][:, c], 80), 2) / 255)) for c in (2, 1, 0)]
    else: fit = [np.polyfit(np.log(np.maximum(small[bare][:, c], 2) / 255), np.log(np.maximum(lm[bare][:, c], 2) / 255), 1) for c in (2, 1, 0)]
    power, gain = [round(float(f[0]), 4) for f in fit], [round(float(np.exp(f[1])), 4) for f in fit]
    err = max(np.abs(255 * g * (small[bare][:, c] / 255) ** p - lm[bare][:, c]).mean() for c, g, p in zip((2, 1, 0), gain, power))
    if photo:   # the light on the art follows the photo's own wall; behind furniture it stays as rendered
        own = np.stack([255 * gain[2 - c] * (np.maximum(small[..., c], 1) / 255) ** power[2 - c] for c in range(3)], 2)
        m = cv2.erode(bare.astype(np.uint8), np.ones((3, 3))).astype(np.float32); n = cv2.GaussianBlur(m, (0, 0), 2.5)
        own = cv2.GaussianBlur(np.clip(own, 0, 255) * m[..., None], (0, 0), 2.5) / np.maximum(n, 1e-3)[..., None]
        n = np.clip(n * 2 - .6, 0, 1)[..., None]; lm = own * n + lm * (1 - n)
    # lift the light on the art a little, so white paper looks white where art hangs by default
    ay, ax = r['artY'] // 2, (r.get('artX', 800) - x0) // 2
    lm = np.clip(lm * min(1.25, 228 / np.median(lm[ay - 30:ay + 30, ax - 30:ax + 30], (0, 1)).max()), 0, 255)
    print(f"{r['id']:24} gain {gain} power {power} average repaint error {err:.1f} of 255")
    # the wall's height above the skirting board, in cm
    per = info['widthCm'] / uw
    seen = info['widthCm'] / info['aspect'] - info['floorCm'] - 9
    put(r['id'], dict(img=jpg(img), wall=png(wall), light=dict(shadow=r['shadow'], gain=gain, power=power, map=jpg(lm.astype(np.uint8), 92))))
    put(r['id'] + '-angled', dict(img=jpg(ang), wall=png(awall)))
    tw = cv2.resize(img, (240, 300) if tall else (420, 262), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(THUMBS / f"{r['id']}.jpg"), tw, [cv2.IMWRITE_JPEG_QUALITY, 82, cv2.IMWRITE_JPEG_OPTIMIZE, 1])
    px, floor = small[bare], small[-12:, :].mean((0, 1))
    return {k: v for k, v in dict(
        id=r['id'], name=r['name'], kind=r['kind'], photo=True, tall=tall, wallWidthCm=round(per * 1600), wallCm=[round(info['widthCm']), round(seen)],
        artX=r.get('artX'), artY=r['artY'], floorY=round(1000 * (1 - info['floorCm'] / (info['widthCm'] / info['aspect']))), wall=[hexa(np.percentile(px, 70, 0)), hexa(np.percentile(px, 35, 0))], floor=hexa(floor),
        sizeNote='A 3D room built to real size. ' + r['note'], quad=[[round(x0 + x * uw, 2), round(y * 1000, 2)] for x, y in info['quad']],
        thumb=f"rooms/thumbs/{r['id']}.jpg").items() if v is not None}


with ProcessPoolExecutor(4) as pool: out = list(pool.map(pack, [r for r in ROOMS if not ONLY or r['id'] in ONLY]))
if not ONLY: (ROOT / 'rooms/rooms3d.js').write_text(
    "/* WallMuse's own 3D rooms, listed before the photo rooms. Made by tools/rooms3d/pack.py, so change them there.\n"
    ' * floorY = where the floor meets the wall, from the top, in the same units as artY.\n'
    ' * quad = where the four corners of the straight picture land in the side view, in 1600 x 1000 units. */\n'
    'window.WM_PHOTO_ROOMS = [\n' + ',\n'.join(json.dumps(o) for o in out) + '\n].concat(window.WM_PHOTO_ROOMS || []);\n')

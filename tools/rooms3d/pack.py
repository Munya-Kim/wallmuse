"""Turns finished renders into the files the app loads.

Usage: python3 tools/rooms3d/pack.py <renders folder> [photos folder] [room ...]      (needs: pip install numpy opencv-python-headless)

[photos folder] holds <room>-straight.png and <room>-angled.png: the renders after an image model gave them a photo look.
They are drawn over the renders and already mirrored where a room is. Rooms without them use the plain render.
Naming rooms only rewrites those rooms' picture files, for a quick look; rooms3d.js is then left alone.

<renders folder>/<room>/ is what render.py wrote. Writes rooms/<room>.js, rooms/<room>-angled.js rooms/thumbs/<room>.jpg and rooms/rooms3d.js."""
import base64, json, pathlib, sys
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


def cutout(photo, wall, render, things):
    """The wall mask of a render, fitted to the photo made from it, where outlines moved by a few pixels.
    Near each outline a pixel counts as wall as far as its colour is nearer the wall's than the object's, both measured close by."""
    h, w = photo.shape[:2]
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
    return (cv2.GaussianBlur(m.astype(np.float32), (0, 0), .8) * 255).astype(np.uint8)


out = []
THUMBS = ROOT / 'rooms/thumbs'
THUMBS.mkdir(exist_ok=True)
for r in ROOMS:
    if ONLY and r['id'] not in ONLY: continue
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
    out.append({k: v for k, v in dict(
        id=r['id'], name=r['name'], kind=r['kind'], photo=True, tall=tall, wallWidthCm=round(per * 1600), wallCm=[round(info['widthCm']), round(seen)],
        artX=r.get('artX'), artY=r['artY'], wall=[hexa(np.percentile(px, 70, 0)), hexa(np.percentile(px, 35, 0))], floor=hexa(floor),
        sizeNote='A 3D room built to real size. ' + r['note'], quad=[[round(x0 + x * uw, 2), round(y * 1000, 2)] for x, y in info['quad']],
        thumb=f"rooms/thumbs/{r['id']}.jpg").items() if v is not None})
if not ONLY: (ROOT / 'rooms/rooms3d.js').write_text(
    "/* WallMuse's own 3D rooms, listed before the photo rooms. Made by tools/rooms3d/pack.py, so change them there.\n"
    ' * quad = where the four corners of the straight picture land in the side view, in 1600 x 1000 units. */\n'
    'window.WM_PHOTO_ROOMS = [\n' + ',\n'.join(json.dumps(o) for o in out) + '\n].concat(window.WM_PHOTO_ROOMS || []);\n')

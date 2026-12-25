"""Turns finished renders into the files the app loads.

Usage: python3 tools/rooms3d/pack.py <renders folder>      (needs: pip install numpy opencv-python-headless)

<renders folder>/<room>/ is what render.py wrote. Writes rooms/<room>.js, rooms/<room>-angled.js rooms/thumbs/<room>.jpg and rooms/rooms3d.js."""
import base64, json, pathlib, sys
import cv2
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = pathlib.Path(sys.argv[1])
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


out = []
THUMBS = ROOT / 'rooms/thumbs'
THUMBS.mkdir(exist_ok=True)
for r in ROOMS:
    d = SRC / r['id']
    info = json.loads((d / 'room.json').read_text())
    img, ang, light = (cv2.imread(str(d / f'{n}.png')) for n in ('straight', 'angled', 'light'))
    wall, awall = (cv2.imread(str(d / f'{n}-wall.png'), 0) for n in ('straight', 'angled'))
    tall = info['aspect'] < 1
    if r.get('flip'):   # mirrored, so the light comes from the right
        img, ang, light, wall, awall = (a[:, ::-1].copy() for a in (img, ang, light, wall, awall))
        q = [[1 - x, y] for x, y in info['quad']]; info['quad'] = [q[1], q[0], q[3], q[2]]
        r = dict(r, artX=1600 - r['artX'], shadow=dict(r['shadow'], x=-r['shadow']['x']))
    w, h, x0, uw = (400, 500, 400, 800) if tall else (800, 500, 0, 1600)
    small = cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
    lm = cv2.resize(light, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
    bare = cv2.erode(cv2.resize(wall, (w, h), interpolation=cv2.INTER_AREA), np.ones((5, 5))) > 250
    # white wall = 255 x gain x (this wall / 255) ^ power, fitted per colour channel
    fit = [np.polyfit(np.log(np.maximum(small[bare][:, c], 2) / 255), np.log(np.maximum(lm[bare][:, c], 2) / 255), 1) for c in (2, 1, 0)]
    power, gain = [round(float(f[0]), 4) for f in fit], [round(float(np.exp(f[1])), 4) for f in fit]
    err = max(np.abs(255 * g * (small[bare][:, c] / 255) ** p - lm[bare][:, c]).mean() for c, g, p in zip((2, 1, 0), gain, power))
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
(ROOT / 'rooms/rooms3d.js').write_text(
    "/* WallMuse's own 3D rooms, listed before the photo rooms. Made by tools/rooms3d/pack.py, so change them there.\n"
    ' * quad = where the four corners of the straight picture land in the side view, in 1600 x 1000 units. */\n'
    'window.WM_PHOTO_ROOMS = [\n' + ',\n'.join(json.dumps(o) for o in out) + '\n].concat(window.WM_PHOTO_ROOMS || []);\n')

"""Measures how light falls on the wall of every photo room and writes rooms/light.js.

Usage: python3 tools/make-light.py      (needs node, and: pip install numpy opencv-python-headless)

For each room it takes the bare wall (everything outside the room's `front` outlines), fills in what the
furniture hides, and divides by the wall's own colour. What is left is the light: 1 = as bright as white
paper gets in that room. The app multiplies the artwork by this map, so art sits in the same light as the wall.

white  = the colour a sheet of white paper would have hanging in that spot, judged from white things in the picture
         (cushions, lamp shades, skirting boards).
at     = 'art' when `white` is for the spot where art hangs by default, 'lit' when it is for the sunlit part of the wall.
gain   = white / the wall's own colour, written for the Colors tab: photo x gain = the same spot with a white wall.
shadow = the shadow a framed picture throws on the wall, in cm: x (minus = to the left), y (down), blur, and a = strength.
         Read from the shadows already in the picture.
"""
import base64, json, pathlib, re, subprocess
import cv2
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
ROOMS = {
    'lounge-chair':    dict(white=(206, 201, 192), at='art', shadow=dict(x=-2.4, y=1.8, blur=5, a=0.34)),
    'red-chair':       dict(white=(200, 190, 177), at='art', shadow=dict(x=-1.6, y=3.2, blur=6, a=0.46)),
    'modern-living':   dict(white=(200, 191, 180), at='art', shadow=dict(x=2.8, y=2.0, blur=5, a=0.5)),
    'rattan-chair':    dict(white=(216, 207, 200), at='art', shadow=dict(x=1.6, y=2.2, blur=6, a=0.3)),
    'oak-sideboard':   dict(white=(250, 249, 246), at='lit', shadow=dict(x=3.6, y=2.4, blur=1.6, a=0.32)),
    'console-lamp':    dict(white=(218, 214, 205), at='art', shadow=dict(x=-1.4, y=1.4, blur=3, a=0.34)),
    'modern-bedroom':  dict(white=(222, 224, 232), at='art', shadow=dict(x=1.6, y=2.4, blur=4.5, a=0.34)),
    'desk-nook':       dict(white=(240, 236, 231), at='art', shadow=dict(x=2.4, y=1.8, blur=4.5, a=0.26)),
    'walnut-cabinet':  dict(white=(250, 245, 234), at='lit', shadow=dict(x=-2.6, y=2.2, blur=3, a=0.32)),
    'green-sofa':      dict(white=(242, 234, 232), at='art', shadow=dict(x=-1.4, y=2.2, blur=6, a=0.24)),
    'spotlit-gallery': dict(white=(196, 199, 203), at='art', shadow=dict(x=0, y=5, blur=5, a=0.5)),
}


def fill(img, ok):
    """Smoothly carry the wall across the parts hidden by furniture."""
    if min(img.shape[:2]) <= 4 or ok.min() > 0.999:
        return img * ok[..., None] + (1 - ok[..., None]) * (img * ok[..., None]).sum((0, 1)) / max(ok.sum(), 1e-6)
    size = (max(1, img.shape[1] // 2), max(1, img.shape[0] // 2))
    w = cv2.resize(ok, size, interpolation=cv2.INTER_AREA)
    small = cv2.resize(img * ok[..., None], size, interpolation=cv2.INTER_AREA) / np.maximum(w, 1e-6)[..., None]
    up = cv2.resize(fill(small, np.minimum(1, w * 4) * (w > 0)), (img.shape[1], img.shape[0]), interpolation=cv2.INTER_CUBIC)
    return img * ok[..., None] + up * (1 - ok[..., None])


def main():
    js = 'global.window={};require(process.argv[1]);console.log(JSON.stringify(window.WM_PHOTO_ROOMS.map(({thumb,...r})=>r)))'
    rooms = json.loads(subprocess.check_output(['node', '-e', js, str(ROOT / 'rooms/rooms.js')]))
    lines = []
    for r in rooms:
        cfg = ROOMS[r['id']]
        data = (ROOT / f"rooms/{r['id']}.js").read_text()
        jpg = base64.b64decode(re.search(r'base64,([A-Za-z0-9+/=]+)', data).group(1))
        w, h, x0 = (400, 500, 400) if r['tall'] else (800, 500, 0)
        img = cv2.imdecode(np.frombuffer(jpg, np.uint8), cv2.IMREAD_COLOR)[..., ::-1]
        img = cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
        wall = np.full((h, w), 255, np.uint8)
        outlines = [np.round((np.array(p) - [x0, 0]) / 2).astype(np.int32) for p in r['front']]
        front = np.zeros((h, w), np.uint8)
        cv2.fillPoly(front, outlines, 255)  # even-odd, like the app
        wall = cv2.erode(255 - front, np.ones((11, 11), np.uint8), borderValue=255)
        ok = (wall > 0).astype(np.float32)
        light = cv2.GaussianBlur(fill(img, ok), (0, 0), 1.8)
        if cfg['at'] == 'art':
            ax, ay = int((r.get('artX', 800) - x0) / 2), int(r['artY'] / 2)
            box = np.s_[max(0, ay - 50):ay + 50, max(0, ax - 50):ax + 50]
            ref = np.median(img[box][ok[box] > 0], axis=0)
        else:
            px = img[ok > 0]
            lum = px.mean(1)
            ref = np.median(px[lum > np.percentile(lum, 80)], axis=0)
        light = np.clip(light / ref * np.array(cfg['white']), 0, 255)
        gain = [round(float(v), 3) for v in np.array(cfg['white']) / ref]
        q = [cv2.IMWRITE_JPEG_QUALITY, 90, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]
        out = cv2.imencode('.jpg', light[..., ::-1].astype(np.uint8), q)[1].tobytes()
        print(f"{r['id']:16} wall {ref.astype(int)}  map {len(out) // 1024} KB  clipped {(light.max(2) >= 255)[ok > 0].mean():.0%}")
        lines.append(f"{json.dumps(r['id'])}: {{ shadow: {json.dumps(cfg['shadow'])}, gain: {gain}, map: 'data:image/jpeg;base64,{base64.b64encode(out).decode()}' }},")
    (ROOT / 'rooms/light.js').write_text(
        '/* How light falls on the wall of each photo room. Made by tools/make-light.py, so change the numbers there. */\n'
        'window.WM_ROOM_LIGHT = {\n' + '\n'.join(lines) + '\n};\n')


main()

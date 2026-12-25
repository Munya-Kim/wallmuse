"""Downloads scanned models and materials from Poly Haven (polyhaven.com, CC0: free for any use) and checks each file.

Usage: python3 fetch_assets.py <folder> model|texture <resolution> <name>...
For the rooms that use scans:
  python3 fetch_assets.py /tmp/assets model 2k coffee_table_round_01 wooden_bowl_01 ceramic_vase_02 pachira_aquatica_01
  python3 fetch_assets.py /tmp/assets texture 2k painted_plaster_wall oak_veneer_01 hessian_230 curly_teddy_natural walnut_veneer white_oak_veneer mocha_oak_veneer black_oak_veneer \\
    herringbone_parquet marble_01 leather_white velour_velvet ribbed_corduroy poly_wool_herringbone terrazzo_tiles concrete_wall_006 concrete_floor_02 painted_brick clay_plaster beige_wall_001 terracotta_floor_tiles
  python3 fetch_assets.py /tmp/assets model 1k modern_arm_chair_01 mid_century_lounge_chair sofa_02 dining_chair_02 vintage_wooden_drawer_01 marble_bust_01 wicker_basket_01 wicker_basket_02 potted_plant_01 carved_wooden_elephant"""
import sys, json, os, hashlib, urllib.request
from concurrent.futures import ThreadPoolExecutor
out, kind, res, ids = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'room-builder'}), timeout=60).read()
def save(p, u, md5):
    p = os.path.normpath(p); assert p.startswith(os.path.abspath(out)+os.sep), p
    if os.path.exists(p): return
    d = get(u); assert hashlib.md5(d).hexdigest() == md5, p
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(d)
for i in ids:
    f = json.loads(get('https://api.polyhaven.com/files/'+i)); base = os.path.join(os.path.abspath(out), i); jobs = []
    if kind == 'model':
        r = res if res in f['blend'] else sorted(f['blend'])[0]; b = f['blend'][r]['blend']; jobs.append((f'{base}/{i}.blend', b['url'], b['md5'])); jobs += [(f'{base}/{k}', v['url'], v['md5']) for k, v in b['include'].items()]
    else:
        for m in ('Diffuse', 'nor_gl', 'Rough', 'Displacement'):
            if m in f: v = f[m][res]['jpg']; jobs.append((f'{base}/{m}.jpg', v['url'], v['md5']))
    with ThreadPoolExecutor(8) as p: list(p.map(lambda j: save(*j), jobs))
    if i in ('mocha_oak_veneer', 'black_oak_veneer') and not os.path.exists(f'{base}/turned'):   # these two have their grain lying down; scans.py expects it upright
        from PIL import Image
        for m in ('Diffuse', 'Rough', 'Displacement'): Image.open(f'{base}/{m}.jpg').rotate(90).save(f'{base}/{m}.jpg', quality=95)
        open(f'{base}/turned', 'w').close()
    print(i, len(jobs))

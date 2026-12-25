"""Downloads scanned models and materials from Poly Haven (polyhaven.com, CC0: free for any use) and checks each file.

Usage: python3 fetch_assets.py <folder> model|texture <resolution> <name>...
For the rooms that use scans:
  python3 fetch_assets.py /tmp/assets model 2k coffee_table_round_01 wooden_bowl_01 ceramic_vase_02 pachira_aquatica_01
  python3 fetch_assets.py /tmp/assets texture 2k painted_plaster_wall oak_veneer_01 hessian_230 rough_linen curly_teddy_natural walnut_veneer"""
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
    print(i, len(jobs))

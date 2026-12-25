"""Renders one of WallMuse's own 3D rooms.

Usage: python render.py <room> <out folder> [scale] [samples] [only: straight,angled,light,walls]      (needs: pip install bpy)

Writes straight.png and angled.png (the room), straight-wall.png and angled-wall.png (white = painted wall),
light.png (the bare wall as white paper, straight on) and room.json (sizes, and where the wall's corners land in the angled picture).
scale 1 is full size. Try 0.3 while designing."""
import sys, os, time, math, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from bpy_extras.object_utils import world_to_camera_view
from lib import *
import rooms

name, out = sys.argv[1], os.path.abspath(sys.argv[2])
scale = float(sys.argv[3]) if len(sys.argv) > 3 else 1
spp = int(sys.argv[4]) if len(sys.argv) > 4 else 64
only = sys.argv[5].split(',') if len(sys.argv) > 5 else ['straight', 'angled', 'light', 'walls']
t0 = time.time(); reset(); cfg = rooms.ROOMS[name](); a = cfg['aspect']; st = cfg['straight']
os.makedirs(out, exist_ok=True)
cams = dict(straight=straight_cam(aspect=a, **st), angled=angled_cam(**cfg['angled']))
s = bpy.context.scene
s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.use_adaptive_sampling = True; c.adaptive_threshold = .03
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'ACCURATE'
c.max_bounces = 7; c.diffuse_bounces = 5; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False
s.render.image_settings.file_format = 'PNG'
W, H = (2400, 1500) if a > 1 else (1600, 2000)

def shot(cam, file, k, n, look=True):
    s.camera = cams[cam]; s.render.resolution_x, s.render.resolution_y = round(W*k), round(H*k); c.samples = n
    s.view_settings.view_transform = 'AgX' if look else 'Raw'; s.view_settings.look = 'AgX - Medium High Contrast' if look else 'None'
    s.view_settings.exposure = cfg.get('exposure', .4) if look else 0
    s.render.filepath = f'{out}/{file}.png'; bpy.ops.render.render(write_still=True); print(file, round(time.time()-t0), 's', flush=True)

if 'straight' in only: shot('straight', 'straight', scale, spp)
if 'angled' in only: shot('angled', 'angled', scale*.8, spp)

# where the straight picture's four corners (on the wall) land in the angled picture, in 0..1, y down
bpy.context.view_layer.update()
w, h, z0, cx = st['width'], st['width']/a, st['z0'], st['cx']; q = []
for x, z in ((cx-w/2, z0+h), (cx+w/2, z0+h), (cx+w/2, z0), (cx-w/2, z0)):
    v = world_to_camera_view(s, cams['angled'], Vector((x, 0, z))); q.append([round(v.x, 5), round(1-v.y, 5)])
json.dump(dict(aspect=a, widthCm=round(w*100, 1), floorCm=round(-z0*100, 1), quad=q, **{k: cfg[k] for k in ('name', 'note', 'artX', 'artY', 'shadow', 'flip') if k in cfg}), open(f'{out}/room.json', 'w'))

# the light alone: a white wall, with everything else still casting shadows but not seen
wall = bpy.data.objects['WALL']; keep = wall.data.materials[0]
wall.data.materials[0] = simple('paper-white', '#ededed', .95)
for o in s.objects:
    if o != wall: o.visible_camera = False
if 'light' in only: shot('straight', 'light', .25, 96)
wall.data.materials[0] = keep
for o in s.objects:
    if o != wall and o.type != 'LIGHT': o.visible_camera = True

# the wall cut-out
c.use_denoising = False; c.max_bounces = 0; s.world.node_tree.nodes['Background'].inputs[1].default_value = 0
black, white = emit('black', '#000000', 0), emit('white', '#ffffff', 1)
for o in list(s.objects):
    if o.type == 'LIGHT': bpy.data.objects.remove(o)
    elif hasattr(o.data, 'materials'):
        for i in range(len(o.data.materials)): o.data.materials[i] = white if o.name == 'WALL' else black
for v in cams if 'walls' in only else []: shot(v, v+'-wall', .5 if a < 1 else 2/3, 24, False)

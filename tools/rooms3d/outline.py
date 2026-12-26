"""Finds the furniture in the photo-look pictures, so pack.py knows exactly where the wall ends.

Usage: python outline.py <model.onnx> <photos folder> [room ...]      (needs: pip install numpy opencv-python-headless onnxruntime)

The model is BiRefNet (MIT licence): github.com/danielgatis/rembg, release v0.0.0, BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx.
Writes <room>-<view>-obj.png next to each <room>-<view>.png, white = furniture. About 7 seconds a picture."""
import pathlib, sys
import cv2
import numpy as np
import onnxruntime

net = onnxruntime.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
rooms = sys.argv[3:]
for f in sorted(pathlib.Path(sys.argv[2]).glob('*.png')):
    id, _, view = f.stem.rpartition('-'); to = f.with_name(f.stem + '-obj.png')
    if view not in ('straight', 'angled') or (rooms and id not in rooms) or (to.exists() and to.stat().st_mtime > f.stat().st_mtime): continue
    im = cv2.imread(str(f)); x = cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_AREA)[..., ::-1] / 255
    x = ((x - [.485, .456, .406]) / [.229, .224, .225]).transpose(2, 0, 1)[None].astype(np.float32)
    y = net.run(None, {net.get_inputs()[0].name: x})[0][0, 0]
    if y.min() < 0 or y.max() > 1: y = 1 / (1 + np.exp(-y))
    cv2.imwrite(str(to), (cv2.resize(y, im.shape[1::-1], interpolation=cv2.INTER_CUBIC).clip(0, 1) * 255).astype(np.uint8)); print(f.stem, flush=True)

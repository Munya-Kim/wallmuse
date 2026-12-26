"""Makes the preview pictures shown in Interiors, from each room's own full-size picture.
Usage: python3 tools/make-thumbs.py   (needs Pillow; run it from any folder)"""
import base64, io, re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TALL, WIDE = (480, 600), (840, 525)   # sharp at the size of the cards in styles.css

for line in (ROOT / 'rooms/rooms.js').read_text().splitlines() + (ROOT / 'rooms/rooms3d.js').read_text().splitlines():
    m = re.match(r'\{"id": ?"([^"]+)"', line)
    if not m: continue
    js = (ROOT / f'rooms/{m[1]}.js').read_text()
    pics = (Image.open(io.BytesIO(base64.b64decode(b))) for b in re.findall(r'data:image/jpeg;base64,([A-Za-z0-9+/=]+)', js))
    img = max(pics, key=lambda p: p.width * p.height).convert('RGB')   # the other JPEG in the file is the small light map
    img.resize(TALL if img.height > img.width else WIDE, Image.LANCZOS).save(ROOT / f'rooms/thumbs/{m[1]}.jpg', quality=80, optimize=True, progressive=True)

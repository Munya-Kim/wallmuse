"""Cuts out the painted wall of every photo room and writes rooms/walls.js, which Interiors > Colors uses.

Usage: python3 tools/make-walls.py [preview-folder]      (needs node, and: pip install numpy opencv-contrib-python-headless)

Coordinates are in units of the room picture: 800 x 1000 for tall rooms, 1600 x 1000 for wide ones.
area  = the painted wall as if the room were empty (skirting boards, windows and panelling stay out).
loose = rough outlines around furniture. Inside them the exact edge is found from the picture.
gaps  = places inside `loose` where bare wall shows through (under a seat, between leaves).
grey  = how colourful wall may be there, set when sun and shadow both fall in the gaps: wall is told apart by being colourless instead of by brightness.
wood  = with `grey`: pale furniture in the gaps, where wall has to be nearly colourless to count.
solid = exact outlines of things that are never wall. Needed when something is the same colour as the wall.
"""
import base64, json, pathlib, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
box = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
ROOMS = {
    'lounge-chair': dict(
        area=[[(0, 0), (738, 0), (738, 706), (0, 711)]],
        loose=[[(45, 390), (90, 378), (345, 362), (400, 560), (470, 592), (610, 592), (620, 500), (700, 495), (738, 540), (738, 715), (45, 715)]],
        gaps=[[(330, 700), (365, 688), (470, 665), (540, 645), (625, 622), (738, 640), (738, 712), (330, 712)], [(700, 520), (738, 520), (738, 598), (722, 598), (722, 545)]], grey=26,
        solid=[[(643, 572), (652, 564), (668, 561), (720, 561), (718, 600), (705, 611), (672, 611), (645, 600)], [(80, 412), (110, 402), (160, 408), (195, 395), (240, 402), (325, 396), (340, 440), (200, 470), (150, 520), (110, 450)]]),
    'red-chair': dict(
        area=[[(0, 0), (720, 0), (728, 780), (0, 790)]],
        loose=[box(95, 370, 250, 490), [(160, 485), (185, 485), (262, 790), (110, 790)], [(325, 680), (470, 620), (580, 615), (660, 690), (660, 790), (325, 790)], box(25, 710, 190, 790), box(195, 730, 460, 790), box(650, 740, 700, 790)],
        solid=[[(204, 768), (215, 755), (250, 745), (330, 739), (400, 743), (440, 753), (455, 768), (440, 790), (215, 790)],
               box(165, 468, 180, 488), [(161, 512), (186, 512), (251, 750), (241, 750), (177, 542), (173, 542), (129, 722), (118, 722)]],
        gaps=[[(168, 552), (168, 720), (130, 724)], [(180, 560), (238, 750), (172, 740)], [(338, 692), (425, 682), (372, 742), (346, 730)]]),
    'modern-living': dict(
        area=[[(0, 0), (1600, 0), (1600, 726), (1535, 726), (1400, 700), (380, 690), (0, 690)]],
        loose=[box(150, 135, 300, 245), box(212, 235, 238, 640), box(155, 560, 275, 690), [(262, 460), (320, 395), (500, 368), (750, 375), (760, 396), (1130, 398), (1185, 372), (1335, 425), (1350, 500), (1445, 520), (1400, 730), (262, 700)],
               box(1335, 138, 1590, 500), box(1395, 480, 1542, 730), box(0, 500, 425, 690)],
        gaps=[box(1335, 138, 1590, 500), [(40, 574), (163, 556), (163, 645), (15, 685), (8, 628), (40, 628)], [(188, 612), (270, 596), (270, 650), (188, 645)]]),
    'rattan-chair': dict(
        area=[[(0, 0), (800, 0), (800, 779), (160, 779), (160, 792), (0, 796)]],
        loose=[[(385, 640), (420, 600), (540, 555), (650, 565), (655, 620), (610, 720), (625, 790), (385, 790)]],
        gaps=[box(385, 555, 660, 779)]),
    'oak-sideboard': dict(
        area=[[(0, 0), (800, 0), (800, 790), (772, 800), (772, 532), (20, 532), (20, 800), (0, 800)]],
        loose=[box(400, 95, 800, 350), box(600, 340, 695, 502), box(60, 355, 225, 400), box(112, 390, 172, 535), box(255, 505, 445, 535), box(485, 445, 548, 535)],
        gaps=[box(690, 195, 800, 345), box(610, 230, 690, 345)],
        solid=[[(628, 346), (665, 346), (664, 408), (678, 429), (687, 450), (684, 475), (678, 502), (622, 502), (610, 480), (609, 445), (618, 425), (611, 408), (616, 385), (628, 376)],
               [(596, 500), (712, 500), (712, 516), (722, 516), (722, 540), (584, 540), (584, 516), (596, 516)]]),
    'console-lamp': dict(
        area=[[(0, 0), (800, 0), (800, 749), (0, 749)]],
        loose=[[(140, 645), (205, 645), (265, 720), (265, 752), (70, 752), (70, 710)]],
        gaps=[[(140, 708), (165, 693), (188, 700), (207, 749), (183, 749), (150, 735)], [(198, 649), (260, 649), (262, 715), (225, 672)]],
        solid=[[(512, 217), (800, 213), (800, 760), (508, 760)], [(60, 474), (150, 473), (280, 477), (278, 640), (200, 648), (140, 648), (60, 640)],
               [(388, 630), (432, 626), (476, 630), (477, 712), (585, 712), (590, 760), (345, 760), (356, 712), (387, 712)]]),
    'modern-bedroom': dict(area=[[(0, 0), (800, 0), (800, 523), (0, 523)]], loose=[],
        solid=[box(415, 358, 449, 429), [(449, 380), (526, 382), (534, 390), (535, 445), (531, 445), (530, 393), (524, 386), (449, 384)],
               [(534 + 26.5 * np.cos(t), 466 + 26.5 * np.sin(t)) for t in np.linspace(0, 6.28, 40)]]),
    'desk-nook': dict(
        area=[[(0, 0), (800, 0), (800, 747), (0, 747)]],
        loose=[box(192, 312, 232, 545), [(65, 532), (300, 528), (520, 526), (768, 535), (768, 562), (705, 645), (640, 640), (665, 750), (75, 750), (125, 575), (65, 565)]],
        gaps=[box(75, 562, 735, 747)], grey=44,
        wood=[[(312, 540), (330, 532), (500, 532), (512, 545), (508, 640), (495, 658), (320, 658), (310, 640)], [(288, 668), (330, 660), (470, 665), (482, 680), (470, 697), (360, 702), (290, 690)]],
        solid=[[(151, 568), (164, 568), (122, 750), (109, 750)], [(183, 565), (195, 565), (244, 750), (231, 750)], [(195, 575), (204, 565), (161, 750), (149, 750)],
               [(570, 570), (585, 570), (624, 750), (612, 750)], [(542, 566), (556, 566), (513, 750), (502, 750)], [(550, 590), (558, 590), (605, 750), (590, 750)],
               box(142, 559, 155, 573), box(574, 558, 589, 573), [(474, 438), (480, 428), (527, 393), (541, 365), (549, 365), (552, 371), (534, 398), (541, 531), (550, 540), (528, 540), (535, 531), (530, 402), (525, 440)],
               [(72, 550), (108, 537), (320, 535), (320, 562), (80, 562)], [(275, 540), (322, 540), (322, 546), (275, 546)]]),
    'walnut-cabinet': dict(
        area=[[(0, 0), (800, 0), (800, 1000), (468, 1000), (468, 609), (0, 609)]],
        loose=[box(25, 250, 218, 490), box(446, 545, 474, 1000), [(582, 650), (700, 605), (800, 600), (800, 1000), (560, 1000), (560, 820), (650, 800), (620, 690)]],
        gaps=[box(95, 440, 125, 484), box(140, 280, 180, 312)],
        solid=[[(591, 658), (625, 650), (622, 666), (599, 672)], [(98, 484), (117, 484), (119, 530), (130, 565), (131, 615), (90, 615), (88, 570), (97, 530)], [(250, 567), (392, 568), (393, 598), (409, 610), (409, 622), (234, 622), (237, 610), (250, 604)]]),
    'green-sofa': dict(
        area=[[(0, 0), (1600, 0), (1600, 744), (1430, 740), (180, 732), (0, 728)]],
        loose=[[(168, 515), (310, 500), (325, 412), (800, 395), (1280, 412), (1295, 505), (1448, 525), (1448, 760), (168, 760)]],
        solid=[box(32, 583, 67, 637)]),
    'spotlit-gallery': dict(
        area=[[(0, 0), (1600, 0), (1600, 888), (1100, 888), (0, 893)]],
        loose=[[(532, 676), (1066, 676), (1090, 890), (505, 890)], [(100, 678), (205, 678), (207, 900), (65, 900), (80, 710)]],
        gaps=[box(104, 686, 198, 704), box(80, 740, 205, 890)],
        solid=[[(514, 850), (532, 832), (1066, 830), (1081, 850)]]),
}


def cut_out(r):
    cfg = ROOMS[r['id']]
    data = (ROOT / f"rooms/{r['id']}.js").read_text()
    jpg = base64.b64decode(re.search(r'base64,([A-Za-z0-9+/=]+)', data).group(1))
    w, h, x0 = (800, 1000, 400) if r['tall'] else (1600, 1000, 0)
    img = cv2.resize(cv2.imdecode(np.frombuffer(jpg, np.uint8), cv2.IMREAD_COLOR), (w, h), interpolation=cv2.INTER_AREA)

    def paint(polys):
        m = np.zeros((h, w), np.uint8)
        for p in polys:
            cv2.fillPoly(m, [np.round(np.array(p)).astype(np.int32)], 255)
        return m > 0
    front = np.zeros((h, w), np.uint8)
    cv2.fillPoly(front, [np.round(np.array(p) - [x0, 0]).astype(np.int32) for p in r['front']], 255)
    area, loose, solid = paint(cfg['area']), paint(cfg['loose']), paint(cfg.get('solid', []))
    sure = area & ~loose & ~solid
    # even out the room's light first, so a dim corner is not mistaken for furniture
    small = cv2.resize(sure.astype(np.float32), (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    col = cv2.resize(img.astype(np.float32) * sure[..., None], (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    s = 20
    near = cv2.GaussianBlur(col, (0, 0), s) + 1e-4 * col[sure[::4, ::4]].mean(0)
    light = near / (cv2.GaussianBlur(small, (0, 0), s) + 1e-4)[..., None]
    light = cv2.resize(light, (w, h), interpolation=cv2.INTER_LINEAR)
    even = np.clip(img / np.maximum(light, 8) * 170, 0, 255).astype(np.uint8)
    gc = np.full((h, w), cv2.GC_BGD, np.uint8)  # "background" is the wall here
    inside = loose & area
    gc[inside] = np.where(front[inside] > 0, cv2.GC_PR_FGD, cv2.GC_PR_BGD)
    far = np.abs(even.astype(int) - 170).max(2) > 70
    gc[inside & far] = cv2.GC_PR_FGD
    gap = paint(cfg.get('gaps', [])) & area
    like = np.abs(even.astype(int) - 170).max(2) < 34
    if cfg.get('grey'):
        like = (even.max(2).astype(int) - even.min(2) < cfg['grey']) & (even.min(2) > 60)
        like &= ~paint(cfg.get('wood', [])) | (even.max(2).astype(int) - even.min(2) < 20)
    gc[gap] = np.where(like[gap], cv2.GC_BGD, cv2.GC_PR_FGD)
    gc[~area | solid] = cv2.GC_FGD
    cv2.grabCut(even, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    wall = ((gc == cv2.GC_BGD) | (gc == cv2.GC_PR_BGD)) & area & ~solid
    # follow fine edges (fur, leaves, wicker) and keep a soft one-pixel edge elsewhere
    fine = cv2.ximgproc.guidedFilter(even, wall.astype(np.float32), 4, 60)
    soft = cv2.GaussianBlur(wall.astype(np.float32), (0, 0), 0.7)
    edge = cv2.dilate(inside.astype(np.uint8), np.ones((5, 5))) > 0
    alpha = np.where(edge & ~solid & area, np.clip((fine - 0.1) / 0.75, 0, 1), soft)
    out = cv2.imencode('.png', np.round(alpha * 15).astype(np.uint8) * 17, [cv2.IMWRITE_PNG_COMPRESSION, 9])[1].tobytes()
    print(f"{r['id']:16} {len(out) // 1024} KB")
    line = (f"{json.dumps(r['id'])}: 'data:image/png;base64,{base64.b64encode(out).decode()}',")
    if len(sys.argv) > 1:
        tint = img * (1 - alpha[..., None]) + alpha[..., None] * np.array([60, 160, 40]) * (img / 255.0 * 0.6 + 0.4)
        cv2.imwrite(f"{sys.argv[1]}/{r['id']}.jpg", tint.astype(np.uint8))
    return line


def main():
    js = 'global.window={};require(process.argv[1]);console.log(JSON.stringify(window.WM_PHOTO_ROOMS.map(({thumb,...r})=>r)))'
    rooms = json.loads(subprocess.check_output(['node', '-e', js, str(ROOT / 'rooms/rooms.js')]))
    with ThreadPoolExecutor() as pool:
        lines = list(pool.map(cut_out, rooms))
    (ROOT / 'rooms/walls.js').write_text(
        '/* Where the painted wall is in each photo room (white = wall). Made by tools/make-walls.py. */\n'
        'window.WM_ROOM_WALLS = {\n' + '\n'.join(lines) + '\n};\n')


main()

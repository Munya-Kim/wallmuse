/* WallMuse room scenes.
 * The drawn rooms below are retired: they are not offered in Interiors any more, and are kept only so
 * projects saved in one of them still open as they were. New rooms are photo rooms (see rooms/rooms.js).
 * Every drawn scene is drawn with code on a 1600 x 1000 canvas, so it stays sharp at any export size.
 * back(g)  = wall + floor (drawn behind the artwork)
 * front(g) = furniture (drawn in front of the artwork)
 * wallWidthCm = how many centimetres of wall are visible across the full width of the picture.
 */
(function () {
  'use strict';
  const W = 1600, H = 1000;

  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function fillRR(g, x, y, w, h, r, fill) { rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill(); }
  function vgrad(g, y0, y1, stops) {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
    return gr;
  }
  let wallOverride = null;
  function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function shade(h, amt) {
    const c = hexRgb(h).map((v) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)));
    return '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
  }
  function wall(g, floorY, top, bottom) {
    if (wallOverride) { top = shade(wallOverride, 0.06); bottom = shade(wallOverride, -0.07); }
    g.fillStyle = vgrad(g, 0, floorY, [top, bottom]);
    g.fillRect(0, 0, W, floorY);
  }
  function glow(g, x, y, r, color, alpha, clipH) {
    g.save();
    if (clipH) { g.beginPath(); g.rect(0, 0, W, clipH); g.clip(); }
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${color},${alpha})`);
    gr.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
  }
  function vignette(g, a) {
    const gr = g.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.45, W * 0.75);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, `rgba(0,0,0,${a})`);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  }
  function cornerShade(g, floorY) {
    // soft darkening where the wall meets the floor
    g.fillStyle = vgrad(g, floorY - 60, floorY, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.10)']);
    g.fillRect(0, floorY - 60, W, 60);
  }
  function woodFloor(g, floorY, c1, c2, line) {
    g.fillStyle = vgrad(g, floorY, H, [c1, c2]);
    g.fillRect(0, floorY, W, H - floorY);
    g.save();
    g.strokeStyle = line;
    g.lineWidth = 2;
    const vx = W / 2;
    for (let xb = -1600; xb <= 3200; xb += 110) {
      const xt = vx + (xb - vx) * 0.45;
      g.beginPath(); g.moveTo(xt, floorY); g.lineTo(xb, H); g.stroke();
    }
    g.globalAlpha = 0.5;
    let rows = [0.12, 0.3, 0.55, 0.85];
    rows.forEach((t, i) => {
      const y = floorY + (H - floorY) * t;
      for (let x = (i % 2) * 140; x < W; x += 280) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60, y); g.stroke();
      }
    });
    g.restore();
    // floor sheen
    glow(g, W / 2, floorY + 120, 700, '255,255,255', 0.10);
  }
  function plainFloor(g, floorY, c1, c2) {
    g.fillStyle = vgrad(g, floorY, H, [c1, c2]);
    g.fillRect(0, floorY, W, H - floorY);
  }
  function baseboard(g, floorY, h, color, shade) {
    g.fillStyle = color;
    g.fillRect(0, floorY - h, W, h);
    g.fillStyle = shade;
    g.fillRect(0, floorY - h, W, 3);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(0, floorY, W, 4);
  }
  function floorShadow(g, cx, cy, rx, ry, a) {
    g.save();
    g.translate(cx, cy);
    g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, `rgba(0,0,0,${a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(-rx, -rx, rx * 2, rx * 2);
    g.restore();
  }
  function leaf(g, x, y, len, wid, ang, color) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(wid, -len * 0.5, 0, -len);
    g.quadraticCurveTo(-wid, -len * 0.5, 0, 0);
    g.fillStyle = color;
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.15)';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * 0.9); g.stroke();
    g.restore();
  }
  function plant(g, x, baseY, scale, potColor) {
    const s = scale;
    floorShadow(g, x, baseY + 4, 80 * s, 14 * s, 0.35);
    const leaves = [
      [-0.9, 170, '#4d7a52'], [-0.55, 210, '#5f8f5f'], [-0.2, 240, '#4a7350'],
      [0.15, 230, '#6a9a68'], [0.5, 205, '#55855a'], [0.85, 165, '#4d7a52'], [0, 190, '#78a875'],
    ];
    leaves.forEach(([a, l, c]) => leaf(g, x, baseY - 95 * s, l * s, 34 * s, a, c));
    // pot
    g.beginPath();
    g.moveTo(x - 48 * s, baseY - 105 * s);
    g.lineTo(x + 48 * s, baseY - 105 * s);
    g.lineTo(x + 38 * s, baseY);
    g.lineTo(x - 38 * s, baseY);
    g.closePath();
    const gr = g.createLinearGradient(x - 48 * s, 0, x + 48 * s, 0);
    gr.addColorStop(0, potColor[0]); gr.addColorStop(1, potColor[1]);
    g.fillStyle = gr;
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(x - 48 * s, baseY - 105 * s, 96 * s, 8 * s);
  }
  function tableLamp(g, x, baseY, s, shadeColor, baseColor) {
    glow(g, x, baseY - 110 * s, 260 * s, '255,236,190', 0.35);
    g.fillStyle = baseColor;
    g.beginPath(); g.ellipse(x, baseY - 30 * s, 26 * s, 32 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(x - 3 * s, baseY - 80 * s, 6 * s, 40 * s);
    g.beginPath();
    g.moveTo(x - 30 * s, baseY - 140 * s);
    g.lineTo(x + 30 * s, baseY - 140 * s);
    g.lineTo(x + 48 * s, baseY - 78 * s);
    g.lineTo(x - 48 * s, baseY - 78 * s);
    g.closePath();
    g.fillStyle = shadeColor;
    g.fill();
  }

  /* ---------------- Living room ---------------- */
  const living = {
    id: 'living', name: 'Living room', wallWidthCm: 520, artY: 330,
    floorY: 720, floor: '#8d6440', wall: ['#ece3d5', '#dccfbb'],
    back(g) {
      const fy = 720;
      wall(g, fy, '#ece3d5', '#dccfbb');
      glow(g, 300, 380, 520, '255,240,205', 0.35, fy);
      glow(g, 1000, 150, 900, '255,255,255', 0.18, fy);
      cornerShade(g, fy);
      woodFloor(g, fy, '#b4865b', '#8d6440', 'rgba(70,40,20,0.22)');
      baseboard(g, fy, 22, '#f5f0e7', '#ffffff');
      vignette(g, 0.25);
    },
    front(g) {
      // floor lamp
      floorShadow(g, 300, 778, 70, 12, 0.35);
      g.fillStyle = '#2d2a27';
      g.beginPath(); g.ellipse(300, 772, 46, 10, 0, 0, Math.PI * 2); g.fill();
      g.fillRect(296, 420, 8, 352);
      g.beginPath();
      g.moveTo(250, 360); g.lineTo(350, 360); g.lineTo(380, 450); g.lineTo(220, 450); g.closePath();
      g.fillStyle = '#efe6d4'; g.fill();
      g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(220, 444, 160, 6);
      // sofa
      floorShadow(g, 800, 772, 420, 26, 0.45);
      fillRR(g, 470, 490, 660, 190, 26, '#5d7871');
      fillRR(g, 500, 520, 290, 110, 22, '#6a8780');
      fillRR(g, 810, 520, 290, 110, 22, '#6a8780');
      fillRR(g, 452, 660, 696, 96, 14, '#4f6862');
      fillRR(g, 488, 600, 312, 76, 16, '#718f88');
      fillRR(g, 800, 600, 312, 76, 16, '#6d8b84');
      fillRR(g, 432, 570, 78, 190, 24, '#58736c');
      fillRR(g, 1090, 570, 78, 190, 24, '#58736c');
      g.save(); g.translate(560, 590); g.rotate(-0.12);
      fillRR(g, -48, -40, 96, 80, 20, '#c8553d'); g.restore();
      g.save(); g.translate(1035, 592); g.rotate(0.1);
      fillRR(g, -44, -38, 88, 76, 20, '#e6c27a'); g.restore();
      g.fillStyle = '#3b2a1e';
      g.fillRect(470, 756, 14, 18); g.fillRect(1116, 756, 14, 18);
      // plant
      plant(g, 1300, 790, 1.15, ['#e4ddd0', '#c9c0b0']);
    },
  };

  /* ---------------- Bedroom ---------------- */
  const bedroom = {
    id: 'bedroom', name: 'Bedroom', wallWidthCm: 470, artY: 300,
    floorY: 740, floor: '#a5835c', wall: ['#cdd7c8', '#b8c4b2'],
    back(g) {
      const fy = 740;
      wall(g, fy, '#cdd7c8', '#b8c4b2');
      glow(g, 800, 120, 900, '255,255,245', 0.25, fy);
      cornerShade(g, fy);
      woodFloor(g, fy, '#c8a982', '#a5835c', 'rgba(80,50,25,0.18)');
      baseboard(g, fy, 20, '#eef0ea', '#ffffff');
      vignette(g, 0.22);
    },
    front(g) {
      floorShadow(g, 800, 800, 380, 30, 0.45);
      // headboard
      fillRR(g, 505, 465, 590, 300, 20, '#8e6c4f');
      fillRR(g, 525, 485, 550, 270, 14, '#9b795b');
      // pillows
      fillRR(g, 555, 590, 230, 78, 30, '#fbfaf6');
      fillRR(g, 815, 590, 230, 78, 30, '#fbfaf6');
      fillRR(g, 640, 620, 150, 60, 24, '#d9a47c');
      // mattress & duvet
      fillRR(g, 495, 650, 610, 140, 16, '#f2eee7');
      fillRR(g, 495, 700, 610, 95, 14, '#d7cdbd');
      g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(495, 700, 610, 6);
      // nightstands
      [[330, 1180], [1270, 1180]].forEach(([x]) => {
        floorShadow(g, x + 75, 790, 100, 14, 0.35);
        fillRR(g, x, 640, 150, 140, 8, '#cbb89d');
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.fillRect(x + 10, 700, 130, 2);
        g.fillStyle = '#8b7356';
        g.fillRect(x + 62, 668, 26, 5);
        g.fillRect(x + 62, 735, 26, 5);
        tableLamp(g, x + 75, 640, 1, '#f6efe0', '#c7b8a5');
      });
    },
  };

  /* ---------------- Home office ---------------- */
  const office = {
    id: 'office', name: 'Home office', wallWidthCm: 420, artY: 290,
    floorY: 760, floor: '#8c877d', wall: ['#dcdcd8', '#c9c9c4'],
    back(g) {
      const fy = 760;
      wall(g, fy, '#dcdcd8', '#c9c9c4');
      glow(g, 1450, 200, 800, '255,255,250', 0.35, fy);
      cornerShade(g, fy);
      plainFloor(g, fy, '#a9a49a', '#8c877d');
      glow(g, 800, 900, 600, '255,255,255', 0.08);
      baseboard(g, fy, 18, '#e9e9e5', '#ffffff');
      vignette(g, 0.22);
    },
    front(g) {
      floorShadow(g, 800, 806, 330, 20, 0.4);
      // desk
      g.fillStyle = '#2b2b2b';
      g.fillRect(560, 540, 12, 262); g.fillRect(1028, 540, 12, 262);
      fillRR(g, 530, 520, 540, 24, 4, '#d8c3a0');
      g.fillStyle = '#b79f78'; g.fillRect(530, 540, 540, 6);
      // laptop
      g.fillStyle = '#9ea2a8';
      g.beginPath(); g.moveTo(720, 520); g.lineTo(860, 520); g.lineTo(845, 512); g.lineTo(735, 512); g.closePath(); g.fill();
      g.fillStyle = '#3a3d42';
      g.beginPath(); g.moveTo(745, 512); g.lineTo(835, 512); g.lineTo(850, 430); g.lineTo(730, 430); g.closePath(); g.fill();
      // books
      [['#c8553d', 26], ['#2f4a40', 20], ['#e6c27a', 24]].forEach(([c, h], i) => {
        g.fillStyle = c; g.fillRect(950, 520 - 22 * (i + 1) + (22 - h) * 0, 90, 20);
      });
      // mug
      fillRR(g, 905, 488, 26, 32, 4, '#f4f1ea');
      // desk lamp
      g.strokeStyle = '#1f1f1f'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(600, 518); g.lineTo(625, 440); g.lineTo(680, 410); g.stroke();
      g.fillStyle = '#1f1f1f';
      g.beginPath(); g.ellipse(600, 516, 26, 6, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(670, 395); g.lineTo(712, 420); g.lineTo(690, 440); g.closePath(); g.fill();
      // chair
      floorShadow(g, 800, 900, 160, 20, 0.4);
      fillRR(g, 715, 560, 170, 180, 26, '#3a3a3c');
      fillRR(g, 700, 730, 200, 40, 14, '#2f2f31');
      g.fillStyle = '#222';
      g.fillRect(795, 770, 10, 90);
      g.fillRect(720, 858, 160, 8);
      // plant
      plant(g, 1250, 805, 0.9, ['#3c3c3c', '#262626']);
    },
  };

  /* ---------------- Gallery ---------------- */
  const gallery = {
    id: 'gallery', name: 'Gallery wall', wallWidthCm: 650, artY: 400,
    floorY: 800, floor: '#a9a59d', wall: ['#f6f5f2', '#e8e5df'],
    back(g) {
      const fy = 800;
      wall(g, fy, '#f6f5f2', '#e8e5df');
      // track lights
      g.fillStyle = '#1d1d1d'; g.fillRect(0, 18, W, 8);
      [420, 800, 1180].forEach((x) => {
        glow(g, x, 260, 420, '255,248,225', 0.5, fy);
        g.fillStyle = '#1d1d1d';
        g.fillRect(x - 6, 26, 12, 30);
        fillRR(g, x - 18, 52, 36, 46, 8, '#262626');
      });
      cornerShade(g, fy);
      plainFloor(g, fy, '#c9c5bd', '#a9a59d');
      glow(g, 800, 860, 700, '255,255,255', 0.18);
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, fy, W, 3);
      vignette(g, 0.18);
    },
    front(g) {
      floorShadow(g, 800, 905, 260, 18, 0.4);
      g.fillStyle = '#262626';
      g.fillRect(640, 868, 12, 40); g.fillRect(948, 868, 12, 40);
      fillRR(g, 610, 845, 380, 28, 4, '#a8865f');
      g.fillStyle = '#8a6a47'; g.fillRect(610, 866, 380, 7);
    },
  };

  /* ---------------- Dining room ---------------- */
  const dining = {
    id: 'dining', name: 'Dining room', wallWidthCm: 480, artY: 300,
    floorY: 740, floor: '#734c2e', wall: ['#38554a', '#2b4339'],
    back(g) {
      const fy = 740;
      wall(g, fy, '#38554a', '#2b4339');
      glow(g, 800, 260, 700, '255,230,180', 0.20, fy);
      cornerShade(g, fy);
      woodFloor(g, fy, '#9c6b45', '#734c2e', 'rgba(40,20,10,0.25)');
      baseboard(g, fy, 20, '#2f493f', '#45655a');
      vignette(g, 0.3);
    },
    front(g) {
      floorShadow(g, 800, 790, 360, 22, 0.5);
      // sideboard
      g.fillStyle = '#3b2716';
      g.fillRect(530, 760, 12, 26); g.fillRect(1058, 760, 12, 26);
      fillRR(g, 500, 560, 600, 205, 8, '#8a5a3b');
      g.fillStyle = '#7a4e32'; g.fillRect(500, 560, 600, 12);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      [650, 800, 950].forEach((x) => g.fillRect(x - 1, 585, 2, 165));
      g.fillStyle = '#d9b26a';
      [628, 672, 778, 822, 928, 972].forEach((x) => g.fillRect(x - 2, 640, 4, 40));
      // vase with branches
      g.strokeStyle = '#5a4030'; g.lineWidth = 3;
      [[-0.45, 170], [-0.15, 210], [0.25, 190], [0.5, 140]].forEach(([a, l]) => {
        g.beginPath(); g.moveTo(600, 500);
        g.lineTo(600 + Math.sin(a) * l, 500 - Math.cos(a) * l); g.stroke();
        g.fillStyle = '#e9c9a0';
        for (let i = 0.45; i < 1; i += 0.15) {
          g.beginPath();
          g.arc(600 + Math.sin(a) * l * i + 6, 500 - Math.cos(a) * l * i, 5, 0, Math.PI * 2);
          g.fill();
        }
      });
      g.fillStyle = '#e9e3d6';
      g.beginPath(); g.ellipse(600, 525, 34, 38, 0, 0, Math.PI * 2); g.fill();
      g.fillRect(588, 480, 24, 20);
      // bowl
      g.fillStyle = '#c8553d';
      g.beginPath(); g.ellipse(1000, 545, 60, 18, 0, 0, Math.PI); g.fill();
      g.fillStyle = '#e6c27a';
      [[975, 532], [1000, 526], [1022, 533]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill(); });
      // candles
      g.fillStyle = '#f4efe4'; g.fillRect(840, 470, 12, 90); g.fillRect(868, 490, 12, 70);
      glow(g, 860, 460, 90, '255,210,140', 0.5);
      g.fillStyle = '#ffcf6b';
      g.beginPath(); g.ellipse(846, 462, 4, 8, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(874, 482, 4, 8, 0, 0, Math.PI * 2); g.fill();
    },
  };


  /* ---------------- Reading corner ---------------- */
  const reading = {
    id: 'reading', name: 'Reading corner', wallWidthCm: 400, artY: 320,
    floorY: 760, floor: '#8f7c64', wall: ['#e4e1dc', '#d2cec7'],
    back(g) {
      const fy = 760;
      wall(g, fy, '#e4e1dc', '#d2cec7');
      glow(g, 1350, 250, 800, '255,252,240', 0.35, fy);
      cornerShade(g, fy);
      woodFloor(g, fy, '#b9a58c', '#8f7c64', 'rgba(60,40,20,0.18)');
      baseboard(g, fy, 22, '#f1efea', '#ffffff');
      vignette(g, 0.25);
    },
    front(g) {
      // curtain
      const cx0 = 1430;
      for (let i = 0; i < 6; i++) {
        const x = cx0 + i * 30;
        const gr = g.createLinearGradient(x, 0, x + 30, 0);
        gr.addColorStop(0, '#f4f2ee'); gr.addColorStop(0.5, '#e2ded6'); gr.addColorStop(1, '#f4f2ee');
        g.fillStyle = gr;
        g.fillRect(x, 0, 31, 830);
      }
      g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(cx0 - 6, 0, 6, 830);
      // armchair
      floorShadow(g, 700, 832, 230, 20, 0.45);
      g.strokeStyle = '#5a3d26'; g.lineWidth = 9; g.lineCap = 'round';
      [[585, 785, 565, 832], [815, 785, 835, 832], [640, 790, 632, 826], [760, 790, 768, 826]].forEach(([a, b, c, d]) => {
        g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke();
      });
      fillRR(g, 545, 560, 310, 210, 95, '#c9973f');
      fillRR(g, 520, 650, 80, 145, 38, '#bd8c37');
      fillRR(g, 800, 650, 80, 145, 38, '#bd8c37');
      fillRR(g, 575, 700, 250, 70, 26, '#d8a84f');
      fillRR(g, 540, 755, 320, 40, 18, '#b78533');
      // pedestal side table
      floorShadow(g, 1080, 832, 90, 12, 0.4);
      fillRR(g, 1030, 610, 100, 222, 6, '#2e2e30');
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(1040, 616, 14, 212);
      g.fillStyle = '#3a3a3d'; g.fillRect(1024, 604, 112, 10);
      // vase + stems
      g.strokeStyle = '#7d6a55'; g.lineWidth = 2;
      [[-0.5, 150], [-0.2, 190], [0.1, 170], [0.4, 140], [0.7, 110]].forEach(([a, l]) => {
        g.beginPath(); g.moveTo(1080, 560); g.lineTo(1080 + Math.sin(a) * l, 560 - Math.cos(a) * l); g.stroke();
        g.fillStyle = '#efe7da';
        for (let t = 0.6; t <= 1; t += 0.1) {
          g.beginPath(); g.arc(1080 + Math.sin(a) * l * t + 4, 560 - Math.cos(a) * l * t, 6, 0, Math.PI * 2); g.fill();
        }
      });
      g.fillStyle = 'rgba(200,215,210,0.85)';
      g.beginPath(); g.ellipse(1080, 575, 34, 32, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.beginPath(); g.ellipse(1068, 565, 8, 14, -0.4, 0, Math.PI * 2); g.fill();
    },
  };

  /* ---------------- Entryway ---------------- */
  const entry = {
    id: 'entry', name: 'Entryway', wallWidthCm: 380, artY: 320,
    floorY: 760, floor: '#a08664', wall: ['#efe4d8', '#e2d3c2'],
    back(g) {
      const fy = 760;
      wall(g, fy, '#efe4d8', '#e2d3c2');
      glow(g, 300, 200, 800, '255,245,225', 0.3, fy);
      cornerShade(g, fy);
      woodFloor(g, fy, '#c7b08f', '#a08664', 'rgba(70,45,20,0.18)');
      baseboard(g, fy, 22, '#f6efe6', '#ffffff');
      vignette(g, 0.25);
    },
    front(g) {
      floorShadow(g, 800, 806, 330, 20, 0.4);
      g.fillStyle = '#1d1d1d';
      g.fillRect(530, 574, 8, 228); g.fillRect(1062, 574, 8, 228);
      fillRR(g, 515, 558, 570, 18, 3, '#a7774d');
      g.fillStyle = '#8a5f3a'; g.fillRect(515, 572, 570, 4);
      fillRR(g, 522, 740, 556, 10, 2, '#a7774d');
      [[585, 160], [860, 160]].forEach(([x, w]) => {
        fillRR(g, x, 680, w, 60, 10, '#c9a873');
        g.strokeStyle = 'rgba(90,60,25,0.35)'; g.lineWidth = 2;
        for (let y = 692; y < 740; y += 10) { g.beginPath(); g.moveTo(x + 4, y); g.lineTo(x + w - 4, y); g.stroke(); }
      });
      tableLamp(g, 620, 558, 1.15, '#f4efe6', '#d8cbb8');
      g.fillStyle = '#2f4a40';
      g.beginPath(); g.ellipse(880, 552, 62, 14, 0, 0, Math.PI); g.fill();
      [['#e9e3d6', 20], ['#c8553d', 16], ['#2b2b2b', 14]].forEach(([c, h], i) => {
        const y = 558 - [20, 36, 50][i];
        g.fillStyle = c; g.fillRect(960 + i * 4, y, 100 - i * 8, h);
      });
    },
  };

  const SCENES = [living, reading, bedroom, gallery, entry, office, dining];
  SCENES.forEach((s) => { s.retired = true; });

  /* Photo rooms come from rooms/rooms.js (loaded before this file).
   * Each picture is a data URL in its own rooms/<id>.js file, loaded the first time it is needed.
   * That keeps export working when index.html is opened straight from a folder.
   * front = outlines (in 1600 x 1000 coordinates) of things that stand in front of the artwork.
   * WallMuse's own 3D rooms come from rooms/rooms3d.js. Their files also hold an exact wall cut-out and light map,
   * and they have a second picture taken from the side. quad = where the corners of the straight picture are in it. */
  const PHOTO_ROOMS = window.WM_PHOTO_ROOMS || [];
  const loading = new Map();
  window.WM_PHOTO_DATA = window.WM_PHOTO_DATA || {};
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => { s.remove(); res(); };
      s.onerror = () => { s.remove(); rej(new Error(`Could not load ${src}`)); };
      document.head.append(s);
    });
  }
  // sw.js keeps the rooms that have been opened, so without internet only a new one is missing.
  const cantLoad = (what) => new Error(navigator.onLine === false
    ? `No internet, and ${what} isn't on this device yet. Rooms you have opened before still work.`
    : `Could not load ${what}. Check your connection and try again.`);
  function loadImage(src) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src || ''; });
  }
  // The picture, wall cut-out and light of a 3D room, from one file.
  async function loadModel(id) {
    await loadScript(`rooms/${id}.js`);
    const d = window.WM_MODEL_DATA[id];
    const [img, wallMask, map] = await Promise.all([loadImage(d.img), loadImage(d.wall), d.light && loadImage(d.light.map)]);
    delete window.WM_MODEL_DATA[id];
    return { id, img, wallMask, light: map && Object.assign({}, d.light, { map }) };
  }
  // The side view of a 3D room is only fetched when someone asks for it.
  window.WM_loadAngled = async function (sc) {
    if (!sc.quad || sc.angled) return;
    sc.angledLoading = sc.angledLoading || loadModel(`${sc.id}-angled`);
    try { sc.angled = await sc.angledLoading; } catch (e) {
      sc.angledLoading = null;
      throw cantLoad('the angled view');
    }
  };
  // How light falls on each room's wall (rooms/light.js). A room still works without it, just less lifelike.
  let lightFile = null;
  async function loadLight(sc) {
    lightFile = lightFile || loadScript('rooms/light.js');
    try {
      await lightFile;
      const L = window.WM_ROOM_LIGHT[sc.id];
      if (!L) return;
      const map = new Image();
      await new Promise((res, rej) => { map.onload = res; map.onerror = rej; map.src = L.map; });
      sc.light = { map, shadow: L.shadow, gain: L.gain };
    } catch (e) { lightFile = null; }
  }
  // A phone can't hold 100 open rooms, so only the last few stay in memory. The others load again when picked.
  const KEEP = 4;
  const open = [];
  function letGo(sc) {
    open.push(sc);
    while (open.length > KEEP) {
      const old = open.shift();
      old.img = old.wallMask = old.light = old.angled = old.angledLoading = null;
      loading.delete(old.id);
    }
    return sc;
  }
  window.WM_loadPhoto = function (sc) {
    if (!sc.photo || sc.img) return Promise.resolve(sc);
    if (loading.has(sc.id)) return loading.get(sc.id);
    if (sc.quad) {
      const m = loadModel(sc.id).then((d) => letGo(Object.assign(sc, d))).catch(() => {
        loading.delete(sc.id);
        throw cantLoad(sc.name);
      });
      loading.set(sc.id, m);
      return m;
    }
    const lit = loadLight(sc);
    const p = new Promise((res, rej) => {
      const fail = () => { loading.delete(sc.id); rej(cantLoad(sc.name)); };
      const s = document.createElement('script');
      s.src = `rooms/${sc.id}.js`;
      s.onerror = fail;
      s.onload = () => {
        const img = new Image();
        img.onload = async () => { await lit; sc.img = img; delete window.WM_PHOTO_DATA[sc.id]; s.remove(); res(letGo(sc)); };
        img.onerror = fail;
        img.src = window.WM_PHOTO_DATA[sc.id] || '';
      };
      document.head.append(s);
    });
    loading.set(sc.id, p);
    return p;
  };
  /* Repainting the wall of a photo room.
   * rooms/walls.js marks where the painted wall is (white = wall). Photo x light.gain is that spot with a white
   * wall, so multiplying by the new colour keeps every shadow, sun patch and bit of texture. */
  let wallsFile = null;
  window.WM_loadWall = async function (sc) {
    if (!sc.photo || sc.wallMask) return;
    await window.WM_loadPhoto(sc);
    if (sc.wallMask) return; // 3D rooms bring their own cut-out
    wallsFile = wallsFile || loadScript('rooms/walls.js');
    try {
      await wallsFile;
      const mask = new Image();
      await new Promise((res, rej) => { mask.onload = res; mask.onerror = rej; mask.src = window.WM_ROOM_WALLS[sc.id]; });
      if (!sc.light) throw new Error('no light data');
      sc.wallMask = mask;
    } catch (e) {
      wallsFile = null;
      throw cantLoad('the wall color');
    }
  };
  const paint = { key: '', out: null }; // the last repainted room
  const base = { id: '', px: null, mask: null };
  // pic = the room itself, or its side view
  function paintedRoom(sc, color, pic) {
    const key = pic.id + color;
    if (paint.key === key) return paint.out;
    const w = sc.tall ? 1600 : 2400, h = sc.tall ? 2000 : 1500;
    if (!paint.out) paint.out = document.createElement('canvas');
    const c = paint.out;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d', { willReadFrequently: true });
    if (base.id !== pic.id) {
      g.drawImage(pic.wallMask, 0, 0, w, h);
      const m = g.getImageData(0, 0, w, h).data;
      base.mask = new Uint8Array(w * h);
      for (let i = 0; i < base.mask.length; i++) base.mask[i] = m[i * 4];
      g.drawImage(pic.img, 0, 0, w, h);
      base.px = g.getImageData(0, 0, w, h).data;
      base.id = pic.id;
    }
    const out = g.createImageData(w, h), o = out.data, px = base.px, mask = base.mask;
    // what each brightness of the old wall becomes; power (3D rooms only) keeps sun patches from tinting on a coloured wall
    const pow = sc.light.power || [1, 1, 1];
    const to = hexRgb(color).map((v, i) => Float32Array.from({ length: 256 }, (_, n) => v * sc.light.gain[i] * (n / 255) ** pow[i]));
    o.set(px);
    for (let i = 0, j = 0; i < mask.length; i++, j += 4) {
      const a = mask[i] / 255;
      if (!a) continue;
      o[j] = px[j] * (1 - a) + a * to[0][px[j]];
      o[j + 1] = px[j + 1] * (1 - a) + a * to[1][px[j + 1]];
      o[j + 2] = px[j + 2] * (1 - a) + a * to[2][px[j + 2]];
    }
    g.putImageData(out, 0, 0);
    paint.key = key;
    return c;
  }
  // Everything in a 3D room that is not wall, on a see-through background, so art can hang behind it.
  const cut = { key: '', out: null };
  function furniture(pic, src, key) {
    if (cut.key === key) return cut.out;
    const w = pic.img.width, h = pic.img.height;
    const m = document.createElement('canvas');
    m.width = pic.wallMask.width; m.height = pic.wallMask.height;
    const mg = m.getContext('2d');
    mg.drawImage(pic.wallMask, 0, 0);
    const d = mg.getImageData(0, 0, m.width, m.height), px = d.data;
    for (let i = 0; i < px.length; i += 4) px[i + 3] = 255 - px[i];
    mg.putImageData(d, 0, 0);
    if (!cut.out) cut.out = document.createElement('canvas');
    cut.out.width = w; cut.out.height = h;
    const g = cut.out.getContext('2d');
    g.drawImage(m, 0, 0, w, h);
    g.globalCompositeOperation = 'source-in';
    g.drawImage(src, 0, 0, w, h);
    cut.key = key;
    return cut.out;
  }
  function drawPhoto(sc, g, layer, color, angled) {
    const x = sc.tall ? 400 : 0, w = sc.tall ? 800 : W;
    if (!sc.img) {
      if (layer === 'back') { g.fillStyle = sc.wall[0]; g.fillRect(0, 0, W, H); } // shown while the photo loads
      return;
    }
    const view = angled ? sc.angled : sc;
    const pic = color && view.wallMask ? paintedRoom(sc, color, view) : view.img;
    if (layer === 'back') { g.drawImage(pic, x, 0, w, H); return; }
    if (sc.quad) { g.drawImage(furniture(view, pic, view.id + color), x, 0, w, H); return; }
    if (!sc.front) return;
    g.save();
    g.beginPath();
    sc.front.forEach((pts) => { pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); });
    g.clip('evenodd');
    g.drawImage(pic, x, 0, w, H);
    g.restore();
  }

  window.WM_SCENES = PHOTO_ROOMS.concat(SCENES);
  window.WM_shade = shade;
  window.WM_drawScene = function (scene, g, layer, wallColor, angled) {
    if (scene.photo) { drawPhoto(scene, g, layer, wallColor, angled); return; }
    wallOverride = wallColor || null;
    try { scene[layer](g); } finally { wallOverride = null; }
  };
})();

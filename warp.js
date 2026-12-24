/* Perspective maths: straightens a photo taken at an angle. No page code in here. */
(function () {
  'use strict';

  /* The 3x3 matrix (9 numbers, row by row) that moves the four points in `from` onto the four points in `to`.
   * Points are [x, y]. Returns null when the points don't make a proper four-sided shape. */
  function homography(from, to) {
    const m = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = from[i], [u, v] = to[i];
      m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (let c = 0; c < 8; c++) { // Gauss-Jordan elimination
      let best = c;
      for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[best][c])) best = r;
      if (Math.abs(m[best][c]) < 1e-10) return null;
      [m[c], m[best]] = [m[best], m[c]];
      for (let r = 0; r < 8; r++) {
        if (r === c) continue;
        const f = m[r][c] / m[c][c];
        for (let k = c; k < 9; k++) m[r][k] -= f * m[c][k];
      }
    }
    return m.map((row, i) => row[8] / row[i]).concat(1);
  }
  function apply(h, x, y) {
    const d = h[6] * x + h[7] * y + h[8];
    return [(h[0] * x + h[1] * y + h[2]) / d, (h[3] * x + h[4] * y + h[5]) / d];
  }

  const side = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  /* Real width / height of a flat rectangle photographed at an angle, from its corners (top left, top right,
   * bottom right, bottom left) in a w x h photo. A side that is further away looks shorter, so averaging the
   * sides is not enough: this works out the lens first, taking the middle of the photo as the lens centre. */
  function trueRatio(q, w, h) {
    const plain = (side(q[0], q[1]) + side(q[3], q[2])) / (side(q[0], q[3]) + side(q[1], q[2]));
    const H = homography([[0, 0], [1, 0], [1, 1], [0, 1]], q.map(([x, y]) => [x - w / 2, y - h / 2]));
    if (!H) return plain;
    const [a, b, , c, d, , e, f] = H;
    const big = Math.max(w, h);
    let f2 = -(a * b + c * d) / (e * f); // focal length squared; only defined when both directions recede
    if (!isFinite(f2) || Math.abs(e * f) * big * big < 0.002 || f2 < (0.5 * big) ** 2 || f2 > (4 * big) ** 2) f2 = (0.85 * big) ** 2; // typical phone
    const ratio = Math.sqrt((a * a + c * c + e * e * f2) / (b * b + d * d + f * f * f2));
    return ratio > plain / 2 && ratio < plain * 2 ? ratio : plain;
  }

  /* Cuts the four-cornered area `q` out of a canvas and returns it as a flat, straight canvas.
   * Its width / height is worked out from the corners, unless `known` gives it. */
  function flatten(src, q, maxSide, known) {
    const ratio = known || trueRatio(q, src.width, src.height);
    let w = Math.max(side(q[0], q[1]), side(q[3], q[2])), h = Math.max(side(q[0], q[3]), side(q[1], q[2]));
    if (w / h > ratio) h = w / ratio; else w = h * ratio;
    const s = Math.min(1, maxSide / Math.max(w, h));
    w = Math.max(1, Math.round(w * s)); h = Math.max(1, Math.round(h * s));
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const H = homography([[0, 0], [w, 0], [w, h], [0, h]], q);
    if (!H) return src;
    const sw = src.width, sh = src.height;
    const from = src.getContext('2d').getImageData(0, 0, sw, sh).data;
    const g = out.getContext('2d');
    const img = g.createImageData(w, h), to = img.data;
    for (let y = 0, o = 0; y < h; y++) {
      for (let x = 0; x < w; x++, o += 4) {
        const px = x + 0.5, py = y + 0.5;
        const d = H[6] * px + H[7] * py + 1;
        const u = Math.max(0, Math.min(sw - 1.001, (H[0] * px + H[1] * py + H[2]) / d - 0.5));
        const v = Math.max(0, Math.min(sh - 1.001, (H[3] * px + H[4] * py + H[5]) / d - 0.5));
        const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0;
        const i = (y0 * sw + x0) * 4, j = sw > 1 ? i + 4 : i, k = sh > 1 ? i + sw * 4 : i, l = k + j - i;
        const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, e = fx * fy;
        to[o] = from[i] * a + from[j] * b + from[k] * c + from[l] * e;
        to[o + 1] = from[i + 1] * a + from[j + 1] * b + from[k + 1] * c + from[l + 1] * e;
        to[o + 2] = from[i + 2] * a + from[j + 2] * b + from[k + 2] * c + from[l + 2] * e;
        to[o + 3] = from[i + 3] * a + from[j + 3] * b + from[k + 3] * c + from[l + 3] * e;
      }
    }
    g.putImageData(img, 0, 0);
    return out;
  }

  /* True when the corners go round in order without crossing or folding in. */
  function isConvex(q) {
    return q.every((p, i) => {
      const a = q[(i + 1) % 4], b = q[(i + 2) % 4];
      return (a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0]) > 0;
    });
  }

  window.WM_homography = homography;
  window.WM_applyHomography = apply;
  window.WM_flatten = flatten;
  window.WM_isConvex = isConvex;
})();

/* Finds the four corners of a painting in a photo, so it can be straightened without placing them by hand.
 * No page code in here. */
(function () {
  'use strict';

  const SMALL = 420; // the search runs on a small copy of the photo
  const LARGE = 1600; // and the sides are then placed exactly on a bigger one
  const RAD = Math.PI / 180;

  function shrink(src, max) {
    let c = src, w = src.width, h = src.height;
    const s = Math.min(1, max / Math.max(w, h));
    const tw = Math.max(1, Math.round(w * s)), th = Math.max(1, Math.round(h * s));
    do { // in halves, so fine texture averages out instead of turning into false edges
      w = Math.max(tw, Math.round(w / 2)); h = Math.max(th, Math.round(h / 2));
      const n = document.createElement('canvas');
      n.width = w; n.height = h;
      const g = n.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      g.drawImage(c, 0, 0, w, h);
      c = n;
    } while (w > tw || h > th);
    return { w, h, d: c.getContext('2d').getImageData(0, 0, w, h).data };
  }

  /* Where colour or brightness changes sharply: strength 0..1 and direction, thinned to one pixel wide. */
  function findEdges({ w, h, d }) {
    const px = new Float32Array(w * h * 3), tmp = new Float32Array(w * h * 3);
    const blur = (from, to, step, n, along) => {
      for (let i = 0; i < w * h; i++) {
        const p = along(i), a = p > 0 ? i - step : i, b = p < n - 1 ? i + step : i;
        for (let c = 0; c < 3; c++) to[i * 3 + c] = (from[a * 3 + c] + 2 * from[i * 3 + c] + from[b * 3 + c]) / 4;
      }
    };
    for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) px[i * 3 + c] = d[i * 4 + c];
    blur(px, tmp, 1, w, (i) => i % w);
    blur(tmp, px, w, h, (i) => (i / w) | 0);
    const gx = new Float32Array(w * h), gy = new Float32Array(w * h), mag = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      for (let c = 0; c < 3; c++) {
        const at = (k) => px[(i + k) * 3 + c];
        const dx = (at(1 - w) + 2 * at(1) + at(1 + w) - at(-1 - w) - 2 * at(-1) - at(w - 1)) / 8;
        const dy = (at(w - 1) + 2 * at(w) + at(w + 1) - at(-w - 1) - 2 * at(-w) - at(1 - w)) / 8;
        const m = Math.hypot(dx, dy);
        if (m > mag[i]) { mag[i] = m; gx[i] = dx; gy[i] = dy; }
      }
    }
    const on = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, m = mag[i];
      if (m < 1.5) continue;
      const step = Math.abs(gx[i]) > Math.abs(gy[i]) ? 1 : w;
      if (m >= mag[i - step] && m > mag[i + step]) on[i] = m / (m + 5);
    }
    return { w, h, on, gx, gy, px };
  }

  /* The strongest straight lines that run roughly across (flat) or roughly down the photo.
   * A line is { nx, ny, r }: all points with nx * x + ny * y = r. */
  function findLines(E, flat) {
    const { w, h, on, gx, gy } = E;
    const MAX = 36, T = MAX * 2 + 1, D = Math.ceil(Math.hypot(w, h)), R = D * 2 + 1;
    const mid = flat ? 90 : 0, votes = new Float32Array(T * R);
    const cos = [], sin = [];
    for (let t = 0; t < T; t++) { cos.push(Math.cos((mid + t - MAX) * RAD)); sin.push(Math.sin((mid + t - MAX) * RAD)); }
    for (let i = 0; i < w * h; i++) {
      if (!on[i]) continue;
      let a = Math.atan2(gy[i], gx[i]) / RAD - mid;
      a -= 180 * Math.round(a / 180);
      const x = i % w, y = (i / w) | 0;
      for (let t = Math.max(0, Math.round(a) + MAX - 4), end = Math.min(T - 1, Math.round(a) + MAX + 4); t <= end; t++) {
        votes[t * R + Math.round(x * cos[t] + y * sin[t]) + D] += on[i];
      }
    }
    const peaks = [], least = Math.min(w, h) * 0.12;
    for (let t = 0; t < T; t++) for (let r = 1; r < R - 1; r++) {
      const v = votes[t * R + r] + (votes[t * R + r - 1] + votes[t * R + r + 1]) / 2;
      if (v > least) peaks.push([v, t, r - D]);
    }
    peaks.sort((a, b) => b[0] - a[0]);
    const lines = [];
    for (const [, t, r] of peaks) {
      // the same line again, a hair turned or moved: compare where both cross the photo's middle
      const l = { nx: cos[t], ny: sin[t], r, t };
      l.at = flat ? (r - l.nx * w / 2) / l.ny : (r - l.ny * h / 2) / l.nx;
      if (lines.some((o) => Math.abs(o.t - t) <= 3 && Math.abs(o.at - l.at) < 3.5)) continue;
      lines.push(l);
      if (lines.length === 26) break;
    }
    return lines.map((l) => measure(E, l, flat));
  }

  /* Adds how much real edge lies along each stretch of a line, as a running total. */
  function measure(E, l, flat) {
    const { w, h, on, gx, gy } = E, n = flat ? w : h;
    l.sum = new Float32Array(n + 1);
    for (let p = 0; p < n; p++) {
      const q = Math.round(flat ? (l.r - l.nx * p) / l.ny : (l.r - l.ny * p) / l.nx);
      let best = 0;
      for (let k = -2; k <= 2; k++) {
        const x = flat ? p : q + k, y = flat ? q + k : p;
        if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
        const i = y * w + x;
        if (on[i] > best && Math.abs(gx[i] * l.nx + gy[i] * l.ny) > 0.94 * Math.hypot(gx[i], gy[i])) best = on[i];
      }
      l.sum[p + 1] = l.sum[p] + best;
    }
    return l;
  }
  function support(l, a, b) {
    const n = l.sum.length - 1;
    a = Math.max(0, Math.min(n, Math.round(a))); b = Math.max(0, Math.min(n, Math.round(b)));
    return b - a < 3 ? 0 : (l.sum[b] - l.sum[a]) / (b - a);
  }
  // the longest stretch with hardly any edge on it, as a part of the whole
  function longestGap(l, a, b) {
    a = Math.max(0, Math.round(a)); b = Math.min(l.sum.length - 1, Math.round(b));
    let run = 0, most = 0;
    for (let p = a; p < b; p++) { run = l.sum[p + 1] - l.sum[p] < 0.2 ? run + 1 : 0; if (run > most) most = run; }
    return most / Math.max(1, b - a);
  }
  function cross(a, b) {
    const d = a.nx * b.ny - a.ny * b.nx;
    return [(a.r * b.ny - b.r * a.ny) / d, (a.nx * b.r - b.nx * a.r) / d];
  }

  /* How calm the strip just outside the shape is, 0 (busy) to 1 (plain wall). Lines inside a picture have
   * more picture around them, the picture's own edge has wall around it. */
  function calmOutside(E, q) {
    const { w, h, px } = E;
    let total = 0, sides = 0;
    for (let s = 0; s < 4; s++) {
      const a = q[s], b = q[(s + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ox = (b[1] - a[1]) / len, oy = (a[0] - b[0]) / len; // away from the shape
      let jumps = 0, n = 0, last = null;
      for (const out of [6, 10]) {
        last = null;
        for (let t = 0.04; t < 0.97; t += 0.04) {
          const x = Math.round(a[0] + (b[0] - a[0]) * t + ox * out), y = Math.round(a[1] + (b[1] - a[1]) * t + oy * out);
          if (x < 0 || y < 0 || x >= w || y >= h) { last = null; continue; }
          const i = (y * w + x) * 3;
          if (last !== null) { jumps += Math.min(30, Math.max(Math.abs(px[i] - px[last]), Math.abs(px[i + 1] - px[last + 1]), Math.abs(px[i + 2] - px[last + 2]))); n++; }
          last = i;
        }
      }
      if (n < 6) continue; // the photo ends here, so there is no wall to look at
      total += Math.max(0, 1 - jumps / n / 14); sides++;
    }
    return sides ? total / sides : 0;
  }

  function search(E) {
    const { w, h } = E;
    const across = findLines(E, true).sort((a, b) => a.at - b.at), down = findLines(E, false).sort((a, b) => a.at - b.at);
    const found = [];
    const inside = ([x, y]) => x > -1 && y > -1 && x < w && y < h;
    for (let i = 0; i < across.length; i++) for (let j = i + 1; j < across.length; j++) {
      const top = across[i], bottom = across[j];
      if (bottom.at - top.at < h * 0.18) continue;
      for (let k = 0; k < down.length; k++) for (let m = k + 1; m < down.length; m++) {
        const left = down[k], right = down[m];
        if (right.at - left.at < w * 0.18) continue;
        const q = [cross(top, left), cross(top, right), cross(bottom, right), cross(bottom, left)];
        if (!q.every(inside) || !window.WM_isConvex(q)) continue;
        const len = q.map((p, n) => Math.hypot(p[0] - q[(n + 1) % 4][0], p[1] - q[(n + 1) % 4][1]));
        if (Math.max(len[0], len[2]) > 1.8 * Math.min(len[0], len[2]) || Math.max(len[1], len[3]) > 1.8 * Math.min(len[1], len[3])) continue;
        const area = Math.abs((q[2][0] - q[0][0]) * (q[3][1] - q[1][1]) - (q[3][0] - q[1][0]) * (q[2][1] - q[0][1])) / 2 / (w * h);
        if (area < 0.08) continue;
        const sides = [[top, q[0][0], q[1][0]], [right, q[1][1], q[2][1]], [bottom, q[3][0], q[2][0]], [left, q[0][1], q[3][1]]];
        let sum = 0, min = 1, past = 0;
        for (const [l, a, b] of sides) {
          const s = support(l, a + 2, b - 2), more = (b - a) * 0.12 + 4;
          sum += s; min = Math.min(min, s);
          past += support(l, a - more, a - 3) + support(l, b + 3, b + more); // a painting's sides stop at its corners
        }
        if (min < 0.3) continue;
        const gap = Math.max(...sides.map(([l, a, b]) => longestGap(l, a + 2, b - 2))); // two paintings side by side have one
        if (gap > 0.25) continue;
        found.push({ q, min, mean: sum / 4, past: past / 8, area, score: 0.5 * min + 0.5 * sum / 4 - 0.6 * past / 8 - 0.8 * gap + 0.35 * Math.sqrt(area) });
      }
    }
    found.sort((a, b) => b.score - a.score);
    const top = found.slice(0, 200);
    top.forEach((f) => { f.calm = calmOutside(E, f.q); f.score += 0.5 * f.calm; });
    return top.sort((a, b) => b.score - a.score)[0] || null;
  }

  /* Moves each side onto the exact edge in a sharper copy of the photo, and a touch inwards so no wall shows. */
  function refine(big, q, reach) {
    const { w, h, d } = big;
    const at = (x, y, c) => {
      x = Math.max(0, Math.min(w - 1.001, x)); y = Math.max(0, Math.min(h - 1.001, y));
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = (y0 * w + x0) * 4 + c;
      return (d[i] * (1 - fx) + d[i + 4] * fx) * (1 - fy) + (d[i + w * 4] * (1 - fx) + d[i + w * 4 + 4] * fx) * fy;
    };
    const lines = q.map((a, s) => {
      const b = q[(s + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, ox = uy, oy = -ux; // o points away from the painting
      const pts = [], N = 90, span = Math.ceil(reach);
      for (let k = 0; k < N; k++) {
        const t = len * (0.04 + 0.92 * k / (N - 1));
        const prof = [[], [], []];
        for (let o = -span - 2; o <= span + 2; o++) for (let c = 0; c < 3; c++) {
          let v = 0;
          for (let z = -2; z <= 2; z++) v += at(a[0] + ux * (t + z * 1.5) + ox * o, a[1] + uy * (t + z * 1.5) + oy * o, c);
          prof[c].push(v / 5);
        }
        let best = 0, where = null;
        const g = (i) => Math.max(...prof.map((p) => Math.abs(p[i + 1] + p[i + 2] - p[i - 1] - p[i - 2])));
        for (let i = 2; i < prof[0].length - 2; i++) { const v = g(i); if (v > best) { best = v; where = i; } }
        if (best > 6) pts.push([t, where - span - 2, best]);
      }
      // the straight line most points agree on, then a least-squares fit through those points
      let line = [0, 0], most = 0;
      for (let i = 0; i < pts.length; i += 2) for (let j = i + 12; j < pts.length; j += 3) {
        const m = (pts[j][1] - pts[i][1]) / (pts[j][0] - pts[i][0]), c = pts[i][1] - m * pts[i][0];
        let n = 0;
        for (const p of pts) if (Math.abs(p[1] - m * p[0] - c) < 1.6) n++;
        if (n > most) { most = n; line = [m, c]; }
      }
      if (most > N * 0.35) {
        const ok = pts.filter((p) => Math.abs(p[1] - line[0] * p[0] - line[1]) < 1.6);
        const mt = ok.reduce((v, p) => v + p[0], 0) / ok.length, mo = ok.reduce((v, p) => v + p[1], 0) / ok.length;
        const m = ok.reduce((v, p) => v + (p[0] - mt) * (p[1] - mo), 0) / ok.reduce((v, p) => v + (p[0] - mt) ** 2, 0);
        line = [m, mo - m * mt];
      } else line = [0, 0];
      const inset = 1 + Math.max(w, h) / 1000;
      const p0 = [a[0] + ox * (line[1] - inset), a[1] + oy * (line[1] - inset)];
      const e = line[0] * len + line[1] - inset, p1 = [b[0] + ox * e, b[1] + oy * e];
      const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), nx = (p1[1] - p0[1]) / L, ny = (p0[0] - p1[0]) / L;
      return { nx, ny, r: nx * p0[0] + ny * p0[1] };
    });
    return q.map((_, i) => cross(lines[(i + 3) % 4], lines[i]));
  }

  /* Returns { quad, sure }, or null when nothing in the photo looks like a painting. quad = its corners (top left,
   * top right, bottom right, bottom left) as fractions of the photo. sure = clear enough to use without asking. */
  function findPainting(canvas) {
    const small = shrink(canvas, SMALL), f = search(findEdges(small));
    if (!f) return null;
    const sure = f.min > 0.42 && f.mean > 0.58 && f.past < 0.25
      && (f.calm > 0.45 || (f.calm > 0.28 && f.min > 0.7 && f.mean > 0.8 && f.past < 0.1)); // a busy room needs clearer edges
    const big = shrink(canvas, LARGE), k = big.w / small.w, ky = big.h / small.h;
    const rough = f.q.map(([x, y]) => [(x + 0.5) * k - 0.5, (y + 0.5) * ky - 0.5]);
    let q = refine(big, rough, 2.5 * k + 1);
    if (!q.every((p, i) => Math.hypot(p[0] - rough[i][0], p[1] - rough[i][1]) < 8 * k)) q = rough;
    q = q.map(([x, y]) => [(x + 0.5) / big.w, (y + 0.5) / big.h].map((v) => Math.max(0, Math.min(1, v))));
    return window.WM_isConvex(q.map(([x, y]) => [x * big.w, y * big.h])) ? { quad: q, sure } : null;
  }

  window.WM_findPainting = findPainting;
})();

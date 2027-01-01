/* WallMuse: preview your artwork on a wall at real size. */
(() => {
  'use strict';

  const W = 1600, H = 1000;
  const CM_PER_IN = 2.54; // people only ever see inches; sizes are stored in cm, so older projects keep opening
  const $ = (id) => document.getElementById(id);
  const SCENES = window.WM_SCENES;
  const shade = window.WM_shade;
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const video = $('video');

  /* ---------------- catalogue ---------------- */
  const FRAME_COLORS = {
    black: { base: '#1f1f21', light: '#47474b', dark: '#0c0c0d' },
    white: { base: '#efece6', light: '#ffffff', dark: '#c6c2b9' },
    oak: { base: '#b88a57', light: '#d6ab76', dark: '#8a6237', grain: true },
    walnut: { base: '#5e3d28', light: '#7c543b', dark: '#3a2416', grain: true },
    gold: { base: '#c39a43', light: '#f2da8e', dark: '#87661f', gilt: true },
    silver: { base: '#a9adb2', light: '#e8eaec', dark: '#6f7378', gilt: true },
    brass: { base: '#b08d57', light: '#dcc08a', dark: '#7a5f33' },
  };
  const FRAMES = [
    { id: 'none', cat: 'none', label: 'No frame', depth: 3.8 },
    { id: 'g-black', cat: 'gallery', label: 'Black', color: 'black', width: 0.75 * CM_PER_IN, mat: 2 * CM_PER_IN, depth: 2.5 },
    { id: 'g-white', cat: 'gallery', label: 'White', color: 'white', width: 0.75 * CM_PER_IN, mat: 2 * CM_PER_IN, depth: 2.5 },
    { id: 'g-oak', cat: 'gallery', label: 'Oak', color: 'oak', width: 0.75 * CM_PER_IN, mat: 2 * CM_PER_IN, depth: 2.5 },
    { id: 'g-walnut', cat: 'gallery', label: 'Walnut', color: 'walnut', width: 0.75 * CM_PER_IN, mat: 2 * CM_PER_IN, depth: 2.5 },
    { id: 'f-black', cat: 'float', label: 'Black float', color: 'black', width: 0.5 * CM_PER_IN, gap: 1, depth: 3.5 },
    { id: 'f-white', cat: 'float', label: 'White float', color: 'white', width: 0.5 * CM_PER_IN, gap: 1, depth: 3.5 },
    { id: 'f-oak', cat: 'float', label: 'Oak float', color: 'oak', width: 0.5 * CM_PER_IN, gap: 1, depth: 3.5 },
    { id: 'f-brass', cat: 'float', label: 'Brass float', color: 'brass', width: 0.5 * CM_PER_IN, gap: 1, depth: 3.5 },
    { id: 'c-gold', cat: 'classic', label: 'Gold', color: 'gold', width: 2.5 * CM_PER_IN, mat: 0, depth: 4.5 },
    { id: 'c-silver', cat: 'classic', label: 'Silver', color: 'silver', width: 2.5 * CM_PER_IN, mat: 0, depth: 4.5 },
    { id: 'c-walnut', cat: 'classic', label: 'Walnut', color: 'walnut', width: 2 * CM_PER_IN, mat: 2.5 * CM_PER_IN, depth: 4 },
  ];
  const frameDef = (id) => FRAMES.find((f) => f.id === id) || FRAMES[0];
  const FRAME_FILTERS = [['all', 'All'], ['gallery', 'Gallery'], ['float', 'Float'], ['classic', 'Classic']];
  const MAT_COLORS = ['#f6f3ec', '#ffffff', '#e9e2d3', '#d4cfc6', '#2b2b2b', '#1e3a34'];
  const WALL_COLORS = [
    ['#f4f2ee', 'White'], ['#ece3d5', 'Cream'], ['#d8d2c8', 'Greige'], ['#b9b5ad', 'Stone'], ['#c9d3c3', 'Sage'],
    ['#aebfcb', 'Mist blue'], ['#e3c9bd', 'Blush'], ['#c98a6a', 'Terracotta'], ['#3a5a4d', 'Forest'], ['#2e3a4f', 'Navy'],
    ['#4a4a4c', 'Charcoal'],
  ];
  const INTERIOR_FILTERS = [['all', 'All'], ['mine', 'My interiors'], ['favorites', 'Favorites'],
    ['living', 'Living room'], ['bed', 'Bedroom'], ['side', 'Sideboard'], ['kitchen', 'Kitchen and bath'], ['work', 'Desk'], ['open', 'Open wall']];
  const RATIOS = [['Free', 0], ['1:1', 1], ['4:5', 4 / 5], ['5:4', 5 / 4], ['3:4', 3 / 4], ['4:3', 4 / 3], ['2:3', 2 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9]];
  // Standard print sizes in inches, short side first. The third part is the crop shape that fills it, where the crop window has one.
  const PRINTS = [[8, 10, [4, 5]], [11, 14], [16, 20, [4, 5]], [18, 24, [3, 4]], [24, 36, [2, 3]]];
  // Layouts are columns of [width, height] spots in inches, placed left to right.
  const LAYOUTS = [
    { id: 'single', cols: [[[20, 24]]] },
    { id: 'pair', cols: [[[16, 20]], [[16, 20]]] },
    { id: 'stack', cols: [[[18, 12], [18, 12]]] },
    { id: 'trio', cols: [[[14, 18]], [[14, 18]], [[14, 18]]] },
    { id: 'tall3', cols: [[[11, 28]], [[11, 28]], [[11, 28]]] },
    { id: 'grid4', cols: [[[14, 14], [14, 14]], [[14, 14], [14, 14]]] },
    { id: 'salon', cols: [[[22, 28]], [[12, 12.5], [12, 12.5]]] },
    { id: 'salon5', cols: [[[10, 12], [10, 12]], [[20, 26]], [[10, 12], [10, 12]]] },
    { id: 'grid6', cols: [[[11, 11], [11, 11]], [[11, 11], [11, 11]], [[11, 11], [11, 11]]] },
  ];
  const VIEWS = {
    wide: { x: 0, y: 0, w: 1600, h: 1000 },
    square: { x: 300, y: 0, w: 1000, h: 1000 },
    portrait: { x: 400, y: 0, w: 800, h: 1000 },
  };

  let uid = 1;
  const newId = (p) => (p || 'p') + Date.now().toString(36) + (uid++).toString(36) + Math.floor(Math.random() * 1e4).toString(36);

  /* ---------------- state ---------------- */
  const state = {
    sceneId: SCENES[0].id,
    interiorId: null,
    wallColor: null,
    view: 'straight',
    wallWidthCm: SCENES[0].wallWidthCm,
    pieces: [],
    selectedId: null,
    projectId: null,
    projectName: 'Untitled mockup',
    layoutId: null,
    layoutMoved: false,
    gapCm: 3 * CM_PER_IN,
    camera: false,
    tab: 'artwork',
    interiorFilter: 'all',
    interiorSub: 'views',
    frameFilter: 'all',
  };
  let library = []; // artworks, newest first
  let interiors = []; // user room photos
  let favorites = new Set(JSON.parse(localStorage.getItem('wm_favs') || '[]'));
  let dirty = false;
  let renderScale = 1;
  let viewKey = 'wide';
  const phone = window.matchMedia('(max-width: 599px)'); // same width as the iPhone rules in styles.css
  let sheetOpen = false, sheetMoving = false, sheetTimer = 0, swipe = null;

  /* ---------------- helpers ---------------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ppcm = () => W / state.wallWidthCm;
  const toIn = (cm) => cm / CM_PER_IN;
  const fromIn = (v) => v * CM_PER_IN;
  const fmt = (cm) => String(Math.round(toIn(cm) * 100) / 100); // two decimals, so quarter inches show exactly
  const fmtWH = (w, h) => `${fmt(w)} x ${fmt(h)} in`;
  const scene = () => SCENES.find((s) => s.id === state.sceneId) || SCENES[0];
  // tall rooms fill the middle 800 of the 1600 units, so half of the full width is in view
  const isTall = () => !state.interiorId && !state.camera && !!scene().tall;
  const roomLight = () => (!state.interiorId && !state.camera && scene().light) || null;
  const interior = () => interiors.find((i) => i.id === state.interiorId) || null;
  const selected = () => state.pieces.find((p) => p.id === state.selectedId) || null;
  const artById = (id) => library.find((a) => a.id === id) || null;
  const artOf = (p) => (p._art !== undefined ? p._art : artById(p.artId));
  // The photo's shape is only known to the pixel, so a height that close to a quarter inch is that quarter inch.
  function artHAt(a, wCm) {
    const h = wCm * a.art.height / a.art.width, tidy = fromIn(Math.round(toIn(h) * 4) / 4);
    return tidy > 0 && Math.abs(h - tidy) <= 1.5 * wCm / a.art.width ? tidy : h;
  }
  const artH = (a) => artHAt(a, a.widthCm);
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function artSize(p) {
    const a = artOf(p);
    if (a) return { w: a.widthCm, h: artH(a) };
    return { w: p.wCm, h: p.hCm };
  }
  // where art hangs by default: the middle, unless something in the room is in the way
  function artX() {
    return (!state.interiorId && !state.camera && scene().artX) || W / 2;
  }
  function artY() {
    if (state.interiorId || state.camera) return H * 0.4;
    return scene().artY;
  }

  // Messages sit just above the sheet. Opening a dialog hides them, unless keep is set (for errors that must be seen);
  // a message shown while a dialog is open goes to the bottom of the screen instead, clear of the dialog's title.
  const dialogs = [...document.querySelectorAll('.modal, .drawer-wrap')];
  const placeToast = () => $('toast').classList.toggle('over-dialog', dialogs.some((d) => !d.hidden));
  function toast(msg, ms, keep) {
    const t = $('toast');
    t.textContent = msg;
    placeToast();
    t.classList.add('show');
    toast.keep = !!keep;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove('show'), ms || 2800);
  }
  const dialogWatch = new MutationObserver((changes) => {
    if (!$('toast').classList.contains('show')) return;
    if (!toast.keep && changes.some((c) => !c.target.hidden)) $('toast').classList.remove('show');
    else placeToast();
  });
  dialogs.forEach((d) => dialogWatch.observe(d, { attributes: true, attributeFilter: ['hidden'] }));
  function seeded(seed) {
    let s = 0;
    for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  const ICON_HEART = '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg>';
  const ICON_TRASH = '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>';
  const ICON_PICK = '<svg viewBox="0 0 24 24"><path d="M14 4l6 6-2 2-6-6zM12 6l-7 7v4h4l7-7"/></svg>';

  /* ---------------- storage (IndexedDB, stays on this device) ---------------- */
  const DB = {
    p: null,
    open() {
      if (!this.p) {
        this.p = new Promise((res, rej) => {
          if (!window.indexedDB) { rej(new Error('Saving is not available in this browser.')); return; }
          const r = indexedDB.open('wallmuse', 2);
          r.onupgradeneeded = () => {
            const d = r.result;
            ['projects', 'artworks', 'interiors', 'session'].forEach((n) => {
              if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' });
            });
          };
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        });
        this.p.catch(() => { this.p = null; });
      }
      return this.p;
    },
    async run(store, mode, fn) {
      const d = await this.open();
      return new Promise((res, rej) => {
        const tx = d.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => res(req ? req.result : undefined);
        tx.onerror = () => rej(tx.error);
        tx.onabort = () => rej(tx.error || new Error('Not enough storage space.'));
      });
    },
    get(store, id) { return this.run(store, 'readonly', (s) => s.get(id)); },
    all(store) { return this.run(store, 'readonly', (s) => s.getAll()); },
    put(store, v) { return this.run(store, 'readwrite', (s) => s.put(v)); },
    del(store, id) { return this.run(store, 'readwrite', (s) => s.delete(id)); },
  };
  // what the artist writes about an artwork, and whether its label hangs beside it
  const artInfo = (a) => ({ name: a.name, artist: a.artist || '', medium: a.medium || '', year: a.year || '', price: a.price || '', label: !!a.label, labelPrice: a.labelPrice !== false });
  const artRecord = (a) => ({ id: a.id, ...artInfo(a), src: a.src, rotation: a.rotation, crop: a.crop, quad: a.quad || null, quadRatio: a.quadRatio || null, widthCm: a.widthCm, created: a.created });
  function persistArt(a) {
    clearTimeout(a._t);
    a._t = setTimeout(() => DB.put('artworks', artRecord(a)).catch(() => {}), 400);
  }

  function persistInterior(it) {
    clearTimeout(it._t);
    it._t = setTimeout(() => DB.put('interiors', { id: it.id, name: it.name, src: it.src, created: it.created, wallWidthCm: it.wallWidthCm }).catch(() => {}), 500);
  }

  function snapshot() {
    return {
      sceneId: state.sceneId, interiorId: state.interiorId, wallColor: state.wallColor, view: state.view,
      wallWidthCm: state.wallWidthCm, projectId: state.projectId, projectName: state.projectName,
      layoutId: state.layoutId, layoutMoved: state.layoutMoved, gapCm: state.gapCm,
      pieces: state.pieces.map((p) => ({
        id: p.id, artId: p.artId || null, wCm: p.wCm, hCm: p.hCm, x: p.x, y: p.y, frame: p.frame, frameCm: p.frameCm,
        matCm: p.matCm, matColor: p.matColor, sideColor: p.sideColor, tilt: p.tilt, shadow: p.shadow, light: p.light,
      })),
    };
  }
  function applySnapshot(s) {
    // retired drawn rooms stay only in projects that were saved with one
    const known = SCENES.some((x) => x.id === s.sceneId && (!x.retired || s.projectId));
    state.sceneId = known ? s.sceneId : SCENES[0].id;
    state.interiorId = s.interiorId && interiors.some((i) => i.id === s.interiorId) ? s.interiorId : null;
    state.wallColor = s.wallColor || null;
    state.view = s.view === 'angled' ? 'angled' : 'straight';
    state.wallWidthCm = s.wallWidthCm || scene().wallWidthCm;
    state.projectId = s.projectId || null;
    state.projectName = s.projectName || 'Untitled mockup';
    state.layoutId = s.layoutId || null;
    state.layoutMoved = !!s.layoutMoved;
    state.gapCm = s.gapCm || fromIn(3);
    state.pieces = (s.pieces || []).map((p) => makePiece(Object.assign({}, p, { artId: p.artId && artById(p.artId) ? p.artId : null })));
    state.selectedId = null;
    if (!known && !state.interiorId) { // the room was taken out of the app: hang the art in the first room
      state.wallWidthCm = scene().wallWidthCm;
      const top = Math.min(...state.pieces.map((p) => p.y)), low = Math.max(...state.pieces.map((p) => p.y));
      state.pieces.forEach((p) => { p.y += artY() - (top + low) / 2; });
      rearrangeIfLayout();
      keepInView();
    }
  }
  let sessionTimer = 0;
  function markDirty() {
    dirty = true;
    noteChange();
    $('saveState').textContent = state.projectId ? 'Changes not saved to project yet' : '';
    clearTimeout(sessionTimer);
    sessionTimer = setTimeout(() => {
      DB.put('session', Object.assign({ id: 'current' }, snapshot())).catch(() => {});
    }, 600);
  }

  /* ---------------- undo and redo ----------------
     Every change calls markDirty. Once things are still for a moment, the wall as it was becomes one step back,
     so a whole drag, a slider move or a typed size is a single step. Kept until the app is closed. */
  const MAX_STEPS = 100;
  let past = [], future = [], present = null; // each step is the JSON of historyState()
  let stepTimer = 0;
  const touching = new Set(); // fingers (or the mouse button) that are down anywhere in the app
  function historyState() {
    const s = snapshot();
    delete s.projectId; // saving or renaming a project is not something to undo
    delete s.projectName;
    if (state.camera) s.wallWidthCm = camPrevWidth; // the camera view has a scale of its own
    s.arts = {}; // an artwork's size, crop and details belong to the artwork, not to its place on the wall
    library.forEach((a) => { s.arts[a.id] = { ...artInfo(a), widthCm: a.widthCm, rotation: a.rotation, crop: a.crop, quad: a.quad || null, quadRatio: a.quadRatio || null }; });
    return JSON.stringify(s);
  }
  function noteChange() {
    if (present === null) return;
    clearTimeout(stepTimer);
    stepTimer = setTimeout(() => {
      const typing = document.activeElement && document.activeElement.matches('input[type=number], #artModal .text-input');
      if (touching.size || typing) noteChange(); else commitStep();
    }, 500);
    updateUndoButtons();
  }
  function commitStep() {
    clearTimeout(stepTimer);
    stepTimer = 0;
    if (present === null) return;
    const s = historyState();
    if (s !== present) {
      past.push(present);
      if (past.length > MAX_STEPS) past.shift();
      future = [];
      present = s;
    }
    updateUndoButtons();
  }
  function resetHistory() {
    clearTimeout(stepTimer);
    stepTimer = 0;
    past = [];
    future = [];
    present = historyState();
    updateUndoButtons();
  }
  function updateUndoButtons() {
    $('btnUndo').disabled = !past.length && (!stepTimer || historyState() === present);
    $('btnRedo').disabled = !future.length;
  }
  // A deleted artwork or room photo can't be brought back, so steps that need it are dropped.
  function forgetInHistory(id) {
    const needs = (j) => { const s = JSON.parse(j); return s.interiorId === id || s.pieces.some((p) => p.artId === id); };
    if ([...past, ...future, present].some(needs)) { resetHistory(); return; }
    const strip = (j) => { const s = JSON.parse(j); delete s.arts[id]; return JSON.stringify(s); };
    past = past.map(strip);
    future = future.map(strip);
    present = strip(present);
  }
  function restoreStep(json) {
    const s = JSON.parse(json), sel = state.selectedId, camWidth = state.wallWidthCm;
    library.forEach((a) => {
      const was = s.arts[a.id];
      if (!was) return; // added since: it stays in the library
      const shape = (o) => JSON.stringify([o.rotation, o.crop, o.quad || null, o.quadRatio || null]);
      const reshaped = shape(a) !== shape(was);
      if (!reshaped && a.widthCm === was.widthCm && JSON.stringify(artInfo(a)) === JSON.stringify(artInfo(was))) return;
      Object.assign(a, was);
      if (reshaped) buildArt(a);
      persistArt(a);
    });
    applySnapshot(Object.assign(s, { projectId: state.projectId, projectName: state.projectName }));
    if (state.pieces.some((p) => p.id === sel)) state.selectedId = sel;
    const it = interior();
    if (it && it.wallWidthCm !== state.wallWidthCm) { it.wallWidthCm = state.wallWidthCm; persistInterior(it); }
    if (state.camera) { camPrevWidth = state.wallWidthCm; state.wallWidthCm = camWidth; }
  }
  function stepTo(back) {
    if (drag) return; // a piece is being held
    // a size field that still has the cursor would keep showing the old number
    if (document.activeElement && document.activeElement.type === 'number') document.activeElement.blur();
    commitStep();
    const from = back ? past : future, to = back ? future : past;
    if (!from.length) return;
    to.push(present);
    restoreStep(from.pop());
    present = historyState();
    markDirty();
    refreshAll();
  }
  $('btnUndo').addEventListener('click', () => stepTo(true));
  $('btnRedo').addEventListener('click', () => stepTo(false));
  // a new touch closes the step before it, so two quick taps are two steps
  document.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) touching.clear();
    if (!touching.size && stepTimer) commitStep();
    touching.add(e.pointerId);
  }, true);
  ['pointerup', 'pointercancel'].forEach((t) => document.addEventListener(t, (e) => touching.delete(e.pointerId), true));

  /* ---------------- images ---------------- */
  function loadImage(src) {
    return new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('This image could not be opened.'));
      i.src = src;
    });
  }
  function readFile(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.readAsDataURL(file);
    });
  }
  async function fileToImage(file, maxSide) {
    const src0 = await readFile(file);
    let img;
    try { img = await loadImage(src0); } catch (e) {
      throw new Error(`"${file.name}" isn't a supported image. Try a JPG or PNG.`);
    }
    const s = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    if (s < 1 || !/^image\/(jpeg|png)$/.test(file.type)) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * s));
      c.height = Math.max(1, Math.round(img.naturalHeight * s));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const png = /png|webp|gif|svg/.test(file.type);
      const src = c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.92);
      return { src, img: await loadImage(src) };
    }
    return { src: src0, img };
  }
  function rotatedCanvas(img, rot) {
    const sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
    const swap = rot % 180 !== 0;
    const c = document.createElement('canvas');
    c.width = swap ? sh : sw;
    c.height = swap ? sw : sh;
    const g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2);
    g.rotate(rot * Math.PI / 180);
    g.drawImage(img, -sw / 2, -sh / 2);
    return c;
  }
  // quad = the artwork's corners in the turned photo (top left, top right, bottom right, bottom left), as fractions.
  // With one, the photo is straightened before it is cropped. ratio = its real width / height, if the user typed it.
  function straightCanvas(img, rot, quad, ratio) {
    const r = rotatedCanvas(img, rot);
    return quad ? window.WM_flatten(r, quad.map(([x, y]) => [x * r.width, y * r.height]), 2400, ratio) : r;
  }
  function buildArt(a) {
    const r = straightCanvas(a.img, a.rotation, a.quad, a.quadRatio);
    const cx = Math.round(a.crop.x * r.width), cy = Math.round(a.crop.y * r.height);
    const cw = Math.max(1, Math.round(a.crop.w * r.width)), ch = Math.max(1, Math.round(a.crop.h * r.height));
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    c.getContext('2d').drawImage(r, cx, cy, cw, ch, 0, 0, cw, ch);
    a.art = c;
    const t = document.createElement('canvas');
    const ts = 240 / Math.max(cw, ch);
    t.width = Math.max(1, Math.round(cw * ts)); t.height = Math.max(1, Math.round(ch * ts));
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    a.thumb = t;
    // average edge colour, used by the side colour picker fallback
    const g = t.getContext('2d');
    try {
      const d = g.getImageData(0, 0, 3, t.height).data;
      let rr = 0, gg = 0, bb = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++; }
      a.edge = '#' + [rr, gg, bb].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('');
    } catch (e) { a.edge = '#888888'; }
  }
  async function hydrateArt(rec) {
    const a = Object.assign({ rotation: 0, crop: { x: 0, y: 0, w: 1, h: 1 }, widthCm: fromIn(20), name: 'Artwork', created: Date.now() }, rec);
    a.img = await loadImage(a.src);
    buildArt(a);
    return a;
  }
  function defaultWidthFor(a, longCm) {
    return a.art.width >= a.art.height ? longCm : longCm * a.art.width / a.art.height;
  }
  async function addArtwork(src, img, opts) {
    const a = Object.assign({ id: newId('a'), name: nextArtName(), artist: (library.find((x) => x.artist) || {}).artist || '', src, img, rotation: 0, crop: { x: 0, y: 0, w: 1, h: 1 }, created: Date.now() }, opts || {});
    buildArt(a);
    if (!a.widthCm) a.widthCm = defaultWidthFor(a, fromIn(20));
    library.unshift(a);
    try { await DB.put('artworks', artRecord(a)); } catch (e) { toast('Could not store the artwork: ' + e.message, 4500, true); }
    return a;
  }
  function nextArtName() {
    let n = library.length + 1;
    while (library.some((a) => a.name === `Artwork ${n}`)) n++;
    return `Artwork ${n}`;
  }

  /* ---------------- pieces ---------------- */
  function makePiece(opts) {
    return Object.assign({
      id: newId('p'), artId: null, wCm: fromIn(14), hCm: fromIn(14), x: artX(), y: artY(),
      frame: 'none', frameCm: fromIn(0.75), matCm: 0, matColor: MAT_COLORS[0], sideColor: 'wrap', tilt: 0, shadow: true, light: true,
    }, opts || {});
  }
  function styleFrom(p) {
    return p ? { frame: p.frame, frameCm: p.frameCm, matCm: p.matCm, matColor: p.matColor, sideColor: p.sideColor, shadow: p.shadow, light: p.light } : {};
  }

  function pieceDims(p, k) {
    k = k || ppcm();
    const f = frameDef(p.frame);
    const s = artSize(p);
    const aw = s.w * k, ah = s.h * k;
    const border = f.cat === 'none' ? 0 : p.frameCm * k;
    const gap = f.cat === 'float' ? f.gap * k : 0;
    const mat = (f.cat === 'gallery' || f.cat === 'classic') ? p.matCm * k : 0;
    const inset = border + gap + mat;
    return { k, f, aw, ah, border, gap, mat, ow: aw + 2 * inset, oh: ah + 2 * inset };
  }

  /* ---------------- scene layers ---------------- */
  const layerCache = new Map();
  function sceneLayers(sc, scale, color) {
    const key = `${sc.id}@${scale}@${color || ''}`;
    if (layerCache.has(key)) return layerCache.get(key);
    const mk = (layer) => {
      const c = document.createElement('canvas');
      c.width = Math.round(W * scale); c.height = Math.round(H * scale);
      const g = c.getContext('2d');
      g.scale(scale, scale);
      window.WM_drawScene(sc, g, layer, color);
      return c;
    };
    const v = { back: mk('back'), front: mk('front') };
    if (layerCache.size > 16) layerCache.clear();
    layerCache.set(key, v);
    return v;
  }

  /* ---------------- drawing ---------------- */
  function drawFrame(g, f, hw, hh, b, seed, fromRight) {
    const ix = hw - b, iy = hh - b;
    const sides = [
      { pts: [[-hw, -hh], [hw, -hh], [ix, -iy], [-ix, -iy]], c0: f.light, c1: f.base, gl: [0, -hh, 0, -iy] },
      { pts: [[hw, -hh], [hw, hh], [ix, iy], [ix, -iy]], c0: f.base, c1: f.dark, gl: [hw, 0, ix, 0] },
      { pts: [[hw, hh], [-hw, hh], [-ix, iy], [ix, iy]], c0: f.base, c1: f.dark, gl: [0, hh, 0, iy] },
      { pts: [[-hw, hh], [-hw, -hh], [-ix, -iy], [-ix, iy]], c0: f.light, c1: f.base, gl: [-hw, 0, -ix, 0] },
    ];
    if (fromRight) [sides[1].c0, sides[1].c1, sides[3].c0, sides[3].c1] = [sides[3].c0, sides[3].c1, sides[1].c0, sides[1].c1];
    for (const s of sides) {
      g.beginPath();
      g.moveTo(s.pts[0][0], s.pts[0][1]);
      for (let i = 1; i < 4; i++) g.lineTo(s.pts[i][0], s.pts[i][1]);
      g.closePath();
      const gr = g.createLinearGradient(s.gl[0], s.gl[1], s.gl[2], s.gl[3]);
      gr.addColorStop(0, s.c0);
      gr.addColorStop(1, s.c1);
      g.fillStyle = gr;
      g.fill();
    }
    g.save();
    g.beginPath();
    g.rect(-hw, -hh, hw * 2, hh * 2);
    g.rect(-ix, -iy, ix * 2, iy * 2);
    g.clip('evenodd');
    if (f.grain) {
      const rnd = seeded(seed);
      g.lineWidth = Math.max(0.6, b * 0.03);
      for (let i = 0; i < 26; i++) {
        const t = rnd();
        g.strokeStyle = `rgba(40,20,5,${0.06 + rnd() * 0.1})`;
        const yo = -hh + t * b, yb = hh - t * b;
        g.beginPath(); g.moveTo(-hw, yo); g.lineTo(hw, yo + (rnd() - 0.5) * 2); g.stroke();
        g.beginPath(); g.moveTo(-hw, yb); g.lineTo(hw, yb + (rnd() - 0.5) * 2); g.stroke();
        const xo = -hw + rnd() * b, xr = hw - rnd() * b;
        g.beginPath(); g.moveTo(xo, -hh); g.lineTo(xo + (rnd() - 0.5) * 2, hh); g.stroke();
        g.beginPath(); g.moveTo(xr, -hh); g.lineTo(xr + (rnd() - 0.5) * 2, hh); g.stroke();
      }
    }
    if (f.gilt) {
      const m = b * 0.45;
      g.strokeStyle = 'rgba(255,255,240,0.45)';
      g.lineWidth = b * 0.12;
      g.strokeRect(-hw + m, -hh + m, (hw - m) * 2, (hh - m) * 2);
      g.strokeStyle = 'rgba(0,0,0,0.18)';
      g.lineWidth = b * 0.06;
      g.strokeRect(-hw + m * 1.5, -hh + m * 1.5, (hw - m * 1.5) * 2, (hh - m * 1.5) * 2);
    }
    g.restore();
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = Math.max(0.8, b * 0.05);
    g.strokeRect(-ix, -iy, ix * 2, iy * 2);
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 1;
    g.strokeRect(-hw, -hh, hw * 2, hh * 2);
  }

  function drawPlaceholder(g, w, h) {
    g.fillStyle = '#fbfbfa';
    g.fillRect(-w / 2, -h / 2, w, h);
    const m = Math.min(w, h);
    g.strokeStyle = '#8b9099';
    g.lineWidth = m * 0.06;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-m * 0.25, 0); g.lineTo(m * 0.25, 0);
    g.moveTo(0, -m * 0.25); g.lineTo(0, m * 0.25);
    g.stroke();
  }

  // the side of the piece that faces the viewer in the angled view: the left one, or the right one when seen from the right
  function drawSideFace(g, p, d, a, right) {
    const hw = d.ow / 2, hh = d.oh / 2;
    const dw = d.f.depth * d.k * 0.45;
    g.save();
    if (right) g.scale(-1, 1);
    g.beginPath();
    g.moveTo(-hw, -hh);
    g.lineTo(-hw - dw, -hh + dw * 0.22);
    g.lineTo(-hw - dw, hh - dw * 0.22);
    g.lineTo(-hw, hh);
    g.closePath();
    g.clip();
    if (d.f.cat === 'none') {
      if (p.sideColor === 'wrap' && a) {
        const cw = Math.max(2, a.art.width * 0.04);
        g.drawImage(a.art, right ? a.art.width - cw : 0, 0, cw, a.art.height, -hw - dw, -hh, dw, d.oh);
      } else {
        g.fillStyle = p.sideColor === 'wrap' ? '#fbfbfa' : p.sideColor;
        g.fillRect(-hw - dw, -hh, dw, d.oh);
      }
      g.fillStyle = 'rgba(0,0,0,0.16)';
    } else {
      g.fillStyle = FRAME_COLORS[d.f.color].dark;
      g.fillRect(-hw - dw, -hh, dw, d.oh);
      g.fillStyle = 'rgba(0,0,0,0.12)';
    }
    g.fillRect(-hw - dw, -hh, dw, d.oh);
    g.restore();
  }

  // light = the room's { map, shadow }, or null for even light (own photos, camera, drawn rooms, thumbnails)
  function drawPiece(g, p, k, angled, light) {
    const d = pieceDims(p, k);
    const hw = d.ow / 2, hh = d.oh / 2;
    const a = artOf(p);
    const fromRight = !!light && light.shadow.x < 0;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.tilt * Math.PI / 180);

    if (p.shadow && light) {
      // one soft shadow thrown the way the room's own shadows fall, and a thin dark line where the piece meets the wall
      const sh = light.shadow, u = d.k * (d.f.depth / 2.5) * renderScale;
      const cast = (x, y, blur, alpha) => {
        g.save();
        g.shadowColor = `rgba(18,12,8,${alpha})`;
        g.shadowBlur = blur * u;
        g.shadowOffsetX = x * u;
        g.shadowOffsetY = y * u;
        g.fillStyle = '#777';
        g.fillRect(-hw, -hh, d.ow, d.oh);
        g.restore();
      };
      cast(sh.x, sh.y, sh.blur, sh.a);
      cast(sh.x * 0.2, sh.y * 0.2, 0.9, sh.a);
    } else if (p.shadow) {
      const depth = d.f.cat === 'none' ? 1.5 : 1;
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.38)';
      g.shadowBlur = Math.max(6, d.k * 4 * depth) * renderScale;
      g.shadowOffsetX = d.k * (angled ? 2.6 : 1.2) * depth * renderScale;
      g.shadowOffsetY = d.k * 2.6 * depth * renderScale;
      g.fillStyle = '#777';
      g.fillRect(-hw, -hh, d.ow, d.oh);
      g.restore();
    }
    if (angled) drawSideFace(g, p, d, a, angled === 'right');

    const colors = d.f.color ? FRAME_COLORS[d.f.color] : null;
    if (d.border > 0) drawFrame(g, colors, hw, hh, d.border, p.id, fromRight);
    const ix = hw - d.border, iy = hh - d.border;

    if (d.gap > 0) {
      const gr = g.createLinearGradient(-ix, -iy, ix, iy);
      gr.addColorStop(0, '#0d0d0e'); gr.addColorStop(1, '#262628');
      g.fillStyle = gr;
      g.fillRect(-ix, -iy, ix * 2, iy * 2);
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.6)';
      g.shadowBlur = d.k * 0.8 * renderScale;
      g.shadowOffsetX = d.k * 0.25 * renderScale;
      g.shadowOffsetY = d.k * 0.35 * renderScale;
      g.fillStyle = '#333';
      g.fillRect(-d.aw / 2, -d.ah / 2, d.aw, d.ah);
      g.restore();
    }

    const mw = d.aw / 2 + d.mat, mh = d.ah / 2 + d.mat;
    if (d.mat > 0) {
      g.fillStyle = p.matColor || MAT_COLORS[0];
      g.fillRect(-mw, -mh, mw * 2, mh * 2);
    }
    if (a) g.drawImage(a.art, -d.aw / 2, -d.ah / 2, d.aw, d.ah);
    else drawPlaceholder(g, d.aw, d.ah);

    if (d.mat > 0) {
      const lw = Math.max(1, 0.35 * d.k);
      g.strokeStyle = 'rgba(255,255,250,0.95)';
      g.lineWidth = lw;
      g.strokeRect(-d.aw / 2 - lw / 2, -d.ah / 2 - lw / 2, d.aw + lw, d.ah + lw);
      g.strokeStyle = 'rgba(0,0,0,0.12)';
      g.lineWidth = 1;
      g.strokeRect(-d.aw / 2 - lw, -d.ah / 2 - lw, d.aw + lw * 2, d.ah + lw * 2);
    }
    if (d.border > 0 && d.gap === 0) {
      const s = Math.min(1.2 * d.k, Math.min(ix, iy));
      let gr = g.createLinearGradient(0, -iy, 0, -iy + s);
      gr.addColorStop(0, 'rgba(0,0,0,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(-ix, -iy, ix * 2, s);
      const ex = fromRight ? ix : -ix, es = fromRight ? -s : s;
      gr = g.createLinearGradient(ex, 0, ex + es, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(ex, -iy, es, iy * 2);
    }
    if (d.f.cat === 'none' && a) {
      const lw = Math.max(1, 0.4 * d.k);
      g.strokeStyle = 'rgba(0,0,0,0.12)';
      g.lineWidth = lw;
      g.strokeRect(-hw + lw / 2, -hh + lw / 2, d.ow - lw, d.oh - lw);
    }
    if (light && p.light) {
      // the same light as the wall behind: brighter in the sun, dimmer in the corners, warmer near a lamp
      const side = angled ? d.f.depth * d.k * 0.45 : 0;
      g.beginPath();
      g.rect(angled === 'right' ? -hw : -hw - side, -hh, d.ow + side, d.oh);
      g.clip();
      g.rotate(-p.tilt * Math.PI / 180);
      g.translate(-p.x, -p.y);
      multiplyLight(g, light);
    } else {
      const lg = g.createLinearGradient(-hw, -hh, hw, hh);
      lg.addColorStop(0, 'rgba(255,255,255,0.07)');
      lg.addColorStop(1, 'rgba(0,0,0,0.07)');
      g.fillStyle = lg;
      g.fillRect(-hw, -hh, d.ow, d.oh);
    }
    g.restore();
  }

  /* Wall labels: a small card beside an artwork with what the artist wrote about it. The text has a set size in the picture,
     larger than on a real card, so it can be read in every room. */
  const LABEL = { gap: 18, pad: 9, text: 145, clear: 8 };
  const LABEL_FONT = '-apple-system, system-ui, "Segoe UI", sans-serif';
  const measure = document.createElement('canvas').getContext('2d');
  function wrapText(text, font, width) {
    measure.font = font;
    const lines = [];
    let line = '';
    const fits = (t) => measure.measureText(t).width <= width;
    text.split(/\s+/).filter(Boolean).forEach((word) => {
      if (line && fits(`${line} ${word}`)) { line += ' ' + word; return; }
      if (line) lines.push(line);
      line = '';
      for (const ch of word) { // a word longer than the card is broken
        if (line && !fits(line + ch)) { lines.push(line); line = ''; }
        line += ch;
      }
    });
    if (line) lines.push(line);
    return lines;
  }
  function labelCard(a) {
    const i = artInfo(a), rows = [];
    const add = (text, style, size, color) => {
      const font = `${style} ${size}px ${LABEL_FONT}`;
      wrapText(text, font, LABEL.text).forEach((t) => rows.push({ t, font, size, color }));
    };
    add(i.artist, '600', 13, '#1b1b1d');
    add([i.name.trim(), i.year.trim()].filter(Boolean).join(', '), 'italic 400', 12, '#1b1b1d');
    add(i.medium, '400', 10.5, '#55555a');
    add(fmtWH(a.widthCm, artH(a)), '400', 10.5, '#55555a');
    if (i.labelPrice) add(i.price, '600', 11.5, '#1b1b1d');
    let w = 0, y = LABEL.pad;
    rows.forEach((o) => { measure.font = o.font; w = Math.max(w, measure.measureText(o.t).width); o.y = y + o.size; y += o.size * 1.32; });
    return { rows, w: w + LABEL.pad * 2, h: y + LABEL.pad - 2 };
  }
  // Where furniture stands in front of the wall (a lamp, a plant), so a label isn't hung behind it.
  let inFront = { key: '', data: null };
  function hiddenAt(x, y) {
    if (state.interiorId || state.camera || !scene().img) return false;
    const sc = scene(), side = !!model() && isAngled(), w = 200, h = 125;
    const key = `${sc.id}@${side}`;
    if (inFront.key !== key) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.scale(w / W, h / H);
      window.WM_drawScene(sc, g, 'front', null, side);
      inFront = { key, data: null };
      try { inFront.data = g.getImageData(0, 0, w, h).data; } catch (e) { /* the picture can't be read: labels then ignore the furniture */ }
    }
    if (!inFront.data) return false;
    const q = side ? fwd(x, y) : { x, y };
    const px = Math.floor(q.x * w / W), py = Math.floor(q.y * h / H);
    return px >= 0 && py >= 0 && px < w && py < h && inFront.data[(py * w + px) * 4 + 3] > 60;
  }
  function isHidden(x, y, w, h) {
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 8; j++) if (hiddenAt(x + w * i / 12, y + h * j / 8)) return true;
    return false;
  }
  // Each label goes to the right of its artwork, level with the bottom edge. Where there is no room it goes to the left,
  // then underneath, and then to the nearest free bit of wall around the hung pieces.
  function placeLabels(vk) {
    const pieces = state.pieces.filter((p) => artOf(p) && artOf(p).label);
    if (!pieces.length) return [];
    const v = VIEWS[vk], m = LABEL.clear;
    let x0 = v.x, x1 = v.x + v.w;
    if (isAngled()) { x0 = inv(x0, H / 2).x; x1 = inv(x1, H / 2).x; }
    x0 = Math.max(0, x0) + m; x1 = Math.min(W, x1) - m;
    const boxOf = (p) => { // a tilted piece takes a little more room
      const d = pieceDims(p), t = Math.abs(p.tilt) * Math.PI / 180;
      const w = d.ow * Math.cos(t) + d.oh * Math.sin(t), h = d.oh * Math.cos(t) + d.ow * Math.sin(t);
      return { x: p.x - w / 2, y: p.y - h / 2, w, h };
    };
    const taken = state.pieces.map(boxOf);
    const top = Math.max(m, Math.min(...taken.map((b) => b.y)) - 140), low = Math.min(H - m, Math.max(...taken.map((b) => b.y + b.h)) + 140);
    return pieces.map((p) => {
      const c = labelCard(artOf(p)), b = boxOf(p);
      const free = ([x, y]) => x >= x0 && x + c.w <= x1 && y >= m && y + c.h <= H - m
        && !taken.some((t) => x < t.x + t.w + m && x + c.w + m > t.x && y < t.y + t.h + m && y + c.h + m > t.y)
        && !isHidden(x, y, c.w, c.h);
      const level = b.y + b.h - c.h, under = b.y + b.h + LABEL.gap;
      let at = [[b.x + b.w + LABEL.gap, level], [b.x - LABEL.gap - c.w, level], [b.x, under], [b.x + b.w - c.w, under]].find(free);
      if (!at) {
        let best = Infinity;
        for (let y = top; y + c.h <= low; y += 12) for (let x = x0; x + c.w <= x1; x += 12) {
          const far = Math.hypot(Math.max(0, x - b.x - b.w, b.x - x - c.w), Math.max(0, y - b.y - b.h, b.y - y - c.h));
          if (far < best && free([x, y])) { best = far; at = [x, y]; }
        }
      }
      // a full wall: on the corner of its own artwork, where it can at least be read
      if (!at) at = [clamp(b.x + b.w - c.w - m, x0, Math.max(x0, x1 - c.w)), clamp(level - m, m, H - m - c.h)];
      const box = { x: at[0], y: at[1], w: c.w, h: c.h, rows: c.rows, lit: p.light };
      taken.push(box);
      return box;
    });
  }
  function drawLabel(g, l, light) {
    g.save();
    const sh = light ? light.shadow : { x: 1, y: 2, a: 0.35 };
    const far = Math.hypot(sh.x, sh.y) || 1;
    g.shadowColor = `rgba(18,12,8,${sh.a})`;
    g.shadowBlur = 5 * renderScale;
    g.shadowOffsetX = 2.5 * sh.x / far * renderScale;
    g.shadowOffsetY = 2.5 * sh.y / far * renderScale;
    g.fillStyle = '#fbfaf7';
    g.fillRect(l.x, l.y, l.w, l.h);
    g.shadowColor = 'transparent';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    l.rows.forEach((o) => { g.font = o.font; g.fillStyle = o.color; g.fillText(o.t, l.x + LABEL.pad, l.y + o.y); });
    if (light && l.lit) {
      g.beginPath();
      g.rect(l.x, l.y, l.w, l.h);
      g.clip();
      multiplyLight(g, light);
    }
    g.restore();
  }
  function multiplyLight(g, light) {
    const tall = isTall();
    g.globalCompositeOperation = 'multiply';
    g.drawImage(light.map, tall ? 400 : 0, 0, tall ? 800 : W, H);
  }

  function uiScale() {
    const w = canvas.clientWidth;
    return w ? VIEWS[viewKey].w / w : 1;
  }
  function handlePos(p) {
    const d = pieceDims(p), u = uiScale();
    return { x: d.ow / 2 + 4 * u, y: d.oh / 2 + 4 * u };
  }
  function drawSelection(g, p) {
    const d = pieceDims(p), u = uiScale();
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.tilt * Math.PI / 180);
    g.strokeStyle = '#e2674e';
    g.lineWidth = 2.5 * u;
    g.setLineDash([9 * u, 6 * u]);
    g.strokeRect(-d.ow / 2 - 4 * u, -d.oh / 2 - 4 * u, d.ow + 8 * u, d.oh + 8 * u);
    g.setLineDash([]);
    const h = handlePos(p);
    g.beginPath();
    g.arc(h.x, h.y, 10 * u, 0, Math.PI * 2);
    g.fillStyle = '#fff';
    g.fill();
    g.lineWidth = 3 * u;
    g.stroke();
    g.restore();
    const s = artSize(p);
    const label = fmtWH(s.w, s.h);
    g.save();
    g.font = `600 ${14 * u}px -apple-system, system-ui, "Segoe UI", sans-serif`;
    const tw = g.measureText(label).width;
    const lx = p.x, ly = Math.min(H - 20 * u, p.y + d.oh / 2 + 30 * u);
    const bw = tw + 22 * u, bh = 26 * u;
    g.fillStyle = 'rgba(20,20,22,0.85)';
    g.beginPath();
    if (g.roundRect) g.roundRect(lx - bw / 2, ly - bh / 2, bw, bh, 13 * u); else g.rect(lx - bw / 2, ly - bh / 2, bw, bh);
    g.fill();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, lx, ly + 0.5 * u);
    g.restore();
  }

  // the lines a dragged piece has snapped to, and bars across gaps that are now equal
  function drawGuides(g, p, guides) {
    const u = uiScale(), d = pieceDims(p), end = 14 * u;
    const bar = (axis, at, from, to) => { if (axis === 'x') { g.moveTo(at, from); g.lineTo(at, to); } else { g.moveTo(from, at); g.lineTo(to, at); } };
    g.save();
    g.beginPath();
    guides.forEach(({ axis, line, q, gaps }) => {
      const cross = axis === 'x' ? 'y' : 'x', side = axis === 'x' ? 'oh' : 'ow';
      if (gaps) {
        gaps.forEach(([a, b]) => {
          bar(cross, p[cross], a, b);
          [a, b].forEach((v) => bar(axis, v, p[cross] - 6 * u, p[cross] + 6 * u));
        });
      } else if (!q) bar(axis, line, 0, H); // the middle of the wall
      else {
        const hp = d[side] / 2, hq = pieceDims(q)[side] / 2;
        bar(axis, line, Math.min(p[cross] - hp, q[cross] - hq) - end, Math.max(p[cross] + hp, q[cross] + hq) + end);
      }
    });
    // a light edge keeps the lines readable on dark and coloured walls
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 3.5 * u;
    g.stroke();
    g.strokeStyle = '#e2674e';
    g.lineWidth = 1.5 * u;
    g.stroke();
    g.restore();
  }

  function coverDraw(g, img, iw, ih) {
    const s = Math.max(W / iw, H / ih);
    const dw = iw * s, dh = ih * s;
    g.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }
  function drawBackground(g, scale, front) {
    if (state.camera) {
      if (!front) {
        g.fillStyle = '#222'; g.fillRect(0, 0, W, H);
        if (video.readyState >= 2 && video.videoWidth) coverDraw(g, video, video.videoWidth, video.videoHeight);
      }
      return;
    }
    const it = interior();
    if (it) {
      if (!front) coverDraw(g, it.img, it.img.width, it.img.height);
      return;
    }
    if (scene().photo) {
      const sc = scene();
      if (!sc.img) window.WM_loadPhoto(sc).then(requestRender).catch((e) => toast(e.message, 5000));
      else if (state.wallColor && !sc.wallMask && !sc.wallFailed) {
        window.WM_loadWall(sc).then(requestRender).catch((e) => { sc.wallFailed = true; toast(e.message); });
      }
      if (wantsSideView() && !sc.angled && !sc.angledFailed) {
        window.WM_loadAngled(sc).then(requestRender).catch((e) => { sc.angledFailed = true; toast(e.message, 5000); });
      }
      window.WM_drawScene(sc, g, front ? 'front' : 'back', state.wallColor, !!model() && isAngled());
      return;
    }
    const L = sceneLayers(scene(), scale, state.wallColor);
    g.drawImage(front ? L.front : L.back, 0, 0, W, H);
  }

  // Compose the straight-on picture of the wall in "flat" coordinates (1600 x 1000).
  function composeFlat(c, scale, forExport, vk) {
    const w = Math.round(W * scale), h = Math.round(H * scale);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d');
    renderScale = scale;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, W, H);
    const angled = isAngled();
    drawBackground(g, scale, false);
    const light = roomLight();
    state.pieces.forEach((p) => drawPiece(g, p, null, angled, light));
    placeLabels(vk).forEach((l) => drawLabel(g, l, light));
    drawBackground(g, scale, true);
    const s = selected();
    if (s && !forExport) {
      if (drag && drag.guides) drawGuides(g, drag.p, drag.guides);
      drawSelection(g, s);
    }
    renderScale = 1;
    return c;
  }

  /* angled view: the wall is turned away to the right (a perspective transform) */
  const ANG = { k: 1.12, r: 0.68, cy: H * 0.42 };
  const angB = () => (1 / ANG.r - 1) / W;
  // 3D rooms have a real picture from the side instead, in tall rooms too. Until it has loaded they stay straight.
  const model = () => (!state.interiorId && !state.camera && scene().quad ? scene() : null);
  const wantsSideView = () => state.view === 'angled' && !!model();
  const isAngled = () => state.view === 'angled' && !state.camera && (model() ? !!model().angled : !isTall());
  function sideMap(sc) {
    if (!sc.toSide) {
      const x0 = sc.tall ? 400 : 0, x1 = W - x0, flat = [[x0, 0], [x1, 0], [x1, H], [x0, H]];
      sc.toSide = window.WM_homography(flat, sc.quad);
      sc.fromSide = window.WM_homography(sc.quad, flat);
    }
    return sc;
  }
  function through(h, x, y) { const p = window.WM_applyHomography(h, x, y); return { x: p[0], y: p[1] }; }
  function fwd(x, y) { if (model()) return through(sideMap(model()).toSide, x, y); const den = 1 + angB() * x; return { x: ANG.k * x / den, y: ANG.cy + (y - ANG.cy) / den }; }
  function inv(X, Y) { if (model()) return through(sideMap(model()).fromSide, X, Y); const b = angB(); const x = X / (ANG.k - b * X); return { x, y: ANG.cy + (Y - ANG.cy) * (1 + b * x) }; }
  function warpInfo() {
    const it = interior();
    if (it) return { fy: H, wall: '#bdb8b0', floor: '#7d776e' };
    const sc = scene();
    if (sc.photo) return { fy: H, wall: shade(state.wallColor || sc.wall[1], -0.1), floor: sc.floor };
    const wallC = state.wallColor ? shade(state.wallColor, -0.12) : shade(sc.wall[1], -0.1);
    return { fy: sc.floorY, wall: wallC, floor: sc.floor };
  }
  function warp(src, dst, scale) {
    const w = src.width, h = src.height;
    if (dst.width !== w || dst.height !== h) { dst.width = w; dst.height = h; }
    const g = dst.getContext('2d');
    g.setTransform(scale, 0, 0, scale, 0, 0);
    const info = warpInfo();
    g.fillStyle = '#efede8';
    g.fillRect(0, 0, W, H);
    const fl = fwd(0, info.fy), fr = fwd(W, info.fy);
    g.fillStyle = info.floor;
    g.beginPath();
    g.moveTo(fl.x, fl.y); g.lineTo(fr.x, fr.y); g.lineTo(W, H * 0.98); g.lineTo(W, H); g.lineTo(0, H);
    g.closePath(); g.fill();
    const step = 4;
    for (let x = 0; x < W; x += step) {
      const x1 = Math.min(W, x + step);
      const a = fwd(x, 0), b = fwd(x1, 0), bot = fwd(x, H);
      g.drawImage(src, x * scale, 0, (x1 - x) * scale, h, a.x, a.y, b.x - a.x + 0.7, bot.y - a.y);
    }
    // side wall coming towards the viewer
    const t = fwd(W, 0);
    const gr = g.createLinearGradient(t.x, 0, W, 0);
    gr.addColorStop(0, shade(info.wall, -0.12));
    gr.addColorStop(1, shade(info.wall, 0.05));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(t.x, t.y); g.lineTo(W, -H * 0.12);
    g.lineTo(W, info.fy >= H ? H : H * 0.98);
    g.lineTo(fr.x, info.fy >= H ? fwd(W, H).y : fr.y);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(t.x, t.y); g.lineTo(fr.x, info.fy >= H ? fwd(W, H).y : fr.y); g.stroke();
    // light vignette
    const vg = g.createRadialGradient(W * 0.45, H * 0.45, H * 0.3, W * 0.45, H * 0.45, W * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    return dst;
  }

  // 3D rooms seen from the side: the side picture, then the art laid onto its wall, then the furniture in front.
  function composeSide(bufs, scale, forExport, vk) {
    const [flat, dst] = bufs;
    const w = Math.round(W * scale), h = Math.round(H * scale);
    for (const c of bufs) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = dst.getContext('2d'), f = flat.getContext('2d');
    const layer = (draw) => {
      f.setTransform(scale, 0, 0, scale, 0, 0);
      f.clearRect(0, 0, W, H);
      renderScale = scale;
      draw(f);
      renderScale = 1;
    };
    // The camera is level, so upright lines stay upright and every column of pixels comes from one column of the wall.
    const lay = (pieces, labels = []) => {
      if (!pieces.length) return;
      const r = pieces.map((p) => { const d = pieceDims(p); return { p, r: Math.hypot(d.ow, d.oh) / 2 + 60 }; });
      const x0 = Math.max(0, Math.min(...r.map((o) => o.p.x - o.r), ...labels.map((l) => l.x - 20)));
      const x1 = Math.min(W, Math.max(...r.map((o) => o.p.x + o.r), ...labels.map((l) => l.x + l.w + 20)));
      g.setTransform(1, 0, 0, 1, 0, 0);
      const a = Math.max(0, Math.floor(fwd(x0, 0).x * scale)), b = Math.min(w, Math.ceil(fwd(x1, 0).x * scale));
      for (let X = a; X < b; X++) {
        const s0 = inv(X / scale, 0).x * scale, s1 = inv((X + 1) / scale, 0).x * scale;
        if (s0 < 0 || s1 > w) continue;
        const mid = (s0 + s1) / 2 / scale, top = fwd(mid, 0).y * scale, bot = fwd(mid, H).y * scale;
        g.drawImage(flat, s0, 0, s1 - s0, h, X, top, 1, bot - top);
      }
    };
    g.setTransform(scale, 0, 0, scale, 0, 0);
    drawBackground(g, scale, false);
    const q = scene().quad, from = q[2][1] - q[1][1] > q[3][1] - q[0][1] ? 'right' : 'left'; // the taller end of the wall is the nearer one
    const labels = placeLabels(vk);
    layer((c) => {
      state.pieces.forEach((p) => drawPiece(c, p, null, from, roomLight()));
      labels.forEach((l) => drawLabel(c, l, roomLight()));
    });
    lay(state.pieces, labels);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    drawBackground(g, scale, true);
    const s = selected();
    if (s && !forExport) {
      const guides = drag && drag.guides;
      layer((c) => { if (guides) drawGuides(c, drag.p, guides); drawSelection(c, s); });
      lay(guides ? state.pieces : [s]); // guides reach across to the other pieces
    }
    return dst;
  }

  const flatMain = document.createElement('canvas');
  const warpMain = document.createElement('canvas');
  function renderInto(out, scale, forExport, vk, bufs) {
    const v = VIEWS[vk];
    let src;
    if (isAngled() && model()) src = composeSide(bufs, scale, forExport, vk);
    else {
      const flat = composeFlat(bufs[0], scale, forExport, vk);
      src = isAngled() ? warp(flat, bufs[1], scale) : flat;
    }
    const ow = Math.round(v.w * scale), oh = Math.round(v.h * scale);
    if (out.width !== ow || out.height !== oh) { out.width = ow; out.height = oh; }
    const g = out.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(src, v.x * scale, v.y * scale, ow, oh, 0, 0, ow, oh);
  }
  // canvas pixels per drawing unit that match the screen's own pixels
  function liveScale() {
    const s = canvas.clientWidth * (window.devicePixelRatio || 1) / VIEWS[viewKey].w;
    return clamp(Math.round(s * 100) / 100, 1, 2.5);
  }
  let raf = 0;
  function requestRender() {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; if (viewKey !== wantedView()) fitStage(); renderInto(canvas, liveScale(), false, viewKey, [flatMain, warpMain]); });
  }
  function renderExport(vk, scale) {
    const out = document.createElement('canvas');
    renderInto(out, scale, true, vk, [document.createElement('canvas'), document.createElement('canvas')]);
    return out;
  }

  /* ---------------- stage sizing ---------------- */
  function wantedView() {
    if (isTall()) return 'portrait';
    const col = $('stageCol');
    return col.clientWidth / Math.max(1, col.clientHeight) >= 1.25 ? 'wide' : 'square';
  }
  function fitStage() {
    const col = $('stageCol');
    const cs = getComputedStyle(col);
    const cw = col.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const ch = col.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (cw <= 0 || ch <= 0) return;
    const before = viewKey;
    viewKey = wantedView();
    const v = VIEWS[viewKey];
    const ar = v.w / v.h;
    const w = Math.min(cw, ch * ar);
    $('stage').style.width = Math.floor(w) + 'px';
    $('stage').style.height = Math.floor(w / ar) + 'px';
    // while the sheet moves the finished picture is only stretched, which keeps the swipe smooth
    if (!sheetMoving || viewKey !== before) requestRender();
  }
  window.addEventListener('resize', () => { fitStage(); if (!$('cropModal').hidden) layoutCrop(); });
  if (window.ResizeObserver) new ResizeObserver(fitStage).observe($('stageCol'));

  /* ---------------- canvas interaction ---------------- */
  function toFlat(e) {
    const r = canvas.getBoundingClientRect();
    const v = VIEWS[viewKey];
    let x = v.x + (e.clientX - r.left) * v.w / r.width;
    let y = v.y + (e.clientY - r.top) * v.h / r.height;
    if (isAngled()) { const q = inv(x, y); x = q.x; y = q.y; }
    return { x, y };
  }
  function toLocal(p, pt) {
    const a = -p.tilt * Math.PI / 180;
    const dx = pt.x - p.x, dy = pt.y - p.y;
    return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
  }
  function handleClient(p) {
    const h = handlePos(p), a = p.tilt * Math.PI / 180;
    let x = p.x + h.x * Math.cos(a) - h.y * Math.sin(a);
    let y = p.y + h.x * Math.sin(a) + h.y * Math.cos(a);
    if (isAngled()) { const q = fwd(x, y); x = q.x; y = q.y; }
    const r = canvas.getBoundingClientRect(), v = VIEWS[viewKey];
    return { x: r.left + (x - v.x) * r.width / v.w, y: r.top + (y - v.y) * r.height / v.h };
  }
  // Measured in screen pixels so the target is the same size in every view.
  function hitHandle(p, pt, e) {
    const h = handleClient(p);
    const dist = Math.hypot(e.clientX - h.x, e.clientY - h.y);
    if (e.pointerType === 'mouse') return dist < 20;
    if (dist >= 28) return false;
    const on = hitPiece(pt);
    // On a small piece the finger target covers most of the art: its middle still moves it.
    if (on === p) {
      const l = toLocal(p, pt), hp = handlePos(p);
      return Math.hypot(l.x - hp.x, l.y - hp.y) < Math.hypot(l.x, l.y);
    }
    // The outer ring must not steal taps meant for a neighbouring piece.
    return !on || dist < 20;
  }
  function hitPiece(pt) {
    for (let i = state.pieces.length - 1; i >= 0; i--) {
      const p = state.pieces[i], d = pieceDims(p), l = toLocal(p, pt);
      if (Math.abs(l.x) <= d.ow / 2 && Math.abs(l.y) <= d.oh / 2) return p;
    }
    return null;
  }
  function scaleSize(p, start, ratio) {
    const a = artOf(p);
    if (a) { a.widthCm = fromIn(clamp(Math.round(toIn(start.w * ratio) * 4) / 4, 1.25, 236)); persistArt(a); } // quarter inch steps
    else { p.wCm = clamp(start.w * ratio, 3, 600); p.hCm = clamp(start.h * ratio, 3, 600); }
  }

  /* Snapping while a piece is dragged. Along each axis it lines up with the middle of the wall (left to right only),
     with the middle or an edge of another piece, or where the gaps to its neighbours become equal. */
  function snapTargets(p, at, axis) {
    const cross = axis === 'x' ? 'y' : 'x';
    const half = (q, ax) => pieceDims(q)[ax === 'x' ? 'ow' : 'oh'] / 2;
    const h = half(p, axis), others = state.pieces.filter((q) => q !== p);
    const list = axis === 'x' ? [{ pos: artX(), line: artX() }] : [];
    others.forEach((q) => {
      list.push({ pos: q[axis], line: q[axis], q });
      if (p.tilt || q.tilt) return; // a tilted piece has no level edges
      [-1, 1].forEach((side) => {
        const line = q[axis] + side * half(q, axis);
        list.push({ pos: line - side * h, line, q, edge: true });
      });
    });
    if (!p.tilt) {
      const row = others.filter((q) => !q.tilt && Math.abs(q[cross] - at[cross]) < half(q, cross) + half(p, cross))
        .map((q) => ({ lo: q[axis] - half(q, axis), hi: q[axis] + half(q, axis) })).sort((a, b) => a.lo - b.lo);
      const add = (pos, gaps) => { if (row.every((r) => pos + h <= r.lo || pos - h >= r.hi)) list.push({ pos, gaps }); };
      for (let i = 0; i + 1 < row.length; i++) {
        const a = row[i], b = row[i + 1], gap = b.lo - a.hi, each = (gap - 2 * h) / 2;
        if (each > 0) add(a.hi + each + h, [[a.hi, a.hi + each], [b.lo - each, b.lo]]);
        if (gap > 0) {
          add(b.hi + gap + h, [[a.hi, b.lo], [b.hi, b.hi + gap]]);
          add(a.lo - gap - h, [[a.lo - gap, a.lo], [a.hi, b.lo]]);
        }
      }
    }
    const max = axis === 'x' ? W : H;
    return list.filter((t) => t.pos >= 0 && t.pos <= max).map((t) => Object.assign(t, { axis }));
  }
  // at = where the finger would put the piece. Returns where it goes, and the guides to show.
  function snapMove(p, at) {
    const reach = 5 * uiScale(), out = { x: at.x, y: at.y, guides: [] };
    ['x', 'y'].forEach((axis) => {
      const list = snapTargets(p, at, axis);
      let best = null;
      list.forEach((t) => {
        const off = Math.abs(t.pos - at[axis]);
        if (off <= reach && (!best || off < best.off - 0.01)) best = { off, pos: t.pos };
      });
      if (!best) return;
      out[axis] = best.pos;
      const hits = list.filter((t) => Math.abs(t.pos - best.pos) < 0.01);
      // pieces of the same size share middle and edges: one line is enough
      out.guides.push(...hits.filter((t) => !t.edge || !hits.some((o) => o.q === t.q && !o.edge)));
    });
    return out;
  }

  const pointers = new Map();
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    const s = selected();
    if (pointers.size === 2 && s) {
      const [a, b] = [...pointers.values()];
      drag = { mode: 'pinch', p: s, startDist: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), start: artSize(s) };
      return;
    }
    if (pointers.size > 1) return;
    const pt = toFlat(e);
    if (s && hitHandle(s, pt, e)) {
      const l = toLocal(s, pt);
      drag = { mode: 'resize', p: s, startDist: Math.max(1, Math.hypot(l.x, l.y)), start: artSize(s) };
    } else {
      const p = hitPiece(pt);
      if (p) {
        const wasSel = state.selectedId === p.id;
        state.selectedId = p.id;
        drag = { mode: 'move', p, ox: pt.x - p.x, oy: pt.y - p.y, sx: pt.x, sy: pt.y, moved: false };
        if (!p.artId && !wasSel) { setTab('artwork'); toast('Now tap an artwork below to hang it here.'); }
      } else {
        state.selectedId = null;
        drag = null;
      }
      refreshPanels();
    }
    requestRender();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pt = toFlat(e);
    if (!drag) {
      if (e.pointerType === 'mouse') {
        const s = selected();
        canvas.style.cursor = s && hitHandle(s, pt, e) ? 'nwse-resize' : hitPiece(pt) ? 'move' : 'default';
      }
      return;
    }
    const p = drag.p;
    if (drag.mode === 'move') {
      if (!drag.moved && Math.hypot(pt.x - drag.sx, pt.y - drag.sy) < 4 * uiScale()) return;
      drag.moved = true;
      const to = snapMove(p, { x: clamp(pt.x - drag.ox, 0, W), y: clamp(pt.y - drag.oy, 0, H) });
      p.x = to.x;
      p.y = to.y;
      drag.guides = to.guides;
      state.layoutMoved = true;
    } else if (drag.mode === 'resize') {
      const l = toLocal(p, pt);
      scaleSize(p, drag.start, Math.hypot(l.x, l.y) / drag.startDist);
      updateSizeFields();
    } else if (drag.mode === 'pinch' && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      scaleSize(p, drag.start, Math.hypot(a.x - b.x, a.y - b.y) / drag.startDist);
      updateSizeFields();
    }
    markDirty();
    requestRender();
  });
  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (drag && (drag.mode !== 'pinch' || pointers.size < 2)) {
      if (drag.mode !== 'move' || drag.moved) renderLibrary();
      drag = null;
      requestRender(); // takes the guides off the wall
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  // iOS Safari only applies :active press styles when the page listens for touches.
  document.addEventListener('touchstart', () => {}, { passive: true });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveProject(); return; }
    if (e.key === 'Escape') {
      if (!$('cropModal').hidden) { closeCrop(null); return; }
      ['projectsModal', 'exportModal', 'artModal', 'drawer'].forEach((id) => { $(id).hidden = true; });
      return;
    }
    const tag = (e.target.tagName || '').toLowerCase();
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y')) {
      // while typing, and in dialogs, these keys keep their usual meaning
      if ((tag === 'input' && !/^(range|checkbox)$/.test(e.target.type)) || dialogs.some((d) => !d.hidden)) return;
      e.preventDefault();
      stepTo(key === 'z' && !e.shiftKey);
      return;
    }
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (document.querySelector('.modal:not([hidden])')) return;
    const s = selected();
    if (!s) return;
    const step = e.shiftKey ? 10 : 2;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      s.x = clamp(s.x + moves[e.key][0], 0, W);
      s.y = clamp(s.y + moves[e.key][1], 0, H);
      state.layoutMoved = true;
      markDirty();
      requestRender();
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      removePiece(s);
    }
  });

  /* ---------------- tabs ---------------- */
  function setTab(t) {
    if (t === state.tab) scrollSheet(0, true);
    else { shownSel = null; $('sheetBody').scrollTop = 0; setSheetOpen(false, true); }
    state.tab = t;
    document.querySelectorAll('#tabbar [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    document.querySelectorAll('.tab-panel').forEach((p) => { p.hidden = p.dataset.panel !== t; });
    renderTab();
    if ((t === 'frames' || t === 'layouts') && phone.matches && !localStorage.getItem('wm_swipe_tip')) {
      localStorage.setItem('wm_swipe_tip', '1');
      toast('Swipe this panel up for more options.', 4000);
    }
  }
  document.querySelectorAll('#tabbar [data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  function renderTab() {
    if (state.tab === 'artwork') { renderLibrary(); renderSelPanel(); followSelection(); }
    else if (state.tab === 'interiors') renderInteriors();
    else if (state.tab === 'frames') renderFrames();
    else if (state.tab === 'layouts') renderLayouts();
  }

  function scrollSheet(top, smooth) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('sheetBody').scrollTo({ top, behavior: smooth && !calm ? 'smooth' : 'auto' });
  }
  // When the selection changes, scroll the sheet to what comes next: the controls of a hung
  // piece, or the library for an empty spot. Swapping art or adjusting a piece doesn't scroll.
  let shownSel = null;
  function followSelection() {
    const p = selected();
    const key = p ? p.id + (p.artId ? ':art' : ':empty') : '';
    if (key === shownSel) return;
    const smooth = shownSel !== null;
    shownSel = key;
    if (!p || !p.artId) { scrollSheet(0, smooth); return; }
    const body = $('sheetBody');
    const view = body.getBoundingClientRect(), panel = $('selPanel').getBoundingClientRect();
    const gap = 10;
    if (panel.top > view.top + gap && panel.bottom > view.bottom) scrollSheet(body.scrollTop + panel.top - view.top - gap, smooth);
  }

  /* ---------------- iPhone: swipe the sheet up and down ---------------- */
  const SHEET_SHORT = 194; // one row of cards; the same number is in styles.css
  // the sheet takes at most 60% of the screen, and no more than its content needs
  function sheetOpenHeight() {
    const body = $('sheetBody'), cs = getComputedStyle(body);
    const rest = $('sheet').offsetHeight - body.offsetHeight;
    const content = document.querySelector('.tab-panel:not([hidden])').offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    return Math.max(SHEET_SHORT, Math.min(content, Math.round(document.querySelector('.app').clientHeight * 0.6) - rest));
  }
  function setSheetHeight(h) {
    if (h === null) $('sheet').style.removeProperty('--body-h');
    else $('sheet').style.setProperty('--body-h', h + 'px');
  }
  function setSheetOpen(open, instant) {
    const sheet = $('sheet'), was = sheetOpen;
    sheetOpen = open && phone.matches;
    sheet.classList.toggle('open', sheetOpen);
    sheet.classList.toggle('dragging', !!instant);
    $('grabber').setAttribute('aria-expanded', String(sheetOpen));
    $('grabber').setAttribute('aria-label', sheetOpen ? 'Show fewer controls' : 'Show more controls');
    setSheetHeight(sheetOpen ? sheetOpenHeight() : null);
    clearTimeout(sheetTimer);
    const settle = () => {
      sheetMoving = false;
      sheet.classList.remove('dragging');
      fitStage();
      if (was && !sheetOpen && !instant) { // back to the row of cards, or to the selected piece's controls
        shownSel = null;
        scrollSheet(0, false);
        if (state.tab === 'artwork') followSelection();
      }
    };
    if (instant) { void sheet.offsetHeight; settle(); return; }
    sheetMoving = true;
    sheetTimer = setTimeout(settle, 280);
  }
  $('grabber').addEventListener('click', () => { if (phone.matches) setSheetOpen(!sheetOpen); });
  phone.addEventListener('change', () => setSheetOpen(false, true));
  window.addEventListener('resize', () => { if (sheetOpen && !swipe) setSheetHeight(sheetOpenHeight()); });
  // selecting a piece or another kind of frame changes how much there is to show
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => { if (sheetOpen && !swipe) setSheetHeight(sheetOpenHeight()); });
    document.querySelectorAll('.tab-panel').forEach((p) => ro.observe(p));
  }
  $('sheet').addEventListener('touchstart', (e) => {
    if (swipe && swipe.on) { endSwipe(); return; } // a second finger ends the swipe
    swipe = null;
    if (!phone.matches || e.touches.length !== 1 || e.target.closest('input')) return;
    const t = e.touches[0], body = $('sheetBody');
    // inside an open sheet a swipe scrolls the controls, unless they are already at the top
    const inside = body.contains(e.target);
    swipe = { x: t.clientX, y: t.clientY, h: body.offsetHeight, inside, atTop: body.scrollTop <= 0, on: false, lastY: t.clientY, lastT: e.timeStamp, speed: 0 };
  }, { passive: true });
  $('sheet').addEventListener('touchmove', (e) => {
    if (!swipe) return;
    const t = e.touches[0], dx = t.clientX - swipe.x, dy = t.clientY - swipe.y;
    if (!swipe.on) {
      if (Math.hypot(dx, dy) < 4) return;
      const vertical = Math.abs(dy) > Math.abs(dx);
      const scrolls = swipe.inside && sheetOpen && !(swipe.atTop && dy > 0);
      if (!vertical || scrolls || !e.cancelable) { swipe = null; return; }
      swipe.on = true;
      swipe.max = sheetOpenHeight();
      clearTimeout(sheetTimer);
      sheetMoving = true;
      $('sheet').classList.add('dragging');
    }
    e.preventDefault();
    const dt = e.timeStamp - swipe.lastT;
    if (dt > 0) { swipe.speed = (t.clientY - swipe.lastY) / dt; swipe.lastY = t.clientY; swipe.lastT = e.timeStamp; }
    setSheetHeight(clamp(swipe.h - dy, SHEET_SHORT, swipe.max));
  }, { passive: false });
  function endSwipe(e) {
    const s = swipe;
    swipe = null;
    if (!s || !s.on) return;
    const h = $('sheetBody').offsetHeight;
    // a finger that rested before letting go is not a flick
    const speed = e && e.timeStamp - s.lastT > 80 ? 0 : s.speed;
    const open = Math.abs(speed) > 0.3 ? speed < 0 : h > (SHEET_SHORT + s.max) / 2;
    if (!sheetOpen && !open && s.lastY > s.y) scrollSheet(0, true); // a swipe down on the short sheet goes back to its first row
    $('sheet').classList.remove('dragging');
    setSheetOpen(open);
  }
  $('sheet').addEventListener('touchend', endSwipe);
  $('sheet').addEventListener('touchcancel', endSwipe);

  /* ---------------- artwork tab ---------------- */
  function renderLibrary() {
    const box = $('artLibrary');
    box.textContent = '';
    const s = selected();
    if (!library.length) {
      const add = el('label', 'art-card add-card');
      const th = el('div', 'thumb', '+');
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.hidden = true;
      inp.addEventListener('change', (e) => onArtFiles(e.target));
      const meta = el('div', 'meta');
      meta.append(el('div', 'name', 'Add artwork'));
      add.append(th, meta, inp);
      box.append(add);
    }
    library.forEach((a) => {
      const card = el('div', 'art-card' + (s && s.artId === a.id ? ' on' : ''));
      card.setAttribute('role', 'button');
      card.tabIndex = 0;
      const th = el('div', 'thumb');
      const c = document.createElement('canvas');
      c.width = a.thumb.width; c.height = a.thumb.height;
      c.getContext('2d').drawImage(a.thumb, 0, 0);
      th.append(c);
      const meta = el('div', 'meta');
      const info = el('div');
      info.append(el('div', 'name', a.name), el('div', 'size', fmtWH(a.widthCm, artH(a))));
      const dots = el('button', 'dots', '⋮');
      dots.setAttribute('aria-label', 'Artwork details');
      dots.addEventListener('click', (e) => { e.stopPropagation(); openArtModal(a); });
      meta.append(info, dots);
      card.append(th, meta);
      card.addEventListener('click', () => placeArt(a.id));
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter') placeArt(a.id); });
      box.append(card);
    });
    const empty = state.pieces.filter((p) => !p.artId).length;
    $('artHint').textContent = !library.length
      ? 'Add a photo of your artwork with the + button.'
      : s ? (s.artId ? 'Tap another artwork to swap it into the selected spot.' : 'Tap an artwork to hang it in the selected spot.')
        : empty ? 'Tap a + on the wall, then pick an artwork.' : 'Tap an artwork to add it to the wall.';
  }

  function renderSelPanel() {
    const p = selected();
    $('selPanel').hidden = !p;
    if (!p) return;
    const a = artOf(p);
    const s = artSize(p);
    $('selTitle').textContent = a ? a.name : 'Empty spot';
    $('selSub').textContent = `${fmtWH(s.w, s.h)} · ${frameDef(p.frame).label}`;
    $('btnEditArt').hidden = !a;
    updateSizeFields();
    $('tilt').value = p.tilt;
    $('tiltVal').textContent = `${p.tilt}°`;
    $('shadow').checked = !!p.shadow;
    $('light').checked = !!p.light;
    $('lightRow').hidden = !!state.interiorId || state.camera || !scene().photo;
    const i = state.pieces.indexOf(p);
    $('btnForward').disabled = i === state.pieces.length - 1;
    $('btnBackward').disabled = i === 0;
  }
  function updateSizeFields(skip) {
    const p = selected();
    if (!p) return;
    const s = artSize(p);
    if (skip !== 'w' && document.activeElement !== $('wInput')) $('wInput').value = fmt(s.w);
    if (skip !== 'h' && document.activeElement !== $('hInput')) $('hInput').value = fmt(s.h);
    $('selSub').textContent = `${fmtWH(s.w, s.h)} · ${frameDef(p.frame).label}`;
    $('printHint').textContent = markPrint('printSizes', artOf(p), s);
    $('printHint').hidden = !$('printHint').textContent;
  }

  /* Print sizes: the paper turns to suit the picture. A picture of another shape is made as big as fits, never stretched
     or cut. A straightened photo's shape is an estimate, so when it is close the print size corrects it. */
  function printFit(a, s, [short, long]) {
    const w = fromIn(s.w > s.h ? long : short), h = fromIn(s.w > s.h ? short : long);
    if (!a || Math.abs(artHAt(a, w) - h) < 0.01) return { w, h, fills: true };
    const shape = a.art.width / a.art.height;
    if (a.quad && Math.abs(shape / (w / h) - 1) < 0.06) return { w, h, fills: true, reshape: true };
    const fw = Math.min(w, h * shape);
    return { w: fw, h: artHAt(a, fw), fills: false };
  }
  function buildPrintSizes(id, onPick) {
    PRINTS.forEach((print) => {
      const b = el('button', '', `${print[0]} x ${print[1]}`);
      b.setAttribute('aria-label', `${print[0]} by ${print[1]} inches`);
      b.addEventListener('click', () => {
        // on iPhone a tapped button doesn't take the cursor out of a size field, which would keep its old number
        if (document.activeElement && document.activeElement.type === 'number') document.activeElement.blur();
        onPick(print);
      });
      $(id).append(b);
    });
  }
  // Marks the print size in use. Returns a note when the picture doesn't fill it.
  function markPrint(id, a, s) {
    let note = '';
    PRINTS.forEach((print, i) => {
      const f = printFit(a, s, print);
      const on = Math.abs(f.w - s.w) < 0.01 && Math.abs(f.h - s.h) < 0.01;
      const b = $(id).children[i];
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      if (!on || f.fills) return;
      const crop = print[2] && (s.w > s.h ? [print[2][1], print[2][0]] : print[2]);
      note = `Whole picture: ${fmtWH(s.w, s.h)}.` + (crop ? ` Crop to ${crop.join(':')} to fill ${print[0]} x ${print[1]}.` : '');
    });
    return note;
  }
  function applyPrint(a, print) {
    const f = printFit(a, { w: a.widthCm, h: artH(a) }, print);
    if (f.reshape) {
      a.quadRatio = f.w / f.h * a.crop.h / a.crop.w;
      buildArt(a);
    }
    a.widthCm = f.w;
  }
  buildPrintSizes('printSizes', (print) => {
    const p = selected();
    if (!p) return;
    const a = artOf(p);
    if (a) { applyPrint(a, print); setSize(p, a.widthCm, null); }
    else { const f = printFit(null, artSize(p), print); setSize(p, f.w, f.h); }
    updateSizeFields();
    renderLibrary();
  });
  function setSize(p, wCm, hCm) {
    const a = artOf(p);
    if (a) {
      a.widthCm = clamp(wCm != null ? wCm : hCm * a.art.width / a.art.height, 1, 1000);
      persistArt(a);
    } else {
      if (wCm != null) p.wCm = clamp(wCm, 1, 1000);
      if (hCm != null) p.hCm = clamp(hCm, 1, 1000);
    }
    rearrangeIfLayout();
    markDirty();
    requestRender();
  }
  $('wInput').addEventListener('input', (e) => { const v = parseFloat(e.target.value); const p = selected(); if (p && v > 0) { setSize(p, fromIn(v), null); updateSizeFields('w'); } });
  $('hInput').addEventListener('input', (e) => { const v = parseFloat(e.target.value); const p = selected(); if (p && v > 0) { setSize(p, null, fromIn(v)); updateSizeFields('h'); } });
  ['wInput', 'hInput'].forEach((id) => $(id).addEventListener('change', () => { updateSizeFields(); renderLibrary(); }));
  function withSel(fn) {
    const p = selected();
    if (!p) return;
    fn(p);
    markDirty();
    requestRender();
    renderTab();
  }
  $('tilt').addEventListener('input', (e) => withSel((p) => { p.tilt = Number(e.target.value); }));
  $('tilt').addEventListener('dblclick', () => withSel((p) => { p.tilt = 0; }));
  $('shadow').addEventListener('change', (e) => withSel((p) => { p.shadow = e.target.checked; }));
  $('light').addEventListener('change', (e) => withSel((p) => { p.light = e.target.checked; }));
  $('btnCenter').addEventListener('click', () => withSel((p) => { p.x = artX(); state.layoutMoved = true; }));
  $('btnDuplicate').addEventListener('click', () => {
    const p = selected();
    if (!p) return;
    const q = Object.assign({}, p, { id: newId('p'), x: clamp(p.x + 60, 0, W), y: clamp(p.y + 40, 0, H) });
    state.pieces.push(q);
    state.selectedId = q.id;
    state.layoutId = null;
    markDirty();
    refreshAll();
  });
  $('btnForward').addEventListener('click', () => withSel((p) => {
    const i = state.pieces.indexOf(p);
    if (i < state.pieces.length - 1) { state.pieces.splice(i, 1); state.pieces.splice(i + 1, 0, p); }
  }));
  $('btnBackward').addEventListener('click', () => withSel((p) => {
    const i = state.pieces.indexOf(p);
    if (i > 0) { state.pieces.splice(i, 1); state.pieces.splice(i - 1, 0, p); }
  }));
  $('btnRemove').addEventListener('click', () => { const p = selected(); if (p) removePiece(p); });
  $('btnEditArt').addEventListener('click', () => { const p = selected(); const a = p && artOf(p); if (a) openArtModal(a); });

  function removePiece(p) {
    state.pieces = state.pieces.filter((q) => q !== p);
    if (state.selectedId === p.id) state.selectedId = null;
    state.layoutId = null;
    markDirty();
    refreshAll();
  }

  function placeArt(artId) {
    let p = selected();
    if (!p) p = state.pieces.find((q) => !q.artId);
    if (p) {
      p.artId = artId;
    } else {
      p = makePiece(Object.assign(styleFrom(state.pieces[state.pieces.length - 1]), { artId, x: artX(), y: artY() }));
      if (state.pieces.length) {
        // hang it to the right of what's already on the wall
        const k = ppcm();
        const right = Math.max(...state.pieces.map((q) => q.x + pieceDims(q).ow / 2));
        const ref = state.pieces[state.pieces.length - 1];
        p.x = clamp(right + state.gapCm * k + pieceDims(p).ow / 2, 0, W - pieceDims(p).ow / 2);
        p.y = ref.y;
      }
      state.pieces.push(p);
      state.layoutId = null;
    }
    state.selectedId = p.id;
    rearrangeIfLayout();
    markDirty();
    refreshAll();
  }

  async function onArtFiles(input) {
    const files = [...input.files];
    input.value = '';
    let straightened = 0;
    for (let i = 0; i < files.length; i++) {
      try {
        const { src, img } = await fileToImage(files[i], 2400);
        const base = files[i].name.replace(/\.[^.]+$/, '').slice(0, 28);
        const name = /^(IMG|DSC|PXL|image)[-_ ]?\d+/i.test(base) || !base ? nextArtName() : base;
        let opts = { name };
        if (files.length === 1) {
          const r = await openCrop(img, 0, null, null, null, true);
          if (!r) return;
          opts = Object.assign(opts, { rotation: r.rotation, crop: r.crop, quad: r.quad, quadRatio: r.quadRatio });
        } else {
          const found = window.WM_findPainting(rotatedCanvas(img, 0));
          if (found && found.sure) { opts.quad = found.quad; straightened++; }
        }
        const a = await addArtwork(src, img, opts);
        placeArt(a.id);
        if (files.length === 1) { setTab('artwork'); openArtModal(a, true); }
      } catch (err) {
        toast(err.message || 'Could not add that image.', 4500, true);
      }
    }
    if (files.length > 1) setTab('artwork');
    if (straightened) toast(`Straightened ${straightened} of ${files.length} photos. To change one, tap its ⋮, then Crop & straighten.`, 6000);
  }
  $('artInput').addEventListener('change', (e) => onArtFiles(e.target));
  $('artInput2').addEventListener('change', (e) => onArtFiles(e.target));

  /* artwork details modal */
  let modalArt = null;
  function openArtModal(a, isNew) {
    modalArt = a;
    $('artTitle').textContent = isNew ? 'How big is it?' : 'Artwork details';
    $('artName').value = a.name;
    DETAILS.forEach((k) => { $('art-' + k).value = a[k] || ''; });
    $('artLabel').checked = !!a.label;
    $('artLabelPrice').checked = a.labelPrice !== false;
    $('artMore').open = false;
    fillArtModal();
    showLabelOptions();
    $('artModal').hidden = false;
    document.querySelector('#artModal .modal-card').scrollTop = 0;
    if (isNew) setTimeout(() => $('artW').select(), 50);
  }
  function fillArtModal(skip) {
    const a = modalArt;
    if (skip !== 'w') $('artW').value = fmt(a.widthCm);
    if (skip !== 'h') $('artH').value = fmt(artH(a));
    $('artSizeHint').textContent = markPrint('artPrints', a, { w: a.widthCm, h: artH(a) }) || (a.quad
      ? 'Enter the real size of the artwork. The shape was worked out from the photo, so correct the height if it is a little off.'
      : "Enter the real size of the artwork. Height follows the image's shape.");
    const c = $('artPreview'), g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    const s = Math.min(c.width / a.thumb.width, c.height / a.thumb.height);
    g.drawImage(a.thumb, (c.width - a.thumb.width * s) / 2, (c.height - a.thumb.height * s) / 2, a.thumb.width * s, a.thumb.height * s);
  }
  const DETAILS = ['artist', 'medium', 'year', 'price'];
  function showLabelOptions() {
    $('artLabelPriceRow').hidden = !modalArt.label || !(modalArt.price || '').trim();
  }
  function detailChanged() {
    persistArt(modalArt);
    showLabelOptions();
    markDirty();
    requestRender();
  }
  DETAILS.forEach((k) => $('art-' + k).addEventListener('input', (e) => { modalArt[k] = e.target.value; detailChanged(); }));
  $('artLabel').addEventListener('change', (e) => { modalArt.label = e.target.checked; detailChanged(); });
  $('artLabelPrice').addEventListener('change', (e) => { modalArt.labelPrice = e.target.checked; detailChanged(); });
  $('artMore').addEventListener('toggle', () => { if ($('artMore').open) $('artMore').scrollIntoView({ block: 'start' }); });
  function artChanged() {
    persistArt(modalArt);
    rearrangeIfLayout();
    markDirty();
    requestRender();
  }
  $('artName').addEventListener('input', (e) => { modalArt.name = e.target.value.slice(0, 40) || 'Artwork'; detailChanged(); });
  $('artW').addEventListener('input', (e) => { const v = parseFloat(e.target.value); if (v > 0) { modalArt.widthCm = clamp(fromIn(v), 1, 1000); fillArtModal('w'); artChanged(); } });
  // A straightened photo's shape is an estimate, so its height can be corrected without changing the width.
  $('artH').addEventListener('change', (e) => {
    const a = modalArt, v = parseFloat(e.target.value);
    if (!a.quad || !(v > 0)) return;
    const ratio = clamp(a.widthCm / fromIn(v), 0.1, 10);
    a.quadRatio = ratio * a.crop.h / a.crop.w;
    buildArt(a);
    fillArtModal('h');
    artChanged();
  });
  $('artH').addEventListener('input', (e) => { if (modalArt.quad) return; const v = parseFloat(e.target.value); if (v > 0) { modalArt.widthCm = clamp(fromIn(v) * modalArt.art.width / modalArt.art.height, 1, 1000); fillArtModal('h'); artChanged(); } });
  buildPrintSizes('artPrints', (print) => { applyPrint(modalArt, print); fillArtModal(); artChanged(); });
  function closeArtModal() {
    clearTimeout(modalArt._t); // save now: the app may be closed straight after
    DB.put('artworks', artRecord(modalArt)).catch(() => {});
    $('artModal').hidden = true;
    refreshAll();
  }
  $('artDone').addEventListener('click', closeArtModal);
  $('artWhite').addEventListener('click', () => { closeArtModal(); openExport('white', modalArt); });
  $('artCrop').addEventListener('click', async () => {
    const a = modalArt;
    $('artModal').hidden = true;
    const r = await openCrop(a.img, a.rotation, a.crop, a.quad, a.quadRatio);
    if (r) {
      const oldLong = Math.max(a.widthCm, artH(a));
      a.rotation = r.rotation; a.crop = r.crop; a.quad = r.quad; a.quadRatio = r.quadRatio;
      buildArt(a);
      a.widthCm = defaultWidthFor(a, oldLong);
      artChanged();
    }
    openArtModal(a);
    refreshAll();
  });
  $('artDelete').addEventListener('click', async () => {
    const a = modalArt;
    if (!confirm(`Delete "${a.name}" from your artworks?`)) return;
    state.pieces.forEach((p) => { if (p.artId === a.id) { p.wCm = a.widthCm; p.hCm = artH(a); p.artId = null; } });
    library = library.filter((x) => x !== a);
    forgetInHistory(a.id);
    await DB.del('artworks', a.id).catch(() => {});
    $('artModal').hidden = true;
    markDirty();
    refreshAll();
  });

  /* ---------------- interiors tab ---------------- */
  function buildFilterRow(box, list, current, onPick) {
    box.textContent = '';
    list.forEach(([id, label]) => {
      const b = el('button', id === current ? 'on' : '', label);
      b.addEventListener('click', () => onPick(id));
      box.append(b);
    });
  }
  function saveFavs() { localStorage.setItem('wm_favs', JSON.stringify([...favorites])); }
  function heartBtn(id) {
    const h = el('button', 'heart' + (favorites.has(id) ? ' on' : ''));
    h.innerHTML = ICON_HEART;
    h.setAttribute('aria-label', 'Favourite');
    h.addEventListener('click', (e) => {
      e.stopPropagation();
      if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
      saveFavs();
      renderInteriors();
    });
    return h;
  }
  function renderInteriors() {
    buildFilterRow($('interiorFilters'), INTERIOR_FILTERS, state.interiorFilter, (id) => { state.interiorFilter = id; renderInteriors(); });
    const box = $('interiorList');
    box.textContent = '';
    const f = state.interiorFilter;
    if (f === 'all' || f === 'mine') {
      const add = el('button', 'int-card add');
      add.append(el('b', '', '+'), el('span', '', 'Add room photo'));
      add.addEventListener('click', () => $('wallInput').click());
      box.append(add);
    }
    const items = [];
    if (f !== 'mine') SCENES.forEach((sc) => {
      if (sc.retired) return;
      if (f === 'favorites' ? !favorites.has(sc.id) : f !== 'all' && sc.kind !== f) return;
      items.push({ kind: 'scene', sc });
    });
    if (['all', 'mine', 'favorites'].includes(f)) interiors.forEach((it) => {
      if (f === 'favorites' && !favorites.has(it.id)) return;
      items.push({ kind: 'mine', it });
    });
    if (!items.length && f === 'favorites') box.append(el('div', 'empty-row', 'Tap the heart on a room to keep it here.'));
    items.forEach((item) => {
      const on = item.kind === 'scene' ? !state.interiorId && state.sceneId === item.sc.id : state.interiorId === item.it.id;
      const card = el('div', 'int-card' + (on ? ' on' : '') + (item.kind === 'scene' && item.sc.tall ? ' tall' : ''));
      card.setAttribute('role', 'button');
      const c = document.createElement(item.kind === 'scene' ? 'img' : 'canvas');
      if (item.kind !== 'scene') { c.width = 420; c.height = 262; }
      if (item.kind === 'scene') {
        c.loading = 'lazy'; // with 100 rooms, only fetch the pictures that scroll into view
        c.decoding = 'async';
        c.alt = '';
        c.src = item.sc.thumb;
        card.append(c, el('span', 'label', item.sc.name), heartBtn(item.sc.id));
        card.append(el('span', 'dims', wallDims(item.sc)));
        card.addEventListener('click', () => selectScene(item.sc.id));
      } else {
        const img = item.it.img, g = c.getContext('2d');
        const s = Math.max(c.width / img.width, c.height / img.height);
        g.drawImage(img, (c.width - img.width * s) / 2, (c.height - img.height * s) / 2, img.width * s, img.height * s);
        const del = el('button', 'trash');
        del.innerHTML = ICON_TRASH;
        del.setAttribute('aria-label', 'Delete room photo');
        del.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (!confirm('Delete this room photo?')) return;
          interiors = interiors.filter((x) => x !== item.it);
          await DB.del('interiors', item.it.id).catch(() => {});
          if (state.interiorId === item.it.id) selectScene(state.sceneId);
          forgetInHistory(item.it.id);
          renderInteriors();
        });
        card.append(c, el('span', 'label', item.it.name), heartBtn(item.it.id), del);
        card.addEventListener('click', () => selectInterior(item.it.id));
      }
      box.append(card);
    });
    // the app doesn't know where the wall is in someone's own photo, so those can't be repainted
    const canColor = !state.interiorId;
    if (!canColor && state.interiorSub === 'colors') state.interiorSub = 'views';
    document.querySelector('#interiorSubtabs [data-sub=colors]').hidden = !canColor;
    document.querySelectorAll('#interiorSubtabs button').forEach((b) => b.classList.toggle('on', b.dataset.sub === state.interiorSub));
    document.querySelectorAll('[data-subpanel]').forEach((p) => { p.hidden = p.dataset.subpanel !== state.interiorSub; });
    document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === (isTall() && !model() ? 'straight' : state.view)));
    renderWallColors();
    updateWallWidthUI();
  }
  document.querySelectorAll('#interiorSubtabs button').forEach((b) => b.addEventListener('click', () => {
    state.interiorSub = b.dataset.sub;
    renderInteriors();
    showRoomOptions();
  }));
  // on a phone the options are below the fold, so bring them up
  function showRoomOptions() {
    const body = $('sheetBody');
    scrollSheet(body.scrollTop + $('interiorSubtabs').getBoundingClientRect().top - body.getBoundingClientRect().top, true);
  }
  $('btnRoomOptions').addEventListener('click', showRoomOptions);
  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
    if (state.camera) { toast('Exit the camera view first.'); return; }
    if (isTall() && !model() && b.dataset.view === 'angled') { toast('The angled view works on the 3D rooms and the wide rooms.'); return; }
    state.view = b.dataset.view;
    markDirty();
    renderInteriors();
    requestRender();
  }));

  function renderWallColors() {
    const box = $('wallColors');
    box.textContent = '';
    const opt = (bg, label, on, fn) => {
      const b = el('button', 'round-opt' + (on ? ' on' : ''));
      const i = el('i');
      i.style.background = bg;
      b.append(i, document.createTextNode(label));
      b.addEventListener('click', fn);
      box.append(b);
    };
    const sc = scene();
    opt(`linear-gradient(135deg, ${sc.wall[0]}, ${sc.wall[1]})`, 'Original', !state.wallColor, () => setWallColor(null));
    WALL_COLORS.forEach(([c, label]) => opt(c, label, state.wallColor === c, () => setWallColor(c)));
    const isCustom = state.wallColor && !WALL_COLORS.some(([c]) => c === state.wallColor);
    opt(isCustom ? state.wallColor : 'conic-gradient(#e2674e, #e9a23b, #9bc27a, #5aa0c8, #8a6cc8, #e2674e)', 'Custom', isCustom, () => pickColor(state.wallColor || '#d8d2c8', setWallColor));
  }
  function setWallColor(c) {
    state.wallColor = c;
    scene().wallFailed = false; // picking a colour tries again after a lost connection
    markDirty();
    renderInteriors();
    requestRender();
  }
  function pickColor(start, cb) {
    const inp = $('colorPicker');
    inp.value = start && /^#[0-9a-f]{6}$/i.test(start) ? start : '#888888';
    const onInput = () => cb(inp.value);
    inp.oninput = onInput;
    inp.onchange = onInput;
    inp.click();
  }

  function selectScene(id) {
    const sc = SCENES.find((s) => s.id === id) || SCENES[0];
    const prevY = artY(), prevX = artX();
    state.interiorId = null;
    state.sceneId = sc.id;
    state.wallWidthCm = sc.wallWidthCm;
    state.pieces.forEach((p) => { p.x += artX() - prevX; p.y = clamp(p.y + (artY() - prevY), 0, H); });
    rearrangeIfLayout();
    keepInView();
    markDirty();
    refreshAll();
  }
  // a tall room shows less to the left and right, so bring back anything that would be out of sight
  function keepInView() {
    if (isTall()) state.pieces.forEach((p) => { p.x = clamp(p.x, 440, 1160); });
  }
  function selectInterior(id) {
    const it = interiors.find((i) => i.id === id);
    if (!it) return;
    const prevY = artY(), prevX = artX();
    state.interiorId = id;
    state.wallWidthCm = it.wallWidthCm || 350;
    state.pieces.forEach((p) => { p.x += artX() - prevX; p.y = clamp(p.y + (artY() - prevY), 0, H); });
    markDirty();
    refreshAll();
  }
  $('wallInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { src, img } = await fileToImage(file, 2600);
      const it = { id: newId('i'), name: `My room ${interiors.length + 1}`, src, img, created: Date.now(), wallWidthCm: 350 };
      interiors.unshift(it);
      await DB.put('interiors', { id: it.id, name: it.name, src, created: it.created, wallWidthCm: 350 }).catch(() => {});
      state.interiorFilter = 'mine';
      selectInterior(it.id);
      state.interiorSub = 'scale';
      renderInteriors();
      toast('Set the wall width under Scale so your art shows at true size.', 4000);
    } catch (err) { toast(err.message); }
  });

  // Photo room wall sizes are estimates, so they say "about". 3D rooms are built to size.
  function wallDims(sc) {
    return `${sc.quad ? '' : '≈ '}${Math.round(toIn(sc.wallCm[0]))} x ${Math.round(toIn(sc.wallCm[1]))} in`;
  }
  function updateWallWidthUI() {
    const sc = scene(), photo = !state.interiorId && !state.camera && sc.photo;
    $('roomDims').hidden = !photo;
    if (photo) $('roomDims').textContent = `${sc.name}: the wall you can see is ${wallDims(sc)} (width x height). ${sc.sizeNote}${sc.credit ? ` Picture: ${sc.credit}.` : ''}`;
    const seen = state.wallWidthCm * (isTall() ? 0.5 : 1);
    $('wallWidth').value = toIn(state.wallWidthCm);
    $('wallWidthVal').textContent = `${Math.round(toIn(seen))} in`;
  }
  $('wallWidth').addEventListener('input', (e) => {
    state.wallWidthCm = fromIn(Number(e.target.value));
    const it = interior();
    if (it) {
      it.wallWidthCm = state.wallWidthCm;
      persistInterior(it);
    }
    updateWallWidthUI();
    rearrangeIfLayout();
    markDirty();
    requestRender();
  });

  /* ---------------- frames tab ---------------- */
  function exampleArt() {
    const c = logoCanvas(200);
    return { art: c, thumb: c, widthCm: 40, edge: '#ffffff' };
  }
  let sampleArt = null;
  function frameTile(f, p) {
    const c = document.createElement('canvas');
    c.width = 236; c.height = 236;
    const g = c.getContext('2d');
    g.fillStyle = '#2a2c32';
    g.fillRect(0, 0, 236, 236);
    const a = (p && artOf(p)) || library[0] || (sampleArt = sampleArt || exampleArt());
    const k = 7;
    const fake = makePiece({
      frame: f.id, frameCm: f.width || 0, matCm: f.mat || 0, matColor: p ? p.matColor : MAT_COLORS[0],
      sideColor: p ? p.sideColor : 'wrap', shadow: true, _art: { art: a.art, widthCm: 40, edge: a.edge },
    });
    const d = pieceDims(fake, k);
    fake.x = 46 + d.ow / 2;
    fake.y = 46 + d.oh / 2;
    drawPiece(g, fake, k, true);
    return c;
  }
  function renderFrames() {
    buildFilterRow($('frameFilters'), FRAME_FILTERS, state.frameFilter, (id) => { state.frameFilter = id; renderFrames(); });
    const box = $('frameList');
    box.textContent = '';
    const p = selected() || state.pieces.find((q) => q.artId) || state.pieces[0];
    const cur = p ? p.frame : null;
    FRAMES.forEach((f) => {
      if (f.cat !== 'none' && state.frameFilter !== 'all' && f.cat !== state.frameFilter) return;
      const b = el('button', 'frame-card' + (cur === f.id ? ' on' : ''));
      if (f.cat === 'none') b.append(el('div', 'none', 'No frame'));
      else b.append(frameTile(f, p), el('span', '', f.label));
      b.addEventListener('click', () => applyFrame(f));
      box.append(b);
    });
    const f = p ? frameDef(p.frame) : FRAMES[0];
    $('sideOptions').hidden = !p || f.cat !== 'none';
    $('frameOptions').hidden = !p || f.cat === 'none';
    $('btnFrameAll').hidden = state.pieces.length < 2;
    $('frameHint').textContent = !state.pieces.length ? 'Add an artwork to the wall first.' : (selected() ? '' : 'Tip: select an artwork on the wall to frame just that one.');
    if (!p) return;
    renderSideColors(p);
    $('frameWidthField').hidden = f.cat === 'none';
    $('frameWidth').value = toIn(p.frameCm);
    $('frameWidthVal').textContent = `${fmt(p.frameCm)} in`;
    const matOk = f.cat === 'gallery' || f.cat === 'classic';
    $('matField').hidden = !matOk;
    $('matWidth').value = toIn(p.matCm);
    $('matWidthVal').textContent = p.matCm ? `${fmt(p.matCm)} in` : 'None';
    const mc = $('matColors');
    mc.textContent = '';
    MAT_COLORS.forEach((col) => {
      const b = el('button', 'round-opt' + (p.matColor === col ? ' on' : ''));
      const i = el('i'); i.style.background = col;
      b.append(i);
      b.setAttribute('aria-label', 'Mat colour');
      b.addEventListener('click', () => frameTargets().forEach((q) => { q.matColor = col; if (!q.matCm) q.matCm = fromIn(2); }) || afterFrameChange());
      mc.append(b);
    });
  }
  function frameTargets() {
    const s = selected();
    if (s) return [s];
    return state.pieces;
  }
  function afterFrameChange() {
    rearrangeIfLayout();
    markDirty();
    requestRender();
    renderFrames();
  }
  function applyFrame(f) {
    if (!state.pieces.length) { toast('Add an artwork to the wall first.'); return; }
    frameTargets().forEach((p) => {
      p.frame = f.id;
      if (f.cat !== 'none') { p.frameCm = f.width; p.matCm = f.mat || 0; }
    });
    afterFrameChange();
  }
  $('btnFrameAll').addEventListener('click', () => {
    const s = selected() || state.pieces[0];
    if (!s) return;
    state.pieces.forEach((p) => Object.assign(p, styleFrom(s)));
    afterFrameChange();
    toast('Frame applied to every artwork.');
  });
  $('frameWidth').addEventListener('input', (e) => { frameTargets().forEach((p) => { p.frameCm = fromIn(Number(e.target.value)); }); afterFrameChange(); });
  $('matWidth').addEventListener('input', (e) => { frameTargets().forEach((p) => { p.matCm = fromIn(Number(e.target.value)); }); afterFrameChange(); });

  function renderSideColors(p) {
    const box = $('sideColors');
    box.textContent = '';
    const a = artOf(p);
    const opt = (content, label, on, fn) => {
      const b = el('button', 'round-opt' + (on ? ' on' : ''));
      b.append(content, document.createTextNode(label));
      b.addEventListener('click', fn);
      box.append(b);
    };
    const preset = ['wrap', '#ffffff', '#111111'];
    const custom = !preset.includes(p.sideColor);
    const pick = el('i');
    pick.innerHTML = ICON_PICK;
    pick.style.background = custom ? p.sideColor : '';
    pick.style.color = '#fff';
    opt(pick, 'Pick', custom, async () => {
      const set = (c) => { frameTargets().forEach((q) => { q.sideColor = c; }); afterFrameChange(); };
      if (window.EyeDropper) {
        try { const r = await new window.EyeDropper().open(); set(r.sRGBHex); return; } catch (e) { return; }
      }
      pickColor(custom ? p.sideColor : (a ? a.edge : '#888888'), set);
    });
    const wrap = document.createElement('canvas');
    wrap.width = 64; wrap.height = 64;
    const wg = wrap.getContext('2d');
    if (a) wg.drawImage(a.art, 0, 0, a.art.width * 0.08, a.art.height, 0, 0, 64, 64); else { wg.fillStyle = '#6f9ccc'; wg.fillRect(0, 0, 64, 64); }
    opt(wrap, 'Image wrap', p.sideColor === 'wrap', () => { frameTargets().forEach((q) => { q.sideColor = 'wrap'; }); afterFrameChange(); });
    const white = el('i'); white.style.background = '#ffffff';
    opt(white, 'White', p.sideColor === '#ffffff', () => { frameTargets().forEach((q) => { q.sideColor = '#ffffff'; }); afterFrameChange(); });
    const black = el('i'); black.style.background = '#111111';
    opt(black, 'Black', p.sideColor === '#111111', () => { frameTargets().forEach((q) => { q.sideColor = '#111111'; }); afterFrameChange(); });
  }

  /* ---------------- layouts tab ---------------- */
  function layoutTile(L) {
    const c = document.createElement('canvas');
    c.width = 236; c.height = 236;
    const g = c.getContext('2d');
    g.fillStyle = '#2a2c32'; g.fillRect(0, 0, 236, 236);
    const gap = 3;
    const colW = L.cols.map((col) => Math.max(...col.map((s) => s[0])));
    const colH = L.cols.map((col) => col.reduce((t, s) => t + s[1], 0) + gap * (col.length - 1));
    const totW = colW.reduce((t, v) => t + v, 0) + gap * (L.cols.length - 1);
    const totH = Math.max(...colH);
    const s = Math.min(150 / totW, 150 / totH);
    let x = 118 - totW * s / 2;
    L.cols.forEach((col, ci) => {
      let y = 118 - colH[ci] * s / 2;
      col.forEach(([w, h]) => {
        const gr = g.createLinearGradient(0, y, 0, y + h * s);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#c9cbd0');
        g.fillStyle = gr;
        g.fillRect(x + (colW[ci] - w) * s / 2, y, w * s, h * s);
        y += (h + gap) * s;
      });
      x += (colW[ci] + gap) * s;
    });
    return c;
  }
  function renderLayouts() {
    const box = $('layoutList');
    box.textContent = '';
    LAYOUTS.forEach((L) => {
      const b = el('button', 'layout-card' + (state.layoutId === L.id ? ' on' : ''));
      b.append(layoutTile(L));
      b.setAttribute('aria-label', `Layout with ${L.cols.flat().length} pieces`);
      b.addEventListener('click', () => applyLayout(L));
      box.append(b);
    });
    $('gapRange').value = toIn(state.gapCm);
    $('gapVal').textContent = `${fmt(state.gapCm)} in`;
  }
  function applyLayout(L) {
    const arts = state.pieces.filter((p) => p.artId).map((p) => p.artId);
    const style = styleFrom(selected() || state.pieces[0]);
    const spots = L.cols.flat();
    state.pieces = spots.map(([w, h], i) => makePiece(Object.assign({}, style, { wCm: fromIn(w), hCm: fromIn(h), artId: arts[i] || null })));
    state.layoutId = L.id;
    state.layoutMoved = false;
    state.selectedId = null;
    arrange(L);
    if (arts.length > spots.length) toast(`This layout has ${spots.length} spots, so ${arts.length - spots.length} artwork(s) were taken off the wall.`);
    markDirty();
    refreshAll();
  }
  function arrange(L) {
    const k = ppcm();
    const gap = state.gapCm;
    let i = 0;
    const cols = L.cols.map((col) => col.map(() => state.pieces[i++]).filter(Boolean));
    const outer = (p) => { const d = pieceDims(p, 1); return { w: d.ow, h: d.oh }; };
    const colW = cols.map((col) => Math.max(...col.map((p) => outer(p).w)));
    const colH = cols.map((col) => col.reduce((t, p) => t + outer(p).h, 0) + gap * (col.length - 1));
    const totW = colW.reduce((t, v) => t + v, 0) + gap * (cols.length - 1);
    let x = artX() - (totW * k) / 2;
    const cy = artY();
    cols.forEach((col, ci) => {
      let y = cy - (colH[ci] * k) / 2;
      col.forEach((p) => {
        const o = outer(p);
        p.x = x + (colW[ci] * k) / 2;
        p.y = y + (o.h * k) / 2;
        y += (o.h + gap) * k;
      });
      x += (colW[ci] + gap) * k;
    });
  }
  function rearrangeIfLayout() {
    if (!state.layoutId || state.layoutMoved) return;
    const L = LAYOUTS.find((l) => l.id === state.layoutId);
    if (L && L.cols.flat().length === state.pieces.length) arrange(L);
  }
  $('gapRange').addEventListener('input', (e) => {
    state.gapCm = fromIn(Number(e.target.value));
    $('gapVal').textContent = `${fmt(state.gapCm)} in`;
    const L = LAYOUTS.find((l) => l.id === state.layoutId);
    if (L && L.cols.flat().length === state.pieces.length) { arrange(L); state.layoutMoved = false; }
    markDirty();
    requestRender();
  });

  /* ---------------- camera ("AR") view ---------------- */
  let camStream = null, camPrevWidth = null;
  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast(isIOS ? 'The camera needs the app to be opened from its web link (https), not as a file.' : 'The camera is not available in this browser.', 4500);
      return;
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false });
      video.srcObject = camStream;
      await video.play();
      state.camera = true;
      camPrevWidth = state.wallWidthCm;
      state.wallWidthCm = 250;
      $('btnAR').classList.add('on');
      $('cameraBar').hidden = false;
      updateWallWidthUI();
      const loop = () => { if (!state.camera) return; renderInto(canvas, liveScale(), false, viewKey, [flatMain, warpMain]); requestAnimationFrame(loop); };
      loop();
      toast('Point at a wall. Set its width under Interiors › Scale for true size.', 4500);
    } catch (e) {
      toast('Camera permission was not given.');
    }
  }
  function stopCamera() {
    state.camera = false;
    if (camStream) camStream.getTracks().forEach((t) => t.stop());
    camStream = null;
    video.srcObject = null;
    if (camPrevWidth) state.wallWidthCm = camPrevWidth;
    $('btnAR').classList.remove('on');
    $('cameraBar').hidden = true;
    updateWallWidthUI();
    requestRender();
  }
  $('btnAR').addEventListener('click', () => (state.camera ? stopCamera() : startCamera()));
  $('btnCamExit').addEventListener('click', stopCamera);

  /* ---------------- crop modal ---------------- */
  const cc = $('cropCanvas');
  const crop = { img: null, rot: 0, R: null, rect: null, ratio: 0, resolve: null, s: 1, dpr: 1, drag: null, mode: 'crop', quad: null, quadRatio: null, base: null, pad: 0, found: undefined, auto: false };
  function buildRatioChips() {
    const box = $('ratioChips');
    box.textContent = '';
    RATIOS.forEach(([label, v]) => {
      const b = el('button', v === crop.ratio ? 'on' : '', label);
      b.addEventListener('click', () => { crop.ratio = v; applyRatio(); buildRatioChips(); drawCrop(); });
      box.append(b);
    });
  }
  function setupCropRot(frac) {
    crop.R = straightCanvas(crop.img, crop.rot, crop.quad, crop.quadRatio);
    const R = crop.R;
    crop.rect = frac
      ? { x: frac.x * R.width, y: frac.y * R.height, w: frac.w * R.width, h: frac.h * R.height }
      : { x: 0, y: 0, w: R.width, h: R.height };
    if (!frac && crop.ratio) applyRatio();
  }
  function applyRatio() {
    const r = crop.ratio;
    if (!r) return;
    const R = crop.R, c = crop.rect;
    let w, h;
    if (R.width / R.height > r) { h = R.height; w = h * r; } else { w = R.width; h = w / r; }
    const shrink = Math.min(1, Math.max(c.w / w, c.h / h));
    w *= shrink; h *= shrink;
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    crop.rect = { x: clamp(cx - w / 2, 0, R.width - w), y: clamp(cy - h / 2, 0, R.height - h), w, h };
  }
  // Where the painting seems to be in the photo. Looked for once per photo.
  function foundPainting() {
    if (crop.found === undefined) crop.found = window.WM_findPainting(rotatedCanvas(crop.img, crop.rot));
    return crop.found;
  }
  function setCropMode(mode) {
    crop.mode = mode;
    if (mode === 'straighten') {
      crop.base = rotatedCanvas(crop.img, crop.rot);
      if (!crop.quad && foundPainting()) { crop.quad = crop.found.quad; crop.moved = crop.auto = true; }
      crop.corners = (crop.quad || [[0.12, 0.12], [0.88, 0.12], [0.88, 0.88], [0.12, 0.88]]).map((c) => c.slice());
    } else {
      crop.base = null;
    }
    document.querySelectorAll('#cropMode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    $('ratioChips').hidden = mode === 'straighten';
    const hint = mode === 'straighten'
      ? (crop.auto ? 'The dots are on the edges WallMuse found. Drag any that are not on a corner of your artwork.' : 'Photo not straight? Drag the four dots onto the corners of your artwork.')
      : (crop.auto ? 'Straightened for you. Edge off? Tap Straighten. Reset brings back the whole photo.' : '');
    $('straightHint').textContent = hint;
    $('straightHint').hidden = !hint;
  }
  // Going back to Crop shows the straightened picture, ready to trim.
  document.querySelectorAll('#cropMode button').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.mode === crop.mode) return;
    if (b.dataset.mode === 'crop' && crop.moved) { setupCropRot(null); crop.moved = false; }
    setCropMode(b.dataset.mode);
    layoutCrop();
  }));
  function turnPhoto(quarters) {
    crop.rot = (crop.rot + quarters * 90) % 360;
    // the corners turn with the photo
    const turned = (quad) => {
      for (let i = 0; i < quarters; i++) { quad = quad.map(([x, y]) => [1 - y, x]); quad.unshift(quad.pop()); }
      return quad;
    };
    if (crop.quad) crop.quad = turned(crop.quad);
    if (crop.found) crop.found = { quad: turned(crop.found.quad), sure: crop.found.sure };
    if (crop.quadRatio && quarters % 2) crop.quadRatio = 1 / crop.quadRatio;
    setupCropRot(null);
    setCropMode(crop.mode);
    layoutCrop();
  }
  function layoutCrop() {
    const area = $('cropArea');
    const straight = crop.mode === 'straighten';
    crop.pad = straight ? 16 : 0; // room for the corner handles at the photo's edges
    const maxW = area.clientWidth - 24 - crop.pad * 2, maxH = area.clientHeight - 24 - crop.pad * 2;
    const R = straight ? crop.base : crop.R;
    if (!R || maxW <= 0) return;
    const s = Math.min(maxW / R.width, maxH / R.height);
    const cw = Math.max(1, Math.round(R.width * s)) + crop.pad * 2, ch = Math.max(1, Math.round(R.height * s)) + crop.pad * 2;
    const dpr = window.devicePixelRatio || 1;
    cc.width = Math.round(cw * dpr); cc.height = Math.round(ch * dpr);
    cc.style.width = cw + 'px'; cc.style.height = ch + 'px';
    crop.s = s; crop.dpr = dpr;
    drawCrop();
  }
  function cropCorners() {
    const r = crop.rect;
    return [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]];
  }
  // Everything here is in screen pixels, with the photo starting at (pad, pad).
  function drawStraighten() {
    const g = cc.getContext('2d');
    const B = crop.base, w = B.width * crop.s, h = B.height * crop.s;
    const pts = crop.corners.map(([x, y]) => [x * w, y * h]);
    g.setTransform(crop.dpr, 0, 0, crop.dpr, 0, 0);
    g.clearRect(0, 0, cc.width, cc.height);
    g.translate(crop.pad, crop.pad);
    g.drawImage(B, 0, 0, w, h);
    const outline = () => { pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.beginPath(); g.rect(0, 0, w, h); outline(); g.fill('evenodd');
    // a grid in perspective shows whether the corners sit right
    const H = window.WM_homography([[0, 0], [1, 0], [1, 1], [0, 1]], pts);
    if (H) {
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.lineWidth = 1;
      const line = (x0, y0, x1, y1) => {
        g.beginPath();
        g.moveTo(...window.WM_applyHomography(H, x0, y0));
        g.lineTo(...window.WM_applyHomography(H, x1, y1));
        g.stroke();
      };
      for (let i = 1; i < 3; i++) { line(i / 3, 0, i / 3, 1); line(0, i / 3, 1, i / 3); }
    }
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath(); outline(); g.stroke();
    const on = crop.drag ? crop.drag.i : -1;
    pts.forEach(([x, y], i) => {
      g.beginPath();
      g.arc(x, y, i === on ? 6 : 11, 0, Math.PI * 2);
      g.fillStyle = i === on ? 'rgba(226,103,78,0.35)' : '#e2674e';
      g.fill();
      g.stroke();
    });
    if (on < 0) return;
    // the finger covers the corner, so show it enlarged on the other side
    const r = Math.min(54, w / 4, h / 4), zoom = 3;
    const [x, y] = pts[on];
    const lx = x < w / 2 ? w - r - 6 : r + 6, ly = r + 6;
    g.save();
    g.beginPath(); g.arc(lx, ly, r, 0, Math.PI * 2);
    g.fillStyle = '#0e0e10'; g.fill();
    g.clip();
    g.translate(lx - x * zoom, ly - y * zoom);
    g.scale(zoom, zoom);
    g.drawImage(B, 0, 0, w, h);
    g.lineWidth = 0.6;
    g.beginPath(); outline(); g.stroke();
    g.restore();
    g.lineWidth = 2;
    g.beginPath(); g.arc(lx, ly, r, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(lx - 6, ly); g.lineTo(lx + 6, ly); g.moveTo(lx, ly - 6); g.lineTo(lx, ly + 6);
    g.strokeStyle = '#e2674e';
    g.stroke();
  }
  function drawCrop() {
    if (crop.mode === 'straighten') { drawStraighten(); return; }
    const g = cc.getContext('2d');
    const R = crop.R, r = crop.rect, s = crop.s;
    g.setTransform(crop.dpr * s, 0, 0, crop.dpr * s, 0, 0);
    g.clearRect(0, 0, R.width, R.height);
    g.drawImage(R, 0, 0);
    g.fillStyle = 'rgba(0,0,0,0.6)';
    g.beginPath();
    g.rect(0, 0, R.width, R.height);
    g.rect(r.x, r.y, r.w, r.h);
    g.fill('evenodd');
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 1 / s;
    for (let i = 1; i < 3; i++) {
      g.beginPath(); g.moveTo(r.x + r.w * i / 3, r.y); g.lineTo(r.x + r.w * i / 3, r.y + r.h); g.stroke();
      g.beginPath(); g.moveTo(r.x, r.y + r.h * i / 3); g.lineTo(r.x + r.w, r.y + r.h * i / 3); g.stroke();
    }
    g.strokeStyle = '#fff';
    g.lineWidth = 2 / s;
    g.strokeRect(r.x, r.y, r.w, r.h);
    const hs = 16 / s;
    g.fillStyle = '#fff';
    cropCorners().forEach(([x, y]) => g.fillRect(x - hs / 2, y - hs / 2, hs, hs));
  }
  function cropPt(e) {
    const b = cc.getBoundingClientRect();
    return { x: (e.clientX - b.left - crop.pad) / crop.s, y: (e.clientY - b.top - crop.pad) / crop.s };
  }
  cc.addEventListener('pointerdown', (e) => {
    const pt = cropPt(e);
    if (crop.mode === 'straighten') {
      if (crop.drag) return; // a second finger
      // take the nearest corner and keep the gap to the finger, so the corner doesn't jump
      const at = crop.corners.map(([x, y]) => [x * crop.base.width, y * crop.base.height]);
      const dist = at.map(([x, y]) => Math.hypot(pt.x - x, pt.y - y));
      const i = dist.indexOf(Math.min(...dist));
      if (dist[i] > 44 / crop.s) return;
      crop.drag = { i, id: e.pointerId, ox: at[i][0] - pt.x, oy: at[i][1] - pt.y };
      cc.setPointerCapture(e.pointerId);
      drawCrop();
      return;
    }
    const corners = cropCorners();
    const tol = 24 / crop.s;
    const ci = corners.findIndex(([x, y]) => Math.abs(pt.x - x) < tol && Math.abs(pt.y - y) < tol);
    const r = crop.rect;
    if (ci >= 0) {
      const opp = corners[3 - ci];
      crop.drag = { mode: 'corner', ax: opp[0], ay: opp[1] };
    } else if (pt.x > r.x && pt.x < r.x + r.w && pt.y > r.y && pt.y < r.y + r.h) {
      crop.drag = { mode: 'move', ox: pt.x - r.x, oy: pt.y - r.y };
    } else {
      crop.drag = { mode: 'corner', ax: clamp(pt.x, 0, crop.R.width), ay: clamp(pt.y, 0, crop.R.height) };
    }
    cc.setPointerCapture(e.pointerId);
  });
  cc.addEventListener('pointermove', (e) => {
    const pt = cropPt(e);
    if (crop.mode === 'straighten') {
      const d = crop.drag;
      cc.style.cursor = 'grab';
      if (!d || d.id !== e.pointerId) return;
      const next = crop.corners.slice();
      next[d.i] = [clamp((pt.x + d.ox) / crop.base.width, 0, 1), clamp((pt.y + d.oy) / crop.base.height, 0, 1)];
      // corners may not cross over each other
      if (!window.WM_isConvex(next.map(([x, y]) => [x * crop.base.width, y * crop.base.height]))) return;
      crop.corners = next;
      crop.quad = next.map((c) => c.slice());
      crop.quadRatio = null;
      crop.moved = true;
      drawCrop();
      return;
    }
    const R = crop.R;
    if (!crop.drag) {
      const tol = 24 / crop.s, r = crop.rect;
      const onCorner = cropCorners().some(([x, y]) => Math.abs(pt.x - x) < tol && Math.abs(pt.y - y) < tol);
      const inside = pt.x > r.x && pt.x < r.x + r.w && pt.y > r.y && pt.y < r.y + r.h;
      cc.style.cursor = onCorner ? 'nwse-resize' : inside ? 'move' : 'crosshair';
      return;
    }
    const d = crop.drag;
    if (d.mode === 'move') {
      const r = crop.rect;
      r.x = clamp(pt.x - d.ox, 0, R.width - r.w);
      r.y = clamp(pt.y - d.oy, 0, R.height - r.h);
    } else {
      const sx = pt.x < d.ax ? -1 : 1, sy = pt.y < d.ay ? -1 : 1;
      const maxW = sx < 0 ? d.ax : R.width - d.ax, maxH = sy < 0 ? d.ay : R.height - d.ay;
      let w = Math.min(Math.abs(pt.x - d.ax), maxW), h = Math.min(Math.abs(pt.y - d.ay), maxH);
      if (crop.ratio) { if (w / Math.max(h, 1e-6) > crop.ratio) w = h * crop.ratio; else h = w / crop.ratio; }
      const min = Math.max(8, Math.min(R.width, R.height) * 0.03);
      if (w < min || h < min) return;
      crop.rect = { x: sx < 0 ? d.ax - w : d.ax, y: sy < 0 ? d.ay - h : d.ay, w, h };
    }
    drawCrop();
  });
  const endCropDrag = (e) => {
    if (crop.mode === 'straighten') {
      if (!crop.drag || crop.drag.id !== e.pointerId) return;
      crop.drag = null;
      drawCrop();
    } else crop.drag = null;
  };
  cc.addEventListener('pointerup', endCropDrag);
  cc.addEventListener('pointercancel', endCropDrag);
  // isNew: a photo just added, which comes up straightened when the painting in it is clear
  function openCrop(img, rotation, frac, quad, quadRatio, isNew) {
    return new Promise((resolve) => {
      crop.img = img;
      crop.rot = rotation || 0;
      crop.ratio = 0;
      crop.resolve = resolve;
      crop.quad = quad || null;
      crop.quadRatio = quadRatio || null;
      crop.moved = false;
      crop.drag = null;
      crop.found = undefined;
      crop.auto = false;
      if (isNew && foundPainting() && crop.found.sure) { crop.quad = crop.found.quad; crop.auto = true; }
      setCropMode('crop');
      setupCropRot(frac);
      buildRatioChips();
      $('cropModal').hidden = false;
      requestAnimationFrame(layoutCrop);
    });
  }
  function closeCrop(result) {
    $('cropModal').hidden = true;
    const r = crop.resolve;
    crop.resolve = null;
    if (r) r(result);
  }
  $('rotLeft').addEventListener('click', () => turnPhoto(3));
  $('rotRight').addEventListener('click', () => turnPhoto(1));
  $('cropReset').addEventListener('click', () => { crop.ratio = 0; crop.quad = crop.quadRatio = null; crop.moved = crop.auto = false; buildRatioChips(); setupCropRot(null); setCropMode(crop.mode); layoutCrop(); });
  $('cropCancel').addEventListener('click', () => closeCrop(null));
  $('cropApply').addEventListener('click', () => {
    if (crop.moved) { setupCropRot(null); crop.moved = false; } // straightened and not cropped since
    const R = crop.R, r = crop.rect;
    closeCrop({ rotation: crop.rot, crop: { x: r.x / R.width, y: r.y / R.height, w: r.w / R.width, h: r.h / R.height }, quad: crop.quad, quadRatio: crop.quadRatio });
  });

  /* ---------------- menu, projects ---------------- */
  $('btnMenu').addEventListener('click', () => { $('projectName').value = state.projectName; $('drawer').hidden = false; });
  $('btnMenuClose').addEventListener('click', () => { $('drawer').hidden = true; });
  $('drawer').addEventListener('click', (e) => { if (e.target.id === 'drawer') $('drawer').hidden = true; });
  $('projectName').addEventListener('input', (e) => { state.projectName = e.target.value; markDirty(); });

  async function saveProject() {
    try {
      if (!state.projectId) state.projectId = newId('j');
      const thumb = renderExport(viewKey, 0.3).toDataURL('image/jpeg', 0.8);
      const used = [...new Set(state.pieces.map((p) => p.artId).filter(Boolean))].map((id) => artRecord(artById(id)));
      const it = interior();
      const data = Object.assign(snapshot(), {
        id: state.projectId, name: state.projectName.trim() || 'Untitled mockup', updated: Date.now(), version: 2, thumb,
        artworks: used,
        interior: it ? { id: it.id, name: it.name, src: it.src, created: it.created, wallWidthCm: it.wallWidthCm } : null,
      });
      await DB.put('projects', data);
      dirty = false;
      $('saveState').textContent = 'Saved ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      markDirty();
      dirty = false;
      toast('Project saved on this device.');
    } catch (err) {
      toast('Could not save: ' + (err && err.message ? err.message : 'storage error'));
    }
  }

  async function openProject(id) {
    try {
      const data = await DB.get('projects', id);
      if (!data) { toast('That project could not be found.'); return; }
      if (data.version !== 2 && data.pieces) {
        // projects saved by the first version of WallMuse
        data.artworks = [];
        data.pieces = data.pieces.map((p) => {
          const aid = 'a' + p.id;
          data.artworks.push({ id: aid, name: p.name || 'Artwork', src: p.origSrc, rotation: p.rotation, crop: p.crop, widthCm: p.widthCm, created: Date.now() });
          return Object.assign({}, p, { artId: aid, frame: p.frame === 'none' || p.frame === 'canvas' ? 'none' : 'g-' + ({ gold: 'oak', silver: 'white' }[p.frame] || p.frame) });
        });
        if (data.customWallSrc) data.interior = { id: 'i' + data.id, name: 'My room', src: data.customWallSrc, created: Date.now(), wallWidthCm: data.wallWidthCm };
        data.interiorId = data.interior ? data.interior.id : null;
      }
      for (const rec of swapOldSamples(data.artworks || [], data.pieces || [])) {
        if (!artById(rec.id)) {
          const a = await hydrateArt(rec);
          library.push(a);
          DB.put('artworks', artRecord(a)).catch(() => {});
        }
      }
      if (data.interior && !interiors.some((i) => i.id === data.interior.id)) {
        const it = Object.assign({}, data.interior, { img: await loadImage(data.interior.src) });
        interiors.push(it);
        DB.put('interiors', data.interior).catch(() => {});
      }
      applySnapshot(Object.assign({}, data, { projectId: data.id, projectName: data.name }));
      if (state.camera) stopCamera();
      markDirty();
      dirty = false;
      $('saveState').textContent = 'Opened from My projects';
      $('projectsModal').hidden = true;
      resetHistory();
      refreshAll();
    } catch (err) {
      toast('Could not open project: ' + (err.message || err));
    }
  }

  async function showProjects() {
    $('drawer').hidden = true;
    const grid = $('projectGrid');
    grid.textContent = '';
    $('projectsModal').hidden = false;
    let list = [];
    try { list = await DB.all('projects'); } catch (err) {
      grid.append(el('p', 'empty-projects', 'Saving is not available in this browser.'));
      return;
    }
    list.sort((a, b) => b.updated - a.updated);
    if (!list.length) { grid.append(el('p', 'empty-projects', 'No saved projects yet. Use Save project in the menu.')); return; }
    list.forEach((d) => {
      const card = el('div', 'project-card');
      const img = document.createElement('img');
      img.src = d.thumb; img.alt = '';
      const info = el('div', 'info');
      info.append(el('div', 'title', d.name), el('div', 'date', new Date(d.updated).toLocaleString()));
      const actions = el('div', 'actions');
      const open = el('button', 'chip-btn', 'Open');
      const del = el('button', 'chip-btn danger', 'Delete');
      const doOpen = () => {
        if (dirty && state.pieces.some((p) => p.artId) && !confirm('Open this project? Your current mockup is not saved as a project.')) return;
        openProject(d.id);
      };
      open.addEventListener('click', doOpen);
      img.addEventListener('click', doOpen);
      del.addEventListener('click', async () => {
        if (!confirm(`Delete "${d.name}"? This can't be undone.`)) return;
        await DB.del('projects', d.id).catch(() => {});
        if (state.projectId === d.id) state.projectId = null;
        showProjects();
      });
      actions.append(open, del);
      card.append(img, info, actions);
      grid.append(card);
    });
  }
  function newProject() {
    if (dirty && state.pieces.some((p) => p.artId) && !confirm('Start a new mockup? The current one is not saved as a project.')) return;
    $('drawer').hidden = true;
    if (state.camera) stopCamera();
    Object.assign(state, {
      pieces: [], selectedId: null, projectId: null, projectName: 'Untitled mockup', interiorId: null, wallColor: null,
      view: 'straight', sceneId: SCENES[0].id, wallWidthCm: SCENES[0].wallWidthCm, layoutId: 'single', layoutMoved: false,
    });
    state.pieces = [makePiece({ wCm: fromIn(14), hCm: fromIn(14) })];
    markDirty();
    dirty = false;
    $('saveState').textContent = '';
    resetHistory();
    refreshAll();
  }
  $('btnSave').addEventListener('click', () => { saveProject(); });
  $('btnProjects').addEventListener('click', showProjects);
  $('projectsClose').addEventListener('click', () => { $('projectsModal').hidden = true; });
  $('btnNew').addEventListener('click', newProject);

  /* ---------------- export ---------------- */
  const EXPORT_SCALE = 2; // always the sharpest size, as JPG
  let expShape = 'wide';
  function pickShape(shape) {
    expShape = shape;
    document.querySelectorAll('#expShape button').forEach((x) => x.classList.toggle('on', x.dataset.v === shape));
  }
  document.querySelectorAll('#expShape button').forEach((b) => {
    b.addEventListener('click', () => { pickShape(b.dataset.v); prepareExport(); });
  });
  // White background: one painting by itself, straight on, with no frame, shadow or room light, so its colours are exact.
  let expKind = 'room', expArt = null;
  const WHITE_MARGIN = 0.08; // of the painting's longer side, the same on all four sides
  const MAX_PIXELS = 16e6; // iPhones can't make a bigger canvas
  function renderOnWhite(a) {
    const w = a.art.width, h = a.art.height, m = Math.max(w, h) * WHITE_MARGIN;
    const s = Math.min(1, Math.sqrt(MAX_PIXELS / ((w + m * 2) * (h + m * 2))));
    const aw = Math.max(1, Math.round(w * s)), ah = Math.max(1, Math.round(h * s)), am = Math.round(m * s);
    const c = document.createElement('canvas');
    c.width = aw + am * 2; c.height = ah + am * 2;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(a.art, am, am, aw, ah);
    return c;
  }
  const hungArts = () => [...new Set(state.pieces.map(artOf).filter(Boolean))];
  function showExportOptions() {
    const white = expKind === 'white', arts = hungArts();
    if (white && !arts.includes(expArt)) arts.unshift(expArt);
    document.querySelectorAll('#expKind button').forEach((x) => x.classList.toggle('on', x.dataset.v === expKind));
    $('expKind').hidden = !hungArts().length; // nothing on the wall, so there is no room picture to offer
    $('expShapeRow').hidden = white || isTall(); // tall rooms only come out as Portrait
    $('expArtRow').hidden = !white || arts.length < 2;
    $('expArts').replaceChildren(...arts.map((a) => {
      const b = el('button', a === expArt ? 'on' : '', a.name);
      b.addEventListener('click', () => { expArt = a; showExportOptions(); prepareExport(); });
      return b;
    }));
  }
  function openExport(kind, art) {
    expKind = kind;
    expArt = art;
    pickShape(viewKey);
    showExportOptions();
    $('exportModal').hidden = false;
    prepareExport();
  }
  document.querySelectorAll('#expKind button').forEach((b) => {
    b.addEventListener('click', () => { expKind = b.dataset.v; showExportOptions(); prepareExport(); });
  });
  async function exportBlob() {
    const white = expKind === 'white';
    if (!white && !state.interiorId && !state.camera) {
      await window.WM_loadPhoto(scene());
      if (state.wallColor) await window.WM_loadWall(scene());
      if (wantsSideView()) await window.WM_loadAngled(scene());
    }
    return new Promise((res, rej) => {
      const c = white ? renderOnWhite(expArt) : renderExport(expShape, EXPORT_SCALE);
      c.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the picture.'))), 'image/jpeg', 0.93);
    });
  }
  const fileName = () => (expKind === 'white' ? `${expArt.name.trim() || 'Artwork'} on white` : state.projectName.trim() || 'wallmuse-mockup').replace(/[\\/:*?"<>|]+/g, '-') + '.jpg';
  // The picture is made before any button is tapped: Safari only opens the share sheet
  // straight after a tap, so there is no time to draw it then.
  let expFile = null, expUrl = '', expRun = 0;
  function dropExport() {
    expRun++;
    expFile = null;
    $('expPreview').removeAttribute('src');
    if (expUrl) URL.revokeObjectURL(expUrl);
    expUrl = '';
  }
  async function prepareExport() {
    dropExport();
    const run = expRun;
    $('exportGo').disabled = $('exportShare').disabled = true;
    $('expHint').textContent = 'Getting your picture ready…';
    try {
      await new Promise((r) => setTimeout(r, 30)); // let the dialog show first
      if (run !== expRun) return;
      const blob = await exportBlob();
      if (run !== expRun) return;
      expFile = new File([blob], fileName(), { type: blob.type });
      expUrl = URL.createObjectURL(blob);
      $('expPreview').src = expUrl;
      const canShare = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [expFile] }));
      // on iPhone and iPad a download lands in Files, so the share sheet (Save Image) replaces it
      const toPhotos = isIOS && canShare;
      $('exportShare').hidden = !canShare;
      $('exportShare').textContent = toPhotos ? 'Save to Photos' : 'Share';
      $('exportShare').classList.toggle('primary', toPhotos);
      $('exportGo').hidden = toPhotos;
      $('exportGo').disabled = $('exportShare').disabled = false;
      $('expHint').textContent = toPhotos ? 'Tap Save to Photos, then choose Save Image.'
        : isIOS ? 'Touch and hold the picture, then choose Save to Photos.' : '';
    } catch (err) {
      if (run === expRun) $('expHint').textContent = 'Could not make the picture. Close this and try again.';
    }
  }
  $('btnExport').addEventListener('click', () => {
    if (!state.pieces.some((p) => p.artId)) { toast('Hang an artwork on the wall first.'); return; }
    const s = selected();
    openExport('room', (s && artOf(s)) || hungArts()[0]);
  });
  $('exportCancel').addEventListener('click', () => { $('exportModal').hidden = true; });
  $('exportGo').addEventListener('click', () => {
    if (!expFile) return;
    const a = document.createElement('a');
    a.href = expUrl;
    a.download = expFile.name;
    document.body.append(a);
    a.click();
    a.remove();
    $('exportModal').hidden = true;
    toast('Picture downloaded.');
  });
  $('exportShare').addEventListener('click', async () => {
    if (!expFile) return;
    try {
      // only the file: a title or text can be saved as a second item
      await navigator.share({ files: [expFile] });
      $('exportModal').hidden = true;
    } catch (err) {
      if (err && err.name === 'AbortError') return; // closed the share sheet
      $('expHint').textContent = isIOS ? 'That did not open. Touch and hold the picture, then choose Save to Photos.' : 'Could not share. Use Download.';
    }
  });
  ['projectsModal', 'exportModal', 'artModal'].forEach((id) => {
    $(id).addEventListener('click', (e) => { if (e.target.id === id) { $(id).hidden = true; if (id === 'artModal') refreshAll(); } });
  });

  /* ---------------- the WallMuse logo, shown as the example artwork until the artist adds their own ---------------- */
  const LOGO_ID = 'a-logo';
  const OLD_SAMPLES = ['Sample: Shapes', 'Sample: Dawn']; // the example paintings the logo took over from
  function logoCanvas(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.scale(size / 100, size / 100);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 100, 100);
    g.strokeStyle = g.fillStyle = '#ff6a13';
    g.lineWidth = 12; g.lineCap = 'round';
    g.stroke(new Path2D('M18 33V53A16 16 0 0 0 50 53V45M50 53A16 16 0 0 0 82 53V33')); // the rounded W
    g.beginPath(); g.arc(50, 29, 6, 0, Math.PI * 2); g.fill(); // the dot
    return c;
  }
  const logoRecord = () => ({ id: LOGO_ID, name: 'Logo', src: logoCanvas(1200).toDataURL('image/png'), widthCm: fromIn(16), created: Date.now() });
  // Puts the logo in place of the old example paintings in a list of stored artworks, and on the pieces that showed them.
  function swapOldSamples(arts, pieces) {
    const old = arts.filter((a) => OLD_SAMPLES.includes(a.name));
    if (!old.length) return arts;
    const ids = old.map((a) => a.id);
    pieces.forEach((p) => { if (ids.includes(p.artId)) p.artId = LOGO_ID; });
    const logo = arts.find((a) => a.id === LOGO_ID) || Object.assign(logoRecord(), { created: Math.max(...old.map((a) => a.created || 0)) });
    return arts.filter((a) => !old.includes(a) && a !== logo).concat(logo);
  }

  /* ---------------- refresh & start ---------------- */
  function refreshPanels() { renderTab(); }
  function refreshAll() {
    renderTab();
    requestRender();
  }

  window.addEventListener('pagehide', () => {
    DB.put('session', Object.assign({ id: 'current' }, snapshot())).catch(() => {});
  });

  /* ---------------- offline (see sw.js) ---------------- */
  window.addEventListener('online', () => { // fetch whatever was missing
    SCENES.forEach((sc) => { sc.wallFailed = sc.angledFailed = false; });
    requestRender();
  });
  function keepOffline() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return; // not when opened as a file
    const sw = navigator.serviceWorker;
    sw.register('sw.js', { updateViaCache: 'none' }).then(() => sw.ready).then(async (reg) => {
      await window.WM_loadPhoto(scene()).catch(() => {}); // the room on screen, so it is there next time
      const here = new URL('.', location.href).href;
      const files = performance.getEntriesByType('resource').map((r) => r.name.split('?')[0]);
      reg.active.postMessage({ keep: files.filter((n) => n.startsWith(here + 'rooms/')).map((n) => n.slice(here.length)) });
    }).catch(() => {}); // the app still works, just not offline
  }

  async function init() {
    fitStage();
    let sess = null;
    try {
      const [stored, ints, s] = await Promise.all([DB.all('artworks'), DB.all('interiors'), DB.get('session', 'current')]);
      const arts = swapOldSamples(stored, (s && s.pieces) || []);
      if (arts !== stored) {
        // the logo and the wall that shows it are stored before the old paintings go, so closing the app midway loses nothing
        try {
          await DB.put('artworks', arts.find((a) => a.id === LOGO_ID));
          if (s) await DB.put('session', s);
          for (const a of stored) if (!arts.includes(a)) await DB.del('artworks', a.id);
        } catch (e) { /* no room to store it now: the old paintings stay stored and are swapped again next time */ }
      }
      arts.sort((a, b) => b.created - a.created);
      for (const rec of arts) { try { library.push(await hydrateArt(rec)); } catch (e) { /* skip broken image */ } }
      ints.sort((a, b) => b.created - a.created);
      for (const rec of ints) { try { interiors.push(Object.assign({}, rec, { img: await loadImage(rec.src) })); } catch (e) { /* skip */ } }
      sess = s;
    } catch (e) {
      toast('Saving is off in this browser, so work will not be kept.', 4000);
    }
    if (!library.length && !localStorage.getItem('wm_seeded')) {
      const logo = await hydrateArt(logoRecord());
      library.push(logo);
      await DB.put('artworks', artRecord(logo)).catch(() => {});
      localStorage.setItem('wm_seeded', '1');
    }
    if (sess) applySnapshot(sess);
    if (!state.pieces.length) { state.pieces = [makePiece({ wCm: fromIn(14), hCm: fromIn(14) })]; state.layoutId = 'single'; }
    $('projectName').value = state.projectName;
    setTab('artwork');
    fitStage();
    refreshAll();
    resetHistory();
    keepOffline();
  }
  init();
})();

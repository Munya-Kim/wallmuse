// Smoke test for WallMuse. Usage: node tools/smoke-test.js /path/to/index.html [outdir] [iphone-se|iphone|ipad]
// Needs puppeteer-core (npm i puppeteer-core@23 in a scratch folder, run with NODE_PATH pointing at it) and Google Chrome at /usr/bin/google-chrome.
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const http = require('http');
  const file = path.resolve(process.argv[2] || 'index.html');
  const out = process.argv[3] || '/tmp/wallmuse-shots';
  fs.mkdirSync(out, { recursive: true });
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new', userDataDir: '/tmp/wm-prof-' + process.pid + '-' + Date.now() });
  const errs = [];
  // Opens the app from a small web server, switches the server off and opens it again.
  async function offline() {
    const root = path.dirname(file), hits = [];
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
    let extra = '', stall = false;
    const server = http.createServer((q, r) => {
      const name = decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html');
      hits.push(name);
      if (stall) return; // a connection that never answers
      fs.readFile(path.join(root, path.normalize(name)), (e, d) => {
        r.writeHead(e ? 404 : 200, { 'Content-Type': types[path.extname(name)] || 'text/plain' });
        r.end(e ? '' : name === '/index.html' ? d + extra : d);
      });
    });
    const start = (port) => new Promise((r) => server.listen(port, '127.0.0.1', r));
    const stop = () => new Promise((r) => { server.close(r); server.closeAllConnections(); });
    const ok = (what, pass, got) => { if (!pass) errs.push(`offline check failed: ${what} ${JSON.stringify(got)}`); };
    await start(0);
    const port = server.address().port, url = `http://127.0.0.1:${port}/`;
    const shell = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/const SHELL = \[([^\]]*)\]/)[1].match(/[^',\s]+/g);
    const used = [...fs.readFileSync(file, 'utf8').matchAll(/<(?:script|link)[^>]*(?:src|href)="(?!data:)([^"]+)"/g)].map((m) => m[1]);
    ok('sw.js lists every file index.html loads', used.every((f) => shell.includes(f)), used.filter((f) => !shell.includes(f)));
    const ctx = await b.createBrowserContext(), p = await ctx.newPage();
    await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    p.on('pageerror', (e) => errs.push(`offline pageerror: ${e.message}`));
    const rooms = await (await p.goto(url), p.evaluate(() => window.WM_SCENES.filter((s) => s.quad).slice(0, 3).map((s) => s.id)));
    const keeps = (n) => p.waitForFunction(async (f) => !!(await caches.match(new URL(f, location.href).href)), { timeout: 15000, polling: 200 }, n);
    const count = await p.evaluate(() => new Set(window.WM_SCENES.map((s) => s.thumb).filter((t) => /^rooms/.test(t))).size);
    await keeps(`rooms/${rooms[0]}.js`); // open before the worker was there
    await p.waitForFunction(async (n) => (await (await caches.open('wallmuse-rooms')).keys()).filter((k) => /thumbs/.test(k.url)).length === n, { timeout: 30000, polling: 200 }, count);
    const pick = (i) => p.evaluate((n) => { document.querySelector('[data-tab=interiors]').click(); document.querySelectorAll('.int-card')[n + 1].click(); }, i);
    const shown = (i) => p.waitForFunction((n) => !!window.WM_SCENES.filter((s) => s.quad)[n].img, { timeout: 8000 }, i).then(() => true, () => false);
    await pick(1); await keeps(`rooms/${rooms[1]}.js`); await sleep(800); // time for the autosave
    const opens = async () => { await p.goto(url, { waitUntil: 'load', timeout: 20000 }); await sleep(800); return p.evaluate(() => document.querySelectorAll('.art-card').length === 1); };
    extra = '<!-- newer -->';
    await opens();
    ok('a new version shows the next time the app opens', (await p.content()).includes('newer'), '');
    await stop();
    ok('the app opens with no internet', await opens(), '');
    ok('the session comes back in the room it was left in', await shown(1), '');
    await pick(0);
    ok('a room opened before works with no internet', await shown(0), '');
    await sleep(500);
    await p.screenshot({ path: `${out}/offline-1-room.png` });
    await p.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }));
    await pick(2); await sleep(700);
    const msg = await p.evaluate(() => document.getElementById('toast').textContent);
    ok('a room that is not on the device says so', /No internet/.test(msg), msg);
    await p.screenshot({ path: `${out}/offline-2-new-room.png` });
    await start(port);
    await p.evaluate(() => { delete navigator.onLine; dispatchEvent(new Event('online')); });
    ok('that room loads by itself when the internet is back', await shown(2), '');
    stall = true; const t = Date.now();
    ok('the app opens on a connection that never answers', await opens(), Date.now() - t);
    await stop(); await ctx.close();
  }
  for (const [tag, vp] of [['iphone-se', { width: 375, height: 667, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['iphone', { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }], ['ipad', { width: 1024, height: 1366, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]]) {
    if (process.argv[4] && process.argv[4] !== tag) continue;
    const ctx = await b.createBrowserContext(); // fresh storage, so every screen size starts in the first room
    const p = await ctx.newPage();
    await p.setViewport(vp);
    p.on('pageerror', (e) => errs.push(`${tag} pageerror: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error' && !/manifest|ERR_FAILED/.test(m.text())) errs.push(`${tag} console: ${m.text()}`); });
    p.on('requestfailed', (r) => { if (!/manifest\.json$/.test(r.url())) errs.push(`${tag} failed to load: ${r.url()}`); });
    await p.goto('file://' + file); await sleep(1200);
    await p.screenshot({ path: `${out}/${tag}-1-start.png` });
    const check = async (what, fn) => { if (!(await p.evaluate(fn))) errs.push(`${tag} check failed: ${what}`); };
    await check('the only example artwork is the WallMuse logo', () => { const n = [...document.querySelectorAll('.art-card')].map((c) => c.textContent); return n.length === 1 && /^Logo/.test(n[0]); });
    // a second artwork, for the swapping check
    await p.evaluate(() => new Promise((res, rej) => {
      const open = indexedDB.open('wallmuse', 2);
      open.onerror = () => rej(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('artworks', 'readwrite'), s = tx.objectStore('artworks');
        s.get('a-logo').onsuccess = (e) => s.put(Object.assign(e.target.result, { id: 'a-second', name: 'Second', created: 1 }));
        tx.oncomplete = () => { open.result.close(); res(); };
        tx.onerror = () => rej(tx.error);
      };
    }));
    await p.reload(); await sleep(1200);
    await check('card captions clear the tab bar', () => {
      const bar = document.getElementById('sheetBody').getBoundingClientRect().bottom;
      return [...document.querySelectorAll('.art-card .size')].every((n) => n.getBoundingClientRect().bottom <= bar);
    });
    const artY = await p.evaluate(() => window.WM_SCENES[0].artY / 1000);
    const box = await (await p.$('#canvas')).boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height * artY); await sleep(200);
    await check('the hint shows above the sheet, clear of the + spot', () => {
      const t = document.getElementById('toast'), r = t.getBoundingClientRect();
      const s = document.getElementById('sheet').getBoundingClientRect(), c = document.getElementById('canvas').getBoundingClientRect();
      return t.classList.contains('show') && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
        && (r.bottom <= s.top || r.right <= s.left) && r.top > c.top + c.height * 0.8;
    });
    await p.screenshot({ path: `${out}/${tag}-1-hint.png` });
    await p.click('#btnMenu'); await sleep(300);
    await check('opening the menu hides the hint', () => !document.getElementById('toast').classList.contains('show'));
    await p.click('#btnSave');
    const saved = await p.waitForFunction(() => /saved/.test(document.getElementById('toast').textContent), { timeout: 5000 }).catch(() => null);
    await sleep(300);
    if (!saved) errs.push(`${tag} check failed: saving a project says so`);
    await check('a message is fully on screen', () => { const r = document.getElementById('toast').getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; });
    await p.screenshot({ path: `${out}/${tag}-1-saved.png` });
    await p.evaluate(() => { document.getElementById('drawer').hidden = true; }); await sleep(100);
    await p.click('.art-card'); await sleep(900);
    const controlsInView = () => {
      const v = document.getElementById('sheetBody').getBoundingClientRect();
      return ['selTitle', 'wInput', 'hInput', 'printSizes'].every((id) => {
        const r = document.getElementById(id).getBoundingClientRect();
        return r.height > 0 && r.top >= v.top && r.bottom <= v.bottom;
      });
    };
    await check('controls of a newly hung piece are in view', controlsInView);
    await p.screenshot({ path: `${out}/${tag}-2-placed.png` });
    for (const t of ['layouts', 'frames', 'interiors', 'artwork']) {
      await p.click(`[data-tab=${t}]`); await sleep(250);
      await p.screenshot({ path: `${out}/${tag}-3-${t}.png` });
    }
    await check('controls are in view after coming back to Artwork', controlsInView);
    if (tag !== 'ipad') {
      await p.click('[data-tab=artwork]'); await sleep(900);
      await check('tapping Artwork again shows the library', () => document.getElementById('sheetBody').scrollTop === 0);
      await (await p.$$('.art-card'))[1].click(); await sleep(900);
      await check('swapping art keeps the library in place', () => document.getElementById('sheetBody').scrollTop === 0);
    }
    await p.mouse.click(box.x + box.width / 2, box.y + box.height * 0.06); await sleep(300);
    await check('tapping bare wall deselects', () => document.getElementById('selPanel').hidden);
    await p.mouse.click(box.x + box.width / 2, box.y + box.height * artY); await sleep(900);
    await check('controls are in view after selecting on the wall', controlsInView);
    await p.screenshot({ path: `${out}/${tag}-5-reselected.png` });
    // the iPhone sheet starts short, swipes up to open and down to close; the iPad side panel stays as it is
    const sheetNow = () => p.evaluate(() => ({
      open: document.getElementById('sheet').classList.contains('open'),
      body: document.getElementById('sheetBody').offsetHeight,
      top: document.getElementById('sheetBody').scrollTop,
      wall: document.getElementById('stageCol').offsetHeight / innerHeight,
      sharp: document.getElementById('canvas').width >= document.getElementById('canvas').clientWidth * devicePixelRatio * 0.98,
    }));
    const cdp = await p.createCDPSession();
    const swipe = async (sel, dx, dy, dyAtEnd = dy) => {
      const r = await p.evaluate((s) => { const q = document.querySelector(s).getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, sel);
      const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await send('touchStart', ...r);
      for (let i = 1; i <= 8; i++) { await send('touchMove', r[0] + dx * i / 8, r[1] + dy * i / 8); await sleep(16); }
      if (dyAtEnd !== dy) { await send('touchMove', r[0] + dx, r[1] + dyAtEnd); await sleep(150); }
      await send('touchEnd'); await sleep(600);
    };
    const expect = (what, ok, got) => { if (!ok) errs.push(`${tag} check failed: ${what} (${JSON.stringify(got)})`); };
    if (tag === 'ipad') {
      const before = await sheetNow();
      await p.click('#grabber').catch(() => {}); await sleep(300);
      const after = await sheetNow();
      expect('the iPad panel does not change size', !after.open && after.body === before.body, [before, after]);
    } else {
      let s = await sheetNow();
      const short = s.body;
      expect('the sheet starts short and the wall gets the space', !s.open && s.wall > 0.42, s);
      await swipe('#selTitle', 0, -160); s = await sheetNow();
      expect('swiping up on the controls opens the sheet', s.open && s.body > short + 60 && s.sharp, s);
      await check('every control of the piece can be reached', () => {
        const b = document.getElementById('sheetBody'); b.scrollTop = b.scrollHeight;
        return document.getElementById('btnRemove').getBoundingClientRect().bottom <= b.getBoundingClientRect().bottom;
      });
      await p.screenshot({ path: `${out}/${tag}-5-sheet-open.png` });
      await swipe('#selTitle', 0, 60); s = await sheetNow();
      expect('swiping down inside scrolled controls scrolls them', s.open, s);
      await p.evaluate(() => { document.getElementById('sheetBody').scrollTop = 0; });
      await swipe('#artLibrary', 0, 150); s = await sheetNow();
      expect('swiping down from the top closes the sheet', !s.open && s.body === short && s.sharp, s);
      await check('controls are in view after closing the sheet', controlsInView);
      await swipe('#selTitle', 0, 60); s = await sheetNow();
      expect('swiping down on the short sheet goes back to the library', !s.open && s.top === 0, s);
      await swipe('#grabber', 0, -150, -10); s = await sheetNow();
      expect('a swipe that is taken back leaves the sheet short', !s.open && s.body === short, s);
      await p.click('#grabber'); await sleep(500); s = await sheetNow();
      expect('tapping the bar opens the sheet', s.open, s);
      await p.click('[data-tab=frames]'); await sleep(400); s = await sheetNow();
      expect('another tab starts short', !s.open && s.body === short, s);
      await swipe('#frameList', -120, 0);
      expect('a sideways swipe scrolls the row and leaves the sheet short', !(await sheetNow()).open && await p.evaluate(() => document.getElementById('frameList').scrollLeft > 20), await sheetNow());
      await swipe('#frameList', 0, -160);
      await p.screenshot({ path: `${out}/${tag}-5-frames-open.png` });
      expect('swiping up on a row of cards opens the sheet', (await sheetNow()).open, await sheetNow());
      await p.click('[data-tab=artwork]'); await sleep(900);
      await check('controls are in view after leaving an open tab', controlsInView);
    }
    // sizes are typed and shown in inches, and only inches
    const typed = await p.evaluate(() => {
      const w = document.getElementById('wInput'); w.value = 8.25; w.dispatchEvent(new Event('input')); w.dispatchEvent(new Event('change'));
      return [w.value, document.getElementById('selSub').textContent];
    });
    if (typed[0] !== '8.25' || !/^8\.25 x [\d.]+ in /.test(typed[1])) errs.push(`${tag} check failed: a size typed in inches is kept (${typed})`);
    // print sizes: the logo is square, so it fits inside the paper; an undo takes the size back in one step
    const print = (box, i) => p.evaluate((b, n) => {
      const all = [...document.getElementById(b).children]; all[n].click();
      const f = b === 'artPrints' ? ['artW', 'artH', 'artSizeHint'] : ['wInput', 'hInput', 'printHint'];
      return [document.getElementById(f[0]).value, document.getElementById(f[1]).value, all.map((x) => (x.classList.contains('on') ? 1 : 0)).join(''), document.getElementById(f[2]).textContent].join('|');
    }, box, i);
    await check('all print sizes fit in one row', () => {
      const v = document.getElementById('selPanel').getBoundingClientRect(), b = [...document.getElementById('printSizes').children];
      return b.length === 5 && b.every((n) => { const r = n.getBoundingClientRect(); return r.left >= v.left && r.right <= v.right && n.scrollWidth <= n.clientWidth && r.top === b[0].getBoundingClientRect().top; });
    });
    let got = await print('printSizes', 0);
    expect('a square picture fits inside 8 x 10', got === '8|8|10000|Whole picture: 8 x 8 in. Crop to 4:5 to fill 8 x 10.', got);
    await p.screenshot({ path: `${out}/${tag}-5-print.png` });
    await sleep(700); // these clicks have no touch to close a step, so let the first one settle
    await p.focus('#wInput'); got = await print('printSizes', 4);
    expect('a print size replaces a number being typed', got.startsWith('24|24|00001|'), got);
    await sleep(700); await p.click('#btnUndo'); await sleep(150);
    await check('undo takes back a print size', () => document.getElementById('wInput').value === '8');
    await p.evaluate(() => { const w = document.getElementById('wInput'); w.value = 8.25; w.dispatchEvent(new Event('input')); w.dispatchEvent(new Event('change')); });
    await check('another size marks no print size', () => !document.querySelector('#printSizes .on') && document.getElementById('printHint').hidden);
    await p.click('[data-tab=frames]');
    await p.evaluate(() => [...document.querySelectorAll('.frame-card')][1].click()); await sleep(200);
    await check('frame and mat widths are in inches', () => document.getElementById('frameWidthVal').textContent === '0.75 in' && document.getElementById('matWidthVal').textContent === '2 in');
    await p.evaluate(() => { const m = document.getElementById('matWidth'); m.value = 2.25; m.dispatchEvent(new Event('input')); });
    await check('the mat slider moves in quarter inches', () => document.getElementById('matWidthVal').textContent === '2.25 in' && document.getElementById('matWidth').value === '2.25');
    await p.screenshot({ path: `${out}/${tag}-5-frame-inches.png` });
    await p.click('[data-tab=layouts]');
    await check('the space between pieces is in inches', () => document.getElementById('gapVal').textContent === '3 in');
    // undo and redo: one step per drag, typed size, frame, layout and room, and back again
    const onWall = async (fx, fy) => { const c = await (await p.$('#canvas')).boundingBox(); return [c.x + c.width * fx, c.y + c.height * fy]; };
    const wall = async () => { // the picture without the selection outline, which undo doesn't bring back
      await p.mouse.click(...await onWall(0.5, 0.06)); await sleep(100);
      return look();
    };
    const look = () => p.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res(document.getElementById('canvas').toDataURL())))));
    const tap = (id) => p.evaluate((i) => document.getElementById(i).click(), id);
    const can = () => p.evaluate(() => [!document.getElementById('btnUndo').disabled, !document.getElementById('btnRedo').disabled]);
    await sleep(600);
    expect('undo is ready after changes, and redo is not', String(await can()) === 'true,false', await can());
    await check('the top bar fits the screen', () => {
      const r = [...document.querySelectorAll('.topbar > *')].map((n) => n.getBoundingClientRect());
      return r[0].left >= 0 && r[2].right <= innerWidth && r[0].right <= r[1].left && r[1].right <= r[2].left;
    });
    const looks = [await wall()];
    const steps = [
      ['a typed size', async () => {
        await p.mouse.click(...await onWall(0.5, artY));
        await p.evaluate(() => { const w = document.getElementById('wInput'); ['1', '12'].forEach((v) => { w.value = v; w.dispatchEvent(new Event('input')); }); w.dispatchEvent(new Event('change')); });
      }],
      ['dragging a piece', async () => {
        const [x, y] = await onWall(0.5, artY);
        await p.mouse.move(x, y); await p.mouse.down();
        await p.mouse.move(x + 20, y + 10); await sleep(700); // a rest halfway is still one drag
        await p.mouse.move(x + 40, y + 20); await p.mouse.up();
      }],
      ['a frame', () => p.evaluate(() => { document.querySelector('[data-tab=frames]').click(); document.querySelectorAll('.frame-card')[9].click(); })],
      ['a layout', () => p.evaluate(() => { document.querySelector('[data-tab=layouts]').click(); document.querySelectorAll('.layout-card')[3].click(); })],
      ['a room', () => p.evaluate(() => { document.querySelector('[data-tab=interiors]').click(); document.querySelectorAll('.int-card.tall')[1].click(); })],
    ];
    for (const [, act] of steps) { await act(); await sleep(900); looks.push(await wall()); }
    await p.screenshot({ path: `${out}/${tag}-5-undo.png` });
    expect('each of the changes shows on the wall', new Set(looks).size === looks.length, looks.map((l) => l.length));
    for (let i = steps.length - 1; i >= 0; i--) {
      await tap('btnUndo'); await sleep(150);
      expect(`undo takes back ${steps[i][0]} in one step`, await wall() === looks[i], '');
    }
    for (let i = 0; i < steps.length; i++) {
      await tap('btnRedo'); await sleep(150);
      expect(`redo brings back ${steps[i][0]}`, await wall() === looks[i + 1], '');
    }
    expect('redo stops at the newest change', String(await can()) === 'true,false', await can());
    for (const k of ['z', 'z', 'Z']) { // back, back, forward
      await p.keyboard.down('Control'); if (k === 'Z') await p.keyboard.down('Shift');
      await p.keyboard.press(k);
      if (k === 'Z') await p.keyboard.up('Shift'); await p.keyboard.up('Control'); await sleep(150);
    }
    expect('Ctrl+Z and Ctrl+Shift+Z work', await wall() === looks[steps.length - 1], '');
    // a new change drops what was undone; two quick taps on the screen are two steps
    await p.click('[data-tab=layouts]');
    const cards = await p.$$('.layout-card');
    await cards[0].tap(); await (await p.$$('.layout-card'))[1].tap();
    expect('a new change clears redo', String(await can()) === 'true,false', await can());
    await tap('btnUndo'); await sleep(100);
    await check('two quick taps are two steps', () => document.querySelectorAll('.layout-card')[0].classList.contains('on'));
    while ((await can())[0]) { await tap('btnUndo'); await sleep(30); }
    await check('undoing everything keeps the artworks in the library', () => document.querySelectorAll('.art-card').length === 2);
    while ((await can())[1]) { await tap('btnRedo'); await sleep(30); }
    // saving is not a step
    await tap('btnSave'); await sleep(900);
    await tap('btnUndo'); await sleep(100);
    await check('saving a project is not an undo step', () => document.querySelectorAll('.layout-card.on').length === 0 || !document.querySelectorAll('.layout-card')[1].classList.contains('on'));
    for (let i = 0; i < 100 && await wall() !== looks[0]; i++) { await tap('btnUndo'); await sleep(50); }
    expect('undo gets all the way back to the first look', await wall() === looks[0], '');
    await p.click('[data-tab=interiors]'); await sleep(250);
    await check('a whole row of rooms is in view', () => {
      const r = document.querySelector('.int-card.tall').getBoundingClientRect(), v = document.getElementById('sheetBody').getBoundingClientRect();
      return r.top >= v.top && r.bottom <= v.bottom;
    });
    if (tag !== 'ipad') {
      await p.click('#btnRoomOptions'); await sleep(700);
      await check('Options brings up Views, Colors and Scale', () => document.getElementById('interiorSubtabs').getBoundingClientRect().bottom <= document.getElementById('sheetBody').getBoundingClientRect().bottom);
    }
    await p.click('[data-sub=scale]');
    await check('only photo rooms are offered', () => document.querySelectorAll('.int-card:not(.add)').length === window.WM_PHOTO_ROOMS.length && [...document.querySelectorAll('.int-card:not(.add)')].every((c) => c.querySelector('.dims')));
    const photoRooms = await p.evaluate(() => window.WM_PHOTO_ROOMS.map((r) => r.id));
    for (let i = 0; i < photoRooms.length; i++) {
      await p.evaluate((n) => [...document.querySelectorAll('.int-card')].filter((c) => c.querySelector('.dims'))[n].click(), i);
      const ok = await p.waitForFunction((id) => !!window.WM_SCENES.find((r) => r.id === id).img, { timeout: 5000 }, photoRooms[i]).catch(() => null);
      if (!ok) errs.push(`${tag} check failed: photo room ${photoRooms[i]} loads`);
      await sleep(150);
      if (!(await p.evaluate((id) => {
        const r = window.WM_SCENES.find((x) => x.id === id);
        const inches = r.wallCm.map((v) => Math.round(v / 2.54));
        return Math.abs(Number(document.getElementById('wallWidth').value) - r.wallWidthCm / 2.54) <= 1 && document.getElementById('roomDims').textContent.includes(`${inches[0]} x ${inches[1]} in`)
          && !/\bcm\b|centimet/i.test(document.body.textContent);
      }, photoRooms[i]))) errs.push(`${tag} check failed: ${photoRooms[i]} sets its wall size`);
      if (!(await p.evaluate(() => { const c = document.getElementById('canvas'); return c.width >= c.clientWidth * devicePixelRatio * 0.98; }))) errs.push(`${tag} check failed: ${photoRooms[i]} is drawn as sharp as the screen`);
      if (await p.evaluate((id) => !!window.WM_SCENES.find((r) => r.id === id).quad, photoRooms[i])) {
        const before = await p.evaluate(() => document.getElementById('canvas').toDataURL());
        await p.evaluate(() => document.querySelector('[data-view=angled]').click());
        const side = await p.waitForFunction((id) => !!window.WM_SCENES.find((r) => r.id === id).angled, { timeout: 8000 }, photoRooms[i]).catch(() => null);
        await sleep(300);
        if (!side || before === await p.evaluate(() => document.getElementById('canvas').toDataURL())) errs.push(`${tag} check failed: ${photoRooms[i]} shows its side view`);
        if (tag === 'iphone') await p.screenshot({ path: `${out}/${tag}-6-${photoRooms[i]}-angled.png` });
        await p.evaluate(() => document.querySelector('[data-view=straight]').click()); await sleep(100);
      }
      if (!(await p.evaluate((id) => !!window.WM_SCENES.find((r) => r.id === id).light, photoRooms[i]))) errs.push(`${tag} check failed: ${photoRooms[i]} has its light map`);
      if (tag === 'iphone') await p.screenshot({ path: `${out}/${tag}-6-${photoRooms[i]}.png` });
    }
    // paint every wall forest green, then clay: the wall must take each colour while the picture's bottom edge (floor or furniture) stays as it was
    for (let i = 0; i < photoRooms.length; i++) {
      const res = await p.evaluate(async (id) => {
        const sc = window.WM_SCENES.find((r) => r.id === id);
        await window.WM_loadWall(sc);
        const shot = (color) => {
          const c = document.createElement('canvas'); c.width = 800; c.height = 500;
          const g = c.getContext('2d'); g.scale(0.5, 0.5);
          window.WM_drawScene(sc, g, 'back', color);
          const mean = (x, y, w, h) => { // average colour of an area, so fine wood grain doesn't matter
            const d = g.getImageData(x, y, w, h).data, m = [0, 0, 0];
            d.forEach((v, k) => { if (k % 4 < 3) m[k % 4] += v / (w * h); });
            return m;
          };
          return { wall: mean((sc.artX || 800) / 2 - 10, sc.artY / 2 - 10, 20, 20), floor: mean(210, 485, 150, 15) };
        };
        // two paints are compared with each other, so it doesn't matter what colour a room starts with
        const a = shot(null), green = shot('#3a5a4d'), clay = shot('#b5664a');
        const same = [green, clay].every((b) => a.floor.every((v, k) => Math.abs(v - b.floor[k]) < 4));
        const ok = green.wall[1] > green.wall[0] && clay.wall[0] > clay.wall[1] * 1.3 && clay.wall[0] > green.wall[0] * 1.5 && same;
        return ok || JSON.stringify([a, green, clay]);
      }, photoRooms[i]).catch((e) => e.message);
      if (res !== true) errs.push(`${tag} check failed: ${photoRooms[i]} wall can be repainted (${res})`);
    }
    await p.click('[data-sub=colors]');
    await p.evaluate(() => document.querySelectorAll('#wallColors .round-opt')[9].click()); await sleep(800);
    await p.screenshot({ path: `${out}/${tag}-8-colors.png` });
    await check('the picked wall colour is marked', () => document.querySelectorAll('#wallColors .round-opt')[9].classList.contains('on'));
    await check('a photo room can be exported', () => { try { document.getElementById('canvas').toDataURL(); return true; } catch (e) { return false; } });
    await p.click('#btnExport');
    const ready = await p.waitForFunction(() => document.getElementById('expPreview').naturalWidth > 0 && !document.getElementById('exportGo').disabled, { timeout: 15000 }).catch(() => null);
    if (!ready) errs.push(`${tag} check failed: the finished picture shows in Save picture`);
    await p.screenshot({ path: `${out}/${tag}-7-save.png` });
    // the painting by itself: pure white all round, and the artwork's own pixels in the middle
    await p.click('#expKind [data-v=white]');
    const onWhite = async (what) => {
      const done = await p.waitForFunction(() => document.getElementById('expPreview').naturalWidth > 0 && !document.getElementById('exportGo').disabled, { timeout: 15000 }).catch(() => null);
      const bad = done ? await p.evaluate(() => {
        const im = document.getElementById('expPreview'), c = document.createElement('canvas');
        const w = c.width = im.naturalWidth, h = c.height = im.naturalHeight, g = c.getContext('2d');
        g.drawImage(im, 0, 0);
        const m = Math.floor(Math.max(w, h) / 1.16 * 0.08) - 17; // JPG works in 16 px blocks, so the one touching the painting is not pure white
        const isWhite = (x, y, ww, hh) => g.getImageData(x, y, ww, hh).data.every((v) => v === 255);
        if (![[0, 0, w, m], [0, h - m, w, m], [0, 0, m, h], [w - m, 0, m, h]].every((r) => isWhite(...r))) return 'the edge is not plain white';
        return isWhite(w / 2 - 50, h / 2 - 50, 100, 100) ? 'the painting is missing' : '';
      }) : 'no picture';
      if (bad) errs.push(`${tag} check failed: ${what}: ${bad}`);
    };
    await onWhite('a painting on the wall can be saved on white');
    await check('no shape is asked for on white', () => document.getElementById('expShapeRow').hidden);
    await check('the Save picture buttons are on screen', () => document.getElementById('exportCancel').getBoundingClientRect().bottom <= innerHeight);
    await p.screenshot({ path: `${out}/${tag}-7-save-white.png` });
    // the artist's name on saved pictures. Each picture is boiled down to how dark it is, cell by cell, and compared with the plain one.
    const cells = async () => {
      await p.waitForFunction(() => document.getElementById('expPreview').naturalWidth > 0 && !document.getElementById('exportGo').disabled, { timeout: 15000 });
      return p.evaluate(() => {
        const im = document.getElementById('expPreview'), c = document.createElement('canvas'), g = c.getContext('2d');
        const w = c.width = im.naturalWidth, h = c.height = im.naturalHeight;
        g.drawImage(im, 0, 0);
        const n = 12, sums = Array(n * n).fill(0), d = g.getImageData(0, 0, w, h).data;
        for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) sums[Math.floor(y * n / h) * n + Math.floor(x * n / w)] += d[(y * w + x) * 4 + 1];
        return sums.map((s) => s / (w * h / 4 / n / n));
      });
    };
    const moved = (a, b) => a.map((v, i) => (Math.abs(v - b[i]) > 0.3 ? i : -1)).filter((i) => i >= 0);
    const named = {};
    for (const kind of ['white', 'room']) {
      await p.click(`#expKind [data-v=${kind}]`);
      await check(`no name on a ${kind} picture until it is asked for`, () => document.querySelector('#expMark .on').dataset.v === 'off' && document.getElementById('expMarkText').hidden);
      const plain = await cells();
      await p.click('#expMark [data-v=corner]');
      if (kind === 'white') {
        if (!await p.evaluate(() => document.activeElement.id === 'expMarkText')) errs.push(`${tag} check failed: the name box is ready to type in`);
        if (moved(plain, await cells()).length) errs.push(`${tag} check failed: an empty name leaves the picture plain`);
        await p.type('#expMarkText', '@ada.example');
        await check('a picture with the old name cannot be saved', () => document.getElementById('exportGo').disabled);
      }
      named.corner = moved(plain, await cells());
      if (!named.corner.length || !named.corner.every((i) => i >= 132 && i % 12 >= 6)) errs.push(`${tag} check failed: the signature is only in the bottom right corner of a ${kind} picture (${named.corner})`);
      await check('the Save picture buttons are on screen with a name', () => document.getElementById('exportCancel').getBoundingClientRect().bottom <= innerHeight);
      await p.screenshot({ path: `${out}/${tag}-7-sign-${kind}.png` });
      await p.click('#expMark [data-v=across]');
      named.across = moved(plain, await cells());
      if (named.across.length < 50) errs.push(`${tag} check failed: the watermark covers a ${kind} picture (${named.across.length} of 144)`);
      if (kind === 'white') await onWhite('the watermark stays on the painting');
      await p.screenshot({ path: `${out}/${tag}-7-watermark-${kind}.png` });
      if (kind === 'white') await p.click('#expMark [data-v=off]');
    }
    await p.click('#exportCancel'); await p.click('#btnExport'); await cells();
    await check('the name and choice are remembered', () => document.querySelector('#expMark .on').dataset.v === 'across' && document.getElementById('expMarkText').value === '@ada.example');
    await p.click('#expMark [data-v=off]'); await cells();
    await p.click('#exportCancel');
    await p.click('[data-sub=views]');
    await p.evaluate(() => document.querySelector('[data-view=angled]').click()); await sleep(300);
    await p.screenshot({ path: `${out}/${tag}-4-angled.png` });
    // straighten: photograph a known 600 x 400 poster at an angle, drag the corners onto it, and compare the result
    const poster = await p.evaluate(() => {
      const w = 1200, h = 900, f = 1000;
      const turn = 0.5, tip = 0.25; // radians
      const corners = [[-300, -200], [300, -200], [300, 200], [-300, 200]].map(([x, y]) => {
        const x1 = x * Math.cos(turn), z1 = x * Math.sin(turn);
        const y2 = y * Math.cos(tip) - z1 * Math.sin(tip), z2 = y * Math.sin(tip) + z1 * Math.cos(tip);
        return [w / 2 + f * x1 / (z2 + 1100), h / 2 + f * y2 / (z2 + 1100)];
      });
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'), img = g.createImageData(w, h);
      const H = window.WM_homography(corners, [[0, 0], [2, 0], [2, 2], [0, 2]]);
      const colors = [[220, 40, 40], [40, 200, 40], [40, 40, 220], [230, 210, 40]];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const [u, v] = window.WM_applyHomography(H, x + 0.5, y + 0.5);
        const col = u >= 0 && u < 2 && v >= 0 && v < 2 ? colors[(v | 0) * 2 + (u | 0)] : [120, 120, 120];
        img.data.set([...col, 255], (y * w + x) * 4);
      }
      g.putImageData(img, 0, 0);
      return { corners: corners.map(([x, y]) => [x / w, y / h]), url: c.toDataURL('image/png') };
    });
    fs.writeFileSync(`${out}/${tag}-poster.png`, Buffer.from(poster.url.split(',')[1], 'base64'));
    await (await p.$('#artInput')).uploadFile(`${out}/${tag}-poster.png`);
    await p.waitForFunction(() => !document.getElementById('cropModal').hidden, { timeout: 5000 }); await sleep(300);
    await check('a new photo of a painting comes up already straightened', () => {
      const c = document.getElementById('cropCanvas'), r = c.width / c.height;
      return Math.abs(r - 1.5) < 0.06 && !document.getElementById('straightHint').hidden;
    });
    await check('the Apply button is on screen', () => { const c = document.getElementById('cropApply').getBoundingClientRect(); return c.bottom <= document.querySelector('#cropModal .modal-card').getBoundingClientRect().bottom && c.bottom <= innerHeight; });
    await p.screenshot({ path: `${out}/${tag}-9-auto.png` });
    await p.click('#cropReset'); await sleep(200);
    await check('Reset brings back the whole photo', () => { const c = document.getElementById('cropCanvas'); return Math.abs(c.width / c.height - 4 / 3) < 0.02; });
    await p.click('[data-mode=straighten]'); await sleep(200);
    const cb = await (await p.$('#cropCanvas')).boundingBox(), pad = 16;
    const at = ([x, y]) => [cb.x + pad + x * (cb.width - pad * 2), cb.y + pad + y * (cb.height - pad * 2)];
    // the dots start on the corners the app found: pull each one away and put it back
    for (let i = 0; i < 4; i++) {
      await p.mouse.move(...at(poster.corners[i])); await p.mouse.down();
      await p.mouse.move(...at(poster.corners[i].map((v) => v * 0.7 + 0.15)), { steps: 3 });
      await p.mouse.move(...at(poster.corners[i]), { steps: 4 });
      if (i === 1) await p.screenshot({ path: `${out}/${tag}-9-straighten-drag.png` });
      await p.mouse.up();
    }
    await p.screenshot({ path: `${out}/${tag}-9-straighten.png` });
    await p.click('#cropApply');
    await p.waitForFunction(() => !document.getElementById('artModal').hidden, { timeout: 5000 }); await sleep(300);
    await p.screenshot({ path: `${out}/${tag}-9-straightened.png` });
    const flat = await p.evaluate(() => {
      const c = document.querySelector('#artLibrary canvas'), g = c.getContext('2d');
      const px = (x, y) => [...g.getImageData(Math.floor(x * (c.width - 1)), Math.floor(y * (c.height - 1)), 1, 1).data].slice(0, 3);
      return { ratio: Number(document.getElementById('artW').value) / Number(document.getElementById('artH').value), quarters: [px(0.05, 0.06), px(0.95, 0.06), px(0.05, 0.94), px(0.95, 0.94), px(0.46, 0.46), px(0.54, 0.54)] };
    });
    if (Math.abs(flat.ratio - 1.5) > 0.06) errs.push(`${tag} check failed: a straightened 600 x 400 poster gets its real shape (ratio ${flat.ratio})`);
    const want = [[220, 40, 40], [40, 200, 40], [40, 40, 220], [230, 210, 40], [220, 40, 40], [230, 210, 40]];
    if (!want.every((c, i) => c.every((v, k) => Math.abs(v - flat.quarters[i][k]) < 40))) errs.push(`${tag} check failed: straightened colours (${JSON.stringify(flat.quarters)})`);
    // the poster is wide and about 3:2, so 24 x 36 turns sideways and fills; 8 x 10 is another shape, so it only fits inside
    got = await print('artPrints', 4);
    expect('a straightened 3:2 poster becomes exactly 36 x 24', got.startsWith('36|24|00001|Enter'), got);
    await check('Done is on screen with the print sizes', () => document.getElementById('artDone').getBoundingClientRect().bottom <= innerHeight);
    await p.screenshot({ path: `${out}/${tag}-9-print.png` });
    got = await print('artPrints', 0);
    expect('a 3:2 poster fits inside 8 x 10', /^10\|6\.6[5-9]\|10000\|Whole picture: .* Crop to 5:4 to fill 8 x 10\.$/.test(got), got);
    await p.evaluate(() => { const w = document.getElementById('artW'); w.value = 20; w.dispatchEvent(new Event('input')); });
    await p.evaluate(() => { const h = document.getElementById('artH'); h.value = 16; h.dispatchEvent(new Event('input')); h.dispatchEvent(new Event('change')); });
    await check('the height of a straightened artwork can be corrected', () => document.getElementById('artW').value === '20' && document.getElementById('artH').value === '16');
    await p.click('#artDone'); await sleep(300); // time for the save to reach the disk
    await p.reload(); await sleep(1500);
    await check('a straightened artwork keeps its corrected shape after reopening', () => { const c = document.querySelector('#artLibrary canvas'); return Math.abs(c.width / c.height - 1.25) < 0.02; });
    // snapping: let go a few pixels off a tidy spot and the piece lands exactly on it; further away it stays where it is put
    await p.click('[data-tab=interiors]'); await p.click('[data-sub=views]');
    await p.evaluate(() => { document.querySelector('[data-view=straight]').click(); document.querySelector('[data-tab=layouts]').click(); });
    const pieces = async () => { // the session is written shortly after each change
      await sleep(900);
      return p.evaluate(() => new Promise((res, rej) => {
        const open = indexedDB.open('wallmuse', 2);
        open.onerror = () => rej(open.error);
        open.onsuccess = () => { open.result.transaction('session').objectStore('session').get('current').onsuccess = (e) => { open.result.close(); res(e.target.result.pieces); }; };
      }));
    };
    const perPx = () => p.evaluate(() => { const c = document.getElementById('canvas'); return 1000 / c.clientHeight; }); // every view is 1000 units high
    // drag a piece well away and back, to end dx, dy screen pixels from where it started
    const dragTo = async (q, dx, dy, shot) => {
      const c = await (await p.$('#canvas')).boundingBox(), u = await perPx();
      const x = c.x + c.width / 2 + (q.x - 800) / u, y = c.y + q.y / u;
      await p.mouse.move(x, y); await p.mouse.down();
      await p.mouse.move(x + 20, y + 25, { steps: 3 }); await p.mouse.move(x + dx, y + dy, { steps: 3 });
      const held = await look();
      if (shot) await p.screenshot({ path: `${out}/${tag}-10-${shot}.png` });
      await p.mouse.up();
      return held !== await look(); // the guides go away when the piece is let go
    };
    const near = (a, b) => Math.abs(a - b) < 0.02;
    const layout = (i) => p.evaluate((n) => document.querySelectorAll('.layout-card')[n].click(), i);
    await layout(0);
    let was = await pieces(), guided = await dragTo(was[0], 3, 40, 'snap-wall'), now = await pieces();
    expect('a piece snaps to the middle of the wall', guided && near(now[0].x, was[0].x) && now[0].y > was[0].y + 10, [guided, was[0], now[0]]);
    await dragTo(now[0], 12, 0); now = await pieces();
    expect('a piece can still be put off the middle', now[0].x > was[0].x + 8, [was[0], now[0]]);
    await layout(3); was = await pieces();
    guided = await dragTo(was[2], 3, 3, 'snap-row'); now = await pieces();
    expect('a piece snaps level with the others, with equal gaps', guided && near(now[2].x, was[2].x) && near(now[2].y, was[2].y), [guided, was, now]);
    await layout(7); was = await pieces(); // the third piece is tall, the fourth is a small one beside it
    const cm = await p.evaluate(() => Number(document.getElementById('wallWidth').value) * 2.54); // rounded to whole inches, so level is checked to within a unit
    const level = was[2].y - (was[2].hCm - was[3].hCm) / 2 * 1600 / cm;
    await dragTo(was[3], 12, (level - was[3].y) / await perPx() + 3, 'snap-top'); now = await pieces();
    expect('the top of a smaller piece snaps level with a bigger one', Math.abs(now[3].y - level) < 1 && now[3].x > was[3].x + 8, [level, was, now]);
    await p.evaluate(() => { document.querySelector('[data-tab=interiors]').click(); document.querySelector('[data-view=angled]').click(); }); await sleep(1500);
    await p.evaluate(() => document.querySelector('[data-tab=layouts]').click()); await layout(3); await sleep(300);
    const mid = await onWall(0.5, 0.36);
    await p.mouse.move(...mid); await p.mouse.down(); await p.mouse.move(mid[0] + 8, mid[1] + 8); await p.mouse.move(mid[0] + 5, mid[1] + 1);
    await p.screenshot({ path: `${out}/${tag}-10-snap-angled.png` });
    await p.mouse.up();
    // an empty spot takes the exact print size
    await tap('btnMenu'); p.once('dialog', (d) => d.accept()); await tap('btnNew'); await sleep(600);
    await p.click('[data-tab=artwork]'); await p.mouse.click(...await onWall(0.5, artY)); await sleep(500);
    got = await print('printSizes', 1);
    expect('an empty spot becomes exactly 11 x 14', got === '11|14|01000|', got);
    await p.screenshot({ path: `${out}/${tag}-11-empty-print.png` });
    await ctx.close();
  }
  await offline().catch((e) => errs.push(`offline: ${e.message}`));
  await b.close();
  console.log(errs.length ? 'FAIL\n' + errs.join('\n') : 'PASS (screenshots in ' + out + ')');
  process.exit(errs.length ? 1 : 0);
})();

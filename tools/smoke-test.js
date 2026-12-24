// Smoke test for WallMuse. Usage: node tools/smoke-test.js /path/to/index.html [outdir] [iphone-se|iphone|ipad]
// Needs puppeteer-core (npm i puppeteer-core@23 in a scratch folder, run with NODE_PATH pointing at it) and Google Chrome at /usr/bin/google-chrome.
const puppeteer = require('puppeteer-core');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const file = path.resolve(process.argv[2] || 'index.html');
  const out = process.argv[3] || '/tmp/wallmuse-shots';
  require('fs').mkdirSync(out, { recursive: true });
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new', userDataDir: '/tmp/wm-prof-' + process.pid + '-' + Date.now() });
  const errs = [];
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
    await check('card captions clear the tab bar', () => {
      const bar = document.getElementById('sheetBody').getBoundingClientRect().bottom;
      return [...document.querySelectorAll('.art-card .size')].every((n) => n.getBoundingClientRect().bottom <= bar);
    });
    const artY = await p.evaluate(() => window.WM_SCENES[0].artY / 1000);
    const box = await (await p.$('#canvas')).boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height * artY); await sleep(200);
    await p.click('.art-card'); await sleep(900);
    const controlsInView = () => {
      const v = document.getElementById('sheetBody').getBoundingClientRect();
      return ['selTitle', 'wInput', 'hInput', 'tilt'].every((id) => {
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
    await p.click('[data-tab=interiors]'); await sleep(250);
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
        return Number(document.getElementById('wallWidth').value) === r.wallWidthCm && document.getElementById('roomDims').textContent.includes(`${r.wallCm[0]} x ${r.wallCm[1]} cm`);
      }, photoRooms[i]))) errs.push(`${tag} check failed: ${photoRooms[i]} sets its wall size`);
      if (!(await p.evaluate(() => { const c = document.getElementById('canvas'); return c.width >= c.clientWidth * devicePixelRatio * 0.98; }))) errs.push(`${tag} check failed: ${photoRooms[i]} is drawn as sharp as the screen`);
      if (!(await p.evaluate((id) => !!window.WM_SCENES.find((r) => r.id === id).light, photoRooms[i]))) errs.push(`${tag} check failed: ${photoRooms[i]} has its light map`);
      if (tag === 'iphone') await p.screenshot({ path: `${out}/${tag}-6-${photoRooms[i]}.png` });
    }
    await check('a photo room can be exported', () => { try { document.getElementById('canvas').toDataURL(); return true; } catch (e) { return false; } });
    await p.click('#btnExport');
    const ready = await p.waitForFunction(() => document.getElementById('expPreview').naturalWidth > 0 && !document.getElementById('exportGo').disabled, { timeout: 15000 }).catch(() => null);
    if (!ready) errs.push(`${tag} check failed: the finished picture shows in Save picture`);
    await p.screenshot({ path: `${out}/${tag}-7-save.png` });
    await p.click('#exportCancel');
    await p.click('[data-sub=views]');
    await p.evaluate(() => document.querySelector('[data-view=angled]').click()); await sleep(300);
    await p.screenshot({ path: `${out}/${tag}-4-angled.png` });
    await ctx.close();
  }
  await b.close();
  console.log(errs.length ? 'FAIL\n' + errs.join('\n') : 'PASS (screenshots in ' + out + ')');
  process.exit(errs.length ? 1 : 0);
})();

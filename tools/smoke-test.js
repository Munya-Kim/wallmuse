// Smoke test for WallMuse. Usage: node tools/smoke-test.js /path/to/index.html [outdir]
// Needs puppeteer-core (npm i puppeteer-core@23 in a scratch folder, run with NODE_PATH pointing at it) and Google Chrome at /usr/bin/google-chrome.
const puppeteer = require('puppeteer-core');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const file = path.resolve(process.argv[2] || 'index.html');
  const out = process.argv[3] || '/tmp/wallmuse-shots';
  require('fs').mkdirSync(out, { recursive: true });
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new', userDataDir: '/tmp/wm-prof-' + Date.now() });
  const errs = [];
  for (const [tag, vp] of [['iphone', { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['ipad', { width: 1024, height: 1366, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]]) {
    const p = await b.newPage();
    await p.setViewport(vp);
    p.on('pageerror', (e) => errs.push(`${tag} pageerror: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error' && !/manifest|ERR_FAILED/.test(m.text())) errs.push(`${tag} console: ${m.text()}`); });
    p.on('requestfailed', (r) => { if (!/manifest\.json$/.test(r.url())) errs.push(`${tag} failed to load: ${r.url()}`); });
    await p.goto('file://' + file); await sleep(1200);
    await p.screenshot({ path: `${out}/${tag}-1-start.png` });
    const box = await (await p.$('#canvas')).boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height * 0.33); await sleep(200);
    await p.click('.art-card'); await sleep(300);
    await p.screenshot({ path: `${out}/${tag}-2-placed.png` });
    for (const t of ['layouts', 'frames', 'interiors', 'artwork']) {
      await p.click(`[data-tab=${t}]`); await sleep(250);
      await p.screenshot({ path: `${out}/${tag}-3-${t}.png` });
    }
    await p.click('[data-tab=interiors]');
    await p.evaluate(() => document.querySelector('[data-view=angled]').click()); await sleep(300);
    await p.screenshot({ path: `${out}/${tag}-4-angled.png` });
    await p.close();
  }
  await b.close();
  console.log(errs.length ? 'FAIL\n' + errs.join('\n') : 'PASS (screenshots in ' + out + ')');
  process.exit(errs.length ? 1 : 0);
})();

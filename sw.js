/* WallMuse offline support.
 * SHELL is everything the app needs to start. Each time the app opens, the newest copy is fetched as one set. With no
 * internet, or a very slow connection, the last complete set is used instead, so old and new files never mix.
 * That means there is no version number to bump. Only add a file here when index.html (or scenes.js) starts using it.
 * Room pictures come to about 80 MB, so only rooms that have been opened are kept, plus every small preview. */
const SHELL = ['index.html', 'styles.css', 'rooms/rooms.js', 'rooms/rooms3d.js', 'scenes.js', 'warp.js', 'detect.js', 'app.js',
  'rooms/light.js', 'rooms/walls.js', 'manifest.json', 'icon-180.png', 'icon-512.png'];
const SHELL_CACHE = 'wallmuse-shell', ROOM_CACHE = 'wallmuse-rooms';
const SLOW = 3000; // ms to wait for the internet before using the kept copy
const HOME = self.registration.scope;
const full = (path) => new URL(path, HOME).href;
const SHELL_URLS = SHELL.map(full);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 'no-cache' still reuses the browser's copy, but only after asking the server whether it changed
async function get(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok || r.redirected) throw new Error(`${r.status} ${url}`);
  return r;
}
// Downloads the whole set before any of it is stored.
const fetchShell = () => Promise.all(SHELL_URLS.map(async (url) => {
  const r = await get(url);
  return [url, new Response(await r.blob(), { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } })];
}));
async function storeShell(files) {
  const c = await caches.open(SHELL_CACHE);
  await Promise.all(files.map(([url, r]) => c.put(url, r)));
}
const kept = async (name, url) => (await caches.open(name)).match(url);

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(fetchShell().then(storeShell));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function openApp(e) {
  const fresh = fetchShell();
  const got = await Promise.race([fresh.catch(() => null), wait(SLOW).then(() => 'slow')]);
  try {
    if (Array.isArray(got)) await storeShell(got);
    // store a late set for next time, once this page has finished loading the old one
    else if (got === 'slow') e.waitUntil(fresh.then((f) => wait(10000).then(() => storeShell(f))).catch(() => {}));
    const page = await kept(SHELL_CACHE, full('index.html'));
    if (page) return page;
  } catch (err) { /* no room to store it: use the internet as usual */ }
  return fetch(e.request);
}

async function roomFile(e, url) {
  const net = get(url);
  e.waitUntil(net.then((r) => r.clone()).then((r) => caches.open(ROOM_CACHE).then((c) => c.put(url, r))).catch(() => {}));
  const quick = await Promise.race([net.catch(() => null), wait(SLOW)]);
  if (quick) return quick;
  return (await kept(ROOM_CACHE, url)) || net.catch(() => Response.error());
}

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), url = u.origin + u.pathname;
  if (e.request.method !== 'GET' || !url.startsWith(HOME)) return;
  if (e.request.mode === 'navigate') {
    if (url === HOME || url === full('index.html')) e.respondWith(openApp(e));
  } else if (SHELL_URLS.includes(url)) e.respondWith(kept(SHELL_CACHE, url).then((r) => r || fetch(e.request)));
  else if (url.startsWith(full('rooms/'))) e.respondWith(roomFile(e, url));
});

// The app lists the room files it loaded before this worker was in charge. Keep those, and all the small previews.
self.addEventListener('message', (e) => {
  if (!e.data || !Array.isArray(e.data.keep)) return;
  e.waitUntil((async () => {
    const list = await kept(SHELL_CACHE, full('rooms/rooms3d.js'));
    const thumbs = list ? (await list.text()).match(/rooms\/thumbs\/[\w-]+\.jpg/g) || [] : [];
    const c = await caches.open(ROOM_CACHE);
    const urls = new Set(e.data.keep.concat(thumbs).map(full).filter((x) => x.startsWith(full('rooms/')) && !SHELL_URLS.includes(x)));
    for (const url of urls) {
      if (!(await c.match(url))) await get(url).then((r) => c.put(url, r)).catch(() => {});
    }
  })());
});

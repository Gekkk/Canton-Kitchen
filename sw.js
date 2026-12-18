/* Hing Kee dai pai dong: offline cache for the home-screen app.
   index.html is network-first, so an online launch always gets the newest game;
   with no network the cached copy opens. Sounds and icons are cached up front.
   Bump VER only when a file other than index.html changes. */
const VER = 'xingji-v1';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'apple-touch-icon.png',
  'audio/bgm_dapaidang_main.mp3', 'audio/bgm_dinner_rush.mp3', 'audio/bgm_radio_closing.mp3', 'audio/bowl_clink.mp3',
  'audio/cleaver_chop_1.mp3', 'audio/cleaver_chop_2.mp3', 'audio/cleaver_chop_3.mp3', 'audio/coins_cash.mp3',
  'audio/crowd_street_loop.mp3', 'audio/ingredients_into_oil.mp3', 'audio/oil_sizzle_loop.mp3', 'audio/plates_stack.mp3',
  'audio/service_bell.mp3', 'audio/spatula_clink_1.mp3', 'audio/spatula_clink_2.mp3', 'audio/spatula_clink_3.mp3',
  'audio/steam_hiss_loop.mp3', 'audio/steamer_lid_open.mp3', 'audio/stinger_fail.mp3', 'audio/stinger_five_star.mp3',
  'audio/stinger_open.mp3', 'audio/tea_pour.mp3', 'audio/ui_back.mp3', 'audio/ui_tap.mp3', 'audio/wok_flame_whoosh.mp3', 'audio/wok_toss.mp3'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('xingji-') && k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const PAGE = new URL('index.html', self.registration.scope).href;
function page(req) {
  // newest game when online (a slow network falls back to the saved copy after 4 s)
  const net = fetch(PAGE, { cache: 'no-store' }).then(r => { if (r && r.ok) { const c = r.clone(); caches.open(VER).then(ca => ca.put(PAGE, c)); } return r; });
  const slow = new Promise(res => setTimeout(res, 4000)).then(() => caches.match(PAGE)).then(r => r || net);
  return Promise.race([net.catch(() => caches.match(PAGE)), slow]).then(r => r || caches.match(PAGE));
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith('/version.json')) return;   // always asks the network
    if (req.mode === 'navigate' || url.href === PAGE) { e.respondWith(page(req)); return; }
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r && r.ok) { const c = r.clone(); caches.open(VER).then(ca => ca.put(req, c)); } return r; })));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    // fonts: use the saved copy, refresh it in the background
    e.respondWith(caches.open(VER).then(ca => ca.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) ca.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })));
  }
});

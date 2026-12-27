/* Trenerr — работа без интернета. Версия 56c11d26 (ставит build.py).
   Оболочка (страницы-основы, стили, скрипты, значок) — всегда. Страницы — «сначала сеть, без сети — из кэша»; у сети всегда спрашиваем,
   не поменялась ли страница (cache: 'no-cache'), иначе браузер отдаёт свою старую копию. Стили, скрипты и картинки — с отпечатком в адресе.
   Картинки — кэшируются только в полной версии (rich); в лёгкой — только оболочка. */
const V = 'trenerr2-56c11d26', SHELL = ["/", "/guide/", "/support/", "/css/style.css?v=56c11d26", "/css/home.css?v=56c11d26", "/css/pages.css?v=56c11d26", "/js/site.js?v=56c11d26", "/js/components.js?v=56c11d26", "/js/ads.js?v=56c11d26", "/img/icon-192.avif?v=3aff34", "/img/icon-192.webp?v=a334e2", "/favicon.png", "/en/"];
let tier = 'lite';
const net = (r, o) => fetch(r, o).catch(() => fetch(r));   // сеть моргнула — одна повторная попытка
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(async ks => {
    await Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))); await self.clients.claim();
    /* до 22.12 кэш (trenerr-…) мог показать старую страницу: один раз открываем её заново */
    if (ks.some(k => k.startsWith('trenerr-'))) for (const c of await self.clients.matchAll({ type: 'window' })) if (c.navigate) c.navigate(c.url).catch(() => {});
  }));
});
self.addEventListener('message', e => { if (e.data && e.data.tier) tier = e.data.tier; });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(net(r, { cache: 'no-cache' }).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('/'))));
    return;
  }
  const isImg = r.destination === 'image';
  e.respondWith(caches.match(r).then(m => m || net(r).then(res => {
    if (res.ok && (!isImg || tier === 'rich')) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); }
    return res;
  })));
});

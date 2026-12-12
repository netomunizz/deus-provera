// Service worker: deixa o app instalável e abre mesmo com internet ruim.
// Sempre tenta a rede primeiro (para pegar atualizações) e usa o cache se falhar.
const CACHE = 'deus-provera-v20';
const ARQUIVOS = ['./', 'index.html', '404.html', 'js/inicio.js', 'css/app.css?v=20', 'js/app.js', 'js/db.js', 'js/config.js',
  'js/store.js', 'js/cardapio.js', 'js/icones.js', 'js/vendor/supabase-2.120.0.js', 'assets/fonts/lexend-latin.woff2', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/favicon-32.png', 'icons/favicon-48.png', 'img/logo.jpg', 'img/logo-topo.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // dados e avisos ao vivo nunca vão para o cache do aparelho
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copia = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match(e.request))
  );
});

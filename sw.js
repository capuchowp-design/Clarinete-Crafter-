const CACHE = 'clarinetcraft-v3';
// Gravações baixadas pelo botão "Baixar áudios para usar offline" (index.html).
// Cache separado e preservado nas atualizações do app: não apagar no activate.
const AUDIO_CACHE = 'clarinetcraft-audios-v1';
const SAMPLES = ['D3','F3','As3','D4','F4','As4','D5','F5','As5','D6','Fs6'].flatMap(n => ['mp3','ogg'].map(e => './samples/clarinet/' + n + '.' + e));
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', ...SAMPLES,
  'https://cdn.jsdelivr.net/npm/vexflow@4.2.5/build/cjs/vexflow.js']; // partitura (PDF) também offline

// Instala sem falhar se algum arquivo estiver ausente (cada um é guardado separadamente).
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== AUDIO_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
// Rede primeiro; se estiver offline, usa o que já foi guardado (gravações do clarinete e biblioteca de partitura inclusas).
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Gravações do clarinete (CDN): cache primeiro. Baixa uma vez (pelo botão ou ao tocar)
  // e depois toca rápido e até offline, sem apagar quando o app atualiza.
  const url = new URL(e.request.url);
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/samples/clarinet/')) {
    e.respondWith(
      caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(AUDIO_CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }))
    );
    return;
  }
  e.respondWith(
    fetch(e.request).then(res => {
      if (res && (res.ok || res.type === 'opaque')) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() =>
      caches.match(e.request).then(r =>
        r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error())
      )
    )
  );
});

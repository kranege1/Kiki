/* Kiki service worker: caches the shell, never caches API responses. */
const CACHE = 'kiki-v137';
const SHELL = ['/', '/index.html', '/styles.css', '/app.js', '/chat-diagram.js', '/quiz-modal.js', '/cards-import-modal.js', '/pdf-export.js', '/gemini-tts-client.js', '/math-editor-core.js', '/cas-helper.js', '/vendor/nerdamer.all.min.js', '/vendor/three/three.module.min.js', '/vendor/three/controls/OrbitControls.js', '/vendor/three/controls/TransformControls.js', '/vendor/three/environments/RoomEnvironment.js', '/vendor/three/exporters/GLTFExporter.js', '/vendor/three/loaders/GLTFLoader.js', '/vendor/three/utils/BufferGeometryUtils.js', '/markdown.js', '/topic-shift.js', '/manifest.webmanifest', '/how-to.html', '/help.html', '/programmieren.html', '/play.html', '/kiki-player-runtime.js', '/kiki-export.js', '/arena.html', '/arena.js', '/3d.html', '/3d-studio.css', '/3d-studio.js', '/musik.html', '/musik-studio.css', '/musik-studio.js', '/musik-notation.js', '/musik-falling.js', '/musik-midi.js', '/musik-soundfont.js', '/basic.js', '/code.js', '/code-ui.js', '/code-audio.js', '/code-intellisense.js', '/code-plot.js', '/code-assist.js', '/code-examples.js', '/code-layout.js', '/code-library.js', '/code-renderer-3d.js', '/code-debugger.js', '/code-ai.js', '/sprache.html', '/sprache.js', '/lernkarten.html', '/lernkarten.js', '/lernkarten.css', '/flashcards-core.js', '/lesetrainer.html', '/lesetrainer.js', '/lesetrainer.css', '/readalong-core.js', '/icons/icon-192.png', '/icons/lesetrainer-192.png', '/icons/speaker.png', '/icons/speaker-marker.png', '/icons/cards.png', '/icons/cards-marker.png', '/icons/pdf.png', '/icons/pdf-marker.png', '/images/uhrturm-gasse.jpg', '/images/uhrturm-gasse-leer.jpg', '/images/uhrturm-cafe.jpg', '/images/uhrturm-cafe-ohne-oel.jpg', '/images/uhrturm-cafe-ohne-schluessel.jpg', '/images/uhrturm-cafe-leer.jpg', '/images/uhrturm-kammer.jpg', '/images/uhrturm-kammer-offen.jpg', '/images/uhrturm-held.png', '/images/uhrturm-held-walk1.png', '/images/uhrturm-held-walk2.png', '/images/brawl-arena.jpg', '/images/brawl-player.png', '/images/brawl-enemy.png', '/images/brawl-gem.png', '/images/brawl-crate.png', '/images/brawl-tank.png', '/images/brawl-fire.png', '/images/brawl-pirate.png', '/images/brawl-tengu.png', '/images/brawl-kitsune.png', '/images/brawl-shadow.png', '/images/brawl-master.svg', '/images/brawl-oni.svg', '/images/brawl-bossbot.svg', '/images/brawl-tigro.svg', '/images/brawl-pumpkin.svg', '/music/ruhige_klaviermusik.mid', '/sfx/index.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/')) return;

  // Network first: updates must arrive immediately, cache is only a fallback.
  event.respondWith(
    (async () => {
      try {
        const fresh = await fetch(event.request, { cache: 'no-store' });
        if (fresh.ok && url.origin === location.origin) {
          const copy = fresh.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return fresh;
      } catch {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          const shell = await caches.match('/index.html');
          if (shell) return shell;
        }
        return new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain' } });
      }
    })()
  );
});

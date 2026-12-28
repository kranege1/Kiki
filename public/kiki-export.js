// 1-Click Standalone HTML Exporter for Kiki BASIC apps.
// Bundles basic.js + code-audio.js + kiki-player-runtime.js + user BASIC code
// into a single self-contained .html file that runs directly on file:// or any web server.

function stripExports(src) {
  return String(src)
    .replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '')
    .replace(/<\/script>/gi, '<\\/script>');
}

function escapeHtml(s) {
  return String(s || 'Kiki App')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(s) {
  return String(s || 'kiki-app')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'kiki-app';
}

export async function buildStandaloneHtml(code, title = 'Kiki App', assetOrigin = '') {
  const origin = assetOrigin || (typeof location !== 'undefined' && /^https?:/i.test(location.origin) ? location.origin : '');
  const [basicSrc, audioSrc, runtimeSrc] = await Promise.all([
    fetch('/basic.js').then((r) => { if (!r.ok) throw new Error('basic.js nicht geladen'); return r.text(); }),
    fetch('/code-audio.js').then((r) => { if (!r.ok) throw new Error('code-audio.js nicht geladen'); return r.text(); }),
    fetch('/kiki-player-runtime.js').then((r) => { if (!r.ok) throw new Error('kiki-player-runtime.js nicht geladen'); return r.text(); }),
  ]);

  const safeTitle = escapeHtml(title);
  const codeJson = JSON.stringify(String(code || '')).replace(/<\/script>/gi, '<\\/script>');
  const originJson = JSON.stringify(origin);

  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<title>${safeTitle}</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #09142b; color: #f8fafc; overflow: hidden; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
  .stage { position: relative; width: 100vw; height: 100vh; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at 50% 40%, #102a63 0%, #09142b 80%); }
  #playCanvas { width: min(100vw, calc(100vh * 100 / 62)); height: min(100vh, calc(100vw * 62 / 100)); display: block; touch-action: none; border-radius: 10px; box-shadow: 0 18px 60px rgba(0,0,0,0.55); background: #0b1020; }
  #uiLayer { position: absolute; inset: 0; pointer-events: none; }
  #uiLayer > * { pointer-events: auto; }
  .hud { position: fixed; top: 10px; right: 12px; z-index: 30; display: flex; gap: 6px; background: rgba(9, 20, 43, 0.78); padding: 5px 8px; border-radius: 999px; border: 1px solid rgba(148, 163, 184, 0.28); }
  .hud button { border: 0; background: rgba(30, 58, 138, 0.8); color: #f8fafc; font-weight: 700; font-size: 12px; padding: 5px 10px; border-radius: 999px; cursor: pointer; }
  .hud button:hover { background: #2563eb; }
</style>
</head>
<body>
<div class="stage">
  <canvas id="playCanvas"></canvas>
  <div id="uiLayer"></div>
</div>
<div class="hud">
  <button id="btnRestart" title="Neu starten">↻</button>
  <button id="btnMute" title="Ton an/aus">🔊</button>
  <button id="btnFs" title="Vollbild">⛶</button>
</div>
<script>
(function() {
  const __KIKI_BASIC__ = (function() {
${stripExports(basicSrc)}
    return { runBasic, validateBasic };
  })();

  const __KIKI_AUDIO__ = (function() {
${stripExports(audioSrc)}
    return { createAudioEngine };
  })();

  const __KIKI_RUNTIME__ = (function() {
${stripExports(runtimeSrc)}
    return { createKikiPlayerRuntime };
  })();

  const APP_CODE = ${codeJson};
  const ASSET_BASE = ${originJson};
  const canvas = document.getElementById('playCanvas');
  const uiLayer = document.getElementById('uiLayer');
  const audioEngine = __KIKI_AUDIO__.createAudioEngine();
  let muted = false;
  let runtime = null;

  function launch() {
    if (runtime) runtime.destroy();
    runtime = __KIKI_RUNTIME__.createKikiPlayerRuntime({
      canvas,
      uiLayer,
      audioEngine,
      assetBase: ASSET_BASE,
      onError: (err) => console.error('[Kiki Standalone]', err),
    });
    runtime.run(APP_CODE, __KIKI_BASIC__.runBasic);
  }

  document.getElementById('btnRestart').addEventListener('click', launch);
  document.getElementById('btnMute').addEventListener('click', (e) => {
    muted = !muted;
    audioEngine.setVolume(muted ? 0 : 80);
    audioEngine.setSfxVolume(muted ? 0 : 85);
    e.currentTarget.textContent = muted ? '🔇' : '🔊';
  });
  document.getElementById('btnFs').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  });

  launch();
})();
</script>
</body>
</html>`;
}

export async function exportStandaloneHtml(code, title = 'Kiki App') {
  const html = await buildStandaloneHtml(code, title);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${slugify(title)}-standalone.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return html.length;
}

// Lightweight zero-IDE standalone runtime for Kiki BASIC apps.
// Used by /play.html AND bundled into 1-click exported standalone HTML apps.

export function createKikiPlayerRuntime({
  canvas,
  uiLayer,
  audioEngine,
  assetBase = '',
  onOutput = () => {},
  onError = () => {},
  onStop = () => {},
}) {
  const ctx = canvas.getContext('2d');
  let world = { xmin: 0, xmax: 100, ymin: 0, ymax: 62, showAxes: false, axisMode: 'none' };
  let bgColor = '#0b1020';
  let bgImageUrl = '';
  const imgCache = new Map();

  let lines = [];
  let circles = [];
  let shapes = [];
  let texts = [];
  let deferRender = false;
  let stopped = false;

  const state = {
    wx: 0, wy: 0, heading: 0, penDown: true, color: '#ffffff', width: 2,
    dashed: false, filled: false, visible: true,
  };

  // Mouse & touch state (with 95ms click latch so short taps never miss a frame)
  let mouseX = 50, mouseY = 31, mouseDown = false, clickLatchUntil = 0;
  const downKeys = new Set();
  let lastKey = '';

  function resolveUrl(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    if (/^(https?:|data:|blob:)/i.test(s)) return s;
    if (assetBase && s.startsWith('/')) return assetBase.replace(/\/$/, '') + s;
    return s;
  }

  function getImg(url) {
    const full = resolveUrl(url);
    if (!full) return null;
    let img = imgCache.get(full);
    if (!img) {
      img = new Image();
      img.onload = () => { if (!deferRender) render(); };
      img.src = full;
      imgCache.set(full, img);
    }
    return img;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width * dpr));
    const h = Math.max(200, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      render();
    }
  }

  function toCX(x) {
    return ((x - world.xmin) / (world.xmax - world.xmin || 1)) * canvas.width;
  }
  function toCY(y) {
    return (1 - (y - world.ymin) / (world.ymax - world.ymin || 1)) * canvas.height;
  }
  function sx(dx) {
    return (dx / (world.xmax - world.xmin || 1)) * canvas.width;
  }
  function sy(dy) {
    return (dy / (world.ymax - world.ymin || 1)) * canvas.height;
  }
  function clientToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(1, rect.width);
    const ny = (clientY - rect.top) / Math.max(1, rect.height);
    mouseX = world.xmin + nx * (world.xmax - world.xmin);
    mouseY = world.ymax - ny * (world.ymax - world.ymin);
  }

  function isDarkHex(col) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(col || '').trim());
    if (!m) return false;
    let hex = m[1];
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 115;
  }

  function render() {
    if (!ctx || canvas.width === 0 || canvas.height === 0) return;
    ctx.save();
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (bgImageUrl) {
      const bg = getImg(bgImageUrl);
      if (bg && bg.complete && bg.naturalWidth > 0) {
        const cw = canvas.width, ch = canvas.height;
        const scale = Math.min(cw / bg.naturalWidth, ch / bg.naturalHeight);
        const w = bg.naturalWidth * scale, h = bg.naturalHeight * scale;
        ctx.drawImage(bg, (cw - w) / 2, (ch - h) / 2, w, h);
      }
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Lines & arrows
    for (const s of lines) {
      const x1 = toCX(s.x1), y1 = toCY(s.y1), x2 = toCX(s.x2), y2 = toCY(s.y2);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1, (s.width || 2) * dpr);
      ctx.lineCap = 'round';
      ctx.setLineDash(s.dashed ? [8 * dpr, 6 * dpr] : []);
      ctx.stroke();
      if (s.arrow) {
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const head = Math.max(9 * dpr, (s.width || 2) * 3.2 * dpr);
        ctx.setLineDash([]);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6), y2 - head * Math.sin(ang - Math.PI / 6));
        ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6), y2 - head * Math.sin(ang + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.setLineDash([]);

    // Circles
    for (const c of circles) {
      ctx.beginPath();
      ctx.ellipse(toCX(c.x), toCY(c.y), Math.abs(sx(c.r)), Math.abs(sy(c.r)), 0, 0, Math.PI * 2);
      if (c.filled) {
        ctx.fillStyle = c.color;
        ctx.fill();
      } else {
        ctx.strokeStyle = c.color;
        ctx.lineWidth = Math.max(1, (c.width || 2) * dpr);
        ctx.setLineDash(c.dashed ? [8 * dpr, 6 * dpr] : []);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Shapes & sprites
    for (const sh of shapes) {
      if (sh.kind === 'image') {
        const img = getImg(sh.url);
        if (img && img.complete && img.naturalWidth > 0) {
          const cx = toCX(sh.x), cy = toCY(sh.y);
          const sc = Math.min(Math.abs(sx(1)), Math.abs(sy(1)));
          const hPx = Math.max(4, Math.abs(sh.size) * sc);
          const wPx = hPx * (img.naturalWidth / Math.max(1, img.naturalHeight));
          ctx.save();
          if (sh.alpha < 1) ctx.globalAlpha = Math.max(0, Math.min(1, sh.alpha));
          ctx.translate(cx, cy);
          if (sh.angle) ctx.rotate((sh.angle * Math.PI) / 180);
          if (sh.size < 0) ctx.scale(-1, 1);
          ctx.drawImage(img, -wPx / 2, -hPx / 2, wPx, hPx);
          ctx.restore();
        }
        continue;
      }
      ctx.beginPath();
      if (sh.kind === 'rect') {
        ctx.rect(toCX(sh.x), toCY(sh.y), sx(sh.w), -sy(sh.h));
      } else if (sh.kind === 'ellipse') {
        ctx.ellipse(toCX(sh.x), toCY(sh.y), Math.abs(sx(sh.rx)), Math.abs(sy(sh.ry)), 0, 0, Math.PI * 2);
      } else if (sh.kind === 'triangle') {
        ctx.moveTo(toCX(sh.x1), toCY(sh.y1));
        ctx.lineTo(toCX(sh.x2), toCY(sh.y2));
        ctx.lineTo(toCX(sh.x3), toCY(sh.y3));
        ctx.closePath();
      }
      if (sh.filled) {
        ctx.fillStyle = sh.color;
        ctx.fill();
      } else {
        ctx.strokeStyle = sh.color;
        ctx.lineWidth = Math.max(1, (sh.width || 2) * dpr);
        ctx.setLineDash(sh.dashed ? [8 * dpr, 6 * dpr] : []);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Texts with crisp comic outline on bright colors
    const fontPx = Math.max(13, Math.round(Math.min(canvas.width / 54, canvas.height / 32)));
    ctx.font = `800 ${fontPx}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textBaseline = 'middle';
    for (const t of texts) {
      const tx = toCX(t.x), ty = toCY(t.y);
      if (!isDarkHex(t.color)) {
        ctx.lineWidth = Math.max(3, Math.round(fontPx * 0.22));
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(9, 20, 43, 0.92)';
        ctx.strokeText(t.text, tx, ty);
      }
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, tx, ty);
    }
    ctx.restore();
  }

  function normalizeKey(e) {
    const k = String(e.key || '').toLowerCase();
    if (k === 'arrowleft') return 'left';
    if (k === 'arrowright') return 'right';
    if (k === 'arrowup') return 'up';
    if (k === 'arrowdown') return 'down';
    if (k === ' ') return 'space';
    return k;
  }

  const onPointerMove = (e) => clientToWorld(e.clientX, e.clientY);
  const onPointerDown = (e) => {
    clientToWorld(e.clientX, e.clientY);
    mouseDown = true;
    clickLatchUntil = performance.now() + 95;
  };
  const onPointerUp = () => { mouseDown = false; };
  const onKeyDown = (e) => {
    const k = normalizeKey(e);
    if (['left', 'right', 'up', 'down', 'space'].includes(k)) e.preventDefault();
    downKeys.add(k);
    lastKey = k;
  };
  const onKeyUp = (e) => downKeys.delete(normalizeKey(e));

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', resize);
  resize();

  // Simple Form UI support (for Adventure / UI BASIC apps)
  const uiControls = new Map();
  let clickQueue = [];
  const uiApi = {
    isKeyDown: (k) => downKeys.has(String(k || '').toLowerCase()),
    getLastKey: () => lastKey,
    clear: () => {
      uiControls.clear();
      if (uiLayer) uiLayer.innerHTML = '';
    },
    addControl(kind, name, text, x, y, w, h) {
      if (!uiLayer) return;
      const key = String(name || '').toLowerCase();
      let el = uiControls.get(key);
      if (el) el.remove();
      if (kind === 'button') {
        el = document.createElement('button');
        el.textContent = text;
        el.style.cssText = 'position:absolute;cursor:pointer;font-weight:700;border-radius:10px;border:2px solid #09142b;background:#facc15;color:#09142b;padding:4px 10px;';
        el.addEventListener('click', () => clickQueue.push(key));
      } else {
        el = document.createElement('div');
        el.textContent = text;
        el.style.cssText = 'position:absolute;font-weight:700;color:#fff;background:rgba(9,20,43,0.78);padding:4px 10px;border-radius:8px;';
      }
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      if (w) el.style.width = `${w}px`;
      if (h) el.style.height = `${h}px`;
      uiLayer.appendChild(el);
      uiControls.set(key, el);
    },
    setText(name, val) {
      const el = uiControls.get(String(name || '').toLowerCase());
      if (el) el.textContent = String(val ?? '');
    },
    getText(name) {
      const el = uiControls.get(String(name || '').toLowerCase());
      return el ? (el.value ?? el.textContent ?? '') : '';
    },
    wasClicked(name) {
      const key = String(name || '').toLowerCase();
      const idx = clickQueue.indexOf(key);
      if (idx >= 0) { clickQueue.splice(idx, 1); return true; }
      return false;
    },
  };

  const turtle = {
    clear() {
      lines = []; circles = []; shapes = []; texts = [];
      if (!deferRender) render();
    },
    reset() {
      this.clear();
      bgImageUrl = '';
    },
    drawAxis(xmin, xmax, ymin, ymax, axisMode = 'none') {
      world = { xmin, xmax, ymin, ymax, showAxes: axisMode !== 'none', axisMode };
      if (!deferRender) render();
    },
    color(c) { state.color = String(c || '#ffffff'); },
    setColor(c) { this.color(c); },
    penWidth(w) { state.width = Math.max(0.5, Number(w) || 2); },
    setPenWidth(w) { this.penWidth(w); },
    setDashed(d) { state.dashed = Boolean(d); },
    setLineStyle(s) { state.dashed = s === 'dashed'; },
    fill(f) { state.filled = Boolean(f); },
    setFill(f) { this.fill(f); },
    bgColor(c) { bgColor = String(c || '#0b1020'); if (!deferRender) render(); },
    setBgColor(c) { this.bgColor(c); },
    bgImage(u) { bgImageUrl = String(u || '').trim(); if (bgImageUrl) getImg(bgImageUrl); if (!deferRender) render(); },
    setBgImage(u) { this.bgImage(u); },
    hideTurtle() { state.visible = false; },
    showTurtle() { state.visible = true; },
    hide() { state.visible = false; },
    show() { state.visible = true; },
    pause() { render(); },
    penUp() { state.penDown = false; },
    penDown() { state.penDown = true; },
    moveTo(x, y) { state.wx = x; state.wy = y; },
    line(x1, y1, x2, y2) {
      lines.push({ x1, y1, x2, y2, color: state.color, width: state.width, dashed: state.dashed });
      if (!deferRender) render();
    },
    arrow(x1, y1, x2, y2) {
      lines.push({ x1, y1, x2, y2, color: state.color, width: state.width, dashed: state.dashed, arrow: true });
      if (!deferRender) render();
    },
    circle(x, y, r) {
      circles.push({ x, y, r, color: state.color, width: state.width, dashed: state.dashed, filled: state.filled });
      if (!deferRender) render();
    },
    rect(x, y, w, h) {
      shapes.push({ kind: 'rect', x, y, w, h, color: state.color, width: state.width, dashed: state.dashed, filled: state.filled });
      if (!deferRender) render();
    },
    ellipse(x, y, rx, ry) {
      shapes.push({ kind: 'ellipse', x, y, rx, ry, color: state.color, width: state.width, dashed: state.dashed, filled: state.filled });
      if (!deferRender) render();
    },
    triangle(x1, y1, x2, y2, x3, y3) {
      shapes.push({ kind: 'triangle', x1, y1, x2, y2, x3, y3, color: state.color, width: state.width, dashed: state.dashed, filled: state.filled });
      if (!deferRender) render();
    },
    drawImage(url, x, y, size, angle = 0, alpha = 1) {
      if (!url) return;
      getImg(url);
      shapes.push({ kind: 'image', url: String(url), x, y, size: Number(size) || 10, angle: Number(angle) || 0, alpha: Number(alpha) });
      if (!deferRender) render();
    },
    text(txt, x, y) {
      texts.push({ text: String(txt ?? ''), x, y, color: state.color });
      if (!deferRender) render();
    },
    playSfx(name) { audioEngine?.playSfx?.(name); },
    playMml(mml, loop) { audioEngine?.playMml?.(mml, loop); },
    tone(freq, ms) { audioEngine?.tone?.(freq, ms); },
    beep() { audioEngine?.tone?.(880, 120); },
    stopMusic() { audioEngine?.stop?.(); },
    setMusicVol(v) { audioEngine?.setVolume?.(v); },
    setSfxVol(v) { audioEngine?.setSfxVolume?.(v); },
    say(text) {
      try {
        if ('speechSynthesis' in window) {
          const u = new SpeechSynthesisUtterance(String(text || ''));
          u.lang = 'de-DE';
          window.speechSynthesis.speak(u);
        }
      } catch {}
    },
    saveData(key, value) {
      try { localStorage.setItem('kiki-basic-data:' + String(key), String(value ?? '')); } catch {}
    },
    loadData(key) {
      try { return localStorage.getItem('kiki-basic-data:' + String(key)) ?? ''; } catch { return ''; }
    },
    saveFile(filename, content) {
      const blob = new Blob([String(content ?? '')], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = String(filename || 'datei.txt');
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    },
    loadFile() {
      return new Promise((resolve) => {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.txt,.map,.csv,.json';
        inp.onchange = () => {
          const f = inp.files?.[0];
          if (!f) return resolve('');
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ''));
          r.onerror = () => resolve('');
          r.readAsText(f);
        };
        inp.click();
      });
    },
    flush() {
      render();
    },
  };

  async function run(code, runBasicFn) {
    stopped = false;
    deferRender = true;
    let session = null;
    try {
      const res = runBasicFn(code, {
        turtle,
        ui: uiApi,
        getMouse: () => ({ x: mouseX, y: mouseY, btn: (mouseDown || performance.now() < clickLatchUntil) ? 1 : 0 }),
        onPrint: onOutput,
        ask: (msg) => (typeof window !== 'undefined' && window.prompt ? window.prompt(msg, '') : ''),
        maxSteps: 200000,
        maxOutput: 20000,
        debug: true,
      });
      session = res?.debug;
      if (!session) return;
      let snap = session.snapshot();
      while (!stopped) {
        const burstStart = performance.now();
        deferRender = true;
        while (!stopped && !snap.done && !snap.error && !snap.pauseMs && !snap.waitingKey && !snap.waitingFile && performance.now() - burstStart < 14) {
          snap = session.step();
        }
        deferRender = false;
        if (snap.error) {
          render();
          throw snap.error;
        }
        if (snap.done) {
          render();
          break;
        }
        if (snap.waitingFile) {
          render();
          const fileText = await turtle.loadFile();
          if (stopped) break;
          session.supplyFile?.(fileText);
          snap = session.snapshot();
          continue;
        }
        if (snap.waitingKey) {
          render();
          const pressed = await new Promise((resolve) => {
            const h = (e) => {
              window.removeEventListener('keydown', h);
              resolve(normalizeKey(e));
            };
            window.addEventListener('keydown', h);
          });
          if (stopped) break;
          session.supplyKey?.(pressed);
          snap = session.snapshot();
          continue;
        }
        if (snap.pauseMs > 0) {
          render();
          await new Promise((r) => setTimeout(r, snap.pauseMs));
        } else {
          await new Promise((r) => setTimeout(r, 0));
        }
        if (stopped) break;
        snap = session.step();
      }
      if (session && !snap.done) session.stop?.();
    } catch (err) {
      if (!stopped) onError(err);
    } finally {
      deferRender = false;
      render();
      onStop();
    }
  }

  function stop() {
    stopped = true;
    audioEngine?.stop?.();
  }

  function destroy() {
    stop();
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', resize);
  }

  return { run, stop, destroy, resize, render };
}

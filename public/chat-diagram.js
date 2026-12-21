/* --- Interactive inline 3D diagram preview inside chat bubbles --- */
import { runBasic, COLORS } from '/basic.js';
import { createRenderer3D } from '/code-renderer-3d.js';

const HAS_3D_RE = /\b(DRAWAXIS3D|BOX3D|CONE3D|CYLINDER3D|SPHERE3D|PYRAMID3D|TORUS3D|LINE3D|ARROW3D|TEXT3D)\b/i;

export function has3dCommands(code) {
  return HAS_3D_RE.test(String(code || ''));
}

function niceStep(span, targetTicks = 6) {
  const rough = Math.max(1e-6, span / Math.max(1, targetTicks));
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const frac = rough / pow;
  const mult = frac <= 1.5 ? 1 : frac <= 3.5 ? 2 : frac <= 7.5 ? 5 : 10;
  return mult * pow;
}

function formatTick(v) {
  const r = Math.round(v * 100) / 100;
  return Math.abs(r) < 1e-6 ? '0' : String(r);
}

function resolveColor(val) {
  const key = String(val || '').trim().toLowerCase();
  if (COLORS[key]) return COLORS[key];
  return String(val || '#2c2a28');
}

export function mountChat3dPreview(pre, code) {
  if (!has3dCommands(code) || pre.dataset.has3d) return false;
  pre.dataset.has3d = '1';

  const W = 520;
  const H = 340;
  const card = document.createElement('div');
  card.className = 'chat-3d-card';

  const canvasWrap = document.createElement('div');
  canvasWrap.className = 'chat-3d-wrap';

  const canvas = document.createElement('canvas');
  canvas.className = 'chat-3d-canvas';
  canvas.setAttribute('aria-label', 'Interaktive 3D-Zeichnung (ziehen zum Drehen)');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const legendEl = document.createElement('div');
  legendEl.className = 'chat-3d-legend';
  legendEl.hidden = true;

  const hintEl = document.createElement('span');
  hintEl.className = 'chat-3d-hint';
  hintEl.textContent = 'Ziehen = drehen';

  canvasWrap.append(canvas, legendEl, hintEl);

  const bar = document.createElement('div');
  bar.className = 'chat-3d-bar';
  const zoomOutBtn = document.createElement('button');
  zoomOutBtn.type = 'button';
  zoomOutBtn.textContent = '−';
  zoomOutBtn.title = 'Herauszoomen';
  const zoomInBtn = document.createElement('button');
  zoomInBtn.type = 'button';
  zoomInBtn.textContent = '+';
  zoomInBtn.title = 'Heranzoomen';
  const fitBtn = document.createElement('button');
  fitBtn.type = 'button';
  fitBtn.textContent = '⊡ Fit';
  fitBtn.title = 'Objekt optimal einpassen';
  const solidBtn = document.createElement('button');
  solidBtn.type = 'button';
  solidBtn.textContent = 'Massiv';
  solidBtn.setAttribute('aria-pressed', 'false');
  const perspBtn = document.createElement('button');
  perspBtn.type = 'button';
  perspBtn.textContent = 'Persp.';
  perspBtn.setAttribute('aria-pressed', 'false');
  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.textContent = '↺ Ansicht';
  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'primary';
  openBtn.textContent = '▶ Im Programmierer öffnen';
  openBtn.onclick = () => {
    try { localStorage.setItem('ks_basic_program', code); } catch {}
    location.href = '/programmieren';
  };
  bar.append(zoomOutBtn, zoomInBtn, fitBtn, solidBtn, perspBtn, resetBtn, openBtn);

  card.append(canvasWrap, bar);

  const texts = [];
  const state = { color: '#2c2a28', width: 2.2, dashed: false, filled: false };
  let viewZoom = 1;
  const renderer = createRenderer3D({
    getCtx: () => ctx,
    getSize: () => ({ W, H }),
    getView: () => ({ viewZoom, viewPanX: 0, viewPanY: 0 }),
    getStrokeScale: () => 1,
    niceStep,
    formatTick,
    getTexts: () => texts,
  });

  const turtle = {
    drawAxis3D(xmin, xmax, ymin, ymax, zmin, zmax) {
      renderer.setAxis({ xmin, xmax, ymin, ymax, zmin, zmax });
    },
    line3D(x1, y1, z1, x2, y2, z2) {
      renderer.addItem({ kind: 'line', x1, y1, z1, x2, y2, z2, color: state.color, width: state.width, dashed: state.dashed });
    },
    arrow3D(x1, y1, z1, x2, y2, z2) {
      renderer.addItem({ kind: 'arrow', x1, y1, z1, x2, y2, z2, color: state.color, width: state.width, dashed: state.dashed });
    },
    point3D(x, y, z) {
      renderer.addItem({ kind: 'point', x, y, z, color: state.color, width: state.width });
    },
    text3D(text, x, y, z) {
      renderer.addItem({ kind: 'text', text: String(text), x, y, z, color: state.color });
    },
    box3D(x, y, z, dx, dy, dz) {
      renderer.addItem({ kind: 'box', x, y, z, dx, dy, dz, color: state.color, width: state.width, dashed: state.dashed, filled: state.filled });
    },
    cone3D(x, y, z, r, h) {
      renderer.addItem({ kind: 'cone', x, y, z, r, h, color: state.color, width: state.width, dashed: state.dashed, filled: state.filled });
    },
    cylinder3D(x, y, z, r, h) {
      renderer.addItem({ kind: 'cylinder', x, y, z, r, h, color: state.color, width: state.width, dashed: state.dashed, filled: state.filled });
    },
    sphere3D(x, y, z, r) {
      renderer.addItem({ kind: 'sphere', x, y, z, r, color: state.color, width: state.width, dashed: state.dashed, filled: state.filled });
    },
    pyramid3D(x, y, z, b, h) {
      renderer.addItem({ kind: 'pyramid', x, y, z, b, h, color: state.color, width: state.width, dashed: state.dashed, filled: state.filled });
    },
    torus3D(x, y, z, R, r) {
      renderer.addItem({ kind: 'torus', x, y, z, R, r, color: state.color, width: state.width, dashed: state.dashed, filled: state.filled });
    },
    camera3D(yaw, pitch) {
      renderer.setCamera(yaw, pitch);
    },
    setColor(c) {
      state.color = resolveColor(c);
    },
    setWidth(w) {
      const n = Number(w);
      if (Number.isFinite(n) && n > 0) state.width = n;
    },
    setFilled(f) {
      state.filled = Boolean(f);
    },
    setDashed(d) {
      state.dashed = Boolean(d);
    },
    legend(txt) {
      texts.push({ text: String(txt), x: 0, y: 0, color: state.color, isLegend: true });
    },
    clear() {
      texts.length = 0;
      renderer.reset();
    },
  };

  try {
    runBasic(code, {
      turtle,
      onPrint: () => {},
      onClear: () => {},
      ask: () => '',
      maxSteps: 100000,
      maxOutput: 2000,
    });
  } catch {
    return false;
  }

  if (!renderer.isActive()) return false;

  // Automatically zoom/frame the 3D scene around the actual bodies & TEXT3D labels
  renderer.fitToContent(1.38);

  const paint = () => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#fffdf9';
    ctx.fillRect(0, 0, W, H);
    renderer.render();
  };

  if (texts.length) {
    legendEl.innerHTML = '';
    for (const t of texts) {
      const row = document.createElement('div');
      row.style.color = t.color || '#2c2a28';
      row.textContent = t.text;
      legendEl.append(row);
    }
    legendEl.hidden = false;
  }

  paint();

  // Interactive drag rotation right inside the chat bubble
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const cam = renderer.getCamera();
    drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch };
    canvas.setPointerCapture?.(e.pointerId);
    canvas.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    renderer.setCamera(drag.yaw + (e.clientX - drag.x) * 0.45, drag.pitch + (e.clientY - drag.y) * 0.35);
    paint();
  });
  const endDrag = (e) => {
    if (!drag) return;
    drag = null;
    canvas.classList.remove('is-dragging');
    try { canvas.releasePointerCapture?.(e.pointerId); } catch {}
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  zoomOutBtn.onclick = () => {
    viewZoom = Math.max(0.4, viewZoom * 0.8);
    paint();
  };
  zoomInBtn.onclick = () => {
    viewZoom = Math.min(4, viewZoom * 1.25);
    paint();
  };
  fitBtn.onclick = () => {
    viewZoom = 1;
    renderer.fitToContent(1.38);
    paint();
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!e.shiftKey && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      viewZoom = Math.max(0.4, Math.min(4, viewZoom * (e.deltaY < 0 ? 1.15 : 0.87)));
      paint();
    },
    { passive: false }
  );
  solidBtn.onclick = () => {
    solidBtn.setAttribute('aria-pressed', renderer.toggleSolid() ? 'true' : 'false');
    paint();
  };
  perspBtn.onclick = () => {
    perspBtn.setAttribute('aria-pressed', renderer.togglePerspective() ? 'true' : 'false');
    paint();
  };
  resetBtn.onclick = () => {
    viewZoom = 1;
    renderer.resetCamera();
    renderer.fitToContent(1.38);
    paint();
  };

  pre.before(card);
  return true;
}

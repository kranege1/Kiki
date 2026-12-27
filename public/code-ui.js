/**
 * Canvas UI controls (BUTTON, TEXTBOX), Keyboard input (LASTKEY, KEYDOWN, WAITKEY),
 * VB6-style bottom-right Designer panel (Toolbox + Properties), and live Design↔Run separation.
 */

function normKeyName(k) {
  const s = String(k || '').toLowerCase();
  if (s === 'space' || s === 'spacebar' || s === 'leertaste') return ' ';
  if (s === 'enter' || s === 'return') return 'enter';
  if (s === 'esc') return 'escape';
  if (s === 'left' || s === 'links') return 'arrowleft';
  if (s === 'right' || s === 'rechts') return 'arrowright';
  if (s === 'up' || s === 'oben' || s === 'hoch') return 'arrowup';
  if (s === 'down' || s === 'unten' || s === 'runter') return 'arrowdown';
  return s;
}

function roundNice(n) {
  if (!Number.isFinite(n)) return 0;
  return Math.abs(n) >= 20 ? Math.round(n) : Math.round(n * 10) / 10;
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizeId(raw) {
  return String(raw || '')
    .replace(/"/g, '')
    .replace(/[^\wÄÖÜäöüß-]/g, '')
    .trim() || 'ctrl1';
}

function formatBasicControlLine(ctrl) {
  const id = sanitizeId(ctrl.id);
  const x = ctrl.anchor === 'axis' ? roundNice(ctrl.x) : Math.round(ctrl.x);
  const y = ctrl.anchor === 'axis' ? roundNice(ctrl.y) : Math.round(ctrl.y);
  const anchorConst = ctrl.anchor === 'axis' ? 'vbAxis' : 'vbCanvas';
  const w = Number(ctrl.w) > 0 ? roundNice(Number(ctrl.w)) : 0;
  const h = Number(ctrl.h) > 0 ? roundNice(Number(ctrl.h)) : 0;
  if (ctrl.kind === 'button') {
    const label = String(ctrl.label || 'Button').replace(/"/g, '');
    if (w || h) return `BUTTON "${id}", "${label}", ${x}, ${y}, ${w}, ${h}, ${anchorConst}`;
    return `BUTTON "${id}", "${label}", ${x}, ${y}, ${anchorConst}`;
  }
  const init = ctrl.value ? String(ctrl.value).replace(/"/g, '') : '';
  if (init) return `TEXTBOX "${id}", ${x}, ${y}, ${w}, ${h}, "${init}", ${anchorConst}`;
  if (w || h) return `TEXTBOX "${id}", ${x}, ${y}, ${w}, ${h}, ${anchorConst}`;
  return `TEXTBOX "${id}", ${x}, ${y}, ${anchorConst}`;
}

/** Splits comma-separated BASIC arguments outside quotes. */
function splitSimpleArgs(str) {
  const out = [];
  let cur = '';
  let inStr = false;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c === '"') {
      if (inStr && str[i + 1] === '"') { cur += '"'; i++; continue; }
      inStr = !inStr;
      cur += c;
    } else if (c === ',' && !inStr) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function unquote(tok) {
  const m = String(tok || '').match(/^"([\s\S]*)"$/);
  return m ? m[1] : null;
}

function parseNumLiteral(tok) {
  if (tok === undefined) return NaN;
  const n = Number(tok);
  return Number.isFinite(n) ? n : NaN;
}

function parseAnchorLiteral(tok) {
  const up = String(tok || '').trim().toUpperCase();
  if (up === 'VBAXIS') return 'axis';
  if (up === 'VBCANVAS') return 'canvas';
  return null;
}

/**
 * Parses literal BUTTON / TEXTBOX declarations from BASIC source for live Design-mode preview.
 */
function parseColorCss(val) {
  const raw = String(val ?? '').trim().toLowerCase();
  const map = {
    rot: '#e53935', red: '#e53935',
    orange: '#fb8c00',
    gelb: '#fdd835', yellow: '#fdd835',
    gruen: '#43a047', grün: '#43a047', green: '#43a047',
    blau: '#1e88e5', blue: '#1e88e5',
    lila: '#8e24aa', purple: '#8e24aa',
    braun: '#6d4c41', brown: '#6d4c41',
    schwarz: '#1e1c1a', black: '#1e1c1a',
    weiss: '#ffffff', weiß: '#ffffff', white: '#ffffff',
  };
  if (raw.startsWith('#') || raw.startsWith('rgb')) return raw;
  return map[raw] || raw;
}

export function parseControlsFromCode(source) {
  return splitFormLayout(source).controls;
}

const FORM_START_RE = /^\s*'\s*===\s*FORM_LAYOUT\s*===\s*$/i;
const FORM_END_RE = /^\s*'\s*===\s*END_FORM_LAYOUT\s*===\s*$/i;
const FORM_STORAGE_KEY = 'ks_basic_form';

/**
 * Splits a BASIC source into hidden Form-Designer control specs (`BUTTON`/`TEXTBOX`)
 * and clean user logic code (just like VB6 .frm / WinForms .Designer.vb).
 */
export function splitFormLayout(source) {
  const controls = [];
  const keptLines = [];
  const lines = String(source || '').replace(/\r/g, '').split('\n');
  let inFormBlock = false;

  for (const raw of lines) {
    if (FORM_START_RE.test(raw)) {
      inFormBlock = true;
      continue;
    }
    if (FORM_END_RE.test(raw)) {
      inFormBlock = false;
      continue;
    }

    // Strip comment outside quotes
    let line = '';
    let inStr = false;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (c === '"') {
        if (inStr && raw[i + 1] === '"') { line += '""'; i++; continue; }
        inStr = !inStr;
      } else if (!inStr && c === "'") break;
      line += c;
    }

    const m = line.match(/^\s*(?:\d+\s+)?(BUTTON|TEXTBOX)\s+(.+)$/i);
    if (m) {
      const kw = m[1].toUpperCase();
      const args = splitSimpleArgs(m[2]);
      let spec = null;

      if (kw === 'BUTTON' && args.length >= 4) {
        const id = unquote(args[0]);
        const label = unquote(args[1]);
        const x = parseNumLiteral(args[2]);
        const y = parseNumLiteral(args[3]);
        if (id !== null && label !== null && !Number.isNaN(x) && !Number.isNaN(y)) {
          let w = 0, h = 0, anchor = 'canvas';
          if (args.length === 5 && parseAnchorLiteral(args[4])) {
            anchor = parseAnchorLiteral(args[4]);
          } else {
            if (args[4] !== undefined && !Number.isNaN(parseNumLiteral(args[4]))) w = parseNumLiteral(args[4]);
            if (args[5] !== undefined && !Number.isNaN(parseNumLiteral(args[5]))) h = parseNumLiteral(args[5]);
            if (args[6] !== undefined && parseAnchorLiteral(args[6])) anchor = parseAnchorLiteral(args[6]);
          }
          spec = { kind: 'button', id, label, x, y, w, h, anchor };
        }
      } else if (kw === 'TEXTBOX' && args.length >= 3) {
        const id = unquote(args[0]);
        const x = parseNumLiteral(args[1]);
        const y = parseNumLiteral(args[2]);
        if (id !== null && !Number.isNaN(x) && !Number.isNaN(y)) {
          let w = 0, h = 0, value = '', anchor = 'canvas';
          if (args.length === 4 && parseAnchorLiteral(args[3])) {
            anchor = parseAnchorLiteral(args[3]);
          } else {
            if (args[3] !== undefined && !Number.isNaN(parseNumLiteral(args[3]))) w = parseNumLiteral(args[3]);
            if (args[4] !== undefined && !Number.isNaN(parseNumLiteral(args[4]))) h = parseNumLiteral(args[4]);
            if (args[5] !== undefined) {
              const maybeA = parseAnchorLiteral(args[5]);
              const maybeS = unquote(args[5]);
              if (maybeA && args[6] === undefined) anchor = maybeA;
              else if (maybeS !== null) value = maybeS;
            }
            if (args[6] !== undefined && parseAnchorLiteral(args[6])) anchor = parseAnchorLiteral(args[6]);
          }
          spec = { kind: 'textbox', id, value, x, y, w, h, anchor };
        }
      }

      if (spec) {
        controls.push(spec);
        continue; // hide literal control declarations from user code
      }
    }

    if (inFormBlock) continue;
    keptLines.push(raw);
  }

  // Trim stray leading blank lines left behind after extracting control lines
  while (keptLines.length && !keptLines[0].trim()) keptLines.shift();
  return { controls, userCode: keptLines.join('\n') };
}

export function serializeFormControls(ctrls) {
  if (!ctrls || !ctrls.length) return '';
  return [
    "' === FORM_LAYOUT ===",
    ...ctrls.map(formatBasicControlLine),
    "' === END_FORM_LAYOUT ===",
  ].join('\n');
}

export function createCanvasUI({
  canvas,
  canvasStage,
  uiLayer,
  uiPalette,
  outEl,
  designerPanel,
  tabOutput,
  tabDesigner,
  sideModeBadge,
  propsEls,
  layoutBarEls,
  editor,
  toCanvasX,
  toCanvasY,
  scaleX,
  scaleY,
  clientToWorld,
  getViewWorld,
  onSyncEditor,
  onFocusLine,
}) {
  const controls = new Map(); // lowercase id -> ctrl record
  const formSpecs = new Map(); // lowercase id -> persisted design-time spec (hidden from #code!)
  const clickedQueue = new Set();
  const pressedKeys = new Set();
  let lastKey = '';
  let waitKeyResolvers = [];
  let activeTab = 'output'; // 'output' | 'designer'
  let designerActive = false;
  let runtimeLocked = false;
  let defaultAnchor = 'canvas';
  let selectedKey = null;
  let dragState = null;
  let eventHandler = null;
  let suppressEditorSync = false;

  function toSpec(ctrl) {
    return ctrl.kind === 'button'
      ? { kind: 'button', id: ctrl.id, label: ctrl.label, x: ctrl.x, y: ctrl.y, w: ctrl.w, h: ctrl.h, anchor: ctrl.anchor }
      : { kind: 'textbox', id: ctrl.id, value: ctrl.value, x: ctrl.x, y: ctrl.y, w: ctrl.w, h: ctrl.h, anchor: ctrl.anchor };
  }

  function updateLayoutBar() {
    if (!layoutBarEls?.bar) return;
    const list = [...formSpecs.values()];
    layoutBarEls.bar.hidden = list.length === 0;
    if (layoutBarEls.count) {
      layoutBarEls.count.textContent = list.length === 1 ? '1 Element' : `${list.length} Elemente`;
    }
    if (layoutBarEls.preview) {
      layoutBarEls.preview.textContent = list.map(formatBasicControlLine).join('\n');
    }
  }

  function saveFormStorage() {
    try {
      const list = [...formSpecs.values()];
      if (list.length) localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(list));
      else localStorage.removeItem(FORM_STORAGE_KEY);
    } catch {}
    updateLayoutBar();
  }

  if (layoutBarEls?.toggle && layoutBarEls?.preview) {
    layoutBarEls.toggle.addEventListener('click', () => {
      const nextHidden = !layoutBarEls.preview.hidden;
      layoutBarEls.preview.hidden = nextHidden;
      layoutBarEls.toggle.textContent = nextHidden ? 'anzeigen' : 'ausblenden';
    });
  }

  function keyOf(id) {
    return String(id || '').trim().toLowerCase();
  }

  function isEditorOrFormFocus(target) {
    if (!target || typeof target.closest !== 'function') return false;
    if (target === editor) return true;
    if (target.closest('#aiPrompt, #saveName, #designerPanel, .admin-shell')) return true;
    const tag = String(target.tagName || '').toLowerCase();
    if (tag === 'textarea' || tag === 'select') return true;
    if (tag === 'input' && !target.closest('#canvasUiLayer')) return true;
    return false;
  }

  function setEventHandler(fn) {
    eventHandler = typeof fn === 'function' ? fn : null;
  }

  /* ----------------------- mode tabs (VB6) --------------------------- */

  function setTab(tab) {
    const next = tab === 'designer' && !runtimeLocked ? 'designer' : 'output';
    activeTab = next;
    designerActive = next === 'designer' && !runtimeLocked;
    if (tabOutput) tabOutput.setAttribute('aria-selected', next === 'output' ? 'true' : 'false');
    if (tabDesigner) tabDesigner.setAttribute('aria-selected', next === 'designer' ? 'true' : 'false');
    if (outEl) outEl.hidden = next !== 'output';
    if (designerPanel) designerPanel.hidden = next !== 'designer';
    if (uiLayer) {
      uiLayer.classList.toggle('is-designer', designerActive);
      uiLayer.classList.toggle('is-runtime', runtimeLocked);
    }
    if (designerActive) syncFromEditor();
    syncPositions();
    renderProps();
  }

  function setRuntimeLocked(locked) {
    runtimeLocked = Boolean(locked);
    if (tabDesigner) {
      tabDesigner.disabled = runtimeLocked;
      tabDesigner.title = runtimeLocked
        ? 'Laufzeitmodus aktiv (wie in VB6) – erst ⏹ Stop drücken, um die Form zu bearbeiten'
        : 'Form-Designer öffnen (Toolbox & Eigenschaften)';
    }
    if (sideModeBadge) {
      sideModeBadge.textContent = runtimeLocked ? 'Run' : 'Design';
      sideModeBadge.classList.toggle('is-run', runtimeLocked);
    }
    if (runtimeLocked) {
      selectedKey = null;
      setTab('output');
    } else if (uiLayer) {
      uiLayer.classList.remove('is-runtime');
      syncPositions();
      renderProps();
    }
  }

  /* --------------------------- keyboard API -------------------------- */

  function dispatchKeyToWaiters(keyName) {
    if (!waitKeyResolvers.length) return;
    const list = waitKeyResolvers;
    waitKeyResolvers = [];
    for (const resolve of list) resolve(keyName);
  }

  function cancelWaitKey() {
    if (!waitKeyResolvers.length) return;
    const list = waitKeyResolvers;
    waitKeyResolvers = [];
    for (const resolve of list) resolve(null);
  }

  function handleWindowKeyDown(e) {
    const insideCanvasTextbox = Boolean(e.target?.closest?.('#canvasUiLayer input'));
    if (insideCanvasTextbox) {
      if (e.key === 'Enter') {
        lastKey = 'Enter';
        dispatchKeyToWaiters('Enter');
        const wrap = e.target.closest?.('.canvas-ui-item');
        if (wrap?.dataset?.uiId) eventHandler?.('enter', wrap.dataset.uiId);
      }
      return;
    }
    if (isEditorOrFormFocus(e.target)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const k = String(e.key || '');
    if (!k) return;
    lastKey = k;
    pressedKeys.add(normKeyName(k));
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k) && waitKeyResolvers.length > 0) {
      e.preventDefault?.();
    }
    dispatchKeyToWaiters(k);
  }

  function handleWindowKeyUp(e) {
    pressedKeys.delete(normKeyName(e.key));
  }

  function handleWindowBlur() {
    pressedKeys.clear();
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleWindowKeyDown);
    window.addEventListener('keyup', handleWindowKeyUp);
    window.addEventListener('blur', handleWindowBlur);
  }

  /* ----------------------- control DOM rendering --------------------- */

  function selectControl(id) {
    selectedKey = id ? keyOf(id) : null;
    for (const [k, ctrl] of controls) {
      ctrl.el?.classList.toggle('is-selected', k === selectedKey && designerActive);
    }
    renderProps();
  }

  function jumpToEvent(ctrl) {
    if (!ctrl || !editor) return;
    const suffix = ctrl.kind === 'button' ? '_Click' : '_Change';
    const subName = `${ctrl.id}${suffix}`;
    const subRe = new RegExp(`^[ \\t]*SUB\\s+${escapeRegExp(subName)}\\b`, 'i');
    let lines = editor.value.split('\n');
    let subLineIdx = lines.findIndex((l) => subRe.test(l));

    if (subLineIdx === -1) {
      const stub =
        ctrl.kind === 'button'
          ? `\n\nSUB ${subName}()\n  \nEND SUB`
          : `\n\nSUB ${subName}()\n  \nEND SUB`;
      suppressEditorSync = true;
      editor.value = editor.value.replace(/\s*$/, '') + stub;
      suppressEditorSync = false;
      onSyncEditor?.();
      lines = editor.value.split('\n');
      subLineIdx = lines.findIndex((l) => subRe.test(l));
    }

    if (subLineIdx >= 0) {
      const bodyLineIdx = subLineIdx + 1;
      if (bodyLineIdx >= lines.length || /^\s*END\s+SUB\b/i.test(lines[bodyLineIdx] || '')) {
        lines.splice(bodyLineIdx, 0, '  ');
        suppressEditorSync = true;
        editor.value = lines.join('\n');
        suppressEditorSync = false;
        onSyncEditor?.();
      }
      onFocusLine?.(bodyLineIdx, { caretEnd: true });
    }
  }

  function createControlElement(ctrl) {
    if (!uiLayer || typeof document === 'undefined') return null;
    const wrap = document.createElement('div');
    wrap.className = `canvas-ui-item is-${ctrl.kind}`;
    wrap.dataset.uiId = ctrl.id;

    let main;
    if (ctrl.kind === 'button') {
      main = document.createElement('button');
      main.type = 'button';
      main.className = 'canvas-ui-btn';
      main.textContent = ctrl.label || 'Button';
      main.addEventListener('click', (e) => {
        if (designerActive) {
          e.preventDefault();
          return;
        }
        clickedQueue.add(keyOf(ctrl.id));
        eventHandler?.('click', ctrl.id);
      });
    } else {
      main = document.createElement('input');
      main.type = 'text';
      main.className = 'canvas-ui-input';
      main.value = ctrl.value || '';
      main.placeholder = ctrl.id;
      main.addEventListener('input', () => {
        ctrl.value = main.value;
        eventHandler?.('change', ctrl.id);
      });
    }

    const badge = document.createElement('span');
    badge.className = 'canvas-ui-namebadge';
    badge.textContent = ctrl.id;

    wrap.append(main, badge);

    wrap.addEventListener('dblclick', (e) => {
      if (!designerActive) return;
      e.preventDefault();
      e.stopPropagation();
      jumpToEvent(ctrl);
    });

    wrap.addEventListener('pointerdown', (e) => {
      if (!designerActive) return;
      e.preventDefault();
      e.stopPropagation();
      selectControl(ctrl.id);
      dragState = {
        ctrl,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: ctrl.x,
        startY: ctrl.y,
        moved: false,
        pointerId: e.pointerId,
      };
      wrap.classList.add('is-dragging');
      wrap.setPointerCapture?.(e.pointerId);
    });
    wrap.addEventListener('pointermove', (e) => {
      if (!dragState || dragState.ctrl !== ctrl) return;
      const cRect = canvas.getBoundingClientRect();
      if (!cRect.width || !cRect.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = canvas.width / dpr || cRect.width;
      const H = canvas.height / dpr || cRect.height;
      const dxPx = ((e.clientX - dragState.startClientX) / cRect.width) * W;
      const dyPx = ((e.clientY - dragState.startClientY) / cRect.height) * H;
      if (Math.abs(dxPx) > 2 || Math.abs(dyPx) > 2) dragState.moved = true;
      if (ctrl.anchor === 'axis') {
        const vw = getViewWorld();
        ctrl.x = roundNice(dragState.startX + (dxPx / W) * (vw.xmax - vw.xmin));
        ctrl.y = roundNice(dragState.startY - (dyPx / H) * (vw.ymax - vw.ymin));
      } else {
        // Subtle 10px snap in Design mode for neat VB6 alignment
        const nx = Math.round((dragState.startX + dxPx) / 2) * 2;
        const ny = Math.round((dragState.startY + dyPx) / 2) * 2;
        ctrl.x = Math.max(0, Math.min(Math.round(W - 60), nx));
        ctrl.y = Math.max(0, Math.min(Math.round(H - 30), ny));
      }
      positionOne(ctrl);
      if (selectedKey === keyOf(ctrl.id)) renderProps(true);
    });
    const finishDrag = (e) => {
      if (!dragState || dragState.ctrl !== ctrl) return;
      const moved = dragState.moved;
      wrap.classList.remove('is-dragging');
      try { wrap.releasePointerCapture?.(e.pointerId); } catch {}
      dragState = null;
      if (moved) upsertControlInEditor(ctrl);
    };
    wrap.addEventListener('pointerup', finishDrag);
    wrap.addEventListener('pointercancel', finishDrag);

    uiLayer.appendChild(wrap);
    ctrl.el = wrap;
    ctrl.mainEl = main;
    ctrl.badgeEl = badge;
    return wrap;
  }

  function positionOne(ctrl) {
    if (!ctrl.el || !canvas || !canvasStage) return;
    const vw = getViewWorld();
    const cRect = canvas.getBoundingClientRect();
    const sRect = canvasStage.getBoundingClientRect();
    if (!cRect.width || !cRect.height) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = canvas.width / dpr || cRect.width;
    const H = canvas.height / dpr || cRect.height;
    const offsetX = cRect.left - sRect.left;
    const offsetY = cRect.top - sRect.top;
    const sxPx = cRect.width / Math.max(1, W);
    const syPx = cRect.height / Math.max(1, H);

    const minW = ctrl.kind === 'button' ? 112 : 148;
    const minH = ctrl.kind === 'button' ? 36 : 34;

    if (ctrl.anchor === 'axis') {
      const cx = toCanvasX(ctrl.x, vw);
      const cy = toCanvasY(ctrl.y, vw);
      const pxLeft = offsetX + cx * sxPx;
      const pxTop = offsetY + cy * syPx;
      const rawW = ctrl.w ? Math.abs(scaleX(ctrl.w, vw)) * sxPx : 0;
      const rawH = ctrl.h ? Math.abs(scaleY(ctrl.h, vw)) * syPx : 0;
      const pxW = Math.max(minW, Math.min(340, rawW || minW));
      const pxH = Math.max(minH, Math.min(90, rawH || minH));
      ctrl.el.style.left = `${Math.round(pxLeft - pxW / 2)}px`;
      ctrl.el.style.top = `${Math.round(pxTop - pxH / 2)}px`;
      ctrl.el.style.width = rawW ? `${Math.round(pxW)}px` : 'auto';
      ctrl.el.style.minWidth = `${minW}px`;
      ctrl.el.style.height = `${Math.round(pxH)}px`;
      ctrl.el.title = `Achse (${roundNice(ctrl.x)}, ${roundNice(ctrl.y)}) – vbAxis`;
    } else {
      const rawW = ctrl.w ? ctrl.w * sxPx : 0;
      const rawH = ctrl.h ? ctrl.h * syPx : 0;
      const pxW = Math.max(minW, Math.min(340, rawW || minW));
      const pxH = Math.max(minH, Math.min(90, rawH || minH));
      const pxLeft = offsetX + Math.max(0, Math.min(W - 60, ctrl.x)) * sxPx;
      const pxTop = offsetY + Math.max(0, Math.min(H - 30, ctrl.y)) * syPx;
      ctrl.el.style.left = `${Math.round(pxLeft)}px`;
      ctrl.el.style.top = `${Math.round(pxTop)}px`;
      ctrl.el.style.width = rawW ? `${Math.round(pxW)}px` : 'auto';
      ctrl.el.style.minWidth = `${minW}px`;
      ctrl.el.style.height = `${Math.round(pxH)}px`;
      ctrl.el.title = `Pixel (${Math.round(ctrl.x)}, ${Math.round(ctrl.y)}) – vbCanvas`;
    }
    ctrl.el.dataset.uiId = ctrl.id;
    if (ctrl.badgeEl) ctrl.badgeEl.textContent = ctrl.id;
    ctrl.el.classList.toggle('is-selected', keyOf(ctrl.id) === selectedKey && designerActive);
  }

  function syncPositions() {
    if (!uiLayer) return;
    uiLayer.classList.toggle('is-designer', designerActive);
    uiLayer.classList.toggle('is-runtime', runtimeLocked);
    for (const ctrl of controls.values()) positionOne(ctrl);
  }

  /* ----------------------- properties panel -------------------------- */

  function renderProps(coordsOnly = false) {
    if (!propsEls?.form || !propsEls?.empty) return;
    const ctrl = selectedKey ? controls.get(selectedKey) : null;
    if (!ctrl || !designerActive) {
      propsEls.empty.hidden = false;
      propsEls.form.hidden = true;
      return;
    }
    propsEls.empty.hidden = true;
    propsEls.form.hidden = false;
    if (propsEls.x) propsEls.x.value = ctrl.anchor === 'axis' ? roundNice(ctrl.x) : Math.round(ctrl.x);
    if (propsEls.y) propsEls.y.value = ctrl.anchor === 'axis' ? roundNice(ctrl.y) : Math.round(ctrl.y);
    if (coordsOnly) return;
    if (propsEls.name) propsEls.name.value = ctrl.id;
    if (propsEls.textLabel) propsEls.textLabel.textContent = ctrl.kind === 'button' ? 'Text' : 'Starttext';
    if (propsEls.text) propsEls.text.value = ctrl.kind === 'button' ? ctrl.label || '' : ctrl.value || '';
    if (propsEls.w) propsEls.w.value = ctrl.w ? ctrl.w : '';
    if (propsEls.h) propsEls.h.value = ctrl.h ? ctrl.h : '';
    if (propsEls.anchor) propsEls.anchor.value = ctrl.anchor;
  }

  if (propsEls?.form) {
    propsEls.name?.addEventListener('change', () => {
      const ctrl = selectedKey ? controls.get(selectedKey) : null;
      if (!ctrl) return;
      const oldId = ctrl.id;
      const nextId = sanitizeId(propsEls.name.value);
      if (!nextId || keyOf(nextId) === keyOf(oldId)) {
        propsEls.name.value = oldId;
        return;
      }
      if (controls.has(keyOf(nextId))) {
        propsEls.name.value = oldId;
        return;
      }
      controls.delete(keyOf(oldId));
      ctrl.id = nextId;
      controls.set(keyOf(nextId), ctrl);
      selectedKey = keyOf(nextId);
      renameControlInEditor(oldId, ctrl);
      positionOne(ctrl);
      renderProps();
    });
    propsEls.text?.addEventListener('input', () => {
      const ctrl = selectedKey ? controls.get(selectedKey) : null;
      if (!ctrl) return;
      if (ctrl.kind === 'button') {
        ctrl.label = propsEls.text.value;
        if (ctrl.mainEl) ctrl.mainEl.textContent = ctrl.label || 'Button';
      } else {
        ctrl.value = propsEls.text.value;
        if (ctrl.mainEl) ctrl.mainEl.value = ctrl.value;
      }
      positionOne(ctrl);
      upsertControlInEditor(ctrl);
    });
    const bindNum = (el, field) => {
      el?.addEventListener('change', () => {
        const ctrl = selectedKey ? controls.get(selectedKey) : null;
        if (!ctrl) return;
        const n = el.value === '' ? 0 : Number(el.value);
        if (!Number.isFinite(n)) return;
        ctrl[field] = n;
        positionOne(ctrl);
        upsertControlInEditor(ctrl);
      });
    };
    bindNum(propsEls.x, 'x');
    bindNum(propsEls.y, 'y');
    bindNum(propsEls.w, 'w');
    bindNum(propsEls.h, 'h');
    propsEls.anchor?.addEventListener('change', () => {
      const ctrl = selectedKey ? controls.get(selectedKey) : null;
      if (!ctrl) return;
      const nextAnchor = propsEls.anchor.value === 'axis' ? 'axis' : 'canvas';
      if (nextAnchor === ctrl.anchor) return;
      // Convert visually so the button stays right where it is when switching anchor!
      const cRect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = canvas.width / dpr || cRect.width || 640;
      const H = canvas.height / dpr || cRect.height || 440;
      const vw = getViewWorld();
      if (nextAnchor === 'axis') {
        ctrl.x = roundNice(vw.xmin + (ctrl.x / W) * (vw.xmax - vw.xmin));
        ctrl.y = roundNice(vw.ymax - (ctrl.y / H) * (vw.ymax - vw.ymin));
      } else {
        ctrl.x = Math.round(toCanvasX(ctrl.x, vw));
        ctrl.y = Math.round(toCanvasY(ctrl.y, vw));
      }
      ctrl.w = 0;
      ctrl.h = 0;
      ctrl.anchor = nextAnchor;
      positionOne(ctrl);
      upsertControlInEditor(ctrl);
      renderProps();
    });
    propsEls.openEvent?.addEventListener('click', () => {
      const ctrl = selectedKey ? controls.get(selectedKey) : null;
      if (ctrl) jumpToEvent(ctrl);
    });
    propsEls.del?.addEventListener('click', () => {
      const ctrl = selectedKey ? controls.get(selectedKey) : null;
      if (!ctrl) return;
      removeControlFromEditor(ctrl);
      ctrl.el?.remove();
      controls.delete(keyOf(ctrl.id));
      selectedKey = null;
      renderProps();
    });
  }

  /* ----------------------- runtime BASIC API ------------------------- */

  function upsertButton(id, label, x, y, w = 0, h = 0, anchor = 'canvas') {
    const cleanId = String(id || 'btn').trim();
    const k = keyOf(cleanId);
    const cleanAnchor = anchor === 'axis' ? 'axis' : 'canvas';
    let ctrl = controls.get(k);
    if (!ctrl || ctrl.kind !== 'button') {
      if (ctrl?.el) ctrl.el.remove();
      ctrl = { kind: 'button', id: cleanId, label: String(label ?? cleanId), x: Number(x) || 0, y: Number(y) || 0, w: Number(w) || 0, h: Number(h) || 0, anchor: cleanAnchor, el: null, mainEl: null, badgeEl: null };
      controls.set(k, ctrl);
      createControlElement(ctrl);
    } else {
      ctrl.id = cleanId;
      ctrl.label = String(label ?? cleanId);
      ctrl.x = Number(x) || 0;
      ctrl.y = Number(y) || 0;
      ctrl.w = Number(w) || 0;
      ctrl.h = Number(h) || 0;
      ctrl.anchor = cleanAnchor;
      if (ctrl.mainEl && ctrl.mainEl.textContent !== ctrl.label) ctrl.mainEl.textContent = ctrl.label;
    }
    positionOne(ctrl);
  }

  function upsertTextbox(id, x, y, w = 0, h = 0, initialText = null, anchor = 'canvas') {
    const cleanId = String(id || 'txt').trim();
    const k = keyOf(cleanId);
    const cleanAnchor = anchor === 'axis' ? 'axis' : 'canvas';
    let ctrl = controls.get(k);
    if (!ctrl || ctrl.kind !== 'textbox') {
      if (ctrl?.el) ctrl.el.remove();
      ctrl = { kind: 'textbox', id: cleanId, value: initialText !== null ? String(initialText) : '', x: Number(x) || 0, y: Number(y) || 0, w: Number(w) || 0, h: Number(h) || 0, anchor: cleanAnchor, el: null, mainEl: null, badgeEl: null };
      controls.set(k, ctrl);
      createControlElement(ctrl);
    } else {
      ctrl.id = cleanId;
      ctrl.x = Number(x) || 0;
      ctrl.y = Number(y) || 0;
      ctrl.w = Number(w) || 0;
      ctrl.h = Number(h) || 0;
      ctrl.anchor = cleanAnchor;
      if (initialText !== null && !runtimeLocked && ctrl.mainEl) {
        ctrl.value = String(initialText);
        ctrl.mainEl.value = ctrl.value;
      }
    }
    positionOne(ctrl);
  }

  function setText(id, value) {
    const ctrl = controls.get(keyOf(id));
    if (!ctrl) return;
    const str = String(value ?? '');
    if (ctrl.kind === 'button') {
      ctrl.label = str;
      if (ctrl.mainEl) ctrl.mainEl.textContent = str;
    } else {
      ctrl.value = str;
      if (ctrl.mainEl) ctrl.mainEl.value = str;
    }
  }

  function setProp(id, prop, value) {
    const ctrl = controls.get(keyOf(id));
    if (!ctrl) return;
    const p = String(prop || '').toLowerCase();
    if (p === 'text' || p === 'caption' || p === 'value') {
      setText(id, value);
      positionOne(ctrl);
      return;
    }
    if (p === 'left' || p === 'x') {
      const n = Number(value);
      if (Number.isFinite(n)) { ctrl.x = n; positionOne(ctrl); }
      return;
    }
    if (p === 'top' || p === 'y') {
      const n = Number(value);
      if (Number.isFinite(n)) { ctrl.y = n; positionOne(ctrl); }
      return;
    }
    if (p === 'width' || p === 'w') {
      const n = Number(value);
      if (Number.isFinite(n)) { ctrl.w = Math.max(0, n); positionOne(ctrl); }
      return;
    }
    if (p === 'height' || p === 'h') {
      const n = Number(value);
      if (Number.isFinite(n)) { ctrl.h = Math.max(0, n); positionOne(ctrl); }
      return;
    }
    if (p === 'visible') {
      const show = Boolean(value && value !== '0' && String(value).toLowerCase() !== 'false');
      ctrl.visible = show;
      if (ctrl.el) ctrl.el.hidden = !show;
      return;
    }
    if (p === 'enabled') {
      const en = Boolean(value && value !== '0' && String(value).toLowerCase() !== 'false');
      ctrl.enabled = en;
      if (ctrl.mainEl) ctrl.mainEl.disabled = !en;
      return;
    }
    if (p === 'color' || p === 'backcolor') {
      const css = parseColorCss(value);
      ctrl.color = css;
      if (ctrl.mainEl && css) {
        if (ctrl.kind === 'button') {
          ctrl.mainEl.style.background = css;
          ctrl.mainEl.style.borderColor = css;
        } else {
          ctrl.mainEl.style.color = css;
        }
      }
    }
  }

  function getProp(id, prop) {
    const ctrl = controls.get(keyOf(id));
    if (!ctrl) return '';
    const p = String(prop || '').toLowerCase();
    if (p === 'text' || p === 'caption' || p === 'value') return getText(id);
    if (p === 'left' || p === 'x') return Number(ctrl.x) || 0;
    if (p === 'top' || p === 'y') return Number(ctrl.y) || 0;
    if (p === 'width' || p === 'w') return Number(ctrl.w) || 0;
    if (p === 'height' || p === 'h') return Number(ctrl.h) || 0;
    if (p === 'visible') return ctrl.visible === false ? 0 : 1;
    if (p === 'enabled') return ctrl.enabled === false ? 0 : 1;
    if (p === 'color' || p === 'backcolor') return ctrl.color || '';
    return '';
  }

  function getText(id) {
    const ctrl = controls.get(keyOf(id));
    if (!ctrl) return '';
    return ctrl.kind === 'button' ? String(ctrl.label || '') : String(ctrl.value || '');
  }

  function wasClicked(id) {
    const k = keyOf(id);
    if (clickedQueue.has(k)) {
      clickedQueue.delete(k);
      return 1;
    }
    return 0;
  }

  function clear() {
    clickedQueue.clear();
    cancelWaitKey();
    for (const ctrl of controls.values()) ctrl.el?.remove();
    controls.clear();
    selectedKey = null;
    renderProps();
  }

  /* -------------------- editor sync (UI designer) -------------------- */

  function syncFromEditor() {
    if (runtimeLocked || suppressEditorSync || !editor) return;
    // Also adopt any literal BUTTON/TEXTBOX lines pasted manually into #code
    const { controls: pasted, userCode } = splitFormLayout(editor.value);
    if (pasted.length) {
      for (const spec of pasted) formSpecs.set(keyOf(spec.id), spec);
      saveFormStorage();
      suppressEditorSync = true;
      editor.value = userCode;
      suppressEditorSync = false;
      onSyncEditor?.();
    }
    const keepKeys = new Set();
    for (const spec of formSpecs.values()) {
      const k = keyOf(spec.id);
      keepKeys.add(k);
      if (spec.kind === 'button') upsertButton(spec.id, spec.label, spec.x, spec.y, spec.w, spec.h, spec.anchor);
      else upsertTextbox(spec.id, spec.x, spec.y, spec.w, spec.h, spec.value, spec.anchor);
    }
    for (const [k, ctrl] of [...controls.entries()]) {
      if (!keepKeys.has(k)) {
        ctrl.el?.remove();
        controls.delete(k);
        if (selectedKey === k) selectedKey = null;
      }
    }
    renderProps();
  }

  function applyFormControls() {
    for (const spec of formSpecs.values()) {
      if (spec.kind === 'button') upsertButton(spec.id, spec.label, spec.x, spec.y, spec.w, spec.h, spec.anchor);
      else upsertTextbox(spec.id, spec.x, spec.y, spec.w, spec.h, spec.value, spec.anchor);
    }
  }

  function loadFromSource(rawSource) {
    const { controls: loaded, userCode } = splitFormLayout(rawSource);
    formSpecs.clear();
    for (const spec of loaded) formSpecs.set(keyOf(spec.id), spec);
    saveFormStorage();
    clear();
    applyFormControls();
    return userCode;
  }

  function getCombinedSource() {
    const header = serializeFormControls([...formSpecs.values()]);
    const code = editor?.value || '';
    if (!header) return code;
    return code.trim() ? `${header}\n\n${code}` : header;
  }

  function upsertControlInEditor(ctrl) {
    formSpecs.set(keyOf(ctrl.id), toSpec(ctrl));
    saveFormStorage();
  }

  function renameControlInEditor(oldId, ctrl) {
    formSpecs.delete(keyOf(oldId));
    formSpecs.set(keyOf(ctrl.id), toSpec(ctrl));
    saveFormStorage();
    if (!editor) return;
    // Rename matching event SUBs (e.g. SUB btn1_Click -> SUB btnStart_Click)
    const subRe = new RegExp(`(^\\s*(?:\\d+\\s+)?SUB\\s+)${escapeRegExp(oldId)}(_(?:Click|Change|Enter)\\b)`, 'gim');
    const text = editor.value.replace(subRe, `$1${ctrl.id}$2`);
    if (text !== editor.value) {
      suppressEditorSync = true;
      editor.value = text;
      suppressEditorSync = false;
      onSyncEditor?.();
    }
  }

  function removeControlFromEditor(ctrl) {
    formSpecs.delete(keyOf(ctrl.id));
    saveFormStorage();
  }

  function uniqueId(prefix) {
    let n = 1;
    while (controls.has(keyOf(`${prefix}${n}`))) n++;
    return `${prefix}${n}`;
  }

  function ensureClickSubInEditor(id) {
    if (!editor) return;
    const subRe = new RegExp(`^\\s*SUB\\s+${escapeRegExp(id)}_Click\\b`, 'im');
    if (subRe.test(editor.value)) return;
    const stub = `\n\nSUB ${id}_Click()\n  PRINT "Button ${id} geklickt!"\n  BEEP\nEND SUB`;
    suppressEditorSync = true;
    editor.value = editor.value.replace(/\s*$/, '') + stub;
    suppressEditorSync = false;
    onSyncEditor?.();
  }

  function addControlAt(kind, x, y, anchor = defaultAnchor) {
    const cleanAnchor = anchor === 'axis' ? 'axis' : 'canvas';
    const cx = cleanAnchor === 'axis' ? roundNice(x) : Math.round(x);
    const cy = cleanAnchor === 'axis' ? roundNice(y) : Math.round(y);
    if (kind === 'button') {
      const id = uniqueId('btn');
      const ctrl = { kind: 'button', id, label: 'Klick mich', x: cx, y: cy, w: 0, h: 0, anchor: cleanAnchor, el: null, mainEl: null, badgeEl: null };
      controls.set(keyOf(id), ctrl);
      createControlElement(ctrl);
      upsertControlInEditor(ctrl);
      ensureClickSubInEditor(id);
      selectControl(id);
      positionOne(ctrl);
    } else {
      const id = uniqueId('txt');
      const ctrl = { kind: 'textbox', id, value: '', x: cx, y: cy, w: 0, h: 0, anchor: cleanAnchor, el: null, mainEl: null, badgeEl: null };
      controls.set(keyOf(id), ctrl);
      createControlElement(ctrl);
      upsertControlInEditor(ctrl);
      selectControl(id);
      positionOne(ctrl);
    }
  }

  function clientToCanvasPx(clientX, clientY) {
    const cRect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = canvas.width / dpr || cRect.width || 640;
    const H = canvas.height / dpr || cRect.height || 440;
    if (!cRect.width || !cRect.height) return { x: 24, y: 56 };
    const x = ((clientX - cRect.left) / cRect.width) * W;
    const y = ((clientY - cRect.top) / cRect.height) * H;
    return {
      x: Math.round(Math.max(8, Math.min(W - 120, x - 56))),
      y: Math.round(Math.max(8, Math.min(H - 44, y - 18))),
    };
  }

  /* ----------------------- event listeners --------------------------- */

  tabOutput?.addEventListener('click', () => setTab('output'));
  tabDesigner?.addEventListener('click', () => {
    if (!runtimeLocked) setTab('designer');
  });

  if (canvas) {
    canvas.addEventListener('pointerdown', () => {
      if (designerActive && selectedKey) selectControl(null);
    });
  }

  if (uiPalette) {
    uiPalette.querySelectorAll('[data-ui-anchor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        defaultAnchor = btn.dataset.uiAnchor === 'axis' ? 'axis' : 'canvas';
        uiPalette.querySelectorAll('[data-ui-anchor]').forEach((b) => {
          b.setAttribute('aria-pressed', b.dataset.uiAnchor === defaultAnchor ? 'true' : 'false');
        });
      });
    });
    uiPalette.querySelectorAll('[data-ui-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (runtimeLocked) return;
        if (defaultAnchor === 'axis') {
          const vw = getViewWorld();
          addControlAt(btn.dataset.uiAdd, (vw.xmin + vw.xmax) / 2, (vw.ymin + vw.ymax) / 2, 'axis');
        } else {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const W = canvas.width / dpr || 640;
          const H = canvas.height / dpr || 440;
          const offset = (controls.size % 5) * 18;
          addControlAt(btn.dataset.uiAdd, Math.round(W / 2 - 56 + offset), Math.round(H / 2 - 18 + offset), 'canvas');
        }
      });
      btn.addEventListener('dragstart', (e) => {
        e.dataTransfer?.setData('text/kiki-ui', btn.dataset.uiAdd);
        e.dataTransfer?.setData('text/plain', btn.dataset.uiAdd);
      });
    });
  }

  if (canvasStage) {
    canvasStage.addEventListener('dragover', (e) => {
      if (!designerActive) return;
      e.preventDefault();
      canvasStage.classList.add('is-drop-target');
    });
    canvasStage.addEventListener('dragleave', () => {
      canvasStage.classList.remove('is-drop-target');
    });
    canvasStage.addEventListener('drop', (e) => {
      canvasStage.classList.remove('is-drop-target');
      if (!designerActive) return;
      const kind = e.dataTransfer?.getData('text/kiki-ui') || e.dataTransfer?.getData('text/plain');
      if (kind !== 'button' && kind !== 'textbox') return;
      e.preventDefault();
      if (defaultAnchor === 'axis') {
        const pt = clientToWorld(e.clientX, e.clientY);
        const vw = getViewWorld();
        addControlAt(kind, pt ? pt.x : (vw.xmin + vw.xmax) / 2, pt ? pt.y : (vw.ymin + vw.ymax) / 2, 'axis');
      } else {
        const px = clientToCanvasPx(e.clientX, e.clientY);
        addControlAt(kind, px.x, px.y, 'canvas');
      }
    });
  }

  return {
    upsertButton,
    upsertTextbox,
    setText,
    getText,
    setProp,
    getProp,
    wasClicked,
    clear,
    syncPositions,
    syncFromEditor,
    applyFormControls,
    loadFromSource,
    getCombinedSource,
    getControlSpecs: () => [...formSpecs.values()],
    selectControl,
    getLastKey: () => lastKey,
    isKeyDown: (name) => pressedKeys.has(normKeyName(name)),
    waitKey: () => new Promise((resolve) => waitKeyResolvers.push(resolve)),
    cancelWaitKey,
    setEventHandler,
    setRuntimeLocked,
    setTab,
    setDesignerActive: (active) => setTab(active ? 'designer' : 'output'),
    isDesignerActive: () => designerActive,
    getTab: () => activeTab,
    count: () => controls.size,
  };
}

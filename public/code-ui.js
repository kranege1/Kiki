/**
 * Canvas UI controls (BUTTON, TEXTBOX), Keyboard input (LASTKEY, KEYDOWN, WAITKEY),
 * and Drag & Drop UI-Designer for /programmieren.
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

function formatBasicControlLine(ctrl) {
  const id = String(ctrl.id).replace(/"/g, '');
  const x = ctrl.anchor === 'axis' ? roundNice(ctrl.x) : Math.round(ctrl.x);
  const y = ctrl.anchor === 'axis' ? roundNice(ctrl.y) : Math.round(ctrl.y);
  const anchorConst = ctrl.anchor === 'axis' ? 'vbAxis' : 'vbCanvas';
  if (ctrl.kind === 'button') {
    const label = String(ctrl.label || 'Button').replace(/"/g, '');
    return `BUTTON "${id}", "${label}", ${x}, ${y}, ${anchorConst}`;
  }
  const init = ctrl.value ? String(ctrl.value).replace(/"/g, '') : '';
  if (init) {
    return `TEXTBOX "${id}", ${x}, ${y}, ${roundNice(ctrl.w)}, ${roundNice(ctrl.h)}, "${init}", ${anchorConst}`;
  }
  return `TEXTBOX "${id}", ${x}, ${y}, ${anchorConst}`;
}

export function createCanvasUI({
  canvas,
  canvasStage,
  uiLayer,
  uiPalette,
  uiToggleBtn,
  editor,
  toCanvasX,
  toCanvasY,
  scaleX,
  scaleY,
  clientToWorld,
  getViewWorld,
  onSyncEditor,
}) {
  const controls = new Map(); // id (case-insensitive key) -> ctrl record
  const clickedQueue = new Set(); // lowercase id -> clicked since last CLICKED() check
  const pressedKeys = new Set();
  let lastKey = '';
  let waitKeyResolvers = [];
  let designerActive = false;
  let runtimeLocked = false;
  let defaultAnchor = 'canvas'; // 'canvas' (px from top-left) | 'axis' (DRAWAXIS world coords)
  let dragState = null;
  let eventHandler = null;

  function setRuntimeLocked(locked) {
    runtimeLocked = Boolean(locked);
    if (runtimeLocked && designerActive) {
      designerActive = false;
      if (uiPalette) uiPalette.hidden = true;
      if (uiLayer) uiLayer.classList.remove('is-designer');
    }
    if (uiToggleBtn) {
      uiToggleBtn.disabled = runtimeLocked;
      uiToggleBtn.setAttribute('aria-pressed', designerActive ? 'true' : 'false');
      uiToggleBtn.title = runtimeLocked
        ? 'Laufzeitmodus aktiv (wie in VB6) – erst ⏹ Stop drücken, um UI zu bearbeiten'
        : 'UI-Designer: Buttons & Textfelder per Drag & Drop auf die Zeichenfläche ziehen';
    }
    if (uiLayer) uiLayer.classList.toggle('is-runtime', runtimeLocked);
    syncPositions();
  }

  function setEventHandler(fn) {
    eventHandler = typeof fn === 'function' ? fn : null;
  }

  function keyOf(id) {
    return String(id || '').trim().toLowerCase();
  }

  function isEditorOrFormFocus(target) {
    if (!target || typeof target.closest !== 'function') return false;
    if (target === editor) return true;
    if (target.closest('#aiPrompt, #saveName, .admin-shell')) return true;
    const tag = String(target.tagName || '').toLowerCase();
    if (tag === 'textarea' || tag === 'select') return true;
    if (tag === 'input' && !target.closest('#canvasUiLayer')) return true;
    return false;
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

  function getLastKey() {
    return lastKey;
  }

  function isKeyDown(name) {
    return pressedKeys.has(normKeyName(name));
  }

  function waitKey() {
    return new Promise((resolve) => {
      waitKeyResolvers.push(resolve);
    });
  }

  /* ----------------------- control DOM rendering --------------------- */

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

    const tools = document.createElement('div');
    tools.className = 'canvas-ui-tools';
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'canvas-ui-tool';
    editBtn.title = 'Text / Beschriftung ändern';
    editBtn.textContent = '✎';
    editBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const promptText = ctrl.kind === 'button' ? 'Beschriftung des Buttons:' : 'Starttext des Textfelds:';
      const current = ctrl.kind === 'button' ? ctrl.label : ctrl.value;
      const next = window.prompt?.(promptText, current);
      if (next === null || next === undefined) return;
      if (ctrl.kind === 'button') {
        ctrl.label = next || 'Button';
        main.textContent = ctrl.label;
      } else {
        ctrl.value = next;
        main.value = next;
      }
      upsertControlInEditor(ctrl);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'canvas-ui-tool is-del';
    delBtn.title = 'Element entfernen';
    delBtn.textContent = '✕';
    delBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      removeControlFromEditor(ctrl);
      controls.delete(keyOf(ctrl.id));
      wrap.remove();
    });

    tools.append(editBtn, delBtn);
    wrap.append(main, tools);

    // Dragging inside designer mode (strictly stays in control's own anchor space!)
    wrap.addEventListener('pointerdown', (e) => {
      if (!designerActive) return;
      if (e.target.closest?.('.canvas-ui-tool')) return;
      e.preventDefault();
      e.stopPropagation();
      dragState = {
        ctrl,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: ctrl.x,
        startY: ctrl.y,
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
      if (ctrl.anchor === 'axis') {
        const vw = getViewWorld();
        ctrl.x = roundNice(dragState.startX + (dxPx / W) * (vw.xmax - vw.xmin));
        ctrl.y = roundNice(dragState.startY - (dyPx / H) * (vw.ymax - vw.ymin));
      } else {
        ctrl.x = Math.round(Math.max(0, Math.min(W - 60, dragState.startX + dxPx)));
        ctrl.y = Math.round(Math.max(0, Math.min(H - 30, dragState.startY + dyPx)));
      }
      positionOne(ctrl);
    });
    const finishDrag = (e) => {
      if (!dragState || dragState.ctrl !== ctrl) return;
      wrap.classList.remove('is-dragging');
      try { wrap.releasePointerCapture?.(e.pointerId); } catch {}
      dragState = null;
      upsertControlInEditor(ctrl);
    };
    wrap.addEventListener('pointerup', finishDrag);
    wrap.addEventListener('pointercancel', finishDrag);

    uiLayer.appendChild(wrap);
    ctrl.el = wrap;
    ctrl.mainEl = main;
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
      // Axis-anchored: glued to DRAWAXIS world (x, y); moves & zooms with the graph!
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
      ctrl.el.title = `Achsen-Position (${roundNice(ctrl.x)}, ${roundNice(ctrl.y)}) – vbAxis`;
    } else {
      // Canvas pixel mode: pinned cleanly from top-left (x, y) in canvas pixels!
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
      ctrl.el.title = `Canvas-Pixel (${Math.round(ctrl.x)}, ${Math.round(ctrl.y)}) – vbCanvas`;
    }
  }

  function syncPositions() {
    if (!uiLayer) return;
    uiLayer.classList.toggle('is-designer', designerActive);
    for (const ctrl of controls.values()) {
      positionOne(ctrl);
    }
  }

  /* ----------------------- runtime BASIC API ------------------------- */

  function upsertButton(id, label, x, y, w = 0, h = 0, anchor = 'canvas') {
    const cleanId = String(id || 'btn').trim();
    const k = keyOf(cleanId);
    const cleanAnchor = anchor === 'axis' ? 'axis' : 'canvas';
    let ctrl = controls.get(k);
    if (!ctrl || ctrl.kind !== 'button') {
      if (ctrl?.el) ctrl.el.remove();
      ctrl = { kind: 'button', id: cleanId, label: String(label ?? cleanId), x: Number(x) || 0, y: Number(y) || 0, w: Number(w) || 0, h: Number(h) || 0, anchor: cleanAnchor, el: null, mainEl: null };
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
      if (ctrl.mainEl && ctrl.mainEl.textContent !== ctrl.label) {
        ctrl.mainEl.textContent = ctrl.label;
      }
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
      ctrl = { kind: 'textbox', id: cleanId, value: initialText !== null ? String(initialText) : '', x: Number(x) || 0, y: Number(y) || 0, w: Number(w) || 0, h: Number(h) || 0, anchor: cleanAnchor, el: null, mainEl: null };
      controls.set(k, ctrl);
      createControlElement(ctrl);
    } else {
      ctrl.id = cleanId;
      ctrl.x = Number(x) || 0;
      ctrl.y = Number(y) || 0;
      ctrl.w = Number(w) || 0;
      ctrl.h = Number(h) || 0;
      ctrl.anchor = cleanAnchor;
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
    for (const ctrl of controls.values()) {
      ctrl.el?.remove();
    }
    controls.clear();
  }

  /* -------------------- editor sync (UI designer) -------------------- */

  function upsertControlInEditor(ctrl) {
    if (!editor) return;
    const newLine = formatBasicControlLine(ctrl);
    const lines = editor.value.split('\n');
    const kw = ctrl.kind === 'button' ? 'BUTTON' : 'TEXTBOX';
    const re = new RegExp(`^(\\s*(?:\\d+\\s+)?)${kw}\\s+"${escapeRegExp(ctrl.id)}"`, 'i');
    let updated = false;
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(re);
      if (m) {
        lines[i] = m[1] + newLine;
        updated = true;
        break;
      }
    }
    if (!updated) {
      // Insert before first WHILE/DO loop if present, else append
      const loopIdx = lines.findIndex((l) => /^\s*(?:\d+\s+)?(WHILE|DO)\b/i.test(l));
      if (loopIdx >= 0) lines.splice(loopIdx, 0, newLine);
      else lines.push(newLine);
    }
    editor.value = lines.join('\n');
    onSyncEditor?.();
  }

  function removeControlFromEditor(ctrl) {
    if (!editor) return;
    const lines = editor.value.split('\n');
    const kw = ctrl.kind === 'button' ? 'BUTTON' : 'TEXTBOX';
    const re = new RegExp(`^\\s*(?:\\d+\\s+)?${kw}\\s+"${escapeRegExp(ctrl.id)}"`, 'i');
    const next = lines.filter((l) => !re.test(l));
    if (next.length !== lines.length) {
      editor.value = next.join('\n');
      onSyncEditor?.();
    }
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
    editor.value = editor.value.replace(/\s*$/, '') + stub;
    onSyncEditor?.();
  }

  function addControlAt(kind, x, y, anchor = defaultAnchor) {
    const cleanAnchor = anchor === 'axis' ? 'axis' : 'canvas';
    const cx = cleanAnchor === 'axis' ? roundNice(x) : Math.round(x);
    const cy = cleanAnchor === 'axis' ? roundNice(y) : Math.round(y);
    if (kind === 'button') {
      const id = uniqueId('btn');
      const ctrl = { kind: 'button', id, label: 'Klick mich', x: cx, y: cy, w: 0, h: 0, anchor: cleanAnchor, el: null, mainEl: null };
      controls.set(keyOf(id), ctrl);
      createControlElement(ctrl);
      positionOne(ctrl);
      upsertControlInEditor(ctrl);
      ensureClickSubInEditor(id);
    } else {
      const id = uniqueId('txt');
      const ctrl = { kind: 'textbox', id, value: '', x: cx, y: cy, w: 0, h: 0, anchor: cleanAnchor, el: null, mainEl: null };
      controls.set(keyOf(id), ctrl);
      createControlElement(ctrl);
      positionOne(ctrl);
      upsertControlInEditor(ctrl);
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

  /* ----------------------- designer toggle & DnD --------------------- */

  function setDesignerActive(active) {
    if (active && runtimeLocked) return;
    designerActive = Boolean(active);
    if (uiToggleBtn) uiToggleBtn.setAttribute('aria-pressed', designerActive ? 'true' : 'false');
    if (uiPalette) uiPalette.hidden = !designerActive;
    if (uiLayer) uiLayer.classList.toggle('is-designer', designerActive);
    syncPositions();
  }

  if (uiToggleBtn) {
    uiToggleBtn.addEventListener('click', () => setDesignerActive(!designerActive));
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
        if (defaultAnchor === 'axis') {
          const vw = getViewWorld();
          addControlAt(btn.dataset.uiAdd, (vw.xmin + vw.xmax) / 2, (vw.ymin + vw.ymax) / 2, 'axis');
        } else {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const W = canvas.width / dpr || 640;
          const H = canvas.height / dpr || 440;
          addControlAt(btn.dataset.uiAdd, Math.round(W / 2 - 56), Math.round(H / 2 - 18), 'canvas');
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
    wasClicked,
    clear,
    syncPositions,
    getLastKey,
    isKeyDown,
    waitKey,
    cancelWaitKey,
    setEventHandler,
    setRuntimeLocked,
    setDesignerActive,
    isDesignerActive: () => designerActive,
    count: () => controls.size,
  };
}

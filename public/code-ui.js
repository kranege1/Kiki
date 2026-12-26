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
  const x = roundNice(ctrl.x);
  const y = roundNice(ctrl.y);
  if (ctrl.kind === 'button') {
    const label = String(ctrl.label || 'Button').replace(/"/g, '');
    return `BUTTON "${id}", "${label}", ${x}, ${y}`;
  }
  const init = ctrl.value ? `, "${String(ctrl.value).replace(/"/g, '')}"` : '';
  if (init) {
    return `TEXTBOX "${id}", ${x}, ${y}, ${roundNice(ctrl.w)}, ${roundNice(ctrl.h)}${init}`;
  }
  return `TEXTBOX "${id}", ${x}, ${y}`;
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
  let dragState = null;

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
      });
    } else {
      main = document.createElement('input');
      main.type = 'text';
      main.className = 'canvas-ui-input';
      main.value = ctrl.value || '';
      main.placeholder = ctrl.id;
      main.addEventListener('input', () => {
        ctrl.value = main.value;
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

    // Dragging inside designer mode
    wrap.addEventListener('pointerdown', (e) => {
      if (!designerActive) return;
      if (e.target.closest?.('.canvas-ui-tool')) return;
      e.preventDefault();
      e.stopPropagation();
      dragState = {
        ctrl,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startWorldX: ctrl.x,
        startWorldY: ctrl.y,
        pointerId: e.pointerId,
      };
      wrap.classList.add('is-dragging');
      wrap.setPointerCapture?.(e.pointerId);
    });
    wrap.addEventListener('pointermove', (e) => {
      if (!dragState || dragState.ctrl !== ctrl) return;
      const pt = clientToWorld(e.clientX, e.clientY);
      if (pt) {
        ctrl.x = roundNice(pt.x);
        ctrl.y = roundNice(pt.y);
      } else {
        const vw = getViewWorld();
        const rect = canvas.getBoundingClientRect();
        if (rect.width && rect.height) {
          ctrl.x = roundNice(dragState.startWorldX + ((e.clientX - dragState.startClientX) / rect.width) * (vw.xmax - vw.xmin));
          ctrl.y = roundNice(dragState.startWorldY - ((e.clientY - dragState.startClientY) / rect.height) * (vw.ymax - vw.ymin));
        }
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

    const canvasW = canvas.clientWidth || cRect.width;
    const canvasH = canvas.clientHeight || cRect.height;
    // Map world -> canvas logical CSS px (matching object-fit: contain if needed)
    const offsetX = cRect.left - sRect.left;
    const offsetY = cRect.top - sRect.top;
    const cx = toCanvasX(ctrl.x, vw);
    const cy = toCanvasY(ctrl.y, vw);
    const W = canvas.width / Math.min(2, window.devicePixelRatio || 1) || canvasW;
    const H = canvas.height / Math.min(2, window.devicePixelRatio || 1) || canvasH;
    const sxPx = cRect.width / Math.max(1, W);
    const syPx = cRect.height / Math.max(1, H);

    const pxLeft = offsetX + cx * sxPx;
    const pxTop = offsetY + cy * syPx;

    let pxW = ctrl.w ? Math.abs(scaleX(ctrl.w, vw)) * sxPx : 0;
    let pxH = ctrl.h ? Math.abs(scaleY(ctrl.h, vw)) * syPx : 0;
    const minW = ctrl.kind === 'button' ? 92 : 140;
    const minH = ctrl.kind === 'button' ? 36 : 34;
    pxW = Math.max(minW, Math.min(320, pxW || minW));
    pxH = Math.max(minH, Math.min(90, pxH || minH));

    ctrl.el.style.left = `${Math.round(pxLeft - pxW / 2)}px`;
    ctrl.el.style.top = `${Math.round(pxTop - pxH / 2)}px`;
    ctrl.el.style.width = `${Math.round(pxW)}px`;
    ctrl.el.style.height = `${Math.round(pxH)}px`;
  }

  function syncPositions() {
    if (!uiLayer) return;
    uiLayer.classList.toggle('is-designer', designerActive);
    for (const ctrl of controls.values()) {
      positionOne(ctrl);
    }
  }

  /* ----------------------- runtime BASIC API ------------------------- */

  function upsertButton(id, label, x, y, w = 0, h = 0) {
    const cleanId = String(id || 'btn').trim();
    const k = keyOf(cleanId);
    let ctrl = controls.get(k);
    if (!ctrl || ctrl.kind !== 'button') {
      if (ctrl?.el) ctrl.el.remove();
      ctrl = { kind: 'button', id: cleanId, label: String(label ?? cleanId), x: Number(x) || 0, y: Number(y) || 0, w: Number(w) || 0, h: Number(h) || 0, el: null, mainEl: null };
      controls.set(k, ctrl);
      createControlElement(ctrl);
    } else {
      ctrl.id = cleanId;
      ctrl.label = String(label ?? cleanId);
      ctrl.x = Number(x) || 0;
      ctrl.y = Number(y) || 0;
      ctrl.w = Number(w) || 0;
      ctrl.h = Number(h) || 0;
      if (ctrl.mainEl && ctrl.mainEl.textContent !== ctrl.label) {
        ctrl.mainEl.textContent = ctrl.label;
      }
    }
    positionOne(ctrl);
  }

  function upsertTextbox(id, x, y, w = 0, h = 0, initialText = null) {
    const cleanId = String(id || 'txt').trim();
    const k = keyOf(cleanId);
    let ctrl = controls.get(k);
    if (!ctrl || ctrl.kind !== 'textbox') {
      if (ctrl?.el) ctrl.el.remove();
      ctrl = { kind: 'textbox', id: cleanId, value: initialText !== null ? String(initialText) : '', x: Number(x) || 0, y: Number(y) || 0, w: Number(w) || 0, h: Number(h) || 0, el: null, mainEl: null };
      controls.set(k, ctrl);
      createControlElement(ctrl);
    } else {
      ctrl.id = cleanId;
      ctrl.x = Number(x) || 0;
      ctrl.y = Number(y) || 0;
      ctrl.w = Number(w) || 0;
      ctrl.h = Number(h) || 0;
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

  function addControlAt(kind, worldX, worldY) {
    const x = roundNice(worldX);
    const y = roundNice(worldY);
    if (kind === 'button') {
      const id = uniqueId('btn');
      const ctrl = { kind: 'button', id, label: 'Klick mich', x, y, w: 0, h: 0, el: null, mainEl: null };
      controls.set(keyOf(id), ctrl);
      createControlElement(ctrl);
      positionOne(ctrl);
      upsertControlInEditor(ctrl);
    } else {
      const id = uniqueId('txt');
      const ctrl = { kind: 'textbox', id, value: '', x, y, w: 0, h: 0, el: null, mainEl: null };
      controls.set(keyOf(id), ctrl);
      createControlElement(ctrl);
      positionOne(ctrl);
      upsertControlInEditor(ctrl);
    }
  }

  /* ----------------------- designer toggle & DnD --------------------- */

  function setDesignerActive(active) {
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
    uiPalette.querySelectorAll('[data-ui-add]').forEach((btn) => {
      // Tap/click adds control right in the middle of the current view
      btn.addEventListener('click', () => {
        const vw = getViewWorld();
        addControlAt(btn.dataset.uiAdd, (vw.xmin + vw.xmax) / 2, (vw.ymin + vw.ymax) / 2);
      });
      // Desktop HTML5 drag & drop directly onto canvas!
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
      const pt = clientToWorld(e.clientX, e.clientY);
      const vw = getViewWorld();
      addControlAt(kind, pt ? pt.x : (vw.xmin + vw.xmax) / 2, pt ? pt.y : (vw.ymin + vw.ymax) / 2);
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
    setDesignerActive,
    isDesignerActive: () => designerActive,
    count: () => controls.size,
  };
}

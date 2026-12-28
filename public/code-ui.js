/**
 * Full VB6-style Form Designer & Runtime Engine for /programmieren:
 * - Controls: BUTTON, TEXTBOX, LABEL, CHECKBOX, SLIDER
 * - Events: Click, DblClick, MouseEnter, MouseLeave, Change, Enter, Focus, Blur + Form_Load/Click/KeyDown
 * - Dot-notation getProp/setProp + hidden === FORM_LAYOUT === persistence
 * - Vertical Icon Toolbox + Object/Event ComboBoxes + Scrollable Properties Sidebar
 * - 8 Resize-Handles, Snap-to-Grid, Arrow-key nudging, Delete & Ctrl+D duplicate
 */

const EVENTS_BY_KIND = {
  form: ['Load', 'Click', 'KeyDown', 'Zoom'],
  button: ['Click', 'DblClick', 'MouseEnter', 'MouseLeave'],
  textbox: ['Change', 'Enter', 'Focus', 'Blur'],
  label: ['Click', 'DblClick'],
  checkbox: ['Change', 'Click'],
  slider: ['Change'],
};

const MOUSE_ONLY_EVENTS = new Set(['DblClick', 'MouseEnter', 'MouseLeave']);

function escapeAttr(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const PROP_HELP = {
  Name: 'Eindeutiger Name – bestimmt auch den Event-Namen (z. B. btn1_Click).',
  Text: 'Angezeigter Text oder aktueller Inhalt des Textfelds.',
  Value: 'Zahlenwert eines Sliders (oder 1/0 bei einer Checkbox).',
  Checked: 'Startzustand der Checkbox (an = TRUE / 1, aus = FALSE / 0).',
  Min: 'Kleinster wählbarer Zahlenwert des Sliders.',
  Max: 'Größter wählbarer Zahlenwert des Sliders.',
  Step: 'Schrittweite beim Schieben des Sliders (z. B. 0.1 oder 1).',
  Left: 'X-Position (Pixel von links bei vbCanvas, sonst DRAWAXIS-X).',
  Top: 'Y-Position (Pixel von oben bei vbCanvas, sonst DRAWAXIS-Y).',
  Width: 'Breite (0 = automatisch an Text anpassen).',
  Height: 'Höhe (0 = Standardhöhe).',
  Anchor: 'vbCanvas = feste Pixel · vbAxis = wandert mit den Achsen mit.',
  Visible: 'Legt fest, ob das Element beim Start sichtbar ist.',
  Enabled: 'Legt fest, ob das Element bedienbar/klickbar ist.',
  Color: 'Farbe des Elements (Text- oder Button-Farbe).',
  FontSize: 'Schriftgröße in Pixeln (z. B. 14, 18, 24).',
  BackColor: 'Hintergrundfarbe der Form (Zeichenfläche).',
};

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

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
  return Math.abs(n) >= 20 ? Math.round(n) : Math.round(n * 100) / 100;
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizeId(raw) {
  return String(raw || '').replace(/"/g, '').replace(/[^\wÄÖÜäöüß-]/g, '').trim() || 'ctrl1';
}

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

function toTruthy(v) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  const s = String(v ?? '').trim().toLowerCase();
  return s !== '' && s !== '0' && s !== 'false' && s !== 'nein';
}

function formatBasicControlLine(ctrl) {
  const id = sanitizeId(ctrl.id);
  const x = ctrl.anchor === 'axis' ? roundNice(ctrl.x) : Math.round(ctrl.x);
  const y = ctrl.anchor === 'axis' ? roundNice(ctrl.y) : Math.round(ctrl.y);
  const anchorConst = ctrl.anchor === 'axis' ? 'vbAxis' : 'vbCanvas';
  const w = Number(ctrl.w) > 0 ? roundNice(Number(ctrl.w)) : 0;
  const h = Number(ctrl.h) > 0 ? roundNice(Number(ctrl.h)) : 0;

  if (ctrl.kind === 'button') {
    const label = String(ctrl.label ?? 'Button').replace(/"/g, '');
    if (w || h) return `BUTTON "${id}", "${label}", ${x}, ${y}, ${w}, ${h}, ${anchorConst}`;
    return `BUTTON "${id}", "${label}", ${x}, ${y}, ${anchorConst}`;
  }
  if (ctrl.kind === 'label') {
    const label = String(ctrl.label ?? 'Label').replace(/"/g, '');
    if (w || h) return `LABEL "${id}", "${label}", ${x}, ${y}, ${w}, ${h}, ${anchorConst}`;
    return `LABEL "${id}", "${label}", ${x}, ${y}, ${anchorConst}`;
  }
  if (ctrl.kind === 'checkbox') {
    const label = String(ctrl.label ?? 'Option').replace(/"/g, '');
    const chk = ctrl.checked ? 1 : 0;
    return `CHECKBOX "${id}", "${label}", ${x}, ${y}, ${chk}, ${anchorConst}`;
  }
  if (ctrl.kind === 'slider') {
    const mn = Number.isFinite(Number(ctrl.min)) ? Number(ctrl.min) : 0;
    const mx = Number.isFinite(Number(ctrl.max)) ? Number(ctrl.max) : 10;
    const val = Number.isFinite(Number(ctrl.numValue)) ? Number(ctrl.numValue) : mn;
    const st = Number.isFinite(Number(ctrl.step)) && Number(ctrl.step) > 0 ? Number(ctrl.step) : 0.1;
    const sw = w || 160;
    return `SLIDER "${id}", ${x}, ${y}, ${mn}, ${mx}, ${val}, ${st}, ${sw}, ${anchorConst}`;
  }
  const init = ctrl.value ? String(ctrl.value).replace(/"/g, '') : '';
  if (init) return `TEXTBOX "${id}", ${x}, ${y}, ${w}, ${h}, "${init}", ${anchorConst}`;
  if (w || h) return `TEXTBOX "${id}", ${x}, ${y}, ${w}, ${h}, ${anchorConst}`;
  return `TEXTBOX "${id}", ${x}, ${y}, ${anchorConst}`;
}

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

function parseBoolLiteral(tok) {
  const up = String(tok || '').trim().toUpperCase();
  if (up === 'TRUE' || up === '1') return 1;
  if (up === 'FALSE' || up === '0') return 0;
  return null;
}

const FORM_START_RE = /^\s*'\s*===\s*FORM_LAYOUT\s*===\s*$/i;
const FORM_END_RE = /^\s*'\s*===\s*END_FORM_LAYOUT\s*===\s*$/i;
const FORM_PROPS_RE = /^\s*'\s*@props\s+(\S+)\s+(.+)$/i;
const FORM_STORAGE_KEY = 'ks_basic_form';

function formatPropsComment(ctrl) {
  const parts = [];
  if (ctrl.visible === false) parts.push('visible=0');
  if (ctrl.enabled === false) parts.push('enabled=0');
  if (ctrl.color) parts.push(`color=${String(ctrl.color).replace(/\s+/g, '')}`);
  if (Number(ctrl.fontSize) > 0) parts.push(`fontSize=${Math.round(Number(ctrl.fontSize))}`);
  if (!parts.length) return '';
  return `' @props ${sanitizeId(ctrl.id)} ${parts.join(' ')}`;
}

/**
 * Splits a BASIC source into hidden Form-Designer control specs and clean user logic code.
 */
export function splitFormLayout(source) {
  const controls = [];
  const pendingProps = new Map();
  const keptLines = [];
  const lines = String(source || '').replace(/\r/g, '').split('\n');
  let inFormBlock = false;

  for (const raw of lines) {
    if (FORM_START_RE.test(raw)) { inFormBlock = true; continue; }
    if (FORM_END_RE.test(raw)) { inFormBlock = false; continue; }

    const pm = raw.match(FORM_PROPS_RE);
    if (pm) {
      const k = pm[1].trim().toLowerCase();
      const map = pendingProps.get(k) || {};
      for (const pair of pm[2].trim().split(/\s+/)) {
        const eq = pair.indexOf('=');
        if (eq <= 0) continue;
        const pk = pair.slice(0, eq).toLowerCase();
        const pv = pair.slice(eq + 1);
        if (pk === 'visible') map.visible = pv !== '0' && pv.toLowerCase() !== 'false';
        else if (pk === 'enabled') map.enabled = pv !== '0' && pv.toLowerCase() !== 'false';
        else if (pk === 'color') map.color = pv;
        else if (pk === 'fontsize') {
          const n = Number(pv);
          if (Number.isFinite(n) && n >= 8 && n <= 48) map.fontSize = Math.round(n);
        }
      }
      pendingProps.set(k, map);
      continue;
    }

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

    const m = line.match(/^\s*(?:\d+\s+)?(BUTTON|TEXTBOX|LABEL|CHECKBOX|SLIDER)\s+(.+)$/i);
    if (m) {
      const kw = m[1].toUpperCase();
      const args = splitSimpleArgs(m[2]);
      let spec = null;

      if ((kw === 'BUTTON' || kw === 'LABEL') && args.length >= 4) {
        const id = unquote(args[0]);
        const label = unquote(args[1]);
        const x = parseNumLiteral(args[2]);
        const y = parseNumLiteral(args[3]);
        if (id !== null && label !== null && !Number.isNaN(x) && !Number.isNaN(y)) {
          let w = 0, h = 0, anchor = 'canvas';
          if (args.length === 5 && parseAnchorLiteral(args[4])) anchor = parseAnchorLiteral(args[4]);
          else {
            if (args[4] !== undefined && !Number.isNaN(parseNumLiteral(args[4]))) w = parseNumLiteral(args[4]);
            if (args[5] !== undefined && !Number.isNaN(parseNumLiteral(args[5]))) h = parseNumLiteral(args[5]);
            if (args[6] !== undefined && parseAnchorLiteral(args[6])) anchor = parseAnchorLiteral(args[6]);
          }
          spec = { kind: kw.toLowerCase(), id, label, x, y, w, h, anchor };
        }
      } else if (kw === 'TEXTBOX' && args.length >= 3) {
        const id = unquote(args[0]);
        const x = parseNumLiteral(args[1]);
        const y = parseNumLiteral(args[2]);
        if (id !== null && !Number.isNaN(x) && !Number.isNaN(y)) {
          let w = 0, h = 0, value = '', anchor = 'canvas';
          if (args.length === 4 && parseAnchorLiteral(args[3])) anchor = parseAnchorLiteral(args[3]);
          else {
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
      } else if (kw === 'CHECKBOX' && args.length >= 4) {
        const id = unquote(args[0]);
        const label = unquote(args[1]);
        const x = parseNumLiteral(args[2]);
        const y = parseNumLiteral(args[3]);
        if (id !== null && label !== null && !Number.isNaN(x) && !Number.isNaN(y)) {
          let checked = 0, anchor = 'canvas';
          if (args.length === 5 && parseAnchorLiteral(args[4])) anchor = parseAnchorLiteral(args[4]);
          else {
            if (args[4] !== undefined && parseBoolLiteral(args[4]) !== null) checked = parseBoolLiteral(args[4]);
            if (args[5] !== undefined && parseAnchorLiteral(args[5])) anchor = parseAnchorLiteral(args[5]);
          }
          spec = { kind: 'checkbox', id, label, x, y, w: 0, h: 0, checked, anchor };
        }
      } else if (kw === 'SLIDER' && args.length >= 6) {
        const id = unquote(args[0]);
        const x = parseNumLiteral(args[1]);
        const y = parseNumLiteral(args[2]);
        const min = parseNumLiteral(args[3]);
        const max = parseNumLiteral(args[4]);
        const numValue = parseNumLiteral(args[5]);
        if (id !== null && !Number.isNaN(x) && !Number.isNaN(y) && !Number.isNaN(min) && !Number.isNaN(max) && !Number.isNaN(numValue)) {
          let step = 0.1, w = 160, anchor = 'canvas';
          if (args.length === 7 && parseAnchorLiteral(args[6])) anchor = parseAnchorLiteral(args[6]);
          else if (args.length === 8 && parseAnchorLiteral(args[7])) {
            if (!Number.isNaN(parseNumLiteral(args[6]))) step = parseNumLiteral(args[6]);
            anchor = parseAnchorLiteral(args[7]);
          } else {
            if (args[6] !== undefined && !Number.isNaN(parseNumLiteral(args[6]))) step = parseNumLiteral(args[6]);
            if (args[7] !== undefined && !Number.isNaN(parseNumLiteral(args[7]))) w = parseNumLiteral(args[7]);
            if (args[8] !== undefined && parseAnchorLiteral(args[8])) anchor = parseAnchorLiteral(args[8]);
          }
          spec = { kind: 'slider', id, x, y, min, max, numValue, step, w, h: 0, anchor };
        }
      }

      if (spec) {
        controls.push(spec);
        continue;
      }
    }

    if (inFormBlock) continue;
    keptLines.push(raw);
  }

  for (const c of controls) {
    const extra = pendingProps.get(String(c.id || '').toLowerCase());
    if (extra) Object.assign(c, extra);
  }
  while (keptLines.length && !keptLines[0].trim()) keptLines.shift();
  return { controls, userCode: keptLines.join('\n') };
}

export function serializeFormControls(ctrls) {
  if (!ctrls || !ctrls.length) return '';
  const lines = ["' === FORM_LAYOUT ==="];
  for (const c of ctrls) {
    lines.push(formatBasicControlLine(c));
    const pLine = formatPropsComment(c);
    if (pLine) lines.push(pLine);
  }
  lines.push("' === END_FORM_LAYOUT ===");
  return lines.join('\n');
}

export function parseControlsFromCode(source) {
  return splitFormLayout(source).controls;
}

export function createCanvasUI({
  canvas,
  canvasStage,
  uiLayer,
  toolboxEl,
  propsSidebarEl,
  propsBodyEl,
  propsObjSelect,
  propsHelpEl,
  propsDeleteBtn,
  objSelectEl,
  evtSelectEl,
  outEl,
  tabOutput,
  tabDesigner,
  designGridToggle,
  sideModeBadge,
  layoutBarEls,
  editor,
  toCanvasX,
  toCanvasY,
  scaleX,
  scaleY,
  clientToWorld,
  getViewWorld,
  getBgColor,
  setBgColor,
  onSyncEditor,
  onFocusLine,
  onFormChange,
  onStatus,
}) {
  const controls = new Map();
  const formSpecs = new Map();
  const undoStack = [];
  const clickedQueue = new Set();
  const pressedKeys = new Set();
  let lastKey = '';
  let waitKeyResolvers = [];
  let designerActive = true; // classic VB6 starts in Design mode!
  let runtimeLocked = false;
  let defaultAnchor = 'canvas';
  let snapGrid = 10;
  let activeTool = 'select';
  let selectedKey = null; // null = Form
  let dragState = null;
  let resizeState = null;
  let eventHandler = null;
  let suppressEditorSync = false;

  function snapshotForm() {
    return [...formSpecs.values()].map((s) => ({ ...s }));
  }

  function pushUndo(snap = null) {
    undoStack.push(snap || snapshotForm());
    if (undoStack.length > 20) undoStack.shift();
  }

  function undoForm() {
    if (!undoStack.length || runtimeLocked) return false;
    const prev = undoStack.pop();
    formSpecs.clear();
    for (const spec of prev) formSpecs.set(keyOf(spec.id), spec);
    for (const ctrl of controls.values()) ctrl.el?.remove();
    controls.clear();
    selectedKey = null;
    applyFormControls();
    saveFormStorage();
    renderProps();
    onStatus?.('Letzte Form-Änderung rückgängig gemacht.');
    return true;
  }

  function keyOf(id) {
    return String(id || '').trim().toLowerCase();
  }

  function toSpec(ctrl) {
    const base = {
      kind: ctrl.kind,
      id: ctrl.id,
      x: ctrl.x,
      y: ctrl.y,
      w: ctrl.w || 0,
      h: ctrl.h || 0,
      anchor: ctrl.anchor || 'canvas',
    };
    if (ctrl.visible === false) base.visible = false;
    if (ctrl.enabled === false) base.enabled = false;
    if (ctrl.color) base.color = ctrl.color;
    if (Number(ctrl.fontSize) > 0) base.fontSize = Math.round(Number(ctrl.fontSize));
    if (ctrl.kind === 'button' || ctrl.kind === 'label') base.label = ctrl.label;
    else if (ctrl.kind === 'checkbox') { base.label = ctrl.label; base.checked = ctrl.checked ? 1 : 0; }
    else if (ctrl.kind === 'slider') {
      base.min = ctrl.min ?? 0;
      base.max = ctrl.max ?? 10;
      base.numValue = ctrl.numValue ?? 0;
      base.step = ctrl.step ?? 0.1;
    } else {
      base.value = ctrl.value || '';
    }
    return base;
  }

  function updateLayoutBar() {
    if (!layoutBarEls?.bar) return;
    const list = [...formSpecs.values()];
    layoutBarEls.bar.hidden = list.length === 0;
    if (layoutBarEls.count) layoutBarEls.count.textContent = list.length === 1 ? '1 Element' : `${list.length} Elemente`;
    if (layoutBarEls.preview) layoutBarEls.preview.textContent = list.map((c) => {
      const pLine = formatPropsComment(c);
      return pLine ? `${formatBasicControlLine(c)}\n${pLine}` : formatBasicControlLine(c);
    }).join('\n');
  }

  function saveFormStorage() {
    try {
      const list = [...formSpecs.values()];
      if (list.length) localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(list));
      else localStorage.removeItem(FORM_STORAGE_KEY);
    } catch {}
    updateLayoutBar();
    refreshObjectSelectors();
    onFormChange?.();
  }

  if (layoutBarEls?.toggle && layoutBarEls?.preview) {
    layoutBarEls.toggle.addEventListener('click', () => {
      const nextHidden = !layoutBarEls.preview.hidden;
      layoutBarEls.preview.hidden = nextHidden;
      layoutBarEls.toggle.textContent = nextHidden ? 'anzeigen' : 'ausblenden';
    });
  }

  function isEditorOrFormFocus(target) {
    if (!target || typeof target.closest !== 'function') return false;
    if (target === editor) return true;
    if (target.closest('#aiPrompt, #saveName, #vbPropsSidebar, .vb-obj-bar, .admin-shell')) return true;
    const tag = String(target.tagName || '').toLowerCase();
    if (tag === 'textarea' || tag === 'select') return true;
    if (tag === 'input' && !target.closest('#canvasUiLayer')) return true;
    return false;
  }

  function setEventHandler(fn) {
    eventHandler = typeof fn === 'function' ? fn : null;
  }

  function setHelp(propName) {
    if (!propsHelpEl) return;
    propsHelpEl.textContent = PROP_HELP[propName] || 'Wähle eine Eigenschaft, um die Erklärung zu sehen.';
  }

  /* ----------------------- mode switching (VB6) ---------------------- */

  function applyModeUI() {
    const inDesign = designerActive && !runtimeLocked;
    if (toolboxEl) toolboxEl.classList.toggle('is-locked', runtimeLocked);
    if (propsSidebarEl) propsSidebarEl.classList.toggle('is-locked', runtimeLocked);
    if (canvasStage) canvasStage.classList.toggle('is-design-mode', inDesign);
    if (uiLayer) {
      uiLayer.classList.toggle('is-designer', inDesign);
      uiLayer.classList.toggle('is-runtime', runtimeLocked);
    }
    if (tabDesigner) {
      tabDesigner.disabled = runtimeLocked;
      tabDesigner.setAttribute('aria-selected', inDesign ? 'true' : 'false');
    }
    if (tabOutput) tabOutput.setAttribute('aria-selected', inDesign ? 'false' : 'true');
    if (designGridToggle) {
      designGridToggle.disabled = runtimeLocked;
      designGridToggle.setAttribute('aria-pressed', inDesign ? 'true' : 'false');
    }
    if (sideModeBadge) {
      sideModeBadge.textContent = runtimeLocked ? 'Run' : 'Design';
      sideModeBadge.classList.toggle('is-run', runtimeLocked);
    }
    if (propsSidebarEl && typeof propsSidebarEl.hidden === 'boolean' && propsSidebarEl.dataset?.autoHide === 'true') {
      propsSidebarEl.hidden = runtimeLocked;
    }
  }

  function setTab(tab) {
    if (runtimeLocked) {
      designerActive = false;
      applyModeUI();
      return;
    }
    designerActive = tab === 'designer';
    applyModeUI();
    if (designerActive) syncFromEditor();
    syncPositions();
    renderProps();
  }

  function setRuntimeLocked(locked) {
    runtimeLocked = Boolean(locked);
    if (runtimeLocked) {
      designerActive = false;
      selectedKey = null;
    } else {
      designerActive = true;
    }
    applyModeUI();
    syncPositions();
    refreshObjectSelectors();
    renderProps();
  }

  /* ----------------------- keyboard & form events -------------------- */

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
    const insideCanvasInput = Boolean(e.target?.closest?.('#canvasUiLayer input'));
    if (insideCanvasInput) {
      if (e.key === 'Enter') {
        lastKey = 'Enter';
        dispatchKeyToWaiters('Enter');
        const wrap = e.target.closest?.('.canvas-ui-item');
        if (wrap?.dataset?.uiId) eventHandler?.('enter', wrap.dataset.uiId);
      }
      return;
    }

    // Design-mode keyboard shortcuts (nudging, Delete, Ctrl/Cmd+D duplicate, Ctrl/Cmd+Z undo)
    if (designerActive && !runtimeLocked && !isEditorOrFormFocus(e.target)) {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && String(e.key).toLowerCase() === 'z') {
        if (undoForm()) { e.preventDefault?.(); return; }
      }
    }
    if (designerActive && !runtimeLocked && selectedKey && !isEditorOrFormFocus(e.target)) {
      const ctrl = controls.get(selectedKey);
      if (ctrl) {
        if ((e.metaKey || e.ctrlKey) && String(e.key).toLowerCase() === 'd') {
          e.preventDefault?.();
          duplicateControl(ctrl);
          return;
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault?.();
          deleteSelected();
          return;
        }
        const step = e.shiftKey ? 10 : 1;
        const axisStep = e.shiftKey ? 1 : 0.2;
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
          e.preventDefault?.();
          if (ctrl.anchor === 'axis') {
            if (e.key === 'ArrowLeft') ctrl.x = roundNice(ctrl.x - axisStep);
            if (e.key === 'ArrowRight') ctrl.x = roundNice(ctrl.x + axisStep);
            if (e.key === 'ArrowUp') ctrl.y = roundNice(ctrl.y + axisStep);
            if (e.key === 'ArrowDown') ctrl.y = roundNice(ctrl.y - axisStep);
          } else {
            if (e.key === 'ArrowLeft') ctrl.x = Math.max(0, Math.round(ctrl.x - step));
            if (e.key === 'ArrowRight') ctrl.x = Math.round(ctrl.x + step);
            if (e.key === 'ArrowUp') ctrl.y = Math.max(0, Math.round(ctrl.y - step));
            if (e.key === 'ArrowDown') ctrl.y = Math.round(ctrl.y + step);
          }
          positionOne(ctrl);
          upsertControlInEditor(ctrl);
          renderProps(true);
          return;
        }
      }
    }

    if (isEditorOrFormFocus(e.target)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const k = String(e.key || '');
    if (!k) return;
    if (e.defaultPrevented && /^F\d+$/.test(k)) return;
    lastKey = k;
    pressedKeys.add(normKeyName(k));
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k) && (waitKeyResolvers.length > 0 || runtimeLocked)) {
      e.preventDefault?.();
    }
    dispatchKeyToWaiters(k);
    if (runtimeLocked) eventHandler?.('form_keydown', 'Form');
  }

  function handleWindowKeyUp(e) { pressedKeys.delete(normKeyName(e.key)); }
  function handleWindowBlur() { pressedKeys.clear(); }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleWindowKeyDown);
    window.addEventListener('keyup', handleWindowKeyUp);
    window.addEventListener('blur', handleWindowBlur);
  }

  /* ------------------ object & event dropdown selectors -------------- */

  function hasSubInEditor(subName) {
    if (!editor) return false;
    const re = new RegExp(`^[ \\t]*SUB\\s+${escapeRegExp(subName)}\\b`, 'im');
    return re.test(editor.value);
  }

  function refreshObjectSelectors() {
    const items = [...formSpecs.values()];
    const curObj = selectedKey && controls.has(selectedKey) ? controls.get(selectedKey).id : 'Form';
    if (objSelectEl) {
      objSelectEl.innerHTML =
        `<option value="Form" ${curObj === 'Form' ? 'selected' : ''}>(Form)</option>` +
        items.map((c) => `<option value="${escapeAttr(c.id)}" ${c.id === curObj ? 'selected' : ''}>${escapeAttr(c.id)} (${escapeAttr(c.kind)})</option>`).join('');
    }
    if (propsObjSelect) {
      propsObjSelect.innerHTML =
        `<option value="Form" ${curObj === 'Form' ? 'selected' : ''}>Form (Zeichenfläche)</option>` +
        items.map((c) => `<option value="${escapeAttr(c.id)}" ${c.id === curObj ? 'selected' : ''}>${escapeAttr(c.id)} · ${escapeAttr(c.kind)}</option>`).join('');
    }
    refreshEventSelector();
  }

  function refreshEventSelector() {
    if (!evtSelectEl) return;
    const ctrl = selectedKey ? controls.get(selectedKey) : null;
    const objId = ctrl ? ctrl.id : 'Form';
    const evts = EVENTS_BY_KIND[ctrl ? ctrl.kind : 'form'] || ['Click'];
    evtSelectEl.innerHTML =
      '<option value="">Event wählen…</option>' +
      evts
        .map((ev) => {
          const exists = hasSubInEditor(`${objId}_${ev}`);
          const mark = exists ? '● ' : '';
          const cls = exists ? ' class="evt-exists"' : '';
          const hint = MOUSE_ONLY_EVENTS.has(ev) ? ' (Maus)' : '';
          return `<option value="${escapeAttr(ev)}"${cls}>${mark}${escapeAttr(ev)}${hint}</option>`;
        })
        .join('');
  }

  function jumpToEvent(objId, eventName) {
    if (!editor || !objId || !eventName) return;
    const subName = `${objId}_${eventName}`;
    const subRe = new RegExp(`^[ \\t]*SUB\\s+${escapeRegExp(subName)}\\b`, 'i');
    let lines = editor.value.split('\n');
    let subLineIdx = lines.findIndex((l) => subRe.test(l));

    if (subLineIdx === -1) {
      const stub = `\n\nSUB ${subName}()\n  \nEND SUB`;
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
      refreshEventSelector();
      onFocusLine?.(bodyLineIdx, { caretEnd: true });
    }
  }

  /* ----------------------- control DOM rendering --------------------- */

  function selectControl(id) {
    selectedKey = id && id !== 'Form' ? keyOf(id) : null;
    for (const [k, ctrl] of controls) {
      ctrl.el?.classList.toggle('is-selected', k === selectedKey && designerActive && !runtimeLocked);
    }
    refreshObjectSelectors();
    renderProps();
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
        if (designerActive && !runtimeLocked) { e.preventDefault(); return; }
        clickedQueue.add(keyOf(ctrl.id));
        eventHandler?.('click', ctrl.id);
      });
      main.addEventListener('dblclick', () => { if (runtimeLocked) eventHandler?.('dblclick', ctrl.id); });
      main.addEventListener('pointerenter', () => { if (runtimeLocked) eventHandler?.('mouseenter', ctrl.id); });
      main.addEventListener('pointerleave', () => { if (runtimeLocked) eventHandler?.('mouseleave', ctrl.id); });
    } else if (ctrl.kind === 'label') {
      main = document.createElement('div');
      main.className = 'canvas-ui-label';
      main.textContent = ctrl.label || 'Label';
      main.addEventListener('click', () => { if (runtimeLocked) eventHandler?.('click', ctrl.id); });
      main.addEventListener('dblclick', () => { if (runtimeLocked) eventHandler?.('dblclick', ctrl.id); });
    } else if (ctrl.kind === 'checkbox') {
      main = document.createElement('label');
      main.className = 'canvas-ui-checkbox';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = Boolean(ctrl.checked);
      const span = document.createElement('span');
      span.textContent = ctrl.label || 'Option';
      box.addEventListener('change', () => {
        ctrl.checked = box.checked ? 1 : 0;
        if (runtimeLocked) {
          // Dispatch single 'change' event; runtime falls back to _Click only if _Change does not exist.
          eventHandler?.('change', ctrl.id);
        }
      });
      main.append(box, span);
      ctrl.boxEl = box;
      ctrl.textEl = span;
    } else if (ctrl.kind === 'slider') {
      main = document.createElement('div');
      main.className = 'canvas-ui-slider';
      const range = document.createElement('input');
      range.type = 'range';
      range.min = String(ctrl.min ?? 0);
      range.max = String(ctrl.max ?? 10);
      range.step = String(ctrl.step ?? 0.1);
      range.value = String(ctrl.numValue ?? 0);
      const readout = document.createElement('span');
      readout.className = 'canvas-ui-slider-val';
      readout.textContent = String(ctrl.numValue ?? 0);
      range.addEventListener('input', () => {
        ctrl.numValue = Number(range.value);
        readout.textContent = String(roundNice(ctrl.numValue));
        if (runtimeLocked) eventHandler?.('change', ctrl.id);
      });
      main.append(range, readout);
      ctrl.rangeEl = range;
      ctrl.valEl = readout;
    } else {
      main = document.createElement('input');
      main.type = 'text';
      main.className = 'canvas-ui-input';
      main.value = ctrl.value || '';
      main.placeholder = ctrl.id;
      main.addEventListener('input', () => {
        ctrl.value = main.value;
        if (runtimeLocked) eventHandler?.('change', ctrl.id);
      });
      main.addEventListener('focus', () => { if (runtimeLocked) eventHandler?.('focus', ctrl.id); });
      main.addEventListener('blur', () => { if (runtimeLocked) eventHandler?.('blur', ctrl.id); });
    }

    const badge = document.createElement('span');
    badge.className = 'canvas-ui-namebadge';
    badge.textContent = ctrl.id;
    wrap.append(main, badge);

    // 8 Resize Handles (shown only on selected control in Design mode!)
    for (const dir of HANDLES) {
      const h = document.createElement('span');
      h.className = `ui-handle h-${dir}`;
      h.dataset.handle = dir;
      h.addEventListener('pointerdown', (e) => {
        if (!designerActive || runtimeLocked) return;
        e.preventDefault();
        e.stopPropagation();
        const cRect = canvas.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const W = canvas.width / dpr || cRect.width || 640;
        const H = canvas.height / dpr || cRect.height || 440;
        const curW = parseFloat(wrap.style.width) || wrap.offsetWidth || 120;
        const curH = parseFloat(wrap.style.height) || wrap.offsetHeight || 36;
        resizeState = {
          ctrl, dir,
          startSnapshot: snapshotForm(),
          startClientX: e.clientX, startClientY: e.clientY,
          startX: ctrl.x, startY: ctrl.y,
          startPxW: curW, startPxH: curH,
          W, H,
          cRectW: cRect.width || W, cRectH: cRect.height || H,
          moved: false,
          pointerId: e.pointerId,
        };
        h.setPointerCapture?.(e.pointerId);
      });
      h.addEventListener('pointermove', (e) => {
        if (!resizeState || resizeState.ctrl !== ctrl || resizeState.dir !== dir) return;
        const dx = ((e.clientX - resizeState.startClientX) / resizeState.cRectW) * resizeState.W;
        const dy = ((e.clientY - resizeState.startClientY) / resizeState.cRectH) * resizeState.H;
        let nextW = resizeState.startPxW;
        let nextH = resizeState.startPxH;
        let nextX = resizeState.startX;
        let nextY = resizeState.startY;
        if (dir.includes('e')) nextW = Math.max(48, resizeState.startPxW + dx);
        if (dir.includes('w')) {
          nextW = Math.max(48, resizeState.startPxW - dx);
          if (ctrl.anchor !== 'axis') nextX = Math.max(0, resizeState.startX + (resizeState.startPxW - nextW));
        }
        if (dir.includes('s')) nextH = Math.max(24, resizeState.startPxH + dy);
        if (dir.includes('n')) {
          nextH = Math.max(24, resizeState.startPxH - dy);
          if (ctrl.anchor !== 'axis') nextY = Math.max(0, resizeState.startY + (resizeState.startPxH - nextH));
        }
        if (ctrl.anchor === 'axis') {
          const vw = getViewWorld();
          ctrl.w = roundNice((nextW / resizeState.W) * (vw.xmax - vw.xmin));
          ctrl.h = roundNice((nextH / resizeState.H) * (vw.ymax - vw.ymin));
        } else {
          const g = snapGrid > 1 ? snapGrid : 1;
          ctrl.w = Math.round(nextW / g) * g;
          ctrl.h = Math.round(nextH / g) * g;
          ctrl.x = Math.round(nextX / g) * g;
          ctrl.y = Math.round(nextY / g) * g;
        }
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) resizeState.moved = true;
        positionOne(ctrl);
        renderProps(true);
      });
      const endResize = (e) => {
        if (!resizeState || resizeState.ctrl !== ctrl) return;
        const { moved, startSnapshot } = resizeState;
        try { h.releasePointerCapture?.(e.pointerId); } catch {}
        resizeState = null;
        if (moved && startSnapshot) pushUndo(startSnapshot);
        upsertControlInEditor(ctrl);
      };
      h.addEventListener('pointerup', endResize);
      h.addEventListener('pointercancel', endResize);
      wrap.appendChild(h);
    }

    wrap.addEventListener('dblclick', (e) => {
      if (!designerActive || runtimeLocked) return;
      e.preventDefault();
      e.stopPropagation();
      const defaultEv = (EVENTS_BY_KIND[ctrl.kind] || ['Click'])[0];
      jumpToEvent(ctrl.id, defaultEv);
    });

    wrap.addEventListener('pointerdown', (e) => {
      if (!designerActive || runtimeLocked) return;
      if (e.target.closest?.('.ui-handle')) return;
      e.preventDefault();
      e.stopPropagation();
      selectControl(ctrl.id);
      dragState = {
        ctrl,
        startSnapshot: snapshotForm(),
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
        const g = snapGrid > 1 ? snapGrid : 1;
        ctrl.x = Math.max(0, Math.min(Math.round(W - 40), Math.round((dragState.startX + dxPx) / g) * g));
        ctrl.y = Math.max(0, Math.min(Math.round(H - 24), Math.round((dragState.startY + dyPx) / g) * g));
      }
      positionOne(ctrl);
      renderProps(true);
    });
    const finishDrag = (e) => {
      if (!dragState || dragState.ctrl !== ctrl) return;
      const { moved, startSnapshot } = dragState;
      wrap.classList.remove('is-dragging');
      try { wrap.releasePointerCapture?.(e.pointerId); } catch {}
      dragState = null;
      if (moved) {
        if (startSnapshot) pushUndo(startSnapshot);
        upsertControlInEditor(ctrl);
      }
    };
    wrap.addEventListener('pointerup', finishDrag);
    wrap.addEventListener('pointercancel', finishDrag);

    uiLayer.appendChild(wrap);
    ctrl.el = wrap;
    ctrl.mainEl = main;
    ctrl.badgeEl = badge;
    applyVisualProps(ctrl);
    return wrap;
  }

  function applyVisualProps(ctrl) {
    if (!ctrl.el) return;
    ctrl.el.hidden = ctrl.visible === false;
    if (ctrl.mainEl) {
      if (ctrl.kind === 'checkbox' && ctrl.boxEl) ctrl.boxEl.disabled = ctrl.enabled === false;
      else if (ctrl.kind === 'slider' && ctrl.rangeEl) ctrl.rangeEl.disabled = ctrl.enabled === false;
      else if ('disabled' in ctrl.mainEl) ctrl.mainEl.disabled = ctrl.enabled === false;
      if (ctrl.color) {
        if (ctrl.kind === 'button') {
          ctrl.mainEl.style.background = ctrl.color;
          ctrl.mainEl.style.borderColor = ctrl.color;
        } else {
          ctrl.mainEl.style.color = ctrl.color;
        }
      }
      if (ctrl.fontSize > 0) ctrl.mainEl.style.fontSize = `${ctrl.fontSize}px`;
    }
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

    const autoMinW = ctrl.kind === 'button' ? 96 : ctrl.kind === 'slider' ? 140 : ctrl.kind === 'label' ? 60 : 110;
    const minW = ctrl.w > 0 ? 40 : autoMinW;
    const minH = ctrl.h > 0 ? 22 : (ctrl.kind === 'label' ? 24 : 30);

    if (ctrl.anchor === 'axis') {
      const pxLeft = offsetX + toCanvasX(ctrl.x, vw) * sxPx;
      const pxTop = offsetY + toCanvasY(ctrl.y, vw) * syPx;
      const rawW = ctrl.w ? Math.abs(scaleX(ctrl.w, vw)) * sxPx : 0;
      const rawH = ctrl.h ? Math.abs(scaleY(ctrl.h, vw)) * syPx : 0;
      const pxW = Math.max(minW, Math.min(480, rawW || autoMinW));
      const pxH = Math.max(minH, Math.min(180, rawH || minH));
      ctrl.el.style.left = `${Math.round(pxLeft - pxW / 2)}px`;
      ctrl.el.style.top = `${Math.round(pxTop - pxH / 2)}px`;
      ctrl.el.style.width = rawW ? `${Math.round(pxW)}px` : 'auto';
      ctrl.el.style.minWidth = `${minW}px`;
      ctrl.el.style.height = `${Math.round(pxH)}px`;
    } else {
      const rawW = ctrl.w ? ctrl.w * sxPx : 0;
      const rawH = ctrl.h ? ctrl.h * syPx : 0;
      const maxAllowW = Math.max(40, cRect.width - 8);
      const pxW = Math.max(Math.min(minW, maxAllowW), Math.min(maxAllowW, Math.min(620, rawW || autoMinW)));
      const pxH = Math.max(minH, Math.min(180, rawH || minH));
      // Anchor lower vbCanvas HUD controls cleanly to the bottom edge so menus never float across the middle on taller canvases!
      const isBottomHud = ctrl.y >= 260;
      const rawTop = isBottomHud ? H - (440 - ctrl.y) : ctrl.y;
      const clampedTop = Math.max(0, Math.min(H - pxH - 2, rawTop));
      const clampedLeft = Math.max(0, Math.min(Math.max(0, W - pxW / Math.max(0.1, sxPx)), ctrl.x));
      ctrl.el.style.left = `${Math.round(offsetX + clampedLeft * sxPx)}px`;
      ctrl.el.style.top = `${Math.round(offsetY + clampedTop * syPx)}px`;
      ctrl.el.style.width = rawW ? `${Math.round(pxW)}px` : 'auto';
      ctrl.el.style.minWidth = `${Math.min(minW, maxAllowW)}px`;
      ctrl.el.style.height = `${Math.round(pxH)}px`;
    }
    ctrl.el.dataset.uiId = ctrl.id;
    if (ctrl.badgeEl) ctrl.badgeEl.textContent = ctrl.id;
    ctrl.el.classList.toggle('is-selected', keyOf(ctrl.id) === selectedKey && designerActive && !runtimeLocked);
  }

  function syncPositions() {
    if (!uiLayer) return;
    applyModeUI();
    for (const ctrl of controls.values()) positionOne(ctrl);
  }

  /* ------------------ VB6 Scrollable Properties Sidebar -------------- */

  function addPropRow(label, inputEl, helpKey) {
    const tr = document.createElement('div');
    tr.className = 'vb-prop-row';
    const k = document.createElement('span');
    k.className = 'vb-prop-key';
    k.textContent = label;
    const v = document.createElement('div');
    v.className = 'vb-prop-val';
    v.appendChild(inputEl);
    tr.append(k, v);
    const focusHelp = () => setHelp(helpKey || label);
    tr.addEventListener('click', focusHelp);
    inputEl.addEventListener?.('focus', focusHelp);
    propsBodyEl.appendChild(tr);
  }

  function makeTextInput(val, onChange) {
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = String(val ?? '');
    inp.addEventListener('input', () => onChange(inp.value, false));
    inp.addEventListener('change', () => onChange(inp.value, true));
    return inp;
  }

  function makeNumInput(val, placeholder, onChange) {
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.step = 'any';
    inp.placeholder = placeholder || '';
    inp.value = val !== undefined && val !== null && val !== '' ? String(val) : '';
    inp.addEventListener('change', () => onChange(inp.value === '' ? 0 : Number(inp.value)));
    return inp;
  }

  function makeBoolInput(checked, onChange) {
    const inp = document.createElement('input');
    inp.type = 'checkbox';
    inp.checked = Boolean(checked);
    inp.addEventListener('change', () => onChange(inp.checked));
    return inp;
  }

  function renderProps(coordsOnly = false) {
    if (!propsBodyEl) return;
    const ctrl = selectedKey ? controls.get(selectedKey) : null;
    if (propsDeleteBtn) propsDeleteBtn.disabled = !ctrl || runtimeLocked;

    if (coordsOnly && ctrl) {
      const xInp = propsBodyEl.querySelector?.('[data-prop="x"]');
      const yInp = propsBodyEl.querySelector?.('[data-prop="y"]');
      const wInp = propsBodyEl.querySelector?.('[data-prop="w"]');
      const hInp = propsBodyEl.querySelector?.('[data-prop="h"]');
      if (xInp) xInp.value = String(ctrl.anchor === 'axis' ? roundNice(ctrl.x) : Math.round(ctrl.x));
      if (yInp) yInp.value = String(ctrl.anchor === 'axis' ? roundNice(ctrl.y) : Math.round(ctrl.y));
      if (wInp) wInp.value = ctrl.w ? String(roundNice(ctrl.w)) : '';
      if (hInp) hInp.value = ctrl.h ? String(roundNice(ctrl.h)) : '';
      return;
    }

    propsBodyEl.innerHTML = '';
    if (typeof document === 'undefined') return;

    if (!ctrl) {
      // Show Form properties!
      const bg = makeTextInput(getBgColor?.() || '#fffdf9', (v) => setBgColor?.(v));
      addPropRow('BackColor', bg, 'BackColor');
      const gridSel = document.createElement('select');
      for (const g of [1, 8, 10, 20]) {
        const o = document.createElement('option');
        o.value = String(g);
        o.textContent = g === 1 ? 'Aus (1 px)' : `${g} px Raster`;
        if (snapGrid === g) o.selected = true;
        gridSel.appendChild(o);
      }
      gridSel.addEventListener('change', () => { snapGrid = Number(gridSel.value) || 1; });
      addPropRow('GridSize', gridSel, 'Left');
      setHelp('BackColor');
      return;
    }

    const nameInp = makeTextInput(ctrl.id, (v, commit) => {
      if (!commit) return;
      const oldId = ctrl.id;
      const nextId = sanitizeId(v);
      if (!nextId) {
        onStatus?.('Name darf nicht leer sein.', true);
        nameInp.value = oldId;
        return;
      }
      if (keyOf(nextId) === keyOf(oldId)) { nameInp.value = oldId; return; }
      if (controls.has(keyOf(nextId))) {
        onStatus?.(`Name „${nextId}“ ist schon vergeben.`, true);
        nameInp.value = oldId;
        return;
      }
      pushUndo();
      controls.delete(keyOf(oldId));
      ctrl.id = nextId;
      controls.set(keyOf(nextId), ctrl);
      selectedKey = keyOf(nextId);
      renameControlInEditor(oldId, ctrl);
      positionOne(ctrl);
      refreshObjectSelectors();
      onStatus?.(`Umbenannt: „${oldId}“ → „${nextId}“.`);
    });
    nameInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); nameInp.blur(); }
    });
    addPropRow('Name', nameInp, 'Name');

    if (ctrl.kind === 'button' || ctrl.kind === 'label' || ctrl.kind === 'checkbox') {
      addPropRow('Text', makeTextInput(ctrl.label ?? '', (v) => {
        ctrl.label = v;
        if (ctrl.kind === 'checkbox' && ctrl.textEl) ctrl.textEl.textContent = v;
        else if (ctrl.mainEl) ctrl.mainEl.textContent = v || (ctrl.kind === 'button' ? 'Button' : 'Label');
        positionOne(ctrl);
        upsertControlInEditor(ctrl);
      }), 'Text');
    } else if (ctrl.kind === 'textbox') {
      addPropRow('Text', makeTextInput(ctrl.value ?? '', (v) => {
        ctrl.value = v;
        if (ctrl.mainEl) ctrl.mainEl.value = v;
        upsertControlInEditor(ctrl);
      }), 'Text');
    }

    if (ctrl.kind === 'checkbox') {
      addPropRow('Checked', makeBoolInput(ctrl.checked, (ch) => {
        ctrl.checked = ch ? 1 : 0;
        if (ctrl.boxEl) ctrl.boxEl.checked = ch;
        upsertControlInEditor(ctrl);
      }), 'Checked');
    }

    if (ctrl.kind === 'slider') {
      addPropRow('Min', makeNumInput(ctrl.min, '0', (n) => { ctrl.min = n; if (ctrl.rangeEl) ctrl.rangeEl.min = String(n); upsertControlInEditor(ctrl); }), 'Min');
      addPropRow('Max', makeNumInput(ctrl.max, '10', (n) => { ctrl.max = n; if (ctrl.rangeEl) ctrl.rangeEl.max = String(n); upsertControlInEditor(ctrl); }), 'Max');
      addPropRow('Value', makeNumInput(ctrl.numValue, '1', (n) => { ctrl.numValue = n; if (ctrl.rangeEl) ctrl.rangeEl.value = String(n); if (ctrl.valEl) ctrl.valEl.textContent = String(roundNice(n)); upsertControlInEditor(ctrl); }), 'Value');
      addPropRow('Step', makeNumInput(ctrl.step, '0.1', (n) => { ctrl.step = n > 0 ? n : 0.1; if (ctrl.rangeEl) ctrl.rangeEl.step = String(ctrl.step); upsertControlInEditor(ctrl); }), 'Step');
    }

    const xInp = makeNumInput(ctrl.anchor === 'axis' ? roundNice(ctrl.x) : Math.round(ctrl.x), '0', (n) => { ctrl.x = n; positionOne(ctrl); upsertControlInEditor(ctrl); });
    xInp.dataset.prop = 'x';
    addPropRow('Left', xInp, 'Left');

    const yInp = makeNumInput(ctrl.anchor === 'axis' ? roundNice(ctrl.y) : Math.round(ctrl.y), '0', (n) => { ctrl.y = n; positionOne(ctrl); upsertControlInEditor(ctrl); });
    yInp.dataset.prop = 'y';
    addPropRow('Top', yInp, 'Top');

    const wInp = makeNumInput(ctrl.w || '', 'auto', (n) => { ctrl.w = Math.max(0, n); positionOne(ctrl); upsertControlInEditor(ctrl); });
    wInp.dataset.prop = 'w';
    addPropRow('Width', wInp, 'Width');

    const hInp = makeNumInput(ctrl.h || '', 'auto', (n) => { ctrl.h = Math.max(0, n); positionOne(ctrl); upsertControlInEditor(ctrl); });
    hInp.dataset.prop = 'h';
    addPropRow('Height', hInp, 'Height');

    const aSel = document.createElement('select');
    aSel.innerHTML = `<option value="canvas" ${ctrl.anchor === 'canvas' ? 'selected' : ''}>vbCanvas (px)</option><option value="axis" ${ctrl.anchor === 'axis' ? 'selected' : ''}>vbAxis (Achse)</option>`;
    aSel.addEventListener('change', () => {
      const nextAnchor = aSel.value === 'axis' ? 'axis' : 'canvas';
      if (nextAnchor === ctrl.anchor) return;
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
      ctrl.w = 0; ctrl.h = 0; ctrl.anchor = nextAnchor;
      positionOne(ctrl); upsertControlInEditor(ctrl); renderProps();
    });
    addPropRow('Anchor', aSel, 'Anchor');

    addPropRow('Visible', makeBoolInput(ctrl.visible !== false, (v) => { ctrl.visible = v; applyVisualProps(ctrl); upsertControlInEditor(ctrl); }), 'Visible');
    addPropRow('Enabled', makeBoolInput(ctrl.enabled !== false, (v) => { ctrl.enabled = v; applyVisualProps(ctrl); upsertControlInEditor(ctrl); }), 'Enabled');

    const cInp = document.createElement('input');
    cInp.type = 'color';
    cInp.value = ctrl.color && /^#[0-9a-f]{6}$/i.test(ctrl.color) ? ctrl.color : (ctrl.kind === 'button' ? '#e06a3d' : '#2c2a28');
    cInp.addEventListener('input', () => { ctrl.color = cInp.value; applyVisualProps(ctrl); upsertControlInEditor(ctrl); });
    addPropRow('Color', cInp, 'Color');

    addPropRow('FontSize', makeNumInput(ctrl.fontSize || '', '14', (n) => { ctrl.fontSize = Math.max(8, Math.min(48, n || 0)); applyVisualProps(ctrl); upsertControlInEditor(ctrl); }), 'FontSize');
  }

  /* ----------------------- runtime BASIC API ------------------------- */

  function upsertRecord(kind, id, fields) {
    const cleanId = String(id || kind).trim();
    const k = keyOf(cleanId);
    let ctrl = controls.get(k);
    if (!ctrl || ctrl.kind !== kind) {
      if (ctrl?.el) ctrl.el.remove();
      ctrl = { kind, id: cleanId, w: 0, h: 0, anchor: 'canvas', visible: true, enabled: true, el: null, mainEl: null, badgeEl: null, ...fields };
      controls.set(k, ctrl);
      createControlElement(ctrl);
    } else {
      Object.assign(ctrl, fields, { id: cleanId });
      if (kind === 'button' || kind === 'label') {
        if (ctrl.mainEl && ctrl.mainEl.textContent !== ctrl.label) ctrl.mainEl.textContent = ctrl.label;
      } else if (kind === 'checkbox') {
        if (ctrl.boxEl) ctrl.boxEl.checked = Boolean(ctrl.checked);
        if (ctrl.textEl) ctrl.textEl.textContent = ctrl.label;
      } else if (kind === 'slider') {
        if (ctrl.rangeEl) {
          ctrl.rangeEl.min = String(ctrl.min);
          ctrl.rangeEl.max = String(ctrl.max);
          ctrl.rangeEl.step = String(ctrl.step);
          ctrl.rangeEl.value = String(ctrl.numValue);
        }
        if (ctrl.valEl) ctrl.valEl.textContent = String(roundNice(ctrl.numValue));
      } else if (kind === 'textbox' && fields.value !== undefined && !runtimeLocked && ctrl.mainEl) {
        ctrl.mainEl.value = String(fields.value);
      }
      applyVisualProps(ctrl);
    }
    positionOne(ctrl);
    return ctrl;
  }

  const upsertButton = (id, label, x, y, w = 0, h = 0, anchor = 'canvas') =>
    upsertRecord('button', id, { label: String(label ?? id), x: Number(x) || 0, y: Number(y) || 0, w: Number(w) || 0, h: Number(h) || 0, anchor: anchor === 'axis' ? 'axis' : 'canvas' });

  const upsertLabel = (id, label, x, y, w = 0, h = 0, anchor = 'canvas') =>
    upsertRecord('label', id, { label: String(label ?? id), x: Number(x) || 0, y: Number(y) || 0, w: Number(w) || 0, h: Number(h) || 0, anchor: anchor === 'axis' ? 'axis' : 'canvas' });

  const upsertTextbox = (id, x, y, w = 0, h = 0, initialText = null, anchor = 'canvas') => {
    const f = { x: Number(x) || 0, y: Number(y) || 0, w: Number(w) || 0, h: Number(h) || 0, anchor: anchor === 'axis' ? 'axis' : 'canvas' };
    if (initialText !== null) f.value = String(initialText);
    return upsertRecord('textbox', id, f);
  };

  const upsertCheckbox = (id, label, x, y, checked = 0, anchor = 'canvas') =>
    upsertRecord('checkbox', id, { label: String(label ?? id), x: Number(x) || 0, y: Number(y) || 0, checked: toTruthy(checked) ? 1 : 0, anchor: anchor === 'axis' ? 'axis' : 'canvas' });

  const upsertSlider = (id, x, y, min = 0, max = 10, val = 1, step = 0.1, w = 160, anchor = 'canvas') =>
    upsertRecord('slider', id, { x: Number(x) || 0, y: Number(y) || 0, min: Number(min), max: Number(max), numValue: Number(val), step: Number(step) > 0 ? Number(step) : 0.1, w: Number(w) || 160, anchor: anchor === 'axis' ? 'axis' : 'canvas' });

  function setText(id, value) {
    const ctrl = controls.get(keyOf(id));
    if (!ctrl) return;
    const str = String(value ?? '');
    if (ctrl.kind === 'button' || ctrl.kind === 'label') {
      ctrl.label = str;
      if (ctrl.mainEl) ctrl.mainEl.textContent = str;
    } else if (ctrl.kind === 'checkbox') {
      ctrl.label = str;
      if (ctrl.textEl) ctrl.textEl.textContent = str;
    } else {
      ctrl.value = str;
      if (ctrl.mainEl) ctrl.mainEl.value = str;
    }
    positionOne(ctrl);
  }

  function getText(id) {
    const ctrl = controls.get(keyOf(id));
    if (!ctrl) return '';
    if (ctrl.kind === 'button' || ctrl.kind === 'label' || ctrl.kind === 'checkbox') return String(ctrl.label || '');
    if (ctrl.kind === 'slider') return String(ctrl.numValue ?? 0);
    return String(ctrl.value || '');
  }

  function setVal(id, value) {
    const ctrl = controls.get(keyOf(id));
    if (!ctrl) return;
    if (ctrl.kind === 'checkbox') {
      ctrl.checked = toTruthy(value) ? 1 : 0;
      if (ctrl.boxEl) ctrl.boxEl.checked = Boolean(ctrl.checked);
    } else if (ctrl.kind === 'slider') {
      const n = Number(value);
      if (Number.isFinite(n)) {
        ctrl.numValue = n;
        if (ctrl.rangeEl) ctrl.rangeEl.value = String(n);
        if (ctrl.valEl) ctrl.valEl.textContent = String(roundNice(n));
      }
    } else {
      setText(id, value);
    }
  }

  function getVal(id) {
    const ctrl = controls.get(keyOf(id));
    if (!ctrl) return 0;
    if (ctrl.kind === 'checkbox') return ctrl.checked ? 1 : 0;
    if (ctrl.kind === 'slider') return Number(ctrl.numValue) || 0;
    return Number(getText(id)) || 0;
  }

  function setProp(id, prop, value) {
    const ctrl = controls.get(keyOf(id));
    if (!ctrl) {
      if (keyOf(id) === 'form' && String(prop).toLowerCase() === 'backcolor') setBgColor?.(parseColorCss(value));
      return;
    }
    const p = String(prop || '').toLowerCase();
    if (p === 'text' || p === 'caption') { setText(id, value); return; }
    if (p === 'value') { ctrl.kind === 'slider' || ctrl.kind === 'checkbox' ? setVal(id, value) : setText(id, value); return; }
    if (p === 'checked') { setVal(id, value); return; }
    if (p === 'min' && ctrl.kind === 'slider') { ctrl.min = Number(value); if (ctrl.rangeEl) ctrl.rangeEl.min = String(ctrl.min); return; }
    if (p === 'max' && ctrl.kind === 'slider') { ctrl.max = Number(value); if (ctrl.rangeEl) ctrl.rangeEl.max = String(ctrl.max); return; }
    if (p === 'step' && ctrl.kind === 'slider') { ctrl.step = Number(value); if (ctrl.rangeEl) ctrl.rangeEl.step = String(ctrl.step); return; }
    if (p === 'left' || p === 'x') { const n = Number(value); if (Number.isFinite(n)) { ctrl.x = n; positionOne(ctrl); } return; }
    if (p === 'top' || p === 'y') { const n = Number(value); if (Number.isFinite(n)) { ctrl.y = n; positionOne(ctrl); } return; }
    if (p === 'width' || p === 'w') { const n = Number(value); if (Number.isFinite(n)) { ctrl.w = Math.max(0, n); positionOne(ctrl); } return; }
    if (p === 'height' || p === 'h') { const n = Number(value); if (Number.isFinite(n)) { ctrl.h = Math.max(0, n); positionOne(ctrl); } return; }
    if (p === 'visible') { ctrl.visible = toTruthy(value); applyVisualProps(ctrl); return; }
    if (p === 'enabled') { ctrl.enabled = toTruthy(value); applyVisualProps(ctrl); return; }
    if (p === 'fontsize') { const n = Number(value); if (Number.isFinite(n)) { ctrl.fontSize = n; applyVisualProps(ctrl); } return; }
    if (p === 'color' || p === 'backcolor') { ctrl.color = parseColorCss(value); applyVisualProps(ctrl); }
  }

  function getProp(id, prop) {
    const ctrl = controls.get(keyOf(id));
    if (!ctrl) return '';
    const p = String(prop || '').toLowerCase();
    if (p === 'text' || p === 'caption') return getText(id);
    if (p === 'value') return ctrl.kind === 'slider' || ctrl.kind === 'checkbox' ? getVal(id) : getText(id);
    if (p === 'checked') return ctrl.checked ? 1 : 0;
    if (p === 'min') return ctrl.min ?? 0;
    if (p === 'max') return ctrl.max ?? 10;
    if (p === 'step') return ctrl.step ?? 0.1;
    if (p === 'left' || p === 'x') return Number(ctrl.x) || 0;
    if (p === 'top' || p === 'y') return Number(ctrl.y) || 0;
    if (p === 'width' || p === 'w') return Number(ctrl.w) || 0;
    if (p === 'height' || p === 'h') return Number(ctrl.h) || 0;
    if (p === 'visible') return ctrl.visible === false ? 0 : 1;
    if (p === 'enabled') return ctrl.enabled === false ? 0 : 1;
    if (p === 'fontsize') return ctrl.fontSize || 14;
    if (p === 'color' || p === 'backcolor') return ctrl.color || '';
    return '';
  }

  function wasClicked(id) {
    const k = keyOf(id);
    if (clickedQueue.has(k)) { clickedQueue.delete(k); return 1; }
    return 0;
  }

  function clear() {
    clickedQueue.clear();
    cancelWaitKey();
    for (const ctrl of controls.values()) ctrl.el?.remove();
    controls.clear();
    selectedKey = null;
    refreshObjectSelectors();
    renderProps();
  }

  /* -------------------- editor sync & management --------------------- */

  function syncFromEditor() {
    if (runtimeLocked || suppressEditorSync || !editor) return;
    const { controls: pasted, userCode } = splitFormLayout(editor.value);
    if (!pasted.length) {
      // Avoid rebuilding controls & Properties sidebar DOM on every normal keystroke!
      refreshEventSelector();
      return;
    }
    pushUndo();
    for (const spec of pasted) formSpecs.set(keyOf(spec.id), spec);
    saveFormStorage();
    suppressEditorSync = true;
    editor.value = userCode;
    suppressEditorSync = false;
    onSyncEditor?.();
    const keepKeys = new Set();
    for (const spec of formSpecs.values()) {
      const k = keyOf(spec.id);
      keepKeys.add(k);
      applySingleSpec(spec);
    }
    for (const [k, ctrl] of [...controls.entries()]) {
      if (!keepKeys.has(k)) { ctrl.el?.remove(); controls.delete(k); if (selectedKey === k) selectedKey = null; }
    }
    refreshObjectSelectors();
    renderProps();
  }

  function applySingleSpec(spec) {
    let ctrl;
    if (spec.kind === 'button') ctrl = upsertButton(spec.id, spec.label, spec.x, spec.y, spec.w, spec.h, spec.anchor);
    else if (spec.kind === 'label') ctrl = upsertLabel(spec.id, spec.label, spec.x, spec.y, spec.w, spec.h, spec.anchor);
    else if (spec.kind === 'checkbox') ctrl = upsertCheckbox(spec.id, spec.label, spec.x, spec.y, spec.checked, spec.anchor);
    else if (spec.kind === 'slider') ctrl = upsertSlider(spec.id, spec.x, spec.y, spec.min, spec.max, spec.numValue, spec.step, spec.w, spec.anchor);
    else ctrl = upsertTextbox(spec.id, spec.x, spec.y, spec.w, spec.h, spec.value, spec.anchor);
    if (ctrl) {
      ctrl.visible = spec.visible !== false;
      ctrl.enabled = spec.enabled !== false;
      if (spec.color) ctrl.color = spec.color;
      if (Number(spec.fontSize) > 0) ctrl.fontSize = Math.round(Number(spec.fontSize));
      applyVisualProps(ctrl);
    }
  }

  function applyFormControls() {
    for (const spec of formSpecs.values()) applySingleSpec(spec);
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
    const subRe = new RegExp(`(^[ \\t]*(?:\\d+\\s+)?SUB\\s+)${escapeRegExp(oldId)}(_(?:Click|DblClick|MouseEnter|MouseLeave|Change|Enter|Focus|Blur)\\b)`, 'gim');
    const text = editor.value.replace(subRe, `$1${ctrl.id}$2`);
    if (text !== editor.value) {
      suppressEditorSync = true;
      editor.value = text;
      suppressEditorSync = false;
      onSyncEditor?.();
    }
  }

  function deleteSelected() {
    if (!selectedKey) return;
    const ctrl = controls.get(selectedKey);
    if (!ctrl) return;
    pushUndo();
    const id = ctrl.id;
    const hasSub = new RegExp(`^[ \\t]*SUB\\s+${escapeRegExp(id)}_`, 'im').test(editor?.value || '');
    formSpecs.delete(keyOf(id));
    ctrl.el?.remove();
    controls.delete(keyOf(id));
    selectedKey = null;
    saveFormStorage();
    renderProps();
    onStatus?.(
      hasSub
        ? `Element „${id}“ entfernt (Events bleiben im Code – Strg/⌘+Z macht es rückgängig).`
        : `Element „${id}“ entfernt (Strg/⌘+Z macht es rückgängig).`
    );
  }

  function duplicateControl(ctrl) {
    pushUndo();
    const prefix = ctrl.kind === 'button' ? 'btn' : ctrl.kind === 'textbox' ? 'txt' : ctrl.kind === 'label' ? 'lbl' : ctrl.kind === 'checkbox' ? 'chk' : 'sld';
    const nextId = uniqueId(prefix);
    const offset = ctrl.anchor === 'axis' ? 1 : 20;
    const copy = { ...toSpec(ctrl), id: nextId, x: ctrl.x + offset, y: ctrl.y + offset };
    formSpecs.set(keyOf(nextId), copy);
    applySingleSpec(copy);
    saveFormStorage();
    selectControl(nextId);
  }

  function uniqueId(prefix) {
    let n = 1;
    while (formSpecs.has(keyOf(`${prefix}${n}`)) || controls.has(keyOf(`${prefix}${n}`))) n++;
    return `${prefix}${n}`;
  }

  function addControlAt(kind, x, y, anchor = defaultAnchor) {
    pushUndo();
    const cleanAnchor = anchor === 'axis' ? 'axis' : 'canvas';
    const cx = cleanAnchor === 'axis' ? roundNice(x) : Math.round(x / Math.max(1, snapGrid)) * Math.max(1, snapGrid);
    const cy = cleanAnchor === 'axis' ? roundNice(y) : Math.round(y / Math.max(1, snapGrid)) * Math.max(1, snapGrid);
    let spec;
    if (kind === 'button') spec = { kind, id: uniqueId('btn'), label: 'Klick mich', x: cx, y: cy, w: 0, h: 0, anchor: cleanAnchor };
    else if (kind === 'label') spec = { kind, id: uniqueId('lbl'), label: 'Beschriftung', x: cx, y: cy, w: 0, h: 0, anchor: cleanAnchor };
    else if (kind === 'checkbox') spec = { kind, id: uniqueId('chk'), label: 'Option', x: cx, y: cy, checked: 0, w: 0, h: 0, anchor: cleanAnchor };
    else if (kind === 'slider') spec = { kind, id: uniqueId('sld'), x: cx, y: cy, min: 0, max: 10, numValue: 5, step: 0.5, w: 160, h: 0, anchor: cleanAnchor };
    else spec = { kind: 'textbox', id: uniqueId('txt'), value: '', x: cx, y: cy, w: 0, h: 0, anchor: cleanAnchor };
    formSpecs.set(keyOf(spec.id), spec);
    applySingleSpec(spec);
    saveFormStorage();
    selectControl(spec.id);
    if (kind === 'button' || kind === 'slider' || kind === 'checkbox') {
      const defEv = kind === 'button' ? 'Click' : 'Change';
      if (!hasSubInEditor(`${spec.id}_${defEv}`)) {
        const stub = `\n\nSUB ${spec.id}_${defEv}()\n  \nEND SUB`;
        suppressEditorSync = true;
        editor.value = editor.value.replace(/\s*$/, '') + stub;
        suppressEditorSync = false;
        onSyncEditor?.();
        refreshEventSelector();
      }
    }
    setActiveTool('select');
  }

  function clientToCanvasPx(clientX, clientY) {
    const cRect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = canvas.width / dpr || cRect.width || 640;
    const H = canvas.height / dpr || cRect.height || 440;
    if (!cRect.width || !cRect.height) return { x: 24, y: 56 };
    return {
      x: Math.round(Math.max(8, Math.min(W - 120, ((clientX - cRect.left) / cRect.width) * W - 56))),
      y: Math.round(Math.max(8, Math.min(H - 44, ((clientY - cRect.top) / cRect.height) * H - 18))),
    };
  }

  function setActiveTool(tool) {
    activeTool = tool || 'select';
    if (toolboxEl) {
      toolboxEl.querySelectorAll('[data-tool]').forEach((b) => {
        b.setAttribute('aria-pressed', b.dataset.tool === activeTool ? 'true' : 'false');
      });
    }
  }

  /* ----------------------- event listeners --------------------------- */

  tabOutput?.addEventListener('click', () => setTab('output'));
  tabDesigner?.addEventListener('click', () => setTab('designer'));
  designGridToggle?.addEventListener('click', () => {
    if (runtimeLocked) return;
    setTab(designerActive ? 'output' : 'designer');
  });
  propsDeleteBtn?.addEventListener('click', deleteSelected);

  objSelectEl?.addEventListener('change', () => {
    selectControl(objSelectEl.value === 'Form' ? null : objSelectEl.value);
  });
  propsObjSelect?.addEventListener('change', () => {
    selectControl(propsObjSelect.value === 'Form' ? null : propsObjSelect.value);
  });
  evtSelectEl?.addEventListener('change', () => {
    const ev = evtSelectEl.value;
    if (!ev) return;
    const objId = selectedKey && controls.has(selectedKey) ? controls.get(selectedKey).id : 'Form';
    jumpToEvent(objId, ev);
    evtSelectEl.value = '';
  });

  if (canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      if (runtimeLocked) {
        eventHandler?.('form_click', 'Form');
        return;
      }
      if (!designerActive) return;
      if (activeTool !== 'select') {
        e.preventDefault();
        if (defaultAnchor === 'axis') {
          const pt = clientToWorld(e.clientX, e.clientY);
          const vw = getViewWorld();
          addControlAt(activeTool, pt ? pt.x : (vw.xmin + vw.xmax) / 2, pt ? pt.y : (vw.ymin + vw.ymax) / 2, 'axis');
        } else {
          const px = clientToCanvasPx(e.clientX, e.clientY);
          addControlAt(activeTool, px.x, px.y, 'canvas');
        }
        return;
      }
      selectControl(null);
    });
  }

  if (toolboxEl) {
    toolboxEl.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (runtimeLocked) return;
        const tool = btn.dataset.tool;
        if (tool === 'select') { setActiveTool('select'); return; }
        // Instant placement if user clicks same tool twice (super handy on iPad!)
        if (activeTool === tool) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const W = canvas.width / dpr || 640;
          const H = canvas.height / dpr || 440;
          const off = (controls.size % 5) * 18;
          if (defaultAnchor === 'axis') {
            const vw = getViewWorld();
            addControlAt(tool, (vw.xmin + vw.xmax) / 2, (vw.ymin + vw.ymax) / 2, 'axis');
          } else {
            addControlAt(tool, Math.round(W / 2 - 56 + off), Math.round(H / 2 - 18 + off), 'canvas');
          }
          return;
        }
        setActiveTool(tool);
        onStatus?.('Auf die Zeichenfläche tippen, um das Element zu platzieren (oder nochmal auf das Werkzeug tippen).');
      });
      if (btn.dataset.tool !== 'select') {
        btn.addEventListener('dragstart', (e) => {
          e.dataTransfer?.setData('text/kiki-ui', btn.dataset.tool);
          e.dataTransfer?.setData('text/plain', btn.dataset.tool);
        });
      }
    });
    toolboxEl.querySelectorAll('[data-ui-anchor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        defaultAnchor = btn.dataset.uiAnchor === 'axis' ? 'axis' : 'canvas';
        toolboxEl.querySelectorAll('[data-ui-anchor]').forEach((b) => {
          b.setAttribute('aria-pressed', b.dataset.uiAnchor === defaultAnchor ? 'true' : 'false');
        });
      });
    });
  }

  if (canvasStage) {
    canvasStage.addEventListener('dragover', (e) => {
      if (!designerActive || runtimeLocked) return;
      e.preventDefault();
      canvasStage.classList.add('is-drop-target');
    });
    canvasStage.addEventListener('dragleave', () => canvasStage.classList.remove('is-drop-target'));
    canvasStage.addEventListener('drop', (e) => {
      canvasStage.classList.remove('is-drop-target');
      if (!designerActive || runtimeLocked) return;
      const kind = e.dataTransfer?.getData('text/kiki-ui') || e.dataTransfer?.getData('text/plain');
      if (!['button', 'textbox', 'label', 'checkbox', 'slider'].includes(kind)) return;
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

  applyModeUI();
  refreshObjectSelectors();
  renderProps();

  return {
    upsertButton, upsertLabel, upsertTextbox, upsertCheckbox, upsertSlider,
    setText, getText, setVal, getVal, setProp, getProp, wasClicked, clear,
    syncPositions, syncFromEditor, applyFormControls, loadFromSource, getCombinedSource,
    getControlSpecs: () => [...formSpecs.values()],
    selectControl, refreshEventSelector,
    getLastKey: () => lastKey,
    isKeyDown: (name) => pressedKeys.has(normKeyName(name)),
    waitKey: () => new Promise((resolve) => waitKeyResolvers.push(resolve)),
    cancelWaitKey,
    setEventHandler,
    setRuntimeLocked,
    setTab,
    setDesignerActive: (active) => setTab(active ? 'designer' : 'output'),
    isDesignerActive: () => designerActive && !runtimeLocked,
    count: () => controls.size,
  };
}

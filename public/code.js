/* Turtle + editor for /programmieren */
import { runBasic, BasicError, COLORS, validateBasic } from '/basic.js';
import { buildEditPrompt, splitAnswer, diffLines, hasLineNumbers, stripLineNumbers, SYNTAX_REFERENCE } from '/code-assist.js';

const W = 640;
const H = 440;

let audioCtx = null;
function playBeep() {
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    audioCtx = audioCtx || new AudioCtor();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    const now = audioCtx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  } catch {}
}

const canvas = document.getElementById('turtle');
const ctx = canvas.getContext('2d');
const editor = document.getElementById('code');
const output = document.getElementById('out');
const statusEl = document.getElementById('status');
const gutter = document.getElementById('gutter');
const editorArea = document.querySelector('.editor-area');
const highlight = document.getElementById('highlight');
const suggestEl = document.getElementById('suggest');
const paramEl = document.getElementById('paramhint');
const aiPrompt = document.getElementById('aiPrompt');
const aiHistory = document.getElementById('aiHistory');
const aiExamples = document.getElementById('aiExamples');
const aiSend = document.getElementById('aiSend');
const aiStatus = document.getElementById('aiStatus');
const aiPreview = document.getElementById('aiPreview');
const aiCode = document.getElementById('aiCode');
const aiExplain = document.getElementById('aiExplain');
const saveName = document.getElementById('saveName');
const saveProgram = document.getElementById('saveProgram');
const savedPrograms = document.getElementById('savedPrograms');
const aiApply = document.getElementById('aiApply');
const aiRetry = document.getElementById('aiRetry');
const aiDiscard = document.getElementById('aiDiscard');
const dbgContinue = document.getElementById('dbgContinue');
const dbgStep = document.getElementById('dbgStep');
const dbgPause = document.getElementById('dbgPause');
const dbgStop = document.getElementById('dbgStop');
const dbgMark = document.getElementById('dbgMark');
const dbgStatus = document.getElementById('dbgStatus');
const debugVars = document.getElementById('debugVars');
const debugVarList = document.getElementById('debugVarList');
const bpLayer = document.getElementById('bpLayer');
const varTip = document.getElementById('varTip');
const proposalBanner = document.getElementById('proposalBanner');
const aiExplainTitle = document.getElementById('aiExplainTitle');
const aiSplit = document.querySelector('.ai-split');

let debugSession = null;
let debugRunning = false;
let debugPauseRequested = false;
let debugLine = null;
const breakpoints = new Set();

/* ------------------------------ tokens ------------------------------ */

const CONTROL = new Set([
  'IF', 'THEN', 'ELSE', 'ELSEIF', 'END', 'FOR', 'TO', 'STEP', 'NEXT',
  'SUB', 'FUNCTION', 'CALL', 'RETURN', 'EXIT', 'GOTO', 'LET', 'DIM', 'AS', 'CONST',
  'INTEGER', 'LONG', 'SINGLE', 'DOUBLE', 'STRING', 'BOOLEAN', 'REM',
  'AND', 'OR', 'NOT', 'MOD', 'STOP',
]);
const COMMANDS = new Set([
  'PRINT', 'CLS', 'HOME', 'FD', 'FORWARD', 'BK', 'BACK', 'RT', 'RIGHT', 'PENWIDTH', 'FILL', 'NOFILL', 'TEXT', 'INPUT', 'PSET', 'LINE', 'BEEP',
  'RECT', 'ELLIPSE', 'TRIANGLE', 'ARC', 'HT', 'HIDETURTLE', 'ST', 'SHOWTURTLE', 'DRAWAXIS', 'LEGEND', 'DASHED', 'SOLID',
  'BGCOLOR', 'ARROW', 'PAUSE', 'WAIT',
  'DRAWAXIS3D', 'LINE3D', 'POINT3D', 'TEXT3D', 'BOX3D', 'CONE3D', 'CYLINDER3D', 'SPHERE3D', 'PYRAMID3D',
  'LT', 'LEFT', 'PU', 'PENUP', 'PD', 'PENDOWN', 'UP', 'DOWN', 'HOCH', 'RUNTER', 'STIFT', 'COLOR', 'PEN', 'CIRCLE', 'SETXY',
]);
const BUILTINS = new Set([
  'ABS', 'INT', 'ROUND', 'SQR', 'SIN', 'COS', 'RND', 'LEN', 'RGB',
  'UCASE', 'LCASE', 'LEFT', 'RIGHT', 'MID', 'INSTR', 'VAL', 'STR', 'CHR', 'ASC',
  'SGN', 'TAN', 'ATN', 'EXP', 'LOG', 'FIX', 'UBOUND', 'LBOUND',
  'TRIM', 'REPLACE', 'SPACE', 'TIMER', 'PI', 'MIN', 'MAX',
]);

const DESCRIPTIONS = {
  PRINT: 'gibt Text oder Zahlen aus',
  IF: 'Bedingung – Tab fügt END IF ein',
  THEN: 'gehört zu IF',
  ELSE: 'sonst-Zweig',
  ELSEIF: 'weitere Bedingung',
  END: 'beendet IF, SUB oder FUNCTION',
  FOR: 'Schleife – Tab fügt NEXT ein',
  TO: 'bis wohin die Schleife läuft',
  STEP: 'Schrittweite, z. B. STEP 2',
  NEXT: 'Schleife wiederholen',
  SUB: 'Unterprogramm – Tab fügt END SUB ein',
  FUNCTION: 'Funktion – Tab fügt END FUNCTION ein',
  CALL: 'Unterprogramm aufrufen',
  RETURN: 'Wert zurückgeben',
  EXIT: 'vorzeitig verlassen (EXIT SUB / EXIT FOR)',
  GOTO: 'springt zu einer Zeilennummer',
  LET: 'Variable setzen',
  DIM: 'Variable mit Typ anlegen, z. B. DIM x AS INTEGER',
  AS: 'gehört zu DIM und zu Parametern',
  INTEGER: 'ganze Zahl (wird gerundet)',
  LONG: 'große ganze Zahl',
  SINGLE: 'Kommazahl',
  DOUBLE: 'Kommazahl mit mehr Stellen',
  STRING: 'Text',
  BOOLEAN: 'wahr (1) oder falsch (0)',
  HOME: 'Zeichner in die Mitte',
  FD: 'vorwärts, z. B. FD 50',
  BK: 'rückwärts',
  RT: 'rechts drehen, z. B. RT 90',
  LT: 'links drehen',
  PU: 'Stift hoch (nicht zeichnen)',
  PD: 'Stift runter (zeichnen)',
  UP: 'Abkürzung für PU – Stift hoch',
  DOWN: 'Abkürzung für PD – Stift runter',
  HOCH: 'STIFT HOCH – nicht mehr zeichnen',
  RUNTER: 'STIFT RUNTER – wieder zeichnen',
  STIFT: 'STIFT HOCH oder STIFT RUNTER',
  COLOR: 'Farbe, z. B. COLOR "rot"',
  CIRCLE: 'Kreis am Punkt oder CIRCLE x, y, r',
  SETXY: 'an eine Position springen: SETXY x, y',
  CLS: 'Bildschirm leeren',
  ABS: 'Betrag einer Zahl',
  INT: 'abrunden',
  ROUND: 'runden',
  SQR: 'Quadratwurzel',
  SIN: 'Sinus (in Grad)',
  COS: 'Cosinus (in Grad)',
  RND: 'Zufallszahl',
  LEN: 'Länge eines Textes',
  RGB: 'Farbe aus Rot/Grün/Blau (0–255), z. B. RGB(0, 0, 255)',
  PENWIDTH: 'Stiftdicke, z. B. PENWIDTH 8',
  FILL: 'Formen ab jetzt füllen (Kreise, Rechtecke, Ellipsen, Dreiecke)',
  NOFILL: 'Formen wieder nur als Umriss',
  TEXT: 'Text auf die Fläche, z. B. TEXT "Hallo", 0, 40',
  INPUT: 'fragt nach einer Eingabe, z. B. INPUT "Name"; n',
  CONST: 'unveränderliche Zahl, z. B. CONST PI = 3.14',
  PSET: 'einen Punkt setzen: PSET x, y',
  LINE: 'Linie zeichnen: LINE x1, y1, x2, y2',
  RECT: 'Rechteck zeichnen: RECT x, y, breite, hoehe',
  ELLIPSE: 'Ellipse zeichnen: ELLIPSE x, y, rx, ry',
  TRIANGLE: 'Dreieck zeichnen: TRIANGLE x1, y1, x2, y2, x3, y3',
  ARC: 'Kreisbogen zeichnen: ARC x, y, r, startGrad, endGrad',
  HT: 'Schildkröte ausblenden',
  HIDETURTLE: 'Schildkröte ausblenden',
  ST: 'Schildkröte einblenden',
  SHOWTURTLE: 'Schildkröte einblenden',
  DRAWAXIS: 'Koordinaten-Achsen mit Skalierung: DRAWAXIS xmin, xmax, ymin, ymax',
  LEGEND: 'Legenden-Zeile oben links: LEGEND "r = Radius"',
  DASHED: 'ab jetzt gestrichelte Linien zeichnen',
  SOLID: 'ab jetzt wieder durchgezogene Linien zeichnen',
  BGCOLOR: 'Hintergrundfarbe ändern: BGCOLOR "schwarz"',
  ARROW: 'Pfeil zeichnen: ARROW x1, y1, x2, y2',
  PAUSE: 'kurz warten (Animation): PAUSE 50',
  WAIT: 'kurz warten (Animation): WAIT 50',
  PI: 'Kreiszahl Pi (3,14159…)',
  MIN: 'kleinere von zwei Zahlen: MIN(a, b)',
  MAX: 'größere von zwei Zahlen: MAX(a, b)',
  DRAWAXIS3D: '3D-Achsen (x, y, z) mit drehbarer Kamera: DRAWAXIS3D [bereich]',
  LINE3D: '3D-Linie: LINE3D x1, y1, z1, x2, y2, z2',
  POINT3D: '3D-Punkt: POINT3D x, y, z',
  TEXT3D: '3D-Beschriftung: TEXT3D "Text", x, y, z',
  BOX3D: '3D-Quader/Würfel: BOX3D x, y, z, dx, dy, dz',
  CONE3D: '3D-Kegel: CONE3D x, y, z, r, h',
  CYLINDER3D: '3D-Zylinder: CYLINDER3D x, y, z, r, h',
  SPHERE3D: '3D-Kugel: SPHERE3D x, y, z, r',
  PYRAMID3D: '3D-Pyramide: PYRAMID3D x, y, z, breite, hoehe',
  BEEP: 'kurzer Ton',
  TRIM: 'Leerzeichen am Rand entfernen',
  REPLACE: 'Text ersetzen: REPLACE(text, alt, neu)',
  SPACE: 'Leerzeichen erzeugen: SPACE(5)',
  TIMER: 'Sekunden seit Programmstart (ohne Klammern)',
  UCASE: 'Text in Großbuchstaben',
  LCASE: 'Text in Kleinbuchstaben',
  LEFT: 'erste Zeichen eines Textes',
  RIGHT: 'letzte Zeichen eines Textes',
  MID: 'Teil eines Textes',
  INSTR: 'Position eines Textes in einem anderen',
  VAL: 'Text in eine Zahl umwandeln',
  STR: 'Zahl in Text umwandeln',
  CHR: 'Zeichen aus einer Zahl',
  ASC: 'Zahl eines Zeichens',
  SGN: 'Vorzeichen: -1, 0 oder 1',
  TAN: 'Tangens (in Grad)',
  ATN: 'Arkustangens (in Grad)',
  EXP: 'e hoch x',
  LOG: 'natürlicher Logarithmus',
  FIX: 'Nachkommastellen abschneiden',
  UBOUND: 'höchster Index eines Feldes, z. B. UBOUND(a)',
  LBOUND: 'kleinster Index eines Feldes (0)',
  UBOUND: 'höchster Index eines Feldes, z. B. UBOUND(a)',
  LBOUND: 'kleinster Index eines Feldes (0)',
  AND: 'beides muss stimmen',
  OR: 'eines muss stimmen',
  NOT: 'Gegenteil',
  MOD: 'Rest beim Teilen',
};

const BUILTIN_SIGS = {
  ABS: ['zahl'],
  INT: ['zahl'],
  ROUND: ['zahl'],
  SQR: ['zahl'],
  SIN: ['grad'],
  COS: ['grad'],
  RND: ['bis'],
  LEN: ['text'],
};

/* ------------------------------ canvas ------------------------------ */

let turtle = { wx: 0, wy: 0, h: 0, pen: true, color: '#2c2a28', width: 3, filled: false, dashed: false, visible: true };
let world = { xmin: -W / 2, xmax: W / 2, ymin: -H / 2, ymax: H / 2, showAxes: false };
let segments = [];
let circles = [];
let shapes = [];
let texts = [];

let viewPanX = 0;
let viewPanY = 0;

function getViewWorld() {
  const cx = (world.xmin + world.xmax) / 2 + viewPanX;
  const cy = (world.ymin + world.ymax) / 2 + viewPanY;
  const halfW = ((world.xmax - world.xmin) / 2) / viewZoom;
  const halfH = ((world.ymax - world.ymin) / 2) / viewZoom;
  return {
    xmin: cx - halfW,
    xmax: cx + halfW,
    ymin: cy - halfH,
    ymax: cy + halfH,
    showAxes: world.showAxes,
  };
}

function toCanvasX(x, vw = getViewWorld()) {
  return ((x - vw.xmin) / (vw.xmax - vw.xmin)) * W;
}

function toCanvasY(y, vw = getViewWorld()) {
  return ((vw.ymax - y) / (vw.ymax - vw.ymin)) * H;
}

function scaleX(dx, vw = getViewWorld()) {
  return (dx / (vw.xmax - vw.xmin)) * W;
}

function scaleY(dy, vw = getViewWorld()) {
  return (dy / (vw.ymax - vw.ymin)) * H;
}

function niceStep(span, targetTicks) {
  if (!Number.isFinite(span) || span <= 0) return 1;
  const raw = span / targetTicks;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  let niceNorm = 10;
  if (norm < 1.5) niceNorm = 1;
  else if (norm < 3.5) niceNorm = 2;
  else if (norm < 7.5) niceNorm = 5;
  return niceNorm * mag;
}

function formatTick(v) {
  if (Math.abs(v) < 1e-9) return '0';
  return Number(v.toFixed(6)).toString();
}

function renderAxes(vw) {
  const stepX = niceStep(vw.xmax - vw.xmin, 8);
  const stepY = niceStep(vw.ymax - vw.ymin, 6);

  // Grid lines aligned to ticks
  ctx.strokeStyle = 'rgba(120, 100, 80, 0.12)';
  ctx.lineWidth = 1;
  const firstX = Math.ceil(vw.xmin / stepX) * stepX;
  for (let x = firstX; x <= vw.xmax + stepX * 1e-6; x += stepX) {
    const cx = Math.round(toCanvasX(x, vw)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, H);
    ctx.stroke();
  }
  const firstY = Math.ceil(vw.ymin / stepY) * stepY;
  for (let y = firstY; y <= vw.ymax + stepY * 1e-6; y += stepY) {
    const cy = Math.round(toCanvasY(y, vw)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(W, cy);
    ctx.stroke();
  }

  // Axis lines (clamped slightly inside edges if 0 is outside viewport)
  const axisY = Math.max(24, Math.min(H - 24, toCanvasY(0, vw)));
  const axisX = Math.max(32, Math.min(W - 24, toCanvasX(0, vw)));

  ctx.strokeStyle = '#5a534c';
  ctx.fillStyle = '#5a534c';
  ctx.lineWidth = 1.6;

  // X-axis + arrow
  ctx.beginPath();
  ctx.moveTo(0, axisY);
  ctx.lineTo(W - 4, axisY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W - 2, axisY);
  ctx.lineTo(W - 10, axisY - 4);
  ctx.lineTo(W - 10, axisY + 4);
  ctx.closePath();
  ctx.fill();

  // Y-axis + arrow
  ctx.beginPath();
  ctx.moveTo(axisX, H);
  ctx.lineTo(axisX, 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(axisX, 2);
  ctx.lineTo(axisX - 4, 10);
  ctx.lineTo(axisX + 4, 10);
  ctx.closePath();
  ctx.fill();

  // Ticks & labels
  ctx.font = '600 11px -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = '#5a534c';

  ctx.textAlign = 'center';
  ctx.textBaseline = axisY > H - 36 ? 'bottom' : 'top';
  const xLabelY = axisY > H - 36 ? axisY - 7 : axisY + 7;
  for (let x = firstX; x <= vw.xmax + stepX * 1e-6; x += stepX) {
    const cx = toCanvasX(x, vw);
    if (cx < 18 || cx > W - 22) continue;
    ctx.beginPath();
    ctx.moveTo(cx, axisY - 4);
    ctx.lineTo(cx, axisY + 4);
    ctx.stroke();
    if (Math.abs(x) > stepX * 1e-4) {
      ctx.fillText(formatTick(x), cx, xLabelY);
    }
  }

  ctx.textAlign = axisX < 44 ? 'left' : 'right';
  ctx.textBaseline = 'middle';
  const yLabelX = axisX < 44 ? axisX + 8 : axisX - 8;
  for (let y = firstY; y <= vw.ymax + stepY * 1e-6; y += stepY) {
    const cy = toCanvasY(y, vw);
    if (cy < 18 || cy > H - 16) continue;
    ctx.beginPath();
    ctx.moveTo(axisX - 4, cy);
    ctx.lineTo(axisX + 4, cy);
    ctx.stroke();
    if (Math.abs(y) > stepY * 1e-4) {
      ctx.fillText(formatTick(y), yLabelX, cy);
    }
  }

  // Origin '0' if inside
  if (vw.xmin <= 0 && vw.xmax >= 0 && vw.ymin <= 0 && vw.ymax >= 0) {
    ctx.textAlign = axisX < 44 ? 'left' : 'right';
    ctx.textBaseline = axisY > H - 36 ? 'bottom' : 'top';
    ctx.fillText('0', axisX < 44 ? axisX + 6 : axisX - 6, axisY > H - 36 ? axisY - 6 : axisY + 6);
  }

  // Axis names
  ctx.font = '700 12px -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = axisY > H - 36 ? 'bottom' : 'top';
  ctx.fillText('x', W - 8, axisY > H - 36 ? axisY - 8 : axisY + 8);
  ctx.textAlign = axisX < 44 ? 'left' : 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('y', axisX < 44 ? axisX + 8 : axisX - 8, 8);
}

function setupCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.aspectRatio = `${W} / ${H}`;
  canvas.style.setProperty('--canvas-ar', String(W / H));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

let viewZoom = 1;
const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4];
let bgColor = '#fffdf9';
let mode3d = false;
let world3d = { xmin: -5, xmax: 5, ymin: -5, ymax: 5, zmin: -5, zmax: 5 };
let camYaw = 38;
let camPitch = 24;
let items3d = [];

function project3D(x, y, z) {
  const cx = (world3d.xmin + world3d.xmax) / 2;
  const cy = (world3d.ymin + world3d.ymax) / 2;
  const cz = (world3d.zmin + world3d.zmax) / 2;
  const span = Math.max(
    1,
    world3d.xmax - world3d.xmin,
    world3d.ymax - world3d.ymin,
    world3d.zmax - world3d.zmin
  );
  const scale = (Math.min(W, H) * 0.62 * viewZoom) / span;
  const yaw = (camYaw * Math.PI) / 180;
  const pitch = (camPitch * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  const dz = z - cz;
  const rx = dx * Math.cos(yaw) - dy * Math.sin(yaw);
  const ry = dx * Math.sin(yaw) + dy * Math.cos(yaw);
  return {
    sx: W / 2 + (rx - viewPanX) * scale,
    sy: H / 2 - (dz * Math.cos(pitch) - ry * Math.sin(pitch) - viewPanY) * scale,
  };
}

function drawLine3D(x1, y1, z1, x2, y2, z2, color, width = 2, dashed = false) {
  const p1 = project3D(x1, y1, z1);
  const p2 = project3D(x2, y2, z2);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.6, width);
  ctx.setLineDash(dashed ? [7, 5] : []);
  ctx.beginPath();
  ctx.moveTo(p1.sx, p1.sy);
  ctx.lineTo(p2.sx, p2.sy);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawRing3D(cx, cy, cz, r, plane, color, width = 2, dashed = false, segs = 36) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.6, width);
  ctx.setLineDash(dashed ? [7, 5] : []);
  ctx.beginPath();
  for (let i = 0; i <= segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    let x = cx, y = cy, z = cz;
    if (plane === 'xy') { x += r * Math.cos(a); y += r * Math.sin(a); }
    else if (plane === 'xz') { x += r * Math.cos(a); z += r * Math.sin(a); }
    else { y += r * Math.cos(a); z += r * Math.sin(a); }
    const p = project3D(x, y, z);
    if (i === 0) ctx.moveTo(p.sx, p.sy);
    else ctx.lineTo(p.sx, p.sy);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function render3D() {
  ctx.lineCap = 'round';
  const stepX = niceStep(world3d.xmax - world3d.xmin, 6);
  const stepY = niceStep(world3d.ymax - world3d.ymin, 6);
  const stepZ = niceStep(world3d.zmax - world3d.zmin, 6);

  // Floor grid on z = 0 plane
  for (let x = Math.ceil(world3d.xmin / stepX) * stepX; x <= world3d.xmax + 1e-6; x += stepX) {
    drawLine3D(x, world3d.ymin, 0, x, world3d.ymax, 0, 'rgba(120,100,80,0.16)', 1, false);
  }
  for (let y = Math.ceil(world3d.ymin / stepY) * stepY; y <= world3d.ymax + 1e-6; y += stepY) {
    drawLine3D(world3d.xmin, y, 0, world3d.xmax, y, 0, 'rgba(120,100,80,0.16)', 1, false);
  }

  // Colored X (red), Y (green), Z (blue) axes + arrows + labels
  const axes = [
    { from: [world3d.xmin, 0, 0], to: [world3d.xmax, 0, 0], color: '#d9483b', label: 'x', step: stepX, min: world3d.xmin, max: world3d.xmax, axis: 'x' },
    { from: [0, world3d.ymin, 0], to: [0, world3d.ymax, 0], color: '#2e7d32', label: 'y', step: stepY, min: world3d.ymin, max: world3d.ymax, axis: 'y' },
    { from: [0, 0, world3d.zmin], to: [0, 0, world3d.zmax], color: '#1e88e5', label: 'z', step: stepZ, min: world3d.zmin, max: world3d.zmax, axis: 'z' },
  ];
  for (const ax of axes) {
    drawLine3D(...ax.from, ...ax.to, ax.color, 2, false);
    const pEnd = project3D(...ax.to);
    const pStart = project3D(...ax.from);
    const ang = Math.atan2(pEnd.sy - pStart.sy, pEnd.sx - pStart.sx);
    ctx.fillStyle = ax.color;
    ctx.beginPath();
    ctx.moveTo(pEnd.sx, pEnd.sy);
    ctx.lineTo(pEnd.sx - 9 * Math.cos(ang - 0.45), pEnd.sy - 9 * Math.sin(ang - 0.45));
    ctx.lineTo(pEnd.sx - 9 * Math.cos(ang + 0.45), pEnd.sy - 9 * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 13px -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ax.label, pEnd.sx + 14 * Math.cos(ang), pEnd.sy + 14 * Math.sin(ang));

    ctx.font = '600 10px -apple-system, "Segoe UI", sans-serif';
    for (let v = Math.ceil(ax.min / ax.step) * ax.step; v <= ax.max + 1e-6; v += ax.step) {
      if (Math.abs(v) < 1e-4) continue;
      const pt = ax.axis === 'x' ? [v, 0, 0] : ax.axis === 'y' ? [0, v, 0] : [0, 0, v];
      const p = project3D(...pt);
      ctx.fillText(formatTick(v), p.sx, p.sy + 9);
    }
  }

  // Render 3D primitives
  for (const it of items3d) {
    if (it.kind === 'line') {
      drawLine3D(it.x1, it.y1, it.z1, it.x2, it.y2, it.z2, it.color, it.width, it.dashed);
    } else if (it.kind === 'point') {
      const p = project3D(it.x, it.y, it.z);
      ctx.fillStyle = it.color;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, Math.max(3, it.width), 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === 'text') {
      const p = project3D(it.x, it.y, it.z);
      ctx.font = '600 14px -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(it.text).width;
      ctx.fillStyle = 'rgba(255,253,249,0.85)';
      ctx.fillRect(p.sx - 3, p.sy - 9, w + 6, 18);
      ctx.fillStyle = it.color;
      ctx.fillText(it.text, p.sx, p.sy);
    } else if (it.kind === 'box') {
      const { x, y, z, dx, dy, dz, color, width, dashed } = it;
      const v = [
        [x, y, z], [x + dx, y, z], [x + dx, y + dy, z], [x, y + dy, z],
        [x, y, z + dz], [x + dx, y, z + dz], [x + dx, y + dy, z + dz], [x, y + dy, z + dz],
      ];
      const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
      for (const [a, b] of edges) drawLine3D(...v[a], ...v[b], color, width, dashed);
    } else if (it.kind === 'cone') {
      const { x, y, z, r, h, color, width, dashed } = it;
      drawRing3D(x, y, z, r, 'xy', color, width, dashed);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        drawLine3D(x + r * Math.cos(a), y + r * Math.sin(a), z, x, y, z + h, color, i % 2 === 0 ? width : Math.max(1, width * 0.6), i % 2 === 1 || dashed);
      }
    } else if (it.kind === 'cylinder') {
      const { x, y, z, r, h, color, width, dashed } = it;
      drawRing3D(x, y, z, r, 'xy', color, width, dashed);
      drawRing3D(x, y, z + h, r, 'xy', color, width, dashed);
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2;
        drawLine3D(x + r * Math.cos(a), y + r * Math.sin(a), z, x + r * Math.cos(a), y + r * Math.sin(a), z + h, color, width, dashed);
      }
    } else if (it.kind === 'sphere') {
      const { x, y, z, r, color, width, dashed } = it;
      drawRing3D(x, y, z, r, 'xy', color, width, dashed);
      drawRing3D(x, y, z, r, 'xz', color, width, dashed);
      drawRing3D(x, y, z, r, 'yz', color, width, dashed);
    } else if (it.kind === 'pyramid') {
      const { x, y, z, b, h, color, width, dashed } = it;
      const hs = b / 2;
      const base = [[x - hs, y - hs, z], [x + hs, y - hs, z], [x + hs, y + hs, z], [x - hs, y + hs, z]];
      const apex = [x, y, z + h];
      for (let i = 0; i < 4; i += 1) {
        drawLine3D(...base[i], ...base[(i + 1) % 4], color, width, dashed);
        drawLine3D(...base[i], ...apex, color, width, dashed);
      }
    }
  }

  // Always draw Legend overlay on top-left in 3D mode too
  const legendTexts = texts.filter((t) => t.isLegend);
  if (legendTexts.length) {
    ctx.font = '600 13px -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lineH = 19, padX = 10, padY = 8;
    const maxW = legendTexts.reduce((m, t) => Math.max(m, ctx.measureText(t.text).width), 0);
    ctx.fillStyle = 'rgba(255, 253, 249, 0.92)';
    ctx.strokeStyle = 'rgba(90, 83, 76, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(10, 10, maxW + padX * 2, legendTexts.length * lineH + padY * 2, 10);
    ctx.fill();
    ctx.stroke();
    legendTexts.forEach((t, idx) => {
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 10 + padX, 10 + padY + idx * lineH + lineH / 2);
    });
  }
}

function render() {
  const vw = getViewWorld();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, W, H);

  if (mode3d) {
    render3D();
    return;
  }

  if (vw.showAxes) {
    renderAxes(vw);
  } else {
    const step = niceStep(vw.xmax - vw.xmin, 12);
    ctx.strokeStyle = 'rgba(120, 100, 80, 0.08)';
    ctx.lineWidth = 1;
    const firstX = Math.ceil(vw.xmin / step) * step;
    for (let x = firstX; x <= vw.xmax + step * 1e-6; x += step) {
      const cx = Math.round(toCanvasX(x, vw)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, H);
      ctx.stroke();
    }
    const firstY = Math.ceil(vw.ymin / step) * step;
    for (let y = firstY; y <= vw.ymax + step * 1e-6; y += step) {
      const cy = Math.round(toCanvasY(y, vw)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(W, cy);
      ctx.stroke();
    }
  }

  ctx.lineCap = 'round';
  for (const s of segments) {
    const cx1 = toCanvasX(s.x1, vw);
    const cy1 = toCanvasY(s.y1, vw);
    const cx2 = toCanvasX(s.x2, vw);
    const cy2 = toCanvasY(s.y2, vw);
    const lw = Math.max(0.5, (s.width || 3) * viewZoom);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = lw;
    ctx.setLineDash(s.dashed ? [8, 6] : []);
    ctx.beginPath();
    ctx.moveTo(cx1, cy1);
    ctx.lineTo(cx2, cy2);
    ctx.stroke();
    if (s.arrow) {
      const ang = Math.atan2(cy2 - cy1, cx2 - cx1);
      const head = Math.max(9, lw * 3.2);
      ctx.setLineDash([]);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(cx2, cy2);
      ctx.lineTo(cx2 - head * Math.cos(ang - Math.PI / 6), cy2 - head * Math.sin(ang - Math.PI / 6));
      ctx.lineTo(cx2 - head * Math.cos(ang + Math.PI / 6), cy2 - head * Math.sin(ang + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
    }
  }
  for (const c of circles) {
    ctx.beginPath();
    const rx = c.pxRadius ? c.r : scaleX(c.r, vw);
    const ry = c.pxRadius ? c.r : scaleY(c.r, vw);
    ctx.ellipse(toCanvasX(c.x, vw), toCanvasY(c.y, vw), Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
    if (c.filled) {
      ctx.fillStyle = c.color;
      ctx.fill();
    } else {
      ctx.strokeStyle = c.color;
      ctx.lineWidth = Math.max(0.5, (c.width || 3) * viewZoom);
      ctx.setLineDash(c.dashed ? [8, 6] : []);
      ctx.stroke();
    }
  }

  for (const sh of shapes) {
    ctx.beginPath();
    if (sh.kind === 'rect') {
      ctx.rect(toCanvasX(sh.x, vw), toCanvasY(sh.y, vw), scaleX(sh.w, vw), -scaleY(sh.h, vw));
    } else if (sh.kind === 'ellipse') {
      ctx.ellipse(toCanvasX(sh.x, vw), toCanvasY(sh.y, vw), Math.abs(scaleX(sh.rx, vw)), Math.abs(scaleY(sh.ry, vw)), 0, 0, Math.PI * 2);
    } else if (sh.kind === 'triangle') {
      ctx.moveTo(toCanvasX(sh.x1, vw), toCanvasY(sh.y1, vw));
      ctx.lineTo(toCanvasX(sh.x2, vw), toCanvasY(sh.y2, vw));
      ctx.lineTo(toCanvasX(sh.x3, vw), toCanvasY(sh.y3, vw));
      ctx.closePath();
    } else if (sh.kind === 'arc') {
      ctx.arc(toCanvasX(sh.x, vw), toCanvasY(sh.y, vw), Math.abs(scaleX(sh.r, vw)), (-sh.end * Math.PI) / 180, (-sh.start * Math.PI) / 180);
    }
    if (sh.filled && sh.kind !== 'arc') {
      ctx.fillStyle = sh.color;
      ctx.fill();
    } else {
      ctx.strokeStyle = sh.color;
      ctx.lineWidth = Math.max(0.5, (sh.width || 3) * viewZoom);
      ctx.setLineDash(sh.dashed ? [8, 6] : []);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);

  const hasLegendHeader = texts.some((t) => /^legende\b/i.test(t.text.trim()));
  const legendTexts = [];
  const canvasTexts = [];
  for (const t of texts) {
    if (t.isLegend || (hasLegendHeader && (/^legende\b/i.test(t.text.trim()) || /=/.test(t.text)))) {
      legendTexts.push(t);
    } else {
      canvasTexts.push(t);
    }
  }

  const placedTextBoxes = [];
  ctx.font = '600 15px -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const t of canvasTexts) {
    const w = ctx.measureText(t.text).width;
    const h = 20;
    const x = Math.max(6, Math.min(W - w - 6, toCanvasX(t.x, vw)));
    let y = Math.max(12, Math.min(H - 12, toCanvasY(t.y, vw)));
    const overlaps = (cy) =>
      placedTextBoxes.some((b) => x < b.x + b.w + 6 && x + w + 6 > b.x && cy - h / 2 < b.y + h / 2 + 2 && cy + h / 2 + 2 > b.y - h / 2);
    if (overlaps(y)) {
      let found = y;
      for (let step = 1; step <= 12; step += 1) {
        const down = y + step * 22;
        if (down <= H - 12 && !overlaps(down)) {
          found = down;
          break;
        }
        const up = y - step * 22;
        if (up >= 12 && !overlaps(up)) {
          found = up;
          break;
        }
      }
      y = found;
    }
    placedTextBoxes.push({ x, y, w, h });
    ctx.fillStyle = 'rgba(255, 253, 249, 0.85)';
    ctx.fillRect(x - 3, y - h / 2, w + 6, h);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, x, y);
  }

  if (legendTexts.length > 0) {
    ctx.font = '600 13px -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lineH = 19;
    const padX = 10;
    const padY = 8;
    const maxW = legendTexts.reduce((m, t) => Math.max(m, ctx.measureText(t.text).width), 0);
    const boxW = maxW + padX * 2;
    const boxH = legendTexts.length * lineH + padY * 2;
    ctx.fillStyle = 'rgba(255, 253, 249, 0.92)';
    ctx.strokeStyle = 'rgba(90, 83, 76, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(10, 10, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();
    legendTexts.forEach((t, idx) => {
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 10 + padX, 10 + padY + idx * lineH + lineH / 2);
    });
  }

  if (turtle.visible) {
    ctx.save();
    ctx.translate(toCanvasX(turtle.wx, vw), toCanvasY(turtle.wy, vw));
    ctx.rotate((-turtle.h * Math.PI) / 180);
    ctx.fillStyle = turtle.pen ? turtle.color : 'rgba(120,110,100,.5)';
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, 7);
    ctx.lineTo(-7, -7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function resetScene() {
  bgColor = '#fffdf9';
  mode3d = false;
  world3d = { xmin: -5, xmax: 5, ymin: -5, ymax: 5, zmin: -5, zmax: 5 };
  items3d = [];
  world = { xmin: -W / 2, xmax: W / 2, ymin: -H / 2, ymax: H / 2, showAxes: false };
  turtle = { wx: 0, wy: 0, h: 0, pen: true, color: '#2c2a28', width: 3, filled: false, dashed: false, visible: true };
  segments = [];
  circles = [];
  shapes = [];
  texts = [];
  render();
}

const handlers = {
  forward(distance) {
    const rad = (turtle.h * Math.PI) / 180;
    const nwx = turtle.wx + Math.cos(rad) * distance;
    const nwy = turtle.wy + Math.sin(rad) * distance;
    if (turtle.pen) {
      segments.push({ x1: turtle.wx, y1: turtle.wy, x2: nwx, y2: nwy, color: turtle.color, width: turtle.width, dashed: turtle.dashed });
      if (segments.length > 4000) segments.shift();
    }
    turtle.wx = nwx;
    turtle.wy = nwy;
    render();
  },
  turn(angle) {
    turtle.h = (turtle.h + angle) % 360;
    render();
  },
  penUp() {
    turtle.pen = false;
    render();
  },
  penDown() {
    turtle.pen = true;
    render();
  },
  home() {
    turtle.wx = 0;
    turtle.wy = 0;
    turtle.h = 0;
    render();
  },
  color(name) {
    const key = String(name).toLowerCase();
    turtle.color = key.startsWith('#') ? key : COLORS[key] || '#2c2a28';
    render();
  },
  circle(radius) {
    circles.push({ x: turtle.wx, y: turtle.wy, r: radius, color: turtle.color, filled: turtle.filled, dashed: turtle.dashed, width: turtle.width });
    render();
  },
  circleAt(x, y, radius) {
    circles.push({ x, y, r: radius, color: turtle.color, filled: turtle.filled, dashed: turtle.dashed, width: turtle.width });
    render();
  },
  penWidth(width) {
    turtle.width = Math.max(1, Math.min(40, Math.round(width)));
    render();
  },
  fill(enabled) {
    turtle.filled = Boolean(enabled);
  },
  setDashed(enabled) {
    turtle.dashed = Boolean(enabled);
  },
  text(value, x, y) {
    texts.push({ text: String(value), x, y, color: turtle.color });
    render();
  },
  setXY(x, y) {
    if (turtle.pen) {
      segments.push({ x1: turtle.wx, y1: turtle.wy, x2: x, y2: y, color: turtle.color, width: turtle.width, dashed: turtle.dashed });
      if (segments.length > 4000) segments.shift();
    }
    turtle.wx = x;
    turtle.wy = y;
    render();
  },
  pset(x, y) {
    circles.push({
      x,
      y,
      r: Math.max(2, turtle.width / 2),
      pxRadius: true,
      color: turtle.color,
      filled: true,
      width: turtle.width,
    });
    render();
  },
  line(x1, y1, x2, y2) {
    segments.push({
      x1,
      y1,
      x2,
      y2,
      color: turtle.color,
      width: turtle.width,
      dashed: turtle.dashed,
    });
    render();
  },
  rect(x, y, w, h) {
    shapes.push({
      kind: 'rect',
      x,
      y,
      w,
      h,
      color: turtle.color,
      filled: turtle.filled,
      dashed: turtle.dashed,
      width: turtle.width,
    });
    render();
  },
  ellipse(x, y, rx, ry) {
    shapes.push({
      kind: 'ellipse',
      x,
      y,
      rx,
      ry,
      color: turtle.color,
      filled: turtle.filled,
      dashed: turtle.dashed,
      width: turtle.width,
    });
    render();
  },
  triangle(x1, y1, x2, y2, x3, y3) {
    shapes.push({
      kind: 'triangle',
      x1,
      y1,
      x2,
      y2,
      x3,
      y3,
      color: turtle.color,
      filled: turtle.filled,
      dashed: turtle.dashed,
      width: turtle.width,
    });
    render();
  },
  arc(x, y, r, start, end) {
    shapes.push({
      kind: 'arc',
      x,
      y,
      r,
      start,
      end,
      color: turtle.color,
      dashed: turtle.dashed,
      width: turtle.width,
    });
    render();
  },
  hideTurtle() {
    turtle.visible = false;
    render();
  },
  showTurtle() {
    turtle.visible = true;
    render();
  },
  bgColor(name) {
    const key = String(name || '').toLowerCase();
    bgColor = key.startsWith('#') ? key : COLORS[key] || '#fffdf9';
    render();
  },
  arrow(x1, y1, x2, y2) {
    segments.push({
      x1,
      y1,
      x2,
      y2,
      color: turtle.color,
      width: turtle.width,
      dashed: turtle.dashed,
      arrow: true,
    });
    render();
  },
  drawAxis(xmin, xmax, ymin, ymax) {
    mode3d = false;
    world = { xmin, xmax, ymin, ymax, showAxes: true };
    turtle.wx = 0;
    turtle.wy = 0;
    render();
  },
  drawAxis3D(xmin, xmax, ymin, ymax, zmin, zmax) {
    mode3d = true;
    world3d = { xmin, xmax, ymin, ymax, zmin, zmax };
    render();
  },
  line3D(x1, y1, z1, x2, y2, z2) {
    items3d.push({ kind: 'line', x1, y1, z1, x2, y2, z2, color: turtle.color, width: turtle.width, dashed: turtle.dashed });
    render();
  },
  point3D(x, y, z) {
    items3d.push({ kind: 'point', x, y, z, color: turtle.color, width: turtle.width });
    render();
  },
  text3D(text, x, y, z) {
    items3d.push({ kind: 'text', text: String(text), x, y, z, color: turtle.color });
    render();
  },
  box3D(x, y, z, dx, dy, dz) {
    items3d.push({ kind: 'box', x, y, z, dx, dy, dz, color: turtle.color, width: turtle.width, dashed: turtle.dashed });
    render();
  },
  cone3D(x, y, z, r, h) {
    items3d.push({ kind: 'cone', x, y, z, r, h, color: turtle.color, width: turtle.width, dashed: turtle.dashed });
    render();
  },
  cylinder3D(x, y, z, r, h) {
    items3d.push({ kind: 'cylinder', x, y, z, r, h, color: turtle.color, width: turtle.width, dashed: turtle.dashed });
    render();
  },
  sphere3D(x, y, z, r) {
    items3d.push({ kind: 'sphere', x, y, z, r, color: turtle.color, width: turtle.width, dashed: turtle.dashed });
    render();
  },
  pyramid3D(x, y, z, b, h) {
    items3d.push({ kind: 'pyramid', x, y, z, b, h, color: turtle.color, width: turtle.width, dashed: turtle.dashed });
    render();
  },
  legend(value) {
    texts.push({ text: String(value), x: 0, y: 0, color: turtle.color, isLegend: true });
    render();
  },
  beep() {
    playBeep();
  },
  clear() {
    segments = [];
    circles = [];
    texts = [];
    render();
  },
};

/* ------------------------------ examples ---------------------------- */

const EXAMPLES = {
  sterne: `REM Ein Stern
COLOR "orange"
FOR S = 1 TO 5
  FD 80
  RT 144
NEXT S`,
  haus: `REM Ein Haus
HOME
COLOR "braun"
FOR I = 1 TO 4
  FD 80
  RT 90
NEXT I
PU
FD 80
RT 30
PD
COLOR "rot"
FOR I = 1 TO 3
  FD 92
  RT 120
NEXT I`,
  einmaleins: `REM Das kleine Einmaleins
FOR I = 1 TO 10
  PRINT "7 x "; I; " = "; 7 * I
NEXT I`,
  quadrate: `REM Viele Quadrate
HOME
FOR I = 1 TO 12
  COLOR "blau"
  FOR Q = 1 TO 4
    FD 60
    RT 90
  NEXT Q
  RT 96
NEXT I`,
  unterprogramm: `REM Ein Stern als Unterprogramm
SUB stern()
  FOR S = 1 TO 5
    FD 70
    RT 144
  NEXT S
END SUB

HOME
COLOR "lila"
CALL stern()
PU
FD 110
PD
COLOR "orange"
CALL stern()`,
  parabel: `REM Parabel im Koordinatensystem
CLS
HT
DRAWAXIS -4, 4, -2, 8
COLOR "blau"
PENWIDTH 2
FOR x = -3 TO 3 STEP 0.2
  y = x * x - 1
  IF x = -3 THEN PU ELSE PD
  SETXY x, y
NEXT x
COLOR "rot"
DASHED
ARROW 0, 0, 2, 3
LEGEND "f(x) = x^2 - 1"`,
  dreiD: `REM 3D-Szene (mit der Maus drehen!)
CLS
DRAWAXIS3D 5
COLOR "orange"
PENWIDTH 2
BOX3D -3, -3, 0, 2.5, 2.5, 2.5
COLOR "blau"
CONE3D 2, -1, 0, 1.5, 4
TEXT3D "S", 2, -1, 4.3
COLOR "lila"
SPHERE3D -1, 2.5, 2, 1.2
LEGEND "Maus ziehen = 3D drehen"`,
};

/* ------------------------------ editor ------------------------------ */

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function userNames() {
  const names = new Set();
  for (const line of editor.value.split('\n')) {
    const m = line.match(/^\s*(?:SUB|FUNCTION)\s+([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)/i);
    if (m) names.add(m[1].toUpperCase());
  }
  return names;
}

function highlightLine(raw) {
  let out = '';
  let i = 0;
  const names = userNames();
  while (i < raw.length) {
    const c = raw[i];
    if (c === '"') {
      let j = i + 1;
      let s = '"';
      while (j < raw.length) {
        if (raw[j] === '"') {
          s += '"';
          if (raw[j + 1] === '"') {
            s += '"';
            j += 2;
            continue;
          }
          j++;
          break;
        }
        s += raw[j++];
      }
      out += `<span class="tok-str">${escapeHtml(s)}</span>`;
      i = j;
      continue;
    }
    if (c === "'") {
      out += `<span class="tok-comment">${escapeHtml(raw.slice(i))}</span>`;
      break;
    }
    if (/[A-Za-zÄÖÜäöüß_]/.test(c)) {
      let j = i;
      while (j < raw.length && /[A-Za-z0-9_ÄÖÜäöüß]/.test(raw[j])) j++;
      const word = raw.slice(i, j);
      const up = word.toUpperCase();
      if (up === 'REM') {
        out += `<span class="tok-comment">${escapeHtml(raw.slice(i))}</span>`;
        break;
      }
      const cls = CONTROL.has(up)
        ? 'tok-kw'
        : COMMANDS.has(up)
          ? 'tok-cmd'
          : BUILTINS.has(up)
            ? 'tok-fn'
            : names.has(up)
              ? 'tok-sub'
              : '';
      out += cls ? `<span class="${cls}">${escapeHtml(word)}</span>` : escapeHtml(word);
      i = j;
      continue;
    }
    if (/[0-9]/.test(c)) {
      let j = i;
      while (j < raw.length && /[0-9.]/.test(raw[j])) j++;
      out += `<span class="tok-num">${escapeHtml(raw.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    out += escapeHtml(c);
    i++;
  }
  return out;
}

function updateHighlight() {
  const lines = editor.value.split('\n');
  if (diffPreview || errorLines.size || debugLine !== null) {
    highlight.innerHTML = lines
      .map((line, index) => {
        const classes = ['hl-line'];
        if (diffPreview && diffPreview.has(index)) classes.push('hl-added');
        if (errorLines.has(index)) classes.push('hl-error');
        if (debugLine === index) classes.push('hl-current');
        const title = errorLines.has(index) ? ` title="${escapeHtml(errorLines.get(index))}"` : '';
        return `<div class="${classes.join(' ')}"${title}>${highlightLine(line) || '&nbsp;'}</div>`;
      })
      .join('');
  } else {
    highlight.innerHTML = lines.map(highlightLine).join('\n') + '\n';
  }
  syncScroll();
}

/* ------------------------------ errors ------------------------------ */

function renderProblems(errors) {
  const panel = document.getElementById('problems');
  const list = document.getElementById('problemList');
  if (!panel || !list) return;
  list.innerHTML = '';

  if (!errors.length) {
    panel.hidden = true;
    return;
  }

  const labels = lineNumberLabels();
  panel.hidden = false;
  for (const error of errors.slice(0, 25)) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    const label = labels[error.line] || String(error.line + 1);
    button.textContent = `Zeile ${label}: ${error.message}`;
    button.addEventListener('click', () => focusLine(error.line));
    li.append(button);
    list.append(li);
  }
}

function focusLine(index) {
  const lines = editor.value.split('\n');
  let offset = 0;
  for (let i = 0; i < index; i++) offset += (lines[i] || '').length + 1;
  editor.focus();
  editor.setSelectionRange(offset, offset + (lines[index] || '').length);
  const lineHeight = parseFloat(getComputedStyle(editor).lineHeight) || 23;
  editor.scrollTop = Math.max(0, index * lineHeight - editor.clientHeight / 2);
  syncScroll();
}

function runValidation() {
  const errors = validateBasic(editor.value);
  errorLines = new Map();
  for (const error of errors) {
    if (!errorLines.has(error.line)) errorLines.set(error.line, error.message);
  }
  renderProblems(errors);
  updateHighlight();
}

function scheduleValidation() {
  clearTimeout(validationTimer);
  validationTimer = setTimeout(runValidation, 250);
}

function lineNumberLabels() {
  const lines = editor.value.split('\n');
  let n = 10;
  return lines.map((line) => {
    const numbered = line.match(/^\s*(\d+)\s/);
    if (numbered) return numbered[1];
    if (!line.trim()) return '';
    const label = String(n);
    n += 10;
    return label;
  });
}

function updateGutter() {
  gutter.textContent = lineNumberLabels().join('\n');
  syncScroll();
}

function syncScroll() {
  highlight.scrollTop = editor.scrollTop;
  gutter.scrollTop = editor.scrollTop;
  renderDebugLayer();
}


/* ----------------------------- snippets ----------------------------- */

const SNIPPETS = {
  IF: (indent) => ({ text: `IF  THEN\n${indent}  \n${indent}END IF`, caret: 3 }),
  FOR: (indent) => ({ text: `FOR i = 1 TO 10\n${indent}  \n${indent}NEXT i`, caret: 4 }),
  SUB: (indent) => ({ text: `SUB name()\n${indent}  \n${indent}END SUB`, caret: 4 }),
  FUNCTION: (indent) => ({ text: `FUNCTION name()\n${indent}  \n${indent}END FUNCTION`, caret: 9 }),
  ELSE: () => ({ text: 'ELSE', caret: 4 }),
  ELSEIF: () => ({ text: 'ELSEIF  THEN', caret: 7 }),
};

function indentOfLine(pos) {
  const start = lineStartOf(pos);
  return (editor.value.slice(start).match(/^[ \t]*/) || [''])[0];
}

/* --------------------------- intellisense --------------------------- */

let suggestions = [];
let selected = 0;
let lastSignature = '';

function lineStartOf(pos) {
  return editor.value.lastIndexOf('\n', pos - 1) + 1;
}

function contextAt(pos) {
  const start = lineStartOf(pos);
  let inString = false;
  for (let i = start; i < pos; i++) {
    const c = editor.value[i];
    if (c === '"') {
      if (inString && editor.value[i + 1] === '"') {
        i++;
        continue;
      }
      inString = !inString;
    }
    if (!inString && c === "'") return { blocked: true };
  }
  if (inString) return { blocked: true };
  return { start };
}

function wordRange(pos) {
  let start = pos;
  while (start > 0 && /[A-Za-z0-9_ÄÖÜäöüß]/.test(editor.value[start - 1])) start--;
  return { start, end: pos, word: editor.value.slice(start, pos) };
}

function allCandidates() {
  const names = userNames();
  const list = [];
  for (const name of [...CONTROL, ...COMMANDS, ...BUILTINS]) {
    list.push({ name, kind: COMMANDS.has(name) ? 'cmd' : BUILTINS.has(name) ? 'fn' : 'kw' });
  }
  for (const name of names) list.push({ name, kind: 'sub', own: true });
  return list;
}

function updateSuggestions() {
  const caret = editor.selectionStart;
  const ctxInfo = contextAt(caret);
  const { word } = wordRange(caret);

  if (ctxInfo.blocked || word.length < 1) {
    hideSuggestions();
    return;
  }

  const upper = word.toUpperCase();
  suggestions = allCandidates()
    .filter((item) =>
      item.name === upper ? Boolean(SNIPPETS[item.name]) : item.name.startsWith(upper)
    )
    .sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name))
    .slice(0, 8);

  if (!suggestions.length) {
    hideSuggestions();
    return;
  }

  // Keep the highlighted entry when the list did not change (e.g. after keyup).
  const signature = suggestions.map((item) => item.name).join('|');
  if (signature === lastSignature) {
    selected = Math.min(selected, suggestions.length - 1);
  } else {
    selected = 0;
    lastSignature = signature;
  }
  renderSuggestions();
}

function renderSuggestions() {
  if (!suggestions.length) {
    hideSuggestions();
    return;
  }
  suggestEl.hidden = false;
  suggestEl.innerHTML =
    suggestions
      .map(
        (item, index) =>
          `<button type="button" class="${index === selected ? 'active' : ''}" data-index="${index}">
            <b>${escapeHtml(item.name)}</b>
            <small>${escapeHtml(DESCRIPTIONS[item.name] || (item.own ? 'eigenes Unterprogramm' : ''))}</small>
          </button>`
      )
      .join('') +
    '<span class="suggest-hint">Tab übernimmt · ↑↓ wählt · Enter = neue Zeile · Esc schließt</span>';
}

function hideSuggestions() {
  suggestions = [];
  lastSignature = '';
  suggestEl.hidden = true;
  suggestEl.innerHTML = '';
}

function acceptSuggestion(index = selected) {
  const item = suggestions[index];
  if (!item) return;
  const caret = editor.selectionStart;
  const { start } = wordRange(caret);
  const before = editor.value.slice(0, start);
  const after = editor.value.slice(caret);

  const snippet = SNIPPETS[item.name];
  if (snippet) {
    const built = snippet(indentOfLine(caret));
    editor.value = before + built.text + after;
    const pos = start + built.caret;
    editor.setSelectionRange(pos, pos);
    editor.focus();
    hideSuggestions();
    refreshEditor();
    return;
  }

  const suffix = item.kind === 'fn' || item.kind === 'sub' ? '(' : ' ';
  editor.value = before + item.name + suffix + after;
  const pos = start + item.name.length + suffix.length;
  editor.setSelectionRange(pos, pos);
  editor.focus();
  hideSuggestions();
  refreshEditor();
}

/**
 * Tab on an unfinished line completes the whole block:
 * "IF c=" → "IF c= THEN" + body + "END IF".
 */
function completeBlock() {
  const caret = editor.selectionStart;
  const lineStart = lineStartOf(caret);
  const line = editor.value.slice(lineStart, caret);
  const indent = indentOfLine(caret);
  const trimmed = line.trim();
  if (!trimmed) return false;
  const upper = trimmed.toUpperCase();

  // Bare keyword: replace it with the full block.
  if (SNIPPETS[upper] && trimmed === upper) {
    const wordStart = lineStart + line.indexOf(trimmed);
    const built = SNIPPETS[upper](indent);
    editor.value = editor.value.slice(0, wordStart) + built.text + editor.value.slice(caret);
    const pos = wordStart + built.caret;
    editor.setSelectionRange(pos, pos);
    refreshEditor();
    return true;
  }

  const insert = (text, caretOffset) => {
    editor.value = editor.value.slice(0, caret) + text + editor.value.slice(caret);
    const pos = caret + caretOffset;
    editor.setSelectionRange(pos, pos);
    refreshEditor();
    return true;
  };

  if (/^IF\s+.+$/i.test(trimmed) && !/\bTHEN\b/i.test(upper)) {
    return insert(` THEN\n${indent}  \n${indent}END IF`, 6 + indent.length + 2);
  }
  if (/^ELSEIF\s+.+$/i.test(trimmed) && !/\bTHEN\b/i.test(upper)) {
    return insert(' THEN', 5);
  }

  const forMatch = trimmed.match(/^FOR\s+([A-Za-zÄÖÜäöüß_]\w*)\s*=.+\bTO\b/i);
  if (forMatch && !/\bNEXT\b/i.test(upper)) {
    const text = `\n${indent}  \n${indent}NEXT ${forMatch[1]}`;
    return insert(text, 1 + indent.length + 2);
  }

  const subMatch = trimmed.match(/^(SUB|FUNCTION)\s+[A-Za-zÄÖÜäöüß_]\w*\s*\([^)]*\)\s*$/i);
  if (subMatch) {
    const endWord = subMatch[1].toUpperCase();
    const text = `\n${indent}  \n${indent}END ${endWord}`;
    return insert(text, 1 + indent.length + 2);
  }

  return false;
}

function signatures() {
  const map = { ...BUILTIN_SIGS };
  for (const line of editor.value.split('\n')) {
    const m = line.match(/^\s*(?:SUB|FUNCTION)\s+([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)\s*\(([^)]*)\)/i);
    if (m) {
      map[m[1].toUpperCase()] = m[2]
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
    }
  }
  return map;
}

function updateParamHint() {
  const caret = editor.selectionStart;
  if (contextAt(caret).blocked) {
    paramEl.hidden = true;
    return;
  }
  const lineStart = lineStartOf(caret);
  let depth = 0;

  for (let i = caret - 1; i >= lineStart; i--) {
    const c = editor.value[i];
    if (c === ')') depth++;
    else if (c === '(') {
      if (depth === 0) {
        let j = i - 1;
        while (j >= lineStart && /\s/.test(editor.value[j])) j--;
        const end = j + 1;
        while (j >= lineStart && /[A-Za-z0-9_ÄÖÜäöüß]/.test(editor.value[j])) j--;
        const name = editor.value.slice(j + 1, end).toUpperCase();
        const sig = signatures()[name];
        if (!sig) {
          paramEl.hidden = true;
          return;
        }
        let arg = 0;
        let d = 0;
        for (let k = i + 1; k < caret; k++) {
          const ch = editor.value[k];
          if (ch === '(') d++;
          else if (ch === ')') d--;
          else if (ch === ',' && d === 0) arg++;
        }
        arg = Math.min(arg, sig.length - 1);
        paramEl.hidden = false;
        paramEl.innerHTML =
          `<b>${escapeHtml(name)}</b>(` +
          sig
            .map((p, idx) =>
              idx === arg ? `<b>${escapeHtml(p)}</b>` : `<span>${escapeHtml(p)}</span>`
            )
            .join(', ') +
          ')';
        return;
      }
      depth--;
    }
  }
  paramEl.hidden = true;
}

function refreshEditor() {
  if (debugSession) stopDebug(true);
  updateGutter();
  updateHighlight();
  updateSuggestions();
  updateParamHint();
  scheduleValidation();
}


/* ---------------------------- program library ------------------------ */

const PROGRAMS_KEY = 'ks_basic_programs';

function readLibrary() {
  try {
    return JSON.parse(localStorage.getItem(PROGRAMS_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeLibrary(library) {
  try {
    localStorage.setItem(PROGRAMS_KEY, JSON.stringify(library));
  } catch {}
}

function renderLibrary() {
  const library = readLibrary();
  const names = Object.keys(library).sort((a, b) =>
    String(library[b].savedAt || '').localeCompare(String(library[a].savedAt || ''))
  );
  savedPrograms.innerHTML = '';

  if (!names.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'Noch nichts gespeichert.';
    savedPrograms.append(li);
    return;
  }

  for (const name of names) {
    const entry = library[name] || {};
    const li = document.createElement('li');

    const label = document.createElement('span');
    label.className = 'name';
    const strong = document.createElement('strong');
    strong.textContent = name;
    const small = document.createElement('small');
    small.className = 'muted';
    small.textContent = entry.savedAt
      ? new Date(entry.savedAt).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })
      : '';
    label.append(strong, document.createElement('br'), small);

    const load = document.createElement('button');
    load.className = 'btn small ghost';
    load.textContent = 'Laden';
    load.addEventListener('click', () => {
      if (proposal) endProposal();
      editor.value = entry.code || '';
      saveName.value = name;
      refreshEditor();
      setStatus(`„${name}" geladen.`);
    });

    const remove = document.createElement('button');
    remove.className = 'btn small ghost';
    remove.textContent = 'Löschen';
    remove.addEventListener('click', () => {
      if (!confirm(`„${name}" löschen?`)) return;
      const next = readLibrary();
      delete next[name];
      writeLibrary(next);
      renderLibrary();
      setStatus(`„${name}" gelöscht.`);
    });

    li.append(label, load, remove);
    savedPrograms.append(li);
  }
}

saveProgram.addEventListener('click', () => {
  const name =
    saveName.value.trim() ||
    `Programm ${new Date().toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })}`;
  const library = readLibrary();
  const existed = Boolean(library[name]);
  library[name] = { code: editor.value, savedAt: new Date().toISOString() };
  writeLibrary(library);
  renderLibrary();
  saveName.value = '';
  setStatus(existed ? `„${name}" überschrieben.` : `„${name}" gespeichert.`);
});

saveName.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    saveProgram.click();
  }
});

renderLibrary();

/* ------------------------------ running ----------------------------- */

function appendOutput(text, newline) {
  output.textContent += text + (newline ? '\n' : '');
  output.scrollTop = output.scrollHeight;
}

function setStatus(text, error = false) {
  statusEl.textContent = text || '';
  statusEl.classList.toggle('err', error);
}

let asyncRunToken = 0;

async function runProgram() {
  asyncRunToken += 1;
  const myToken = asyncRunToken;
  stopDebug(true);
  hideSuggestions();
  runValidation();
  if (errorLines.size) {
    setStatus('Bitte zuerst die Fehler beheben.', true);
    return;
  }
  setStatus('');
  output.textContent = '';
  resetScene();
  const started = performance.now();
  const hasPause = /\b(PAUSE|WAIT)\b/i.test(editor.value);
  try {
    if (!hasPause) {
      runBasic(editor.value, {
        onPrint: appendOutput,
        onClear: () => {
          output.textContent = '';
        },
        turtle: handlers,
        ask: (message) => window.prompt(message, ''),
        maxSteps: 200000,
        maxOutput: 20000,
      });
      setStatus(`Fertig in ${Math.round(performance.now() - started)} ms`);
      return;
    }

    const res = runBasic(editor.value, {
      onPrint: appendOutput,
      onClear: () => {
        output.textContent = '';
      },
      turtle: handlers,
      ask: (message) => window.prompt(message, ''),
      maxSteps: 200000,
      maxOutput: 20000,
      debug: true,
    });
    const session = res.debug;
    setStatus('Läuft…');
    while (myToken === asyncRunToken) {
      let burst = 0;
      let snap = session.snapshot();
      while (!snap.done && !snap.error && !snap.pauseMs && burst < 400) {
        snap = session.step();
        burst += 1;
      }
      if (snap.error) throw snap.error;
      if (snap.done) {
        setStatus(`Fertig in ${Math.round(performance.now() - started)} ms`);
        break;
      }
      await new Promise((r) => setTimeout(r, snap.pauseMs || 0));
    }
    if (myToken !== asyncRunToken) session.stop();
  } catch (err) {
    if (err instanceof BasicError) {
      setStatus(`Zeile ${err.line ?? '?'}: ${err.message}`, true);
    } else {
      setStatus('Da ist etwas schiefgelaufen: ' + err.message, true);
    }
  }
}


/* ----------------------------- Debugger ----------------------------- */

function debugLineHeight() {
  return parseFloat(getComputedStyle(editor).lineHeight) || 23;
}

function debugPaddingTop() {
  return parseFloat(getComputedStyle(editor).paddingTop) || 14;
}

function lineLabelFor(index) {
  if (index === null || index === undefined) return '?';
  return lineNumberLabels()[index] || String(index + 1);
}

function renderDebugLayer() {
  if (!bpLayer) return;
  bpLayer.innerHTML = '';
  const lh = debugLineHeight();
  const pad = debugPaddingTop();
  const height = bpLayer.clientHeight || 0;

  const place = (className, index, text) => {
    const top = pad + index * lh - editor.scrollTop;
    if (top < -lh || (height && top > height)) return;
    const marker = document.createElement('span');
    marker.className = className;
    marker.style.top = `${top + 4}px`;
    if (text) marker.textContent = text;
    bpLayer.append(marker);
  };

  for (const index of breakpoints) place('bp-dot', index);
  if (debugLine !== null) place('dbg-arrow', debugLine, '▶');
}

function toggleBreakpoint(index) {
  if (index === null || index === undefined || index < 0) return;
  if (!lineNumberLabels()[index]) return;
  if (breakpoints.has(index)) breakpoints.delete(index);
  else breakpoints.add(index);
  renderDebugLayer();
}

function caretLine() {
  return editor.value.slice(0, editor.selectionStart).split('\n').length - 1;
}

function renderVariables(variables) {
  if (!debugVarList) return;
  debugVarList.innerHTML = '';
  for (const variable of variables) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'vname';
    name.textContent = variable.name;
    const kind = document.createElement('span');
    kind.className = 'vkind';
    kind.textContent = variable.kind;
    const value = document.createElement('span');
    value.textContent = variable.value;
    li.append(name, kind, value);
    if (variable.items?.length) {
      const sub = document.createElement('span');
      sub.className = 'vsub';
      sub.textContent = variable.items.join('   ');
      li.append(sub);
    }
    debugVarList.append(li);
  }
}

function handleDebugError(error) {
  if (error instanceof BasicError) {
    setStatus(`Zeile ${error.line ?? '?'}: ${error.message}`, true);
    dbgStatus.textContent = `Fehler in Zeile ${error.line ?? '?'}`;
  } else {
    setStatus('Da ist etwas schiefgelaufen: ' + error.message, true);
    dbgStatus.textContent = 'Fehler';
  }
}

function refreshDebugView(snap, message) {
  if (snap.error) {
    debugLine = null;
    updateHighlight();
    renderVariables(snap.variables);
    handleDebugError(snap.error);
    return;
  }
  debugLine = snap.done ? null : snap.line;
  updateHighlight();
  renderVariables(snap.variables);
  if (snap.done) {
    dbgStatus.textContent = 'Fertig.';
    releaseDebugInteraction();
  } else {
    acquireDebugInteraction();
    dbgStatus.textContent = message || `Pause bei Zeile ${lineLabelFor(snap.line)}`;
  }
}

function acquireDebugInteraction() {
  highlight.style.pointerEvents = 'auto';
  highlight.style.zIndex = '3';
  editor.readOnly = true;
}

function releaseDebugInteraction() {
  highlight.style.pointerEvents = '';
  highlight.style.zIndex = '';
  editor.readOnly = Boolean(proposal);
  varTip.hidden = true;
}

function stopDebug(silent = false) {
  debugPauseRequested = true;
  debugRunning = false;
  if (debugSession) {
    try { debugSession.stop(); } catch {}
    debugSession = null;
  }
  debugLine = null;
  releaseDebugInteraction();
  updateHighlight();
  if (debugVars) debugVars.hidden = true;
  if (dbgStatus && !silent) dbgStatus.textContent = 'Debugger gestoppt.';
  renderDebugLayer();
}

function startDebug() {
  stopDebug(true);
  runValidation();
  if (errorLines.size) {
    setStatus('Bitte zuerst die Fehler beheben.', true);
    return;
  }
  setStatus('');
  output.textContent = '';
  resetScene();
  try {
    const result = runBasic(editor.value, {
      onPrint: appendOutput,
      onClear: () => { output.textContent = ''; },
      turtle: handlers,
      ask: (message) => window.prompt(message, ''),
      maxSteps: 200000,
      maxOutput: 20000,
      debug: true,
    });
    debugSession = result.debug;
    debugPauseRequested = false;
    debugVars.hidden = false;
    refreshDebugView(debugSession.snapshot(), 'Bereit – F8 für den ersten Schritt.');
  } catch (error) {
    if (error instanceof BasicError) setStatus(`Zeile ${error.line ?? '?'}: ${error.message}`, true);
    else setStatus('Da ist etwas schiefgelaufen: ' + error.message, true);
  }
}

function debugStep() {
  if (!debugSession) {
    startDebug();
    if (!debugSession) return;
  }
  const snap = debugSession.step();
  refreshDebugView(snap);
  if (snap.done) debugSession = null;
}

async function debugContinue() {
  if (!debugSession) {
    startDebug();
    if (!debugSession) return;
  }
  if (debugSession.snapshot().done) {
    startDebug();
    if (!debugSession) return;
  }

  debugRunning = true;
  debugPauseRequested = false;
  let counter = 0;
  let resumed = false;

  while (debugSession) {
    const before = debugSession.snapshot();
    if (before.done) break;
    if (debugPauseRequested) break;
    // At the breakpoint we are currently paused on, F5 continues past it.
    if (resumed && breakpoints.has(before.line)) break;
    resumed = true;

    const snap = debugSession.step();
    counter++;
    if (snap.error) {
      debugRunning = false;
      refreshDebugView(snap);
      return;
    }
    if (snap.done) {
      debugRunning = false;
      refreshDebugView(snap);
      debugSession = null;
      return;
    }
    if (breakpoints.has(snap.line)) break;
    if (counter % 300 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
  }

  debugRunning = false;
  if (debugSession) refreshDebugView(debugSession.snapshot());
}

function debugPause() {
  debugPauseRequested = true;
  if (dbgStatus) dbgStatus.textContent = 'Pause angefordert…';
}

function debugWordAt(x, y) {
  if (!document.caretRangeFromPoint) return null;
  const range = document.caretRangeFromPoint(x, y);
  if (!range) return null;

  let node = range.startContainer;
  let offset = range.startOffset;
  let absolute = null;

  if (node === editor) {
    absolute = offset;
  } else {
    const element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    const lineEl = element?.closest?.('.hl-line');
    if (lineEl && lineEl.parentElement) {
      const lineIndex = [...lineEl.parentElement.children].indexOf(lineEl);
      let column = 0;
      const walker = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT);
      let found = false;
      while (walker.nextNode()) {
        if (walker.currentNode === node) {
          column += offset;
          found = true;
          break;
        }
        column += walker.currentNode.textContent.length;
      }
      if (found) {
        const lines = editor.value.split('\n');
        absolute = 0;
        for (let i = 0; i < lineIndex; i++) absolute += (lines[i] || '').length + 1;
        absolute += column;
      }
    }
  }

  if (absolute === null) return null;
  const text = editor.value;
  if (absolute > text.length) return null;

  let start = absolute;
  let end = absolute;
  while (start > 0 && /[A-Za-z0-9_ÄÖÜäöüß]/.test(text[start - 1])) start--;
  while (end < text.length && /[A-Za-z0-9_ÄÖÜäöüß]/.test(text[end])) end++;
  return end > start ? text.slice(start, end) : null;
}

dbgContinue.addEventListener('click', debugContinue);
dbgStep.addEventListener('click', debugStep);
dbgPause.addEventListener('click', debugPause);
dbgStop.addEventListener('click', () => stopDebug(false));
dbgMark.addEventListener('click', () => toggleBreakpoint(caretLine()));

gutter.addEventListener('click', (event) => {
  const lh = debugLineHeight();
  const rect = gutter.getBoundingClientRect();
  const line = Math.floor((event.clientY - rect.top + gutter.scrollTop - debugPaddingTop()) / lh);
  toggleBreakpoint(line);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'F5') {
    event.preventDefault();
    if (event.shiftKey) stopDebug(false);
    else debugContinue();
  } else if (event.key === 'F8') {
    event.preventDefault();
    debugStep();
  } else if (event.key === 'F6') {
    event.preventDefault();
    debugPause();
  } else if (event.key === 'F9') {
    event.preventDefault();
    toggleBreakpoint(caretLine());
  }
});

editorArea.addEventListener('mousemove', (event) => {
  if (!debugSession || debugSession.snapshot().done) {
    varTip.hidden = true;
    return;
  }
  const word = debugWordAt(event.clientX, event.clientY);
  const info = word ? debugSession.lookup(word.toUpperCase()) : null;
  if (!info) {
    varTip.hidden = true;
    return;
  }
  varTip.textContent = info;
  varTip.hidden = false;
  varTip.style.left = `${Math.min(window.innerWidth - 120, event.clientX + 14)}px`;
  varTip.style.top = `${event.clientY + 18}px`;
});

editorArea.addEventListener('mouseleave', () => { varTip.hidden = true; });
editorArea.addEventListener('wheel', (event) => {
  if (highlight.style.pointerEvents === 'auto') {
    editor.scrollTop += event.deltaY;
    event.preventDefault();
  }
}, { passive: false });

function loadExample(name) {
  if (EXAMPLES[name]) {
    editor.value = EXAMPLES[name];
    refreshEditor();
    runProgram();
  }
}


/* ----------------------------- KI-Hilfe ----------------------------- */

let proposal = null;
let diffPreview = null;
let lastInstruction = '';
const aiModeInputs = document.querySelectorAll('input[name="aiMode"]');
let errorLines = new Map();
let validationTimer = null;

function setAiStatus(text, error = false) {
  aiStatus.textContent = text || '';
  aiStatus.classList.toggle('err', error);
}

async function readAnswer(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let index;
    while ((index = buffer.indexOf('\n\n')) !== -1) {
      const chunk = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      const line = chunk.split('\n').find((l) => l.startsWith('data:'));
      if (!line) continue;
      let event;
      try {
        event = JSON.parse(line.slice(5).trim());
      } catch {
        continue;
      }
      if (event.type === 'delta') text += event.text;
      if (event.type === 'error') throw new Error(event.error || 'Unbekannter Fehler');
    }
  }
  return text;
}

const AI_HISTORY_KEY = 'ks_ai_history';
const AI_HISTORY_MAX = 12;

function loadHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(AI_HISTORY_KEY) || '[]');
    return Array.isArray(list) ? list.filter((item) => typeof item === 'string' && item.trim()) : [];
  } catch {
    return [];
  }
}

function renderHistory() {
  if (!aiHistory) return;
  const list = loadHistory();
  aiHistory.innerHTML = '';
  if (!list.length) {
    aiHistory.hidden = true;
    return;
  }
  aiHistory.hidden = false;
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Letzte Anfragen …';
  aiHistory.append(placeholder);
  for (const item of list) {
    const option = document.createElement('option');
    option.value = item;
    option.textContent = item.length > 90 ? `${item.slice(0, 90)}…` : item.replace(/\s+/g, ' ');
    aiHistory.append(option);
  }
  aiHistory.value = '';
}

function rememberInstruction(text) {
  const clean = String(text || '').trim();
  if (!clean) return;
  const list = loadHistory().filter((item) => item !== clean);
  list.unshift(clean);
  try {
    localStorage.setItem(AI_HISTORY_KEY, JSON.stringify(list.slice(0, AI_HISTORY_MAX)));
  } catch {}
  renderHistory();
}

function resizePrompt() {
  aiPrompt.style.height = 'auto';
  aiPrompt.style.height = `${Math.min(132, Math.max(42, aiPrompt.scrollHeight))}px`;
}

function aiModeValue() {
  return document.querySelector('input[name="aiMode"]:checked')?.value || 'edit';
}

function getChildId() {
  return localStorage.getItem('ks_child_id');
}

async function askQuestion(question) {
  const childId = getChildId();
  if (!childId) {
    setAiStatus('Bitte zuerst im Chat ein Profil wählen – dann klappt es mit der KI-Hilfe.', true);
    return;
  }
  aiSend.disabled = true;
  setAiStatus('Kiki antwortet …');
  try {
    const message = [
      'Du beantwortest eine Frage zum Kiki-BASIC-Dialekt.',
      'Hier ist die genaue Sprachreferenz – antworte nur mit Befehlen, die darin vorkommen:',
      '',
      SYNTAX_REFERENCE,
      '',
      `Frage: ${question}`,
    ].join('\n');

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ childId, message, displayMessage: question, maxTokens: 900 }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setAiStatus(data.error || 'Kiki antwortet gerade nicht. Versuch es nochmal.', true);
      return;
    }
    const answer = await readAnswer(response);
    showAnswer(answer);
  } catch {
    setAiStatus('Verbindung fehlgeschlagen. Bitte nochmal versuchen.', true);
  } finally {
    aiSend.disabled = false;
  }
}

function showAnswer(answer) {
  proposal = null;
  diffPreview = null;
  if (proposalBanner) proposalBanner.hidden = true;
  if (aiSplit) aiSplit.classList.add('single');
  if (aiExplainTitle) aiExplainTitle.textContent = 'Kikis Antwort';
  aiPreview.hidden = false;
  aiExplain.textContent = String(answer || '').trim() || 'Kiki hat keine Antwort geschickt.';
  aiCode.textContent = '';
  aiApply.hidden = true;
  aiRetry.hidden = false;
  aiDiscard.textContent = 'Schließen';
  setAiStatus('Antwort von Kiki.');
}

async function requestEdit(strong = false) {
  if (proposal) return;
  let instruction = aiPrompt.value.trim();
  if (!instruction) {
    setAiStatus('Schreib zuerst, was du wissen oder ändern möchtest.', true);
    aiPrompt.focus();
    return;
  }
  rememberInstruction(instruction);
  if (aiModeValue() === 'ask') {
    lastInstruction = instruction;
    askQuestion(instruction);
    return;
  }
  if (!instruction) {
    setAiStatus('Schreib zuerst, was geändert werden soll.', true);
    aiPrompt.focus();
    return;
  }
  const childId = getChildId();
  if (!childId) {
    setAiStatus('Bitte zuerst im Chat ein Profil wählen – dann klappt es mit der KI-Hilfe.', true);
    return;
  }

  const fresh = !editor.value.trim() || document.querySelector('input[name="aiMode"]:checked')?.value === 'new';
  lastInstruction = instruction;
  if (strong) {
    instruction += '\n\nWichtig: Antworte mit einem kurzen Satz Erklärung und dann genau einem Codeblock.';
  }
  const source = editor.value;
  const displayInstruction = aiPrompt.value.trim();
  const prompt = buildEditPrompt(source, instruction, { fresh });
  aiSend.disabled = true;
  aiPreview.hidden = true;
  proposal = null;
  diffPreview = null;
  setAiStatus('Kiki denkt nach …');

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ childId, message: prompt, displayMessage: displayInstruction, maxTokens: 1500 }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (data.code === 'locked') {
        setAiStatus('Bitte zuerst im Chat mit Passwort anmelden.', true);
      } else if (data.code === 'time-limit' || data.code === 'message-limit') {
        setAiStatus(data.error || 'Für heute ist das Budget aufgebraucht.', true);
      } else {
        setAiStatus(data.error || 'Das hat nicht geklappt.', true);
      }
      return;
    }

    const answer = await readAnswer(response);
    showProposal(answer, source);
  } catch (err) {
    setAiStatus('Verbindung fehlgeschlagen: ' + err.message, true);
  } finally {
    aiSend.disabled = Boolean(proposal);
  }
}

function showProposal(answer, source) {
  if (aiSplit) aiSplit.classList.remove('single');
  if (aiExplainTitle) aiExplainTitle.textContent = 'Kikis Erklärung';
  const { explanation, code } = splitAnswer(answer);
  if (!code) {
    proposal = null;
    diffPreview = null;
    aiPreview.hidden = false;
    aiExplain.textContent = explanation || 'Kiki hat nur Text geschickt.';
    aiCode.textContent = '(kein Programm im Codeblock)';
    aiApply.hidden = true;
    aiRetry.hidden = false;
    if (proposalBanner) proposalBanner.hidden = true;
    aiDiscard.textContent = 'Schließen';
    setAiStatus('Kiki hat kein Programm zurückgegeben – hier steht, was sie geschrieben hat.', true);
    aiSend.disabled = false;
    return;
  }
  aiApply.hidden = false;
  aiRetry.hidden = true;
  aiDiscard.textContent = 'Verwerfen';

  let cleaned = code;
  if (!hasLineNumbers(source)) cleaned = stripLineNumbers(cleaned);

  const diff = diffLines(source, cleaned);
  proposal = { original: source, code: cleaned };

  // A completely new program would paint every line green – that is just noise.
  const sourceLines = source.split('\n').filter((line) => line.trim()).length;
  const wholeRewrite =
    sourceLines > 0 && diff.changed.length > Math.max(5, Math.ceil(sourceLines * 0.6));
  diffPreview = wholeRewrite ? null : new Set(diff.changed);

  editor.value = cleaned;
  editor.readOnly = true;
  if (proposalBanner) proposalBanner.hidden = false;
  aiExplain.textContent = explanation || 'Kiki hat den Code angepasst.';
  aiCode.textContent = cleaned;
  aiPreview.hidden = false;

  hideSuggestions();
  updateGutter();
  updateHighlight();
  updateParamHint();
  setAiStatus(
    diff.changed.length === 0
      ? 'Kiki sieht keinen Unterschied – der Code bleibt gleich.'
      : wholeRewrite
        ? `Vorschlag für ein neues Programm – ${cleaned.split('\n').length} Zeilen.`
        : `Vorschlag bereit – ${diff.changed.length === 1 ? '1 Zeile' : diff.changed.length + ' Zeilen'} geändert.`
  );
  aiSend.disabled = true;
}

function endProposal() {
  proposal = null;
  diffPreview = null;
  editor.readOnly = false;
  aiPreview.hidden = true;
  aiApply.hidden = false;
  aiRetry.hidden = true;
  aiDiscard.textContent = 'Verwerfen';
  aiSend.disabled = false;
  if (proposalBanner) proposalBanner.hidden = true;
  if (aiSplit) aiSplit.classList.remove('single');
  if (aiExplainTitle) aiExplainTitle.textContent = 'Kikis Erklärung';
}

aiSend.addEventListener('click', () => requestEdit(false));
for (const input of aiModeInputs) {
  input.addEventListener('change', updateAiMode);
}
for (const button of aiExamples.querySelectorAll('button[data-q]')) {
  button.addEventListener('click', () => {
    aiPrompt.value = button.dataset.q;
    resizePrompt();
    aiPrompt.focus();
  });
}
function updateAiMode() {
  const mode = aiModeValue();
  aiSend.textContent = mode === 'new' ? 'Erstellen' : mode === 'ask' ? 'Fragen' : 'Ändern';
  aiPrompt.placeholder =
    mode === 'new'
      ? 'Was soll Kiki bauen?'
      : mode === 'ask'
        ? 'Was möchtest du wissen?'
        : 'Was soll geändert werden?';
  if (aiExamples) aiExamples.hidden = mode !== 'ask';
}
updateAiMode();
aiRetry.addEventListener('click', () => {
  aiPreview.hidden = true;
  aiRetry.hidden = true;
  aiApply.hidden = false;
  aiDiscard.textContent = 'Verwerfen';
  aiPrompt.value = lastInstruction;
  requestEdit(true);
});
aiPrompt.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    requestEdit(false);
  }
});
aiPrompt.addEventListener('input', resizePrompt);
aiHistory.addEventListener('change', () => {
  if (!aiHistory.value) return;
  aiPrompt.value = aiHistory.value;
  resizePrompt();
  aiPrompt.focus();
});
renderHistory();
resizePrompt();
aiApply.addEventListener('click', () => {
  if (!proposal) return;
  endProposal();
  setAiStatus('Übernommen und gestartet.');
  refreshEditor();
  runProgram();
});
aiDiscard.addEventListener('click', () => {
  if (proposal) editor.value = proposal.original;
  endProposal();
  setAiStatus('Vorschlag verworfen.');
  refreshEditor();
});

/* ------------------------------ events ------------------------------ */

editor.addEventListener('input', refreshEditor);
editor.addEventListener('scroll', syncScroll);
gutter.addEventListener('wheel', (event) => {
  editor.scrollTop += event.deltaY;
  event.preventDefault();
}, { passive: false });
editor.addEventListener('click', () => {
  // Moving the caret with the mouse must not open the suggestion list.
  hideSuggestions();
  updateParamHint();
});
editor.addEventListener('keyup', (e) => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;

  // Arrow keys only navigate an already open list; they never open it.
  if (!suggestEl.hidden && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
    updateParamHint();
    return;
  }

  hideSuggestions();
  updateParamHint();
});

editor.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault();
    runProgram();
    return;
  }
  if (!suggestEl.hidden && suggestions.length) {
    if (e.key === 'Tab') {
      e.preventDefault();
      acceptSuggestion();
      return;
    }
    if (e.key === 'Enter') {
      // Enter always starts a new line – never accepts a suggestion.
      hideSuggestions();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selected = (selected + 1) % suggestions.length;
      renderSuggestions();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      selected = (selected - 1 + suggestions.length) % suggestions.length;
      renderSuggestions();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      hideSuggestions();
      return;
    }
  }

  if (e.key === 'Tab') {
    e.preventDefault();
    if (completeBlock()) return;
    const pos = editor.selectionStart;
    editor.value = editor.value.slice(0, pos) + '  ' + editor.value.slice(editor.selectionEnd);
    editor.setSelectionRange(pos + 2, pos + 2);
    refreshEditor();
  }
});

suggestEl.addEventListener('mousedown', (e) => {
  const button = e.target.closest('[data-index]');
  if (!button) return;
  e.preventDefault();
  acceptSuggestion(Number(button.dataset.index));
});

document.getElementById('run').addEventListener('click', runProgram);
document.getElementById('clearOut').addEventListener('click', () => {
  output.textContent = '';
  setStatus('');
});
for (const button of document.querySelectorAll('[data-example]')) {
  button.addEventListener('click', () => loadExample(button.dataset.example));
}

setupCanvas();
resetScene();

const saved = localStorage.getItem('ks_basic_program');
if (saved && saved.trim()) {
  editor.value = saved;
  setStatus('Code geladen – tippe auf „Starten".');
} else {
  editor.value = EXAMPLES.sterne;
}
refreshEditor();

window.addEventListener('resize', () => {
  setupCanvas();
  render();
});

const canvasStage = document.getElementById('canvasStage');
const canvasFsBtn = document.getElementById('canvasFsBtn');
const FS_EXPAND_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>';
const FS_EXIT_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>';

const editorStage = document.getElementById('editorStage');
const editorFsBtn = document.getElementById('editorFsBtn');
const consoleStage = document.getElementById('consoleStage');
const consoleFsBtn = document.getElementById('consoleFsBtn');

function togglePaneFullscreen(stage, btn, active) {
  if (!stage || !btn) return;
  stage.classList.toggle('is-fullscreen', active);
  btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  btn.title = active ? 'Vollbild beenden' : 'Vollbild';
  btn.innerHTML = active ? FS_EXIT_SVG : FS_EXPAND_SVG;
  setupCanvas();
  render();
}

function setCanvasFullscreen(active) {
  togglePaneFullscreen(canvasStage, canvasFsBtn, active);
}

if (canvasFsBtn) {
  canvasFsBtn.addEventListener('click', () => setCanvasFullscreen(!canvasStage.classList.contains('is-fullscreen')));
}
if (editorFsBtn && editorStage) {
  editorFsBtn.addEventListener('click', () => {
    togglePaneFullscreen(editorStage, editorFsBtn, !editorStage.classList.contains('is-fullscreen'));
    refreshEditor();
  });
}
if (consoleFsBtn && consoleStage) {
  consoleFsBtn.addEventListener('click', () => {
    togglePaneFullscreen(consoleStage, consoleFsBtn, !consoleStage.classList.contains('is-fullscreen'));
  });
}
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (canvasStage?.classList.contains('is-fullscreen')) setCanvasFullscreen(false);
  if (editorStage?.classList.contains('is-fullscreen')) togglePaneFullscreen(editorStage, editorFsBtn, false);
  if (consoleStage?.classList.contains('is-fullscreen')) togglePaneFullscreen(consoleStage, consoleFsBtn, false);
});

const canvasZoomOut = document.getElementById('canvasZoomOut');
const canvasZoomIn = document.getElementById('canvasZoomIn');
const canvasZoomReset = document.getElementById('canvasZoomReset');

function updateZoomUI() {
  if (canvasZoomReset) canvasZoomReset.textContent = `${Math.round(viewZoom * 100)}%`;
  if (canvasZoomOut) canvasZoomOut.disabled = viewZoom <= ZOOM_STEPS[0];
  if (canvasZoomIn) canvasZoomIn.disabled = viewZoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1];
}

function stepZoom(dir) {
  let idx = ZOOM_STEPS.findIndex((z) => z >= viewZoom - 1e-6);
  if (idx < 0) idx = ZOOM_STEPS.length - 1;
  const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, idx + dir));
  viewZoom = ZOOM_STEPS[nextIdx];
  updateZoomUI();
  render();
}

if (canvasZoomOut && canvasZoomIn && canvasZoomReset) {
  canvasZoomOut.addEventListener('click', () => stepZoom(-1));
  canvasZoomIn.addEventListener('click', () => stepZoom(1));
  canvasZoomReset.addEventListener('click', () => {
    viewZoom = 1;
    viewPanX = 0;
    viewPanY = 0;
    camYaw = 38;
    camPitch = 24;
    updateZoomUI();
    render();
  });
  updateZoomUI();
}

// Shift + scrollwheel (or trackpad pinch via ctrlKey) to zoom on the canvas
canvas.addEventListener(
  'wheel',
  (e) => {
    if (!e.shiftKey && !e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    stepZoom(dir);
  },
  { passive: false }
);

// Mouse / touch drag: rotates camera in 3D mode, pans view in 2D mode
let panDrag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  panDrag = { x: e.clientX, y: e.clientY, startPanX: viewPanX, startPanY: viewPanY, startYaw: camYaw, startPitch: camPitch };
  canvas.classList.add('is-dragging');
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!panDrag) return;
  const dxPx = e.clientX - panDrag.x;
  const dyPx = e.clientY - panDrag.y;
  if (mode3d) {
    camYaw = panDrag.startYaw + dxPx * 0.45;
    camPitch = Math.max(-85, Math.min(85, panDrag.startPitch + dyPx * 0.35));
    render();
    return;
  }
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const vw = getViewWorld();
  viewPanX = panDrag.startPanX - (dxPx / rect.width) * (vw.xmax - vw.xmin);
  viewPanY = panDrag.startPanY + (dyPx / rect.height) * (vw.ymax - vw.ymin);
  render();
});
const endPanDrag = (e) => {
  if (!panDrag) return;
  panDrag = null;
  canvas.classList.remove('is-dragging');
  try { canvas.releasePointerCapture?.(e.pointerId); } catch {}
};
canvas.addEventListener('pointerup', endPanDrag);
canvas.addEventListener('pointercancel', endPanDrag);

// Live (x, y) coordinates badge accounting for object-fit: contain inside #turtle
const canvasCoords = document.getElementById('canvasCoords');
function clientToWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const canvasAr = W / H;
  const rectAr = rect.width / rect.height;
  let drawW = rect.width;
  let drawH = rect.height;
  let offsetX = 0;
  let offsetY = 0;
  if (rectAr > canvasAr) {
    drawW = rect.height * canvasAr;
    offsetX = (rect.width - drawW) / 2;
  } else {
    drawH = rect.width / canvasAr;
    offsetY = (rect.height - drawH) / 2;
  }
  const rx = (clientX - rect.left - offsetX) / drawW;
  const ry = (clientY - rect.top - offsetY) / drawH;
  if (rx < 0 || rx > 1 || ry < 0 || ry > 1) return null;
  const vw = getViewWorld();
  return {
    x: vw.xmin + rx * (vw.xmax - vw.xmin),
    y: vw.ymax - ry * (vw.ymax - vw.ymin),
  };
}
if (canvasCoords) {
  canvas.addEventListener('pointermove', (e) => {
    const pt = clientToWorld(e.clientX, e.clientY);
    if (!pt) {
      canvasCoords.hidden = true;
      return;
    }
    const fmt = (v) => (Math.abs(v) < 10 ? v.toFixed(1) : Math.round(v).toString());
    canvasCoords.textContent = `x: ${fmt(pt.x)} · y: ${fmt(pt.y)}`;
    canvasCoords.hidden = false;
  });
  canvas.addEventListener('pointerleave', () => {
    canvasCoords.hidden = true;
  });
}

// Auto-Fit button (⊡): zoom & pan so all drawn objects fit nicely inside the canvas
const canvasFitBtn = document.getElementById('canvasFitBtn');
if (canvasFitBtn) {
  canvasFitBtn.addEventListener('click', () => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const include = (x, y) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    };
    for (const s of segments) {
      include(s.x1, s.y1);
      include(s.x2, s.y2);
    }
    for (const c of circles) {
      const r = c.pxRadius ? 0 : Math.abs(c.r || 0);
      include(c.x - r, c.y - r);
      include(c.x + r, c.y + r);
    }
    for (const sh of shapes) {
      if (sh.kind === 'rect') {
        include(sh.x, sh.y);
        include(sh.x + sh.w, sh.y + sh.h);
      } else if (sh.kind === 'ellipse') {
        include(sh.x - Math.abs(sh.rx), sh.y - Math.abs(sh.ry));
        include(sh.x + Math.abs(sh.rx), sh.y + Math.abs(sh.ry));
      } else if (sh.kind === 'triangle') {
        include(sh.x1, sh.y1);
        include(sh.x2, sh.y2);
        include(sh.x3, sh.y3);
      } else if (sh.kind === 'arc') {
        include(sh.x - Math.abs(sh.r), sh.y - Math.abs(sh.r));
        include(sh.x + Math.abs(sh.r), sh.y + Math.abs(sh.r));
      }
    }
    for (const t of texts) {
      if (!t.isLegend) include(t.x, t.y);
    }
    if (!Number.isFinite(minX)) {
      viewZoom = 1;
      viewPanX = 0;
      viewPanY = 0;
      updateZoomUI();
      render();
      return;
    }
    const baseW = Math.max(1e-6, world.xmax - world.xmin);
    const baseH = Math.max(1e-6, world.ymax - world.ymin);
    const objW = Math.max(baseW * 0.05, (maxX - minX) * 1.25);
    const objH = Math.max(baseH * 0.05, (maxY - minY) * 1.25);
    viewZoom = Math.max(0.25, Math.min(4, Math.min(baseW / objW, baseH / objH)));
    viewPanX = (minX + maxX) / 2 - (world.xmin + world.xmax) / 2;
    viewPanY = (minY + maxY) / 2 - (world.ymin + world.ymax) / 2;
    updateZoomUI();
    render();
  });
}

// PNG export button (📷)
const canvasSaveBtn = document.getElementById('canvasSaveBtn');
if (canvasSaveBtn) {
  canvasSaveBtn.addEventListener('click', () => {
    try {
      const link = document.createElement('a');
      link.download = 'kiki-zeichnung.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch {}
  });
}

// Draggable splitters (horizontal & vertical) persisted in localStorage
const codeGrid = document.getElementById('codeGrid');
const codeSide = document.getElementById('codeSide');
const splitV = document.getElementById('splitV');
const splitH = document.getElementById('splitH');

const savedSplitX = localStorage.getItem('ks_code_split_x');
if (savedSplitX && codeGrid) codeGrid.style.setProperty('--split-x', savedSplitX);
const savedSplitY = localStorage.getItem('ks_code_split_y');
if (savedSplitY && codeSide) codeSide.style.setProperty('--split-y', savedSplitY);

if (splitV && codeGrid) {
  let draggingV = false;
  splitV.addEventListener('pointerdown', (e) => {
    draggingV = true;
    splitV.classList.add('is-dragging');
    splitV.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  });
  splitV.addEventListener('pointermove', (e) => {
    if (!draggingV) return;
    const rect = codeGrid.getBoundingClientRect();
    const pct = Math.max(25, Math.min(75, ((e.clientX - rect.left) / rect.width) * 100));
    const val = `${pct.toFixed(1)}%`;
    codeGrid.style.setProperty('--split-x', val);
    localStorage.setItem('ks_code_split_x', val);
  });
  const stopV = () => {
    draggingV = false;
    splitV.classList.remove('is-dragging');
  };
  splitV.addEventListener('pointerup', stopV);
  splitV.addEventListener('pointercancel', stopV);
}

if (splitH && codeSide) {
  let draggingH = false;
  splitH.addEventListener('pointerdown', (e) => {
    draggingH = true;
    splitH.classList.add('is-dragging');
    splitH.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  });
  splitH.addEventListener('pointermove', (e) => {
    if (!draggingH) return;
    const rect = codeSide.getBoundingClientRect();
    const pct = Math.max(25, Math.min(82, ((e.clientY - rect.top) / rect.height) * 100));
    const val = `${pct.toFixed(1)}%`;
    codeSide.style.setProperty('--split-y', val);
    localStorage.setItem('ks_code_split_y', val);
  });
  const stopH = () => {
    draggingH = false;
    splitH.classList.remove('is-dragging');
  };
  splitH.addEventListener('pointerup', stopH);
  splitH.addEventListener('pointercancel', stopH);
}

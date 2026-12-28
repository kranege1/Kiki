/* Turtle + editor for /programmieren */
import { runBasic, BasicError, COLORS, validateBasic } from '/basic.js';
import { EXAMPLES } from '/code-examples.js';
import { createRenderer3D } from '/code-renderer-3d.js';
import { createCanvasUI, parseControlsFromCode } from '/code-ui.js';
import { setupLibrary } from '/code-library.js';
import { setupLayout } from '/code-layout.js';
import { setupDebugger } from '/code-debugger.js';
import { setupAI } from '/code-ai.js';
import { detectPlottedFunctions, formatCoordValue } from '/code-plot.js';
import { createAudioEngine, saveMidiFile, listMidiFiles, deleteMidiFile } from '/code-audio.js';
import { exportStandaloneHtml } from '/kiki-export.js';
import { speakWithGemini, stopGeminiSpeech } from '/gemini-tts-client.js';
import {
  extractUserSymbols,
  getActiveCallContext,
  buildCompletions,
  getCaretCoords,
  isInCommentOrString,
  CONTROL_PROPS,
  getPropsForKind,
} from '/code-intellisense.js';

const APP_VERSION = 'v136';
const ideVersionEl = document.getElementById('ideVersion');
if (ideVersionEl) ideVersionEl.textContent = APP_VERSION;

const BASE_W = 640;
const BASE_H = 440;
let W = BASE_W;
let H = BASE_H;

const audioEngine = createAudioEngine({
  onStatus: (msg, err) => setStatus(msg, err),
});
function playBeep() {
  audioEngine.beep();
}

const SAY_MALE_DEFAULT = 'Charon';
const SAY_FEMALE_DEFAULT = 'Leda';

function resolveSayOptions(rawGender = '', rawVoice = '') {
  const gRaw = String(rawGender || '').trim();
  const vRaw = String(rawVoice || '').trim();
  const gLow = gRaw.toLowerCase();
  let gender = 'W';
  let voice = vRaw;
  if (!gLow || gLow === 'w' || gLow === 'f' || gLow === 'weiblich' || gLow === 'frau') {
    gender = 'W';
  } else if (gLow === 'm' || gLow === 'maennlich' || gLow === 'männlich' || gLow === 'mann') {
    gender = 'M';
  } else if (!vRaw) {
    // Allow shorthand: SAY "Hallo", "Puck"
    voice = gRaw;
  }
  const resolvedVoice = voice || (gender === 'M' ? SAY_MALE_DEFAULT : SAY_FEMALE_DEFAULT);
  return { gender, voice: resolvedVoice, explicitVoice: voice };
}

function stopSaySpeech() {
  stopGeminiSpeech();
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
  audioEngine.setMusicDucked(false);
}

function speakWithBrowserFallback(text, { gender, voice }) {
  if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
    audioEngine.setMusicDucked(false);
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'de-DE';
    const voices = window.speechSynthesis.getVoices?.() || [];
    const deVoices = voices.filter((v) => /^de/i.test(v.lang || ''));
    const pool = deVoices.length ? deVoices : voices;
    let picked = null;
    if (voice && voice.toLowerCase() !== 'system') {
      const target = voice.toLowerCase();
      picked = pool.find((v) => v.name.toLowerCase().includes(target));
    }
    if (!picked) {
      const rx = gender === 'M'
        ? /markus|martin|viktor|stefan|daniel|yannick|hans|klaus|male|mann/i
        : /anna|petra|helena|katrin|marlene|vicki|sarah|female|frau/i;
      picked = pool.find((v) => rx.test(v.name || '')) || deVoices[0] || null;
    }
    if (picked) utt.voice = picked;
    if (gender === 'M' && !picked) utt.pitch = 0.88;
    utt.volume = Math.max(0, Math.min(1, audioEngine.getSfxVolume() / 100));
    utt.onstart = () => audioEngine.setMusicDucked(true, 0.24);
    utt.onend = () => audioEngine.setMusicDucked(false);
    utt.onerror = () => audioEngine.setMusicDucked(false);
    audioEngine.setMusicDucked(true, 0.24);
    window.speechSynthesis.speak(utt);
  } catch {
    audioEngine.setMusicDucked(false);
  }
}

function sayText(rawText, rawGender = '', rawVoice = '') {
  const text = String(rawText || '').trim();
  if (!text) return;
  if (audioEngine.getSfxVolume() <= 0) return;
  const { gender, voice, explicitVoice } = resolveSayOptions(rawGender, rawVoice);
  stopSaySpeech();

  if (voice.toLowerCase() === 'system') {
    speakWithBrowserFallback(text, { gender, voice });
    return;
  }

  let childId = null;
  try { childId = localStorage.getItem('ks_child_id'); } catch {}
  if (!childId) {
    speakWithBrowserFallback(text, { gender, voice: explicitVoice });
    return;
  }

  speakWithGemini(text, {
    childId,
    voice,
    onPlaying: () => audioEngine.setMusicDucked(true, 0.24),
    onEnd: () => audioEngine.setMusicDucked(false),
    onError: () => speakWithBrowserFallback(text, { gender, voice: explicitVoice }),
  });
}

const canvas = document.getElementById('turtle');
const ctx = canvas.getContext('2d');
const canvasAspectBtn = document.getElementById('canvasAspectBtn');
const canvasZoomOut = document.getElementById('canvasZoomOut');
const canvasZoomIn = document.getElementById('canvasZoomIn');
const canvasZoomReset = document.getElementById('canvasZoomReset');
const canvasStrokeScale = document.getElementById('canvasStrokeScale');
const canvasFitBtn = document.getElementById('canvasFitBtn');
const canvasMoreBtn = document.getElementById('canvasMoreBtn');
const canvasMoreMenu = document.getElementById('canvasMoreMenu');
const canvasCoordsBtn = document.getElementById('canvasCoordsBtn');
let showCoordsOverlay = (() => {
  try { return localStorage.getItem('ks_show_coords') !== '0'; } catch { return true; }
})();
let canvasUI = null;
const editor = document.getElementById('code');
const output = document.getElementById('out');
const statusEl = document.getElementById('status');
const runPill = document.getElementById('runPill');
const runStateText = document.getElementById('runStateText');
const perfPill = document.getElementById('perfPill');
const gutter = document.getElementById('gutter');
const editorArea = document.querySelector('.editor-area');
const editorStage = document.getElementById('editorStage');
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

let debuggerCtl = null;
let aiCtl = null;
let errorLines = new Map();
let validationTimer = null;

/* ------------------------------ tokens ------------------------------ */

const CONTROL = new Set([
  'IF', 'THEN', 'ELSE', 'ELSEIF', 'END', 'FOR', 'TO', 'STEP', 'NEXT',
  'SUB', 'FUNCTION', 'CALL', 'RETURN', 'EXIT', 'GOTO', 'LET', 'DIM', 'AS', 'CONST',
  'INTEGER', 'LONG', 'SINGLE', 'DOUBLE', 'STRING', 'BOOLEAN', 'REM',
  'AND', 'OR', 'NOT', 'MOD', 'STOP',
]);
const COMMANDS = new Set([
  'PRINT', 'CLS', 'HOME', 'FD', 'FORWARD', 'BK', 'BACK', 'RT', 'RIGHT', 'PENWIDTH', 'FILL', 'NOFILL', 'TEXT', 'INPUT', 'PSET', 'LINE', 'BEEP', 'TONE', 'PLAY', 'PLAYMIDI', 'STOPMUSIC', 'MUSICVOL', 'SFX', 'SFXVOL', 'SAY', 'SPRITE', 'SPRITEFRAMES', 'WALK', 'WALKAREA',
  'RECT', 'ELLIPSE', 'TRIANGLE', 'ARC', 'HT', 'HIDETURTLE', 'ST', 'SHOWTURTLE', 'DRAWAXIS', 'LEGEND', 'DASHED', 'SOLID',
  'BGCOLOR', 'BGIMAGE', 'DRAWIMAGE', 'SAVEFILE', 'LOADFILE', 'SAVEDATA', 'LOADDATA', 'ARROW', 'PAUSE', 'WAIT', 'DEG', 'RAD', 'BUTTON', 'TEXTBOX', 'LABEL', 'CHECKBOX', 'SLIDER', 'SETTEXT', 'SETVAL', 'CLEARUI', 'WAITKEY', 'WHILE', 'WEND', 'DO', 'LOOP', 'UNTIL', 'SELECT', 'CASE', 'SWAP', 'RANDOMIZE', 'BYVAL', 'BYREF',
  'DRAWAXIS3D', 'LINE3D', 'ARROW3D', 'POINT3D', 'TEXT3D', 'BOX3D', 'CONE3D', 'CYLINDER3D', 'SPHERE3D', 'PYRAMID3D', 'TORUS3D', 'CAMERA',
  'LT', 'LEFT', 'PU', 'PENUP', 'PD', 'PENDOWN', 'UP', 'DOWN', 'HOCH', 'RUNTER', 'STIFT', 'COLOR', 'PEN', 'CIRCLE', 'SETXY',
]);
const BUILTINS = new Set([
  'ABS', 'INT', 'ROUND', 'SQR', 'SIN', 'COS', 'RND', 'LEN', 'RGB',
  'UCASE', 'LCASE', 'LEFT', 'RIGHT', 'MID', 'INSTR', 'VAL', 'STR', 'CHR', 'ASC',
  'SGN', 'TAN', 'ATN', 'ATN2', 'DEG', 'RAD', 'EXP', 'LOG', 'FIX', 'UBOUND', 'LBOUND',
  'TRIM', 'REPLACE', 'SPACE', 'TIMER', 'PI', 'MIN', 'MAX', 'MOUSEX', 'MOUSEY', 'MOUSEBTN', 'LASTKEY', 'KEYDOWN', 'CLICKED', 'GETTEXT', 'GETVAL',
  'VBXMIN', 'VBXMAX', 'VBYMIN', 'VBYMAX', 'VBSTEP',
  'VBNONE', 'VBAXISNONE', 'VBAXISCENTER', 'VBAXISFRAME', 'VBCANVAS', 'VBAXIS',
  'TRUE', 'FALSE', 'VBRED', 'VBBLUE', 'VBGREEN', 'VBYELLOW', 'VBORANGE', 'VBBLACK', 'VBWHITE', 'VBCYAN', 'VBMAGENTA', 'VBCRLF', 'VBNEWLINE', 'VBTAB',
  'CINT', 'CLNG', 'CDBL', 'CSTR', 'CBOOL', 'IIF',
]);

const VB_CASE = {
  VBNONE: 'vbNone',
  VBAXISNONE: 'vbAxisNone',
  VBAXISCENTER: 'vbAxisCenter',
  VBAXISFRAME: 'vbAxisFrame',
  VBCANVAS: 'vbCanvas',
  VBAXIS: 'vbAxis',
  VBXMIN: 'vbXMin',
  VBXMAX: 'vbXMax',
  VBYMIN: 'vbYMin',
  VBYMAX: 'vbYMax',
  VBSTEP: 'vbStep',
  VBRED: 'vbRed',
  VBBLUE: 'vbBlue',
  VBGREEN: 'vbGreen',
  VBYELLOW: 'vbYellow',
  VBORANGE: 'vbOrange',
  VBBLACK: 'vbBlack',
  VBWHITE: 'vbWhite',
  VBCYAN: 'vbCyan',
  VBMAGENTA: 'vbMagenta',
  VBCRLF: 'vbCrLf',
  VBNEWLINE: 'vbNewLine',
  VBTAB: 'vbTab',
};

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
  DRAWAXIS: 'Koordinaten-Achsen: DRAWAXIS xmin, xmax, ymin, ymax [, vbAxisCenter|vbAxisFrame|vbNone]',
  VBNONE: 'Konstante (0): Achsen ausblenden',
  VBAXISCENTER: 'Konstante (1): Achsen in der Mitte (Standard)',
  VBAXISFRAME: 'Konstante (2): Achsen als Rahmen am Rand',
  VBCANVAS: 'Position in Canvas-Pixeln von oben links (fest)',
  VBAXIS: 'Position in DRAWAXIS-Koordinaten (wandert mit)',
  VBXMIN: 'Linker sichtbarer X-Rand nach aktuellem Zoom/Pan',
  VBXMAX: 'Rechter sichtbarer X-Rand nach aktuellem Zoom/Pan',
  VBYMIN: 'Unterer sichtbarer Y-Rand nach aktuellem Zoom/Pan',
  VBYMAX: 'Oberer sichtbarer Y-Rand nach aktuellem Zoom/Pan',
  VBSTEP: 'Passende Schrittweite zum aktuellen Zoom (~250 Punkte)',
  LABEL: 'Text-Label auf der Form: LABEL "name", "Text", x, y [, b, h [, vbCanvas|vbAxis]]',
  CHECKBOX: 'Kontrollkästchen auf der Form: CHECKBOX "name", "Text", x, y [, 0|1 [, vbCanvas|vbAxis]]',
  SLIDER: 'Schieberegler auf der Form: SLIDER "name", x, y, min, max, wert [, step [, b [, vbCanvas|vbAxis]]]',
  SETVAL: 'Wert eines Sliders oder einer Checkbox setzen: SETVAL "name", wert',
  GETVAL: 'Zahlenwert eines Sliders oder einer Checkbox (1/0) lesen: GETVAL("name")',
  LEGEND: 'Legenden-Zeile oben links: LEGEND "r = Radius"',
  DASHED: 'ab jetzt gestrichelte Linien zeichnen',
  SOLID: 'ab jetzt wieder durchgezogene Linien zeichnen',
  BGCOLOR: 'Hintergrundfarbe ändern: BGCOLOR "schwarz"',
  BGIMAGE: 'Hintergrundbild über die ganze Zeichenfläche: BGIMAGE "/images/uhrturm-gasse.png"',
  DRAWIMAGE: 'Bild/Sprite zentriert an (x, y) zeichnen (negatives groesse spiegelt links/rechts): DRAWIMAGE "/images/brawl-gem.png", x, y, groesse [, winkel [, deckkraft]]',
  SAVEFILE: 'Text- oder Map-Datei herunterladen: SAVEFILE "meine-map.txt", inhalt$',
  LOADFILE: 'Text- oder Map-Datei vom Gerät hochladen: LOADFILE inhalt$',
  SAVEDATA: 'Spielstand dauerhaft im Browser speichern: SAVEDATA "kiki_brawl", daten$',
  LOADDATA: 'Gespeicherten Spielstand aus dem Browser laden: LOADDATA "kiki_brawl", daten$',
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
  TORUS3D: '3D-Torus (Donut): TORUS3D x, y, z, R, r',
  ARROW3D: '3D-Pfeil: ARROW3D x1, y1, z1, x2, y2, z2',
  CAMERA: '3D-Kamera einstellen: CAMERA yaw, pitch',
  WHILE: 'Schleife solange Bedingung wahr ist (mit WEND)',
  WEND: 'beendet WHILE-Schleife',
  BEEP: 'kurzer Ton',
  TONE: 'einzelner Ton: TONE frequenz, dauerMs',
  PLAY: 'Melodie abspielen: PLAY "T120 O4 C4 D4 E4 G2" [, TRUE]',
  PLAYMIDI: 'MIDI-Datei abspielen: PLAYMIDI "song.mid" [, TRUE]',
  STOPMUSIC: 'laufende Musik sofort stoppen',
  MUSICVOL: 'Musik-Lautstärke setzen: MUSICVOL 60',
  SFX: 'Sound-Effekt abspielen (Musik läuft weiter): SFX "bell"',
  SFXVOL: 'Effekt-Lautstärke setzen: SFXVOL 85',
  SAY: 'Text vorlesen: SAY("Hallo!", "W"|"M", "Stimme")',
  SPRITE: 'Spielfigur setzen: SPRITE "/images/held.png", x, y [, groessePct]',
  SPRITEFRAMES: 'Laufbilder: SPRITEFRAMES "stand.png", "walk1.png", "walk2.png"',
  WALK: 'Spielfigur laufen lassen: WALK x, y [, tempo]',
  WALKAREA: 'Begehbarer Boden: WALKAREA x1,y1, x2,y2, x3,y3… | DEBUG | OFF',
  TRIM: 'Leerzeichen am Rand entfernen',
  REPLACE: 'Text ersetzen: REPLACE(text, alt, neu)',
  SPACE: 'Leerzeichen erzeugen: SPACE(5)',
  TIMER: 'Sekunden seit Programmstart (ohne Klammern)',
  MOUSEX: 'aktuelle X-Position der Maus (ohne Klammern)',
  MOUSEY: 'aktuelle Y-Position der Maus (ohne Klammern)',
  MOUSEBTN: '1 wenn Maustaste/Finger gedrückt ist, sonst 0',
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
  TAN: 'Tangens (Grad oder RAD je nach Modus)',
  ATN: 'Arkustangens (Grad oder RAD je nach Modus)',
  ATN2: 'Winkel aus y, x (alle Quadranten): ATN2(y, x)',
  DEG: 'Befehl: auf Grad umschalten · Funktion: DEG(rad) → Grad',
  RAD: 'Befehl: auf Bogenmaß umschalten · Funktion: RAD(grad) → Radiant',
  EXP: 'e hoch x',
  LOG: 'natürlicher Logarithmus',
  FIX: 'Nachkommastellen abschneiden',
  UBOUND: 'höchster Index eines Feldes, z. B. UBOUND(a)',
  LBOUND: 'kleinster Index eines Feldes (0)',
  AND: 'beides muss stimmen',
  OR: 'eines muss stimmen',
  NOT: 'Gegenteil',
  MOD: 'Rest beim Teilen',
};

/* ------------------------------ canvas ------------------------------ */

let turtle = { wx: 0, wy: 0, h: 0, pen: true, color: '#2c2a28', width: 3, filled: false, dashed: false, visible: true };
let world = { xmin: -W / 2, xmax: W / 2, ymin: -H / 2, ymax: H / 2, showAxes: false, axisMode: 'center' };
let segments = [];
let circles = [];
let shapes = [];
let texts = [];

let viewPanX = 0;
let viewPanY = 0;

let axisEqualOverride = null; // null = auto (fit in vbAxisFrame, 1:1 otherwise)

function isEqualAspect() {
  if (axisEqualOverride !== null) return axisEqualOverride;
  // When a full-bleed BGIMAGE is active without visible axes, map DRAWAXIS directly to 0..100% of the canvas so hotspots align pixel-perfectly.
  if (bgImageUrl && world.showAxes && world.axisMode === 'none') return false;
  return !(world.showAxes && world.axisMode === 'frame');
}

function getViewWorld() {
  const cx = (world.xmin + world.xmax) / 2 + viewPanX;
  const cy = (world.ymin + world.ymax) / 2 + viewPanY;
  const rawW = Math.max(1e-6, (world.xmax - world.xmin) / viewZoom);
  const rawH = Math.max(1e-6, (world.ymax - world.ymin) / viewZoom);
  const axisMode = world.axisMode || 'center';
  let halfW;
  let halfH;
  if (isEqualAspect()) {
    // Keep 1:1 equal scaling on X and Y (geometry, angles, circles)
    const pxPerUnit = Math.min(W / rawW, H / rawH);
    halfW = W / (2 * pxPerUnit * viewZoomX);
    halfH = H / (2 * pxPerUnit * viewZoomY);
  } else {
    // Fit requested [xmin..xmax] x [ymin..ymax] directly into the plot frame (chart style)
    halfW = rawW / (2 * viewZoomX);
    halfH = rawH / (2 * viewZoomY);
  }
  return {
    xmin: cx - halfW,
    xmax: cx + halfW,
    ymin: cy - halfH,
    ymax: cy + halfH,
    showAxes: world.showAxes,
    axisMode,
  };
}

function getBgImageRect() {
  const img = (bgImageUrl && getBgImageObj(bgImageUrl)) || lastBgImageObj;
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;
  const imgAr = img.naturalWidth / img.naturalHeight;
  const canvasAr = W / Math.max(1, H);
  let dw = W, dh = H, dx = 0, dy = 0;
  if (canvasAr > imgAr) {
    dw = H * imgAr;
    dx = (W - dw) / 2;
  } else {
    dh = W / imgAr;
    dy = (H - dh) / 2;
  }
  return { left: dx, top: dy, right: dx + dw, bottom: dy + dh, w: dw, h: dh, img };
}

function getPlotRect(vw = getViewWorld()) {
  if (bgImageUrl && vw.showAxes && vw.axisMode === 'none') {
    const bgRect = getBgImageRect();
    if (bgRect) return bgRect;
  }
  if (vw.showAxes && vw.axisMode === 'frame') {
    const left = 48;
    const top = 14;
    const right = Math.max(left + 40, W - 16);
    const bottom = Math.max(top + 40, H - 28);
    return { left, top, right, bottom, w: right - left, h: bottom - top };
  }
  return { left: 0, top: 0, right: W, bottom: H, w: W, h: H };
}

function toCanvasX(x, vw = getViewWorld()) {
  const r = getPlotRect(vw);
  return r.left + ((x - vw.xmin) / (vw.xmax - vw.xmin)) * r.w;
}

function toCanvasY(y, vw = getViewWorld()) {
  const r = getPlotRect(vw);
  return r.top + ((vw.ymax - y) / (vw.ymax - vw.ymin)) * r.h;
}

function scaleX(dx, vw = getViewWorld()) {
  const r = getPlotRect(vw);
  return (dx / (vw.xmax - vw.xmin)) * r.w;
}

function scaleY(dy, vw = getViewWorld()) {
  const r = getPlotRect(vw);
  return (dy / (vw.ymax - vw.ymin)) * r.h;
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
  if (vw.axisMode === 'none') return;
  const stepX = niceStep(vw.xmax - vw.xmin, 8);
  const stepY = niceStep(vw.ymax - vw.ymin, 6);
  const r = getPlotRect(vw);
  const firstX = Math.ceil(vw.xmin / stepX) * stepX;
  const firstY = Math.ceil(vw.ymin / stepY) * stepY;

  if (vw.axisMode === 'frame') {
    // MATLAB-style outer frame box with inward ticks and edge labels
    ctx.fillStyle = '#fffdf9';
    ctx.fillRect(r.left, r.top, r.w, r.h);

    ctx.strokeStyle = 'rgba(120, 100, 80, 0.1)';
    ctx.lineWidth = 1;
    for (let x = firstX; x <= vw.xmax + stepX * 1e-6; x += stepX) {
      const cx = Math.round(toCanvasX(x, vw)) + 0.5;
      if (cx <= r.left + 1 || cx >= r.right - 1) continue;
      ctx.beginPath();
      ctx.moveTo(cx, r.top);
      ctx.lineTo(cx, r.bottom);
      ctx.stroke();
    }
    for (let y = firstY; y <= vw.ymax + stepY * 1e-6; y += stepY) {
      const cy = Math.round(toCanvasY(y, vw)) + 0.5;
      if (cy <= r.top + 1 || cy >= r.bottom - 1) continue;
      ctx.beginPath();
      ctx.moveTo(r.left, cy);
      ctx.lineTo(r.right, cy);
      ctx.stroke();
    }

    ctx.strokeStyle = '#3a3530';
    ctx.fillStyle = '#3a3530';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(r.left + 0.5, r.top + 0.5, r.w - 1, r.h - 1);

    ctx.font = '600 11px -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let x = firstX; x <= vw.xmax + stepX * 1e-6; x += stepX) {
      const cx = toCanvasX(x, vw);
      if (cx < r.left - 1 || cx > r.right + 1) continue;
      ctx.beginPath();
      ctx.moveTo(cx, r.bottom);
      ctx.lineTo(cx, r.bottom - 5);
      ctx.moveTo(cx, r.top);
      ctx.lineTo(cx, r.top + 5);
      ctx.stroke();
      ctx.fillText(formatTick(x), cx, r.bottom + 6);
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let y = firstY; y <= vw.ymax + stepY * 1e-6; y += stepY) {
      const cy = toCanvasY(y, vw);
      if (cy < r.top - 1 || cy > r.bottom + 1) continue;
      ctx.beginPath();
      ctx.moveTo(r.left, cy);
      ctx.lineTo(r.left + 5, cy);
      ctx.moveTo(r.right, cy);
      ctx.lineTo(r.right - 5, cy);
      ctx.stroke();
      ctx.fillText(formatTick(y), r.left - 7, cy);
    }
    return;
  }

  // Grid lines aligned to ticks
  ctx.strokeStyle = 'rgba(120, 100, 80, 0.12)';
  ctx.lineWidth = 1;
  for (let x = firstX; x <= vw.xmax + stepX * 1e-6; x += stepX) {
    const cx = Math.round(toCanvasX(x, vw)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, H);
    ctx.stroke();
  }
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
  const stage = document.getElementById('canvasStage');
  const rect = stage ? stage.getBoundingClientRect() : null;
  const nextW = rect && rect.width >= 120 ? Math.round(rect.width) : BASE_W;
  const nextH = rect && rect.height >= 120 ? Math.round(rect.height) : BASE_H;
  W = nextW;
  H = nextH;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.aspectRatio = '';
  canvas.style.setProperty('--canvas-ar', String(W / H));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

let viewZoom = 1;
let viewZoomX = 1;
let viewZoomY = 1;
let activePlots = [];
let hoverX = null;
let mouseState = { x: 0, y: 0, btn: 0 };
let mouseClickLatchUntil = 0;
let strokeScale = 1;
const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4];
let bgColor = '#fffdf9';
let bgImageUrl = '';
let lastBgImageObj = null;
const bgImageCache = new Map();
let sceneSprite = null;
let spriteWalkRaf = null;
let spriteWalkFrames = null; // [stand, walk1, walk2]
let walkArea = null;         // [{ x, y }, ...]
let walkAreaDebug = false;

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const hit = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
    if (hit) inside = !inside;
  }
  return inside;
}

function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-9) return { x: ax, y: ay };
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return { x: ax + t * abx, y: ay + t * aby };
}

function clampToWalkArea(x, y) {
  if (!walkArea || walkArea.length < 3) return { x, y };
  if (pointInPolygon(x, y, walkArea)) return { x, y };
  let best = { x: walkArea[0].x, y: walkArea[0].y };
  let bestD2 = Infinity;
  for (let i = 0; i < walkArea.length; i++) {
    const a = walkArea[i];
    const b = walkArea[(i + 1) % walkArea.length];
    const p = closestPointOnSegment(x, y, a.x, a.y, b.x, b.y);
    const d2 = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d2 < bestD2) { bestD2 = d2; best = p; }
  }
  return best;
}

function getWalkDepthScale(y) {
  if (!walkArea || walkArea.length < 3) return 1;
  let minY = Infinity, maxY = -Infinity;
  for (const pt of walkArea) {
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  const span = maxY - minY;
  if (span <= 1) return 1;
  const t = Math.max(0, Math.min(1, (y - minY) / span));
  return 1 - t * 0.16;
}

function stopSpriteWalk() {
  if (spriteWalkRaf !== null) {
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(spriteWalkRaf);
    spriteWalkRaf = null;
  }
  if (sceneSprite) {
    sceneSprite.walking = false;
    sceneSprite.phase = 0;
  }
}

function tickSpriteWalk(ts) {
  spriteWalkRaf = null;
  if (!sceneSprite || !sceneSprite.walking) return;
  const dt = sceneSprite.lastTs ? Math.min(0.06, Math.max(0.001, (ts - sceneSprite.lastTs) / 1000)) : 0.016;
  sceneSprite.lastTs = ts;
  const dx = sceneSprite.tx - sceneSprite.x;
  const dy = sceneSprite.ty - sceneSprite.y;
  const dist = Math.hypot(dx, dy);
  const step = Math.max(8, sceneSprite.speed || 38) * dt;
  if (dist <= step) {
    const end = clampToWalkArea(sceneSprite.tx, sceneSprite.ty);
    sceneSprite.x = end.x;
    sceneSprite.y = end.y;
    sceneSprite.walking = false;
    sceneSprite.phase = 0;
    render();
    return;
  }
  const next = clampToWalkArea(sceneSprite.x + (dx / dist) * step, sceneSprite.y + (dy / dist) * step);
  sceneSprite.x = next.x;
  sceneSprite.y = next.y;
  sceneSprite.phase += dt * 11.5;
  render();
  if (typeof requestAnimationFrame === 'function') {
    spriteWalkRaf = requestAnimationFrame(tickSpriteWalk);
  }
}

function isDarkHex(c) {
  let s = String(c || '').trim();
  const s3 = s.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (s3) s = `#${s3[1]}${s3[1]}${s3[2]}${s3[2]}${s3[3]}${s3[3]}`;
  const m = s.match(/^#([0-9a-f]{6})$/i);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 < 120;
}

let deferRender = false;
let renderDirty = false;
let gameRenderRaf = null;
function flushDeferredRender() {
  if (renderDirty) {
    renderDirty = false;
    render(true);
  }
}
function scheduleGameRender() {
  if (deferRender) {
    renderDirty = true;
    return;
  }
  if (typeof requestAnimationFrame !== 'function') { render(); return; }
  if (gameRenderRaf !== null) return;
  gameRenderRaf = requestAnimationFrame(() => {
    gameRenderRaf = null;
    render();
  });
}

function pickLocalTextFile() {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') { resolve(''); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,.map,.kikimap,.json';
    input.style.display = 'none';
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(val);
    };
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) { finish(''); return; }
      try {
        finish(await file.text());
      } catch {
        finish('');
      }
    });
    input.addEventListener('cancel', () => finish(''));
    document.body.appendChild(input);
    input.click();
  });
}

function getBgImageObj(url) {
  if (!url || typeof Image === 'undefined') return null;
  let img = bgImageCache.get(url);
  if (!img) {
    img = new Image();
    img.onload = () => {
      const done = () => {
        if (bgImageUrl === url || shapes.some((s) => s.kind === 'image' && s.url === url)) render();
      };
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(done);
      } else {
        done();
      }
    };
    img.src = url;
    bgImageCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
const renderer3D = createRenderer3D({
  getCtx: () => ctx,
  getSize: () => ({ W, H }),
  getView: () => ({ viewZoom, viewPanX, viewPanY }),
  getStrokeScale: () => strokeScale,
  niceStep,
  formatTick,
  getTexts: () => texts,
});

function updateLegendOverlay(legendTexts) {
  const el = document.getElementById('canvasLegend');
  if (!el) return;
  const hasHoverVal = activePlots.length > 0 && hoverX !== null && Number.isFinite(hoverX);
  if (!legendTexts.length && !hasHoverVal) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  el.innerHTML = '';
  for (const t of legendTexts) {
    const row = document.createElement('div');
    row.style.color = t.color || '#2c2a28';
    row.textContent = t.text;
    el.append(row);
  }
  if (hasHoverVal) {
    activePlots.forEach((plot, idx) => {
      const yVal = plot.evalFn(hoverX);
      const valRow = document.createElement('div');
      valRow.style.color = plot.color || '#2e74c7';
      valRow.style.fontWeight = '700';
      valRow.style.marginTop = idx === 0 && legendTexts.length ? '3px' : '1px';
      valRow.style.fontVariantNumeric = 'tabular-nums';
      const label = activePlots.length > 1 ? plot.yVar : 'f';
      valRow.textContent = `${label}(${formatCoordValue(hoverX)}) = ${formatCoordValue(yVal)}`;
      el.append(valRow);
    });
  }
  el.hidden = false;
}

function render(force = false) {
  if (deferRender && !force) {
    renderDirty = true;
    return;
  }
  const vw = getViewWorld();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, W, H);

  if (bgImageUrl) {
    const img = getBgImageObj(bgImageUrl);
    if (img) lastBgImageObj = img;
    const bgRect = getBgImageRect();
    if (bgRect) {
      // Full-scene contain draw so nothing (oil can, floor, door) gets cropped
      // and SPRITE/WALKAREA/MOUSE stay pixel-locked to the artwork on every screen!
      ctx.drawImage(bgRect.img, bgRect.left, bgRect.top, bgRect.w, bgRect.h);
    }
  }

  const bar3d = document.getElementById('canvas3dBar');
  const is3d = renderer3D.isActive();
  if (bar3d) bar3d.hidden = !is3d;
  const opts2dX = document.getElementById('canvas2dOpts');
  const opts2dY = document.getElementById('canvas2dOptsY');
  if (opts2dX) opts2dX.hidden = is3d;
  if (opts2dY) opts2dY.hidden = is3d;
  if (canvasAspectBtn) canvasAspectBtn.disabled = is3d;
  if (is3d) {
    updateLegendOverlay(texts.filter((t) => t.isLegend));
    renderer3D.render();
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
  // Live-resample detected functions from left edge to right edge on every zoom/pan
  if (activePlots.length > 0 && vw.showAxes) {
    const steps = Math.max(240, Math.min(720, Math.round(W)));
    const dx = (vw.xmax - vw.xmin) / steps;
    const maxJump = (vw.ymax - vw.ymin) * 1.5;
    for (const plot of activePlots) {
      ctx.save();
      ctx.strokeStyle = plot.color || '#2e74c7';
      ctx.lineWidth = Math.max(1.2, 2.5 * strokeScale);
      ctx.setLineDash([]);
      ctx.beginPath();
      let started = false;
      let prevY = 0;
      for (let i = 0; i <= steps; i += 1) {
        const x = vw.xmin + i * dx;
        const y = plot.evalFn(x);
        if (!Number.isFinite(y) || Math.abs(y) > 1e6) {
          started = false;
          continue;
        }
        if (started && Math.abs(y - prevY) > maxJump) {
          started = false;
        }
        const cx = toCanvasX(x, vw);
        const cy = toCanvasY(y, vw);
        if (!started) {
          ctx.moveTo(cx, cy);
          started = true;
        } else {
          ctx.lineTo(cx, cy);
        }
        prevY = y;
      }
      ctx.stroke();
      ctx.restore();
    }
  }
  for (const s of segments) {
    const cx1 = toCanvasX(s.x1, vw);
    const cy1 = toCanvasY(s.y1, vw);
    const cx2 = toCanvasX(s.x2, vw);
    const cy2 = toCanvasY(s.y2, vw);
    const lw = Math.max(0.4, (s.width || 3) * viewZoom * strokeScale);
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
      ctx.lineWidth = Math.max(0.4, (c.width || 3) * viewZoom * strokeScale);
      ctx.setLineDash(c.dashed ? [8, 6] : []);
      ctx.stroke();
    }
  }

  for (const sh of shapes) {
    if (sh.kind === 'image') {
      const img = getBgImageObj(sh.url);
      if (img && img.complete && img.naturalWidth > 0) {
        const cx = toCanvasX(sh.x, vw);
        const cy = toCanvasY(sh.y, vw);
        const sc = Math.min(Math.abs(scaleX(1, vw)), Math.abs(scaleY(1, vw)));
        const hPx = Math.max(4, Math.abs(sh.size) * sc);
        const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        const wPx = hPx * aspect;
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
      ctx.rect(toCanvasX(sh.x, vw), toCanvasY(sh.y, vw), scaleX(sh.w, vw), -scaleY(sh.h, vw));
    } else if (sh.kind === 'ellipse') {
      ctx.ellipse(toCanvasX(sh.x, vw), toCanvasY(sh.y, vw), Math.abs(scaleX(sh.rx, vw)), Math.abs(scaleY(sh.ry, vw)), 0, 0, Math.PI * 2);
    } else if (sh.kind === 'triangle') {
      ctx.moveTo(toCanvasX(sh.x1, vw), toCanvasY(sh.y1, vw));
      ctx.lineTo(toCanvasX(sh.x2, vw), toCanvasY(sh.y2, vw));
      ctx.lineTo(toCanvasX(sh.x3, vw), toCanvasY(sh.y3, vw));
      ctx.closePath();
    } else if (sh.kind === 'arc') {
      const cx = toCanvasX(sh.x, vw);
      const cy = toCanvasY(sh.y, vw);
      const sx = Math.abs(scaleX(1, vw));
      const sy = Math.abs(scaleY(1, vw));
      // Project start & end rays through actual X/Y scales so the circular arc touches both triangle sides exactly
      const sRad = (sh.start * Math.PI) / 180;
      const eRad = (sh.end * Math.PI) / 180;
      const scrStart = Math.atan2(-Math.sin(sRad) * sy, Math.cos(sRad) * sx);
      const scrEnd = Math.atan2(-Math.sin(eRad) * sy, Math.cos(eRad) * sx);
      const pxR = Math.max(4, Math.abs(sh.r) * Math.min(sx, sy));
      if (sh.filled) {
        ctx.save();
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = sh.color;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, pxR, scrStart, scrEnd, true);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, pxR, scrStart, scrEnd, true);
    }
    if (sh.filled && sh.kind !== 'arc') {
      ctx.fillStyle = sh.color;
      ctx.fill();
    } else {
      ctx.strokeStyle = sh.color;
      ctx.lineWidth = Math.max(0.4, (sh.width || 3) * viewZoom * strokeScale);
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
    if (bgImageUrl || isDarkHex(bgColor) || !isDarkHex(t.color)) {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeText(t.text, x, y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, x, y);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(255, 253, 249, 0.78)';
      ctx.fillRect(x - 2, y - 8, w + 4, 16);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, x, y);
    }
  }

  updateLegendOverlay(legendTexts);

  // Live hover marker dots & dashed guide on plotted functions
  if (activePlots.length > 0 && vw.showAxes && hoverX !== null && Number.isFinite(hoverX)) {
    const hxPx = toCanvasX(hoverX, vw);
    ctx.save();
    ctx.strokeStyle = 'rgba(46, 116, 199, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(hxPx, 0);
    ctx.lineTo(hxPx, H);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const plot of activePlots) {
      const hy = plot.evalFn(hoverX);
      if (!Number.isFinite(hy)) continue;
      const hyPx = toCanvasY(hy, vw);
      if (hyPx >= -8 && hyPx <= H + 8) {
        ctx.fillStyle = plot.color || '#2e74c7';
        ctx.beginPath();
        ctx.arc(hxPx, hyPx, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }
    ctx.restore();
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

  if (walkAreaDebug && walkArea && walkArea.length >= 3) {
    ctx.save();
    ctx.fillStyle = 'rgba(67, 160, 71, 0.28)';
    ctx.strokeStyle = '#66ff77';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    walkArea.forEach((pt, idx) => {
      const px = toCanvasX(pt.x, vw);
      const py = toCanvasY(pt.y, vw);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    walkArea.forEach((pt, idx) => {
      const px = toCanvasX(pt.x, vw);
      const py = toCanvasY(pt.y, vw);
      ctx.fillStyle = '#66ff77';
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      const lbl = `${idx + 1}: ${Math.round(pt.x)},${Math.round(pt.y)}`;
      ctx.strokeText(lbl, px, py - 5);
      ctx.fillStyle = '#fff';
      ctx.fillText(lbl, px, py - 5);
    });
    ctx.restore();
  }

  if (sceneSprite && sceneSprite.url) {
    // Choose stride frame when walking & SPRITEFRAMES are configured
    let drawUrl = sceneSprite.url;
    const hasStrideFrames = spriteWalkFrames && spriteWalkFrames.length >= 2;
    if (sceneSprite.walking && hasStrideFrames) {
      // Cycle walk1 -> stand -> walk2 -> stand (or walk1 -> stand if 2 frames)
      const seq = spriteWalkFrames.length >= 3
        ? [spriteWalkFrames[1], spriteWalkFrames[0], spriteWalkFrames[2], spriteWalkFrames[0]]
        : [spriteWalkFrames[1], spriteWalkFrames[0]];
      const frameIdx = Math.floor(sceneSprite.phase / 1.45) % seq.length;
      const candidate = seq[frameIdx];
      if (candidate && getBgImageObj(candidate)) drawUrl = candidate;
    }
    const spImg = getBgImageObj(drawUrl) || getBgImageObj(sceneSprite.url);
    if (spImg) {
      const spX = toCanvasX(sceneSprite.x, vw);
      const spY = toCanvasY(sceneSprite.y, vw);
      const depthScale = getWalkDepthScale(sceneSprite.y);
      const spRect = getPlotRect(vw);
      const targetH = Math.max(24, ((spRect.h * Math.max(5, Math.min(90, sceneSprite.heightPct || 32))) / 100) * depthScale);
      const ar = spImg.naturalWidth / Math.max(1, spImg.naturalHeight);
      const targetW = targetH * ar;
      const bob = sceneSprite.walking
        ? Math.abs(Math.sin(sceneSprite.phase)) * (targetH * (hasStrideFrames ? 0.025 : 0.048))
        : 0;
      const tilt = sceneSprite.walking
        ? sceneSprite.facing * Math.sin(sceneSprite.phase) * (hasStrideFrames ? 0.015 : 0.045)
        : 0;
      const stretch = sceneSprite.walking
        ? 1 + Math.sin(sceneSprite.phase * 2) * (hasStrideFrames ? 0.01 : 0.018)
        : 1;

      // Soft ground contact shadow anchored directly under boots
      const shadowScale = sceneSprite.walking ? Math.max(0.75, 1 - bob / (targetH * 0.25)) : 1;
      ctx.save();
      ctx.fillStyle = 'rgba(14, 12, 18, 0.36)';
      ctx.beginPath();
      ctx.ellipse(spX, spY + 2, targetW * 0.38 * shadowScale, Math.max(4, targetH * 0.042 * shadowScale), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(spX, spY - bob);
      ctx.rotate(tilt);
      ctx.scale(sceneSprite.facing < 0 ? -1 : 1, stretch);
      ctx.drawImage(spImg, -targetW / 2, -targetH, targetW, targetH);
      ctx.restore();
    }
  }
  updateAspectUI();
  updateZoomUI();
  canvasUI?.syncPositions();
}

function resetScene() {
  stopSpriteWalk();
  sceneSprite = null;
  spriteWalkFrames = null;
  walkArea = null;
  walkAreaDebug = false;
  bgColor = '#fffdf9';
  bgImageUrl = '';
  lastBgImageObj = null;
  axisEqualOverride = null;
  canvasUI?.clear();
  renderer3D.reset();
  world = { xmin: -BASE_W / 2, xmax: BASE_W / 2, ymin: -BASE_H / 2, ymax: BASE_H / 2, showAxes: false };
  turtle = { wx: 0, wy: 0, h: 0, pen: true, color: '#2c2a28', width: 3, filled: false, dashed: false, visible: true };
  segments = [];
  circles = [];
  shapes = [];
  texts = [];
  activePlots = [];
  hoverX = null;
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
  bgImage(url) {
    bgImageUrl = String(url || '').trim();
    if (bgImageUrl) getBgImageObj(bgImageUrl);
    else lastBgImageObj = null;
    render();
  },
  drawImage(url, x, y, size, angle = 0, alpha = 1) {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl) return;
    getBgImageObj(cleanUrl);
    shapes.push({
      kind: 'image',
      url: cleanUrl,
      x,
      y,
      size: Number(size) || 10,
      angle: Number(angle) || 0,
      alpha: Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1)),
    });
    scheduleGameRender();
  },
  saveFile(filename, content) {
    const safeName = String(filename || 'kiki-datei.txt').replace(/[\\/:*?"<>|]/g, '_').trim() || 'kiki-datei.txt';
    const blob = new Blob([String(content ?? '')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setStatus(`⬇ „${safeName}“ heruntergeladen.`);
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
  drawAxis(xmin, xmax, ymin, ymax, axisMode = 'center') {
    renderer3D.reset();
    const vw = getViewWorld();
    const tol = Math.max(1e-6, Math.abs(vw.xmax - vw.xmin) * 1e-4);
    const sameLiveView =
      Math.abs(xmin - vw.xmin) <= tol &&
      Math.abs(xmax - vw.xmax) <= tol &&
      Math.abs(ymin - vw.ymin) <= tol &&
      Math.abs(ymax - vw.ymax) <= tol;
    if (inFormZoom || sameLiveView) {
      // Preserve live zoom/pan when BASIC echoes vbXMin..vbYMax back into DRAWAXIS
      world = { ...world, showAxes: true, axisMode };
    } else {
      world = { xmin, xmax, ymin, ymax, showAxes: true, axisMode };
    }
    turtle.wx = 0;
    turtle.wy = 0;
    render();
  },
  drawAxis3D(xmin, xmax, ymin, ymax, zmin, zmax) {
    renderer3D.setAxis({ xmin, xmax, ymin, ymax, zmin, zmax });
    render();
  },
  line3D(x1, y1, z1, x2, y2, z2) {
    renderer3D.addItem({ kind: 'line', x1, y1, z1, x2, y2, z2, color: turtle.color, width: turtle.width, dashed: turtle.dashed });
    render();
  },
  arrow3D(x1, y1, z1, x2, y2, z2) {
    renderer3D.addItem({ kind: 'arrow', x1, y1, z1, x2, y2, z2, color: turtle.color, width: turtle.width, dashed: turtle.dashed });
    render();
  },
  camera3D(yaw, pitch) {
    renderer3D.setCamera(yaw, pitch);
    render();
  },
  point3D(x, y, z) {
    renderer3D.addItem({ kind: 'point', x, y, z, color: turtle.color, width: turtle.width });
    render();
  },
  text3D(text, x, y, z) {
    renderer3D.addItem({ kind: 'text', text: String(text), x, y, z, color: turtle.color });
    render();
  },
  box3D(x, y, z, dx, dy, dz) {
    renderer3D.addItem({ kind: 'box', x, y, z, dx, dy, dz, color: turtle.color, width: turtle.width, dashed: turtle.dashed, filled: turtle.filled });
    render();
  },
  cone3D(x, y, z, r, h) {
    renderer3D.addItem({ kind: 'cone', x, y, z, r, h, color: turtle.color, width: turtle.width, dashed: turtle.dashed, filled: turtle.filled });
    render();
  },
  cylinder3D(x, y, z, r, h) {
    renderer3D.addItem({ kind: 'cylinder', x, y, z, r, h, color: turtle.color, width: turtle.width, dashed: turtle.dashed, filled: turtle.filled });
    render();
  },
  sphere3D(x, y, z, r) {
    renderer3D.addItem({ kind: 'sphere', x, y, z, r, color: turtle.color, width: turtle.width, dashed: turtle.dashed, filled: turtle.filled });
    render();
  },
  pyramid3D(x, y, z, b, h) {
    renderer3D.addItem({ kind: 'pyramid', x, y, z, b, h, color: turtle.color, width: turtle.width, dashed: turtle.dashed, filled: turtle.filled });
    render();
  },
  torus3D(x, y, z, R, r) {
    renderer3D.addItem({ kind: 'torus', x, y, z, R, r, color: turtle.color, width: turtle.width, dashed: turtle.dashed, filled: turtle.filled });
    render();
  },
  legend(value) {
    texts.push({ text: String(value), x: 0, y: 0, color: turtle.color, isLegend: true });
    render();
  },
  beep() {
    playBeep();
  },
  tone(freq, ms) {
    audioEngine.tone(freq, ms);
  },
  playMml(mml, loop) {
    audioEngine.playMml(mml, loop);
  },
  playMidi(file, loop) {
    audioEngine.playMidi(file, loop);
  },
  stopMusic() {
    stopSaySpeech();
    audioEngine.stop();
  },
  setMusicVol(vol) {
    const v = audioEngine.setVolume(vol);
    const slider = document.getElementById('musicVolSlider');
    const lbl = document.getElementById('musicVolVal');
    if (slider) slider.value = String(Math.round(v));
    if (lbl) lbl.textContent = `${Math.round(v)}%`;
  },
  playSfx(name) {
    audioEngine.playSfx(name);
  },
  setSfxVol(vol) {
    const v = audioEngine.setSfxVolume(vol);
    if (v <= 0) stopSaySpeech();
  },
  say(text, gender, voice) {
    sayText(text, gender, voice);
  },
  saveData(key, value) {
    try {
      localStorage.setItem('kiki-basic-data:' + String(key), String(value ?? ''));
    } catch { /* ignore quota / private mode */ }
  },
  loadData(key) {
    try {
      return localStorage.getItem('kiki-basic-data:' + String(key)) ?? '';
    } catch {
      return '';
    }
  },
  setSprite(url, x, y, heightPct) {
    const clean = String(url || '').trim();
    if (!clean) {
      stopSpriteWalk();
      sceneSprite = null;
      render();
      return;
    }
    const prevFacing = sceneSprite?.facing || 1;
    const nextH = Number.isFinite(heightPct) && heightPct > 0 ? heightPct : (sceneSprite?.heightPct || 32);
    const pos = clampToWalkArea(Number(x) || 0, Number(y) || 0);
    stopSpriteWalk();
    sceneSprite = {
      url: clean,
      x: pos.x,
      y: pos.y,
      tx: pos.x,
      ty: pos.y,
      heightPct: nextH,
      facing: prevFacing,
      speed: 38,
      walking: false,
      phase: 0,
      lastTs: 0,
    };
    getBgImageObj(clean);
    render();
  },
  setSpriteFrames(urls) {
    const list = (urls || []).map((u) => String(u || '').trim()).filter(Boolean);
    spriteWalkFrames = list.length >= 2 ? list : null;
    for (const u of list) getBgImageObj(u);
    render();
  },
  setWalkArea(points) {
    walkArea = Array.isArray(points) && points.length >= 3 ? points : null;
    if (sceneSprite && walkArea) {
      const clamped = clampToWalkArea(sceneSprite.x, sceneSprite.y);
      sceneSprite.x = clamped.x;
      sceneSprite.y = clamped.y;
      const target = clampToWalkArea(sceneSprite.tx, sceneSprite.ty);
      sceneSprite.tx = target.x;
      sceneSprite.ty = target.y;
    }
    render();
  },
  setWalkAreaDebug(on) {
    walkAreaDebug = Boolean(on);
    render();
  },
  clearWalkArea() {
    walkArea = null;
    walkAreaDebug = false;
    render();
  },
  walkSprite(tx, ty, speed) {
    if (!sceneSprite) return;
    const target = clampToWalkArea(Number(tx) || 0, Number(ty) || 0);
    const nx = target.x;
    const ny = target.y;
    if (Math.abs(nx - sceneSprite.x) > 0.25) {
      sceneSprite.facing = nx < sceneSprite.x ? -1 : 1;
    }
    sceneSprite.tx = nx;
    sceneSprite.ty = ny;
    if (Number.isFinite(speed) && speed > 0) sceneSprite.speed = speed;
    if (Math.hypot(nx - sceneSprite.x, ny - sceneSprite.y) < 0.4) {
      sceneSprite.x = nx;
      sceneSprite.y = ny;
      stopSpriteWalk();
      render();
      return;
    }
    sceneSprite.walking = true;
    sceneSprite.lastTs = 0;
    if (spriteWalkRaf === null && typeof requestAnimationFrame === 'function') {
      spriteWalkRaf = requestAnimationFrame(tickSpriteWalk);
    }
  },
  getMouse() {
    const active = mouseState.btn || (typeof performance !== 'undefined' && performance.now() < mouseClickLatchUntil);
    return { x: mouseState.x, y: mouseState.y, btn: active ? 1 : 0 };
  },
  getViewBounds() {
    if (renderer3D.isActive() && typeof renderer3D.getAxis === 'function') {
      const ax = renderer3D.getAxis();
      const cx = (ax.xmin + ax.xmax) / 2 + viewPanX;
      const cy = (ax.ymin + ax.ymax) / 2 + viewPanY;
      const hw = Math.max(1e-6, (ax.xmax - ax.xmin) / (2 * viewZoom));
      const hh = Math.max(1e-6, (ax.ymax - ax.ymin) / (2 * viewZoom));
      return {
        xmin: cx - hw,
        xmax: cx + hw,
        ymin: cy - hh,
        ymax: cy + hh,
        step: Math.max(1e-6, (hw * 2) / 250),
      };
    }
    const vw = getViewWorld();
    return {
      xmin: vw.xmin,
      xmax: vw.xmax,
      ymin: vw.ymin,
      ymax: vw.ymax,
      step: Math.max(1e-6, (vw.xmax - vw.xmin) / 250),
    };
  },
  clear() {
    segments = [];
    circles = [];
    shapes = [];
    texts = [];
    render();
  },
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

function userSubCaseMap() {
  const map = new Map();
  for (const line of editor.value.split('\n')) {
    const m = line.match(/^\s*(?:SUB|FUNCTION)\s+([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)/i);
    if (m) map.set(m[1].toUpperCase(), m[1]);
  }
  return map;
}

function formatBasicLine(raw, subCase = userSubCaseMap()) {
  let out = '';
  let i = 0;
  let prevTokenUp = '';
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
      out += s;
      prevTokenUp = 'STR';
      i = j;
      continue;
    }
    if (c === "'") {
      out += raw.slice(i);
      break;
    }
    if (/[A-Za-zÄÖÜäöüß_]/.test(c)) {
      let j = i;
      while (j < raw.length && /[A-Za-z0-9_ÄÖÜäöüß]/.test(raw[j])) j++;
      const word = raw.slice(i, j);
      const up = word.toUpperCase();
      if (up === 'REM') {
        out += 'REM' + raw.slice(j);
        break;
      }
      const nextNonSpace = raw.slice(j).match(/^\s*(.)/)?.[1] || '';
      const isMember = prevTokenUp === '.';
      const isDecl = prevTokenUp === 'SUB' || prevTokenUp === 'FUNCTION' || prevTokenUp === 'DIM' || prevTokenUp === 'LET' || prevTokenUp === 'CONST';
      const isAssign = nextNonSpace === '=';
      const isCallContext = !isMember && !isDecl && !isAssign && (prevTokenUp === 'CALL' || nextNonSpace === '(' || prevTokenUp === '');

      const isStmtStart = !isMember && !isDecl && !isAssign && (prevTokenUp === '' || prevTokenUp === ':');
      if (isStmtStart && up === 'ENDIF') {
        out += 'END IF';
      } else if (isStmtStart && up === 'ENDSUB') {
        out += 'END SUB';
      } else if (isStmtStart && up === 'ENDFUNCTION') {
        out += 'END FUNCTION';
      } else if (isStmtStart && up === 'ENDSELECT') {
        out += 'END SELECT';
      } else if (VB_CASE[up]) {
        out += VB_CASE[up];
      } else if (CONTROL.has(up) || COMMANDS.has(up) || BUILTINS.has(up)) {
        out += up;
      } else if (isCallContext && subCase.has(up)) {
        out += subCase.get(up);
      } else {
        out += word;
      }
      prevTokenUp = up;
      i = j;
      continue;
    }
    if (c === '.') prevTokenUp = '.';
    else if (!/\s/.test(c)) prevTokenUp = c;
    out += c;
    i++;
  }
  return out;
}

function replaceRangeUndoSafe(start, end, text) {
  editor.setSelectionRange(start, end);
  const ok = document.activeElement === editor && document.execCommand?.('insertText', false, text);
  if (!ok) editor.setRangeText(text, start, end, 'end');
}

function formatEditorCurrentLine() {
  const pos = editor.selectionStart;
  const endPos = editor.selectionEnd;
  if (pos !== endPos) return;
  const val = editor.value;
  const lineStart = val.lastIndexOf('\n', pos - 1) + 1;
  let lineEnd = val.indexOf('\n', pos);
  if (lineEnd === -1) lineEnd = val.length;
  const line = val.slice(lineStart, lineEnd);
  const formatted = formatBasicLine(line);
  if (formatted === line) return;
  const before = val.slice(lineStart, pos);
  const formattedBefore = formatBasicLine(before);
  replaceRangeUndoSafe(lineStart, lineEnd, formatted);
  const nextPos = Math.min(lineStart + formatted.length, lineStart + formattedBefore.length);
  editor.setSelectionRange(nextPos, nextPos);
}

function insertIndentedNewline() {
  const pos = editor.selectionStart;
  const val = editor.value;
  const lineStart = val.lastIndexOf('\n', pos - 1) + 1;
  const lineBefore = val.slice(lineStart, pos);
  const indentMatch = lineBefore.match(/^[ \t]*/);
  let indent = indentMatch ? indentMatch[0] : '';
  const trimmed = lineBefore.trim();
  const opensBlock =
    /^(FOR|WHILE|DO|SELECT|CASE|SUB|FUNCTION|ELSE|ELSEIF)\b/i.test(trimmed) ||
    (/^IF\b/i.test(trimmed) && /\bTHEN\s*$/i.test(trimmed));
  if (opensBlock) indent += '  ';
  replaceRangeUndoSafe(pos, editor.selectionEnd, '\n' + indent);
  refreshEditor();
}

function formatEditorAll() {
  const val = editor.value;
  const subCase = userSubCaseMap();
  const formatted = val.split('\n').map((l) => formatBasicLine(l, subCase)).join('\n');
  if (formatted === val) return;
  const pos = editor.selectionStart;
  const endPos = editor.selectionEnd;
  const wasFocused = document.activeElement === editor;
  replaceRangeUndoSafe(0, val.length, formatted);
  if (wasFocused) {
    editor.setSelectionRange(Math.min(formatted.length, pos), Math.min(formatted.length, endPos));
  }
  refreshEditor();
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
  const diffPreview = aiCtl?.getDiffPreview() || null;
  const debugLine = debuggerCtl ? debuggerCtl.getDebugLine() : null;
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

function focusLine(index, opts = {}) {
  const lines = editor.value.split('\n');
  let offset = 0;
  for (let i = 0; i < index; i++) offset += (lines[i] || '').length + 1;
  const lineLen = (lines[index] || '').length;
  editor.focus();
  if (opts.caretEnd) {
    editor.setSelectionRange(offset + lineLen, offset + lineLen);
  } else {
    editor.setSelectionRange(offset, offset + lineLen);
  }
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
  return lines.map((line, i) => {
    const numbered = line.match(/^\s*(\d+)\s/);
    if (numbered) return numbered[1];
    return String(i + 1);
  });
}

function updateGutter() {
  gutter.textContent = lineNumberLabels().join('\n');
  syncScroll();
}

function syncScroll() {
  highlight.scrollTop = editor.scrollTop;
  highlight.scrollLeft = editor.scrollLeft;
  gutter.scrollTop = editor.scrollTop;
  debuggerCtl?.renderDebugLayer();
  positionIntellisense();
}


/* ----------------------------- snippets ----------------------------- */

const SNIPPETS = {
  IF: (indent) => ({ text: `IF  THEN\n${indent}  \n${indent}END IF`, caret: 3 }),
  FOR: (indent) => ({ text: `FOR i = 1 TO 10\n${indent}  \n${indent}NEXT i`, caret: 4 }),
  WHILE: (indent) => ({ text: `WHILE \n${indent}  \n${indent}WEND`, caret: 6 }),
  DO: (indent) => ({ text: `DO\n${indent}  \n${indent}LOOP WHILE `, caret: 5 + indent.length }),
  SELECT: (indent) => ({ text: `SELECT CASE \n${indent}  CASE 1\n${indent}    \n${indent}  CASE ELSE\n${indent}    \n${indent}END SELECT`, caret: 12 }),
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
let activeCallCtx = null;

const RESERVED_UPPER = new Set([...CONTROL, ...COMMANDS, ...BUILTINS]);

function lineStartOf(pos) {
  return editor.value.lastIndexOf('\n', pos - 1) + 1;
}

function contextAt(pos) {
  return isInCommentOrString(editor.value, pos);
}

function wordRange(pos) {
  let start = pos;
  while (start > 0 && /[A-Za-z0-9_ÄÖÜäöüß]/.test(editor.value[start - 1])) start--;
  return { start, end: pos, word: editor.value.slice(start, pos) };
}

function allCandidates() {
  const list = [];
  for (const name of [...CONTROL, ...COMMANDS, ...BUILTINS]) {
    list.push({ name, kind: COMMANDS.has(name) ? 'cmd' : BUILTINS.has(name) ? 'fn' : 'kw' });
  }
  return list;
}

function getUserSymbols() {
  return extractUserSymbols(editor.value, RESERVED_UPPER);
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function positionIntellisense() {
  if (!editorStage) return;
  const stageW = editorStage.clientWidth || 400;
  const stageH = editorStage.clientHeight || 300;
  const caret = editor.selectionStart ?? 0;
  const coords = getCaretCoords(editor, caret, editorStage);
  const pad = 8;

  // Hide gracefully if caret scrolled out of view vertically
  const caretOutOfView = coords.bottom < 0 || coords.top > stageH;
  if (caretOutOfView) {
    paramEl.style.visibility = 'hidden';
    suggestEl.style.visibility = 'hidden';
    return;
  }

  let paramAbove = true;
  if (!paramEl.hidden) {
    paramEl.style.visibility = 'visible';
    const pw = Math.min(paramEl.offsetWidth || 260, stageW - pad * 2);
    const ph = paramEl.offsetHeight || 56;
    const left = clamp(coords.left - 8, pad, Math.max(pad, stageW - pw - pad));
    let top = coords.top - ph - 6;
    if (top < pad) {
      top = coords.bottom + 6;
      paramAbove = false;
    }
    paramEl.style.left = `${Math.round(left)}px`;
    paramEl.style.top = `${Math.round(clamp(top, pad, Math.max(pad, stageH - ph - pad)))}px`;
  }

  if (!suggestEl.hidden) {
    suggestEl.style.visibility = 'visible';
    const sw = Math.min(suggestEl.offsetWidth || 320, stageW - pad * 2);
    const sh = suggestEl.offsetHeight || 180;
    const left = clamp(coords.left - 8, pad, Math.max(pad, stageW - sw - pad));
    let top = coords.bottom + 6;
    // If signature card is below the caret, push dropdown below it
    if (!paramEl.hidden && !paramAbove) {
      const pBottom = (parseFloat(paramEl.style.top) || 0) + (paramEl.offsetHeight || 56);
      top = pBottom + 4;
    }
    if (top + sh > stageH - pad) {
      const aboveTop = (!paramEl.hidden && paramAbove)
        ? (parseFloat(paramEl.style.top) || coords.top) - sh - 4
        : coords.top - sh - 6;
      if (aboveTop >= pad) top = aboveTop;
      else top = Math.max(pad, stageH - sh - pad);
    }
    suggestEl.style.left = `${Math.round(left)}px`;
    suggestEl.style.top = `${Math.round(top)}px`;
  }
}

function updateSuggestions(forceOpen = false) {
  if (aiCtl?.hasProposal()) {
    hideSuggestions();
    return;
  }
  const caret = editor.selectionStart;
  const ctxInfo = contextAt(caret);
  const { word } = wordRange(caret);
  const userSymbols = getUserSymbols();
  activeCallCtx = getActiveCallContext(editor.value, caret, userSymbols);

  const knownCtrls = [
    ...(canvasUI?.getControlSpecs?.() || []),
    ...parseControlsFromCode(editor.value),
  ];
  const uniqueCtrls = [];
  const seenCtrl = new Set();
  for (const c of knownCtrls) {
    if (!c?.id) continue;
    const key = c.id.toLowerCase();
    if (seenCtrl.has(key)) continue;
    seenCtrl.add(key);
    uniqueCtrls.push(c);
  }
  uniqueCtrls.push({ id: 'Form', kind: 'form' });

  // VB6 dot-notation IntelliSense: btn1.<prop>, txt1.<prop>, sld1.<prop>, Form.<prop>
  const lineBefore = editor.value.slice(lineStartOf(caret), caret);
  const dotMatch = lineBefore.match(/([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß-]*)\.([A-Za-z0-9_]*)$/);
  if (dotMatch && !ctxInfo.inComment && !ctxInfo.inString) {
    const objName = dotMatch[1].toLowerCase();
    const propPrefix = dotMatch[2].toLowerCase();
    const matchedCtrl = uniqueCtrls.find((c) => c.id.toLowerCase() === objName);
    if (matchedCtrl) {
      const replaceStart = caret - dotMatch[2].length;
      suggestions = getPropsForKind(matchedCtrl.kind)
        .filter((pr) => pr.name.toLowerCase().startsWith(propPrefix))
        .map((pr) => ({
          label: pr.name,
          insertText: pr.name,
          replaceFrom: replaceStart,
          kind: 'prop',
          sig: '',
          doc: `${matchedCtrl.id}.${pr.name} – ${pr.doc}`,
          meta: { badge: 'P', cls: 'k-val', label: 'Eigenschaft' },
        }));
      if (suggestions.length) {
        selected = 0;
        lastSignature = `dot:${objName}:${suggestions.map((s) => s.label).join('|')}`;
        renderSuggestions();
        return;
      }
      hideSuggestions();
      return;
    }
  }

  const activeParam = activeCallCtx?.params?.[activeCallCtx.argIndex];
  const inEnumSlot = Boolean(activeParam?.values?.length);

  // Allow string color completion inside quotes when parameter has values
  if (ctxInfo.inComment) {
    hideSuggestions();
    return;
  }
  if (ctxInfo.inString && !inEnumSlot) {
    hideSuggestions();
    return;
  }
  const inBlockLead = !word && /^[ \t]*(FOR|IF|WHILE|DO|SELECT|SUB|FUNCTION)[ \t]+$/i.test(lineBefore);

  if (!forceOpen && word.length < 1 && !inEnumSlot && !inBlockLead) {
    hideSuggestions();
    return;
  }

  const upper = word.toUpperCase();
  suggestions = buildCompletions({
    word,
    wordUpper: upper,
    callCtx: activeCallCtx,
    candidates: allCandidates(),
    snippets: SNIPPETS,
    descriptions: DESCRIPTIONS,
    userSymbols,
    lineBefore,
    forceOpen,
  });

  // VB6 Form controls: when typing "lbl1" (even before the dot!), suggest lbl1.<prop> items right at the top!
  if (word && !ctxInfo.inComment && !ctxInfo.inString && !inEnumSlot) {
    const wLow = word.toLowerCase();
    const exactCtrl = uniqueCtrls.find((c) => c.id.toLowerCase() === wLow);
    const ctrlSuggestions = [];
    if (exactCtrl) {
      const replaceFrom = caret - word.length;
      for (const pr of getPropsForKind(exactCtrl.kind)) {
        ctrlSuggestions.push({
          label: `${exactCtrl.id}.${pr.name}`,
          insertText: `${exactCtrl.id}.${pr.name}`,
          replaceFrom,
          kind: 'prop',
          sig: '',
          doc: pr.doc,
          meta: { badge: 'P', cls: 'k-val', label: 'Eigenschaft' },
        });
      }
    } else if (word.length >= 2) {
      const replaceFrom = caret - word.length;
      for (const c of uniqueCtrls) {
        if (!c.id.toLowerCase().startsWith(wLow)) continue;
        const propNames = getPropsForKind(c.kind).slice(0, 3).map((pr) => `.${pr.name}`).join(', ');
        ctrlSuggestions.push({
          label: `${c.id}.`,
          insertText: `${c.id}.`,
          replaceFrom,
          openNextDot: true,
          kind: 'ctrl',
          sig: propNames,
          doc: `Steuerelement (${c.kind}) – Eigenschaften wählen`,
          meta: { badge: 'C', cls: 'k-sub', label: 'Steuerelement' },
        });
      }
    }
    if (ctrlSuggestions.length) {
      suggestions = [...ctrlSuggestions, ...suggestions].slice(0, 14);
    }
  }

  if (!suggestions.length) {
    hideSuggestions();
    return;
  }

  const signature = suggestions.map((item) => `${item.kind}:${item.label}`).join('|');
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
    '<div class="suggest-list">' +
    suggestions
      .map(
        (item, index) =>
          `<button type="button" role="option" aria-selected="${index === selected}" class="suggest-item${index === selected ? ' active' : ''}" data-index="${index}">
            <span class="suggest-badge ${item.meta.cls}">${escapeHtml(item.meta.badge)}</span>
            <span class="suggest-body">
              <span class="suggest-top">
                <b>${escapeHtml(item.label)}</b>${item.sig ? `<span class="suggest-sig">${escapeHtml(item.sig)}</span>` : ''}
              </span>
              ${item.doc ? `<span class="suggest-doc">${escapeHtml(item.doc)}</span>` : ''}
            </span>
          </button>`
      )
      .join('') +
    '</div>' +
    '<span class="suggest-hint">Tab übernimmt · ↑↓ wählt · Strg+Leertaste · Esc schließt</span>';

  const activeBtn = suggestEl.querySelector('.suggest-item.active');
  if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
    activeBtn.scrollIntoView({ block: 'nearest' });
  }
  positionIntellisense();
}

function hideSuggestions() {
  suggestions = [];
  lastSignature = '';
  suggestEl.hidden = true;
  suggestEl.innerHTML = '';
}

function hideParamHint() {
  paramEl.hidden = true;
  paramEl.innerHTML = '';
}

function applyEnumValue(value) {
  const caret = editor.selectionStart;
  const userSymbols = getUserSymbols();
  const ctx = getActiveCallContext(editor.value, caret, userSymbols);
  if (!ctx) return;
  const text = value.startsWith('RGB(') ? 'RGB(' : value;
  replaceRangeUndoSafe(ctx.argStart, caret, text);
  editor.focus();
  hideSuggestions();
  refreshEditor();
}

function acceptSuggestion(index = selected) {
  const item = suggestions[index];
  if (!item) return;
  const caret = editor.selectionStart;

  // Enum / property / control replacement (replaces current token cleanly)
  if (item.insertText !== null && item.replaceFrom !== undefined) {
    replaceRangeUndoSafe(item.replaceFrom, caret, item.insertText);
    editor.focus();
    refreshEditor();
    if (item.openNextDot) {
      updateSuggestions(true);
    } else {
      hideSuggestions();
    }
    return;
  }

  const { start } = wordRange(caret);
  const snippet = SNIPPETS[item.label.toUpperCase()];
  if (snippet && item.kind === 'kw') {
    const replaceStart = item.snippetBlock ? (lineStartOf(caret) + (item.replaceFrom || 0)) : start;
    const built = snippet(indentOfLine(caret));
    replaceRangeUndoSafe(replaceStart, caret, built.text);
    const pos = replaceStart + built.caret;
    editor.setSelectionRange(pos, pos);
    editor.focus();
    hideSuggestions();
    refreshEditor();
    return;
  }

  let suffix = '';
  if (item.kind === 'fn') suffix = '(';
  else if (item.kind === 'cmd') suffix = ' ';
  else if (item.kind === 'sub') suffix = item.sig && item.sig !== '()' ? '(' : '';
  else if (item.kind === 'kw') suffix = ' ';
  // Constants and variables insert bare without trailing punctuation
  const insert = item.label + suffix;
  replaceRangeUndoSafe(start, caret, insert);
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

  // Bare keyword (case-insensitive, with or without trailing space): replace with the full block.
  if (SNIPPETS[upper]) {
    const kwIdx = line.search(/\S/);
    const wordStart = lineStart + (kwIdx >= 0 ? kwIdx : 0);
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

function updateParamHint() {
  if (aiCtl?.hasProposal()) {
    paramEl.hidden = true;
    return;
  }
  const caret = editor.selectionStart;
  const ctx = getActiveCallContext(editor.value, caret, getUserSymbols());
  activeCallCtx = ctx;
  if (!ctx || !ctx.params || !ctx.params.length) {
    paramEl.hidden = true;
    paramEl.innerHTML = '';
    positionIntellisense();
    return;
  }

  const kindCls = ctx.kind === 'fn' ? 'k-fn' : ctx.kind === 'sub' ? 'k-sub' : 'k-cmd';
  const kindLabel = ctx.kind === 'fn' ? 'Funktion' : ctx.kind === 'sub' ? 'Sub' : 'Befehl';
  const sigParams = ctx.params
    .map((param, idx) =>
      idx === ctx.argIndex
        ? `<span class="paramhint-active">${escapeHtml(param.name)}</span>`
        : `<span>${escapeHtml(param.name)}</span>`
    )
    .join(', ');
  const sigText = ctx.inParens
    ? `<span class="paramhint-name">${escapeHtml(ctx.name)}</span>(${sigParams})`
    : `<span class="paramhint-name">${escapeHtml(ctx.name)}</span>&nbsp;${sigParams}`;

  const active = ctx.params[ctx.argIndex];
  const descHtml = active
    ? `<div class="paramhint-desc"><strong>${escapeHtml(active.name)}</strong> – ${escapeHtml(active.desc)}</div>`
    : '';
  const chipsHtml = active?.values?.length
    ? `<div class="paramhint-chips">${active.values
        .slice(0, 10)
        .map(
          (val) =>
            `<button type="button" class="paramhint-chip" data-chip="${escapeHtml(val)}">${escapeHtml(val)}</button>`
        )
        .join('')}</div>`
    : '';
  const noteHtml = ctx.note ? `<div class="paramhint-note">${escapeHtml(ctx.note)}</div>` : '';

  paramEl.hidden = false;
  paramEl.innerHTML =
    `<div class="paramhint-sig"><span class="paramhint-kind ${kindCls}">${kindLabel}</span>${sigText}</div>` +
    descHtml +
    chipsHtml +
    noteHtml;

  positionIntellisense();
}

let autoSaveTimer = null;
function scheduleAutoSave() {
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    try {
      const src = canvasUI?.getCombinedSource ? canvasUI.getCombinedSource() : editor.value;
      if (src && src.trim()) localStorage.setItem('ks_basic_program', src);
      else localStorage.removeItem('ks_basic_program');
    } catch {}
  }, 400);
}

function refreshEditor(opts = {}) {
  updateGutter();
  updateHighlight();
  if (opts.fromInput) {
    updateSuggestions();
    updateParamHint();
  } else {
    hideSuggestions();
    hideParamHint();
  }
  scheduleValidation();
  scheduleAutoSave();
  if (canvasUI?.isDesignerActive?.()) canvasUI.syncFromEditor();
  else canvasUI?.refreshEventSelector?.();
}


/* ---------------------------- program library ------------------------ */

const libraryCtl = setupLibrary({
  editor,
  saveName,
  saveProgram,
  savedPrograms,
  setStatus,
  refreshEditor,
  clearProposal: () => { if (aiCtl?.hasProposal()) aiCtl.endProposal(); },
  getSource: () => (canvasUI?.getCombinedSource ? canvasUI.getCombinedSource() : editor.value),
  setSource: (raw) => {
    editor.value = canvasUI?.loadFromSource ? canvasUI.loadFromSource(raw) : raw;
  },
});

const newProgramBtn = document.getElementById('newProgram');
const newProgModal = document.getElementById('newProgModal');
const newProgNameInput = document.getElementById('newProgNameInput');
const newProgCancel = document.getElementById('newProgCancel');
const newProgDiscard = document.getElementById('newProgDiscard');
const newProgSaveAndNew = document.getElementById('newProgSaveAndNew');

function closeNewProgModal() {
  if (newProgModal) newProgModal.hidden = true;
}

function doNewProgram(savedAs = '') {
  asyncRunToken += 1;
  stopSaySpeech();
  audioEngine.stop();
  stopFormMode();
  canvasUI?.cancelWaitKey();
  if (aiCtl?.hasProposal()) aiCtl.endProposal();
  if (canvasUI?.loadFromSource) editor.value = canvasUI.loadFromSource('');
  else editor.value = '';
  saveName.value = '';
  output.textContent = '';
  try { localStorage.removeItem('ks_basic_program'); } catch {}
  viewZoom = 1;
  viewZoomX = 1;
  viewZoomY = 1;
  viewPanX = 0;
  viewPanY = 0;
  resetScene();
  refreshEditor();
  setRunState('idle', 'Bereit');
  setStatus(savedAs ? `„${savedAs}" gespeichert – neues leeres Programm bereit.` : 'Neues leeres Programm bereit.');
  closeNewProgModal();
  editor.focus();
}

if (newProgramBtn) {
  newProgramBtn.addEventListener('click', () => {
    const src = (canvasUI?.getCombinedSource ? canvasUI.getCombinedSource() : editor.value) || '';
    if (!src.trim()) {
      doNewProgram();
      return;
    }
    if (newProgModal) {
      if (newProgNameInput) newProgNameInput.value = saveName.value.trim();
      newProgModal.hidden = false;
      setTimeout(() => newProgNameInput?.focus(), 0);
    } else if (confirm('Aktuelles Programm verwerfen und neu beginnen?')) {
      doNewProgram();
    }
  });
}
newProgCancel?.addEventListener('click', closeNewProgModal);
newProgDiscard?.addEventListener('click', () => doNewProgram());
newProgSaveAndNew?.addEventListener('click', () => {
  const savedAs = libraryCtl.saveCurrent(newProgNameInput?.value || '');
  doNewProgram(savedAs);
});
newProgNameInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    newProgSaveAndNew?.click();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closeNewProgModal();
  }
});
newProgModal?.addEventListener('click', (e) => {
  if (e.target === newProgModal) closeNewProgModal();
});
newProgModal?.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    closeNewProgModal();
  }
});

/* ------------------------------ running ----------------------------- */

function appendOutput(text, newline) {
  output.textContent += text + (newline ? '\n' : '');
  output.scrollTop = output.scrollHeight;
}

function setStatus(text, error = false, warn = false) {
  statusEl.textContent = text || '';
  statusEl.classList.toggle('err', error);
  statusEl.classList.toggle('warn', warn && !error);
}

let asyncRunToken = 0;
let isProgramRunning = false;
let programUsesMouse = false;
let fpsRafId = null;
let fpsFrames = 0;
let fpsWinStart = 0;
let lastFps = null;

function isInteractiveMouseMode() {
  return isProgramRunning && programUsesMouse && !renderer3D.isActive();
}

function setRunState(state, text, perf = null) {
  isProgramRunning = state === 'running';
  if (canvas) canvas.classList.toggle('is-mouse-active', isInteractiveMouseMode());
  if (runPill) {
    runPill.classList.remove('is-idle', 'is-running', 'is-paused', 'is-done', 'is-error');
    runPill.classList.add(`is-${state}`);
  }
  if (runStateText) runStateText.textContent = text;
  if (state === 'running') startFpsMonitor();
  else stopFpsMonitor();
  if (perf) renderPerfPill(perf);
  else if (state === 'idle' && perfPill) {
    perfPill.hidden = true;
    perfPill.textContent = '';
  }
}

function renderPerfPill({ cpuPct = null, fps = null, elapsedMs = null } = {}) {
  if (!perfPill) return;
  const parts = [];
  if (cpuPct !== null && Number.isFinite(cpuPct)) parts.push(`Thread ~${cpuPct}%`);
  if (fps !== null && Number.isFinite(fps)) parts.push(`${fps} FPS`);
  if (elapsedMs !== null && Number.isFinite(elapsedMs)) parts.push(`${Math.round(elapsedMs)} ms`);
  if (!parts.length) {
    perfPill.hidden = true;
    perfPill.textContent = '';
    return;
  }
  perfPill.hidden = false;
  perfPill.textContent = parts.join(' · ');
}

function startFpsMonitor() {
  if (fpsRafId !== null || typeof requestAnimationFrame !== 'function') return;
  fpsFrames = 0;
  fpsWinStart = performance.now();
  const tick = (now) => {
    fpsFrames += 1;
    const dt = now - fpsWinStart;
    if (dt >= 500) {
      lastFps = Math.round((fpsFrames * 1000) / dt);
      fpsFrames = 0;
      fpsWinStart = now;
    }
    fpsRafId = requestAnimationFrame(tick);
  };
  fpsRafId = requestAnimationFrame(tick);
}

function stopFpsMonitor() {
  if (fpsRafId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(fpsRafId);
  }
  fpsRafId = null;
}

let activeFormSession = null;
let inFormZoom = false;
let formZoomRaf = null;

function triggerFormZoom() {
  if (!activeFormSession || inFormZoom || !activeFormSession.hasSub?.('Form_Zoom')) return;
  if (formZoomRaf !== null) return;
  const run = () => {
    formZoomRaf = null;
    if (!activeFormSession || inFormZoom) return;
    inFormZoom = true;
    try {
      activeFormSession.callEvent('Form_Zoom');
    } catch (err) {
      if (err instanceof BasicError) {
        setStatus(`Zeile ${err.line ?? '?'}: ${err.message}`, true);
      } else {
        setStatus('Fehler in Form_Zoom: ' + err.message, true);
      }
    } finally {
      inFormZoom = false;
    }
  };
  if (typeof requestAnimationFrame === 'function') formZoomRaf = requestAnimationFrame(run);
  else run();
}

function stopFormMode() {
  stopSaySpeech();
  audioEngine.stop();
  activeFormSession = null;
  inFormZoom = false;
  if (formZoomRaf !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(formZoomRaf);
    formZoomRaf = null;
  }
  canvasUI?.setEventHandler?.(null);
  canvasUI?.setRuntimeLocked?.(false);
}

function enterFormMode(session, isStillActive, perf = null) {
  const hasFormEvents =
    session.hasSub?.('Form_Load') ||
    session.hasSub?.('Form_Click') ||
    session.hasSub?.('Form_KeyDown') ||
    session.hasSub?.('Form_Zoom');
  if (!canvasUI || (canvasUI.count() === 0 && !hasFormEvents)) return false;

  // VB6-style Form mode: keep program alive waiting for control & form events!
  activeFormSession = session;
  if (session.hasSub?.('Form_Zoom')) activePlots = [];
  if (isPureFormZoomLocked()) {
    viewZoom = 1;
    viewZoomX = 1;
    viewZoomY = 1;
    viewPanX = 0;
    viewPanY = 0;
    axisEqualOverride = null;
  }
  updateZoomUI();

  const EVENT_SUFFIX = {
    click: '_Click',
    dblclick: '_DblClick',
    mouseenter: '_MouseEnter',
    mouseleave: '_MouseLeave',
    change: '_Change',
    enter: '_Enter',
    focus: '_Focus',
    blur: '_Blur',
  };
  canvasUI.setEventHandler((type, id) => {
    if (activeFormSession !== session || !isStillActive()) return;
    let subName =
      type === 'form_click'
        ? 'Form_Click'
        : type === 'form_keydown'
          ? 'Form_KeyDown'
          : EVENT_SUFFIX[type]
            ? `${id}${EVENT_SUFFIX[type]}`
            : null;
    // Checkbox fires 'change' only; fall back to _Click only if no _Change handler exists.
    if (type === 'change' && subName && !session.hasSub?.(subName) && session.hasSub?.(`${id}_Click`)) {
      subName = `${id}_Click`;
    }
    if (!subName) return;
    try {
      session.callEvent(subName);
    } catch (err) {
      if (err instanceof BasicError) {
        setStatus(`Zeile ${err.line ?? '?'}: ${err.message}`, true);
      } else {
        setStatus('Fehler im Event: ' + err.message, true);
      }
    }
  });
  if (session.hasSub?.('Form_Load')) {
    try {
      session.callEvent('Form_Load');
    } catch (err) {
      if (err instanceof BasicError) {
        setStatus(`Zeile ${err.line ?? '?'}: ${err.message}`, true);
      } else {
        setStatus('Fehler in Form_Load: ' + err.message, true);
      }
    }
  }
  setStatus('Form aktiv – wartet auf Klick / Eingabe (⏹ Stop beendet).');
  setRunState('running', 'Form aktiv', perf);
  return true;
}

async function runProgram() {
  asyncRunToken += 1;
  const myToken = asyncRunToken;
  stopFormMode();
  debuggerCtl?.stopDebug(true);
  hideSuggestions();
  formatEditorAll();
  runValidation();
  activePlots = detectPlottedFunctions(editor.value, COLORS, 3);
  hoverX = null;
  if (errorLines.size) {
    setStatus('Bitte zuerst die Fehler beheben.', true);
    setRunState('error', 'Fehler');
    return;
  }
  setStatus('');
  output.textContent = '';
  resetScene();
  // VB6-style: materialize hidden Form-Layout controls before line 1 runs!
  canvasUI?.applyFormControls?.();
  // VB6-style: entering Run mode always exits Design mode so buttons are clickable, never editable!
  canvasUI?.setDesignerActive?.(false);
  canvasUI?.setRuntimeLocked?.(true);
  const started = performance.now();
  lastFps = null;
  programUsesMouse = /\b(MOUSEX|MOUSEY|MOUSEBTN)\b/i.test(editor.value);
  let longLoopWarn = null;
  setRunState('running', 'Läuft…');
  try {
    const res = runBasic(editor.value, {
      onPrint: appendOutput,
      onClear: () => {
        output.textContent = '';
      },
      onWarning: ({ line, message }) => {
        longLoopWarn = `Zeile ${line ?? '?'}: ${message}`;
        setStatus(longLoopWarn, false, true);
      },
      turtle: handlers,
      ui: canvasUI,
      ask: (message) => window.prompt(message, ''),
      maxSteps: 200000,
      maxOutput: 20000,
      debug: true,
    });
    const session = res.debug;
    let winStart = performance.now();
    let busyMs = 0;
    let frameCount = 0;
    let snap = session.snapshot();
    try {
      while (myToken === asyncRunToken) {
        const burstStart = performance.now();
        deferRender = true;
        while (!snap.done && !snap.error && !snap.pauseMs && !snap.waitingKey && !snap.waitingFile && performance.now() - burstStart < 14) {
          snap = session.step();
        }
        deferRender = false;
        busyMs += performance.now() - burstStart;
        if (snap.error) { flushDeferredRender(); throw snap.error; }
        if (snap.done) {
          flushDeferredRender();
          const elapsed = performance.now() - started;
          if (!enterFormMode(session, () => myToken === asyncRunToken, { elapsedMs: elapsed, fps: lastFps })) {
            if (longLoopWarn) {
              setStatus(`Fertig in ${Math.round(elapsed)} ms (lief lange)`, false, true);
            } else {
              setStatus(`Fertig in ${Math.round(elapsed)} ms`);
            }
            canvasUI?.setRuntimeLocked?.(false);
            setRunState('done', 'Fertig', { elapsedMs: elapsed, fps: lastFps });
          }
          break;
        }
        if (snap.waitingKey && canvasUI?.waitKey) {
          flushDeferredRender();
          setStatus('Warte auf Tastendruck…');
          const pressed = await canvasUI.waitKey();
          if (myToken !== asyncRunToken || pressed === null) break;
          session.supplyKey?.(pressed);
          snap = session.snapshot();
          if (!longLoopWarn) setStatus('Läuft…');
          continue;
        }
        if (snap.waitingFile) {
          flushDeferredRender();
          setStatus('Wähle eine Map-/Text-Datei zum Hochladen…');
          const fileText = await pickLocalTextFile();
          if (myToken !== asyncRunToken) break;
          session.supplyFile?.(fileText);
          snap = session.snapshot();
          if (!longLoopWarn) setStatus(fileText ? '⬆ Datei geladen!' : 'Laden abgebrochen.');
          continue;
        }
        if (snap.pauseMs > 0) {
          flushDeferredRender();
          frameCount++;
        }
        const now = performance.now();
        if (now - winStart >= 350) {
          const dtSec = Math.max(0.05, (now - winStart) / 1000);
          if (frameCount > 0) lastFps = Math.round(frameCount / dtSec);
          const cpuPct = Math.min(100, Math.round((busyMs / Math.max(1, now - winStart)) * 100));
          renderPerfPill({ cpuPct, fps: lastFps });
          winStart = now;
          busyMs = 0;
          frameCount = 0;
        }
        if (!longLoopWarn) setStatus('Läuft…');
        if (snap.pauseMs > 200) {
          let remaining = snap.pauseMs;
          while (remaining > 0 && myToken === asyncRunToken) {
            const slice = Math.min(remaining, 50);
            await new Promise((r) => setTimeout(r, slice));
            remaining -= slice;
          }
        } else {
          await new Promise((r) => setTimeout(r, snap.pauseMs || 0));
        }
        if (myToken !== asyncRunToken) break;
        snap = session.step();
      }
      if (!snap.done) session.stop();
    } finally {
      deferRender = false;
      flushDeferredRender();
    }
  } catch (err) {
    canvasUI?.setRuntimeLocked?.(false);
    if (err instanceof BasicError) {
      setStatus(`Zeile ${err.line ?? '?'}: ${err.message}`, true);
    } else {
      setStatus('Da ist etwas schiefgelaufen: ' + err.message, true);
    }
    setRunState('error', 'Fehler');
  }
}


/* ----------------------------- Debugger ----------------------------- */

debuggerCtl = setupDebugger({
  editor,
  highlight,
  gutter,
  bpLayer,
  editorArea,
  varTip,
  dbgContinue,
  dbgStep,
  dbgPause,
  dbgStop,
  dbgMark,
  dbgStatus,
  debugVars,
  debugVarList,
  output,
  appendOutput,
  setStatus,
  lineNumberLabels,
  updateHighlight,
  runValidation,
  hasErrors: () => errorLines.size > 0,
  resetScene,
  handlers,
  ui: () => canvasUI,
  hasProposal: () => Boolean(aiCtl?.hasProposal()),
  onRunStateChange: (state, text, perf) => setRunState(state, text, perf ? { ...perf, fps: lastFps } : null),
  onFormSession: (session) => {
    if (!session) {
      stopFormMode();
      return false;
    }
    return enterFormMode(session, () => activeFormSession === session);
  },
});

function loadExample(name) {
  if (EXAMPLES[name]) {
    viewZoom = 1;
    viewZoomX = 1;
    viewZoomY = 1;
    viewPanX = 0;
    viewPanY = 0;
    axisEqualOverride = null;
    editor.value = canvasUI?.loadFromSource ? canvasUI.loadFromSource(EXAMPLES[name]) : EXAMPLES[name];
    refreshEditor();
    runProgram();
  }
}

/* ----------------------------- KI-Hilfe ----------------------------- */

aiCtl = setupAI({
  editor,
  aiPrompt,
  aiSend,
  aiStatus,
  aiPreview,
  aiExplain,
  aiCode,
  aiApply,
  aiRetry,
  aiDiscard,
  aiHistory,
  aiExamples,
  aiSplit,
  aiExplainTitle,
  proposalBanner,
  hideSuggestions,
  updateGutter,
  updateHighlight,
  updateParamHint,
  refreshEditor,
  runProgram,
  getSource: () => (canvasUI?.getCombinedSource ? canvasUI.getCombinedSource() : editor.value),
});

/* ------------------------------ events ------------------------------ */

editor.addEventListener('input', () => {
  debuggerCtl?.stopDebug(true);
  refreshEditor({ fromInput: true });
});
editor.addEventListener('blur', () => {
  formatEditorAll();
  // Small delay so chip/suggestion mousedown handlers finish first
  setTimeout(() => {
    if (document.activeElement !== editor) {
      hideSuggestions();
      hideParamHint();
    }
  }, 120);
});
editor.addEventListener('scroll', syncScroll);
gutter.addEventListener('wheel', (event) => {
  editor.scrollTop += event.deltaY;
  event.preventDefault();
}, { passive: false });
editor.addEventListener('click', () => {
  // Classic VB6 behavior: clicking with the mouse never pops up IntelliSense or parameter hints.
  hideSuggestions();
  hideParamHint();
});
editor.addEventListener('keyup', (e) => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;

  // Arrow keys only navigate an already open list; they never open popups.
  if (!suggestEl.hidden && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
    return;
  }

  hideSuggestions();
  hideParamHint();
});

editor.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault();
    runProgram();
    return;
  }
  if ((e.ctrlKey || e.shiftKey) && e.code === 'Space') {
    const ctxNow = contextAt(editor.selectionStart ?? 0);
    // Shift+Space inside strings types a normal space; otherwise opens VB6 IntelliSense.
    if (e.ctrlKey || (!ctxNow.inString && !ctxNow.inComment)) {
      e.preventDefault();
      updateParamHint();
      updateSuggestions(true);
      return;
    }
  }
  if (e.key === 'Escape' && (!suggestEl.hidden || !paramEl.hidden)) {
    e.preventDefault();
    hideSuggestions();
    hideParamHint();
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
      e.preventDefault();
      formatEditorCurrentLine();
      insertIndentedNewline();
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

  if (e.key === 'Enter') {
    e.preventDefault();
    formatEditorCurrentLine();
    insertIndentedNewline();
    return;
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

paramEl.addEventListener('mousedown', (e) => {
  const chip = e.target.closest('[data-chip]');
  if (!chip) return;
  e.preventDefault();
  applyEnumValue(chip.dataset.chip);
});

document.getElementById('run').addEventListener('click', runProgram);
document.getElementById('clearOut').addEventListener('click', () => {
  output.textContent = '';
  setStatus('');
  if (runStateText?.textContent !== 'Läuft…' && runStateText?.textContent !== 'Pausiert') {
    setRunState('idle', 'Bereit');
  }
});

const openPlayerAppBtn = document.getElementById('openPlayerApp');
if (openPlayerAppBtn) {
  openPlayerAppBtn.addEventListener('click', () => {
    const code = editor.value || '';
    const title = (document.getElementById('progTitle')?.value || 'Meine Kiki App').trim();
    try {
      localStorage.setItem('kiki-player-launch-code', code);
      localStorage.setItem('kiki-player-launch-title', title);
    } catch {}
    window.open('/play.html?slot=current', '_blank');
  });
}

const exportStandaloneAppBtn = document.getElementById('exportStandaloneApp');
if (exportStandaloneAppBtn) {
  exportStandaloneAppBtn.addEventListener('click', async () => {
    const code = editor.value || '';
    const title = (document.getElementById('progTitle')?.value || 'Kiki App').trim();
    try {
      setStatus('📦 Erstelle Standalone-HTML...');
      await exportStandaloneHtml(code, title);
      setStatus('✓ Eigenständige HTML-App heruntergeladen!');
    } catch (err) {
      setStatus(`Export-Fehler: ${err.message || err}`, true);
    }
  });
}
if (dbgStop) {
  dbgStop.addEventListener('click', () => {
    asyncRunToken += 1;
    stopSaySpeech();
    audioEngine.stop();
    stopFormMode();
    canvasUI?.cancelWaitKey();
    setRunState('idle', 'Bereit');
    setStatus('Gestoppt.');
  });
}
for (const button of document.querySelectorAll('[data-example]')) {
  button.addEventListener('click', () => loadExample(button.dataset.example));
}

setupCanvas();
resetScene();

const saved = localStorage.getItem('ks_basic_program');
if (saved && saved.trim()) {
  editor.value = canvasUI?.loadFromSource ? canvasUI.loadFromSource(saved) : saved;
  setStatus('Code geladen – tippe auf „Starten".');
} else {
  editor.value = EXAMPLES.sterne;
}
refreshEditor();

window.addEventListener('resize', () => {
  setupCanvas();
  render();
  positionIntellisense();
});

setupLayout({
  onResize: () => {
    requestAnimationFrame(() => {
      setupCanvas();
      render();
    });
  },
  onEditorFullscreen: refreshEditor,
});

if (typeof ResizeObserver !== 'undefined') {
  const stage = document.getElementById('canvasStage');
  if (stage) {
    let roRaf = null;
    new ResizeObserver(() => {
      if (roRaf) return;
      roRaf = requestAnimationFrame(() => {
        roRaf = null;
        setupCanvas();
        render();
      });
    }).observe(stage);
  }
}

if (canvasStrokeScale) {
  canvasStrokeScale.addEventListener('change', () => {
    const val = parseFloat(canvasStrokeScale.value);
    strokeScale = Number.isFinite(val) && val > 0 ? val : 1;
    render();
  });
}

function isPureFormZoomLocked() {
  if (renderer3D.isActive()) return false;
  if (!canvasUI || canvasUI.count() === 0) return false;
  if (world.showAxes && world.axisMode !== 'none') return false;
  if (activeFormSession?.hasSub?.('Form_Zoom')) return false;
  if (/\bSUB\s+Form_Zoom\b/i.test(editor?.value || '')) return false;
  return true;
}

function updateZoomUI() {
  const locked = isPureFormZoomLocked();
  if (canvasZoomReset) {
    if (locked) {
      canvasZoomReset.textContent = '100%';
    } else if (Math.abs(viewZoomX - 1) > 0.01 || Math.abs(viewZoomY - 1) > 0.01) {
      canvasZoomReset.textContent = `X:${Math.round(viewZoom * viewZoomX * 100)}% Y:${Math.round(viewZoom * viewZoomY * 100)}%`;
    } else {
      canvasZoomReset.textContent = `${Math.round(viewZoom * 100)}%`;
    }
    canvasZoomReset.disabled = locked;
    canvasZoomReset.title = locked
      ? 'Form-Modus: feste 100 %-Ansicht'
      : 'Zoom & Position zurücksetzen (100%)';
  }
  if (canvasZoomOut) {
    canvasZoomOut.disabled = locked || viewZoom <= ZOOM_STEPS[0];
    canvasZoomOut.title = locked ? 'Form-Modus: feste 100 %-Ansicht' : 'Verkleinern (−)';
  }
  if (canvasZoomIn) {
    canvasZoomIn.disabled = locked || viewZoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1];
    canvasZoomIn.title = locked ? 'Form-Modus: feste 100 %-Ansicht' : 'Vergrößern (+)';
  }
  const fitBtn = document.getElementById('canvasFitBtn');
  if (fitBtn) {
    fitBtn.disabled = locked;
    fitBtn.title = locked ? 'Form-Modus: feste 100 %-Ansicht' : 'Alles einpassen (Auto-Fit)';
  }
  const moreBtn = document.getElementById('canvasMoreBtn');
  if (moreBtn) {
    moreBtn.disabled = locked;
    moreBtn.title = locked ? 'Form-Modus: feste 100 %-Ansicht' : 'Achsen & Strichdicke';
  }
}

function stepAxisZoom(axis, dir) {
  if (isPureFormZoomLocked()) return;
  const factor = dir > 0 ? 1.25 : 0.8;
  if (axis === 'x') viewZoomX = Math.max(0.1, Math.min(10, viewZoomX * factor));
  else if (axis === 'y') viewZoomY = Math.max(0.1, Math.min(10, viewZoomY * factor));
  updateZoomUI();
  render();
  triggerFormZoom();
}

function stepZoom(dir) {
  if (isPureFormZoomLocked()) return;
  let idx = ZOOM_STEPS.findIndex((z) => z >= viewZoom - 1e-6);
  if (idx < 0) idx = ZOOM_STEPS.length - 1;
  const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, idx + dir));
  viewZoom = ZOOM_STEPS[nextIdx];
  updateZoomUI();
  render();
  triggerFormZoom();
}

const canvasZoomXOut = document.getElementById('canvasZoomXOut');
const canvasZoomXIn = document.getElementById('canvasZoomXIn');
const canvasZoomYOut = document.getElementById('canvasZoomYOut');
const canvasZoomYIn = document.getElementById('canvasZoomYIn');
if (canvasZoomXOut) canvasZoomXOut.addEventListener('click', () => stepAxisZoom('x', -1));
if (canvasZoomXIn) canvasZoomXIn.addEventListener('click', () => stepAxisZoom('x', 1));
if (canvasZoomYOut) canvasZoomYOut.addEventListener('click', () => stepAxisZoom('y', -1));
if (canvasZoomYIn) canvasZoomYIn.addEventListener('click', () => stepAxisZoom('y', 1));

function updateAspectUI() {
  if (!canvasAspectBtn) return;
  const equal = isEqualAspect();
  canvasAspectBtn.setAttribute('aria-pressed', equal ? 'true' : 'false');
  canvasAspectBtn.title = equal
    ? '1:1 Seitenverhältnis aktiv (Winkel & Kreise exakt) – klicken zum Einpassen'
    : 'Rahmen automatisch füllen aktiv – klicken für 1:1 Seitenverhältnis';
}
if (canvasAspectBtn) {
  canvasAspectBtn.addEventListener('click', () => {
    axisEqualOverride = !isEqualAspect();
    updateAspectUI();
    render();
    triggerFormZoom();
  });
}

if (canvasZoomOut && canvasZoomIn && canvasZoomReset) {
  canvasZoomOut.addEventListener('click', () => stepZoom(-1));
  canvasZoomIn.addEventListener('click', () => stepZoom(1));
  canvasZoomReset.addEventListener('click', () => {
    viewZoom = 1;
    viewZoomX = 1;
    viewZoomY = 1;
    viewPanX = 0;
    viewPanY = 0;
    axisEqualOverride = null;
    renderer3D.resetCamera();
    updateZoomUI();
    updateAspectUI();
    render();
    triggerFormZoom();
  });
  updateZoomUI();
  updateAspectUI();
}

// Scrollwheel zoom: Shift = both axes, Alt = X-axis only, Ctrl/Meta = Y-axis only
canvas.addEventListener(
  'wheel',
  (e) => {
    if (!e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    if (e.altKey) stepAxisZoom('x', dir);
    else if (e.ctrlKey || e.metaKey) stepAxisZoom('y', dir);
    else stepZoom(dir);
  },
  { passive: false }
);

// Mouse / touch drag:
// - In interactive MOUSEX/MOUSEY/MOUSEBTN programs (2D): keep canvas fixed so dragging paints cleanly (Shift+drag still pans)
// - In 3D mode: rotates camera
// - Otherwise: pans the 2D view
let panDrag = null;
let mousePainting = false;
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  const mpt = clientToWorld(e.clientX, e.clientY);
  if (mpt) mouseState = { x: mpt.x, y: mpt.y, btn: 1 };
  else mouseState = { ...mouseState, btn: 1 };
  // Latch brief taps so fast mouse/trackpad clicks are never missed between PAUSE frames
  if (typeof performance !== 'undefined') mouseClickLatchUntil = performance.now() + 95;

  if (isInteractiveMouseMode() && !e.shiftKey) {
    e.preventDefault();
    mousePainting = true;
    canvas.setPointerCapture?.(e.pointerId);
    return;
  }

  if (isPureFormZoomLocked()) return;
  const cam = renderer3D.getCamera();
  panDrag = { x: e.clientX, y: e.clientY, startPanX: viewPanX, startPanY: viewPanY, startYaw: cam.yaw, startPitch: cam.pitch };
  canvas.classList.add('is-dragging');
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  const mpt = clientToWorld(e.clientX, e.clientY);
  if (mpt) mouseState = { ...mouseState, x: mpt.x, y: mpt.y };
  if (mousePainting) {
    e.preventDefault();
    return;
  }
  if (!panDrag) return;
  const dxPx = e.clientX - panDrag.x;
  const dyPx = e.clientY - panDrag.y;
  if (renderer3D.isActive()) {
    renderer3D.setCamera(panDrag.startYaw + dxPx * 0.45, panDrag.startPitch + dyPx * 0.35);
    render();
    triggerFormZoom();
    return;
  }
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const vw = getViewWorld();
  viewPanX = panDrag.startPanX - (dxPx / rect.width) * (vw.xmax - vw.xmin);
  viewPanY = panDrag.startPanY + (dyPx / rect.height) * (vw.ymax - vw.ymin);
  render();
  triggerFormZoom();
});
const endPanDrag = (e) => {
  mouseState = { ...mouseState, btn: 0 };
  if (mousePainting) {
    mousePainting = false;
    try { canvas.releasePointerCapture?.(e.pointerId); } catch {}
  }
  if (!panDrag) return;
  panDrag = null;
  canvas.classList.remove('is-dragging');
  try { canvas.releasePointerCapture?.(e.pointerId); } catch {}
};
canvas.addEventListener('pointerup', endPanDrag);
canvas.addEventListener('pointercancel', endPanDrag);

// 3D view preset bar (Vorne / Oben / Seite / 3D / Persp.)
const canvas3dBar = document.getElementById('canvas3dBar');
const canvas3dPersp = document.getElementById('canvas3dPersp');
const canvas3dSolid = document.getElementById('canvas3dSolid');
const canvas3dDetail = document.getElementById('canvas3dDetail');
if (canvas3dBar) {
  canvas3dBar.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-view]');
    if (!btn) return;
    const view = btn.dataset.view;
    if (view === 'front') renderer3D.setCamera(0, 0);
    else if (view === 'top') renderer3D.setCamera(0, 85);
    else if (view === 'side') renderer3D.setCamera(90, 0);
    else renderer3D.resetCamera();
    render();
  });
}
if (canvas3dPersp) {
  canvas3dPersp.addEventListener('click', () => {
    const active = renderer3D.togglePerspective();
    canvas3dPersp.setAttribute('aria-pressed', active ? 'true' : 'false');
    render();
  });
}
if (canvas3dSolid) {
  canvas3dSolid.addEventListener('click', () => {
    const active = renderer3D.toggleSolid();
    canvas3dSolid.setAttribute('aria-pressed', active ? 'true' : 'false');
    render();
  });
}
if (canvas3dDetail) {
  canvas3dDetail.addEventListener('change', () => {
    renderer3D.setDetail(parseFloat(canvas3dDetail.value));
    render();
  });
}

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
  const px = ((clientX - rect.left - offsetX) / drawW) * W;
  const py = ((clientY - rect.top - offsetY) / drawH) * H;
  if (px < 0 || px > W || py < 0 || py > H) return null;
  const vw = getViewWorld();
  const pr = getPlotRect(vw);
  const rx = (px - pr.left) / pr.w;
  const ry = (py - pr.top) / pr.h;
  if (rx < 0 || rx > 1 || ry < 0 || ry > 1) return null;
  return {
    x: vw.xmin + rx * (vw.xmax - vw.xmin),
    y: vw.ymax - ry * (vw.ymax - vw.ymin),
  };
}

// Compact ⚙ popover for X± / Y± / 1:1 / stroke-width
if (canvasMoreBtn && canvasMoreMenu) {
  const closeMore = () => {
    canvasMoreMenu.hidden = true;
    canvasMoreBtn.setAttribute('aria-expanded', 'false');
  };
  canvasMoreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const nextOpen = canvasMoreMenu.hidden;
    canvasMoreMenu.hidden = !nextOpen;
    canvasMoreBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
  });
  document.addEventListener('pointerdown', (e) => {
    if (canvasMoreMenu.hidden) return;
    if (e.target.closest?.('.canvas-more-wrap')) return;
    closeMore();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !canvasMoreMenu.hidden) closeMore();
  });
}

canvasUI = createCanvasUI({
  canvas,
  canvasStage: document.getElementById('canvasStage'),
  uiLayer: document.getElementById('canvasUiLayer'),
  toolboxEl: document.getElementById('vbToolbox'),
  propsSidebarEl: document.getElementById('vbPropsSidebar'),
  propsBodyEl: document.getElementById('vbPropsBody'),
  propsObjSelect: document.getElementById('vbPropsObjSelect'),
  propsHelpEl: document.getElementById('vbPropsHelp'),
  propsDeleteBtn: document.getElementById('vbPropsDelete'),
  objSelectEl: document.getElementById('vbObjSelect'),
  evtSelectEl: document.getElementById('vbEvtSelect'),
  outEl: output,
  designGridToggle: document.getElementById('designGridToggle'),
  sideModeBadge: document.getElementById('sideModeBadge'),
  layoutBarEls: {
    bar: document.getElementById('formLayoutBar'),
    count: document.getElementById('formLayoutCount'),
    toggle: document.getElementById('formLayoutToggle'),
    preview: document.getElementById('formLayoutPreview'),
  },
  editor,
  toCanvasX,
  toCanvasY,
  scaleX,
  scaleY,
  clientToWorld,
  getViewWorld,
  getBgColor: () => bgColor,
  setBgColor: (c) => {
    const key = String(c || '').toLowerCase();
    bgColor = key.startsWith('#') || key.startsWith('rgb') ? key : COLORS[key] || '#fffdf9';
    render();
  },
  onSyncEditor: () => refreshEditor(),
  onFocusLine: (lineIdx, opts) => focusLine(lineIdx, opts),
  onFormChange: () => scheduleAutoSave(),
  onStatus: (msg, err) => setStatus(msg, err),
});

// Now that canvasUI is initialized, split any hidden Form-Layout out of the loaded program.
if (editor.value && editor.value.trim()) {
  const cleaned = canvasUI.loadFromSource(editor.value);
  if (cleaned !== editor.value) {
    editor.value = cleaned;
    refreshEditor();
  }
}

// Toggle live coordinate readout (2D x/y and 3D rotation)
function updateCoordsToggleUI() {
  if (!canvasCoordsBtn) return;
  canvasCoordsBtn.setAttribute('aria-pressed', showCoordsOverlay ? 'true' : 'false');
  canvasCoordsBtn.title = showCoordsOverlay
    ? 'Koordinaten ausblenden (2D & 3D)'
    : 'Koordinaten anzeigen (2D & 3D)';
  if (!showCoordsOverlay && canvasCoords) canvasCoords.hidden = true;
}
if (canvasCoordsBtn) {
  updateCoordsToggleUI();
  canvasCoordsBtn.addEventListener('click', () => {
    showCoordsOverlay = !showCoordsOverlay;
    try { localStorage.setItem('ks_show_coords', showCoordsOverlay ? '1' : '0'); } catch {}
    updateCoordsToggleUI();
  });
}

if (canvasCoords) {
  canvas.addEventListener('pointermove', (e) => {
    if (renderer3D.isActive()) {
      if (!showCoordsOverlay) { canvasCoords.hidden = true; return; }
      const cam = renderer3D.getCamera();
      canvasCoords.textContent = `Drehung: ${Math.round(cam.yaw)}° / ${Math.round(cam.pitch)}°`;
      canvasCoords.hidden = false;
      return;
    }
    const pt = clientToWorld(e.clientX, e.clientY);
    if (!pt) {
      canvasCoords.hidden = true;
      if (hoverX !== null) {
        hoverX = null;
        render();
      }
      return;
    }
    const fmt = (v) => (Math.abs(v) < 10 ? v.toFixed(1) : Math.round(v).toString());
    mouseState = { ...mouseState, x: pt.x, y: pt.y };
    if (showCoordsOverlay) {
      canvasCoords.textContent = `x: ${fmt(pt.x)} · y: ${fmt(pt.y)}`;
      canvasCoords.hidden = false;
    } else {
      canvasCoords.hidden = true;
    }
    if (activePlots.length > 0) {
      hoverX = pt.x;
      render();
    }
  });
  canvas.addEventListener('pointerleave', () => {
    canvasCoords.hidden = true;
    if (hoverX !== null) {
      hoverX = null;
      render();
    }
  });
}

// Auto-Fit button (⊡): zoom & pan so all drawn objects fit nicely inside the canvas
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
    triggerFormZoom();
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

// Bottom IDE dock drawer toggle (KI-Hilfe / Meine Programme / Beispiele / Kurz-Hilfe)
const ideDock = document.getElementById('ideDock');
const ideDrawer = document.getElementById('ideDrawer');
const ideDrawerClose = document.getElementById('ideDrawerClose');
let activeDockTab = null;

function setDockTab(tab) {
  if (!ideDrawer || !ideDock) return;
  const next = tab && tab !== activeDockTab ? tab : null;
  activeDockTab = next;
  ideDrawer.hidden = !next;
  if (ideDrawerClose) ideDrawerClose.hidden = !next;
  ideDock.querySelectorAll('.ide-dock-btn').forEach((btn) => {
    const active = btn.dataset.dock === next;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  ideDrawer.querySelectorAll('[data-dock-panel]').forEach((panel) => {
    panel.hidden = panel.dataset.dockPanel !== next;
  });
}

if (ideDock) {
  ideDock.querySelectorAll('.ide-dock-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setDockTab(btn.dataset.dock);
    });
  });
}
if (ideDrawerClose) {
  ideDrawerClose.addEventListener('click', () => setDockTab(null));
}

// 🎵 Musik & MIDI drawer (upload, preview, insert PLAYMIDI, volume & stop)
const midiFileInput = document.getElementById('midiFileInput');
const midiListEl = document.getElementById('midiList');
const musicStopBtn = document.getElementById('musicStopBtn');
const musicTestBtn = document.getElementById('musicTestBtn');
const musicVolSlider = document.getElementById('musicVolSlider');
const musicVolVal = document.getElementById('musicVolVal');

async function refreshMidiList() {
  if (!midiListEl) return;
  const files = await listMidiFiles();
  midiListEl.innerHTML = '';
  if (!files.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'Noch keine .mid-Dateien gespeichert. Lade oben eine Datei hoch!';
    midiListEl.append(li);
    return;
  }
  for (const name of files) {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.className = 'name';
    span.textContent = name;
    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'btn small';
    playBtn.textContent = '▶';
    playBtn.title = 'Anhören';
    playBtn.addEventListener('click', () => audioEngine.playMidi(name, false));
    const insBtn = document.createElement('button');
    insBtn.type = 'button';
    insBtn.className = 'btn small ghost';
    insBtn.textContent = 'Einfügen';
    insBtn.title = 'PLAYMIDI-Befehl in den Code einfügen';
    insBtn.addEventListener('click', () => {
      const snippet = `\nPLAYMIDI "${name}", TRUE\n`;
      const pos = editor.selectionStart ?? editor.value.length;
      replaceRangeUndoSafe(pos, editor.selectionEnd ?? pos, snippet);
      refreshEditor();
      setStatus(`PLAYMIDI "${name}", TRUE eingefügt.`);
    });
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn small ghost is-del-btn';
    delBtn.textContent = '🗑';
    delBtn.title = 'Löschen';
    delBtn.addEventListener('click', async () => {
      await deleteMidiFile(name);
      await refreshMidiList();
      setStatus(`MIDI „${name}“ entfernt.`);
    });
    li.append(span, playBtn, insBtn, delBtn);
    midiListEl.append(li);
  }
}

midiFileInput?.addEventListener('change', async () => {
  const file = midiFileInput.files?.[0];
  if (!file) return;
  try {
    const buf = await file.arrayBuffer();
    await saveMidiFile(file.name, buf);
    await refreshMidiList();
    setStatus(`MIDI „${file.name}“ gespeichert!`);
  } catch (err) {
    setStatus(err.message || 'Konnte .mid nicht laden.', true);
  } finally {
    midiFileInput.value = '';
  }
});
musicStopBtn?.addEventListener('click', () => audioEngine.stop());
musicTestBtn?.addEventListener('click', () => audioEngine.playMml('T130 O4 Ibell C8 E8 G8 >C4 <G8 >C4', false));
musicVolSlider?.addEventListener('input', () => {
  const v = audioEngine.setVolume(musicVolSlider.value);
  if (musicVolVal) musicVolVal.textContent = `${Math.round(v)}%`;
});
refreshMidiList();

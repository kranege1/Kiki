/* Kiki Musik-Werkstatt (/musik) */
import {
  createAudioEngine,
  deleteMidiFile,
  encodeMidi,
  listMidiFiles,
  loadMidiFile,
  notesToMml,
  parseMidi,
  programToVoice,
  saveMidiFile,
  VOICE_MAP,
  VOICE_TO_PROGRAM,
} from '/code-audio.js?v=138';
import {
  defaultClefForTrack,
  printSheetMusic,
  renderNotationView,
} from '/musik-notation.js?v=138';
import {
  LIVE_OCTAVE_COUNT,
  renderFallingNotesCanvas,
} from '/musik-falling.js?v=138';
import { createWebMidiInput } from '/musik-midi.js?v=138';
import {
  clearSoundFontFromDb,
  createSoundFontEngine,
  loadSoundFontFromDb,
  saveSoundFontToDb,
} from '/musik-soundfont.js?v=138';

const APP_VERSION = 'v138';
const versionEl = document.getElementById('musikVersion');
if (versionEl) versionEl.textContent = APP_VERSION;

const DB_NAME = 'kiki_music_db';
const DB_STORE = 'projects';
const STEP_PX = 28;
const STEPS_PER_BEAT = 4; // 16th-note grid

const VOICE_PRESETS = [
  { voice: 'piano', label: 'Piano', icon: '🎹', color: '#e8723f', isDrum: false, minMidi: 48, maxMidi: 84 },
  { voice: 'guitar', label: 'Gitarre', icon: '🎸', color: '#d97706', isDrum: false, minMidi: 40, maxMidi: 76 },
  { voice: 'strings', label: 'Streicher', icon: '🎻', color: '#a855f7', isDrum: false, minMidi: 48, maxMidi: 84 },
  { voice: 'organ', label: 'Orgel', icon: '🎶', color: '#14b8a6', isDrum: false, minMidi: 48, maxMidi: 84 },
  { voice: 'flute', label: 'Flöte', icon: '🪈', color: '#06b6d4', isDrum: false, minMidi: 60, maxMidi: 96 },
  { voice: 'trumpet', label: 'Trompete', icon: '🎺', color: '#eab308', isDrum: false, minMidi: 52, maxMidi: 84 },
  { voice: 'spieluhr', label: 'Spieluhr', icon: '🔔', color: '#f59e0b', isDrum: false, minMidi: 60, maxMidi: 96 },
  { voice: 'bass', label: 'Bass', icon: '🎸', color: '#3b82f6', isDrum: false, minMidi: 36, maxMidi: 60 },
  { voice: 'retro', label: 'Retro 8-Bit', icon: '🕹', color: '#ec4899', isDrum: false, minMidi: 55, maxMidi: 91 },
  { voice: 'synth', label: 'Synth', icon: '🎛', color: '#f97316', isDrum: false, minMidi: 48, maxMidi: 84 },
  { voice: 'drums', label: 'Drums', icon: '🥁', color: '#475569', isDrum: true, minMidi: 36, maxMidi: 42 },
];

const DRUM_LANES = [
  { midi: 42, label: 'Hi-Hat', icon: '🥢' },
  { midi: 39, label: 'Clap', icon: '👏' },
  { midi: 38, label: 'Snare', icon: '🥁' },
  { midi: 36, label: 'Kick', icon: '💥' },
];

const SFX_ITEMS = [
  { id: 'bell', icon: '🔔', label: 'Glocke' },
  { id: 'win', icon: '🏆', label: 'Sieg-Fanfare' },
  { id: 'chest', icon: '🧰', label: 'Truhe' },
  { id: 'pickup', icon: '✨', label: 'Aufsammeln' },
  { id: 'unlock', icon: '🗝', label: 'Schlüssel' },
  { id: 'door', icon: '🚪', label: 'Tür knarrt' },
  { id: 'oil', icon: '🛢', label: 'Öl gießen' },
  { id: 'paper', icon: '📜', label: 'Papier' },
  { id: 'cafe', icon: '☕', label: 'Café-Klingel' },
  { id: 'footstep', icon: '👟', label: 'Schritte' },
  { id: 'error', icon: '⚠️', label: 'Falsch' },
  { id: 'click', icon: '🖱', label: 'Klick' },
];

const SCALES = {
  all: { root: null, pcs: null },
  'C-maj': { root: 0, pcs: [0, 2, 4, 5, 7, 9, 11] },
  'A-min': { root: 9, pcs: [9, 11, 0, 2, 4, 5, 7] },
  'D-min': { root: 2, pcs: [2, 4, 5, 7, 9, 10, 0] },
  'C-pent': { root: 0, pcs: [0, 2, 4, 7, 9] },
  'F-maj': { root: 5, pcs: [5, 7, 9, 10, 0, 2, 4] },
  'G-maj': { root: 7, pcs: [7, 9, 11, 0, 2, 4, 6] },
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const IS_BLACK = [false, true, false, true, false, false, true, false, true, false, true, false];

const KEYBOARD_MAP = [
  { key: 'a', off: 0, label: 'A' },
  { key: 'w', off: 1, label: 'W', black: true },
  { key: 's', off: 2, label: 'S' },
  { key: 'e', off: 3, label: 'E', black: true },
  { key: 'd', off: 4, label: 'D' },
  { key: 'f', off: 5, label: 'F' },
  { key: 't', off: 6, label: 'T', black: true },
  { key: 'g', off: 7, label: 'G' },
  { key: 'z', code: 'KeyY', off: 8, label: 'Z', black: true }, // QWERTZ (physisch KeyY zwischen T und U)
  { key: 'h', off: 9, label: 'H' },
  { key: 'u', off: 10, label: 'U', black: true },
  { key: 'j', off: 11, label: 'J' },
  { key: 'k', off: 12, label: 'K' },
];

let uidSeq = 1;
const uid = (p) => `${p}_${Date.now().toString(36)}_${(uidSeq++).toString(36)}`;
const deepClone = (obj) => JSON.parse(JSON.stringify(obj));

function voiceMeta(voice, isDrum = false) {
  if (isDrum || voice === 'drums') return VOICE_PRESETS.find((v) => v.isDrum);
  return VOICE_PRESETS.find((v) => v.voice === voice) || VOICE_PRESETS[0];
}

function makeTrack(voice, customName = null, notes = []) {
  const m = voiceMeta(voice, voice === 'drums');
  return {
    id: uid('tr'),
    name: customName || m.label,
    voice: m.voice,
    color: m.color,
    isDrum: m.isDrum,
    muted: false,
    solo: false,
    volume: m.isDrum ? 0.8 : m.voice === 'bass' ? 0.8 : m.voice === 'strings' ? 0.5 : 0.78,
    notes: notes.map((n) => ({ midi: n[0], step: n[1], len: n[2] ?? 1, vel: n[3] ?? 0.82 })),
  };
}

function makePattern(name, bars, tracks) {
  return { id: uid('pat'), name, bars, tracks };
}

function buildTemplates() {
  return [
    {
      id: 'happy',
      label: '☀️ Fröhliche Melodie',
      desc: 'C-Dur · Piano, Bass, Spieluhr & Drums',
      create() {
        const intro = makePattern('Intro', 1, [
          makeTrack('spieluhr', 'Spieluhr', [
            [72, 0, 2], [76, 4, 2], [79, 8, 2], [84, 12, 4],
          ]),
          makeTrack('piano', 'Piano', [
            [60, 0, 8, 0.5], [64, 0, 8, 0.45], [67, 0, 8, 0.45],
            [60, 8, 8, 0.55], [64, 8, 8, 0.5], [67, 8, 8, 0.5],
          ]),
          makeTrack('bass', 'Bass', [[48, 0, 8], [48, 8, 4], [55, 12, 4]]),
          makeTrack('drums', 'Drums', [[36, 0, 1], [36, 8, 1], [42, 4, 1], [42, 12, 1]]),
        ]);
        const verse = makePattern('Strophe', 2, [
          makeTrack('piano', 'Piano', [
            [64, 0, 2], [67, 2, 2], [72, 4, 4], [71, 8, 2], [69, 10, 2], [67, 12, 4],
            [65, 16, 2], [69, 18, 2], [72, 20, 4], [67, 24, 4], [64, 28, 4],
          ]),
          makeTrack('spieluhr', 'Spieluhr', [
            [79, 4, 2, 0.65], [76, 12, 2, 0.65], [81, 20, 2, 0.65], [79, 28, 4, 0.65],
          ]),
          makeTrack('bass', 'Bass', [
            [48, 0, 4], [48, 4, 4], [45, 8, 4], [45, 12, 4],
            [41, 16, 4], [41, 20, 4], [43, 24, 4], [48, 28, 4],
          ]),
          makeTrack('drums', 'Drums', [
            [36, 0, 1], [38, 4, 1], [36, 8, 1], [38, 12, 1],
            [36, 16, 1], [38, 20, 1], [36, 24, 1], [38, 28, 1],
            [42, 0, 1], [42, 2, 1], [42, 4, 1], [42, 6, 1], [42, 8, 1], [42, 10, 1], [42, 12, 1], [42, 14, 1],
            [42, 16, 1], [42, 18, 1], [42, 20, 1], [42, 22, 1], [42, 24, 1], [42, 26, 1], [42, 28, 1], [42, 30, 1],
          ]),
        ]);
        const chorus = makePattern('Refrain', 2, [
          makeTrack('piano', 'Piano', [
            [72, 0, 4], [74, 4, 2], [76, 6, 2], [79, 8, 4], [76, 12, 4],
            [77, 16, 4], [76, 20, 4], [74, 24, 4], [72, 28, 4],
          ]),
          makeTrack('spieluhr', 'Spieluhr', [
            [84, 0, 2], [79, 4, 2], [84, 8, 2], [79, 12, 2],
            [81, 16, 2], [79, 20, 2], [76, 24, 2], [72, 28, 4],
          ]),
          makeTrack('bass', 'Bass', [
            [48, 0, 4], [55, 4, 4], [48, 8, 4], [52, 12, 4],
            [53, 16, 4], [48, 20, 4], [43, 24, 4], [48, 28, 4],
          ]),
          makeTrack('drums', 'Drums', [
            [36, 0, 1], [36, 6, 1], [38, 4, 1], [36, 8, 1], [38, 12, 1], [39, 12, 1],
            [36, 16, 1], [36, 22, 1], [38, 20, 1], [36, 24, 1], [38, 28, 1], [39, 28, 1],
            [42, 0, 1], [42, 2, 1], [42, 4, 1], [42, 6, 1], [42, 8, 1], [42, 10, 1], [42, 12, 1], [42, 14, 1],
            [42, 16, 1], [42, 18, 1], [42, 20, 1], [42, 22, 1], [42, 24, 1], [42, 26, 1], [42, 28, 1], [42, 30, 1],
          ]),
        ]);
        return {
          name: 'Fröhliche Melodie',
          bpm: 120,
          timeSig: 4,
          scale: 'C-maj',
          patterns: [intro, verse, chorus],
          arrangement: [intro.id, verse.id, chorus.id, verse.id, chorus.id],
          activePatternId: verse.id,
          activeTrackId: verse.tracks[0].id,
        };
      },
    },
    {
      id: 'adventure',
      label: '🕰 Abenteuer-Loop',
      desc: 'd-Moll · Strings, Spieluhr & Spannung',
      create() {
        const a = makePattern('Gasse', 2, [
          makeTrack('piano', 'Piano', [
            [62, 0, 4], [65, 4, 4], [69, 8, 4], [65, 12, 4],
            [62, 16, 4], [65, 20, 4], [67, 24, 4], [64, 28, 4],
          ]),
          makeTrack('spieluhr', 'Spieluhr', [
            [74, 0, 2, 0.7], [77, 6, 2, 0.65], [81, 10, 2, 0.75], [76, 16, 2, 0.65], [79, 22, 2, 0.7], [74, 28, 4, 0.75],
          ]),
          makeTrack('strings', 'Strings', [
            [50, 0, 16, 0.45], [57, 0, 16, 0.4], [46, 16, 8, 0.45], [45, 24, 8, 0.45],
          ]),
          makeTrack('bass', 'Bass', [[38, 0, 8], [38, 8, 8], [46, 16, 8], [45, 24, 8]]),
          makeTrack('drums', 'Drums', [
            [36, 0, 1, 0.6], [36, 12, 1, 0.5], [36, 16, 1, 0.6], [38, 28, 1, 0.5],
            [42, 4, 1, 0.4], [42, 8, 1, 0.4], [42, 20, 1, 0.4], [42, 24, 1, 0.4],
          ]),
        ]);
        const b = makePattern('Uhrturm', 2, [
          makeTrack('piano', 'Piano', [
            [69, 0, 2], [67, 2, 2], [65, 4, 4], [64, 8, 2], [65, 10, 2], [62, 12, 4],
            [62, 16, 4], [64, 20, 4], [65, 24, 4], [69, 28, 4],
          ]),
          makeTrack('spieluhr', 'Spieluhr', [
            [81, 0, 4, 0.7], [77, 8, 4, 0.7], [74, 16, 4, 0.7], [76, 24, 4, 0.7],
          ]),
          makeTrack('strings', 'Strings', [
            [53, 0, 8, 0.48], [50, 8, 8, 0.48], [48, 16, 8, 0.48], [49, 24, 8, 0.48],
          ]),
          makeTrack('bass', 'Bass', [[41, 0, 8], [38, 8, 8], [43, 16, 8], [45, 24, 8]]),
          makeTrack('drums', 'Drums', [
            [36, 0, 1, 0.75], [38, 4, 1, 0.6], [36, 8, 1, 0.75], [38, 12, 1, 0.6],
            [36, 16, 1, 0.75], [38, 20, 1, 0.6], [36, 24, 1, 0.75], [38, 28, 1, 0.65], [39, 30, 1, 0.5],
          ]),
        ]);
        return {
          name: 'Abenteuer-Loop',
          bpm: 94,
          timeSig: 4,
          scale: 'D-min',
          patterns: [a, b],
          arrangement: [a.id, a.id, b.id],
          activePatternId: a.id,
          activeTrackId: a.tracks[0].id,
        };
      },
    },
    {
      id: 'retro',
      label: '🕹 8-Bit Jump\'n\'Run',
      desc: 'Schneller Retro-Chip-Beat',
      create() {
        const run = makePattern('Level 1', 2, [
          makeTrack('retro', 'Retro 8-Bit', [
            [72, 0, 2], [76, 2, 2], [79, 4, 2], [76, 6, 2], [84, 8, 3], [79, 12, 2], [76, 14, 2],
            [74, 16, 2], [77, 18, 2], [81, 20, 2], [79, 22, 2], [74, 24, 4], [79, 28, 4],
          ]),
          makeTrack('bass', 'Bass', [
            [48, 0, 2], [48, 4, 2], [55, 8, 2], [48, 12, 2],
            [50, 16, 2], [53, 20, 2], [55, 24, 2], [43, 28, 2],
          ]),
          makeTrack('drums', 'Drums', [
            [36, 0, 1], [38, 4, 1], [36, 8, 1], [36, 10, 1], [38, 12, 1],
            [36, 16, 1], [38, 20, 1], [36, 24, 1], [38, 28, 1], [39, 30, 1],
            [42, 0, 1], [42, 2, 1], [42, 4, 1], [42, 6, 1], [42, 8, 1], [42, 10, 1], [42, 12, 1], [42, 14, 1],
            [42, 16, 1], [42, 18, 1], [42, 20, 1], [42, 22, 1], [42, 24, 1], [42, 26, 1], [42, 28, 1], [42, 30, 1],
          ]),
        ]);
        const bonus = makePattern('Power-Up', 1, [
          makeTrack('retro', 'Retro 8-Bit', [
            [72, 0, 1], [76, 1, 1], [79, 2, 1], [84, 3, 2], [86, 6, 2], [88, 8, 4], [84, 12, 4],
          ]),
          makeTrack('bass', 'Bass', [[48, 0, 4], [52, 4, 4], [55, 8, 4], [48, 12, 4]]),
          makeTrack('drums', 'Drums', [[36, 0, 1], [39, 4, 1], [36, 8, 1], [38, 12, 1], [39, 14, 1]]),
        ]);
        return {
          name: '8-Bit Jump\'n\'Run',
          bpm: 146,
          timeSig: 4,
          scale: 'C-maj',
          patterns: [run, bonus],
          arrangement: [run.id, run.id, bonus.id],
          activePatternId: run.id,
          activeTrackId: run.tracks[0].id,
        };
      },
    },
    {
      id: 'lullaby',
      label: '🔔 Spieluhr-Walzer',
      desc: '3/4-Takt · Sanft in F-Dur',
      create() {
        const w = makePattern('Wiegenlied', 4, [
          makeTrack('spieluhr', 'Spieluhr', [
            [77, 0, 4], [81, 4, 4], [79, 8, 4],
            [77, 12, 8], [72, 20, 4],
            [74, 24, 4], [77, 28, 4], [76, 32, 4],
            [77, 36, 12],
          ]),
          makeTrack('piano', 'Piano', [
            [53, 0, 4], [60, 4, 4], [65, 8, 4],
            [53, 12, 4], [60, 16, 4], [65, 20, 4],
            [58, 24, 4], [62, 28, 4], [60, 32, 4],
            [53, 36, 8], [60, 36, 8], [65, 36, 8],
          ]),
          makeTrack('strings', 'Strings', [
            [53, 0, 24, 0.38], [58, 24, 12, 0.38], [53, 36, 12, 0.38],
          ]),
        ]);
        return {
          name: 'Spieluhr-Walzer',
          bpm: 108,
          timeSig: 3,
          scale: 'F-maj',
          patterns: [w],
          arrangement: [w.id],
          activePatternId: w.id,
          activeTrackId: w.tracks[0].id,
        };
      },
    },
    {
      id: 'empty',
      label: '📄 Leeres Stück',
      desc: 'Ganz neu anfangen (Piano, Bass & Drums)',
      create() {
        const p = makePattern('Muster 1', 2, [
          makeTrack('piano', 'Piano', []),
          makeTrack('bass', 'Bass', []),
          makeTrack('drums', 'Drums', []),
        ]);
        return {
          name: 'Neues Lied',
          bpm: 120,
          timeSig: 4,
          scale: 'C-maj',
          patterns: [p],
          arrangement: [p.id],
          activePatternId: p.id,
          activeTrackId: p.tracks[0].id,
        };
      },
    },
  ];
}

const TEMPLATES = buildTemplates();

/* -------------------------- IndexedDB Storage ---------------------------- */

function openMusicDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('no-idb')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveProjectDb(project) {
  const name = String(project.name || 'Mein Lied').trim() || 'Mein Lied';
  project.name = name;
  project.updatedAt = Date.now();
  const db = await openMusicDb();
  await new Promise((res, rej) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(project, name);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
  return name;
}

async function listProjectsDb() {
  try {
    const db = await openMusicDb();
    return await new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).getAll();
      req.onsuccess = () => res((req.result || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)));
      req.onerror = () => rej(req.error);
    });
  } catch {
    return [];
  }
}

async function deleteProjectDb(name) {
  const db = await openMusicDb();
  await new Promise((res, rej) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).delete(name);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}

/* ------------------------------- DOM Refs -------------------------------- */

const $ = (id) => document.getElementById(id);
const statusEl = $('mkStatus');
const songTitleEl = $('mkSongTitle');
const playBtn = $('mkPlay');
const stopBtn = $('mkStop');
const loopBtn = $('mkLoop');
const recBtn = $('mkRec');
const midiConnectBtn = $('mkMidiConnect');
const sf2Btn = $('mkSf2Btn');
const sf2StatusEl = $('mkSf2ActiveName');
const sf2ClearBtn = $('mkSf2ClearBtn');
const sf2FileInput = $('mkSf2FileInput');
const modePatternBtn = $('mkModePattern');
const modeSongBtn = $('mkModeSong');
const modeOriginalBtn = $('mkModeOriginal');
const bpmRange = $('mkBpm');
const bpmNum = $('mkBpmNum');
const timeSigSel = $('mkTimeSig');
const scaleSel = $('mkScale');
const volRange = $('mkVol');
const patListEl = $('mkPatList');
const patNameInput = $('mkPatName');
const patBarsSel = $('mkPatBars');
const trackListEl = $('mkTrackList');
const musikMainEl = document.querySelector('.musik-main');
const sidebarToggleBtn = $('mkSidebarToggle');
const arrangerEl = $('mkArranger');
const arrToggleBtn = $('mkArrToggle');
const arrCountEl = $('mkArrCount');
const arrAddSelectEl = $('mkArrAddSelect');
const origSeekWrapEl = $('mkOrigSeekWrap');
const origSeekEl = $('mkOrigSeek');
const origSeekTimeEl = $('mkOrigSeekTime');
const arrLaneEl = $('mkArrLane');
const gridScrollEl = $('mkGridScroll');
const gridInnerEl = $('mkGridInner');
const viewRollBtn = $('mkViewRoll');
const viewScoreBtn = $('mkViewScore');
const viewFallBtn = $('mkViewFall');
const scoreToolbarEl = $('mkScoreToolbar');
const scoreScrollEl = $('mkScoreScroll');
const fallingWrapEl = $('mkFallingWrap');
const fallingCanvasEl = $('mkFallingCanvas');
const workspaceEl = document.querySelector('.musik-workspace');
const scoreSharpBtn = $('mkScoreSharp');
const scoreEraseBtn = $('mkScoreErase');
const scoreClefBtn = $('mkScoreClef');
const scoreGrandBtn = $('mkScoreGrand');
const scoreNamesChk = $('mkScoreNames');
const scoreHoverEl = $('mkScoreHover');
const printScoreBtn = $('mkPrintScore');
const activeTrackBadge = $('mkActiveTrackBadge');
const editorHintEl = $('mkEditorHint');
const pianoEl = $('mkPiano');
const octLabelEl = $('mkOctLabel');
const octCountEl = $('mkOctCount');
const octCountValEl = $('mkOctCountVal');
const sfxGridEl = $('mkSfxGrid');
const keysWrapEl = $('mkKeysWrap');

const audio = createAudioEngine({ onStatus: (m, err) => setStatus(m, err) });
audio.setVolume(Number(volRange?.value ?? 70));
const sf2Engine = createSoundFontEngine();
audio.setSoundFontSynth(sf2Engine);
let sf2RestoreTried = false;

function formatMb(bytes) {
  return `${(Math.max(0, Number(bytes) || 0) / (1024 * 1024)).toFixed(1)} MB`;
}

function updateSf2Ui() {
  const info = sf2Engine.getInfo();
  if (sf2Btn) {
    sf2Btn.classList.toggle('midi-connected', info.ready);
    sf2Btn.setAttribute('aria-pressed', String(info.ready));
    sf2Btn.textContent = info.ready ? '🔊 SF2 ✓' : '🔊 SF2';
    sf2Btn.title = info.ready
      ? `SoundFont aktiv: ${info.name} (${formatMb(info.size)})`
      : 'SoundFont (.sf2/.sf3) für alle 128 echten MIDI-Instrumente laden';
  }
  if (sf2StatusEl) {
    sf2StatusEl.textContent = info.ready
      ? `${info.name} (${formatMb(info.size)}) – alle 128 GM-Instrumente`
      : 'Eingebaute Studio-Samples (9 Instrumente)';
  }
  if (sf2ClearBtn) sf2ClearBtn.hidden = !info.ready;
}

function preloadPatternTracks(pat = getActivePattern()) {
  if (sf2Engine.isReady() || !pat?.tracks?.length) return;
  const voices = new Set();
  for (const t of pat.tracks) {
    voices.add(t.isDrum ? 'drums' : t.voice);
  }
  for (const v of voices) {
    if (v) audio.preloadInstrument?.(v);
  }
}

async function tryRestoreSavedSoundFont() {
  if (sf2RestoreTried) return;
  sf2RestoreTried = true;
  try {
    const saved = await loadSoundFontFromDb();
    if (!saved?.buffer) return;
    setStatus(`⏳ Lade gespeicherte SoundFont „${saved.name}“…`);
    const ctx = audio.getAudioContext();
    const bus = audio.getMasterBus();
    await sf2Engine.initAndLoad(ctx, bus, saved.name, saved.buffer);
    updateSf2Ui();
    setStatus(`🔊 SoundFont bereit: ${saved.name} (alle 128 GM-Instrumente)`);
  } catch (err) {
    console.warn('SF2 restore failed:', err);
  }
}

/* -------------------------------- State ---------------------------------- */

function flattenSongToSinglePiece(s) {
  if (!s || !Array.isArray(s.patterns) || !s.patterns.length) return s;
  const order = (Array.isArray(s.arrangement) && s.arrangement.length)
    ? s.arrangement
    : s.patterns.map((p) => p.id);
  if (s.patterns.length === 1 && order.length === 1) return s;
  const spb = s.timeSig === 3 ? 12 : 16;
  const mergedTracks = new Map();
  let stepCursor = 0;
  for (const patId of order) {
    const pat = s.patterns.find((p) => p.id === patId);
    if (!pat) continue;
    for (const tr of (pat.tracks || [])) {
      const key = tr.groupKey || `${tr.isDrum ? 'drum' : tr.voice}:${tr.name}`;
      if (!mergedTracks.has(key)) {
        mergedTracks.set(key, { ...deepClone(tr), id: uid('tr'), groupKey: key, notes: [] });
      }
      const bucket = mergedTracks.get(key);
      for (const n of (tr.notes || [])) {
        bucket.notes.push({ ...n, step: n.step + stepCursor });
      }
    }
    stepCursor += Math.max(1, pat.bars || 1) * spb;
  }
  const tracks = [...mergedTracks.values()];
  if (!tracks.length) return s;
  const totalBars = Math.max(1, Math.min(64, Math.ceil(stepCursor / spb)));
  const single = { id: s.patterns[0].id || uid('pat'), name: s.name || 'Stück', bars: totalBars, tracks };
  return {
    ...s,
    patterns: [single],
    arrangement: [single.id],
    activePatternId: single.id,
    activeTrackId: tracks[0].id,
  };
}

let song = flattenSongToSinglePiece(TEMPLATES[0].create());
let undoStack = [];
let redoStack = [];
let loopEnabled = true;
let playMode = 'pattern'; // 'pattern' | 'song' | 'original'
let rawMidi = null; // { bytes, parsed, filename, bpm } for unquantized original MIDI playback
let origEndTimer = null;
let origOffsetSec = 0; // canonical position inside unscaled rawMidi.parsed (seconds)
let runningRawBpm = 120; // actual BPM the currently-playing audio stream started at
let pausedStep = 0;    // saved step position for Pause/Resume in pattern/song mode
let isPaused = false;
let bpmRestartTimer = null;
let arrangerCollapsed = false;
let sidebarHidden = false;
let isPlaying = false;
let isRecording = false;
const OCT_PREFS_KEY = 'kiki_musik_octaves_v1';
function loadOctavePrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(OCT_PREFS_KEY) || 'null');
    if (raw && Number.isFinite(raw.count)) {
      const count = Math.max(2, Math.min(8, Math.round(raw.count)));
      const maxBase = Math.max(1, 9 - count);
      const base = Math.max(1, Math.min(maxBase, Number.isFinite(raw.base) ? Math.round(raw.base) : 3));
      return { count, base };
    }
  } catch {}
  return { count: LIVE_OCTAVE_COUNT, base: 3 };
}
function saveOctavePrefs() {
  try {
    localStorage.setItem(OCT_PREFS_KEY, JSON.stringify({ count: liveOctaveCount, base: liveOctave }));
  } catch {}
}
const initOct = loadOctavePrefs();
let liveOctaveCount = initOct.count; // configurable 2..8 full octaves
let liveOctave = initOct.base;       // base octave O1..O(9 - count)
function getKbdOctave() {
  return liveOctave + Math.floor((liveOctaveCount - 1) / 2);
}
let pianoKeyEls = new Map(); // midi -> button element (fast per-frame highlights)
let activePlayNoteEls = new Set();
let cachedTimelineNotes = [];
let cachedTimelineTotalSec = 0;
let selectedArrIndex = 0;
let editorView = 'pianoroll'; // 'pianoroll' | 'score' | 'falling'
let scoreNoteLen = 4; // 16, 8, 4, 2, 1
let scoreSharp = false;
let scoreErase = false;
let scoreShowNames = true;
let scoreGrandStaff = true; // default ON for piano tracks -> Violin + Bass together!
let scoreClefByTrack = {}; // trackId -> 'treble' | 'bass'
let scoreMapper = null;

// Scheduler state
let schedTimer = null;
let rafId = null;
let playStartAudioTime = 0;
let nextStepToSchedule = 0;
let totalTimelineSteps = 0;
let timelineSegments = []; // [{ arrIndex, patternId, startStep, steps }]
let lastPlayheadPatId = null;

function setStatus(msg, isError = false) {
  if (!statusEl) return;
  statusEl.textContent = msg;
  statusEl.classList.toggle('err', Boolean(isError));
}

function getActivePattern() {
  return song.patterns.find((p) => p.id === song.activePatternId) || song.patterns[0];
}

function getActiveTrack() {
  const pat = getActivePattern();
  return pat?.tracks.find((t) => t.id === song.activeTrackId) || pat?.tracks[0];
}

function stepsPerBar() {
  return (song.timeSig || 4) * STEPS_PER_BEAT;
}

function patternSteps(pat) {
  return (pat?.bars || 1) * stepsPerBar();
}

function safeMidiName(name) {
  const base = String(name || 'MeinLied')
    .trim()
    .replace(/\.midi?$/i, '')
    .replace(/[^a-zA-Z0-9äöüÄÖÜß_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'MeinLied';
  return `${base}.mid`;
}

function pushUndo() {
  undoStack.push(deepClone(song));
  if (undoStack.length > 40) undoStack.shift();
  redoStack = [];
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(deepClone(song));
  song = undoStack.pop();
  stopPlayback();
  renderAll();
  setStatus('Rückgängig gemacht.');
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(deepClone(song));
  song = redoStack.pop();
  stopPlayback();
  renderAll();
  setStatus('Wiederholt.');
}

function isInScale(midi) {
  const sc = SCALES[song.scale] || SCALES.all;
  if (!sc.pcs) return { inScale: true, isRoot: false };
  const pc = ((midi % 12) + 12) % 12;
  return { inScale: sc.pcs.includes(pc), isRoot: pc === sc.root };
}

function formatMidiNote(midi) {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const oct = Math.floor(midi / 12) - 1;
  return `${name}${oct}`;
}

/* ----------------------------- Rendering --------------------------------- */

function renderHeaderAndTransport() {
  songTitleEl.textContent = song.name || 'Mein Lied';
  bpmRange.value = String(song.bpm);
  bpmNum.value = String(song.bpm);
  timeSigSel.value = String(song.timeSig || 4);
  scaleSel.value = song.scale || 'all';
  loopBtn.setAttribute('aria-pressed', String(loopEnabled));
  recBtn.setAttribute('aria-pressed', String(isRecording));
  const modeSwitchEl = $('mkModeSwitch');
  if (modeSwitchEl) modeSwitchEl.hidden = !rawMidi;
  modePatternBtn.setAttribute('aria-pressed', String(playMode === 'pattern'));
  modeSongBtn.setAttribute('aria-pressed', String(playMode === 'song'));
  if (modeOriginalBtn) {
    modeOriginalBtn.hidden = !rawMidi;
    modeOriginalBtn.setAttribute('aria-pressed', String(playMode === 'original'));
  }
  playBtn.textContent = isPlaying ? '⏸ Pause' : isPaused ? '▶ Weiter' : '▶ Play';
}

function renderPatterns() {
  const active = getActivePattern();
  patListEl.innerHTML = '';
  for (const p of song.patterns) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mk-pat-chip';
    btn.setAttribute('aria-pressed', String(p.id === active?.id));
    btn.innerHTML = `${escapeHtml(p.name)} <small>${p.bars}T</small>`;
    btn.addEventListener('click', () => {
      const prevTrackIdx = active ? active.tracks.findIndex((t) => t.id === song.activeTrackId) : 0;
      song.activePatternId = p.id;
      const keep = p.tracks[Math.max(0, prevTrackIdx)] || p.tracks[0];
      song.activeTrackId = keep?.id || null;
      renderAll();
    });
    patListEl.append(btn);
  }
  if (active) {
    patNameInput.value = active.name;
    if (![...patBarsSel.options].some((o) => o.value === String(active.bars))) {
      const opt = document.createElement('option');
      opt.value = String(active.bars);
      opt.textContent = String(active.bars);
      patBarsSel.append(opt);
    }
    patBarsSel.value = String(active.bars);
  }
}

function trackGroupKey(tr) {
  return tr?.groupKey || `${tr?.voice || 'piano'}:${tr?.name || ''}`;
}

function propagateTrackMix(sourceTr, patch) {
  const key = trackGroupKey(sourceTr);
  for (const p of song.patterns) {
    for (const t of p.tracks) {
      if (trackGroupKey(t) === key) Object.assign(t, patch);
    }
  }
}

function defaultHandForTrack(tr) {
  if (tr?.hand) return tr.hand;
  if (tr?.isDrum) return 'auto';
  if (/links|\(lh\)/i.test(tr?.name || '') || tr?.voice === 'bass') return 'left';
  if (/rechts|\(rh\)/i.test(tr?.name || '')) return 'right';
  return tr?.voice === 'piano' ? 'both' : 'auto';
}

function getActiveMixMap() {
  const pat = getActivePattern();
  const map = new Map();
  let hasSolo = false;
  for (const t of pat?.tracks || []) {
    if (t.solo) hasSolo = true;
    const meta = voiceMeta(t.voice, t.isDrum);
    map.set(trackGroupKey(t), {
      muted: Boolean(t.muted),
      solo: Boolean(t.solo),
      volume: Number(t.volume ?? 0.85),
      voice: t.voice || 'piano',
      isDrum: Boolean(t.isDrum),
      color: t.color || meta.color,
      hand: defaultHandForTrack(t),
    });
  }
  return { map, hasSolo };
}

function refreshMixAfterChange({ volumeOnly = false } = {}) {
  rebuildTimelineNotesSec();
  if (playMode === 'original' && rawMidi && isPlaying) {
    origOffsetSec = getCurrentRawCanonSec();
    playStartAudioTime = audio.getAudioTime();
    if (bpmRestartTimer) clearTimeout(bpmRestartTimer);
    if (volumeOnly) {
      bpmRestartTimer = setTimeout(() => {
        if (isPlaying && playMode === 'original') startPlayback({ keepPos: true });
      }, 70);
    } else {
      startPlayback({ keepPos: true });
    }
  } else if (!isPlaying && editorView === 'falling') {
    drawFallingFrame(getCurrentVisualTimeSec());
  }
}

function renderTracks() {
  const pat = getActivePattern();
  const activeTr = getActiveTrack();
  trackListEl.innerHTML = '';
  if (!pat) return;
  const hasAnySolo = pat.tracks.some((x) => x.solo);
  for (const tr of pat.tracks) {
    const meta = voiceMeta(tr.voice, tr.isDrum);
    const silenced = tr.muted || (hasAnySolo && !tr.solo);
    const item = document.createElement('div');
    item.className = `mk-track-item${tr.id === activeTr?.id ? ' active' : ''}${silenced ? ' muted' : ''}`;
    item.addEventListener('click', (e) => {
      if (e.target.closest('button, input, select, label')) return;
      song.activeTrackId = tr.id;
      if (!sf2Engine.isReady()) audio.preloadInstrument?.(tr.isDrum ? 'drums' : tr.voice);
      renderTracks();
      renderGrid();
      renderPiano();
    });

    const totalNoteCount = (playMode === 'original' && rawMidi && tr.groupKey)
      ? rawMidi.parsed.notes.filter((n) => n.groupKey === tr.groupKey).length
      : tr.notes.length;
    const trColor = tr.color || meta.color;
    const trHand = defaultHandForTrack(tr);

    const top = document.createElement('div');
    top.className = 'mk-track-top';
    const colInput = document.createElement('input');
    colInput.type = 'color';
    colInput.className = 'mk-track-color';
    colInput.value = /^#[0-9a-f]{6}$/i.test(trColor) ? trColor : '#e8723f';
    colInput.title = 'Spur-Farbe ändern (z. B. für Fallende Noten & Klaviatur)';
    colInput.addEventListener('input', () => {
      propagateTrackMix(tr, { color: colInput.value });
      rebuildTimelineNotesSec();
      renderGrid();
      if (editorView === 'falling') drawFallingFrame(getCurrentVisualTimeSec());
    });
    colInput.addEventListener('change', () => {
      renderTracks();
      renderGrid();
    });

    const nameSpan = document.createElement('span');
    nameSpan.className = 'mk-track-name';
    nameSpan.textContent = `${meta.icon} ${tr.name}`;

    const cntSpan = document.createElement('span');
    cntSpan.className = 'mk-track-cnt';
    cntSpan.title = `${totalNoteCount} Noten in dieser Spur`;
    cntSpan.textContent = String(totalNoteCount);
    top.append(colInput, nameSpan, cntSpan);

    // Synthesia-style row: Instrument selector + Hand assignment (Rechts / Links / Beide / Begleitung)
    const propsRow = document.createElement('div');
    propsRow.className = 'mk-track-props';

    const voiceSel = document.createElement('select');
    voiceSel.className = 'mk-track-sel';
    voiceSel.title = 'Instrument für diese Spur wählen';
    for (const vp of VOICE_PRESETS) {
      const opt = document.createElement('option');
      opt.value = vp.voice;
      opt.textContent = `${vp.icon} ${vp.label}`;
      if (vp.voice === (tr.isDrum ? 'drums' : tr.voice)) opt.selected = true;
      voiceSel.append(opt);
    }
    voiceSel.addEventListener('change', () => {
      const nextVoice = voiceSel.value;
      const nextMeta = voiceMeta(nextVoice, nextVoice === 'drums');
      propagateTrackMix(tr, { voice: nextVoice, isDrum: nextVoice === 'drums' });
      if (!sf2Engine.isReady()) audio.preloadInstrument?.(nextVoice);
      renderTracks();
      renderGrid();
      refreshMixAfterChange({ volumeOnly: false });
      setStatus(`${tr.name} → ${nextMeta.icon} ${nextMeta.label}`);
    });

    const handSel = document.createElement('select');
    handSel.className = 'mk-track-hand';
    handSel.title = 'Hand-Zuweisung (wie in Synthesia: Rechts = Violinschlüssel, Links = Bassschlüssel)';
    const handOpts = [
      { v: 'right', lbl: '✋ Rechts' },
      { v: 'left', lbl: '🤚 Links' },
      { v: 'both', lbl: '👐 Beide' },
      { v: 'auto', lbl: '🎧 Begl.' },
    ];
    for (const ho of handOpts) {
      const opt = document.createElement('option');
      opt.value = ho.v;
      opt.textContent = ho.lbl;
      if (ho.v === trHand) opt.selected = true;
      handSel.append(opt);
    }
    handSel.addEventListener('change', () => {
      const nextHand = handSel.value;
      const patch = { hand: nextHand };
      // If user picks standard left/right and color is still default, gently offer Synthesia-like colors
      propagateTrackMix(tr, patch);
      rebuildTimelineNotesSec();
      renderTracks();
      renderGrid();
      if (editorView === 'falling') drawFallingFrame(getCurrentVisualTimeSec());
    });

    propsRow.append(voiceSel, handSel);

    const ctrls = document.createElement('div');
    ctrls.className = 'mk-track-ctrls';

    const mBtn = document.createElement('button');
    mBtn.type = 'button';
    mBtn.className = `mk-ms-btn${tr.muted ? ' m-on' : ''}`;
    mBtn.textContent = 'M';
    mBtn.title = 'Stummschalten';
    mBtn.addEventListener('click', () => {
      propagateTrackMix(tr, { muted: !tr.muted });
      renderTracks();
      refreshMixAfterChange({ volumeOnly: false });
    });

    const sBtn = document.createElement('button');
    sBtn.type = 'button';
    sBtn.className = `mk-ms-btn${tr.solo ? ' s-on' : ''}`;
    sBtn.textContent = 'S';
    sBtn.title = 'Solo';
    sBtn.addEventListener('click', () => {
      propagateTrackMix(tr, { solo: !tr.solo });
      renderTracks();
      refreshMixAfterChange({ volumeOnly: false });
    });

    const vol = document.createElement('input');
    vol.type = 'range';
    vol.min = '0';
    vol.max = '100';
    vol.value = String(Math.round((tr.volume ?? 0.8) * 100));
    vol.title = 'Spurlautstärke';
    vol.addEventListener('input', () => {
      propagateTrackMix(tr, { volume: Number(vol.value) / 100 });
      refreshMixAfterChange({ volumeOnly: true });
    });

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'mk-ms-btn';
    del.textContent = '×';
    del.title = 'Spur löschen';
    del.addEventListener('click', () => {
      if (pat.tracks.length <= 1) { setStatus('Mindestens eine Spur muss bleiben.', true); return; }
      pushUndo();
      pat.tracks = pat.tracks.filter((x) => x.id !== tr.id);
      if (song.activeTrackId === tr.id) song.activeTrackId = pat.tracks[0]?.id || null;
      renderTracks();
      renderGrid();
      renderPiano();
    });

    ctrls.append(mBtn, sBtn, vol, del);
    item.append(top, propsRow, ctrls);
    trackListEl.append(item);
  }
}

function formatTimeSec(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function updateOrigSeekUI(nowSec) {
  const show = Boolean(playMode === 'original' && rawMidi);
  if (arrangerEl) arrangerEl.hidden = !show;
  if (!origSeekWrapEl) return;
  origSeekWrapEl.hidden = !show;
  if (!show) return;
  const total = Math.max(0.5, rawMidi.parsed.totalSec || 1);
  origSeekEl.max = String(total.toFixed(1));
  origSeekEl.value = String(Math.min(total, Math.max(0, nowSec)).toFixed(1));
  origSeekTimeEl.textContent = `${formatTimeSec(nowSec)} / ${formatTimeSec(total)}`;
}

function renderArranger() {
  // Clean stale pattern IDs
  const validIds = new Set(song.patterns.map((p) => p.id));
  song.arrangement = song.arrangement.filter((id) => validIds.has(id));
  if (!song.arrangement.length && song.patterns[0]) song.arrangement = [song.patterns[0].id];

  arrangerEl?.classList.toggle('collapsed', arrangerCollapsed);
  if (arrToggleBtn) {
    arrToggleBtn.textContent = `${arrangerCollapsed ? '▸' : '▾'} Song-Ablauf`;
    arrToggleBtn.setAttribute('aria-expanded', String(!arrangerCollapsed));
  }
  if (arrCountEl) {
    arrCountEl.textContent = `(${song.arrangement.length})`;
  }
  if (arrAddSelectEl) {
    arrAddSelectEl.innerHTML = '<option value="">＋ Baustein…</option>';
    arrAddSelectEl.hidden = playMode === 'original' && arrangerCollapsed;
    for (const p of song.patterns) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `+ ${p.name}`;
      arrAddSelectEl.append(opt);
    }
  }
  updateOrigSeekUI(playMode === 'original' ? origOffsetSec : 0);

  arrLaneEl.innerHTML = '';
  song.arrangement.forEach((patId, idx) => {
    const p = song.patterns.find((x) => x.id === patId);
    if (!p) return;
    const block = document.createElement('div');
    block.className = `mk-arr-block${idx === selectedArrIndex ? ' selected' : ''}`;
    block.dataset.arrIdx = String(idx);
    block.title = `${p.name} (${p.bars} Takte) – Klick zum Öffnen`;

    const label = document.createElement('span');
    label.textContent = `${idx + 1}. ${p.name}`;
    label.addEventListener('click', () => {
      selectedArrIndex = idx;
      song.activePatternId = p.id;
      const tr = p.tracks[0];
      if (!p.tracks.some((t) => t.id === song.activeTrackId)) song.activeTrackId = tr?.id || null;
      renderAll();
    });

    const leftBtn = document.createElement('button');
    leftBtn.type = 'button';
    leftBtn.textContent = '‹';
    leftBtn.title = 'Nach links';
    leftBtn.disabled = idx === 0;
    leftBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (idx === 0) return;
      pushUndo();
      [song.arrangement[idx - 1], song.arrangement[idx]] = [song.arrangement[idx], song.arrangement[idx - 1]];
      selectedArrIndex = idx - 1;
      renderArranger();
    });

    const rightBtn = document.createElement('button');
    rightBtn.type = 'button';
    rightBtn.textContent = '›';
    rightBtn.title = 'Nach rechts';
    rightBtn.disabled = idx === song.arrangement.length - 1;
    rightBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (idx >= song.arrangement.length - 1) return;
      pushUndo();
      [song.arrangement[idx], song.arrangement[idx + 1]] = [song.arrangement[idx + 1], song.arrangement[idx]];
      selectedArrIndex = idx + 1;
      renderArranger();
    });

    const rmBtn = document.createElement('button');
    rmBtn.type = 'button';
    rmBtn.textContent = '×';
    rmBtn.title = 'Aus Ablauf entfernen';
    rmBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (song.arrangement.length <= 1) { setStatus('Mindestens ein Baustein muss im Ablauf bleiben.', true); return; }
      pushUndo();
      song.arrangement.splice(idx, 1);
      selectedArrIndex = Math.max(0, Math.min(selectedArrIndex, song.arrangement.length - 1));
      renderArranger();
    });

    block.append(label, leftBtn, rightBtn, rmBtn);
    arrLaneEl.append(block);
  });
}

function findPianoPair(pat, tr) {
  if (!pat || !tr || tr.isDrum || tr.voice !== 'piano') return null;
  const rh = pat.tracks.find((t) => t.voice === 'piano' && /rechts|\(rh\)/i.test(t.name));
  const lh = pat.tracks.find((t) => t.voice === 'piano' && /links|\(lh\)/i.test(t.name));
  if (rh && lh) return { trebleTrack: rh, bassTrack: lh };
  return { trebleTrack: tr, bassTrack: tr };
}

function renderScoreView(pat, tr) {
  const isPiano = !tr.isDrum && tr.voice === 'piano';
  const useGrand = Boolean(isPiano && scoreGrandStaff);
  const pair = useGrand ? findPianoPair(pat, tr) : null;
  const clef = scoreClefByTrack[tr.id] || defaultClefForTrack(tr);

  if (scoreGrandBtn) {
    scoreGrandBtn.hidden = !isPiano;
    scoreGrandBtn.setAttribute('aria-pressed', String(useGrand));
  }
  scoreClefBtn.hidden = useGrand;
  scoreClefBtn.innerHTML = clef === 'bass'
    ? '<svg width="14" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="9" r="2.6" fill="currentColor"/><path d="M7 9 C6 3,15 2,17 8 C18.5 13,13 19,6 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="20.5" cy="6.5" r="1.5" fill="currentColor"/><circle cx="20.5" cy="11.5" r="1.5" fill="currentColor"/></svg><span>Bass</span>'
    : '<svg width="14" height="18" viewBox="0 0 24 36" aria-hidden="true"><path d="M12 2 C16 2,16.5 9,11 15 C5 21,4 28,10 30 C15 32,19 28,18 23 C17 19,12 18,9.5 21 C7.5 23,8 26.5,11 27" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M12 2 C8 2,8 8,10 15 L12 31 C12.2 34,8.5 35,6.5 33" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg><span>Violin</span>';
  scoreClefBtn.disabled = Boolean(tr.isDrum);
  scoreSharpBtn.disabled = Boolean(tr.isDrum);
  scoreSharpBtn.setAttribute('aria-pressed', String(scoreSharp));
  scoreEraseBtn.setAttribute('aria-pressed', String(scoreErase));
  scoreNamesChk.checked = scoreShowNames;
  document.querySelectorAll('[data-nlen]').forEach((b) => {
    b.setAttribute('aria-pressed', String(Number(b.dataset.nlen) === scoreNoteLen));
  });
  editorHintEl.textContent = tr.isDrum
    ? 'Schlagzeug-Notation: Klick setzt/löscht Schlag'
    : useGrand
      ? 'Klavier-Doppelsystem (Violin + Bass): Klick setzt Note in rechter oder linker Hand'
      : 'Klick auf Linie/Zwischenraum setzt Note · Klick auf Note löscht sie';

  scoreMapper = renderNotationView(scoreScrollEl, {
    pattern: pat,
    track: tr,
    grandStaff: useGrand,
    trebleTrack: pair?.trebleTrack || null,
    bassTrack: pair?.bassTrack || null,
    timeSig: song.timeSig || 4,
    clef,
    noteLen: scoreNoteLen,
    sharpMode: scoreSharp,
    eraseMode: scoreErase,
    showNames: scoreShowNames,
    onPreviewMidi: (midi, len, targetTr) => {
      const tt = targetTr || tr;
      audio.playStudioNote(midi, tt.isDrum ? 0.16 : Math.max(0.18, len * stepDurationSec()), {
        wave: VOICE_MAP[tt.voice] || 'triangle',
        voice: tt.voice,
        vel: tt.volume ?? 0.82,
        isDrum: tt.isDrum,
      });
    },
    onToggleNote: ({ existing, add, track: targetTr }) => {
      const tt = targetTr || tr;
      pushUndo();
      if (existing) {
        const i = tt.notes.indexOf(existing);
        if (i !== -1) tt.notes.splice(i, 1);
      } else if (add) {
        const dup = tt.notes.findIndex((n) => n.midi === add.midi && n.step === add.step);
        if (dup !== -1) tt.notes.splice(dup, 1);
        else tt.notes.push(add);
      }
      renderTracks();
      renderGrid();
    },
    onHoverInfo: (txt) => {
      if (scoreHoverEl) scoreHoverEl.textContent = txt || '';
    },
  });
}

function renderGrid() {
  const pat = getActivePattern();
  const tr = getActiveTrack();
  const isScore = editorView === 'score';
  const isFalling = editorView === 'falling';
  viewRollBtn.setAttribute('aria-pressed', String(editorView === 'pianoroll'));
  viewScoreBtn.setAttribute('aria-pressed', String(isScore));
  viewFallBtn?.setAttribute('aria-pressed', String(isFalling));
  workspaceEl?.classList.toggle('is-falling', isFalling);
  gridScrollEl.hidden = isScore || isFalling;
  scoreScrollEl.hidden = !isScore;
  if (fallingWrapEl) fallingWrapEl.hidden = !isFalling;
  scoreToolbarEl.hidden = !isScore;
  printScoreBtn.hidden = !isScore;

  if (!pat || !tr) {
    gridInnerEl.innerHTML = '';
    scoreScrollEl.innerHTML = '';
    return;
  }
  const meta = voiceMeta(tr.voice, tr.isDrum);
  const totalSteps = patternSteps(pat);
  const spb = stepsPerBar();

  activeTrackBadge.textContent = `${meta.icon} ${tr.name}`;
  activeTrackBadge.style.background = tr.color || meta.color;

  if (isFalling) {
    editorHintEl.textContent = 'Vertikale Piano-Roll · Orange = Rechte Hand · Blau = Linke Hand / Bass';
    // Ensure Live-Klaviatur is visible directly underneath the falling notes
    keysWrapEl.hidden = false;
    sfxGridEl.hidden = true;
    $('mkTabKeys')?.setAttribute('aria-pressed', 'true');
    $('mkTabSfx')?.setAttribute('aria-pressed', 'false');
    rebuildTimelineNotesSec();
    drawFallingFrame(getCurrentVisualTimeSec());
    return;
  }

  if (isScore) {
    renderScoreView(pat, tr);
    return;
  }

  editorHintEl.textContent = tr.isDrum
    ? 'Klick: Schlag setzen oder entfernen'
    : 'Klick: Note setzen/löschen · Rechter Rand ziehen: Länge ändern · Rechtsklick: löschen';

  gridInnerEl.innerHTML = '';

  // Ruler
  const ruler = document.createElement('div');
  ruler.className = 'mk-ruler';
  const corner = document.createElement('div');
  corner.className = 'mk-ruler-corner';
  ruler.append(corner);
  for (let s = 0; s < totalSteps; s++) {
    const cell = document.createElement('div');
    const isBar = s % spb === 0;
    const isBeat = s % STEPS_PER_BEAT === 0;
    cell.className = `mk-ruler-cell${isBar ? ' bar-start' : isBeat ? ' beat-start' : ''}`;
    if (isBar) cell.textContent = `${Math.floor(s / spb) + 1}`;
    else if (isBeat) cell.textContent = `${Math.floor((s % spb) / STEPS_PER_BEAT) + 1}`;
    ruler.append(cell);
  }
  gridInnerEl.append(ruler);

  // Determine rows
  let rows;
  if (tr.isDrum) {
    rows = DRUM_LANES.map((d) => ({ midi: d.midi, label: `${d.icon} ${d.label}`, isDrum: true }));
  } else {
    let minM = meta.minMidi;
    let maxM = meta.maxMidi;
    for (const n of tr.notes) {
      if (n.midi < minM) minM = Math.max(24, n.midi - 2);
      if (n.midi > maxM) maxM = Math.min(108, n.midi + 2);
    }
    rows = [];
    for (let m = maxM; m >= minM; m--) {
      rows.push({ midi: m, label: formatMidiNote(m), isDrum: false });
    }
  }

  // Group notes by midi
  const byMidi = new Map();
  for (const n of tr.notes) {
    if (!byMidi.has(n.midi)) byMidi.set(n.midi, []);
    byMidi.get(n.midi).push(n);
  }

  for (const r of rows) {
    const rowEl = document.createElement('div');
    const pc = ((r.midi % 12) + 12) % 12;
    const sc = r.isDrum ? { inScale: true, isRoot: false } : isInScale(r.midi);
    const black = !r.isDrum && IS_BLACK[pc];
    rowEl.className = `mk-row${r.isDrum ? ' drum-row' : ''}${black ? ' black-key' : ''}${!sc.inScale ? ' out-scale' : ''}${sc.isRoot ? ' in-scale-root' : ''}`;

    const keyLbl = document.createElement('div');
    keyLbl.className = `mk-key-label${r.isDrum ? ' drum' : black ? ' black' : sc.isRoot ? ' root' : ''}`;
    keyLbl.innerHTML = `<span>${r.label}</span>${!r.isDrum && sc.inScale && song.scale !== 'all' ? '<span class="mk-scale-dot"></span>' : ''}`;
    keyLbl.addEventListener('click', () => {
      audio.playStudioNote(r.midi, r.isDrum ? 0.16 : 0.32, {
        wave: VOICE_MAP[tr.voice] || 'triangle',
        voice: tr.voice,
        vel: tr.volume ?? 0.8,
        isDrum: r.isDrum,
      });
    });

    const cellsWrap = document.createElement('div');
    cellsWrap.className = 'mk-row-cells';

    for (let s = 0; s < totalSteps; s++) {
      const bg = document.createElement('div');
      const isBar = s % spb === 0;
      const isBeat = s % STEPS_PER_BEAT === 0;
      bg.className = `mk-step-bg${isBar ? ' bar-start' : isBeat ? ' beat-start' : ''}`;
      bg.addEventListener('click', () => {
        pushUndo();
        const existingIdx = tr.notes.findIndex((n) => n.midi === r.midi && s >= n.step && s < n.step + (n.len || 1));
        if (existingIdx !== -1) {
          tr.notes.splice(existingIdx, 1);
        } else {
          const defaultLen = tr.isDrum ? 1 : 2;
          const clampedLen = Math.min(defaultLen, totalSteps - s);
          tr.notes.push({ midi: r.midi, step: s, len: clampedLen, vel: 0.85 });
          audio.playStudioNote(r.midi, r.isDrum ? 0.16 : (clampedLen * stepDurationSec()), {
            wave: VOICE_MAP[tr.voice] || 'triangle',
            voice: tr.voice,
            vel: tr.volume ?? 0.8,
            isDrum: r.isDrum,
          });
        }
        renderTracks();
        renderGrid();
      });
      cellsWrap.append(bg);
    }

    // Placed notes
    for (const n of byMidi.get(r.midi) || []) {
      if (n.step >= totalSteps) continue;
      const len = Math.max(1, Math.min(n.len || 1, totalSteps - n.step));
      const noteEl = document.createElement('div');
      noteEl.className = `mk-note${r.isDrum ? ' drum' : ''}`;
      noteEl.style.left = `${n.step * STEP_PX + 1}px`;
      noteEl.style.width = `${len * STEP_PX - 2}px`;
      noteEl.style.background = tr.color || meta.color;
      noteEl.title = r.isDrum ? r.label : `${r.label} (Länge: ${len}/16)`;

      const removeNote = () => {
        pushUndo();
        const i = tr.notes.indexOf(n);
        if (i !== -1) tr.notes.splice(i, 1);
        renderTracks();
        renderGrid();
      };
      noteEl.addEventListener('click', (e) => {
        if (e.target.classList.contains('mk-note-handle')) return;
        e.stopPropagation();
        removeNote();
      });
      noteEl.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        removeNote();
      });

      if (!r.isDrum) {
        const handle = document.createElement('div');
        handle.className = 'mk-note-handle';
        handle.title = 'Ziehen, um Note zu verlängern/kürzen';
        handle.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          e.preventDefault();
          const startX = e.clientX;
          const origLen = n.len || 1;
          pushUndo();
          const onMove = (ev) => {
            const deltaSteps = Math.round((ev.clientX - startX) / STEP_PX);
            n.len = Math.max(1, Math.min(totalSteps - n.step, origLen + deltaSteps));
            noteEl.style.width = `${n.len * STEP_PX - 2}px`;
          };
          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            renderGrid();
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });
        noteEl.append(handle);
      }
      cellsWrap.append(noteEl);
    }

    rowEl.append(keyLbl, cellsWrap);
    gridInnerEl.append(rowEl);
  }

  // Playhead line
  const ph = document.createElement('div');
  ph.className = 'mk-playhead';
  ph.id = 'mkPlayhead';
  gridInnerEl.append(ph);
}

function renderPiano() {
  const maxBase = Math.max(1, 9 - liveOctaveCount);
  liveOctave = Math.max(1, Math.min(maxBase, liveOctave));
  const endOct = liveOctave + liveOctaveCount - 1;
  octLabelEl.textContent = `O${liveOctave}–O${endOct}`;
  if (octCountEl) octCountEl.value = String(liveOctaveCount);
  if (octCountValEl) octCountValEl.textContent = `${liveOctaveCount} Okt.`;
  const tabKeysEl = $('mkTabKeys');
  if (tabKeysEl) tabKeysEl.textContent = `🎹 Live-Klaviatur (${liveOctaveCount} Okt.)`;
  pianoEl.setAttribute('aria-label', `${liveOctaveCount}-Oktaven-Bildschirmklavier`);
  const octDownBtn = $('mkOctDown');
  const octUpBtn = $('mkOctUp');
  if (octDownBtn) octDownBtn.disabled = liveOctave <= 1;
  if (octUpBtn) octUpBtn.disabled = liveOctave >= maxBase;

  pianoEl.innerHTML = '';
  pianoKeyEls = new Map();
  activePlayNoteEls.clear();

  const totalWhite = liveOctaveCount * 7;
  pianoEl.style.setProperty('--mk-white-keys', String(totalWhite));
  pianoEl.classList.toggle('is-dense', liveOctaveCount >= 6);
  const whiteOffsets = [0, 2, 4, 5, 7, 9, 11];
  const blackOffsets = [1, 3, 6, 8, 10];
  const kbdOct = getKbdOctave(); // PC keys A..K sit right in the middle octave!
  let whiteIdx = 0;

  for (let oct = liveOctave; oct < liveOctave + liveOctaveCount; oct++) {
    for (const off of whiteOffsets) {
      const midi = (oct + 1) * 12 + off;
      const sc = isInScale(midi);
      const isC = off === 0;
      const kbdMatch = oct === kbdOct ? KEYBOARD_MAP.find((k) => !k.black && k.off === off) : null;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `mk-pkey-white${sc.inScale && song.scale !== 'all' ? ' in-scale' : ''}`;
      el.dataset.midi = String(midi);
      const label = isC ? `C${oct}` : '';
      el.innerHTML = `${label ? `<span>${label}</span>` : ''}${kbdMatch ? `<small style="opacity:.52">${kbdMatch.label}</small>` : ''}`;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { el.setPointerCapture?.(e.pointerId); } catch {}
        pressLiveKey(`ptr:${e.pointerId}:${midi}`, midi, el);
      });
      const relWhite = (e) => releaseLiveKey(`ptr:${e.pointerId}:${midi}`);
      el.addEventListener('pointerup', relWhite);
      el.addEventListener('pointercancel', relWhite);
      pianoEl.append(el);
      pianoKeyEls.set(midi, el);

      // Attach sharp/black key on boundary after this white key
      if (blackOffsets.includes(off + 1)) {
        const bm = midi + 1;
        const bKbd = oct === kbdOct ? KEYBOARD_MAP.find((k) => k.black && k.off === off + 1) : null;
        const bEl = document.createElement('button');
        bEl.type = 'button';
        bEl.className = 'mk-pkey-black';
        bEl.dataset.midi = String(bm);
        bEl.style.left = `${((whiteIdx + 1) / totalWhite) * 100}%`;
        bEl.textContent = bKbd ? bKbd.label : '';
        bEl.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          try { bEl.setPointerCapture?.(e.pointerId); } catch {}
          pressLiveKey(`ptr:${e.pointerId}:${bm}`, bm, bEl);
        });
        const relBlack = (e) => releaseLiveKey(`ptr:${e.pointerId}:${bm}`);
        bEl.addEventListener('pointerup', relBlack);
        bEl.addEventListener('pointercancel', relBlack);
        pianoEl.append(bEl);
        pianoKeyEls.set(bm, bEl);
      }
      whiteIdx++;
    }
  }
}

function renderSfxPads() {
  sfxGridEl.innerHTML = '';
  for (const s of SFX_ITEMS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mk-sfx-pad';
    btn.innerHTML = `<span style="font-size:1.25rem">${s.icon}</span><span>${s.label}<small>SFX "${s.id}"</small></span>`;
    btn.title = `Kiki BASIC: SFX "${s.id}"`;
    btn.addEventListener('click', () => {
      audio.playSfx(s.id);
      setStatus(`SFX "${s.id}" abgespielt (in BASIC: SFX "${s.id}").`);
    });
    sfxGridEl.append(btn);
  }
}

function renderAll() {
  renderHeaderAndTransport();
  renderPatterns();
  renderTracks();
  renderArranger();
  renderGrid();
  renderPiano();
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ----------------------------- Live Playing ------------------------------ */

const heldLiveKeys = new Map(); // keyId -> { release, keyEl, midi, recordNote, freeRecEntry, startAudioTime, patSteps }
const sustainPedalHeld = new Set(); // keyIds kept ringing by MIDI sustain pedal (CC 64)
let sustainPedalDown = false;
let freeRecActive = false;
let freeRecStartTime = null; // anchored to first played note (zero dead silence!)
let freeRecNotes = [];       // [{ midi, startSec, durSec, vel }]

function pressLiveKey(keyId, midi, keyEl = null, vel = 0.85) {
  if (heldLiveKeys.has(keyId)) {
    // Re-strike if same key was only being held by the sustain pedal
    if (sustainPedalHeld.has(keyId)) {
      sustainPedalHeld.delete(keyId);
      releaseLiveKey(keyId, true);
    } else {
      return;
    }
  }
  const tr = getActiveTrack();
  const isDrum = Boolean(tr?.isDrum);
  const voice = tr?.voice || 'piano';
  const wave = VOICE_MAP[voice] || 'triangle';
  const safeVel = Math.max(0.12, Math.min(1, Number(vel) || 0.85));
  const release = audio.startLiveNote(midi, { wave, voice, vel: safeVel, isDrum });

  if (keyEl) keyEl.classList.add('active');

  let recordNote = null;
  let freeRecEntry = null;
  let patSteps = 16;
  const startAudioTime = audio.getAudioTime();

  // Mode A: Pattern-grid recording when playing + Rec active
  if (isRecording && isPlaying && tr) {
    const pat = getActivePattern();
    if (pat) {
      patSteps = patternSteps(pat);
      const curStep = getCurrentGlobalStep();
      const localStep = Math.round(curStep) % patSteps;
      const exists = tr.notes.some((n) => n.midi === midi && n.step === localStep);
      if (!exists) {
        pushUndo();
        recordNote = { midi, step: localStep, len: isDrum ? 1 : 2, vel: safeVel };
        tr.notes.push(recordNote);
        renderTracks();
        renderGrid();
        setStatus(`Aufgenommen: ${isDrum ? 'Drum' : formatMidiNote(midi)} auf Schritt ${localStep + 1}`);
      }
    }
  } else if (freeRecActive) {
    // Mode B: Free-play unquantized MIDI recording (no Play needed!)
    if (freeRecStartTime === null) freeRecStartTime = startAudioTime;
    freeRecEntry = { midi, startSec: Math.max(0, startAudioTime - freeRecStartTime), durSec: 0.25, vel: safeVel, _t0: startAudioTime };
    freeRecNotes.push(freeRecEntry);
    setStatus(`● Aufnahme läuft… ${freeRecNotes.length} Note${freeRecNotes.length === 1 ? '' : 'n'} gespielt (Rec beendet)`);
  }

  heldLiveKeys.set(keyId, { release, keyEl, midi, recordNote, freeRecEntry, startAudioTime, patSteps, isDrum });
}

function releaseLiveKey(keyId, ignorePedal = false) {
  const entry = heldLiveKeys.get(keyId);
  if (!entry) return;
  if (!ignorePedal && sustainPedalDown && !entry.isDrum) {
    sustainPedalHeld.add(keyId);
    if (entry.keyEl) entry.keyEl.classList.remove('active');
    return;
  }
  sustainPedalHeld.delete(keyId);
  heldLiveKeys.delete(keyId);
  try { entry.release?.(); } catch {}
  if (entry.keyEl) entry.keyEl.classList.remove('active');

  const heldSec = Math.max(0.05, audio.getAudioTime() - entry.startAudioTime);
  if (entry.freeRecEntry) {
    entry.freeRecEntry.durSec = Math.min(8, heldSec);
    delete entry.freeRecEntry._t0;
  }
  // Stretch recorded pattern note length to match how long the key was actually held!
  if (entry.recordNote && !entry.isDrum) {
    const heldSteps = Math.max(1, Math.round(heldSec / stepDurationSec()));
    const maxLen = Math.max(1, entry.patSteps - entry.recordNote.step);
    const newLen = Math.min(maxLen, heldSteps);
    if (newLen !== entry.recordNote.len) {
      entry.recordNote.len = newLen;
      renderGrid();
    }
  }
}

function releaseAllLiveKeys() {
  sustainPedalDown = false;
  sustainPedalHeld.clear();
  for (const keyId of [...heldLiveKeys.keys()]) releaseLiveKey(keyId, true);
}

function finalizeFreeMidiRecording() {
  freeRecActive = false;
  if (!freeRecNotes.length) {
    setStatus('Aufnahme beendet (keine Noten gespielt).');
    return;
  }
  // Close any still-held notes
  const now = audio.getAudioTime();
  for (const n of freeRecNotes) {
    if (n._t0 !== undefined) {
      n.durSec = Math.max(0.08, Math.min(8, now - n._t0));
      delete n._t0;
    }
  }
  const tr = getActiveTrack();
  const voice = tr?.isDrum ? 'drums' : (tr?.voice || 'piano');
  const bpm = Math.max(5, Math.min(240, song.bpm || 120));
  const beatSec = 60 / bpm;
  const bytes = encodeMidi({
    bpm,
    timeSigNum: song.timeSig || 4,
    timeSigDen: 4,
    tracks: [{
      name: tr?.name || 'Klavier',
      voice,
      isDrum: Boolean(tr?.isDrum),
      volume: 0.9,
      notes: freeRecNotes.map((n) => ({
        midi: n.midi,
        startBeat: n.startSec / beatSec,
        durBeat: Math.max(0.1, n.durSec / beatSec),
        vel: n.vel,
      })),
    }],
  });
  const count = freeRecNotes.length;
  freeRecNotes = [];
  freeRecStartTime = null;
  const d = new Date();
  const stamp = `${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  const fname = `Aufnahme_${stamp}.mid`;
  try {
    importMidiBytes(bytes, fname);
    setStatus(`✓ Aufnahme gespeichert (${count} Noten)! Drücke Play, oder Speichern / ⬇ .mid.`);
  } catch (err) {
    setStatus('Aufnahme konnte nicht verarbeitet werden: ' + err.message, true);
  }
}

const webMidi = createWebMidiInput({
  onNoteOn: (midi, vel) => {
    // Auto-shift octave visually only if needed? No, just highlight when in range!
    const el = pianoKeyEls.get(midi) || null;
    pressLiveKey(`midi:${midi}`, midi, el, vel);
  },
  onNoteOff: (midi) => {
    releaseLiveKey(`midi:${midi}`);
  },
  onSustain: (down) => {
    sustainPedalDown = Boolean(down);
    if (!sustainPedalDown) {
      for (const keyId of [...sustainPedalHeld]) releaseLiveKey(keyId, true);
    }
  },
  onStateChange: (names) => {
    if (!midiConnectBtn) return;
    const hasDev = names.length > 0;
    midiConnectBtn.setAttribute('aria-pressed', String(webMidi.isConnected() && hasDev));
    midiConnectBtn.classList.toggle('midi-connected', hasDev);
    midiConnectBtn.textContent = hasDev ? `🎹 MIDI ✓` : '🎹 MIDI';
    midiConnectBtn.title = hasDev
      ? `Verbunden: ${names.join(', ')} (Klick zum Trennen)`
      : 'USB/Bluetooth MIDI-Keyboard verbinden (Chrome/Edge)';
    if (hasDev) setStatus(`🎹 MIDI-Keyboard verbunden: ${names.join(', ')} – einfach losspielen!`);
  },
});

/* -------------------------- Lookahead Scheduler -------------------------- */

function stepDurationSec() {
  return 60 / Math.max(5, Math.min(240, song.bpm || 120)) / STEPS_PER_BEAT;
}

function buildTimeline() {
  timelineSegments = [];
  let cursor = 0;
  if (playMode === 'pattern') {
    const p = getActivePattern();
    if (p) {
      const steps = patternSteps(p);
      timelineSegments.push({ arrIndex: selectedArrIndex, patternId: p.id, startStep: 0, steps });
      cursor = steps;
    }
  } else {
    song.arrangement.forEach((patId, arrIndex) => {
      const p = song.patterns.find((x) => x.id === patId);
      if (!p) return;
      const steps = patternSteps(p);
      timelineSegments.push({ arrIndex, patternId: p.id, startStep: cursor, steps });
      cursor += steps;
    });
  }
  totalTimelineSteps = Math.max(1, cursor);
}

function getCurrentGlobalStep() {
  if (!isPlaying) return 0;
  const elapsed = Math.max(0, audio.getAudioTime() - playStartAudioTime);
  const raw = elapsed / stepDurationSec();
  return loopEnabled ? (raw % totalTimelineSteps) : Math.min(totalTimelineSteps, raw);
}

function scheduleStepAt(globalStep, whenAudioTime) {
  const seg = timelineSegments.find((s) => globalStep >= s.startStep && globalStep < s.startStep + s.steps);
  if (!seg) return;
  const pat = song.patterns.find((p) => p.id === seg.patternId);
  if (!pat) return;
  const localStep = globalStep - seg.startStep;
  const hasSolo = pat.tracks.some((t) => t.solo);
  const stepSec = stepDurationSec();

  for (const tr of pat.tracks) {
    if (tr.muted || (hasSolo && !tr.solo)) continue;
    const wave = VOICE_MAP[tr.voice] || 'triangle';
    for (const n of tr.notes) {
      if (n.step === localStep) {
        audio.playStudioNote(n.midi, tr.isDrum ? 0.16 : Math.max(0.08, (n.len || 1) * stepSec * 0.96), {
          wave,
          voice: tr.voice,
          vel: (n.vel ?? 0.82) * (tr.volume ?? 0.8),
          isDrum: tr.isDrum,
          when: whenAudioTime,
        });
      }
    }
  }
}

function schedulerTick() {
  if (!isPlaying) return;
  const now = audio.getAudioTime();
  const stepSec = stepDurationSec();
  const lookAheadSec = 0.14;

  while (true) {
    const stepTime = playStartAudioTime + nextStepToSchedule * stepSec;
    if (stepTime > now + lookAheadSec) break;

    if (nextStepToSchedule >= totalTimelineSteps) {
      if (loopEnabled) {
        playStartAudioTime += totalTimelineSteps * stepSec;
        nextStepToSchedule = 0;
        continue;
      } else {
        stopPlayback();
        setStatus('Fertig abgespielt.');
        return;
      }
    }
    scheduleStepAt(nextStepToSchedule, stepTime);
    nextStepToSchedule++;
  }
}

function getRawTempoScale() {
  if (!rawMidi) return 1;
  return Math.max(0.02, Math.min(6, (song.bpm || rawMidi.bpm || 120) / Math.max(5, rawMidi.bpm || 120)));
}

function getScaledRawMidi() {
  if (!rawMidi) return null;
  const scale = getRawTempoScale();
  const { map, hasSolo } = getActiveMixMap();
  const filtered = [];
  for (const n of rawMidi.parsed.notes) {
    const mix = n.groupKey ? map.get(n.groupKey) : null;
    if (mix) {
      if (mix.muted || (hasSolo && !mix.solo)) continue;
    } else if (hasSolo) {
      continue;
    }
    const volScale = mix ? Math.max(0, Math.min(1.5, mix.volume)) : 1;
    if (volScale <= 0.005) continue;
    const nextVoice = mix ? mix.voice : (n.voice || 'piano');
    const nextDrum = mix ? mix.isDrum : Boolean(n.isDrum);
    const nextProg = (mix && VOICE_TO_PROGRAM[nextVoice] !== undefined) ? VOICE_TO_PROGRAM[nextVoice] : n.program;
    filtered.push({
      ...n,
      voice: nextVoice,
      isDrum: nextDrum,
      program: nextProg,
      color: mix?.color || n.color || '',
      hand: mix?.hand || '',
      startSec: n.startSec / scale,
      durSec: Math.max(0.03, n.durSec / scale),
      vel: Math.max(0.03, Math.min(1, (n.vel ?? 0.8) * volScale)),
    });
  }
  return {
    ...rawMidi.parsed,
    totalSec: Math.max(0.2, (rawMidi.parsed.totalSec || 1) / scale),
    notes: filtered,
  };
}

function rebuildTimelineNotesSec() {
  if (playMode === 'original' && rawMidi?.parsed?.notes?.length) {
    const seq = getScaledRawMidi();
    cachedTimelineNotes = seq.notes.map((n) => {
      const h = n.hand || '';
      const isLH = h === 'left' ? true : h === 'right' ? false : h === 'auto' ? false : ((n.voice === 'bass') || (n.voice === 'piano' && n.midi < 60));
      return {
        midi: n.midi,
        startSec: n.startSec,
        durSec: n.durSec,
        voice: n.voice || 'piano',
        isDrum: Boolean(n.isDrum),
        color: n.color || '',
        hand: h,
        isLeftHand: !n.isDrum && isLH,
      };
    });
    cachedTimelineTotalSec = Math.max(0.2, seq.totalSec || 1);
    return;
  }
  const stepSec = stepDurationSec();
  const list = [];
  for (const seg of timelineSegments) {
    const pat = song.patterns.find((p) => p.id === seg.patternId);
    if (!pat) continue;
    const hasSolo = pat.tracks.some((t) => t.solo);
    for (const tr of pat.tracks) {
      if (tr.muted || (hasSolo && !tr.solo) || tr.isDrum) continue;
      const h = defaultHandForTrack(tr);
      const trCol = tr.color || voiceMeta(tr.voice, tr.isDrum).color;
      for (const n of tr.notes) {
        if (n.step >= seg.steps) continue;
        const isLH = h === 'left' ? true : h === 'right' ? false : h === 'auto' ? false : (tr.voice === 'piano' && n.midi < 60);
        list.push({
          midi: n.midi,
          startSec: (seg.startStep + n.step) * stepSec,
          durSec: Math.max(0.06, (n.len || 1) * stepSec * 0.96),
          voice: tr.voice,
          isDrum: false,
          color: trCol,
          hand: h,
          isLeftHand: isLH,
        });
      }
    }
  }
  cachedTimelineNotes = list;
  cachedTimelineTotalSec = Math.max(0.2, totalTimelineSteps * stepSec);
}

function getCurrentRawCanonSec() {
  if (!rawMidi) return 0;
  if (!isPlaying) return origOffsetSec;
  const scale = Math.max(0.02, Math.min(6, (runningRawBpm || rawMidi.bpm || 120) / Math.max(5, rawMidi.bpm || 120)));
  const scaledTotal = Math.max(0.2, (rawMidi.parsed.totalSec || 1) / scale);
  const elapsed = Math.max(0, audio.getAudioTime() - playStartAudioTime) + (origOffsetSec / scale);
  const period = Math.max(0.2, scaledTotal + (loopEnabled ? 0.04 : 0));
  const scaledPos = loopEnabled ? (elapsed % period) : Math.min(scaledTotal, elapsed);
  return Math.min(rawMidi.parsed.totalSec || 1, scaledPos * scale);
}

function getCurrentVisualTimeSec() {
  if (playMode === 'original' && rawMidi) {
    const scale = getRawTempoScale();
    if (!isPlaying) return origOffsetSec / scale;
    const elapsed = Math.max(0, audio.getAudioTime() - playStartAudioTime) + (origOffsetSec / scale);
    const period = Math.max(0.2, cachedTimelineTotalSec + (loopEnabled ? 0.04 : 0));
    return loopEnabled ? (elapsed % period) : Math.min(cachedTimelineTotalSec, elapsed);
  }
  if (!isPlaying) return pausedStep * stepDurationSec();
  const elapsed = Math.max(0, audio.getAudioTime() - playStartAudioTime);
  const period = Math.max(0.2, cachedTimelineTotalSec);
  return loopEnabled ? (elapsed % period) : Math.min(period, elapsed);
}

function clearPianoHighlights() {
  for (const el of activePlayNoteEls) {
    el.classList.remove('playing-rh', 'playing-lh', 'playing-custom');
    el.style.removeProperty('--key-play-col');
  }
  activePlayNoteEls.clear();
}

function syncPianoHighlights(nowSec) {
  const nextActive = new Map(); // el -> { cls, color }
  for (const n of cachedTimelineNotes) {
    if (n.isDrum) continue;
    if (nowSec >= n.startSec && nowSec < n.startSec + n.durSec) {
      const el = pianoKeyEls.get(n.midi);
      if (!el) continue;
      const cls = n.isLeftHand ? 'playing-lh' : 'playing-rh';
      if (nextActive.get(el)?.cls !== 'playing-rh') {
        nextActive.set(el, { cls, color: n.color || '' });
      }
    }
  }
  for (const el of activePlayNoteEls) {
    if (!nextActive.has(el)) {
      el.classList.remove('playing-rh', 'playing-lh', 'playing-custom');
      el.style.removeProperty('--key-play-col');
    }
  }
  for (const [el, info] of nextActive.entries()) {
    const other = info.cls === 'playing-rh' ? 'playing-lh' : 'playing-rh';
    el.classList.remove(other);
    el.classList.add(info.cls);
    if (info.color) {
      el.style.setProperty('--key-play-col', info.color);
      el.classList.add('playing-custom');
    } else {
      el.classList.remove('playing-custom');
      el.style.removeProperty('--key-play-col');
    }
  }
  activePlayNoteEls = new Set(nextActive.keys());
}

function drawFallingFrame(nowSec) {
  if (editorView !== 'falling' || !fallingCanvasEl) return;
  renderFallingNotesCanvas(fallingCanvasEl, {
    notes: cachedTimelineNotes,
    nowSec,
    totalSec: cachedTimelineTotalSec,
    loop: loopEnabled,
    baseOctave: liveOctave,
    octaveCount: liveOctaveCount,
    lookAheadSec: 2.8,
    bpm: playMode === 'original' && rawMidi ? rawMidi.bpm : song.bpm,
  });
}

function followScroll(scroller, playheadX, instant = false) {
  if (!scroller || scroller.hidden) return;
  const viewW = scroller.clientWidth || 0;
  const maxScroll = Math.max(0, (scroller.scrollWidth || 0) - viewW);
  if (viewW <= 0 || maxScroll <= 0) return;
  // Keep playhead ~28% from left edge so ~72% upcoming notes stay visible to read ahead!
  const desired = Math.max(0, Math.min(maxScroll, playheadX - viewW * 0.28));
  const diff = desired - scroller.scrollLeft;
  if (instant || Math.abs(diff) > viewW * 0.65) {
    scroller.scrollLeft = desired;
  } else if (Math.abs(diff) > 1.5) {
    scroller.scrollLeft += diff * 0.22;
  }
}

function updatePlayheadRaf() {
  if (!isPlaying) return;
  const nowSec = getCurrentVisualTimeSec();
  syncPianoHighlights(nowSec);
  drawFallingFrame(nowSec);
  if (playMode === 'original' && rawMidi) updateOrigSeekUI(getCurrentRawCanonSec());

  if (playMode === 'original' && rawMidi) {
    const gStep = getCurrentRawCanonSec() / (60 / Math.max(40, Math.min(240, rawMidi.bpm || 120)) / STEPS_PER_BEAT);
    const seg = timelineSegments.find((s) => gStep >= s.startStep && gStep < s.startStep + s.steps) || timelineSegments[0];
    if (seg) {
      let partChanged = false;
      arrLaneEl.querySelectorAll('.mk-arr-block').forEach((el) => {
        el.classList.toggle('playing', Number(el.dataset.arrIdx) === seg.arrIndex);
      });
      if (seg.patternId !== lastPlayheadPatId) {
        partChanged = true;
        lastPlayheadPatId = seg.patternId;
        song.activePatternId = seg.patternId;
        const p = getActivePattern();
        if (p && !p.tracks.some((t) => t.id === song.activeTrackId)) song.activeTrackId = p.tracks[0]?.id || null;
        renderPatterns();
        renderTracks();
        if (editorView !== 'falling') renderGrid();
      }
      const localStep = gStep - seg.startStep;
      const ph = $('mkPlayhead');
      if (ph) {
        const px = 68 + localStep * STEP_PX;
        ph.style.display = 'block';
        ph.style.left = `${px}px`;
        followScroll(gridScrollEl, px, partChanged);
      }
      const sph = $('mkScorePlayhead');
      if (sph && scoreMapper) {
        const sx = scoreMapper.stepToX(localStep);
        sph.style.display = 'block';
        sph.setAttribute('x1', String(sx));
        sph.setAttribute('x2', String(sx));
        followScroll(scoreScrollEl, sx, partChanged);
      }
    }
    rafId = requestAnimationFrame(updatePlayheadRaf);
    return;
  }

  const gStep = getCurrentGlobalStep();
  const seg = timelineSegments.find((s) => gStep >= s.startStep && gStep < s.startStep + s.steps) || timelineSegments[0];
  let partChanged = false;

  if (playMode === 'song' && seg) {
    arrLaneEl.querySelectorAll('.mk-arr-block').forEach((el) => {
      el.classList.toggle('playing', Number(el.dataset.arrIdx) === seg.arrIndex);
    });
    if (seg.patternId !== lastPlayheadPatId) {
      partChanged = true;
      lastPlayheadPatId = seg.patternId;
      song.activePatternId = seg.patternId;
      const p = getActivePattern();
      if (p && !p.tracks.some((t) => t.id === song.activeTrackId)) song.activeTrackId = p.tracks[0]?.id || null;
      renderPatterns();
      renderTracks();
      if (editorView !== 'falling') renderGrid();
    }
  }

  const ph = $('mkPlayhead');
  if (ph && seg) {
    const localStep = gStep - seg.startStep;
    const x = 68 + localStep * STEP_PX;
    ph.style.display = 'block';
    ph.style.left = `${x}px`;
    followScroll(gridScrollEl, x, partChanged);
  }
  const sph = $('mkScorePlayhead');
  if (sph && seg && scoreMapper) {
    const localStep = gStep - seg.startStep;
    const sx = scoreMapper.stepToX(localStep);
    sph.style.display = 'block';
    sph.setAttribute('x1', String(sx));
    sph.setAttribute('x2', String(sx));
    followScroll(scoreScrollEl, sx, partChanged);
  }
  rafId = requestAnimationFrame(updatePlayheadRaf);
}

async function startPlayback({ keepPos = true } = {}) {
  if (bpmRestartTimer) { clearTimeout(bpmRestartTimer); bpmRestartTimer = null; }
  audio.stop();
  clearPianoHighlights();
  if (origEndTimer) { clearTimeout(origEndTimer); origEndTimer = null; }
  if (!keepPos) {
    origOffsetSec = 0;
    pausedStep = 0;
  }
  isPaused = false;
  if (playMode === 'original' && rawMidi) {
    buildTimeline();
    const scaledSeq = getScaledRawMidi();
    const scale = getRawTempoScale();
    const scaledOffset = Math.max(0, Math.min((scaledSeq.totalSec || 1) - 0.05, origOffsetSec / scale));
    rebuildTimelineNotesSec();
    isPlaying = true;
    renderHeaderAndTransport();
    setStatus(`♪ Lade Original „${rawMidi.filename}“…`);
    const ok = await audio.playParsedMidi(scaledSeq, { loop: loopEnabled, offsetSec: scaledOffset });
    if (!isPlaying) return;
    if (!ok) {
      stopPlayback(true);
      setStatus('Konnte Original-MIDI nicht abspielen.', true);
      return;
    }
    playStartAudioTime = audio.getAudioTime() + 0.03;
    runningRawBpm = song.bpm || rawMidi.bpm || 120;
    lastPlayheadPatId = song.activePatternId;
    rafId = requestAnimationFrame(updatePlayheadRaf);
    const tempoHint = Math.abs(scale - 1) >= 0.02 ? ` · ${song.bpm} BPM` : '';
    setStatus(`♪ Original „${rawMidi.filename}“ (${rawMidi.parsed.notes.length} Noten${tempoHint})…`);
    if (!loopEnabled) {
      const remSec = Math.max(0.1, (scaledSeq.totalSec || 1) - scaledOffset);
      origEndTimer = setTimeout(() => {
        if (isPlaying) { stopPlayback(true); setStatus('Fertig abgespielt.'); }
      }, Math.round(remSec * 1000) + 150);
    }
    return;
  }
  if (!audio.isPianoSampled?.()) {
    setStatus('🎹 Lade echte Flügel-Samples…');
    audio.preloadPiano?.().then((ok) => {
      if (ok && !isPlaying) setStatus('🎹 Konzertflügel bereit!');
    });
  }
  buildTimeline();
  rebuildTimelineNotesSec();
  if (!totalTimelineSteps) return;
  const startStep = Math.max(0, Math.min(totalTimelineSteps - 1, pausedStep || 0));
  isPlaying = true;
  playStartAudioTime = audio.getAudioTime() + 0.04 - startStep * stepDurationSec();
  nextStepToSchedule = Math.floor(startStep);
  lastPlayheadPatId = song.activePatternId;
  renderHeaderAndTransport();
  schedTimer = setInterval(schedulerTick, 25);
  rafId = requestAnimationFrame(updatePlayheadRaf);
  setStatus(playMode === 'song' ? '♪ Song läuft…' : '♪ Muster läuft…');
}

function pausePlayback() {
  if (!isPlaying) return;
  if (playMode === 'original' && rawMidi) {
    origOffsetSec = getCurrentRawCanonSec();
  } else {
    pausedStep = getCurrentGlobalStep();
  }
  isPaused = true;
  stopPlayback(false);
  setStatus('⏸ Pausiert – Play setzt genau hier fort.');
}

function stopPlayback(resetPos = true) {
  isPlaying = false;
  if (bpmRestartTimer) { clearTimeout(bpmRestartTimer); bpmRestartTimer = null; }
  if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
  if (origEndTimer) { clearTimeout(origEndTimer); origEndTimer = null; }
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  if (resetPos) {
    origOffsetSec = 0;
    pausedStep = 0;
    isPaused = false;
  }
  audio.stop();
  clearPianoHighlights();
  drawFallingFrame(playMode === 'original' ? getCurrentVisualTimeSec() : (pausedStep * stepDurationSec()));
  if (playMode === 'original' && rawMidi) updateOrigSeekUI(origOffsetSec);
  const ph = $('mkPlayhead');
  if (ph) ph.style.display = 'none';
  const sph = $('mkScorePlayhead');
  if (sph) sph.style.display = 'none';
  arrLaneEl.querySelectorAll('.mk-arr-block.playing').forEach((el) => el.classList.remove('playing'));
  renderHeaderAndTransport();
}

/* ---------------------------- MIDI Export/Import ------------------------- */

function buildMidiBytesFromSong() {
  if (playMode === 'original' && rawMidi?.bytes) return rawMidi.bytes;
  const bpm = Math.max(5, Math.min(240, Number(song.bpm) || 120));
  const spb = stepsPerBar();
  const tracksByKey = new Map();
  let beatCursor = 0;

  for (const patId of song.arrangement) {
    const pat = song.patterns.find((p) => p.id === patId);
    if (!pat) continue;
    const hasSolo = pat.tracks.some((t) => t.solo);
    for (const tr of pat.tracks) {
      if (tr.muted || (hasSolo && !tr.solo)) continue;
      if (!tr.notes.length) continue;
      const key = tr.isDrum ? 'drums' : `${tr.voice}:${tr.name}`;
      if (!tracksByKey.has(key)) {
        tracksByKey.set(key, {
          name: tr.name,
          voice: tr.voice,
          isDrum: tr.isDrum,
          volume: tr.volume ?? 0.85,
          notes: [],
        });
      }
      const bucket = tracksByKey.get(key);
      for (const n of tr.notes) {
        bucket.notes.push({
          midi: n.midi,
          startBeat: beatCursor + n.step / STEPS_PER_BEAT,
          durBeat: Math.max(0.125, (n.len || 1) / STEPS_PER_BEAT),
          vel: n.vel ?? 0.82,
        });
      }
    }
    beatCursor += (pat.bars * spb) / STEPS_PER_BEAT;
  }

  return encodeMidi({
    bpm,
    timeSigNum: song.timeSig || 4,
    timeSigDen: 4,
    tracks: [...tracksByKey.values()],
  });
}

function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function importMidiBytes(bytes, filename) {
  const parsed = parseMidi(bytes);
  if (!parsed.notes.length) throw new Error('Diese MIDI-Datei enthält keine Noten.');
  const bpm = Math.max(5, Math.min(240, parsed.bpm || 120));
  const beatSec = 60 / bpm;
  const stepSec = beatSec / STEPS_PER_BEAT;
  const spb = 16; // 4/4
  const maxVisualBars = 32; // keep Piano-Roll/Noten snappy; Original playback plays 100% of MIDI!

  // Detect voices; if solo piano spans both bass & treble registers, auto-split into right/left hands!
  const rawVoices = new Set();
  let pianoLow = 0, pianoHigh = 0;
  for (const n of parsed.notes) {
    const v = n.isDrum ? 'drums' : programToVoice(n.program || 0);
    rawVoices.add(v);
    if (v === 'piano') {
      if (n.midi < 58) pianoLow++;
      else pianoHigh++;
    }
  }
  const splitPianoHands = rawVoices.has('piano') && pianoLow >= 6 && pianoHigh >= 6;

  const trackDefs = [];
  if (splitPianoHands) {
    trackDefs.push({ key: 'piano-rh', voice: 'piano', label: 'Klavier (Rechts)', clef: 'treble' });
    trackDefs.push({ key: 'piano-lh', voice: 'piano', label: 'Klavier (Links)', clef: 'bass', color: '#3b82f6' });
  }
  for (const v of rawVoices) {
    if (v === 'piano' && splitPianoHands) continue;
    trackDefs.push({ key: v, voice: v, label: null, clef: v === 'bass' ? 'bass' : 'treble' });
  }
  if (!trackDefs.length) trackDefs.push({ key: 'piano', voice: 'piano', label: null, clef: 'treble' });
  const cappedDefs = trackDefs.slice(0, 6);

  const maxStep = Math.max(0, ...parsed.notes.map((n) => Math.max(0, Math.round(n.startSec / stepSec))));
  const totalBars = Math.max(1, Math.min(maxVisualBars, Math.ceil((maxStep + 1) / spb)));
  const totalSteps = totalBars * spb;

  // Tag every raw MIDI note with its matching track groupKey so Mute/Solo/Volume work in Original mode too!
  const taggedNotes = parsed.notes.map((n) => {
    const voice = n.isDrum ? 'drums' : programToVoice(n.program || 0);
    const groupKey = (voice === 'piano' && splitPianoHands) ? (n.midi < 58 ? 'piano-lh' : 'piano-rh') : voice;
    return { ...n, groupKey };
  });
  const taggedParsed = { ...parsed, notes: taggedNotes };

  const newClefs = {};
  const tracks = cappedDefs.map((def) => {
    const tr = makeTrack(def.voice, def.label);
    tr.groupKey = def.key;
    if (def.color) tr.color = def.color;
    newClefs[tr.id] = def.clef;
    return tr;
  });
  const byKey = new Map(cappedDefs.map((def, i) => [def.key, tracks[i]]));

  for (const n of taggedNotes) {
    let step = Math.max(0, Math.round(n.startSec / stepSec));
    if (step >= totalSteps) continue;
    const tr = byKey.get(n.groupKey);
    if (!tr) continue;
    const lenSteps = Math.max(1, Math.min(totalSteps - step, Math.round(n.durSec / stepSec)));
    // Avoid crushing adjacent semitone triplet notes onto the same step
    if (!tr.isDrum && step + 1 < totalSteps && tr.notes.some((e) => e.step === step && Math.abs(e.midi - n.midi) === 1)) {
      if (!tr.notes.some((e) => e.step === step + 1 && e.midi === n.midi)) step++;
    }
    const dup = tr.notes.some((e) => e.midi === n.midi && e.step === step);
    if (!dup) tr.notes.push({ midi: n.midi, step, len: lenSteps, vel: Math.max(0.2, Math.min(1, n.vel ?? 0.8)) });
  }

  const singlePat = makePattern(
    String(filename || 'Importiert').replace(/\.midi?$/i, '').replace(/[_-]+/g, ' ').trim() || 'Importiert',
    totalBars,
    tracks
  );
  const patterns = [singlePat];

  pushUndo();
  stopPlayback();
  scoreClefByTrack = { ...scoreClefByTrack, ...newClefs };
  rawMidi = { bytes, parsed: taggedParsed, filename, bpm };
  origOffsetSec = 0;
  playMode = 'original';
  arrangerCollapsed = true;
  song = {
    name: String(filename || 'Importiert').replace(/\.midi?$/i, '').replace(/[_-]+/g, ' ').trim() || 'Importiert',
    bpm,
    timeSig: 4,
    scale: 'all',
    patterns,
    arrangement: patterns.map((p) => p.id),
    activePatternId: patterns[0].id,
    activeTrackId: patterns[0].tracks[0].id,
  };
  selectedArrIndex = 0;
  renderAll();
  setStatus(`✓ „${filename}“ geladen – Original-Modus aktiv (echte Triolen & Timing, ${parsed.notes.length} Noten, ${bpm} BPM).`);
}

/* ------------------------------- Modals ---------------------------------- */

function openModal(id) { const el = $(id); if (el) el.hidden = false; }
function closeModal(id) { const el = $(id); if (el) el.hidden = true; }

function renderTemplateButtons(container, modalId) {
  container.innerHTML = '';
  for (const tpl of TEMPLATES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn small ghost';
    b.style.justifyContent = 'flex-start';
    b.style.textAlign = 'left';
    b.innerHTML = `<div><div>${tpl.label}</div><small class="muted" style="font-weight:500">${tpl.desc}</small></div>`;
    b.addEventListener('click', () => {
      pushUndo();
      stopPlayback();
      rawMidi = null;
      origOffsetSec = 0;
      arrangerCollapsed = false;
      if (playMode === 'original') playMode = 'pattern';
      song = flattenSongToSinglePiece(tpl.create());
      selectedArrIndex = 0;
      closeModal(modalId);
      renderAll();
      setStatus(`Vorlage „${song.name}“ geladen.`);
    });
    container.append(b);
  }
}

async function renderLocalMidiLibrary(filterText = '') {
  const grid = $('mkLocalMidiGrid');
  const countEl = $('mkLocalMidiCount');
  if (!grid) return;
  const q = String(filterText || '').trim().toLowerCase();
  const names = await listMidiFiles();
  if (countEl) countEl.textContent = `(${names.length})`;
  grid.innerHTML = '';
  const visible = q ? names.filter((n) => n.toLowerCase().includes(q)) : names;
  if (!visible.length) {
    grid.innerHTML = `<span class="muted" style="font-size:.78rem;grid-column:1/-1">${names.length ? 'Kein Treffer.' : 'Noch keine eigenen MIDIs gespeichert – klicke oben auf „＋ Mehrere .mid…“, um Lieder privat aus iCloud zu laden.'}</span>`;
    return;
  }
  for (const name of visible) {
    const row = document.createElement('div');
    row.className = 'mk-local-mid-item';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn small ghost';
    b.textContent = `🎵 ${name.replace(/\.midi?$/i, '')}`;
    b.title = `${name} öffnen`;
    b.addEventListener('click', async () => {
      const bytes = await loadMidiFile(name);
      if (!bytes) { setStatus(`Konnte „${name}“ nicht lesen.`, true); return; }
      try {
        importMidiBytes(bytes, name);
        closeModal('mkOpenModal');
      } catch (err) {
        setStatus('MIDI-Import fehlgeschlagen: ' + err.message, true);
      }
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'mk-icon-btn danger';
    del.textContent = '×';
    del.title = `${name} löschen`;
    del.addEventListener('click', async () => {
      await deleteMidiFile(name);
      renderLocalMidiLibrary($('mkMidiSearch')?.value || '');
    });
    row.append(b, del);
    grid.append(row);
  }
}

function filterLibraryGroups(query) {
  const q = String(query || '').trim().toLowerCase();
  document.querySelectorAll('#mkOpenModal .mk-midi-group').forEach((grp) => {
    if (grp.id === 'mkLocalMidiGroup') return;
    let shown = 0;
    grp.querySelectorAll('[data-builtin-mid]').forEach((btn) => {
      const hit = !q || btn.textContent.toLowerCase().includes(q) || (btn.dataset.builtinMid || '').toLowerCase().includes(q);
      btn.hidden = !hit;
      if (hit) shown++;
    });
    grp.hidden = q.length > 0 && shown === 0;
    if (q.length > 0 && shown > 0) grp.open = true;
  });
  renderLocalMidiLibrary(q);
}

async function openLibraryModal() {
  const listEl = $('mkSavedList');
  listEl.innerHTML = '<li class="muted" style="font-size:.82rem">Lade…</li>';
  renderTemplateButtons($('mkOpenTplGrid'), 'mkOpenModal');
  if ($('mkMidiSearch')) $('mkMidiSearch').value = '';
  filterLibraryGroups('');
  openModal('mkOpenModal');
  const projects = await listProjectsDb();
  listEl.innerHTML = '';
  if (!projects.length) {
    listEl.innerHTML = '<li class="muted" style="font-size:.82rem">Noch keine gespeicherten Stücke – klicke oben auf „Speichern“.</li>';
    return;
  }
  for (const p of projects) {
    const li = document.createElement('li');
    li.className = 'mk-saved-row';
    const info = document.createElement('span');
    info.innerHTML = `<strong>${escapeHtml(p.name)}</strong> <small class="muted">· ${p.bpm} BPM · ${p.patterns?.length || 1} Muster</small>`;
    const btns = document.createElement('div');
    btns.className = 'mk-mini-btns';
    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'btn small';
    loadBtn.textContent = 'Öffnen';
    loadBtn.addEventListener('click', () => {
      pushUndo();
      stopPlayback();
      rawMidi = null;
      if (playMode === 'original') playMode = 'pattern';
      song = flattenSongToSinglePiece(deepClone(p));
      if (!song.activePatternId && song.patterns[0]) song.activePatternId = song.patterns[0].id;
      const ap = getActivePattern();
      if (ap && !ap.tracks.some((t) => t.id === song.activeTrackId)) song.activeTrackId = ap.tracks[0]?.id || null;
      selectedArrIndex = 0;
      closeModal('mkOpenModal');
      renderAll();
      setStatus(`„${song.name}“ geöffnet.`);
    });
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'mk-icon-btn danger';
    delBtn.textContent = '🗑';
    delBtn.title = 'Löschen';
    delBtn.addEventListener('click', async () => {
      if (!confirm(`„${p.name}“ wirklich löschen?`)) return;
      await deleteProjectDb(p.name);
      openLibraryModal();
    });
    btns.append(loadBtn, delBtn);
    li.append(info, btns);
    listEl.append(li);
  }
}

function openCodeModal() {
  const midiName = safeMidiName(song.name);
  $('mkMidiCode').textContent = `MUSICVOL 80\nPLAYMIDI "${midiName}", TRUE`;
  const pat = getActivePattern();
  const tr = getActiveTrack();
  if (pat && tr && !tr.isDrum && tr.notes.length) {
    const mml = notesToMml(tr.notes, { bpm: song.bpm, voice: tr.voice, totalSteps: patternSteps(pat) });
    $('mkMmlCode').textContent = `PLAY "${mml}"`;
  } else {
    $('mkMmlCode').textContent = `REM Wähle eine Melodie-Spur mit Noten (z. B. Piano oder Spieluhr).`;
  }
  openModal('mkCodeModal');
}

function openVoicePicker() {
  const box = $('mkVoicePicker');
  box.innerHTML = '';
  for (const vp of VOICE_PRESETS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn small ghost';
    b.style.justifyContent = 'flex-start';
    b.innerHTML = `<span style="font-size:1.15rem">${vp.icon}</span> <span>${vp.label}</span>`;
    b.addEventListener('click', () => {
      const pat = getActivePattern();
      if (!pat) return;
      pushUndo();
      const tr = makeTrack(vp.voice);
      pat.tracks.push(tr);
      song.activeTrackId = tr.id;
      if (!sf2Engine.isReady()) audio.preloadInstrument?.(tr.isDrum ? 'drums' : tr.voice);
      closeModal('mkAddTrackModal');
      renderTracks();
      renderGrid();
      renderPiano();
      setStatus(`Spur „${vp.label}“ hinzugefügt.`);
    });
    box.append(b);
  }
  openModal('mkAddTrackModal');
}

/* ------------------------------- Events ---------------------------------- */

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});
document.querySelectorAll('.ide-modal-backdrop').forEach((bd) => {
  bd.addEventListener('click', (e) => { if (e.target === bd) bd.hidden = true; });
});
document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const txt = $(btn.dataset.copy)?.textContent || '';
    try {
      await navigator.clipboard.writeText(txt);
      setStatus('✓ Code kopiert – in /programmieren einfügen!');
    } catch {
      setStatus('Konnte nicht automatisch kopieren – bitte markieren & kopieren.', true);
    }
  });
});

playBtn.addEventListener('click', () => (isPlaying ? pausePlayback() : startPlayback({ keepPos: true })));
stopBtn.addEventListener('click', () => {
  if (freeRecActive) {
    isRecording = false;
    finalizeFreeMidiRecording();
    renderHeaderAndTransport();
    return;
  }
  stopPlayback(true);
  setStatus('Gestoppt.');
});
midiConnectBtn?.addEventListener('click', async () => {
  if (webMidi.isConnected() && webMidi.getDeviceNames().length > 0) {
    webMidi.disconnect();
    setStatus('MIDI-Keyboard getrennt.');
    return;
  }
  const res = await webMidi.connect();
  if (!res.ok) {
    setStatus(
      res.reason === 'unsupported'
        ? 'Dieser Browser unterstützt Web MIDI leider nicht – nutze Chrome oder Edge auf Mac/PC.'
        : 'MIDI-Zugriff wurde blockiert – bitte in den Browser-Berechtigungen erlauben.',
      true
    );
  } else if (!res.names.length) {
    setStatus('MIDI bereit – schließe jetzt dein USB- oder Bluetooth-Keyboard an!');
  }
});
sf2Btn?.addEventListener('click', () => {
  updateSf2Ui();
  openModal('mkSf2Modal');
});
sf2FileInput?.addEventListener('change', async () => {
  const file = sf2FileInput.files?.[0];
  sf2FileInput.value = '';
  if (!file) return;
  try {
    setStatus(`⏳ Lade SoundFont „${file.name}“ (${formatMb(file.size)})…`);
    const buf = await file.arrayBuffer();
    const ctx = audio.getAudioContext();
    const bus = audio.getMasterBus();
    await sf2Engine.initAndLoad(ctx, bus, file.name, buf);
    await saveSoundFontToDb(file.name, buf);
    updateSf2Ui();
    setStatus(`✓ SoundFont aktiv: ${file.name} – jetzt klingen alle 128 GM-Instrumente echt!`);
  } catch (err) {
    setStatus(`SoundFont konnte nicht geladen werden: ${err.message}`, true);
  }
});
sf2ClearBtn?.addEventListener('click', async () => {
  sf2Engine.unload();
  try { await clearSoundFontFromDb(); } catch {}
  updateSf2Ui();
  preloadPatternTracks();
  setStatus('Zurück auf eingebaute Studio-Samples (9 Instrumente).');
});
sidebarToggleBtn?.addEventListener('click', () => {
  sidebarHidden = !sidebarHidden;
  musikMainEl?.classList.toggle('sidebar-hidden', sidebarHidden);
  sidebarToggleBtn.setAttribute('aria-pressed', String(!sidebarHidden));
  if (editorView === 'falling') {
    requestAnimationFrame(() => drawFallingFrame(getCurrentVisualTimeSec()));
  }
});
arrToggleBtn?.addEventListener('click', () => {
  arrangerCollapsed = !arrangerCollapsed;
  renderArranger();
});
arrAddSelectEl?.addEventListener('change', () => {
  const patId = arrAddSelectEl.value;
  arrAddSelectEl.value = '';
  if (!patId) return;
  const p = song.patterns.find((x) => x.id === patId);
  if (!p) return;
  pushUndo();
  song.arrangement.push(p.id);
  arrangerCollapsed = false;
  renderArranger();
  setStatus(`„${p.name}“ zum Song-Ablauf hinzugefügt.`);
});
origSeekEl?.addEventListener('input', () => {
  if (!rawMidi) return;
  origOffsetSec = Math.max(0, Math.min(rawMidi.parsed.totalSec || 1, Number(origSeekEl.value) || 0));
  updateOrigSeekUI(origOffsetSec);
  const scaledPos = origOffsetSec / getRawTempoScale();
  drawFallingFrame(scaledPos);
  syncPianoHighlights(scaledPos);
});
origSeekEl?.addEventListener('change', () => {
  if (playMode === 'original' && rawMidi && isPlaying) startPlayback({ keepPos: true });
});
loopBtn.addEventListener('click', () => { loopEnabled = !loopEnabled; renderHeaderAndTransport(); });
recBtn.addEventListener('click', () => {
  isRecording = !isRecording;
  if (isRecording) {
    if (!isPlaying) {
      freeRecActive = true;
      freeRecStartTime = null;
      freeRecNotes = [];
      setStatus('● Freie Aufnahme aktiv – spiel einfach auf deinem MIDI-Keyboard oder der Klaviatur! (Nochmal Rec beendet)');
    } else {
      freeRecActive = false;
      setStatus('● Aufnahme ins Muster läuft – spiele jetzt im Takt!');
    }
  } else if (freeRecActive) {
    finalizeFreeMidiRecording();
  } else {
    setStatus('Aufnahme beendet.');
  }
  renderHeaderAndTransport();
});
modePatternBtn.addEventListener('click', () => {
  if (playMode === 'pattern') return;
  const wasPlaying = isPlaying;
  const prevStep = wasPlaying
    ? (playMode === 'original' && rawMidi
      ? getCurrentRawCanonSec() / (60 / Math.max(40, Math.min(240, rawMidi.bpm || 120)) / STEPS_PER_BEAT)
      : getCurrentGlobalStep())
    : pausedStep;
  const pat = getActivePattern();
  const patLen = pat ? patternSteps(pat) : 16;
  pausedStep = Math.floor(prevStep) % Math.max(1, patLen);
  playMode = 'pattern';
  renderHeaderAndTransport();
  renderArranger();
  if (wasPlaying) startPlayback({ keepPos: true });
  else if (editorView === 'falling') { buildTimeline(); rebuildTimelineNotesSec(); drawFallingFrame(pausedStep * stepDurationSec()); }
});
modeSongBtn.addEventListener('click', () => {
  if (playMode === 'song') return;
  const wasPlaying = isPlaying;
  if (playMode === 'original' && rawMidi) {
    const canonSec = wasPlaying ? getCurrentRawCanonSec() : origOffsetSec;
    pausedStep = Math.max(0, Math.round(canonSec / (60 / Math.max(40, Math.min(240, rawMidi.bpm || 120)) / STEPS_PER_BEAT)));
  } else if (wasPlaying) {
    const seg = timelineSegments.find((s) => s.patternId === song.activePatternId);
    pausedStep = (seg ? seg.startStep : 0) + Math.floor(getCurrentGlobalStep() % Math.max(1, seg ? seg.steps : 16));
  }
  playMode = 'song';
  renderHeaderAndTransport();
  renderArranger();
  if (wasPlaying) startPlayback({ keepPos: true });
  else if (editorView === 'falling') { buildTimeline(); rebuildTimelineNotesSec(); drawFallingFrame(pausedStep * stepDurationSec()); }
});
modeOriginalBtn?.addEventListener('click', () => {
  if (!rawMidi || playMode === 'original') return;
  const wasPlaying = isPlaying;
  const step = wasPlaying ? getCurrentGlobalStep() : pausedStep;
  origOffsetSec = Math.min(rawMidi.parsed.totalSec || 1, step * (60 / Math.max(40, Math.min(240, rawMidi.bpm || 120)) / STEPS_PER_BEAT));
  playMode = 'original';
  renderHeaderAndTransport();
  renderArranger();
  if (wasPlaying) startPlayback({ keepPos: true });
  else if (editorView === 'falling') { buildTimeline(); rebuildTimelineNotesSec(); drawFallingFrame(origOffsetSec / getRawTempoScale()); }
});

const applyBpm = (val, immediate = false) => {
  const n = Math.max(5, Math.min(240, Math.round(Number(val) || 120)));
  if (n === song.bpm) return;

  if (playMode === 'original' && rawMidi) {
    // Capture current musical position using runningRawBpm (exact even across rapid slider drags!)
    if (isPlaying) {
      origOffsetSec = getCurrentRawCanonSec();
      playStartAudioTime = audio.getAudioTime();
    }
    song.bpm = n;
    bpmRange.value = String(n);
    bpmNum.value = String(n);
    rebuildTimelineNotesSec();
    if (isPlaying) {
      if (bpmRestartTimer) clearTimeout(bpmRestartTimer);
      if (immediate) {
        startPlayback({ keepPos: true });
      } else {
        bpmRestartTimer = setTimeout(() => {
          if (isPlaying && playMode === 'original') startPlayback({ keepPos: true });
        }, 90);
      }
    } else if (editorView === 'falling') {
      drawFallingFrame(origOffsetSec / getRawTempoScale());
    }
    return;
  }

  // Muster / Song mode: seamless live BPM update with ZERO restart & ZERO jump!
  const curStep = isPlaying ? getCurrentGlobalStep() : pausedStep;
  song.bpm = n;
  bpmRange.value = String(n);
  bpmNum.value = String(n);
  const newStepSec = stepDurationSec();
  if (isPlaying) {
    playStartAudioTime = audio.getAudioTime() - curStep * newStepSec;
    nextStepToSchedule = Math.max(nextStepToSchedule, Math.floor(curStep));
  }
  rebuildTimelineNotesSec();
  if (!isPlaying && editorView === 'falling') drawFallingFrame(curStep * newStepSec);
};
bpmRange.addEventListener('input', () => applyBpm(bpmRange.value, false));
bpmRange.addEventListener('change', () => applyBpm(bpmRange.value, true));
bpmNum.addEventListener('change', () => applyBpm(bpmNum.value, true));

timeSigSel.addEventListener('change', () => {
  pushUndo();
  stopPlayback();
  song.timeSig = Number(timeSigSel.value) === 3 ? 3 : 4;
  renderGrid();
});
scaleSel.addEventListener('change', () => {
  song.scale = scaleSel.value;
  renderGrid();
  renderPiano();
});
volRange.addEventListener('input', () => audio.setVolume(Number(volRange.value)));

$('mkUndo').addEventListener('click', undo);
$('mkRedo').addEventListener('click', redo);

$('mkPatAdd').addEventListener('click', () => {
  pushUndo();
  const cur = getActivePattern();
  const newTracks = (cur?.tracks || [makeTrack('piano'), makeTrack('drums')]).map((t) => ({
    ...deepClone(t),
    id: uid('tr'),
    notes: [],
  }));
  const p = makePattern(`Muster ${song.patterns.length + 1}`, cur?.bars || 2, newTracks);
  song.patterns.push(p);
  song.activePatternId = p.id;
  song.activeTrackId = p.tracks[0]?.id || null;
  renderAll();
});

$('mkPatDup').addEventListener('click', () => {
  const cur = getActivePattern();
  if (!cur) return;
  pushUndo();
  const copy = deepClone(cur);
  copy.id = uid('pat');
  copy.name = `${cur.name} 2`.slice(0, 24);
  copy.tracks.forEach((t) => { t.id = uid('tr'); });
  song.patterns.push(copy);
  song.activePatternId = copy.id;
  song.activeTrackId = copy.tracks[0]?.id || null;
  renderAll();
});

$('mkPatDel').addEventListener('click', () => {
  if (song.patterns.length <= 1) { setStatus('Mindestens ein Muster muss bleiben.', true); return; }
  const cur = getActivePattern();
  if (!cur) return;
  pushUndo();
  song.patterns = song.patterns.filter((p) => p.id !== cur.id);
  song.arrangement = song.arrangement.filter((id) => id !== cur.id);
  song.activePatternId = song.patterns[0].id;
  song.activeTrackId = song.patterns[0].tracks[0]?.id || null;
  renderAll();
});

patNameInput.addEventListener('input', () => {
  const cur = getActivePattern();
  if (!cur) return;
  cur.name = patNameInput.value || 'Muster';
  renderPatterns();
  renderArranger();
});
patBarsSel.addEventListener('change', () => {
  const cur = getActivePattern();
  if (!cur) return;
  pushUndo();
  cur.bars = Math.max(1, Math.min(64, Number(patBarsSel.value) || 4));
  const maxSteps = patternSteps(cur);
  for (const t of cur.tracks) t.notes = t.notes.filter((n) => n.step < maxSteps);
  renderPatterns();
  renderGrid();
});

$('mkTrackAdd').addEventListener('click', openVoicePicker);
viewRollBtn.addEventListener('click', () => {
  editorView = 'pianoroll';
  renderGrid();
});
viewScoreBtn.addEventListener('click', () => {
  editorView = 'score';
  renderGrid();
});
viewFallBtn?.addEventListener('click', () => {
  editorView = 'falling';
  buildTimeline();
  renderGrid();
});
document.querySelectorAll('[data-nlen]').forEach((btn) => {
  btn.addEventListener('click', () => {
    scoreNoteLen = Number(btn.dataset.nlen) || 4;
    scoreErase = false;
    renderGrid();
  });
});
scoreSharpBtn.addEventListener('click', () => {
  scoreSharp = !scoreSharp;
  scoreErase = false;
  renderGrid();
});
scoreEraseBtn.addEventListener('click', () => {
  scoreErase = !scoreErase;
  renderGrid();
});
scoreClefBtn.addEventListener('click', () => {
  const tr = getActiveTrack();
  if (!tr || tr.isDrum) return;
  const cur = scoreClefByTrack[tr.id] || defaultClefForTrack(tr);
  scoreClefByTrack[tr.id] = cur === 'bass' ? 'treble' : 'bass';
  renderGrid();
});
scoreGrandBtn?.addEventListener('click', () => {
  scoreGrandStaff = !scoreGrandStaff;
  renderGrid();
});
scoreNamesChk.addEventListener('change', () => {
  scoreShowNames = scoreNamesChk.checked;
  renderGrid();
});
printScoreBtn.addEventListener('click', () => {
  const pat = getActivePattern();
  const tr = getActiveTrack();
  if (!pat || !tr) return;
  const isPiano = !tr.isDrum && tr.voice === 'piano';
  const useGrand = Boolean(isPiano && scoreGrandStaff);
  const pair = useGrand ? findPianoPair(pat, tr) : null;
  const clef = scoreClefByTrack[tr.id] || defaultClefForTrack(tr);
  const ok = printSheetMusic({
    songName: song.name,
    pattern: pat,
    track: tr,
    grandStaff: useGrand,
    trebleTrack: pair?.trebleTrack || null,
    bassTrack: pair?.bassTrack || null,
    bpm: song.bpm,
    timeSig: song.timeSig || 4,
    clef,
    showNames: scoreShowNames,
  });
  if (!ok) setStatus('Popup blockiert – bitte Popups erlauben, um zu drucken.', true);
});
$('mkClearTrack').addEventListener('click', () => {
  const tr = getActiveTrack();
  if (!tr || !tr.notes.length) return;
  pushUndo();
  tr.notes = [];
  renderTracks();
  renderGrid();
  setStatus(`Spur „${tr.name}“ geleert.`);
});

// Dock tabs
$('mkTabKeys').addEventListener('click', () => {
  $('mkTabKeys').setAttribute('aria-pressed', 'true');
  $('mkTabSfx').setAttribute('aria-pressed', 'false');
  keysWrapEl.hidden = false;
  sfxGridEl.hidden = true;
});
$('mkTabSfx').addEventListener('click', () => {
  $('mkTabKeys').setAttribute('aria-pressed', 'false');
  $('mkTabSfx').setAttribute('aria-pressed', 'true');
  keysWrapEl.hidden = true;
  sfxGridEl.hidden = false;
});
$('mkOctDown').addEventListener('click', () => {
  releaseAllLiveKeys();
  liveOctave = Math.max(1, liveOctave - 1);
  saveOctavePrefs();
  renderPiano();
  drawFallingFrame(getCurrentVisualTimeSec());
});
$('mkOctUp').addEventListener('click', () => {
  releaseAllLiveKeys();
  const maxBase = Math.max(1, 9 - liveOctaveCount);
  liveOctave = Math.min(maxBase, liveOctave + 1);
  saveOctavePrefs();
  renderPiano();
  drawFallingFrame(getCurrentVisualTimeSec());
});
octCountEl?.addEventListener('input', () => {
  releaseAllLiveKeys();
  liveOctaveCount = Math.max(2, Math.min(8, Number(octCountEl.value) || LIVE_OCTAVE_COUNT));
  const maxBase = Math.max(1, 9 - liveOctaveCount);
  liveOctave = Math.max(1, Math.min(maxBase, liveOctave));
  saveOctavePrefs();
  renderPiano();
  drawFallingFrame(getCurrentVisualTimeSec());
});
window.addEventListener('resize', () => {
  if (editorView === 'falling') drawFallingFrame(getCurrentVisualTimeSec());
});

// Header actions
$('mkNew').addEventListener('click', () => {
  renderTemplateButtons($('mkNewTplGrid'), 'mkNewModal');
  openModal('mkNewModal');
});
$('mkOpen').addEventListener('click', openLibraryModal);
$('mkSave').addEventListener('click', () => {
  $('mkSaveName').value = song.name || 'Mein Lied';
  openModal('mkSaveModal');
});
$('mkSaveConfirm').addEventListener('click', async () => {
  const name = $('mkSaveName').value.trim() || 'Mein Lied';
  song.name = name;
  try {
    await saveProjectDb(deepClone(song));
    if ($('mkSaveAlsoMidi').checked) {
      const midiName = safeMidiName(name);
      const bytes = buildMidiBytesFromSong();
      await saveMidiFile(midiName, bytes);
      setStatus(`✓ Gespeichert! In /programmieren nutzbar: PLAYMIDI "${midiName}", TRUE`);
    } else {
      setStatus(`✓ Projekt „${name}“ gespeichert.`);
    }
    songTitleEl.textContent = song.name;
    closeModal('mkSaveModal');
  } catch (err) {
    setStatus('Speichern fehlgeschlagen: ' + err.message, true);
  }
});

$('mkExportMid').addEventListener('click', () => {
  try {
    const bytes = buildMidiBytesFromSong();
    const fname = safeMidiName(song.name);
    downloadBlob(new Blob([bytes], { type: 'audio/midi' }), fname);
    setStatus(`✓ „${fname}“ heruntergeladen!`);
  } catch (err) {
    setStatus('MIDI-Export fehlgeschlagen: ' + err.message, true);
  }
});

$('mkImportMid').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    importMidiBytes(buf, file.name);
  } catch (err) {
    setStatus('MIDI-Import fehlgeschlagen: ' + err.message, true);
  }
});

$('mkMidiSearch')?.addEventListener('input', (e) => filterLibraryGroups(e.target.value));
$('mkImportManyMid')?.addEventListener('change', async (e) => {
  const files = [...(e.target.files || [])];
  e.target.value = '';
  if (!files.length) return;
  let saved = 0;
  let failed = 0;
  for (const f of files) {
    try {
      const buf = new Uint8Array(await f.arrayBuffer());
      await saveMidiFile(f.name, buf);
      saved++;
    } catch { failed++; }
  }
  await renderLocalMidiLibrary($('mkMidiSearch')?.value || '');
  setStatus(`✓ ${saved} MIDI(s) lokal gespeichert${failed ? ` (${failed} übersprungen)` : ''}.`);
});

document.querySelectorAll('[data-builtin-mid]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const url = btn.dataset.builtinMid;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Datei nicht erreichbar');
      const buf = new Uint8Array(await res.arrayBuffer());
      importMidiBytes(buf, url.split('/').pop());
      closeModal('mkOpenModal');
    } catch (err) {
      setStatus('Konnte MIDI nicht laden: ' + err.message, true);
    }
  });
});

$('mkExportJson').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(song, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `${safeMidiName(song.name).replace(/\.mid$/, '')}.kikimusic.json`);
});
$('mkImportJson').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed?.patterns) || !parsed.patterns.length) throw new Error('Ungültige Projektdatei.');
    pushUndo();
    stopPlayback();
    rawMidi = null;
    if (playMode === 'original') playMode = 'pattern';
    song = flattenSongToSinglePiece(parsed);
    selectedArrIndex = 0;
    closeModal('mkOpenModal');
    renderAll();
    setStatus(`✓ Projekt „${song.name}“ importiert.`);
  } catch (err) {
    setStatus('JSON-Import fehlgeschlagen: ' + err.message, true);
  }
});

$('mkExportCode').addEventListener('click', openCodeModal);
$('mkSaveMidiForBasic').addEventListener('click', async () => {
  try {
    const midiName = safeMidiName(song.name);
    const bytes = buildMidiBytesFromSong();
    await saveMidiFile(midiName, bytes);
    setStatus(`✓ „${midiName}“ in Kiki gespeichert – läuft sofort mit PLAYMIDI!`);
  } catch (err) {
    setStatus('Fehler: ' + err.message, true);
  }
});
$('mkTestMml').addEventListener('click', () => {
  const txt = $('mkMmlCode').textContent || '';
  const m = txt.match(/PLAY\s+"([^"]+)"/);
  if (m) {
    stopPlayback();
    audio.playMml(m[1], false);
    setStatus('♪ Spiele MML-Vorschau…');
  }
});

// Drag & Drop .mid directly onto the grid
gridScrollEl.addEventListener('dragover', (e) => { e.preventDefault(); });
gridScrollEl.addEventListener('drop', async (e) => {
  e.preventDefault();
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  if (/\.midi?$/i.test(file.name)) {
    try {
      importMidiBytes(new Uint8Array(await file.arrayBuffer()), file.name);
    } catch (err) {
      setStatus('MIDI-Import fehlgeschlagen: ' + err.message, true);
    }
  }
});

// Keyboard shortcuts & live piano keys
window.addEventListener('keydown', (e) => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    isPlaying ? pausePlayback() : startPlayback({ keepPos: true });
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    e.shiftKey ? redo() : undo();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    redo();
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  const keyLow = String(e.key || '').toLowerCase();
  const hit = KEYBOARD_MAP.find((k) => k.key === keyLow || (k.code && e.code === k.code));
  if (hit) {
    // PC keys A..K (QWERTZ: W,E,T,Z,U) play the middle octave of the visible keyboard
    const midi = (getKbdOctave() + 1) * 12 + hit.off;
    const keyEl = pianoKeyEls.get(midi) || pianoEl.querySelector(`[data-midi="${midi}"]`);
    pressLiveKey(`kbd:${hit.key}`, midi, keyEl);
  }
});

window.addEventListener('keyup', (e) => {
  const keyLow = String(e.key || '').toLowerCase();
  const hit = KEYBOARD_MAP.find((k) => k.key === keyLow || (k.code && e.code === k.code));
  releaseLiveKey(`kbd:${hit ? hit.key : keyLow}`);
});
window.addEventListener('blur', releaseAllLiveKeys);

renderSfxPads();
renderAll();
updateSf2Ui();
// On first user gesture: restore saved SoundFont (.sf2) if present, else preload pattern studio samples
window.addEventListener('pointerdown', () => {
  tryRestoreSavedSoundFont();
  if (!audio.isPianoSampled?.()) audio.preloadPiano?.();
  preloadPatternTracks();
}, { once: true });

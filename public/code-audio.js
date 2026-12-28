/* Kiki Audio Engine: Web Audio synthesizer, BASIC MML (PLAY/TONE) & Standard MIDI (.mid) parser */

const MIDI_STORE_KEY = 'ks_basic_midis';
const DB_NAME = 'kiki_audio_db';
const DB_STORE = 'midis';

const NOTE_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };

export const VOICE_MAP = {
  piano: 'triangle',
  guitar: 'triangle',
  flute: 'sine',
  trumpet: 'sawtooth',
  bell: 'sine',
  spieluhr: 'sine',
  synth: 'sawtooth',
  retro: 'square',
  chiptune: 'square',
  organ: 'triangle',
  bass: 'triangle',
  strings: 'sawtooth',
};

export const VOICE_TO_PROGRAM = {
  piano: 0,
  bell: 10,
  spieluhr: 10,
  organ: 19,
  guitar: 24,
  bass: 33,
  strings: 48,
  trumpet: 56,
  flute: 73,
  synth: 81,
  retro: 80,
  chiptune: 80,
};

export const PIANO_SAMPLES = [
  { midi: 36, file: 'C2.mp3' },  { midi: 39, file: 'Ds2.mp3' },
  { midi: 42, file: 'Fs2.mp3' }, { midi: 45, file: 'A2.mp3' },
  { midi: 48, file: 'C3.mp3' },  { midi: 51, file: 'Ds3.mp3' },
  { midi: 54, file: 'Fs3.mp3' }, { midi: 57, file: 'A3.mp3' },
  { midi: 60, file: 'C4.mp3' },  { midi: 63, file: 'Ds4.mp3' },
  { midi: 66, file: 'Fs4.mp3' }, { midi: 69, file: 'A4.mp3' },
  { midi: 72, file: 'C5.mp3' },  { midi: 75, file: 'Ds5.mp3' },
  { midi: 78, file: 'Fs5.mp3' }, { midi: 81, file: 'A5.mp3' },
  { midi: 84, file: 'C6.mp3' },  { midi: 87, file: 'Ds6.mp3' },
  { midi: 90, file: 'Fs6.mp3' }, { midi: 93, file: 'A6.mp3' },
];

export const INSTRUMENT_SAMPLES = {
  piano: PIANO_SAMPLES,
  guitar: [
    { midi: 38, file: 'D2.mp3' },  { midi: 41, file: 'F2.mp3' },
    { midi: 44, file: 'Gs2.mp3' }, { midi: 47, file: 'B2.mp3' },
    { midi: 50, file: 'D3.mp3' },  { midi: 53, file: 'F3.mp3' },
    { midi: 56, file: 'Gs3.mp3' }, { midi: 59, file: 'B3.mp3' },
    { midi: 62, file: 'D4.mp3' },  { midi: 65, file: 'F4.mp3' },
    { midi: 68, file: 'Gs4.mp3' }, { midi: 71, file: 'B4.mp3' },
    { midi: 74, file: 'D5.mp3' },
  ],
  strings: [
    { midi: 36, file: 'cello_C2.mp3' }, { midi: 40, file: 'cello_E2.mp3' },
    { midi: 44, file: 'cello_Gs2.mp3' }, { midi: 48, file: 'cello_C3.mp3' },
    { midi: 52, file: 'cello_E3.mp3' }, { midi: 55, file: 'cello_G3.mp3' },
    { midi: 57, file: 'vln_A3.mp3' },   { midi: 60, file: 'vln_C4.mp3' },
    { midi: 64, file: 'vln_E4.mp3' },   { midi: 67, file: 'vln_G4.mp3' },
    { midi: 69, file: 'vln_A4.mp3' },   { midi: 72, file: 'vln_C5.mp3' },
    { midi: 76, file: 'vln_E5.mp3' },   { midi: 79, file: 'vln_G5.mp3' },
    { midi: 84, file: 'vln_C6.mp3' },
  ],
  organ: [
    { midi: 36, file: 'C2.mp3' },  { midi: 39, file: 'Ds2.mp3' },
    { midi: 42, file: 'Fs2.mp3' }, { midi: 45, file: 'A2.mp3' },
    { midi: 48, file: 'C3.mp3' },  { midi: 51, file: 'Ds3.mp3' },
    { midi: 54, file: 'Fs3.mp3' }, { midi: 57, file: 'A3.mp3' },
    { midi: 60, file: 'C4.mp3' },  { midi: 63, file: 'Ds4.mp3' },
    { midi: 66, file: 'Fs4.mp3' }, { midi: 69, file: 'A4.mp3' },
    { midi: 72, file: 'C5.mp3' },  { midi: 75, file: 'Ds5.mp3' },
    { midi: 78, file: 'Fs5.mp3' }, { midi: 81, file: 'A5.mp3' },
    { midi: 84, file: 'C6.mp3' },
  ],
  flute: [
    { midi: 60, file: 'C4.mp3' }, { midi: 64, file: 'E4.mp3' },
    { midi: 69, file: 'A4.mp3' }, { midi: 72, file: 'C5.mp3' },
    { midi: 76, file: 'E5.mp3' }, { midi: 81, file: 'A5.mp3' },
    { midi: 84, file: 'C6.mp3' }, { midi: 88, file: 'E6.mp3' },
    { midi: 93, file: 'A6.mp3' }, { midi: 96, file: 'C7.mp3' },
  ],
  trumpet: [
    { midi: 53, file: 'F3.mp3' },  { midi: 57, file: 'A3.mp3' },
    { midi: 60, file: 'C4.mp3' },  { midi: 63, file: 'Ds4.mp3' },
    { midi: 65, file: 'F4.mp3' },  { midi: 67, file: 'G4.mp3' },
    { midi: 70, file: 'As4.mp3' }, { midi: 74, file: 'D5.mp3' },
    { midi: 77, file: 'F5.mp3' },  { midi: 81, file: 'A5.mp3' },
    { midi: 84, file: 'C6.mp3' },
  ],
  bass: [
    { midi: 28, file: 'E1.mp3' },  { midi: 31, file: 'G1.mp3' },
    { midi: 34, file: 'As1.mp3' }, { midi: 37, file: 'Cs2.mp3' },
    { midi: 40, file: 'E2.mp3' },  { midi: 43, file: 'G2.mp3' },
    { midi: 46, file: 'As2.mp3' }, { midi: 49, file: 'Cs3.mp3' },
    { midi: 52, file: 'E3.mp3' },  { midi: 55, file: 'G3.mp3' },
    { midi: 58, file: 'As3.mp3' }, { midi: 61, file: 'Cs4.mp3' },
    { midi: 64, file: 'E4.mp3' },
  ],
  spieluhr: [
    { midi: 67, file: 'G4.mp3' }, { midi: 72, file: 'C5.mp3' },
    { midi: 79, file: 'G5.mp3' }, { midi: 84, file: 'C6.mp3' },
    { midi: 91, file: 'G6.mp3' }, { midi: 96, file: 'C7.mp3' },
  ],
  drums: [
    { midi: 36, file: 'kick.mp3' },
    { midi: 38, file: 'snare.mp3' },
    { midi: 39, file: 'clap.mp3' },
    { midi: 42, file: 'hihat.mp3' },
    { midi: 46, file: 'hihat_open.mp3' },
  ],
};

function resolveSampleVoice(voice) {
  if (voice === 'bell') return 'spieluhr';
  return INSTRUMENT_SAMPLES[voice] ? voice : null;
}

export function findNearestSample(voice, midi) {
  const key = resolveSampleVoice(voice) || 'piano';
  const list = INSTRUMENT_SAMPLES[key] || PIANO_SAMPLES;
  const m = Math.max(12, Math.min(108, Number(midi) || 60));
  let best = list[0];
  let bestDist = Infinity;
  for (const s of list) {
    const d = Math.abs(m - s.midi);
    if (d < bestDist) { bestDist = d; best = s; }
  }
  return { sample: best, playbackRate: Math.pow(2, (m - best.midi) / 12) };
}

export function findNearestPianoSample(midi) {
  return findNearestSample('piano', midi);
}

export function programToVoice(program) {
  if (program >= 8 && program <= 15) return 'spieluhr';
  if (program >= 16 && program <= 23) return 'organ';
  if (program >= 24 && program <= 31) return 'guitar';
  if (program >= 32 && program <= 39) return 'bass';
  if (program >= 40 && program <= 55) return 'strings';
  if (program >= 56 && program <= 63) return 'trumpet';
  if (program >= 64 && program <= 79) return 'flute';
  if (program >= 80 && program <= 87) return 'retro';
  return 'piano';
}

export function midiToFreq(note) {
  return 440 * Math.pow(2, (note - 69) / 12);
}

function programToWave(program) {
  if (program >= 8 && program <= 15) return 'sine'; // chromatic percussion / music box
  if (program >= 16 && program <= 23) return 'triangle'; // organ
  if (program >= 32 && program <= 39) return 'triangle'; // bass
  if (program >= 40 && program <= 55) return 'sawtooth'; // strings / ensemble
  if (program >= 80 && program <= 87) return 'square'; // synth lead
  return 'triangle'; // piano / default warm tone
}

/**
 * Parses classic QBasic/GW-BASIC MML strings into scheduled note events.
 * Supports: C..B/H, #/+/-, octave O0-O7, < >, length L1-L64, dotted ., rest P/R,
 * tempo T40-T260, MIDI note N0-N127, instrument I<name>.
 */
export function parseMml(input) {
  const src = String(input || '');
  const notes = [];
  let tempo = 120;
  let octave = 4;
  let defaultLen = 4;
  let wave = 'triangle';
  let voice = 'piano';
  let timeSec = 0;
  let i = 0;

  const readInt = () => {
    let s = '';
    while (i < src.length && /[0-9]/.test(src[i])) s += src[i++];
    return s ? parseInt(s, 10) : null;
  };

  while (i < src.length) {
    const ch = src[i];
    if (/[\s,;:|]/.test(ch)) { i++; continue; }
    const up = ch.toUpperCase();

    if (up === 'T') {
      i++;
      const v = readInt();
      if (v) tempo = Math.max(5, Math.min(260, v));
      continue;
    }
    if (up === 'O') {
      i++;
      const v = readInt();
      if (v !== null) octave = Math.max(1, Math.min(7, v));
      continue;
    }
    if (up === 'L') {
      i++;
      const v = readInt();
      if (v && v >= 1 && v <= 64) defaultLen = v;
      continue;
    }
    if (up === '<') { octave = Math.max(1, octave - 1); i++; continue; }
    if (up === '>') { octave = Math.min(7, octave + 1); i++; continue; }
    if (up === 'I') {
      i++;
      let name = '';
      while (i < src.length && /[A-Za-z]/.test(src[i])) name += src[i++].toLowerCase();
      wave = VOICE_MAP[name] || 'triangle';
      voice = VOICE_MAP[name] ? name : 'piano';
      continue;
    }
    if (up === 'N') {
      i++;
      const n = readInt();
      const beatSec = 60 / tempo;
      const dur = (4 / defaultLen) * beatSec;
      if (n !== null && n > 0 && n <= 127) {
        notes.push({ midi: n, startSec: timeSec, durSec: dur * 0.9, vel: 0.72, wave, voice });
      }
      timeSec += dur;
      continue;
    }
    if (up === 'P' || up === 'R') {
      i++;
      const len = readInt() || defaultLen;
      let dur = (4 / Math.max(1, Math.min(64, len))) * (60 / tempo);
      if (src[i] === '.') { dur *= 1.5; i++; }
      timeSec += dur;
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(NOTE_SEMITONES, up)) {
      i++;
      let semi = NOTE_SEMITONES[up];
      if (src[i] === '#' || src[i] === '+') { semi += 1; i++; }
      else if (src[i] === '-') { semi -= 1; i++; }
      const len = readInt() || defaultLen;
      let dur = (4 / Math.max(1, Math.min(64, len))) * (60 / tempo);
      if (src[i] === '.') { dur *= 1.5; i++; }
      const midi = (octave + 1) * 12 + semi;
      if (midi >= 12 && midi <= 127) {
        notes.push({ midi, startSec: timeSec, durSec: dur * 0.9, vel: 0.72, wave, voice });
      }
      timeSec += dur;
      continue;
    }
    i++;
  }

  return { notes, totalSec: Math.max(0.05, timeSec) };
}

/**
 * Pure-JS Standard MIDI File parser (SMF Format 0 & Format 1).
 * Extracts polyphonic note events with full multi-tempo conversion to seconds.
 */
export function parseMidi(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 14) throw new Error('MIDI-Datei ist zu kurz.');
  const tag = (off) => String.fromCharCode(bytes[off], bytes[off + 1], bytes[off + 2], bytes[off + 3]);
  if (tag(0) !== 'MThd') throw new Error('Keine gültige .mid-Datei (MThd fehlt).');

  const headerLen = view.getUint32(4);
  const numTracks = view.getUint16(10);
  const division = view.getUint16(12);
  if (division & 0x8000) throw new Error('SMPTE-MIDI-Timing wird nicht unterstützt.');
  const ticksPerBeat = Math.max(1, division);

  const readVlq = (ctx) => {
    let val = 0;
    while (ctx.pos < ctx.end) {
      const b = bytes[ctx.pos++];
      val = (val << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
    return val;
  };

  const rawEvents = [];
  const tempoEvents = [{ tick: 0, usPerBeat: 500000 }];
  let off = 8 + headerLen;

  for (let tr = 0; tr < numTracks && off + 8 <= bytes.length; tr++) {
    const chunkTag = tag(off);
    const chunkLen = view.getUint32(off + 4);
    const ctx = { pos: off + 8, end: Math.min(bytes.length, off + 8 + chunkLen) };
    off = ctx.end;
    if (chunkTag !== 'MTrk') continue;

    let tick = 0;
    let runningStatus = 0;
    const activeNotes = new Map();
    const channelProgram = new Array(16).fill(0);

    while (ctx.pos < ctx.end) {
      tick += readVlq(ctx);
      if (ctx.pos >= ctx.end) break;
      let status = bytes[ctx.pos];
      if (status < 0x80) {
        status = runningStatus;
      } else {
        ctx.pos++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        const metaType = bytes[ctx.pos++];
        const len = readVlq(ctx);
        if (metaType === 0x51 && len === 3 && ctx.pos + 3 <= ctx.end) {
          const us = (bytes[ctx.pos] << 16) | (bytes[ctx.pos + 1] << 8) | bytes[ctx.pos + 2];
          if (us > 0) tempoEvents.push({ tick, usPerBeat: us });
        }
        ctx.pos = Math.min(ctx.end, ctx.pos + len);
        continue;
      }
      if (status === 0xf0 || status === 0xf7) {
        const len = readVlq(ctx);
        ctx.pos = Math.min(ctx.end, ctx.pos + len);
        continue;
      }

      const type = status & 0xf0;
      const ch = status & 0x0f;
      if (type === 0xc0 || type === 0xd0) {
        const d1 = bytes[ctx.pos++];
        if (type === 0xc0) channelProgram[ch] = d1;
        continue;
      }

      const d1 = bytes[ctx.pos++];
      const d2 = bytes[ctx.pos++];
      if (type === 0x90 && d2 > 0) {
        const key = `${ch}:${d1}`;
        activeNotes.set(key, { tick, ch, program: channelProgram[ch], midi: d1, vel: d2 / 127, wave: programToWave(channelProgram[ch]) });
      } else if (type === 0x80 || (type === 0x90 && d2 === 0)) {
        const key = `${ch}:${d1}`;
        const open = activeNotes.get(key);
        if (open) {
          activeNotes.delete(key);
          rawEvents.push({ ...open, endTick: Math.max(open.tick + 1, tick) });
        }
      }
    }
    for (const open of activeNotes.values()) {
      rawEvents.push({ ...open, endTick: open.tick + ticksPerBeat });
    }
  }

  tempoEvents.sort((a, b) => a.tick - b.tick);
  const tick0Events = tempoEvents.filter((te) => te.tick === 0);
  const initialUsPerBeat = tick0Events.length ? tick0Events[tick0Events.length - 1].usPerBeat : 500000;
  const firstBpm = Math.max(5, Math.min(260, Math.round(60000000 / initialUsPerBeat)));
  const tickToSec = (targetTick) => {
    let sec = 0;
    let lastTick = 0;
    let usPerBeat = 500000;
    for (const te of tempoEvents) {
      if (te.tick >= targetTick) break;
      sec += ((te.tick - lastTick) / ticksPerBeat) * (usPerBeat / 1e6);
      lastTick = te.tick;
      usPerBeat = te.usPerBeat;
    }
    sec += ((targetTick - lastTick) / ticksPerBeat) * (usPerBeat / 1e6);
    return sec;
  };

  const notes = rawEvents
    .map((e) => {
      const startSec = tickToSec(e.tick);
      const durSec = Math.max(0.04, Math.min(8, tickToSec(e.endTick) - startSec));
      return { midi: e.midi, startSec, durSec, vel: e.vel, wave: e.wave, isDrum: e.ch === 9, ch: e.ch, program: e.program ?? 0, voice: e.ch === 9 ? 'drums' : programToVoice(e.program ?? 0) };
    })
    .sort((a, b) => a.startSec - b.startSec);

  const totalSec = notes.reduce((mx, n) => Math.max(mx, n.startSec + n.durSec), 0.1);
  return { notes, totalSec, numTracks, bpm: firstBpm };
}

/* ------------------ Standard MIDI Encoder & MML Export ------------------- */

function writeVlq(value) {
  let v = Math.max(0, Math.floor(value));
  const out = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    out.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return out;
}

function writeAscii(str) {
  const s = String(str || '');
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    out.push(code < 128 ? code : 0x5f);
  }
  return out;
}

function makeChunk(tag, dataBytes) {
  const len = dataBytes.length;
  return [
    tag.charCodeAt(0), tag.charCodeAt(1), tag.charCodeAt(2), tag.charCodeAt(3),
    (len >>> 24) & 0xff, (len >>> 16) & 0xff, (len >>> 8) & 0xff, len & 0xff,
    ...dataBytes,
  ];
}

/**
 * Encodes a multi-track song into a Standard MIDI File (SMF Format 1).
 * Each track: { name, voice, isDrum, volume (0..1), notes: [{ midi, startBeat, durBeat, vel }] }
 */
export function encodeMidi({ bpm = 120, timeSigNum = 4, timeSigDen = 4, tracks = [], ticksPerBeat = 480 } = {}) {
  const safeBpm = Math.max(5, Math.min(260, Math.round(Number(bpm) || 120)));
  const usPerBeat = Math.round(60000000 / safeBpm);
  const denPow = Math.max(0, Math.round(Math.log2(timeSigDen || 4)));

  const activeTracks = tracks.filter((t) => Array.isArray(t.notes) && t.notes.length > 0);
  const numTracks = 1 + activeTracks.length;

  const header = makeChunk('MThd', [
    0x00, 0x01, // Format 1
    (numTracks >>> 8) & 0xff, numTracks & 0xff,
    (ticksPerBeat >>> 8) & 0xff, ticksPerBeat & 0xff,
  ]);

  // Track 0: tempo & time signature
  const metaData = [
    0x00, 0xff, 0x58, 0x04, Math.max(1, Math.min(16, timeSigNum || 4)), denPow, 24, 8,
    0x00, 0xff, 0x51, 0x03, (usPerBeat >>> 16) & 0xff, (usPerBeat >>> 8) & 0xff, usPerBeat & 0xff,
    0x00, 0xff, 0x2f, 0x00,
  ];
  const chunks = [header, makeChunk('MTrk', metaData)];

  let nextCh = 0;
  for (const tr of activeTracks) {
    let ch;
    if (tr.isDrum) {
      ch = 9;
    } else {
      if (nextCh === 9) nextCh++;
      ch = nextCh % 16;
      if (ch === 9) ch = 0;
      nextCh++;
    }

    const events = [];
    const nameBytes = writeAscii((tr.name || 'Spur').slice(0, 40));
    events.push({ tick: 0, order: 0, bytes: [0xff, 0x03, ...writeVlq(nameBytes.length), ...nameBytes] });
    if (!tr.isDrum) {
      const prog = VOICE_TO_PROGRAM[String(tr.voice || 'piano').toLowerCase()] ?? 0;
      events.push({ tick: 0, order: 1, bytes: [0xc0 | ch, prog & 0x7f] });
    }
    const volScale = Math.max(0.05, Math.min(1, Number(tr.volume ?? 0.85)));
    for (const n of tr.notes) {
      const midi = Math.max(12, Math.min(127, Math.round(Number(n.midi) || 60)));
      const startTick = Math.max(0, Math.round((Number(n.startBeat) || 0) * ticksPerBeat));
      const durTicks = Math.max(Math.round(ticksPerBeat / 16), Math.round((Number(n.durBeat) || 0.25) * ticksPerBeat));
      const vel = Math.max(1, Math.min(127, Math.round((Number(n.vel ?? 0.8)) * volScale * 127)));
      events.push({ tick: startTick, order: 3, bytes: [0x90 | ch, midi, vel] });
      events.push({ tick: startTick + durTicks, order: 2, bytes: [0x80 | ch, midi, 0] });
    }

    events.sort((a, b) => (a.tick - b.tick) || (a.order - b.order));
    const trackBytes = [];
    let lastTick = 0;
    for (const ev of events) {
      trackBytes.push(...writeVlq(ev.tick - lastTick), ...ev.bytes);
      lastTick = ev.tick;
    }
    trackBytes.push(0x00, 0xff, 0x2f, 0x00);
    chunks.push(makeChunk('MTrk', trackBytes));
  }

  const totalLen = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

const MML_NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MML_LENGTH_TOKENS = [
  { steps: 16, tok: '1' },
  { steps: 12, tok: '2.' },
  { steps: 8, tok: '2' },
  { steps: 6, tok: '4.' },
  { steps: 4, tok: '4' },
  { steps: 3, tok: '8.' },
  { steps: 2, tok: '8' },
  { steps: 1, tok: '16' },
];

function stepsToMmlPieces(stepCount, prefix) {
  let rem = Math.max(0, Math.round(stepCount));
  const out = [];
  while (rem > 0) {
    const hit = MML_LENGTH_TOKENS.find((l) => l.steps <= rem) || MML_LENGTH_TOKENS[MML_LENGTH_TOKENS.length - 1];
    out.push(`${prefix}${hit.tok}`);
    rem -= hit.steps;
  }
  return out;
}

/**
 * Converts step-quantized track notes into a Kiki BASIC MML string for PLAY "...".
 * Uses highest note at each step for polyphonic tracks.
 */
export function notesToMml(notes, { bpm = 120, voice = 'piano', totalSteps = 0 } = {}) {
  const safeBpm = Math.max(5, Math.min(260, Math.round(Number(bpm) || 120)));
  const cleanVoice = VOICE_MAP[String(voice || 'piano').toLowerCase()] ? String(voice).toLowerCase() : 'piano';
  const sorted = [...(notes || [])]
    .filter((n) => n && Number.isFinite(n.step))
    .sort((a, b) => (a.step - b.step) || (b.midi - a.midi));

  // Keep highest note per starting step for monophonic MML export
  const byStep = [];
  for (const n of sorted) {
    const last = byStep[byStep.length - 1];
    if (last && last.step === n.step) continue;
    byStep.push({ midi: Math.round(n.midi), step: Math.max(0, Math.round(n.step)), len: Math.max(1, Math.round(n.len || 1)) });
  }

  const tokens = [`T${safeBpm}`, `I${cleanVoice}`];
  let cursor = 0;
  let lastOct = -1;

  for (let i = 0; i < byStep.length; i++) {
    const cur = byStep[i];
    if (cur.step > cursor) {
      tokens.push(...stepsToMmlPieces(cur.step - cursor, 'R'));
      cursor = cur.step;
    }
    const nextStart = i + 1 < byStep.length ? byStep[i + 1].step : Math.max(totalSteps, cur.step + cur.len);
    const dur = Math.max(1, Math.min(cur.len, Math.max(1, nextStart - cur.step)));
    const oct = Math.max(1, Math.min(7, Math.floor(cur.midi / 12) - 1));
    if (oct !== lastOct) {
      tokens.push(`O${oct}`);
      lastOct = oct;
    }
    const name = MML_NOTE_NAMES[((cur.midi % 12) + 12) % 12];
    tokens.push(...stepsToMmlPieces(dur, name));
    cursor += dur;
  }

  if (totalSteps > cursor) {
    tokens.push(...stepsToMmlPieces(totalSteps - cursor, 'R'));
  }
  return tokens.join(' ');
}

/* --------------------- Local MIDI Storage (IndexedDB) -------------------- */

function openAudioDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('no-idb')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function bytesToBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function saveMidiFile(rawName, buffer) {
  const name = String(rawName || '').trim();
  if (!name) throw new Error('Dateiname fehlt.');
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  parseMidi(bytes); // validate before saving
  try {
    const db = await openAudioDb();
    await new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(bytes, name);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    return name;
  } catch {
    const map = JSON.parse(localStorage.getItem(MIDI_STORE_KEY) || '{}');
    map[name] = bytesToBase64(bytes);
    localStorage.setItem(MIDI_STORE_KEY, JSON.stringify(map));
    return name;
  }
}

export async function listMidiFiles() {
  try {
    const db = await openAudioDb();
    return await new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).getAllKeys();
      req.onsuccess = () => res((req.result || []).map(String).sort());
      req.onerror = () => rej(req.error);
    });
  } catch {
    try {
      return Object.keys(JSON.parse(localStorage.getItem(MIDI_STORE_KEY) || '{}')).sort();
    } catch { return []; }
  }
}

export async function loadMidiFile(name) {
  const target = String(name || '').trim().toLowerCase();
  const matchKey = (keys) =>
    keys.find((k) => k.toLowerCase() === target) ||
    keys.find((k) => k.toLowerCase() === `${target}.mid`) ||
    keys.find((k) => k.toLowerCase().replace(/\.midi?$/, '') === target);
  try {
    const db = await openAudioDb();
    const keys = await listMidiFiles();
    const hit = matchKey(keys);
    if (hit) {
      return await new Promise((res, rej) => {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).get(hit);
        req.onsuccess = () => res(req.result ? new Uint8Array(req.result) : null);
        req.onerror = () => rej(req.error);
      });
    }
  } catch {}
  try {
    const map = JSON.parse(localStorage.getItem(MIDI_STORE_KEY) || '{}');
    const hit = matchKey(Object.keys(map));
    if (hit) return base64ToBytes(map[hit]);
  } catch {}
  return null;
}

export async function deleteMidiFile(name) {
  try {
    const db = await openAudioDb();
    await new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(name);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    return;
  } catch {}
  try {
    const map = JSON.parse(localStorage.getItem(MIDI_STORE_KEY) || '{}');
    delete map[name];
    localStorage.setItem(MIDI_STORE_KEY, JSON.stringify(map));
  } catch {}
}

/* -------------------------- Web Audio Playback --------------------------- */

export const SFX_PRESET_NAMES = [
  'paper', 'pickup', 'oil', 'unlock', 'door',
  'bell', 'cafe', 'footstep', 'error', 'chest', 'win', 'click',
];

const SFX_ALIASES = {
  zettel: 'paper', notiz: 'paper',
  item: 'pickup', nehmen: 'pickup',
  oel: 'oil', öl: 'oil',
  key: 'unlock', schluessel: 'unlock', schlüssel: 'unlock', klick: 'unlock',
  tuer: 'door', tür: 'door', creak: 'door',
  glocke: 'bell',
  ding: 'cafe', shop: 'cafe',
  step: 'footstep', schritt: 'footstep',
  falsch: 'error', wrong: 'error',
  truhe: 'chest',
  fanfare: 'win', sieg: 'win',
};

const SFX_DUCK_RULES = {
  win: { ms: 1900, factor: 0.22 },
  bell: { ms: 1450, factor: 0.36 },
  door: { ms: 900, factor: 0.55 },
  chest: { ms: 1100, factor: 0.4 },
};

export function createAudioEngine({ onStatus } = {}) {
  let ctx = null;
  let master = null;     // music bus (volume * 0.25)
  let duckGain = null;   // temporary ducking multiplier for music
  let reverbSend = null; // subtle room reverb send for acoustic piano warmth
  let sfxGain = null;    // independent SFX bus (never stopped by music.stop())
  let volume = 0.6;
  let sfxVolume = 0.85;
  let activeNodes = [];
  let loopTimer = null;
  let streamTimer = null;
  let schedToken = 0;
  let noiseBuf = null;
  let sfxManifestPromise = null;
  const instBuffers = new Map();     // voice -> Map(midi -> AudioBuffer)
  const instPromises = new Map();    // voice -> Promise<boolean>
  const sfxManifest = new Map();     // lower basename/filename -> '/sfx/filename'
  const sfxBuffers = new Map();      // url -> AudioBuffer

  function createRoomImpulse(c, seconds = 1.25, decay = 2.6) {
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    return buf;
  }

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!ctx) {
      ctx = new AudioCtor();
      master = ctx.createGain();
      master.gain.value = volume * 0.25;
      duckGain = ctx.createGain();
      duckGain.gain.value = 1;
      let outNode = ctx.destination;
      try {
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.knee.value = 12;
        limiter.ratio.value = 4;
        limiter.attack.value = 0.004;
        limiter.release.value = 0.16;
        limiter.connect(ctx.destination);
        outNode = limiter;
      } catch {}
      master.connect(duckGain).connect(outNode);
      try {
        const conv = ctx.createConvolver();
        conv.buffer = createRoomImpulse(ctx, 1.2, 2.8);
        reverbSend = ctx.createGain();
        reverbSend.gain.value = 0.16;
        reverbSend.connect(conv).connect(duckGain);
      } catch {}
      sfxGain = ctx.createGain();
      sfxGain.gain.value = sfxVolume * 0.45;
      sfxGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function preloadInstrument(voice = 'piano') {
    const key = resolveSampleVoice(voice);
    if (!key) return Promise.resolve(false);
    if (instPromises.has(key)) return instPromises.get(key);
    const c = ensureContext();
    if (!c || typeof fetch !== 'function') return Promise.resolve(false);
    const list = INSTRUMENT_SAMPLES[key];
    const cacheName = key === 'piano' ? 'kiki-piano-v1' : 'kiki-instruments-v2';
    const promise = (async () => {
      let cache = null;
      try {
        if (typeof caches !== 'undefined') cache = await caches.open(cacheName);
      } catch {}
      const bufMap = new Map();
      instBuffers.set(key, bufMap);
      let loaded = 0;
      const loadOne = async (s) => {
        const url = `/sounds/${key}/${s.file}`;
        try {
          let res = cache ? await cache.match(url) : null;
          if (!res) {
            res = await fetch(url);
            if (!res.ok) return;
            if (cache) { try { await cache.put(url, res.clone()); } catch {} }
          }
          const ab = await res.arrayBuffer();
          const buf = await c.decodeAudioData(ab);
          bufMap.set(s.midi, buf);
          loaded++;
        } catch {}
      };
      for (let i = 0; i < list.length; i += 5) {
        await Promise.all(list.slice(i, i + 5).map(loadOne));
      }
      if (loaded === 0) {
        instPromises.delete(key);
        return false;
      }
      return true;
    })();
    instPromises.set(key, promise);
    return promise;
  }

  function preloadPiano() {
    return preloadInstrument('piano');
  }

  function getLoadedBuffer(voice, midi) {
    const key = resolveSampleVoice(voice);
    if (!key) return null;
    const bufMap = instBuffers.get(key);
    if (!bufMap || bufMap.size === 0) return null;
    const { sample, playbackRate } = findNearestSample(key, midi);
    if (bufMap.has(sample.midi)) return { buf: bufMap.get(sample.midi), playbackRate };
    let bestMidi = null;
    let bestDist = Infinity;
    for (const m of bufMap.keys()) {
      const d = Math.abs(midi - m);
      if (d < bestDist) { bestDist = d; bestMidi = m; }
    }
    if (bestMidi === null) return null;
    return { buf: bufMap.get(bestMidi), playbackRate: Math.pow(2, (midi - bestMidi) / 12) };
  }

  function playDrumSample(midi, start, vel) {
    const bufMap = instBuffers.get('drums');
    if (!bufMap || bufMap.size === 0) return false;
    let target = 42;
    if (midi === 35 || midi === 36) target = 36;
    else if (midi === 38 || midi === 40 || midi === 37) target = 38;
    else if (midi === 39) target = 39;
    else if (midi === 46) target = 46;
    else target = 42;
    const buf = bufMap.get(target) || bufMap.get(42);
    if (!buf) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = Math.max(0.05, Math.min(1.05, vel * (target === 36 ? 0.95 : target === 38 ? 0.85 : 0.72)));
    src.connect(g);
    g.connect(master);
    if (reverbSend && target === 38) g.connect(reverbSend);
    src.start(start);
    activeNodes.push(src);
    src.onended = () => {
      const idx = activeNodes.indexOf(src);
      if (idx !== -1) activeNodes.splice(idx, 1);
    };
    return true;
  }

  function playSampleBuffer(buf, start, dur, vel, playbackRate, voice = 'piano') {
    const c = ctx;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.25, Math.min(4, playbackRate));
    const g = c.createGain();
    const gainMult = voice === 'strings' ? 0.68 : voice === 'organ' ? 0.72 : voice === 'trumpet' ? 0.7 : voice === 'flute' ? 0.82 : voice === 'guitar' ? 0.95 : voice === 'bass' ? 0.92 : (voice === 'spieluhr' || voice === 'bell') ? 0.8 : 0.92;
    const peak = Math.max(0.05, Math.min(1.05, vel * gainMult));
    const atk = voice === 'strings' ? 0.045 : voice === 'flute' ? 0.025 : voice === 'organ' ? 0.012 : 0.005;
    const isPluck = voice === 'guitar' || voice === 'bass' || voice === 'spieluhr' || voice === 'bell' || voice === 'piano';
    const hold = Math.max(0.04, dur);
    const release = isPluck ? Math.min(0.65, Math.max(0.22, dur * 0.45)) : Math.min(0.45, Math.max(0.14, dur * 0.35));
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + atk);
    g.gain.setValueAtTime(peak, start + Math.max(atk, hold));
    g.gain.exponentialRampToValueAtTime(0.0001, start + hold + release);
    src.connect(g);
    g.connect(master);
    if (reverbSend && voice !== 'trumpet' && voice !== 'bass') g.connect(reverbSend);
    src.start(start);
    src.stop(start + hold + release + 0.04);
    activeNodes.push(src);
    src.onended = () => {
      const idx = activeNodes.indexOf(src);
      if (idx !== -1) activeNodes.splice(idx, 1);
    };
  }

  function playRealPianoOrSynth(midi, start, dur, vel) {
    const hit = getLoadedBuffer('piano', midi);
    if (hit) {
      playSampleBuffer(hit.buf, start, dur, vel, hit.playbackRate, 'piano');
      return;
    }
    preloadInstrument('piano');
    playSynthPiano(midi, start, dur, vel);
  }

  function playSynthPiano(midi, start, dur, vel) {
    const c = ctx;
    const freq = midiToFreq(midi);
    const hold = Math.max(0.12, dur);
    const release = Math.min(0.9, Math.max(0.2, dur * 0.55));
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5200, freq * 6 + 900), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.9), start + Math.min(0.9, hold + 0.25));
    filter.Q.value = 0.8;

    const env = c.createGain();
    const peak = Math.max(0.08, Math.min(1, vel * 0.62));
    const attack = Math.min(0.008, hold * 0.25);
    const sustainLvl = peak * 0.72;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peak, start + attack);
    if (hold > 0.16) {
      env.gain.exponentialRampToValueAtTime(sustainLvl, start + 0.14);
      env.gain.setValueAtTime(sustainLvl, start + hold);
    } else {
      env.gain.setValueAtTime(peak * 0.85, start + hold);
    }
    env.gain.exponentialRampToValueAtTime(0.0001, start + hold + release);

    const oscs = [
      { type: 'triangle', ratio: 1, detune: -3, gain: 0.72 },
      { type: 'sine', ratio: 1, detune: 3, gain: 0.42 },
      { type: 'sine', ratio: 2, detune: 0, gain: 0.24 },
      { type: 'sine', ratio: 3, detune: 1, gain: 0.09 },
    ];
    for (const o of oscs) {
      const osc = c.createOscillator();
      const og = c.createGain();
      osc.type = o.type;
      osc.frequency.setValueAtTime(freq * o.ratio, start);
      osc.detune.value = o.detune;
      og.gain.value = o.gain;
      osc.connect(og).connect(filter);
      osc.start(start);
      osc.stop(start + hold + release + 0.04);
      activeNodes.push(osc);
      osc.onended = () => {
        const idx = activeNodes.indexOf(osc);
        if (idx !== -1) activeNodes.splice(idx, 1);
      };
    }

    // Subtle wooden hammer transient
    playNoiseOn(filter, start, 0.022, { filterType: 'bandpass', freq: Math.min(4000, freq * 3 + 700), q: 1.5, gain: vel * 0.14 });
    filter.connect(env);
    env.connect(master);
    if (reverbSend) env.connect(reverbSend);
  }

  function getNoiseBuffer(c) {
    if (noiseBuf) return noiseBuf;
    const len = Math.floor(c.sampleRate * 1.5);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    return buf;
  }

  function duckMusic(holdMs = 900, factor = 0.28) {
    if (!ctx || !duckGain) return;
    const now = ctx.currentTime;
    const g = duckGain.gain;
    const safeFactor = Math.max(0.05, Math.min(1, factor));
    const holdSec = Math.max(0.1, holdMs / 1000);
    try {
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.05, g.value), now);
      g.linearRampToValueAtTime(safeFactor, now + 0.06);
      g.setValueAtTime(safeFactor, now + 0.06 + holdSec);
      g.linearRampToValueAtTime(1, now + 0.06 + holdSec + 0.45);
    } catch {}
  }

  function setMusicDucked(active, factor = 0.24) {
    if (!ctx || !duckGain) return;
    const now = ctx.currentTime;
    const g = duckGain.gain;
    const target = active ? Math.max(0.05, Math.min(1, factor)) : 1;
    try {
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.05, g.value), now);
      g.linearRampToValueAtTime(target, now + (active ? 0.08 : 0.4));
    } catch {}
  }

  let sfSynth = null; // optional external SoundFont2 WorkletSynthesizer engine

  function stop() {
    schedToken += 1;
    if (loopTimer) { clearTimeout(loopTimer); loopTimer = null; }
    if (streamTimer) { clearInterval(streamTimer); streamTimer = null; }
    try { sfSynth?.stopAll?.(); } catch {}
    const nodes = activeNodes;
    activeNodes = [];
    for (const n of nodes) {
      try { n.stop(); } catch {}
      try { n.disconnect(); } catch {}
    }
    if (ctx && duckGain) {
      try {
        duckGain.gain.cancelScheduledValues(ctx.currentTime);
        duckGain.gain.setValueAtTime(1, ctx.currentTime);
      } catch {}
    }
  }

  function setVolume(pct) {
    const v = Math.max(0, Math.min(100, Number(pct) || 0));
    volume = v / 100;
    if (master && ctx) {
      try { master.gain.setTargetAtTime(volume * 0.25, ctx.currentTime, 0.02); } catch {
        master.gain.value = volume * 0.25;
      }
    }
    return v;
  }

  function setSfxVolume(pct) {
    const v = Math.max(0, Math.min(100, Number(pct) || 0));
    sfxVolume = v / 100;
    if (sfxGain && ctx) {
      try { sfxGain.gain.setTargetAtTime(sfxVolume * 0.45, ctx.currentTime, 0.02); } catch {
        sfxGain.gain.value = sfxVolume * 0.45;
      }
    }
    return v;
  }

  function loadSfxManifest() {
    if (sfxManifestPromise) return sfxManifestPromise;
    if (typeof fetch !== 'function') return Promise.resolve(sfxManifest);
    sfxManifestPromise = fetch('/sfx/index.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        if (Array.isArray(list)) {
          for (const entry of list) {
            const file = String(entry || '').trim();
            if (!file) continue;
            const url = /^https?:|^\//.test(file) ? file : `/sfx/${file}`;
            const low = file.toLowerCase();
            sfxManifest.set(low, url);
            sfxManifest.set(low.replace(/\.(mp3|wav|ogg|m4a)$/i, ''), url);
          }
        }
        return sfxManifest;
      })
      .catch(() => sfxManifest);
    return sfxManifestPromise;
  }

  function playToneOn(bus, freq, start, dur, { type = 'sine', gain = 0.4, endFreq = null } = {}) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gain, start + Math.min(0.015, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(bus);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  function playNoiseOn(bus, start, dur, { filterType = 'bandpass', freq = 1800, endFreq = null, q = 1.4, gain = 0.3 } = {}) {
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, start);
    if (endFreq !== null) flt.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), start + dur);
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gain, start + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(flt).connect(g).connect(bus);
    src.start(start, Math.random() * 0.4, dur + 0.04);
  }

  function playSynthSfx(key) {
    const c = ensureContext();
    if (!c || !sfxGain) return false;
    const t = c.currentTime + 0.005;
    const duck = SFX_DUCK_RULES[key];
    if (duck) duckMusic(duck.ms, duck.factor);

    switch (key) {
      case 'paper':
        playNoiseOn(sfxGain, t, 0.09, { filterType: 'bandpass', freq: 2600, endFreq: 3800, q: 1.1, gain: 0.36 });
        playNoiseOn(sfxGain, t + 0.075, 0.11, { filterType: 'highpass', freq: 1900, q: 0.9, gain: 0.26 });
        playNoiseOn(sfxGain, t + 0.16, 0.08, { filterType: 'bandpass', freq: 3100, endFreq: 2200, q: 1.3, gain: 0.2 });
        return true;
      case 'pickup':
        playToneOn(sfxGain, 659.25, t, 0.18, { type: 'triangle', gain: 0.42 });
        playToneOn(sfxGain, 880, t + 0.075, 0.28, { type: 'sine', gain: 0.45 });
        return true;
      case 'oil':
        playNoiseOn(sfxGain, t, 0.32, { filterType: 'bandpass', freq: 1400, endFreq: 2900, q: 2.0, gain: 0.32 });
        playToneOn(sfxGain, 320, t + 0.03, 0.22, { type: 'sine', gain: 0.14, endFreq: 190 });
        return true;
      case 'unlock':
        playNoiseOn(sfxGain, t, 0.035, { filterType: 'highpass', freq: 2200, gain: 0.42 });
        playToneOn(sfxGain, 1280, t, 0.055, { type: 'square', gain: 0.12, endFreq: 640 });
        playNoiseOn(sfxGain, t + 0.11, 0.045, { filterType: 'highpass', freq: 1800, gain: 0.45 });
        playToneOn(sfxGain, 1520, t + 0.11, 0.14, { type: 'triangle', gain: 0.28 });
        return true;
      case 'door':
        playToneOn(sfxGain, 145, t, 0.65, { type: 'sawtooth', gain: 0.16, endFreq: 88 });
        playNoiseOn(sfxGain, t + 0.05, 0.55, { filterType: 'bandpass', freq: 420, endFreq: 260, q: 4.5, gain: 0.22 });
        playToneOn(sfxGain, 92, t + 0.58, 0.18, { type: 'triangle', gain: 0.32, endFreq: 55 });
        return true;
      case 'bell': {
        const base = 196; // deep G3 bronze clocktower bell
        const partials = [
          [1, 0.45, 2.2],
          [2.0, 0.3, 1.85],
          [2.76, 0.18, 1.45],
          [4.07, 0.12, 1.1],
        ];
        playNoiseOn(sfxGain, t, 0.045, { filterType: 'bandpass', freq: 1100, q: 1.5, gain: 0.32 });
        for (const [ratio, gain, dur] of partials) {
          playToneOn(sfxGain, base * ratio, t, dur, { type: 'sine', gain });
        }
        return true;
      }
      case 'cafe':
        playToneOn(sfxGain, 1318.5, t, 0.42, { type: 'sine', gain: 0.34 });
        playToneOn(sfxGain, 1046.5, t + 0.14, 0.55, { type: 'sine', gain: 0.3 });
        return true;
      case 'footstep':
        playNoiseOn(sfxGain, t, 0.06, { filterType: 'lowpass', freq: 480, gain: 0.38 });
        playNoiseOn(sfxGain, t + 0.22, 0.065, { filterType: 'lowpass', freq: 420, gain: 0.32 });
        return true;
      case 'error':
        playToneOn(sfxGain, 240, t, 0.16, { type: 'triangle', gain: 0.36, endFreq: 215 });
        playToneOn(sfxGain, 185, t + 0.13, 0.24, { type: 'triangle', gain: 0.34, endFreq: 155 });
        return true;
      case 'chest':
        playToneOn(sfxGain, 180, t, 0.35, { type: 'sawtooth', gain: 0.12, endFreq: 115 });
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          playToneOn(sfxGain, f, t + 0.22 + idx * 0.075, 0.48, { type: 'sine', gain: 0.26 });
        });
        return true;
      case 'win': {
        const arp = [
          [523.25, 0.00, 0.35],
          [659.25, 0.11, 0.35],
          [783.99, 0.22, 0.38],
          [1046.5, 0.36, 1.15],
          [1318.5, 0.48, 0.95],
          [1567.98, 0.60, 0.85],
        ];
        for (const [f, off, dur] of arp) {
          playToneOn(sfxGain, f, t + off, dur, { type: 'triangle', gain: 0.32 });
          playToneOn(sfxGain, f * 2, t + off, dur * 0.65, { type: 'sine', gain: 0.08 });
        }
        return true;
      }
      case 'click':
        playNoiseOn(sfxGain, t, 0.025, { filterType: 'highpass', freq: 2400, gain: 0.28 });
        return true;
      case 'laser':
        playToneOn(sfxGain, 980, t, 0.095, { type: 'sawtooth', gain: 0.16, endFreq: 210 });
        playToneOn(sfxGain, 520, t, 0.06, { type: 'triangle', gain: 0.14, endFreq: 180 });
        return true;
      case 'hit':
        playNoiseOn(sfxGain, t, 0.06, { filterType: 'bandpass', freq: 1100, endFreq: 380, q: 1.5, gain: 0.34 });
        playToneOn(sfxGain, 260, t, 0.075, { type: 'triangle', gain: 0.32, endFreq: 95 });
        return true;
      case 'explosion':
        playNoiseOn(sfxGain, t, 0.28, { filterType: 'lowpass', freq: 1600, endFreq: 160, q: 0.8, gain: 0.48 });
        playToneOn(sfxGain, 150, t, 0.26, { type: 'sawtooth', gain: 0.28, endFreq: 38 });
        return true;
      case 'powerup':
        playToneOn(sfxGain, 440, t, 0.09, { type: 'triangle', gain: 0.34, endFreq: 660 });
        playToneOn(sfxGain, 660, t + 0.07, 0.1, { type: 'triangle', gain: 0.36, endFreq: 880 });
        playToneOn(sfxGain, 880, t + 0.14, 0.22, { type: 'sine', gain: 0.42, endFreq: 1320 });
        return true;
      default:
        return false;
    }
  }

  async function playSfxFile(url, key) {
    const c = ensureContext();
    if (!c || !sfxGain) return false;
    try {
      let buf = sfxBuffers.get(url);
      if (!buf) {
        const res = await fetch(url);
        if (!res.ok) return false;
        const ab = await res.arrayBuffer();
        buf = await c.decodeAudioData(ab);
        sfxBuffers.set(url, buf);
      }
      const duck = SFX_DUCK_RULES[key];
      if (duck) duckMusic(duck.ms, duck.factor);
      const src = c.createBufferSource();
      src.buffer = buf;
      src.connect(sfxGain);
      src.start(c.currentTime);
      return true;
    } catch {
      return false;
    }
  }

  function playSfx(rawName) {
    const raw = String(rawName || '').trim();
    if (!raw) return;
    const low = raw.toLowerCase();
    const key = SFX_ALIASES[low] || low;
    const isExplicitFile = /^https?:|^\//.test(raw) || /\.(mp3|wav|ogg|m4a)$/i.test(raw);

    if (isExplicitFile) {
      const url = /^https?:|^\//.test(raw) ? raw : `/sfx/${raw}`;
      playSfxFile(url, key).then((ok) => {
        if (!ok) onStatus?.(`SFX „${raw}“ nicht gefunden.`, true);
      });
      return;
    }

    const mappedUrl = sfxManifest.get(low) || sfxManifest.get(key);
    if (mappedUrl) {
      playSfxFile(mappedUrl, key).then((ok) => {
        if (!ok) playSynthSfx(key);
      });
      return;
    }

    // Play synth immediately with zero latency; load manifest once for future overrides.
    const played = playSynthSfx(key);
    loadSfxManifest();
    if (!played) onStatus?.(`Unbekannter Sound-Effekt „${raw}“.`, true);
  }

  function playNote(note, baseTime) {
    const c = ensureContext();
    if (!c || !master) return;
    const start = baseTime + note.startSec;
    const dur = Math.max(0.03, note.durSec);
    const vel = Math.max(0.05, Math.min(1, note.vel ?? 0.7));

    const isDrumNote = Boolean(note.isDrum || note.ch === 9);
    // Route through loaded SoundFont (.sf2/.sf3) for full 128-GM + drum kit fidelity
    if (sfSynth?.isReady?.()) {
      const ok = sfSynth.playNote(note.midi, start, dur, vel, {
        program: note.program ?? VOICE_TO_PROGRAM[note.voice] ?? 0,
        ch: note.ch ?? 0,
        isDrum: isDrumNote,
      });
      if (ok) return;
    }

    if (isDrumNote) {
      if (playDrumSample(note.midi, start, vel)) return;
      preloadInstrument('drums');
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      const isKick = note.midi === 35 || note.midi === 36;
      osc.frequency.setValueAtTime(isKick ? 140 : 260, start);
      osc.frequency.exponentialRampToValueAtTime(isKick ? 42 : 90, start + 0.08);
      g.gain.setValueAtTime(vel * 0.45, start);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
      osc.connect(g).connect(master);
      osc.start(start);
      osc.stop(start + 0.12);
      activeNodes.push(osc);
      return;
    }

    const sampleKey = resolveSampleVoice(note.voice);
    if (sampleKey) {
      const hit = getLoadedBuffer(sampleKey, note.midi);
      if (hit) {
        playSampleBuffer(hit.buf, start, dur, vel, hit.playbackRate, sampleKey);
        return;
      }
      preloadInstrument(sampleKey);
      if (sampleKey === 'piano') { playSynthPiano(note.midi, start, dur, vel); return; }
    } else if (!note.voice && (note.wave || 'triangle') === 'triangle' && (note.program ?? 0) <= 7) {
      playRealPianoOrSynth(note.midi, start, dur, vel);
      return;
    }

    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = note.wave || 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(note.midi), start);
    const peak = note.wave === 'sawtooth' || note.wave === 'square' ? vel * 0.3 : vel * 0.65;
    const isBell = note.voice === 'spieluhr' || note.voice === 'bell';
    const atk = Math.min(0.012, dur * 0.25);
    const rel = isBell ? dur : Math.min(0.14, dur * 0.25);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + atk);
    if (isBell) {
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.12);
    } else {
      g.gain.setValueAtTime(peak * 0.92, start + Math.max(atk, dur - rel));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.02);
    }
    osc.connect(g).connect(master);
    if (reverbSend && (isBell || note.voice === 'strings')) g.connect(reverbSend);
    osc.start(start);
    osc.stop(start + dur + (isBell ? 0.16 : 0.05));
    activeNodes.push(osc);
    osc.onended = () => {
      const idx = activeNodes.indexOf(osc);
      if (idx !== -1) activeNodes.splice(idx, 1);
    };
  }

  /**
   * Lookahead streamer: schedules only the next ~0.45 s of notes at a time,
   * eliminating the old 3,000-note cap and keeping RAM tiny even on iOS Safari.
   */
  function scheduleSequence(seq, loop = false, token = schedToken, offsetSec = 0) {
    const c = ensureContext();
    if (!c || !seq?.notes?.length) return;
    if (streamTimer) { clearInterval(streamTimer); streamTimer = null; }
    if (loopTimer) { clearTimeout(loopTimer); loopTimer = null; }

    const notes = seq.notes;
    const totalSec = Math.max(0.08, Number(seq.totalSec) || 0.1);
    const safeOff = Math.max(0, Math.min(totalSec, Number(offsetSec) || 0));
    const lookAheadSec = 0.45;
    let base = c.currentTime + 0.03 - safeOff;
    let idx = 0;
    while (idx < notes.length && notes[idx].startSec < safeOff - 0.01) idx++;

    const pump = () => {
      if (token !== schedToken) {
        if (streamTimer) { clearInterval(streamTimer); streamTimer = null; }
        return;
      }
      const now = c.currentTime;
      const horizon = now + lookAheadSec;
      while (idx < notes.length) {
        const note = notes[idx];
        const when = base + note.startSec;
        if (when > horizon) break;
        if (when >= now - 0.05) {
          playNote(note, base);
        }
        idx++;
      }
      if (idx >= notes.length && now >= base + totalSec + 0.04) {
        if (loop) {
          base = now + 0.03;
          idx = 0;
        } else {
          if (streamTimer) { clearInterval(streamTimer); streamTimer = null; }
        }
      }
    };

    pump();
    streamTimer = setInterval(pump, 45);
  }

  function tone(freq, ms = 180) {
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const f = Math.max(40, Math.min(8000, Number(freq) || 440));
    const dur = Math.max(0.02, Math.min(5, (Number(ms) || 180) / 1000));
    const start = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.55, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(sfxGain);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  function playMml(mml, loop = false) {
    stop();
    const token = schedToken;
    const seq = parseMml(mml);
    if (seq.notes.length) scheduleSequence(seq, Boolean(loop), token);
  }

  async function playMidi(nameOrUrl, loop = false) {
    stop();
    const token = schedToken;
    const raw = String(nameOrUrl || '').trim();
    if (!raw) return;
    try {
      let bytes = await loadMidiFile(raw);
      if (!bytes) {
        const url = /^https?:|^\//.test(raw) ? raw : `/music/${raw}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`MIDI „${raw}“ nicht gefunden (im 🎵 Musik-Menü hochladen).`);
        bytes = new Uint8Array(await res.arrayBuffer());
      }
      if (token !== schedToken) return;
      const seq = parseMidi(bytes);
      const neededVoices = [...new Set(seq.notes.map((n) => n.voice).filter((v) => INSTRUMENT_SAMPLES[v]))];
      await Promise.all(neededVoices.map((v) => preloadInstrument(v)));
      if (token !== schedToken) return;
      scheduleSequence(seq, Boolean(loop), token);
      onStatus?.(`♪ Spiele „${raw}“ (${seq.notes.length} Noten)…`);
    } catch (err) {
      if (token === schedToken) onStatus?.(err.message || 'MIDI konnte nicht abgespielt werden.', true);
    }
  }

  function playStudioNote(midi, durSec = 0.25, { wave = 'triangle', voice = null, vel = 0.78, isDrum = false, when = null } = {}) {
    const c = ensureContext();
    if (!c || !master) return;
    const start = when !== null ? Math.max(c.currentTime, when) : c.currentTime + 0.004;
    const safeVel = Math.max(0.05, Math.min(1, Number(vel) || 0.75));
    if (sfSynth?.isReady?.()) {
      const dur = Math.max(0.04, Math.min(8, Number(durSec) || 0.25));
      const ok = sfSynth.playNote(midi, start, dur, safeVel, {
        program: VOICE_TO_PROGRAM[voice] ?? 0,
        ch: isDrum ? 9 : 0,
        isDrum,
      });
      if (ok) return;
    }

    if (isDrum) {
      if (playDrumSample(midi, start, safeVel)) return;
      preloadInstrument('drums');
      if (midi === 35 || midi === 36) {
        // Kick
        playToneOn(master, 145, start, 0.16, { type: 'sine', gain: safeVel * 0.95, endFreq: 42 });
      } else if (midi === 38 || midi === 40) {
        // Snare
        playNoiseOn(master, start, 0.12, { filterType: 'highpass', freq: 1200, q: 0.7, gain: safeVel * 0.65 });
        playToneOn(master, 190, start, 0.08, { type: 'triangle', gain: safeVel * 0.5, endFreq: 95 });
      } else if (midi === 39) {
        // Clap
        playNoiseOn(master, start, 0.05, { filterType: 'bandpass', freq: 1600, q: 1.4, gain: safeVel * 0.55 });
        playNoiseOn(master, start + 0.018, 0.09, { filterType: 'bandpass', freq: 1850, q: 1.1, gain: safeVel * 0.6 });
      } else {
        // Hi-Hat (42/44/46/etc.)
        playNoiseOn(master, start, 0.055, { filterType: 'highpass', freq: 5200, q: 0.8, gain: safeVel * 0.42 });
      }
      return;
    }
    const dur = Math.max(0.04, Math.min(6, Number(durSec) || 0.25));
    const sampleKey = resolveSampleVoice(voice);
    if (sampleKey) {
      const hit = getLoadedBuffer(sampleKey, midi);
      if (hit) {
        playSampleBuffer(hit.buf, start, dur, safeVel, hit.playbackRate, sampleKey);
        return;
      }
      preloadInstrument(sampleKey);
      if (sampleKey === 'piano') { playSynthPiano(midi, start, dur, safeVel); return; }
    }
    const osc = c.createOscillator();
    const g = c.createGain();
    const resolvedWave = VOICE_MAP[wave] || wave || 'triangle';
    osc.type = resolvedWave;
    osc.frequency.setValueAtTime(midiToFreq(midi), start);
    const peak = resolvedWave === 'sawtooth' || resolvedWave === 'square' ? safeVel * 0.34 : safeVel * 0.7;
    const isBell = voice === 'spieluhr' || voice === 'bell';
    const atk = Math.min(0.012, dur * 0.25);
    const rel = isBell ? dur : Math.min(0.14, dur * 0.25);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + atk);
    if (isBell) {
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.12);
    } else {
      g.gain.setValueAtTime(peak * 0.92, start + Math.max(atk, dur - rel));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.02);
    }
    osc.connect(g).connect(master);
    if (reverbSend && (isBell || voice === 'strings')) g.connect(reverbSend);
    osc.start(start);
    osc.stop(start + dur + (isBell ? 0.16 : 0.05));
    activeNodes.push(osc);
    osc.onended = () => {
      const idx = activeNodes.indexOf(osc);
      if (idx !== -1) activeNodes.splice(idx, 1);
    };
  }

  /**
   * Starts a live held note (noteOn) that sustains as long as the key is held down.
   * Returns a release() function that smoothly damps the note like lifting a piano finger.
   */
  function startLiveNote(midi, { wave = 'triangle', voice = 'piano', vel = 0.85, isDrum = false } = {}) {
    const c = ensureContext();
    if (!c || !master) return () => {};
    const start = c.currentTime + 0.004;
    const safeVel = Math.max(0.05, Math.min(1, Number(vel) || 0.82));

    if (sfSynth?.isReady?.()) {
      const relFn = sfSynth.startLiveNote(midi, {
        program: VOICE_TO_PROGRAM[voice] ?? 0,
        ch: isDrum ? 9 : 0,
        vel: safeVel,
        isDrum,
      });
      if (relFn) return relFn;
    }

    if (isDrum) {
      playStudioNote(midi, 0.16, { wave, voice, vel: safeVel, isDrum: true, when: start });
      return () => {};
    }

    let released = false;
    const removeNode = (node) => {
      const idx = activeNodes.indexOf(node);
      if (idx !== -1) activeNodes.splice(idx, 1);
    };

    // Real sampled instrument sustain (piano, guitar, strings, organ, flute, trumpet, bass, spieluhr)
    const sampleKey = resolveSampleVoice(voice);
    if (sampleKey) {
      const hit = getLoadedBuffer(sampleKey, midi);
      if (hit) {
        const rate = Math.max(0.25, Math.min(4, hit.playbackRate));
        const src = c.createBufferSource();
        src.buffer = hit.buf;
        src.playbackRate.value = rate;
        const g = c.createGain();
        const gainMult = sampleKey === 'strings' ? 0.68 : sampleKey === 'organ' ? 0.72 : sampleKey === 'trumpet' ? 0.7 : sampleKey === 'flute' ? 0.82 : sampleKey === 'guitar' ? 0.95 : sampleKey === 'bass' ? 0.92 : sampleKey === 'spieluhr' ? 0.8 : 0.92;
        const peak = Math.max(0.05, Math.min(1.05, safeVel * gainMult));
        const atk = sampleKey === 'strings' ? 0.045 : sampleKey === 'flute' ? 0.025 : 0.008;
        const rel = sampleKey === 'guitar' || sampleKey === 'bass' || sampleKey === 'spieluhr' ? 0.35 : 0.28;
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(peak, start + atk);
        src.connect(g);
        g.connect(master);
        if (reverbSend && sampleKey !== 'trumpet' && sampleKey !== 'bass') g.connect(reverbSend);
        src.start(start);
        activeNodes.push(src);
        src.onended = () => removeNode(src);
        return () => {
          if (released) return;
          released = true;
          const now = c.currentTime;
          try {
            g.gain.cancelScheduledValues(now);
            g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
            g.gain.exponentialRampToValueAtTime(0.0001, now + rel);
            src.stop(now + rel + 0.04);
          } catch {}
        };
      }
      preloadInstrument(sampleKey);
    }

    // Synth Piano fallback: warm multi-harmonic sustain + hammer click until release
    if (voice === 'piano') {
      const freq = midiToFreq(midi);
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(5200, freq * 6 + 900), start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 2.1), start + 0.9);
      filter.Q.value = 0.8;

      const env = c.createGain();
      const peak = Math.max(0.08, Math.min(1, safeVel * 0.62));
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(peak, start + 0.008);
      env.gain.exponentialRampToValueAtTime(peak * 0.48, start + 0.25);

      const oscs = [];
      for (const o of [
        { type: 'triangle', ratio: 1, detune: -3, gain: 0.72 },
        { type: 'sine', ratio: 1, detune: 3, gain: 0.42 },
        { type: 'sine', ratio: 2, detune: 0, gain: 0.22 },
        { type: 'sine', ratio: 3, detune: 1, gain: 0.08 },
      ]) {
        const osc = c.createOscillator();
        const og = c.createGain();
        osc.type = o.type;
        osc.frequency.setValueAtTime(freq * o.ratio, start);
        osc.detune.value = o.detune;
        og.gain.value = o.gain;
        osc.connect(og).connect(filter);
        osc.start(start);
        activeNodes.push(osc);
        oscs.push(osc);
        osc.onended = () => removeNode(osc);
      }
      playNoiseOn(filter, start, 0.022, { filterType: 'bandpass', freq: Math.min(4000, freq * 3 + 700), q: 1.5, gain: safeVel * 0.14 });
      filter.connect(env);
      env.connect(master);
      if (reverbSend) env.connect(reverbSend);
      return () => {
        if (released) return;
        released = true;
        const now = c.currentTime;
        try {
          env.gain.cancelScheduledValues(now);
          env.gain.setValueAtTime(Math.max(0.0001, env.gain.value), now);
          env.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
          for (const osc of oscs) osc.stop(now + 0.36);
        } catch {}
      };
    }

    // All other melodic instruments: clean sustain until release()
    const osc = c.createOscillator();
    const g = c.createGain();
    const resolvedWave = VOICE_MAP[wave] || wave || 'triangle';
    osc.type = resolvedWave;
    osc.frequency.setValueAtTime(midiToFreq(midi), start);
    const peak = resolvedWave === 'sawtooth' || resolvedWave === 'square' ? safeVel * 0.32 : safeVel * 0.68;
    const relSec = voice === 'spieluhr' || voice === 'bell' ? 0.55 : 0.18;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.012);
    osc.connect(g).connect(master);
    if (reverbSend && (voice === 'spieluhr' || voice === 'bell' || voice === 'strings')) g.connect(reverbSend);
    osc.start(start);
    activeNodes.push(osc);
    osc.onended = () => removeNode(osc);
    return () => {
      if (released) return;
      released = true;
      const now = c.currentTime;
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + relSec);
        osc.stop(now + relSec + 0.04);
      } catch {}
    };
  }

  async function playParsedMidi(seq, { loop = false, offsetSec = 0 } = {}) {
    stop();
    const token = schedToken;
    if (!seq?.notes?.length) return false;
    if (!sfSynth?.isReady?.()) {
      const neededVoices = [...new Set(seq.notes.map((n) => (n.isDrum || n.ch === 9) ? 'drums' : resolveSampleVoice(n.voice)).filter(Boolean))];
      await Promise.all(neededVoices.map((v) => preloadInstrument(v)));
    }
    if (token !== schedToken) return false;
    scheduleSequence(seq, Boolean(loop), token, offsetSec);
    return true;
  }

  return {
    tone,
    beep: () => tone(880, 180),
    playSfx,
    playMml,
    playMidi,
    playParsedMidi,
    playStudioNote,
    startLiveNote,
    preloadPiano,
    preloadInstrument,
    setSoundFontSynth: (sf) => { sfSynth = sf || null; },
    getAudioContext: () => ensureContext(),
    getMasterBus: () => { ensureContext(); return master; },
    isPianoSampled: () => (instBuffers.get('piano')?.size || 0) > 0,
    getAudioTime: () => { const c = ensureContext(); return c ? c.currentTime : 0; },
    duckMusic,
    setMusicDucked,
    stop,
    setVolume,
    setSfxVolume,
    getVolume: () => Math.round(volume * 100),
    getSfxVolume: () => Math.round(sfxVolume * 100),
    isPlaying: () => activeNodes.length > 0 || loopTimer !== null || streamTimer !== null,
  };
}

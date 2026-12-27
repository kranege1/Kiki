/* Kiki Audio Engine: Web Audio synthesizer, BASIC MML (PLAY/TONE) & Standard MIDI (.mid) parser */

const MIDI_STORE_KEY = 'ks_basic_midis';
const DB_NAME = 'kiki_audio_db';
const DB_STORE = 'midis';

const NOTE_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };

const VOICE_MAP = {
  piano: 'triangle',
  bell: 'sine',
  spieluhr: 'sine',
  synth: 'sawtooth',
  retro: 'square',
  chiptune: 'square',
  organ: 'triangle',
  bass: 'triangle',
  strings: 'sawtooth',
};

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
      if (v) tempo = Math.max(40, Math.min(260, v));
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
      continue;
    }
    if (up === 'N') {
      i++;
      const n = readInt();
      const beatSec = 60 / tempo;
      const dur = (4 / defaultLen) * beatSec;
      if (n !== null && n > 0 && n <= 127) {
        notes.push({ midi: n, startSec: timeSec, durSec: dur * 0.9, vel: 0.72, wave });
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
        notes.push({ midi, startSec: timeSec, durSec: dur * 0.9, vel: 0.72, wave });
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
        activeNotes.set(key, { tick, ch, midi: d1, vel: d2 / 127, wave: programToWave(channelProgram[ch]) });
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
      return { midi: e.midi, startSec, durSec, vel: e.vel, wave: e.wave, isDrum: e.ch === 9 };
    })
    .sort((a, b) => a.startSec - b.startSec);

  const totalSec = notes.reduce((mx, n) => Math.max(mx, n.startSec + n.durSec), 0.1);
  return { notes, totalSec, numTracks };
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

export function createAudioEngine({ onStatus } = {}) {
  let ctx = null;
  let master = null;
  let volume = 0.6;
  let activeNodes = [];
  let loopTimer = null;
  let schedToken = 0;

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!ctx) {
      ctx = new AudioCtor();
      master = ctx.createGain();
      master.gain.value = volume * 0.25;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function stop() {
    schedToken += 1;
    if (loopTimer) { clearTimeout(loopTimer); loopTimer = null; }
    const nodes = activeNodes;
    activeNodes = [];
    for (const n of nodes) {
      try { n.stop(); } catch {}
      try { n.disconnect(); } catch {}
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

  function playNote(note, baseTime) {
    const c = ensureContext();
    if (!c || !master) return;
    const start = baseTime + note.startSec;
    const dur = Math.max(0.03, note.durSec);
    const vel = Math.max(0.05, Math.min(1, note.vel ?? 0.7));

    if (note.isDrum) {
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

    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = note.wave || 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(note.midi), start);
    const peak = note.wave === 'sawtooth' || note.wave === 'square' ? vel * 0.3 : vel * 0.65;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.03);
    activeNodes.push(osc);
  }

  function scheduleSequence(seq, loop = false, token = schedToken) {
    const c = ensureContext();
    if (!c || !seq?.notes?.length) return;
    const base = c.currentTime + 0.03;
    // Cap polyphonic note scheduling per pass for huge MIDI files
    for (const note of seq.notes.slice(0, 3000)) {
      if (token !== schedToken) return;
      playNote(note, base);
    }
    const waitMs = Math.max(80, Math.round(seq.totalSec * 1000) + 40);
    if (loop) {
      loopTimer = setTimeout(() => {
        if (token !== schedToken) return;
        activeNodes = [];
        scheduleSequence(seq, true, token);
      }, waitMs);
    } else {
      loopTimer = setTimeout(() => {
        if (token === schedToken) activeNodes = [];
      }, waitMs);
    }
  }

  function tone(freq, ms = 180) {
    const c = ensureContext();
    if (!c || !master) return;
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
    osc.connect(g).connect(master);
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
      scheduleSequence(seq, Boolean(loop), token);
      onStatus?.(`♪ Spiele „${raw}“ (${seq.notes.length} Noten)…`);
    } catch (err) {
      if (token === schedToken) onStatus?.(err.message || 'MIDI konnte nicht abgespielt werden.', true);
    }
  }

  return {
    tone,
    beep: () => tone(880, 180),
    playMml,
    playMidi,
    stop,
    setVolume,
    getVolume: () => Math.round(volume * 100),
    isPlaying: () => activeNodes.length > 0 || loopTimer !== null,
  };
}

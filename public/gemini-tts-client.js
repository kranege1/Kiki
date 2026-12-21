/* --- Shared Gemini TTS client for main Chat (reuses /api/readalong/tts) --- */

const VOICE_KEY = 'ks_chat_tts_voice';

export const CHAT_GEMINI_VOICES = [
  { id: 'Leda', label: '✨ Gemini: Leda (lebendig)' },
  { id: 'Aoede', label: '✨ Gemini: Aoede (natürlich)' },
  { id: 'Zephyr', label: '✨ Gemini: Zephyr (klar)' },
  { id: 'Puck', label: '✨ Gemini: Puck (fröhlich)' },
  { id: 'Kore', label: '✨ Gemini: Kore (deutlich)' },
];

const memoryCache = new Map();
const MAX_CACHE = 24;
const IDB_NAME = 'kiki-tts-cache';
const IDB_STORE = 'clips';
const MAX_IDB_CLIPS = 80;
let activeAudio = null;
let activeUrl = null;
let activeController = null;
// Reuse one Audio element unlocked during the user tap so iOS/iPadOS Safari allows playback after async fetch
let sharedAudio = null;
function getUnlockedAudio() {
  if (!sharedAudio && typeof Audio !== 'undefined') {
    sharedAudio = new Audio();
    sharedAudio.setAttribute('playsinline', '');
  }
  return sharedAudio;
}

function openTtsDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          const store = db.createObjectStore(IDB_STORE, { keyPath: 'key' });
          store.createIndex('usedAt', 'usedAt');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetClip(key) {
  const db = await openTtsDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const rec = req.result;
        if (!rec?.blob) return resolve(null);
        // Touch usedAt for simple LRU eviction
        try { store.put({ ...rec, usedAt: Date.now() }); } catch {}
        resolve(rec.blob);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPutClip(key, blob) {
  const db = await openTtsDb();
  if (!db || !blob) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    store.put({ key, blob, usedAt: Date.now() });
    const countReq = store.count();
    countReq.onsuccess = () => {
      if (countReq.result <= MAX_IDB_CLIPS) return;
      const toDelete = countReq.result - MAX_IDB_CLIPS;
      const idx = store.index('usedAt');
      let removed = 0;
      const cur = idx.openCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c || removed >= toDelete) return;
        c.delete();
        removed += 1;
        c.continue();
      };
    };
  } catch {}
}

export function getChatTtsVoice() {
  try {
    const v = localStorage.getItem(VOICE_KEY);
    if (v === 'system') return 'system';
    if (CHAT_GEMINI_VOICES.some((g) => g.id === v)) return v;
    return 'Leda'; // default to natural Gemini voice instead of Anna
  } catch {
    return 'Leda';
  }
}

export function setChatTtsVoice(voice) {
  try {
    localStorage.setItem(VOICE_KEY, voice || 'Leda');
  } catch {}
}

export function isGeminiPlaying() {
  return Boolean(activeAudio && !activeAudio.ended);
}

export function isGeminiPaused() {
  return Boolean(activeAudio && activeAudio.paused && activeAudio.currentTime > 0 && !activeAudio.ended);
}

export function pauseGeminiSpeech() {
  if (activeAudio && !activeAudio.paused) {
    try { activeAudio.pause(); } catch {}
    return true;
  }
  return false;
}

export function resumeGeminiSpeech() {
  if (activeAudio && activeAudio.paused && !activeAudio.ended) {
    try { activeAudio.play(); } catch {}
    return true;
  }
  return false;
}

export function stopGeminiSpeech() {
  if (activeController) {
    try { activeController.abort(); } catch {}
    activeController = null;
  }
  if (activeAudio) {
    try {
      activeAudio.onerror = null;
      activeAudio.onended = null;
      activeAudio.ontimeupdate = null;
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {}
    activeAudio = null;
  }
  if (activeUrl) {
    try { URL.revokeObjectURL(activeUrl); } catch {}
    activeUrl = null;
  }
}

export async function speakWithGemini(text, { childId, voice = 'Leda', onStatus, onLoading, onPlaying, onProgress, onEnd, onError } = {}) {
  stopGeminiSpeech();
  const clean = String(text || '').trim().slice(0, 1200);
  if (!clean) {
    onEnd?.();
    return;
  }
  if (!childId) {
    onError?.(new Error('Bitte zuerst ein Profil wählen.'));
    return;
  }

  const audio = getUnlockedAudio() || new Audio();
  // Prime audio element synchronously inside the user gesture before any await
  try {
    audio.onerror = null;
    audio.onended = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  } catch {}
  activeAudio = audio;

  const cacheKey = `${voice}::${clean}`;
  let blob = memoryCache.get(cacheKey);
  let fromSaved = Boolean(blob);
  const controller = new AbortController();
  activeController = controller;

  try {
    if (!blob) {
      blob = await idbGetClip(cacheKey);
      if (blob) {
        fromSaved = true;
        if (memoryCache.size >= MAX_CACHE) {
          memoryCache.delete(memoryCache.keys().next().value);
        }
        memoryCache.set(cacheKey, blob);
      }
    }
    if (controller.signal.aborted) return;

    if (!blob) {
      onLoading?.();
      onStatus?.(`⏳ Gemini (${voice}) lädt …`);
      const res = await fetch('/api/readalong/tts', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ childId, text: clean, voice }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Gemini-Stimme nicht verfügbar.');
      }
      const bin = atob(data.audioBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      if (memoryCache.size >= MAX_CACHE) {
        memoryCache.delete(memoryCache.keys().next().value);
      }
      memoryCache.set(cacheKey, blob);
      idbPutClip(cacheKey, blob);
    }

    if (controller.signal.aborted) return;
    const url = URL.createObjectURL(blob);
    activeUrl = url;
    audio.src = url;
    activeAudio = audio;
    audio.ontimeupdate = () => {
      if (activeAudio !== audio || !audio.duration) return;
      onProgress?.(Math.min(1, audio.currentTime / audio.duration));
    };
    audio.onplay = () => {
      if (activeAudio === audio) onPlaying?.();
    };
    audio.onended = () => {
      if (activeAudio === audio) {
        onProgress?.(1);
        stopGeminiSpeech();
      }
      onEnd?.();
    };
    audio.onerror = () => {
      if (activeAudio !== audio) return;
      const code = audio.error?.code;
      stopGeminiSpeech();
      if (fromSaved) {
        memoryCache.delete(cacheKey);
        try { idbOpen().then((db) => db?.transaction?.(IDB_STORE, 'readwrite').objectStore(IDB_STORE).delete(cacheKey)); } catch {}
      }
      onError?.(new Error(`Audio-Wiedergabe fehlgeschlagen${code ? ` (Code ${code})` : ''}.`));
    };
    onStatus?.(fromSaved ? `🔊 Gespeichertes Audio (${voice}) …` : `🔊 Spricht (${voice}) …`);
    onPlaying?.();
    await audio.play();
  } catch (err) {
    if (err?.name === 'AbortError') return;
    stopGeminiSpeech();
    onError?.(err);
  } finally {
    if (activeController === controller) activeController = null;
  }
}

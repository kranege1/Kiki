/* --- Lazy-loaded local German/Multilingual TTS via phonon-tts (WASM) --- */

const ENGINE_KEY = 'ks_tts_engine';
const CDN_URLS = [
  'https://esm.sh/phonon-tts',
  'https://cdn.jsdelivr.net/npm/phonon-tts/+esm',
];

let ttsPromise = null;
let ttsInstance = null;
let currentAudio = null;
let currentObjectUrl = null;
let abortFlag = false;

export function getChatTtsEngine() {
  try {
    return localStorage.getItem(ENGINE_KEY) === 'phonon' ? 'phonon' : 'system';
  } catch {
    return 'system';
  }
}

export function setChatTtsEngine(engine) {
  try {
    localStorage.setItem(ENGINE_KEY, engine === 'phonon' ? 'phonon' : 'system');
  } catch {}
}

export function isPhononLoaded() {
  return Boolean(ttsInstance);
}

export function stopPhonon() {
  abortFlag = true;
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {}
    currentAudio = null;
  }
  if (currentObjectUrl) {
    try { URL.revokeObjectURL(currentObjectUrl); } catch {}
    currentObjectUrl = null;
  }
}

async function importPhonon() {
  let lastErr = null;
  for (const url of CDN_URLS) {
    try {
      const mod = await import(/* @vite-ignore */ url);
      if (mod?.PhononTTS) return mod.PhononTTS;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('phonon-tts konnte nicht geladen werden.');
}

export async function ensurePhonon({ lang = 'de', onStatus } = {}) {
  if (ttsInstance) return ttsInstance;
  if (ttsPromise) return ttsPromise;
  ttsPromise = (async () => {
    onStatus?.('Lade Phonon-Stimme (~75 MB, nur beim 1. Mal) …');
    const PhononTTS = await importPhonon();
    const instance = await PhononTTS.load({
      lang: String(lang || 'de').slice(0, 2).toLowerCase(),
      onProgress: (info) => {
        if (typeof info === 'number') {
          onStatus?.(`Lade Phonon-Stimme … ${Math.round(info * 100)} %`);
        } else if (info?.loaded && info?.total) {
          onStatus?.(`Lade Phonon-Stimme … ${Math.round((info.loaded / info.total) * 100)} %`);
        }
      },
    });
    ttsInstance = instance;
    return instance;
  })();
  try {
    return await ttsPromise;
  } catch (err) {
    ttsPromise = null;
    throw err;
  }
}

export async function speakWithPhonon(text, { lang = 'de', onStatus, onEnd, onError } = {}) {
  stopPhonon();
  abortFlag = false;
  const clean = String(text || '').trim();
  if (!clean) {
    onEnd?.();
    return;
  }
  try {
    const tts = await ensurePhonon({ lang, onStatus });
    if (abortFlag) return;
    onStatus?.('Erzeuge Sprache lokal …');
    const wav = await tts.synthWav(clean);
    if (abortFlag) return;
    const blob = wav instanceof Blob ? wav : new Blob([wav], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    currentObjectUrl = url;
    const audio = new Audio(url);
    currentAudio = audio;
    audio.onended = () => {
      if (currentAudio === audio) stopPhonon();
      onEnd?.();
    };
    audio.onerror = () => {
      if (currentAudio === audio) stopPhonon();
      onError?.(new Error('Audio-Wiedergabe fehlgeschlagen.'));
    };
    onStatus?.('Spricht (Phonon lokal) …');
    await audio.play();
  } catch (err) {
    stopPhonon();
    onError?.(err);
  }
}

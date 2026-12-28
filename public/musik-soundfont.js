/* Local SoundFont (.sf2 / .sf3 / .dls) loader & Web Audio WorkletSynthesizer wrapper
 * Powered by spessasynth_lib (Apache-2.0, vendored under /vendor/spessasynth/).
 * Uploaded SoundFonts stay 100% local on the user's device in IndexedDB.
 */

const SF_DB_NAME = 'kiki_soundfont_db';
const SF_STORE = 'soundfonts';
const SF_KEY = 'active';
const SF_BANK_ID = 'main';

function openSfDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB nicht verfügbar'));
      return;
    }
    const req = indexedDB.open(SF_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SF_STORE)) db.createObjectStore(SF_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveSoundFontToDb(name, buffer) {
  const db = await openSfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SF_STORE, 'readwrite');
    tx.objectStore(SF_STORE).put({ name, size: buffer.byteLength, buffer, savedAt: Date.now() }, SF_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadSoundFontFromDb() {
  const db = await openSfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SF_STORE, 'readonly');
    const req = tx.objectStore(SF_STORE).get(SF_KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function clearSoundFontFromDb() {
  const db = await openSfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SF_STORE, 'readwrite');
    tx.objectStore(SF_STORE).delete(SF_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function createSoundFontEngine() {
  let ctx = null;
  let synth = null;
  let workletLoaded = false;
  let ready = false;
  let bankName = '';
  let bankSize = 0;
  let outGain = null;
  let chPrograms = new Int16Array(16).fill(-1);
  let pendingTimers = new Set();
  let libPromise = null;

  function loadLib() {
    if (!libPromise) libPromise = import('/vendor/spessasynth/spessasynth_lib.mjs');
    return libPromise;
  }

  function resetChannels() {
    chPrograms.fill(-1);
    if (!synth) return;
    for (let ch = 0; ch < 16; ch++) {
      try {
        // Ensure standard GM drums on channel 9 only
        synth.controllerChange(ch, 121, 0); // reset all controllers
        synth.controllerChange(ch, 7, 112); // channel volume
        synth.controllerChange(ch, 91, ch === 9 ? 18 : 42); // pleasant reverb send
      } catch {}
    }
  }

  function ensureProgram(ch, program, isDrum) {
    if (!synth) return;
    const safeCh = isDrum ? 9 : Math.max(0, Math.min(15, ch === 9 ? 0 : ch));
    if (safeCh === 9) return; // channel 9 is GM drums
    const safeProg = Math.max(0, Math.min(127, Number(program) || 0));
    if (chPrograms[safeCh] !== safeProg) {
      chPrograms[safeCh] = safeProg;
      try { synth.programChange(safeCh, safeProg); } catch {}
    }
  }

  async function initAndLoad(audioCtx, destination, name, arrayBuffer) {
    if (!audioCtx || !destination) throw new Error('AudioContext fehlt.');
    ctx = audioCtx;
    const { WorkletSynthesizer } = await loadLib();
    if (!workletLoaded) {
      await ctx.audioWorklet.addModule('/vendor/spessasynth/spessasynth_processor.min.js');
      workletLoaded = true;
    }
    if (!synth) {
      synth = new WorkletSynthesizer(ctx);
      outGain = ctx.createGain();
      outGain.gain.value = 1.15;
      synth.connect(outGain);
      outGain.connect(destination);
    }
    await synth.isReady;
    // Copy buffer because ArrayBuffer may be detached on postMessage to AudioWorklet
    const copy = arrayBuffer.slice(0);
    if (ready) {
      try { await synth.soundBankManager.deleteSoundBank(SF_BANK_ID); } catch {}
    }
    await synth.soundBankManager.addSoundBank(copy, SF_BANK_ID);
    await synth.isReady;
    resetChannels();
    ready = true;
    bankName = String(name || 'SoundFont.sf2');
    bankSize = arrayBuffer.byteLength;
    return { name: bankName, size: bankSize };
  }

  function unload() {
    stopAll();
    ready = false;
    bankName = '';
    bankSize = 0;
    if (synth) {
      try { synth.soundBankManager.deleteSoundBank(SF_BANK_ID); } catch {}
    }
  }

  function stopAll() {
    for (const id of pendingTimers) clearTimeout(id);
    pendingTimers.clear();
    if (synth && ready) {
      try { synth.stopAll(false); } catch {}
    }
  }

  function playNote(midi, startAudioTime, durSec, vel = 0.82, { program = 0, ch = 0, isDrum = false } = {}) {
    if (!synth || !ready || !ctx) return false;
    const safeMidi = Math.max(0, Math.min(127, Math.round(Number(midi) || 60)));
    const safeVel = Math.max(12, Math.min(127, Math.round((Number(vel) || 0.8) * 127)));
    const safeCh = isDrum ? 9 : Math.max(0, Math.min(15, ch === 9 ? 0 : ch));
    const safeDur = Math.max(0.05, Math.min(12, Number(durSec) || 0.25));
    const now = ctx.currentTime;
    const delayMs = Math.max(0, (startAudioTime - now) * 1000);
    const offMs = delayMs + safeDur * 1000;

    const triggerOn = () => {
      if (!ready || !synth) return;
      ensureProgram(safeCh, program, isDrum);
      try { synth.noteOn(safeCh, safeMidi, safeVel); } catch {}
    };
    const triggerOff = () => {
      if (!ready || !synth) return;
      try { synth.noteOff(safeCh, safeMidi); } catch {}
    };

    if (delayMs <= 12) {
      triggerOn();
    } else {
      const tOn = setTimeout(() => { pendingTimers.delete(tOn); triggerOn(); }, delayMs);
      pendingTimers.add(tOn);
    }
    const tOff = setTimeout(() => { pendingTimers.delete(tOff); triggerOff(); }, offMs);
    pendingTimers.add(tOff);
    return true;
  }

  function startLiveNote(midi, { program = 0, ch = 0, vel = 0.85, isDrum = false } = {}) {
    if (!synth || !ready) return null;
    const safeMidi = Math.max(0, Math.min(127, Math.round(Number(midi) || 60)));
    const safeVel = Math.max(12, Math.min(127, Math.round((Number(vel) || 0.85) * 127)));
    const safeCh = isDrum ? 9 : Math.max(0, Math.min(15, ch === 9 ? 0 : ch));
    ensureProgram(safeCh, program, isDrum);
    try { synth.noteOn(safeCh, safeMidi, safeVel); } catch {}
    let released = false;
    return () => {
      if (released) return;
      released = true;
      try { synth.noteOff(safeCh, safeMidi); } catch {}
    };
  }

  function setReverbWet(amount = 42) {
    if (!synth || !ready) return;
    const v = Math.max(0, Math.min(127, Math.round(amount)));
    for (let ch = 0; ch < 16; ch++) {
      if (ch === 9) continue;
      try { synth.controllerChange(ch, 91, v); } catch {}
    }
  }

  return {
    initAndLoad,
    unload,
    stopAll,
    playNote,
    startLiveNote,
    setReverbWet,
    isReady: () => ready,
    getInfo: () => ({ ready, name: bankName, size: bankSize }),
  };
}

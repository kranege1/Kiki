import { speakWithPhonon, stopPhonon } from '/phonon-tts-client.js';
import {
  tokenizeReadAlongText,
  matchSpokenWords,
  splitIntoSyllables,
  scoreWordRead,
  READALONG_BADGES,
  computeUnlockedBadges,
  DEFAULT_STARTER_TEXTS,
  DEFAULT_REWARDS,
  isFillerWord,
  computeFocusBlocks,
} from '/readalong-core.js';

const $ = (sel) => document.querySelector(sel);

const state = {
  child: null,
  texts: [],
  folders: [],
  activeFolder: 'all',
  rewards: [...DEFAULT_REWARDS],
  stats: { points: 0, stars: 0, wordsRead: 0, textsCompleted: 0, bestStreak: 0 },
  redemptions: [],
  activeTextId: null,
  tokens: [],
  wordStates: [], // 'pending' | 'done' | 'assisted'
  currentIndex: 0,
  streak: 0,
  stuckTimer: null,
  wordAssistedThisStep: false,
  listening: false,
  recognition: null,
  audioStream: null,
  audioCtx: null,
  meterRaf: null,
  parentShopUnlocked: false,
};

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const AVATARS = { fox: '🦊', owl: '🦉', bear: '🐻', cat: '🐱', dino: '🦕', rocket: '🚀' };

function getActiveChildId() {
  return localStorage.getItem('ks_child_id') || '';
}

/* ----------------------------- TTS Helper ----------------------------- */

function setReadAllButton(active) {
  state.readingAll = active;
  const btn = $('#readAllBtn');
  if (!btn) return;
  btn.textContent = active ? '⏹ Vorlesen stoppen' : '🔊 Text vorlesen';
  btn.classList.toggle('is-active', active);
}

function clearReadingHighlight() {
  clearTimeout(state.readFallbackTimer);
  state.readFallbackTimer = null;
  for (const el of document.querySelectorAll('.ra-word.is-reading')) {
    el.classList.remove('is-reading');
  }
}

function keepWordInView(el) {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight || document.documentElement.clientHeight;
  if (rect.top < 70 || rect.bottom > vh - 70) {
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

function highlightReadingWord(idx) {
  for (const el of document.querySelectorAll('.ra-word.is-reading')) {
    el.classList.remove('is-reading');
  }
  updateFocusVisibility(idx);
  const el = document.getElementById(`word-${idx}`);
  if (el) {
    el.classList.add('is-reading');
    keepWordInView(el);
  }
}

const GEMINI_VOICES = [
  { id: 'Leda', label: '✨ Gemini: Leda (lebendig)' },
  { id: 'Aoede', label: '✨ Gemini: Aoede (natürlich)' },
  { id: 'Zephyr', label: '✨ Gemini: Zephyr (klar)' },
  { id: 'Puck', label: '✨ Gemini: Puck (fröhlich)' },
  { id: 'Kore', label: '✨ Gemini: Kore (deutlich)' },
  { id: 'Fenrir', label: '✨ Gemini: Fenrir (energiegeladen)' },
  { id: 'Charon', label: '✨ Gemini: Charon (ruhig)' },
  { id: 'Sulafat', label: '✨ Gemini: Sulafat (warm)' },
];

let cachedVoices = [];
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const loadVoices = () => {
    cachedVoices = window.speechSynthesis.getVoices() || [];
    if (typeof populateVoiceSelect === 'function') populateVoiceSelect();
  };
  loadVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

function populateVoiceSelect() {
  const sel = $('#ttsVoiceSelect');
  if (!sel) return;
  const saved = localStorage.getItem('ra_tts_voice') || 'browser';
  const item = getActiveText();
  const prefix = (item?.lang || 'de-DE').slice(0, 2).toLowerCase();
  const voices = cachedVoices.length ? cachedVoices : (window.speechSynthesis?.getVoices?.() || []);
  const sysMatching = voices
    .filter((v) => String(v.lang || '').toLowerCase().startsWith(prefix))
    .slice(0, 10);
  sel.innerHTML = [
    `<option value="browser">🔊 System-Stimme (automatisch)</option>`,
    `<option value="phonon">⚡ Phonon (lokal, DE – offline)</option>`,
    ...GEMINI_VOICES.map((g) => `<option value="gemini:${g.id}">${g.label}</option>`),
    ...sysMatching.map((v) => `<option value="sys:${esc(v.name)}">🗣️ ${esc(v.name)}</option>`),
  ].join('');
  if ([...sel.options].some((o) => o.value === saved)) sel.value = saved;
}

function stopSpeaking() {
  stopPhonon();
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
  if (state.geminiAudio) {
    try {
      state.geminiAudio.pause();
      URL.revokeObjectURL(state.geminiAudio.src);
    } catch {}
    state.geminiAudio = null;
  }
  state.geminiAbort?.abort();
  state.geminiAbort = null;
  clearReadingHighlight();
  setReadAllButton(false);
}

function pickBestVoice(lang = 'de-DE') {
  if (!('speechSynthesis' in window)) return null;
  const selVal = $('#ttsVoiceSelect')?.value || '';
  const voices = cachedVoices.length ? cachedVoices : (window.speechSynthesis.getVoices() || []);
  if (selVal.startsWith('sys:')) {
    const exact = voices.find((v) => v.name === selVal.slice(4));
    if (exact) return exact;
  }
  const prefix = lang.slice(0, 2).toLowerCase();
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (!matching.length) return null;
  const score = (v) => {
    const n = String(v.name || '').toLowerCase();
    let s = 0;
    if (/(premium|enhanced|natural|neural|siri|online)/.test(n)) s += 100;
    if (n.includes('google')) s += 70;
    if (/anna|helena|petra|katja|amala|conrad|markus/.test(n)) s += 45;
    if (!v.localService) s += 20;
    return s;
  };
  matching.sort((a, b) => score(b) - score(a));
  return matching[0];
}

function speakText(text, { lang = 'de-DE', rate = 0.9, onEnd = null } = {}) {
  if (!('speechSynthesis' in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = rate;
    const voice = pickBestVoice(lang);
    if (voice) u.voice = voice;
    if (onEnd) {
      u.onend = onEnd;
      u.onerror = onEnd;
    }
    window.speechSynthesis.speak(u);
  } catch {
    if (onEnd) onEnd();
  }
}

function speakWordWithSyllables(token, lang) {
  const syllables = splitIntoSyllables(token.display);
  const toast = $('#syllableToast');
  if (syllables.length > 1) {
    toast.textContent = `🔤 ${syllables.join(' · ')}`;
    toast.hidden = false;
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => { toast.hidden = true; }, 2600);
  }
  if (!('speechSynthesis' in window)) return;
  setReadAllButton(false);
  const cleanWord = token.display.replace(/[.,!?;:"'()„“‚‘»«]/g, '');
  if (cleanWord) speakText(cleanWord, { lang, rate: 0.82 });
}

/* ----------------------------- Persistence ---------------------------- */

async function loadState() {
  const bootRes = await fetch('/api/bootstrap').catch(() => null);
  const bootData = bootRes && bootRes.ok ? await bootRes.json().catch(() => ({})) : {};
  const children = bootData.children || [];
  const wantedId = getActiveChildId();
  state.child = children.find((c) => c.id === wantedId) || children[0] || null;
  if (!state.child) {
    $('#raChildBadge').textContent = 'Kein Profil gefunden';
    state.texts = [...DEFAULT_STARTER_TEXTS];
    if (!state.activeTextId && state.texts.length) state.activeTextId = state.texts[0].id;
    renderAll();
    return;
  }
  if (state.child.hasPassword && !state.child.unlocked) {
    location.href = '/';
    return;
  }
  localStorage.setItem('ks_child_id', state.child.id);
  const emoji = AVATARS[state.child.avatar] || state.child.avatar || '🦊';
  $('#raChildBadge').textContent = `${emoji} ${state.child.name}`;

  const res = await fetch(`/api/readalong?childId=${encodeURIComponent(state.child.id)}`);
  if (res.status === 401) {
    $('#readStatus').textContent = 'Bitte zuerst im Chat mit deinem Profil anmelden.';
    return;
  }
  const data = await res.json().catch(() => ({}));
  state.texts = Array.isArray(data.texts) && data.texts.length ? data.texts : [...DEFAULT_STARTER_TEXTS];
  state.folders = Array.isArray(data.folders) ? data.folders : [];
  state.rewards = Array.isArray(data.rewards) && data.rewards.length ? data.rewards : [...DEFAULT_REWARDS];
  state.stats = {
    points: Number(data.stats?.points) || 0,
    stars: Number(data.stats?.stars) || 0,
    wordsRead: Number(data.stats?.wordsRead) || 0,
    textsCompleted: Number(data.stats?.textsCompleted) || 0,
    bestStreak: Number(data.stats?.bestStreak) || 0,
  };
  state.redemptions = Array.isArray(data.redemptions) ? data.redemptions : [];
  if (!state.activeTextId && state.texts.length) {
    state.activeTextId = state.texts[0].id;
  }
  renderAll();
}

let saveTimer = null;
async function saveNow() {
  if (!state.child) return;
  clearTimeout(saveTimer);
  try {
    const res = await fetch('/api/readalong', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        childId: state.child.id,
        texts: state.texts,
        folders: state.folders,
        stats: state.stats,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      $('#textImportStatus').textContent = data.error || 'Speichern fehlgeschlagen.';
    }
  } catch {
    $('#textImportStatus').textContent = 'Offline – konnte gerade nicht zentral gespeichert werden.';
  }
}

function scheduleSave() {
  if (!state.child) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
}

/* ----------------------------- Reader Logic --------------------------- */

function getActiveText() {
  return state.texts.find((t) => t.id === state.activeTextId) || state.texts[0] || null;
}

function loadActiveTextIntoReader() {
  stopStuckTimer();
  stopSpeaking();
  if (state.listening) stopListening();
  const item = getActiveText();
  if (!item) {
    $('#readerBox').innerHTML = '<p class="muted">Noch keine Texte vorhanden. Füge unter „Eigene Texte“ einen hinzu.</p>';
    state.tokens = [];
    return;
  }
  state.activeTextId = item.id;
  state.tokens = tokenizeReadAlongText(item.content);
  state.wordStates = state.tokens.map(() => 'pending');
  state.currentIndex = 0;
  state.streak = 0;
  state.wordAssistedThisStep = false;
  $('#doneCard').hidden = true;
  renderReader();
  if (state.listening) startStuckTimer();
}

function updateWordElementClass(idx) {
  const el = document.getElementById(`word-${idx}`);
  if (!el) return;
  el.classList.remove('is-done', 'is-assisted', 'is-missed', 'is-current', 'is-stuck');
  const st = state.wordStates[idx];
  if (st === 'done') el.classList.add('is-done');
  else if (st === 'assisted') el.classList.add('is-assisted');
  else if (st === 'missed') el.classList.add('is-missed');
  else if (idx === state.currentIndex) el.classList.add('is-current');
}

function jumpToFocusBlock(blockIdx) {
  const blocks = state.focusBlocks || [];
  if (blockIdx < 0 || blockIdx >= blocks.length) return;
  stopStuckTimer();
  stopSpeaking();
  const prevIndex = state.currentIndex;
  state.currentIndex = blocks[blockIdx].start;
  state.wordAssistedThisStep = false;
  updateWordElementClass(prevIndex);
  updateWordElementClass(state.currentIndex);
  updateFocusVisibility(state.currentIndex);
  const curEl = document.getElementById(`word-${state.currentIndex}`);
  if (curEl) keepWordInView(curEl);
  if (state.listening) startStuckTimer();
}

function updateFocusVisibility(targetIdx = state.currentIndex) {
  const focusOn = Boolean($('#focusModeToggle')?.checked);
  const blocks = state.focusBlocks || [];
  const bar = $('#focusBar');
  if (!focusOn || blocks.length <= 1 || targetIdx >= state.tokens.length) {
    if (bar) bar.hidden = true;
    for (const el of document.querySelectorAll('.ra-block')) el.classList.remove('is-hidden');
    return;
  }
  const activeIdx = Math.max(
    0,
    blocks.findIndex((b) => targetIdx >= b.start && targetIdx <= b.end)
  );
  if (bar) {
    bar.hidden = false;
    bar.innerHTML = `
      <button type="button" class="ra-focus-btn" data-jump-block="${activeIdx - 1}" ${activeIdx <= 0 ? 'disabled' : ''} aria-label="Vorheriger Abschnitt">&lt;</button>
      <span>Abschnitt ${activeIdx + 1} von ${blocks.length}</span>
      <button type="button" class="ra-focus-btn" data-jump-block="${activeIdx + 1}" ${activeIdx >= blocks.length - 1 ? 'disabled' : ''} aria-label="Nächster Abschnitt">&gt;</button>
    `;
  }
  for (const el of document.querySelectorAll('.ra-block')) {
    el.classList.toggle('is-hidden', Number(el.dataset.block) !== activeIdx);
  }
}

function renderReader() {
  const box = $('#readerBox');
  state.focusBlocks = computeFocusBlocks(state.tokens, { sentencesPerBlock: 2, maxWords: 28 });
  box.innerHTML = state.focusBlocks
    .map((blk, bIdx) => {
      const wordsHtml = [];
      for (let idx = blk.start; idx <= blk.end; idx += 1) {
        const t = state.tokens[idx];
        const cls = ['ra-word'];
        if (state.wordStates[idx] === 'done') cls.push('is-done');
        else if (state.wordStates[idx] === 'assisted') cls.push('is-assisted');
        else if (state.wordStates[idx] === 'missed') cls.push('is-missed');
        else if (idx === state.currentIndex) cls.push('is-current');
        const br = t.lineBreakBefore && idx > blk.start ? '<br />' : '';
        wordsHtml.push(`${br}<span id="${t.id}" class="${cls.join(' ')}" data-idx="${idx}">${esc(t.display)}</span>`);
      }
      return `<span class="ra-block" data-block="${bIdx}">${wordsHtml.join(' ')}</span>`;
    })
    .join(' ');
  updateFocusVisibility();
  const curEl = document.getElementById(`word-${state.currentIndex}`);
  if (curEl) keepWordInView(curEl);
}

function stopStuckTimer() {
  clearTimeout(state.stuckTimer);
  state.stuckTimer = null;
}

function startStuckTimer() {
  stopStuckTimer();
  const ms = Number($('#timeoutSelect').value) || 0;
  if (!ms || state.currentIndex >= state.tokens.length) return;
  const idxAtStart = state.currentIndex;
  state.stuckTimer = setTimeout(() => {
    if (!state.listening || state.currentIndex !== idxAtStart) return;
    const token = state.tokens[idxAtStart];
    if (!token) return;
    state.wordAssistedThisStep = true;
    const el = document.getElementById(token.id);
    if (el) el.classList.add('is-stuck');
    const item = getActiveText();
    speakText(token.display.replace(/[.,!?;:"'()]/g, ''), { lang: item?.lang || 'de-DE', rate: 0.72 });
  }, ms);
}

function catchUpMissedWord(mIdx) {
  if (state.wordStates[mIdx] !== 'missed') return;
  state.wordStates[mIdx] = 'done';
  const res = scoreWordRead({ assisted: false, streak: state.streak });
  state.streak = res.newStreak;
  state.stats.points += res.pointsDelta;
  state.stats.wordsRead += 1;
  if (state.streak > state.stats.bestStreak) state.stats.bestStreak = state.streak;
  updateWordElementClass(mIdx);
}

function advanceWord(matchedIndex = state.currentIndex, matchedRangeIndices = []) {
  if (state.currentIndex >= state.tokens.length) return;
  stopStuckTimer();

  const matchedSet = new Set(matchedRangeIndices);
  const prevIndex = state.currentIndex;
  const endIdx = Math.min(state.tokens.length - 1, matchedIndex);
  let gained = 0;
  for (let i = prevIndex; i <= endIdx; i += 1) {
    if (i < endIdx) {
      if (matchedSet.has(i) || isFillerWord(state.tokens[i].clean)) {
        state.wordStates[i] = 'done';
        const res = scoreWordRead({ assisted: false, streak: state.streak });
        state.streak = res.newStreak;
        gained += res.pointsDelta;
        state.stats.wordsRead += 1;
        if (state.streak > state.stats.bestStreak) state.stats.bestStreak = state.streak;
      } else {
        // Tolerant mode: skipped content word stays open ('missed') and can be spoken later
        state.wordStates[i] = 'missed';
      }
    } else {
      const assisted = state.wordAssistedThisStep;
      state.wordStates[i] = assisted ? 'assisted' : 'done';
      const res = scoreWordRead({ assisted, streak: state.streak });
      state.streak = res.newStreak;
      gained += res.pointsDelta;
      state.stats.wordsRead += 1;
      if (state.streak > state.stats.bestStreak) state.stats.bestStreak = state.streak;
    }
    updateWordElementClass(i);
  }

  state.stats.points += gained;
  state.currentIndex = endIdx + 1;
  state.wordAssistedThisStep = false;

  if (state.currentIndex >= state.tokens.length) {
    finishReadingText();
  } else {
    updateFocusVisibility();
    updateWordElementClass(state.currentIndex);
    const curEl = document.getElementById(`word-${state.currentIndex}`);
    if (curEl) keepWordInView(curEl);
    updateStatsUI();
    scheduleSave();
    if (state.listening) startStuckTimer();
  }
}

function finishReadingText() {
  stopListening();
  const cleanCount = state.wordStates.filter((s) => s === 'done').length;
  const total = state.tokens.length || 1;
  const accuracy = Math.round((cleanCount / total) * 100);
  const starsEarned = accuracy >= 85 ? 2 : 1;
  state.stats.stars += starsEarned;
  state.stats.textsCompleted += 1;

  renderReader();
  updateStatsUI();
  renderBadges();
  saveNow();

  $('#doneSummary').textContent = `Du hast alle ${total} Wörter gelesen (${accuracy}% ohne Hilfe) und ${starsEarned} ⭐ verdient!`;
  $('#doneCard').hidden = false;
}

/* ------------------------- Speech Recognition ------------------------- */

function setMicActivity(level) {
  const meter = $('#micMeter');
  if (meter) meter.style.width = `${Math.max(0, Math.min(100, level))}%`;
}

function startListening() {
  stopSpeaking();
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) {
    $('#readStatus').textContent = 'Spracherkennung wird in diesem Browser nicht unterstützt – nutze „⏭ Weiter“ oder die Leertaste.';
    return;
  }
  if (state.currentIndex >= state.tokens.length) loadActiveTextIntoReader();
  const item = getActiveText();
  const rec = new Rec();
  rec.lang = item?.lang || 'de-DE';
  rec.continuous = true;
  rec.interimResults = true;

  rec.onsoundstart = () => setMicActivity(45);
  rec.onspeechstart = () => setMicActivity(85);
  rec.onspeechend = () => setMicActivity(20);
  rec.onsoundend = () => setMicActivity(0);

  rec.onresult = (event) => {
    if (window.speechSynthesis?.speaking) return;
    setMicActivity(95);
    let latest = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      latest += ` ${event.results[i][0]?.transcript || ''}`;
    }
    latest = latest.trim();
    if (!latest) return;
    const tailWords = latest.split(/\s+/).slice(-6).join(' ');
    $('#heardText').textContent = `Gehört: „${tailWords}“`;
    const isTolerant = ($('#readModeSelect')?.value || 'tolerant') === 'tolerant';
    const missedIndices = isTolerant
      ? state.wordStates.reduce((acc, st, i) => (st === 'missed' ? [...acc, i] : acc), [])
      : [];
    const focusOn = Boolean($('#focusModeToggle')?.checked);
    const activeBlock = focusOn
      ? (state.focusBlocks || []).find((b) => state.currentIndex >= b.start && state.currentIndex <= b.end)
      : null;
    const match = matchSpokenWords(state.tokens, state.currentIndex, latest, {
      lookahead: isTolerant ? 3 : 0,
      maxTokenIndex: activeBlock ? activeBlock.end : null,
      missedIndices,
      allowPrefix: isTolerant,
      fuzzy: isTolerant,
    });
    if (!match) return;
    for (const mIdx of match.matchedMissedIndices) {
      catchUpMissedWord(mIdx);
    }
    if (match.matchedIndex !== null) {
      advanceWord(match.matchedIndex, match.matchedRangeIndices);
    } else if (match.matchedMissedIndices.length) {
      updateStatsUI();
      scheduleSave();
    }
  };

  rec.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      $('#readStatus').textContent = 'Mikrofon nicht erlaubt. Bitte Berechtigung prüfen oder „⏭ Weiter“ nutzen.';
      stopListening();
    }
  };

  rec.onend = () => {
    setMicActivity(0);
    if (state.listening && state.currentIndex < state.tokens.length) {
      try { rec.start(); } catch {}
    }
  };

  state.recognition = rec;
  state.listening = true;
  $('#micToggleBtn').textContent = '⏹ Vorlesen stoppen';
  $('#micBar').hidden = false;
  $('#readStatus').textContent = 'Ich höre zu… lies einfach los!';
  setMicActivity(15);
  startStuckTimer();
  try { rec.start(); } catch {}
}

function stopListening() {
  state.listening = false;
  stopStuckTimer();
  setMicActivity(0);
  if (state.recognition) {
    try { state.recognition.onend = null; state.recognition.stop(); } catch {}
    state.recognition = null;
  }
  $('#micToggleBtn').textContent = '🎤 Vorlesen starten';
  $('#micBar').hidden = true;
}

/* ----------------------------- UI Rendering --------------------------- */

function updateStatsUI() {
  $('#statPoints').textContent = String(state.stats.points);
  $('#statStars').textContent = String(state.stats.stars);
  $('#statStreak').textContent = String(state.streak);
  $('#statWords').textContent = String(state.stats.wordsRead);
}

function getAllFolders() {
  const set = new Set(['Allgemein', ...(state.folders || [])]);
  for (const t of state.texts) {
    if (t.folder) set.add(t.folder);
  }
  return [...set];
}

function renderTextSelectors() {
  const folders = getAllFolders();
  const filterSel = $('#folderFilter');
  if (filterSel) {
    filterSel.innerHTML = [
      `<option value="all">Alle Ordner (${state.texts.length})</option>`,
      ...folders.map((f) => {
        const count = state.texts.filter((t) => (t.folder || 'Allgemein') === f).length;
        return `<option value="${esc(f)}">📁 ${esc(f)} (${count})</option>`;
      }),
    ].join('');
    if (state.activeFolder !== 'all' && !folders.includes(state.activeFolder)) {
      state.activeFolder = 'all';
    }
    filterSel.value = state.activeFolder;
  }

  const visibleTexts = state.activeFolder === 'all'
    ? state.texts
    : state.texts.filter((t) => (t.folder || 'Allgemein') === state.activeFolder);

  const sel = $('#textSelect');
  sel.innerHTML = visibleTexts.length
    ? visibleTexts.map((t) => `<option value="${esc(t.id)}">${esc(t.title)} (${esc(t.lang)})</option>`).join('')
    : '<option value="">Keine Texte in diesem Ordner</option>';
  if (visibleTexts.some((t) => t.id === state.activeTextId)) {
    sel.value = state.activeTextId;
  } else if (visibleTexts.length) {
    state.activeTextId = visibleTexts[0].id;
    sel.value = state.activeTextId;
  }

  const folderInputSel = $('#newTextFolder');
  if (folderInputSel) {
    const prevVal = folderInputSel.value;
    folderInputSel.innerHTML = folders.map((f) => `<option value="${esc(f)}">📁 ${esc(f)}</option>`).join('');
    if (prevVal && folders.includes(prevVal)) folderInputSel.value = prevVal;
  }

  const list = $('#savedTextList');
  list.innerHTML = folders
    .map((folder) => {
      const items = state.texts.filter((t) => (t.folder || 'Allgemein') === folder);
      if (!items.length && !state.folders.includes(folder)) return '';
      const delFolderBtn =
        folder !== 'Allgemein' && !items.length
          ? `<button type="button" class="btn small ghost" data-del-folder="${esc(folder)}">🗑️ Ordner löschen</button>`
          : '';
      const rows = items.length
        ? items
            .map(
              (t) => `<li class="ra-text-item">
                <div><strong>${esc(t.title)}</strong> <span class="muted">(${esc(t.lang)})</span></div>
                <div class="ra-row">
                  <select class="ra-move-select" data-move-folder="${esc(t.id)}" aria-label="Ordner ändern">
                    ${folders.map((f) => `<option value="${esc(f)}" ${f === (t.folder || 'Allgemein') ? 'selected' : ''}>📁 ${esc(f)}</option>`).join('')}
                  </select>
                  <button type="button" class="btn small ghost" data-open-text="${esc(t.id)}">📖 Lesen</button>
                  <button type="button" class="btn small ghost" data-del-text="${esc(t.id)}">🗑️</button>
                </div>
              </li>`
            )
            .join('')
        : '<li class="muted" style="font-size:.85rem">Noch keine Texte in diesem Ordner.</li>';
      return `<div class="ra-folder-group">
        <div class="ra-folder-head"><span>📁 ${esc(folder)} (${items.length})</span>${delFolderBtn}</div>
        <ul class="ra-text-list">${rows}</ul>
      </div>`;
    })
    .filter(Boolean)
    .join('');
}

function renderBadges() {
  const unlocked = new Set(computeUnlockedBadges(state.stats));
  $('#badgeGrid').innerHTML = READALONG_BADGES.map(
    (b) => `<div class="ra-badge ${unlocked.has(b.id) ? 'unlocked' : ''}">
      <div class="ra-badge-icon">${b.icon}</div>
      <strong>${esc(b.name)}</strong>
      <div class="muted" style="font-size:.82rem">${esc(b.desc)}</div>
    </div>`
  ).join('');
}

function renderRewards() {
  $('#rewardGrid').innerHTML = state.rewards
    .map(
      (r) => `<div class="ra-reward-card">
        <div>
          <div style="font-size:1.6rem">${esc(r.icon || '🎁')}</div>
          <strong>${esc(r.title)}</strong>
          <div class="muted">${r.cost} Punkte</div>
        </div>
        <div class="ra-row">
          <button type="button" class="btn small" data-redeem="${esc(r.id)}" ${state.stats.points < r.cost ? 'disabled' : ''}>🎁 Einlösen</button>
          ${state.parentShopUnlocked ? `<button type="button" class="btn small ghost" data-del-reward="${esc(r.id)}">🗑️</button>` : ''}
        </div>
      </div>`
    )
    .join('');

  const wrap = $('#redemptionHistoryWrap');
  if (state.redemptions.length) {
    wrap.hidden = false;
    $('#redemptionList').innerHTML = state.redemptions
      .slice(0, 10)
      .map((e) => `<li class="ra-text-item"><span>🎁 ${esc(e.title)}</span><span class="muted">−${e.cost} Pkt</span></li>`)
      .join('');
  } else {
    wrap.hidden = true;
  }
}

function renderAll() {
  updateStatsUI();
  renderTextSelectors();
  populateVoiceSelect();
  renderBadges();
  renderRewards();
  loadActiveTextIntoReader();
}

/* ----------------------------- Events -------------------------------- */

for (const tab of document.querySelectorAll('.ra-tab')) {
  tab.addEventListener('click', () => {
    for (const t of document.querySelectorAll('.ra-tab')) t.classList.toggle('active', t === tab);
    for (const p of document.querySelectorAll('.ra-panel')) p.hidden = p.id !== `tab-${tab.dataset.tab}`;
  });
}

$('#folderFilter')?.addEventListener('change', (e) => {
  state.activeFolder = e.target.value;
  renderTextSelectors();
  loadActiveTextIntoReader();
});

$('#textSelect').addEventListener('change', (e) => {
  state.activeTextId = e.target.value;
  loadActiveTextIntoReader();
});

$('#focusModeToggle')?.addEventListener('change', () => {
  updateFocusVisibility();
  const curEl = document.getElementById(`word-${state.currentIndex}`);
  if (curEl) keepWordInView(curEl);
});

$('#focusBar')?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-jump-block]');
  if (!btn || btn.disabled) return;
  jumpToFocusBlock(Number(btn.dataset.jumpBlock));
});

$('#micToggleBtn').addEventListener('click', () => {
  if (state.listening) stopListening();
  else startListening();
});

$('#nextWordBtn').addEventListener('click', () => advanceWord(state.currentIndex));
$('#restartBtn').addEventListener('click', () => loadActiveTextIntoReader());
$('#doneAgainBtn').addEventListener('click', () => loadActiveTextIntoReader());
$('#doneNextBtn').addEventListener('click', () => {
  const idx = state.texts.findIndex((t) => t.id === state.activeTextId);
  const next = state.texts[(idx + 1) % state.texts.length];
  if (next) {
    state.activeTextId = next.id;
    $('#textSelect').value = next.id;
  }
  loadActiveTextIntoReader();
});

function speakAllWithHighlight(lang = 'de-DE', rate = 0.9) {
  if (!('speechSynthesis' in window) || !state.tokens.length) {
    setReadAllButton(false);
    return;
  }
  try {
    window.speechSynthesis.cancel();
    clearReadingHighlight();

    // Build exact character offset map so u.onboundary charIndex maps cleanly to word-0..N
    const ranges = [];
    let cursor = 0;
    const parts = [];
    for (let i = 0; i < state.tokens.length; i += 1) {
      const text = state.tokens[i].display;
      ranges.push({ idx: i, start: cursor, end: cursor + text.length });
      parts.push(text);
      cursor += text.length + 1;
    }
    const joined = parts.join(' ');

    const u = new SpeechSynthesisUtterance(joined);
    u.lang = lang;
    u.rate = rate;
    const voice = pickBestVoice(lang);
    if (voice) u.voice = voice;

    let gotBoundary = false;
    let fallbackIdx = 0;
    const scheduleFallback = () => {
      if (gotBoundary || !state.readingAll || fallbackIdx >= state.tokens.length) return;
      highlightReadingWord(fallbackIdx);
      const wordLen = state.tokens[fallbackIdx].display.length;
      const delay = Math.round((280 + wordLen * 52) / rate);
      fallbackIdx += 1;
      state.readFallbackTimer = setTimeout(scheduleFallback, delay);
    };

    highlightReadingWord(0);
    state.readFallbackTimer = setTimeout(() => {
      if (!gotBoundary && state.readingAll) {
        fallbackIdx = 1;
        scheduleFallback();
      }
    }, 650);

    u.onboundary = (evt) => {
      if (!state.readingAll) return;
      if (evt.name && evt.name !== 'word') return;
      gotBoundary = true;
      clearTimeout(state.readFallbackTimer);
      const pos = evt.charIndex;
      const hit = ranges.find((r) => pos >= r.start && pos <= r.end) || ranges.find((r) => r.start >= pos);
      if (hit) highlightReadingWord(hit.idx);
    };

    const done = () => {
      clearReadingHighlight();
      setReadAllButton(false);
    };
    u.onend = done;
    u.onerror = done;

    window.speechSynthesis.speak(u);
  } catch {
    clearReadingHighlight();
    setReadAllButton(false);
  }
}

const geminiAudioCache = new Map();
const MAX_GEMINI_AUDIO_CACHE = 50;
const IDB_TTS_NAME = 'kiki_tts_cache';
const IDB_TTS_STORE = 'audio';
const MAX_IDB_AUDIO_ENTRIES = 120;

function openTtsDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('no-idb'));
    const req = indexedDB.open(IDB_TTS_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_TTS_STORE)) {
        const store = db.createObjectStore(IDB_TTS_STORE, { keyPath: 'key' });
        store.createIndex('usedAt', 'usedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAudio(key) {
  try {
    const db = await openTtsDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_TTS_STORE, 'readwrite');
      const store = tx.objectStore(IDB_TTS_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const row = req.result;
        if (row?.blob) {
          store.put({ ...row, usedAt: Date.now() });
          resolve(row.blob);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

async function idbPutAudio(key, blob) {
  try {
    const db = await openTtsDb();
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_TTS_STORE, 'readwrite');
      const store = tx.objectStore(IDB_TTS_STORE);
      store.put({ key, blob, usedAt: Date.now() });
      const countReq = store.count();
      countReq.onsuccess = () => {
        if (countReq.result > MAX_IDB_AUDIO_ENTRIES) {
          const curReq = store.index('usedAt').openCursor();
          let toDelete = countReq.result - MAX_IDB_AUDIO_ENTRIES;
          curReq.onsuccess = () => {
            const cursor = curReq.result;
            if (cursor && toDelete > 0) {
              cursor.delete();
              toDelete -= 1;
              cursor.continue();
            }
          };
        }
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); resolve(); };
    });
  } catch {}
}

async function speakBlocksWithGemini(voiceName) {
  if (!state.child || !state.tokens.length) {
    setReadAllButton(false);
    return;
  }
  const blocks = state.focusBlocks?.length ? state.focusBlocks : [{ start: 0, end: state.tokens.length - 1 }];
  let bIdx = Math.max(
    0,
    blocks.findIndex((b) => state.currentIndex >= b.start && state.currentIndex <= b.end)
  );
  const btn = $('#readAllBtn');
  const controller = new AbortController();
  state.geminiAbort = controller;

  try {
    while (state.readingAll && bIdx < blocks.length) {
      const blk = blocks[bIdx];
      const sliceTokens = state.tokens.slice(blk.start, blk.end + 1);
      const text = sliceTokens.map((t) => t.display).join(' ');
      const cacheKey = `${voiceName}::${text}`;
      highlightReadingWord(blk.start);

      let audioBlob = geminiAudioCache.get(cacheKey) || (await idbGetAudio(cacheKey));
      if (audioBlob && !geminiAudioCache.has(cacheKey)) {
        if (geminiAudioCache.size >= MAX_GEMINI_AUDIO_CACHE) {
          geminiAudioCache.delete(geminiAudioCache.keys().next().value);
        }
        geminiAudioCache.set(cacheKey, audioBlob);
      }
      if (!audioBlob) {
        if (btn) btn.textContent = '⏳ Gemini lädt…';
        const res = await fetch('/api/readalong/tts', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ childId: state.child.id, text, voice: voiceName }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.audioBase64) {
          $('#readStatus').textContent = data.error || 'Gemini TTS fehlgeschlagen.';
          break;
        }
        if (!state.readingAll) break;
        const bin = atob(data.audioBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
        audioBlob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
        if (geminiAudioCache.size >= MAX_GEMINI_AUDIO_CACHE) {
          geminiAudioCache.delete(geminiAudioCache.keys().next().value);
        }
        geminiAudioCache.set(cacheKey, audioBlob);
        idbPutAudio(cacheKey, audioBlob);
      }
      if (!state.readingAll) break;
      if (btn) btn.textContent = '⏹ Vorlesen stoppen';

      const blobUrl = URL.createObjectURL(audioBlob);

      await new Promise((resolve) => {
        const audio = new Audio(blobUrl);
        state.geminiAudio = audio;
        const totalChars = sliceTokens.reduce((s, t) => s + t.display.length + 1, 0) || 1;
        let rafId = null;

        const syncHighlight = () => {
          if (!state.readingAll || state.geminiAudio !== audio) return;
          if (audio.duration && Number.isFinite(audio.duration)) {
            const progress = Math.min(0.999, audio.currentTime / audio.duration);
            const targetChar = progress * totalChars;
            let acc = 0;
            let hitIdx = blk.start;
            for (let i = 0; i < sliceTokens.length; i += 1) {
              acc += sliceTokens[i].display.length + 1;
              if (acc >= targetChar) {
                hitIdx = blk.start + i;
                break;
              }
            }
            highlightReadingWord(hitIdx);
          }
          rafId = requestAnimationFrame(syncHighlight);
        };

        const finish = () => {
          cancelAnimationFrame(rafId);
          URL.revokeObjectURL(blobUrl);
          if (state.geminiAudio === audio) state.geminiAudio = null;
          resolve();
        };
        audio.onplay = () => { rafId = requestAnimationFrame(syncHighlight); };
        audio.onended = finish;
        audio.onerror = finish;
        audio.play().catch(finish);
      });
      bIdx += 1;
    }
  } catch (e) {
    if (e?.name !== 'AbortError') {
      $('#readStatus').textContent = 'Gemini Vorlesen unterbrochen.';
    }
  } finally {
    clearReadingHighlight();
    setReadAllButton(false);
  }
}

$('#ttsVoiceSelect')?.addEventListener('change', (e) => {
  localStorage.setItem('ra_tts_voice', e.target.value);
});

$('#readAllBtn').addEventListener('click', () => {
  if (state.readingAll) {
    stopSpeaking();
    return;
  }
  const item = getActiveText();
  if (!item) return;
  setReadAllButton(true);
  const voiceChoice = $('#ttsVoiceSelect')?.value || 'browser';
  if (voiceChoice.startsWith('gemini:')) {
    speakBlocksWithGemini(voiceChoice.slice(7));
  } else if (voiceChoice === 'phonon') {
    const lang = (item.lang || 'de-DE').slice(0, 2);
    const blockWords = typeof getVisibleRange === 'function' ? (() => {
      const r = getVisibleRange();
      return state.tokens.slice(r.start, r.end).map((t) => t.display).join(' ');
    })() : item.text;
    speakWithPhonon(blockWords, {
      lang,
      onStatus: (msg) => { const st = $('#statusMsg'); if (st) st.textContent = msg; },
      onEnd: () => { setReadAllButton(false); },
      onError: () => {
        setReadAllButton(false);
        speakAllWithHighlight(item.lang || 'de-DE', 0.9);
      },
    });
  } else {
    speakAllWithHighlight(item.lang || 'de-DE', 0.9);
  }
});

window.addEventListener('pagehide', stopSpeaking);

$('#readerBox').addEventListener('click', (e) => {
  const span = e.target.closest('.ra-word');
  if (!span) return;
  const idx = Number(span.dataset.idx);
  const token = state.tokens[idx];
  if (!token) return;
  if (idx === state.currentIndex) state.wordAssistedThisStep = true;
  const item = getActiveText();
  speakWordWithSyllables(token, item?.lang || 'de-DE');
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    const readPanel = $('#tab-read');
    if (readPanel && !readPanel.hidden && state.tokens.length && state.currentIndex < state.tokens.length) {
      e.preventDefault();
      advanceWord(state.currentIndex);
    }
  }
});

/* ------------------------- Text Import / OCR / AI --------------------- */

async function extractTextFromImage(dataUrl) {
  if (!state.child) return;
  $('#textImportStatus').textContent = '🔍 Kiki liest das Bild ab…';
  const res = await fetch('/api/readalong/extract', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ childId: state.child.id, images: [dataUrl] }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    $('#textImportStatus').textContent = data.error || 'Bild konnte nicht gelesen werden.';
    return;
  }
  $('#newTextTitle').value = data.title || 'Abgescannter Text';
  $('#newTextBody').value = data.content || '';
  $('#textImportStatus').textContent = '✅ Text erkannt! Jetzt prüfen und speichern.';
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

$('#ocrFileInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const dataUrl = await fileToDataUrl(file);
  await extractTextFromImage(dataUrl);
  e.target.value = '';
});

function deriveTitleFromText(raw) {
  const lines = String(raw || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { title: 'Neuer Lesetext', body: '' };
  if (lines.length >= 2 && lines[0].length <= 60 && !/[.!?]$/.test(lines[0])) {
    return { title: lines[0], body: lines.slice(1).join('\n\n') };
  }
  const flat = lines.join('\n\n');
  const words = flat.split(/\s+/).filter(Boolean);
  const snippet = words.slice(0, 5).join(' ').replace(/[,:;!?.-]+$/, '');
  const title = words.length > 5 ? `${snippet} …` : snippet;
  return { title: title.slice(0, 80) || 'Neuer Lesetext', body: flat };
}

function applyClipboardText(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean) {
    $('#textImportStatus').textContent = 'Die Zwischenablage ist leer.';
    return;
  }
  const { title, body } = deriveTitleFromText(clean);
  if (!$('#newTextTitle').value.trim()) {
    $('#newTextTitle').value = title;
  }
  $('#newTextBody').value = body;
  $('#textImportStatus').textContent = '✅ Text aus Zwischenablage eingefügt – jetzt nur noch speichern!';
}

$('#ocrPasteBtn').addEventListener('click', async () => {
  $('#textImportStatus').textContent = '📋 Lese Zwischenablage…';
  try {
    if (navigator.clipboard?.read) {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const dataUrl = await fileToDataUrl(blob);
          await extractTextFromImage(dataUrl);
          return;
        }
      }
      for (const item of items) {
        if (item.types.includes('text/plain')) {
          const blob = await item.getType('text/plain');
          applyClipboardText(await blob.text());
          return;
        }
      }
    }
    if (navigator.clipboard?.readText) {
      const txt = await navigator.clipboard.readText();
      if (txt && txt.trim()) {
        applyClipboardText(txt);
        return;
      }
    }
    $('#textImportStatus').textContent = 'Kein Text und kein Bild in der Zwischenablage gefunden.';
  } catch {
    try {
      const txt = await navigator.clipboard.readText();
      applyClipboardText(txt);
    } catch {
      $('#textImportStatus').textContent = 'Zwischenablage konnte nicht gelesen werden (Bitte mit Strg/⌘+V direkt ins Textfeld einfügen).';
    }
  }
});

$('#aiGenBtn').addEventListener('click', async () => {
  if (!state.child) return;
  const rawTopic = await showPromptDialog({
    title: '✨ Mit Kiki schreiben',
    message: 'Worüber soll Kiki einen Lesetext schreiben?',
    defaultValue: 'Eine kurze Geschichte über einen mutigen Igel',
    placeholder: 'Thema eingeben…',
    confirmText: 'Erstellen',
  });
  const topic = String(rawTopic || '').trim();
  if (!topic) return;
  $('#textImportStatus').textContent = '✨ Kiki schreibt einen Text…';
  const res = await fetch('/api/readalong/generate', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ childId: state.child.id, topic, lang: $('#newTextLang').value }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    $('#textImportStatus').textContent = data.error || 'Text konnte nicht erstellt werden.';
    return;
  }
  $('#newTextTitle').value = data.title || topic;
  $('#newTextBody').value = data.content || '';
  $('#textImportStatus').textContent = '✅ Text erstellt! Jetzt speichern.';
});

$('#addFolderBtn')?.addEventListener('click', async () => {
  const name = await showPromptDialog({
    title: '📁 Neuer Ordner',
    message: 'Name des neuen Ordners (z. B. Hausübung, Englisch, Tiergeschichten):',
    placeholder: 'Ordnername',
    confirmText: 'Anlegen',
  });
  const clean = String(name || '').trim().slice(0, 40);
  if (!clean) return;
  if (!state.folders.includes(clean)) state.folders.push(clean);
  renderTextSelectors();
  $('#newTextFolder').value = clean;
  saveNow();
});

$('#saveTextBtn').addEventListener('click', () => {
  const title = $('#newTextTitle').value.trim();
  const content = $('#newTextBody').value.trim();
  const lang = $('#newTextLang').value;
  const folder = $('#newTextFolder')?.value || 'Allgemein';
  if (!title || !content) {
    $('#textImportStatus').textContent = 'Bitte Titel und Lesetext eingeben.';
    return;
  }
  const item = { id: `txt-${Date.now()}`, title, lang, folder, content };
  state.texts.unshift(item);
  state.activeTextId = item.id;
  state.activeFolder = folder;
  $('#newTextTitle').value = '';
  $('#newTextBody').value = '';
  $('#textImportStatus').textContent = '✅ Gespeichert!';
  renderAll();
  saveNow();
});

$('#savedTextList').addEventListener('change', (e) => {
  const sel = e.target.closest('[data-move-folder]');
  if (!sel) return;
  const id = sel.dataset.moveFolder;
  const target = state.texts.find((t) => t.id === id);
  if (!target) return;
  target.folder = sel.value;
  renderTextSelectors();
  saveNow();
});

$('#savedTextList').addEventListener('click', async (e) => {
  const delFolder = e.target.closest('[data-del-folder]');
  if (delFolder) {
    const f = delFolder.dataset.delFolder;
    if (!(await showConfirmDialog({ title: '📁 Ordner löschen', message: `Ordner „${f}“ wirklich löschen?` }))) return;
    state.folders = state.folders.filter((x) => x !== f);
    renderTextSelectors();
    saveNow();
    return;
  }
  const openBtn = e.target.closest('[data-open-text]');
  if (openBtn) {
    state.activeTextId = openBtn.dataset.openText;
    renderAll();
    document.querySelector('[data-tab="read"]').click();
    return;
  }
  const delBtn = e.target.closest('[data-del-text]');
  if (delBtn) {
    const id = delBtn.dataset.delText;
    const target = state.texts.find((t) => t.id === id);
    if (!(await showConfirmDialog({ title: '🗑 Lesetext löschen', message: `Lesetext „${target?.title || ''}“ wirklich löschen?` }))) return;
    state.texts = state.texts.filter((t) => t.id !== id);
    if (state.activeTextId === id) state.activeTextId = state.texts[0]?.id || null;
    renderAll();
    saveNow();
  }
});

/* ------------------------- Inline Dialog Modal ------------------------ */

function openDialogModal({
  title,
  message = '',
  showInput = false,
  defaultValue = '',
  placeholder = '',
  showCancel = true,
  confirmText = 'OK',
  cancelText = 'Abbrechen',
}) {
  return new Promise((resolve) => {
    const modal = $('#raDialogModal');
    const form = $('#raDialogForm');
    const titleEl = $('#raDialogTitle');
    const msgEl = $('#raDialogMessage');
    const input = $('#raDialogInput');
    const cancelBtn = $('#raDialogCancel');
    const confirmBtn = $('#raDialogConfirm');

    titleEl.textContent = title || '';
    msgEl.textContent = message || '';
    msgEl.hidden = !message;
    input.hidden = !showInput;
    input.value = defaultValue || '';
    input.placeholder = placeholder || '';
    cancelBtn.hidden = !showCancel;
    cancelBtn.textContent = cancelText;
    confirmBtn.textContent = confirmText;

    modal.hidden = false;
    setTimeout(() => {
      if (showInput) {
        input.focus();
        input.select();
      } else {
        confirmBtn.focus();
      }
    }, 30);

    const cleanup = (result) => {
      modal.hidden = true;
      form.removeEventListener('submit', onSubmit);
      cancelBtn.removeEventListener('click', onCancel);
      modal.removeEventListener('click', onBackdrop);
      window.removeEventListener('keydown', onKey);
      resolve(result);
    };

    const onCancel = () => cleanup(showInput ? null : false);
    const onBackdrop = (e) => {
      if (e.target === modal) cleanup(showInput ? null : false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') cleanup(showInput ? null : false);
    };
    const onSubmit = (e) => {
      e.preventDefault();
      cleanup(showInput ? input.value : true);
    };

    form.addEventListener('submit', onSubmit);
    cancelBtn.addEventListener('click', onCancel);
    modal.addEventListener('click', onBackdrop);
    window.addEventListener('keydown', onKey);
  });
}

function showAlertDialog(title, message) {
  return openDialogModal({ title, message, showInput: false, showCancel: false, confirmText: 'OK' });
}

function showPromptDialog({ title, message = '', defaultValue = '', placeholder = '', confirmText = 'OK' }) {
  return openDialogModal({ title, message, showInput: true, defaultValue, placeholder, showCancel: true, confirmText });
}

function showConfirmDialog({ title, message = '', confirmText = 'Löschen' }) {
  return openDialogModal({ title, message, showInput: false, showCancel: true, confirmText });
}

/* ------------------------- Parent Shop & Redeem ----------------------- */

function askParentPassword() {
  return new Promise((resolve) => {
    const modal = $('#parentPwModal');
    const form = $('#parentPwForm');
    const input = $('#parentPwInput');
    const errEl = $('#parentPwError');
    const cancelBtn = $('#parentPwCancel');
    const submitBtn = $('#parentPwSubmit');

    errEl.textContent = '';
    input.value = '';
    modal.hidden = false;
    setTimeout(() => input.focus(), 30);

    const cleanup = (ok) => {
      modal.hidden = true;
      form.removeEventListener('submit', onSubmit);
      cancelBtn.removeEventListener('click', onCancel);
      window.removeEventListener('keydown', onKey);
      resolve(ok);
    };

    const onCancel = () => cleanup(false);
    const onKey = (e) => {
      if (e.key === 'Escape') cleanup(false);
    };

    const onSubmit = async (e) => {
      e.preventDefault();
      const pw = input.value;
      if (!pw) {
        errEl.textContent = 'Bitte Passwort eingeben.';
        return;
      }
      submitBtn.disabled = true;
      errEl.textContent = '';
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ password: pw }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          errEl.textContent = data.error || 'Falsches Eltern-Passwort.';
          input.select();
          return;
        }
        cleanup(true);
      } catch {
        errEl.textContent = 'Verbindung fehlgeschlagen.';
      } finally {
        submitBtn.disabled = false;
      }
    };

    form.addEventListener('submit', onSubmit);
    cancelBtn.addEventListener('click', onCancel);
    window.addEventListener('keydown', onKey);
  });
}

async function ensureParentAuth() {
  try {
    const chk = await fetch('/api/admin/settings', { credentials: 'same-origin' });
    if (chk.ok) return true;
  } catch {}
  return askParentPassword();
}

$('#parentShopToggleBtn').addEventListener('click', async () => {
  if (state.parentShopUnlocked) {
    state.parentShopUnlocked = false;
    $('#parentShopEditor').hidden = true;
    $('#parentShopToggleBtn').textContent = '🔐 Eltern-Modus';
    renderRewards();
    return;
  }
  if (await ensureParentAuth()) {
    state.parentShopUnlocked = true;
    $('#parentShopEditor').hidden = false;
    $('#parentShopToggleBtn').textContent = '🔓 Eltern-Modus beenden';
    renderRewards();
  }
});

async function saveShopRewards() {
  if (!state.child) return;
  const res = await fetch('/api/readalong/shop', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ childId: state.child.id, rewards: state.rewards }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    await showAlertDialog('⚠️ Speichern fehlgeschlagen', data.error || 'Belohnungen konnten nicht gespeichert werden.');
  }
}

$('#addRewardBtn').addEventListener('click', async () => {
  const title = $('#rewTitle').value.trim();
  const cost = Math.max(10, Number($('#rewCost').value) || 100);
  const icon = $('#rewIcon').value.trim() || '🎁';
  if (!title) return;
  state.rewards.push({ id: `rew-${Date.now()}`, title, cost, icon });
  $('#rewTitle').value = '';
  renderRewards();
  await saveShopRewards();
});

$('#rewardGrid').addEventListener('click', async (e) => {
  const delBtn = e.target.closest('[data-del-reward]');
  if (delBtn) {
    const target = state.rewards.find((r) => r.id === delBtn.dataset.delReward);
    if (!(await showConfirmDialog({ title: '🗑 Belohnung löschen', message: `Belohnung „${target?.title || ''}“ wirklich löschen?` }))) return;
    state.rewards = state.rewards.filter((r) => r.id !== delBtn.dataset.delReward);
    renderRewards();
    await saveShopRewards();
    return;
  }
  const redBtn = e.target.closest('[data-redeem]');
  if (!redBtn) return;
  const reward = state.rewards.find((r) => r.id === redBtn.dataset.redeem);
  if (!reward) return;
  if (!(await ensureParentAuth())) return;
  const res = await fetch('/api/readalong/redeem', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ childId: state.child.id, rewardId: reward.id, title: reward.title, cost: reward.cost }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    await showAlertDialog('⚠️ Einlösen fehlgeschlagen', data.error || 'Einlösen fehlgeschlagen.');
    return;
  }
  state.stats = data.stats;
  state.redemptions = data.redemptions || [];
  updateStatsUI();
  renderRewards();
});

loadState();

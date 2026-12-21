import {
  getVocabLang,
  createGroup,
  createCard,
  reviewCard,
  isCardDue,
  selectPracticeCards,
  splitGroupEqual,
  splitGroupByDifficulty,
  mergeGroups,
  checkTypedAnswer,
  checkAnswerWithAlternatives,
  buildChoices,
  exportGroupsToCsv,
  parseCsvFlashcards,
  parseExternalVocabText,
  clampBox,
} from '/flashcards-core.js';

const $ = (sel) => document.querySelector(sel);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

const SOUND_KEY = 'ks_flashcards_sound';
const CHAT_IMPORT_KEY = 'ks_flashcards_chat_import';

const state = {
  child: { id: 'default', name: 'Kind', avatar: '🦊' },
  visionLabel: 'KI-Modell',
  groupFilter: 'all',
  defaultImportMeta: { kind: 'vocab', lang: 'en', subject: '', emoji: '📚' },
  soundEnabled: localStorage.getItem(SOUND_KEY) !== 'off',
  data: { groups: [], cards: [], stats: { rounds: 0, stars: 0 } },
  activeGroupId: null,
  editingGroupId: null,
  editingCardId: null,
  importItems: [],
  practice: null,
};

const AVATARS = { fox: '🦊', owl: '🦉', bear: '🐻', cat: '🐱', robot: '🤖', dino: '🦕' };

/* ---------------------------- Theme & Sound ---------------------------- */

(function initTheme() {
  const saved = localStorage.getItem('ks_theme');
  if (saved === 'dark' || (!saved && matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.dataset.theme = 'dark';
  }
})();

let audioCtx = null;
function playSound(kind) {
  if (!state.soundEnabled) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;

    const tone = (freq, start, dur, type = 'sine', vol = 0.12) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(vol, now + start);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur);
    };

    if (kind === 'correct') {
      tone(523.25, 0, 0.12, 'triangle', 0.14);
      tone(659.25, 0.08, 0.14, 'triangle', 0.14);
      tone(783.99, 0.16, 0.22, 'triangle', 0.15);
    } else if (kind === 'wrong') {
      tone(280, 0, 0.14, 'sine', 0.11);
      tone(220, 0.11, 0.2, 'sine', 0.1);
    } else if (kind === 'flip') {
      tone(440, 0, 0.06, 'sine', 0.06);
    } else if (kind === 'fanfare') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.1, 0.28, 'triangle', 0.14));
    }
  } catch {}
}

function updateSoundButton() {
  const btn = $('#soundToggleBtn');
  btn.textContent = state.soundEnabled ? '🔊 Töne' : '🔇 Stumm';
}

/* --------------------------- Speech (TTS/STT) --------------------------- */

const ROBOTIC_VOICES = new Set([
  'albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos', 'deranged',
  'fred', 'good news', 'hysterical', 'jester', 'junior', 'kathy', 'organ', 'ralph',
  'superstar', 'trinoids', 'whisper', 'wobble', 'zarvox', 'eddy', 'flo', 'grandma',
  'grandpa', 'reed', 'rocko', 'sandy', 'shelley',
]);

const PREFERRED_VOICES = [
  'daniel', 'samantha', 'karen', 'serena', 'kate', 'arthur', 'martha', 'moira',
  'anna', 'petra', 'viktor', 'markus', 'yannick', 'helena', 'martin',
];

let cachedVoices = [];
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const loadVoices = () => { cachedVoices = speechSynthesis.getVoices() || []; };
  loadVoices();
  speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

function pickBestVoice(lang) {
  const voices = cachedVoices.length ? cachedVoices : (speechSynthesis.getVoices() || []);
  const prefix = String(lang || 'en').slice(0, 2).toLowerCase();
  const matching = voices.filter((v) => String(v.lang || '').toLowerCase().startsWith(prefix));
  if (!matching.length) return null;

  const scoreVoice = (v) => {
    const name = String(v.name || '').toLowerCase();
    let score = 0;
    if (ROBOTIC_VOICES.has(name.split(' ')[0]) || [...ROBOTIC_VOICES].some((r) => name.includes(r))) score -= 200;
    if (/(premium|enhanced|natural|neural|siri|online)/.test(name)) score += 100;
    if (name.includes('google')) score += 70;
    if (PREFERRED_VOICES.some((p) => name.includes(p))) score += 45;
    if (!v.localService) score += 20;
    if (String(v.lang || '').toLowerCase() === String(lang || '').toLowerCase()) score += 10;
    return score;
  };

  matching.sort((a, b) => scoreVoice(b) - scoreVoice(a));
  return matching[0];
}

function speakWord(text, lang = 'en-US') {
  if (!text || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    // Clean parenthetical hints and slashes so speech sounds natural
    const spoken = String(text)
      .replace(/[()]/g, '')
      .replace(/\s*\/\s*/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();
    const utter = new SpeechSynthesisUtterance(spoken || text);
    utter.lang = lang;
    const voice = pickBestVoice(lang);
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang || lang;
    }
    utter.rate = 0.94;
    utter.pitch = 1.0;
    speechSynthesis.speak(utter);
  } catch {}
}

let activeMic = { rec: null, stream: null, raf: 0, ctx: null };

function stopMicSession() {
  if (activeMic.raf) {
    cancelAnimationFrame(activeMic.raf);
    activeMic.raf = 0;
  }
  if (activeMic.rec) {
    try { activeMic.rec.onresult = null; activeMic.rec.onerror = null; activeMic.rec.stop(); } catch {}
    activeMic.rec = null;
  }
  if (activeMic.stream) {
    for (const t of activeMic.stream.getTracks()) {
      try { t.stop(); } catch {}
    }
    activeMic.stream = null;
  }
  if (activeMic.ctx) {
    try { activeMic.ctx.close(); } catch {}
    activeMic.ctx = null;
  }
}

async function startMicMeter(fillEl) {
  if (!fillEl || !navigator.mediaDevices?.getUserMedia) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (!activeMic.rec) {
      for (const t of stream.getTracks()) t.stop();
      return;
    }
    activeMic.stream = stream;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    activeMic.ctx = ctx;
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (!activeMic.stream) return;
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      const pct = Math.min(100, Math.round(rms * 320));
      fillEl.style.width = `${pct}%`;
      activeMic.raf = requestAnimationFrame(tick);
    };
    tick();
  } catch {}
}

function startMicRecognition(lang, onResult, onStatus, meterFillEl = null) {
  stopMicSession();
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    onStatus('Spracherkennung wird in diesem Browser leider nicht unterstützt.', true);
    return null;
  }
  const rec = new SR();
  rec.lang = lang;
  rec.interimResults = false;
  rec.maxAlternatives = 5;
  activeMic.rec = rec;
  onStatus('Ich höre zu… sprich jetzt!', false);
  rec.onresult = (e) => {
    const alts = [...(e.results?.[0] || [])].map((r) => r.transcript).filter(Boolean);
    stopMicSession();
    onResult(alts[0] || '', alts);
  };
  rec.onerror = () => {
    stopMicSession();
    onStatus('Konnte dich nicht verstehen – tippe auf 🎤 für einen neuen Versuch.', true);
  };
  rec.onend = () => {
    if (activeMic.rec === rec) stopMicSession();
  };
  try {
    rec.start();
    if (meterFillEl) startMicMeter(meterFillEl);
  } catch {
    stopMicSession();
  }
  return rec;
}

/* ----------------------------- Persistence ----------------------------- */

function storageKey() {
  return `ks_flashcards_v1_${state.child.id || 'default'}`;
}

function loadLocalData() {
  try {
    const raw = localStorage.getItem(storageKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        groups: Array.isArray(parsed.groups) ? parsed.groups : [],
        cards: Array.isArray(parsed.cards) ? parsed.cards : [],
        stats: parsed.stats || { rounds: 0, stars: 0 },
      };
    }
  } catch {}
  return { groups: [], cards: [], stats: { rounds: 0, stars: 0 } };
}

let syncTimer = null;

function setSyncBadge(synced) {
  const emoji = AVATARS[state.child.avatar] || '🦊';
  const name = state.child.name || 'Kind';
  $('#childBadge').textContent = `${emoji} ${name}${synced ? ' ☁️' : ''}`;
}

async function pushFlashcardsToServer(keepalive = false) {
  if (!state.child?.id || state.child.id === 'default') return;
  try {
    const res = await fetch('/api/flashcards', {
      method: 'PUT',
      keepalive,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        childId: state.child.id,
        groups: state.data.groups,
        cards: state.data.cards,
        stats: state.data.stats,
      }),
    });
    if (res.ok) setSyncBadge(true);
  } catch {}
}

function saveLocalData(sync = true) {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(state.data));
  } catch {}
  if (sync && state.child?.id && state.child.id !== 'default') {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      pushFlashcardsToServer(false);
    }, 300);
  }
}

window.addEventListener('pagehide', () => {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
    pushFlashcardsToServer(true);
  }
});

function showBanner(msg, warn = true) {
  const b = $('#statusBanner');
  if (!msg) {
    b.hidden = true;
    return;
  }
  b.textContent = msg;
  b.className = warn ? 'fc-feedback warn' : 'fc-feedback ok';
  b.hidden = false;
  setTimeout(() => {
    b.hidden = true;
  }, 5000);
}

/* ------------------------------ Bootstrap ------------------------------ */

async function boot() {
  updateSoundButton();
  try {
    const res = await fetch('/api/bootstrap');
    if (res.ok) {
      const bootData = await res.json();
      const savedId = localStorage.getItem('ks_child_id');
      const match = bootData.children?.find((c) => c.id === savedId) || bootData.children?.[0];
      if (match) {
        state.child = match;
        if (match.hasPassword && !match.unlocked) {
          location.href = '/';
          return;
        }
      }
      if (bootData.provider?.visionLabel) {
        state.visionLabel = bootData.provider.visionLabel;
      }
    }
  } catch {}

  const emoji = AVATARS[state.child.avatar] || '🦊';
  $('#childBadge').textContent = `${emoji} ${state.child.name || 'Kind'}`;
  state.data = loadLocalData();

  if (state.child.id && state.child.id !== 'default') {
    try {
      const fcRes = await fetch(`/api/flashcards?childId=${encodeURIComponent(state.child.id)}`);
      if (fcRes.ok) {
        const remote = await fcRes.json();
        const remoteHas = (remote.groups?.length || 0) > 0 || (remote.cards?.length || 0) > 0;
        const localHas = (state.data.groups?.length || 0) > 0 || (state.data.cards?.length || 0) > 0;
        if (remoteHas) {
          state.data = {
            groups: remote.groups || [],
            cards: remote.cards || [],
            stats: remote.stats || { rounds: 0, stars: 0 },
          };
          saveLocalData(false);
        } else if (localHas) {
          await pushFlashcardsToServer(false);
        }
        setSyncBadge(true);
      }
    } catch {}
  }

  renderGroups();

  const params = new URLSearchParams(location.search);
  if (params.get('import') === 'chat') {
    await openChatImport();
  }
}

/* ---------------------------- View Switching ---------------------------- */

function showView(id) {
  ['#groupsView', '#groupDetailView', '#practiceSetupView', '#practiceView'].forEach((sel) => {
    $(sel).hidden = sel !== id;
  });
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((target - today) / (24 * 60 * 60 * 1000));
  return diff;
}

/* ----------------------------- Groups View ----------------------------- */

function renderGroups() {
  showView('#groupsView');
  const grid = $('#groupsGrid');
  grid.innerHTML = '';

  const allGroups = state.data.groups;
  const groups = allGroups.filter((g) => state.groupFilter === 'all' || (g.kind || 'vocab') === state.groupFilter);
  $('#groupsEmpty').hidden = allGroups.length > 0;

  for (const g of groups) {
    const cards = state.data.cards.filter((c) => c.groupId === g.id);
    const dueCount = cards.filter((c) => isCardDue(c)).length;
    const mastered = cards.filter((c) => clampBox(c.box) >= 4).length;
    const pct = cards.length ? Math.round((mastered / cards.length) * 100) : 0;

    const cardEl = el('div', 'fc-group-card');

    const head = el('div', 'fc-group-head');
    const title = el('div', 'fc-group-title');
    title.append(el('span', 'fc-group-emoji', g.emoji || (g.kind === 'quiz' ? '🧠' : '📚')), el('span', '', g.name));
    const btnEdit = el('button', 'fc-btn small ghost', '✏️');
    btnEdit.title = 'Gruppe umbenennen / bearbeiten';
    btnEdit.setAttribute('aria-label', 'Gruppe umbenennen oder bearbeiten');
    btnEdit.onclick = (e) => {
      e.stopPropagation();
      openGroupModal(g);
    };
    head.append(title, btnEdit);

    const badges = el('div', 'fc-badges');
    const langMeta = getVocabLang(g.lang);
    badges.append(
      el(
        'span',
        'fc-badge',
        (g.kind || 'vocab') === 'quiz'
          ? (g.subject ? `🧠 ${g.subject}` : '🧠 Lernkarten')
          : `${langMeta.flag} ${langMeta.label}`
      )
    );
    badges.append(el('span', 'fc-badge', `${cards.length} Karten`));
    if (dueCount > 0) badges.append(el('span', 'fc-badge due', `${dueCount} fällig`));
    else if (cards.length > 0) badges.append(el('span', 'fc-badge', '✅ Alles geübt'));

    const dLeft = daysUntil(g.examDate);
    if (dLeft !== null && dLeft >= 0) {
      badges.append(el('span', 'fc-badge exam', dLeft === 0 ? '📅 Test heute!' : `📅 in ${dLeft} T.`));
    }

    const bar = el('div', 'fc-progress-bar');
    const fill = el('div', 'fc-progress-fill');
    fill.style.width = `${pct}%`;
    bar.append(fill);

    const progText = el('div', 'muted', `${mastered} von ${cards.length} sicher gelernt (${pct}%)`);
    progText.style.fontSize = '0.84rem';

    const footer = el('div', 'fc-group-footer');
    const btnPractice = el('button', 'fc-btn primary small', '▶ Üben');
    btnPractice.disabled = cards.length === 0;
    btnPractice.onclick = () => openPracticeSetup(g.id);

    const btnCards = el('button', 'fc-btn small', '📝 Karten');
    btnCards.onclick = () => openGroupDetail(g.id);

    const btnCsv = el('button', 'fc-btn small', '📤 CSV');
    btnCsv.disabled = cards.length === 0;
    btnCsv.onclick = () => downloadCsv(g.id);

    footer.append(btnPractice, btnCards, btnCsv);
    cardEl.append(head, badges, bar, progText, footer);
    grid.append(cardEl);
  }
}

/* -------------------------- Group Detail View -------------------------- */

function openGroupDetail(groupId) {
  state.activeGroupId = groupId;
  const g = state.data.groups.find((x) => x.id === groupId);
  if (!g) return renderGroups();
  const isQuiz = (g.kind || 'vocab') === 'quiz';
  $('#detailTitle').textContent = `${g.emoji || (isQuiz ? '🧠' : '📚')} ${g.name}`;
  $('#detailFetchSynonymsBtn').hidden = isQuiz;
  $('#detailTranslateMissingBtn').hidden = isQuiz;
  $('#detailGenerateExamplesBtn').hidden = isQuiz;
  $('#cardSearchInput').value = '';
  showView('#groupDetailView');
  renderCardList();
}

function renderCardList() {
  const list = $('#cardList');
  list.innerHTML = '';
  const query = $('#cardSearchInput').value.trim().toLowerCase();
  const cards = state.data.cards.filter((c) => {
    if (c.groupId !== state.activeGroupId) return false;
    if (!query) return true;
    return (
      c.de.toLowerCase().includes(query) ||
      c.en.toLowerCase().includes(query) ||
      (c.exampleEn || '').toLowerCase().includes(query)
    );
  });

  if (!cards.length) {
    const empty = el('div', 'fc-prompt-card');
    empty.innerHTML = `<p class="muted">Noch keine Karten in dieser Gruppe. Füge welche hinzu oder scanne eine Buchseite!</p>`;
    list.append(empty);
    return;
  }

  for (const c of cards) {
    const row = el('div', 'fc-row');
    const words = el('div', 'fc-row-words');
    const pair = el('div', 'fc-row-pair', `${c.de}  ↔  ${c.en}`);
    words.append(pair);
    if (c.exampleEn || c.exampleDe) {
      words.append(el('div', 'fc-row-ex', [c.exampleEn, c.exampleDe].filter(Boolean).join(' · ')));
    }
    if ((c.altDe && c.altDe.length) || (c.altEn && c.altEn.length)) {
      const alts = [...(c.altDe || []), ...(c.altEn || [])].slice(0, 6).join(', ');
      words.append(el('div', 'fc-row-ex', `🌐 Weitere Bedeutungen: ${alts}`));
    }

    const actions = el('div', '');
    actions.style.display = 'flex';
    actions.style.gap = '6px';
    actions.style.alignItems = 'center';

    const boxTag = el('span', `fc-box-tag box-${clampBox(c.box)}`, `Box ${clampBox(c.box)}`);
    const activeGrp = state.data.groups.find((g) => g.id === state.activeGroupId);
    const isQuizRow = (activeGrp?.kind || 'vocab') === 'quiz';
    const rowLangMeta = getVocabLang(activeGrp?.lang);
    const speakBtn = el('button', 'fc-btn small', '🔊');
    speakBtn.title = isQuizRow ? 'Frage vorlesen' : `${rowLangMeta.label} vorlesen`;
    speakBtn.onclick = () => speakWord(isQuizRow ? c.de : c.en, isQuizRow ? 'de-DE' : rowLangMeta.bcp47);

    const editBtn = el('button', 'fc-btn small', '✏️');
    editBtn.onclick = () => openCardModal(c);

    const delBtn = el('button', 'fc-btn small danger', '🗑️');
    delBtn.onclick = () => {
      state.data.cards = state.data.cards.filter((x) => x.id !== c.id);
      saveLocalData();
      renderCardList();
    };

    actions.append(boxTag, speakBtn, editBtn, delBtn);
    row.append(words, actions);
    list.append(row);
  }
}

/* ----------------------------- Modals ----------------------------- */

function closeAllModals() {
  document.querySelectorAll('.overlay').forEach((o) => (o.hidden = true));
}

function syncGroupModalFields() {
  const isQuiz = $('#groupKindInput').value === 'quiz';
  $('#groupLangWrap').hidden = isQuiz;
  $('#groupSubjectWrap').hidden = !isQuiz;
}

function openGroupModal(group = null) {
  state.editingGroupId = group ? group.id : null;
  $('#groupModalTitle').textContent = group ? 'Gruppe bearbeiten' : 'Neue Gruppe anlegen';
  $('#groupKindInput').value = group ? group.kind || 'vocab' : 'vocab';
  $('#groupLangInput').value = group ? group.lang || 'en' : 'en';
  $('#groupSubjectInput').value = group ? group.subject || '' : '';
  $('#groupNameInput').value = group ? group.name : '';
  $('#groupEmojiInput').value = group ? group.emoji || '📚' : '📚';
  $('#groupExamInput').value = group ? group.examDate || '' : '';
  syncGroupModalFields();
  $('#groupModal').hidden = false;
  $('#groupNameInput').focus();
}

function saveGroupModal() {
  const name = $('#groupNameInput').value.trim();
  if (!name) return showBanner('Bitte gib der Gruppe einen Namen.');
  const kind = $('#groupKindInput').value;
  const lang = $('#groupLangInput').value || 'en';
  const subject = $('#groupSubjectInput').value.trim();
  const emoji = $('#groupEmojiInput').value;
  const examDate = $('#groupExamInput').value;

  if (state.editingGroupId) {
    const g = state.data.groups.find((x) => x.id === state.editingGroupId);
    if (g) {
      g.name = name;
      g.kind = kind;
      g.lang = lang;
      g.subject = subject;
      g.emoji = emoji;
      g.examDate = examDate;
    }
  } else {
    state.data.groups.push(createGroup({ name, kind, lang, subject, emoji, examDate }));
  }
  saveLocalData();
  closeAllModals();
  if (state.activeGroupId && !$('#groupDetailView').hidden) openGroupDetail(state.activeGroupId);
  else renderGroups();
}

function openCardModal(card = null) {
  state.editingCardId = card ? card.id : null;
  const activeGroup = state.data.groups.find((g) => g.id === (card?.groupId || state.activeGroupId));
  const isQuiz = (activeGroup?.kind || 'vocab') === 'quiz';
  const langMeta = getVocabLang(activeGroup?.lang);
  $('#cardModalTitle').textContent = card ? 'Karte bearbeiten' : 'Neue Lernkarte';
  $('#cardDeLabel').textContent = isQuiz ? 'Frage' : 'Deutsch';
  $('#cardEnLabel').textContent = isQuiz ? 'Antwort' : langMeta.label;
  $('#cardDeInput').placeholder = isQuiz ? 'z. B. Warum verlieren Laubbäume im Herbst ihre Blätter?' : 'z. B. der Apfel';
  $('#cardEnInput').placeholder = isQuiz ? 'z. B. Um im Winter Wasser zu sparen' : 'z. B. apple';
  $('#cardExEnWrap').hidden = isQuiz;
  $('#cardVocabToolsWrap').hidden = isQuiz;
  $('#cardExDeLabel').textContent = isQuiz ? 'Erklärung / Merkhilfe (optional)' : 'Beispielsatz Deutsch (optional)';
  $('#cardExDeInput').placeholder = isQuiz ? 'z. B. Über die Blätter verdunstet Wasser.' : 'Ich esse jeden Tag einen Apfel.';

  $('#cardDeInput').value = card ? card.de : '';
  $('#cardEnInput').value = card ? card.en : '';
  $('#cardExEnInput').value = card ? card.exampleEn || '' : '';
  $('#cardExDeInput').value = card ? card.exampleDe || '' : '';
  $('#cardAltDeInput').value = card && Array.isArray(card.altDe) ? card.altDe.join(', ') : '';
  $('#cardAltEnInput').value = card && Array.isArray(card.altEn) ? card.altEn.join(', ') : '';
  $('#cardSynonymsStatus').textContent = '';
  $('#cardModal').hidden = false;
  $('#cardDeInput').focus();
}

function saveCardModal() {
  const de = $('#cardDeInput').value.trim();
  const en = $('#cardEnInput').value.trim();
  const exampleEn = $('#cardExEnInput').value.trim();
  const exampleDe = $('#cardExDeInput').value.trim();
  const parseCsvAlts = (str) =>
    String(str || '').split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  const altDe = parseCsvAlts($('#cardAltDeInput').value);
  const altEn = parseCsvAlts($('#cardAltEnInput').value);
  if (!de || !en) return showBanner('Bitte Deutsch und Englisch ausfüllen.');

  if (state.editingCardId) {
    const c = state.data.cards.find((x) => x.id === state.editingCardId);
    if (c) {
      c.de = de;
      c.en = en;
      c.exampleEn = exampleEn;
      c.exampleDe = exampleDe;
      c.altDe = altDe;
      c.altEn = altEn;
    }
  } else {
    state.data.cards.push(createCard({ groupId: state.activeGroupId, de, en, exampleEn, exampleDe, altDe, altEn }));
  }
  saveLocalData();
  closeAllModals();
  if (state.practice && !$('#practiceView').hidden) {
    for (const qCard of state.practice.queue) {
      if (qCard.id === state.editingCardId) {
        qCard.de = de;
        qCard.en = en;
        qCard.exampleEn = exampleEn;
        qCard.exampleDe = exampleDe;
        qCard.altDe = altDe;
        qCard.altEn = altEn;
      }
    }
    for (const gCard of state.practice.groupCards) {
      if (gCard.id === state.editingCardId) {
        gCard.de = de;
        gCard.en = en;
        gCard.exampleEn = exampleEn;
        gCard.exampleDe = exampleDe;
        gCard.altDe = altDe;
        gCard.altEn = altEn;
      }
    }
    renderPracticeCard();
  } else {
    renderCardList();
  }
}

/* ------------------------- Scan & Import Logic ------------------------- */

async function compressImage(file) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  const img = bitmap || await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = URL.createObjectURL(file);
  });
  const max = 1800;
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.88);
}

function openScanModal() {
  const activeGroup = state.data.groups.find((g) => g.id === state.activeGroupId);
  const isQuiz = (activeGroup?.kind || 'vocab') === 'quiz';
  $('#scanModeSelect').value = isQuiz ? 'quiz' : 'vocab';
  $('#scanLangSelect').value = activeGroup?.lang || 'en';
  $('#scanLangWrap').hidden = isQuiz;
  $('#scanStatus').textContent = state.visionLabel ? `Aktives Scan-Modell: ${state.visionLabel}` : '';
  $('#scanProgressWrap').hidden = true;
  $('#scanProgressFill').style.width = '0%';
  $('#scanPctLabel').textContent = '0%';
  $('#scanModal').hidden = false;
  setTimeout(() => $('#scanPasteBox')?.focus(), 50);
}

async function handleScanFile(file) {
  if (!file) return;
  const wrap = $('#scanProgressWrap');
  const fill = $('#scanProgressFill');
  const pctEl = $('#scanPctLabel');
  const aiEl = $('#scanAiLabel');
  const setProg = (pct, msg) => {
    fill.style.width = `${pct}%`;
    pctEl.textContent = `${pct}%`;
    if (msg !== undefined) $('#scanStatus').textContent = msg;
  };

  wrap.hidden = false;
  aiEl.textContent = `🤖 KI: ${state.visionLabel || 'Vision-Modell'}`;
  setProg(15, '⏳ Foto wird verkleinert und vorbereitet…');

  let pct = 25;
  let timer = null;
  try {
    const dataUrl = await compressImage(file);
    setProg(35, `⏳ ${state.visionLabel || 'KI'} liest Vokabeln & Beispielsätze aus…`);
    pct = 35;
    timer = setInterval(() => {
      if (pct < 90) {
        pct += Math.max(1, Math.round((92 - pct) / 6));
        setProg(pct);
      }
    }, 450);

    const scanMode = $('#scanModeSelect').value;
    const scanLang = $('#scanLangSelect').value || 'en';
    const res = await fetch('/api/flashcards/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ childId: state.child.id, image: dataUrl, mode: scanMode, lang: scanLang }),
    });
    clearInterval(timer);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      wrap.hidden = true;
      const statusEl = $('#scanStatus');
      statusEl.innerHTML = '';
      if (data.code === 'vision_unsupported') {
        statusEl.append(
          document.createTextNode(
            data.isMock
              ? 'Aktuell ist der Übungsmodus aktiv (ohne Vision-KI). Bitte unter /admin → Einstellungen einen Gemini- oder OpenAI-Key als Haupt-/Ausweichmodell speichern. '
              : 'Das aktuell aktive Modell kann keine Bilder lesen (z. B. DeepSeek). Bitte unter /admin → Einstellungen Gemini oder OpenAI als Haupt- oder Ausweichmodell einrichten. '
          )
        );
        if (data.isMock) {
          const demoBtn = el('button', 'fc-btn small secondary', '✨ Demo-Scan ausprobieren');
          demoBtn.style.marginTop = '8px';
          demoBtn.onclick = () => {
            closeAllModals();
            openImportPreview(
              [
                { de: 'der Apfel', en: 'apple', exampleEn: 'I eat an apple.', exampleDe: 'Ich esse einen Apfel.' },
                { de: 'der Baum', en: 'tree', exampleEn: 'The tree is very tall.', exampleDe: 'Der Baum ist sehr groß.' },
                { de: 'laufen', en: 'to run', exampleEn: 'We run in the park.', exampleDe: 'Wir laufen im Park.' },
              ],
              { title: '📷 Demo-Scan (Übungsmodus)', showSourceControls: false, defaultGroupName: 'Buchseite Demo' }
            );
          };
          statusEl.append(document.createElement('br'), demoBtn);
        }
      } else {
        statusEl.textContent = data.error || 'Scan fehlgeschlagen.';
      }
      return;
    }
    if (data.provider && data.model) {
      aiEl.textContent = `🤖 KI: ${data.provider} (${data.model})`;
    }
    setProg(100, '✅ Fertig!');
    setTimeout(() => {
      closeAllModals();
      const scanLang = $('#scanLangSelect').value || 'en';
      const lm = getVocabLang(scanLang);
      openImportPreview(data.items || [], {
        title: `📷 Gescannte ${scanMode === 'quiz' ? 'Lernkarten' : 'Vokabeln'} (${data.model || state.visionLabel})`,
        showSourceControls: false,
        defaultGroupName: scanMode === 'quiz' ? 'Schulbuch Lernkarten' : `${lm.label} Scan`,
        defaultGroupMeta: { kind: scanMode, lang: scanLang, subject: '', emoji: scanMode === 'quiz' ? '🧠' : lm.flag },
        emptyNote: data.rawNote || '',
      });
    }, 220);
  } catch (err) {
    if (timer) clearInterval(timer);
    wrap.hidden = true;
    $('#scanStatus').textContent = 'Fehler beim Scannen: ' + err.message;
  }
}

async function openChatImport() {
  let text = localStorage.getItem(CHAT_IMPORT_KEY) || '';
  if (text.trim().startsWith('{')) {
    try {
      const payload = JSON.parse(text);
      if (payload?.version === 2 && Array.isArray(payload.items) && payload.items.length) {
        const isQuiz = payload.kind === 'quiz';
        openImportPreview(payload.items, {
          title: isQuiz ? '🧠 Lernkarten aus KI-Antwort' : '🗣️ Vokabeln aus KI-Antwort',
          showSourceControls: false,
          rawText: '',
          defaultGroupName: payload.groupName || (isQuiz ? 'Kiki Lernkarten' : 'Kiki Vokabeln'),
          defaultGroupMeta: {
            kind: isQuiz ? 'quiz' : 'vocab',
            lang: payload.lang || (isQuiz ? 'de' : 'en'),
            subject: isQuiz ? 'Wissen' : '',
            emoji: isQuiz ? '🧠' : '🗣️',
          },
        });
        return;
      }
    } catch {}
  }
  if (!text) {
    // Fallback: try fetching latest conversation assistant message
    try {
      const listRes = await fetch(`/api/conversations?childId=${encodeURIComponent(state.child.id)}`);
      if (listRes.ok) {
        const listData = await listRes.json();
        const latest = listData.conversations?.[0];
        if (latest) {
          const convRes = await fetch(`/api/conversations/${encodeURIComponent(latest.id)}?childId=${encodeURIComponent(state.child.id)}`);
          if (convRes.ok) {
            const convData = await convRes.json();
            const assistantMsgs = (convData.conversation?.messages || []).filter((m) => m.role === 'assistant');
            text = assistantMsgs[assistantMsgs.length - 1]?.text || '';
          }
        }
      }
    } catch {}
  }

  if (!text) {
    return showBanner('Keine letzte KI-Antwort gefunden. Frag Kiki zuerst im Chat nach Vokabeln!');
  }

  let items = [];
  try {
    const res = await fetch('/api/flashcards/extract', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ childId: state.child.id, text }),
    });
    if (res.ok) {
      const data = await res.json();
      items = data.items || [];
    }
  } catch {}

  if (!items.length) {
    items = parseExternalVocabText(text);
  }
  const activeGrpChat = state.data.groups.find((g) => g.id === state.activeGroupId);
  if ((activeGrpChat?.kind || 'vocab') !== 'quiz') {
    items = await autoTranslateMissingItems(items, activeGrpChat?.lang || 'en');
  }

  openImportPreview(items, {
    title: '💬 Vokabeln aus KI-Antwort',
    showSourceControls: true,
    rawText: text,
    defaultGroupName: 'Kiki Chat Vokabeln',
  });
}

async function autoTranslateMissingItems(items, langCode = 'en') {
  const needs = items.some((x) => !x.de || !x.en || x.de.toLowerCase() === x.en.toLowerCase());
  if (!needs) return items;
  try {
    const res = await fetch('/api/flashcards/translate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ childId: state.child.id, lang: langCode, items }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.items)) return data.items;
    }
  } catch {}
  return items;
}

function openImportPreview(items = [], { title = '📥 Vokabeln importieren', showSourceControls = true, rawText = '', defaultGroupName = 'Importierte Vokabeln', defaultGroupMeta = { kind: 'vocab', subject: '', emoji: '📚' }, emptyNote = '' } = {}) {
  state.defaultImportMeta = defaultGroupMeta || { kind: 'vocab', subject: '', emoji: '📚' };
  state.importItems = items.map((x) => ({
    checked: true,
    de: x.de || '',
    en: x.en || '',
    exampleDe: x.exampleDe || '',
    exampleEn: x.exampleEn || '',
    group: x.group || '',
  }));

  $('#importModalTitle').textContent = title;
  $('#importSourceControls').hidden = !showSourceControls;
  $('#importTextArea').value = rawText;

  const targetKind = state.defaultImportMeta.kind || 'vocab';
  const matchingGroups = state.data.groups.filter((g) => (g.kind || 'vocab') === targetKind);

  const sel = $('#importTargetGroup');
  sel.innerHTML = '';
  const active = state.activeGroupId ? matchingGroups.find((g) => g.id === state.activeGroupId) : null;
  if (active) {
    sel.append(new Option(`Aktuelle Gruppe: ${active.name}`, active.id));
  }
  for (const g of matchingGroups) {
    if (g.id === active?.id) continue;
    sel.append(new Option(`${g.emoji || (targetKind === 'quiz' ? '🧠' : '📚')} ${g.name}`, g.id));
  }
  sel.append(new Option('＋ Neue Gruppe anlegen…', '__new__'));
  if (!active && (targetKind === 'quiz' || !matchingGroups.length)) {
    sel.value = '__new__';
  }

  $('#importNewGroupWrap').hidden = sel.value !== '__new__';
  $('#importNewGroupName').value = defaultGroupName;

  renderImportPreviewList(emptyNote);
  $('#importModal').hidden = false;
}

function updateConfirmImportState() {
  $('#confirmImportBtn').disabled =
    state.importItems.filter((x) => x.checked && (x.de || x.en)).length === 0;
}

function renderImportPreviewList(emptyNote = '') {
  const list = $('#importPreviewList');
  list.innerHTML = '';
  const items = state.importItems;
  const isQuiz = state.defaultImportMeta?.kind === 'quiz';
  $('#importPreviewCount').textContent = items.length
    ? `${items.length} ${isQuiz ? 'Lernkarten' : 'Vokabeln'} erkannt – du kannst sie hier noch bearbeiten:`
    : emptyNote
      ? `Keine Einträge erkannt (KI-Antwort: ${emptyNote})`
      : 'Noch keine Einträge erkannt.';
  updateConfirmImportState();

  if (!items.length) return;
  const header = el('div', 'fc-preview-item');
  header.style.background = 'transparent';
  header.style.border = 'none';
  header.style.padding = '2px 8px';
  header.style.fontWeight = '700';
  header.style.fontSize = '0.85rem';
  const lm = getVocabLang(state.defaultImportMeta?.lang);
  header.append(
    el('span', '', ''),
    el('span', '', isQuiz ? '❓ Frage' : '🇩🇪 Deutsch'),
    el('span', '', isQuiz ? '💡 Antwort' : `${lm.flag} ${lm.label}`)
  );
  list.append(header);

  items.forEach((item, idx) => {
    const row = el('div', 'fc-preview-item');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = item.checked;
    cb.onchange = () => {
      item.checked = cb.checked;
      updateConfirmImportState();
    };

    const inDe = el('input', 'fc-input');
    inDe.value = item.de;
    inDe.placeholder = 'Deutsch';
    inDe.oninput = () => {
      item.de = inDe.value.trim();
      updateConfirmImportState();
    };

    const inEn = el('input', 'fc-input');
    inEn.value = item.en;
    inEn.placeholder = 'Englisch';
    inEn.oninput = () => {
      item.en = inEn.value.trim();
      updateConfirmImportState();
    };

    const exWrap = el('div', 'fc-preview-item-ex');
    const inExDe = el('input', 'fc-input');
    inExDe.value = item.exampleDe;
    inExDe.placeholder = 'Beispielsatz (DE)';
    inExDe.oninput = () => (item.exampleDe = inExDe.value.trim());

    const inExEn = el('input', 'fc-input');
    inExEn.value = item.exampleEn;
    inExEn.placeholder = 'Beispielsatz (EN)';
    inExEn.oninput = () => (item.exampleEn = inExEn.value.trim());

    exWrap.append(inExDe, inExEn);
    row.append(cb, inDe, inEn, exWrap);
    list.append(row);
  });
}

function confirmImport() {
  const selected = state.importItems.filter((x) => x.checked && (x.de || x.en));
  if (!selected.length) return;

  let targetGroupId = $('#importTargetGroup').value;
  if (targetGroupId === '__new__') {
    const name = $('#importNewGroupName').value.trim() || 'Neue Gruppe';
    const meta = state.defaultImportMeta || {};
    const g = createGroup({ name, kind: meta.kind || 'vocab', lang: meta.lang || 'en', subject: meta.subject || '', emoji: meta.emoji || '📚' });
    state.data.groups.push(g);
    targetGroupId = g.id;
  }

  const addedIds = [];
  for (const item of selected) {
    let gid = targetGroupId;
    if (item.group && $('#importTargetGroup').value === '__new__' && selected.some((x) => x.group)) {
      let existing = state.data.groups.find((g) => g.name.toLowerCase() === item.group.toLowerCase());
      if (!existing) {
        const meta = state.defaultImportMeta || {};
        existing = createGroup({ name: item.group, kind: meta.kind || 'vocab', lang: meta.lang || 'en', subject: meta.subject || '' });
        state.data.groups.push(existing);
      }
      gid = existing.id;
    }
    const card = createCard({
      groupId: gid,
      de: item.de,
      en: item.en,
      exampleDe: item.exampleDe,
      exampleEn: item.exampleEn,
    });
    state.data.cards.push(card);
    addedIds.push(card.id);
  }

  const targetGroup = state.data.groups.find((g) => g.id === targetGroupId);
  const isQuizGroup = (targetGroup?.kind || 'vocab') === 'quiz';

  saveLocalData();
  closeAllModals();
  showBanner(
    isQuizGroup
      ? `${selected.length} Lernkarten gespeichert! 🎉`
      : `${selected.length} Vokabeln gespeichert! 🌐 Google Translate prüft im Hintergrund…`,
    false
  );
  if (state.activeGroupId && !$('#groupDetailView').hidden) renderCardList();
  else renderGroups();

  if (!isQuizGroup) runBackgroundGoogleEnrich(addedIds, targetGroup?.lang || 'en');
}

async function runBackgroundGoogleEnrich(cardIds, langCode = 'en') {
  if (!cardIds.length) return;
  let changed = false;

  // 1. Translate any missing or identical (apple <-> apple) cards
  const targets = state.data.cards.filter((c) => cardIds.includes(c.id));
  const missing = targets.filter((c) => !c.de || !c.en || c.de.toLowerCase() === c.en.toLowerCase());
  if (missing.length) {
    try {
      const res = await fetch('/api/flashcards/translate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          childId: state.child.id,
          lang: langCode,
          items: missing.map((c) => ({ id: c.id, de: c.de, en: c.en })),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        for (const tr of data.items || []) {
          const card = state.data.cards.find((c) => c.id === tr.id);
          if (card) {
            if (tr.de && tr.de !== card.de) { card.de = tr.de; changed = true; }
            if (tr.en && tr.en !== card.en) { card.en = tr.en; changed = true; }
          }
        }
      }
    } catch {}
  }

  // 2. Fetch Google Translate alternative meanings in small parallel batches
  const needSyns = targets.filter((c) => c.de && c.en && !(c.altDe?.length || c.altEn?.length));
  for (let i = 0; i < needSyns.length; i += 4) {
    const batch = needSyns.slice(i, i + 4);
    await Promise.all(
      batch.map(async (c) => {
        try {
          const res = await fetch('/api/flashcards/synonyms', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ childId: state.child.id, lang: langCode, de: c.de, en: c.en }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.altDe?.length || data.altEn?.length) {
              c.altDe = data.altDe || [];
              c.altEn = data.altEn || [];
              changed = true;
            }
          }
        } catch {}
      })
    );
  }

  if (changed) {
    saveLocalData();
    if (state.activeGroupId && !$('#groupDetailView').hidden) renderCardList();
    else if (!$('#groupsView').hidden) renderGroups();
    showBanner('🌐 Google Translate hat Übersetzungen & Bedeutungen im Hintergrund ergänzt.', false);
  }
}

function downloadCsv(groupId = null) {
  const groups = groupId ? state.data.groups.filter((g) => g.id === groupId) : state.data.groups;
  const cards = groupId ? state.data.cards.filter((c) => c.groupId === groupId) : state.data.cards;
  const csv = exportGroupsToCsv(groups, cards);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const label = groupId ? (groups[0]?.name || 'gruppe').replace(/[^a-z0-9_-]+/gi, '_') : 'alle-lernkarten';
  a.download = `kiki-lernkarten-${label}.csv`;
  a.click();
}

/* -------------------------- Split & Merge Modal -------------------------- */

function openSplitMergeModal(defaultTab = 'split') {
  if (!state.data.groups.length) return showBanner('Lege zuerst mindestens eine Gruppe an.');
  const sel = $('#splitSourceSelect');
  sel.innerHTML = '';
  for (const g of state.data.groups) {
    const count = state.data.cards.filter((c) => c.groupId === g.id).length;
    sel.append(new Option(`${g.emoji || '📚'} ${g.name} (${count})`, g.id));
  }
  if (state.activeGroupId) sel.value = state.activeGroupId;

  const chk = $('#mergeChecklist');
  chk.innerHTML = '';
  for (const g of state.data.groups) {
    const count = state.data.cards.filter((c) => c.groupId === g.id).length;
    const label = el('label');
    label.style.display = 'flex';
    label.style.gap = '8px';
    label.style.alignItems = 'center';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = g.id;
    label.append(cb, document.createTextNode(`${g.emoji || '📚'} ${g.name} (${count} Karten)`));
    chk.append(label);
  }

  switchSplitMergeTab(defaultTab);
  $('#splitMergeModal').hidden = false;
}

function switchSplitMergeTab(tab) {
  $('#splitPane').hidden = tab !== 'split';
  $('#mergePane').hidden = tab !== 'merge';
  $('#tabSplitBtn').classList.toggle('primary', tab === 'split');
  $('#tabMergeBtn').classList.toggle('primary', tab === 'merge');
}

/* ------------------------------ Practice ------------------------------ */

function openPracticeSetup(groupId) {
  state.activeGroupId = groupId;
  const g = state.data.groups.find((x) => x.id === groupId);
  if (!g) return;
  const isQuiz = (g.kind || 'vocab') === 'quiz';
  const lm = getVocabLang(g.lang);
  $('#setupGroupTitle').textContent = `${g.emoji || (isQuiz ? '🧠' : lm.flag)} ${g.name}`;

  const dirSel = $('#setupDirection');
  dirSel.options[0].text = isQuiz ? 'Frage → Antwort' : `Deutsch → ${lm.label}`;
  dirSel.options[1].text = isQuiz ? 'Antwort → Frage' : `${lm.label} → Deutsch`;

  const modeSel = $('#setupMode');
  for (const opt of modeSel.options) {
    if (['listen', 'scramble', 'sentence'].includes(opt.value)) opt.hidden = isQuiz;
    if (opt.value === 'ai-answer') opt.hidden = !isQuiz;
  }
  if (isQuiz && ['listen', 'scramble', 'sentence'].includes(modeSel.value)) {
    modeSel.value = 'choice';
  } else if (!isQuiz && modeSel.value === 'ai-answer') {
    modeSel.value = 'choice';
  }
  $('#setupShowExampleLabel').textContent = isQuiz
    ? 'Erklärung / Merkhilfe bei der Antwort einblenden'
    : 'Beispielsatz bei der Antwort einblenden';
  $('#setupAllowAltsWrap').hidden = isQuiz;

  showView('#practiceSetupView');
}

function startPractice() {
  const g = state.data.groups.find((x) => x.id === state.activeGroupId);
  const groupKind = (g?.kind || 'vocab') === 'quiz' ? 'quiz' : 'vocab';
  const groupCards = state.data.cards.filter((c) => c.groupId === state.activeGroupId);
  const scope = $('#setupScope').value;
  const direction = $('#setupDirection').value;
  const mode = $('#setupMode').value;
  const limit = Number.parseInt($('#setupLimit').value, 10) || 10;
  const showExample = $('#setupShowExample').checked;
  const allowAlts = groupKind === 'vocab' && $('#setupAllowAlts').checked;

  let queue = selectPracticeCards(groupCards, { mode: scope, limit });
  if (!queue.length && scope === 'due') {
    queue = selectPracticeCards(groupCards, { mode: 'all', limit });
    if (queue.length) showBanner('Heute war nichts fällig – wir üben eine Extra-Runde!', false);
  }
  if (!queue.length) {
    return showBanner('Keine passenden Karten für diese Auswahl gefunden.');
  }

  state.practice = {
    groupKind,
    groupLang: g?.lang || 'en',
    groupCards,
    queue,
    index: 0,
    direction,
    mode,
    showExample,
    allowAlts,
    correct: 0,
    wrong: 0,
    streak: 0,
    wrongIds: new Set(),
    retriedIds: new Set(),
    examResults: [],
    answered: false,
  };

  showView('#practiceView');
  renderPracticeCard();
}

function setMascot(emoji, text, bounce = false) {
  const m = $('#mascotEmoji');
  m.textContent = emoji;
  m.classList.remove('bounce');
  if (bounce) {
    void m.offsetWidth;
    m.classList.add('bounce');
  }
  $('#mascotText').textContent = text;
}

function renderPracticeCard() {
  stopMicSession();
  const p = state.practice;
  if (!p) return;
  if (p.index >= p.queue.length) return finishPractice();

  p.answered = false;
  $('#practiceFeedback').hidden = true;
  $('#practiceNextWrap').hidden = true;

  const card = p.queue[p.index];
  const dir = p.direction === 'mixed' ? (Math.random() < 0.5 ? 'de-en' : 'en-de') : p.direction;
  p.currentDir = dir;

  const promptText = dir === 'de-en' ? card.de : card.en;
  const targetText = dir === 'de-en' ? card.en : card.de;
  const isQuiz = p.groupKind === 'quiz';
  const lm = getVocabLang(p.groupLang);
  const promptLang = isQuiz ? 'de-DE' : (dir === 'de-en' ? 'de-DE' : lm.bcp47);
  const targetLang = isQuiz ? 'de-DE' : (dir === 'de-en' ? lm.bcp47 : 'de-DE');

  $('#practiceCounter').textContent = `${p.index + 1} / ${p.queue.length}`;
  $('#practiceStreak').textContent = p.mode === 'exam' ? '📝 Test' : `🔥 ${p.streak}`;
  $('#practiceProgressFill').style.width = `${Math.round((p.index / p.queue.length) * 100)}%`;

  setMascot(
    '🦊',
    p.mode === 'sentence'
      ? 'Schreib oder sprich einen eigenen Satz mit dem Wort!'
      : p.mode === 'ai-answer'
        ? 'Antworte in deinen eigenen Worten – Kiki prüft den Sinn!'
        : p.mode === 'exam'
          ? 'Prüfungsmodus: Die Auswertung kommt am Schluss!'
          : 'Du schaffst das!'
  );

  const stage = $('#practiceStageBody');
  stage.innerHTML = '';

  const dirLabelText = isQuiz
    ? (dir === 'de-en' ? 'Frage → Antwort' : 'Antwort → Frage')
    : (dir === 'de-en' ? `Deutsch → ${lm.label}` : `${lm.label} → Deutsch`);

  if (p.mode === 'flip') {
    const scene = el('div', 'fc-flip-scene');
    const flipCard = el('div', 'fc-flip-card');
    const front = el('div', 'fc-face');
    front.append(
      el('div', 'fc-dir-label', dirLabelText),
      el('div', 'fc-word-big', promptText)
    );
    const speakFront = el('button', 'fc-btn small', '🔊 Vorlesen');
    speakFront.onclick = (e) => { e.stopPropagation(); speakWord(promptText, promptLang); };
    const editFront = el('button', 'fc-btn small', '✏️ Bereinigen');
    editFront.onclick = (e) => { e.stopPropagation(); stopMicSession(); openCardModal(card); };
    const frontActions = el('div', '');
    frontActions.style.display = 'flex';
    frontActions.style.gap = '8px';
    frontActions.style.justifyContent = 'center';
    frontActions.append(speakFront, editFront);
    front.append(frontActions);

    const back = el('div', 'fc-face fc-face-back');
    back.append(
      el('div', 'fc-dir-label', 'Lösung'),
      el('div', 'fc-word-big', targetText)
    );
    const speakBack = el('button', 'fc-btn small', '🔊 Vorlesen');
    speakBack.onclick = (e) => { e.stopPropagation(); speakWord(targetText, targetLang); };
    back.append(speakBack);

    flipCard.append(front, back);
    scene.append(flipCard);
    stage.append(scene);

    const controls = el('div', '');
    controls.style.display = 'flex';
    controls.style.gap = '10px';
    controls.style.justifyContent = 'center';
    controls.style.flexWrap = 'wrap';

    const flipBtn = el('button', 'fc-btn primary', '🔄 Karte umdrehen');
    const knowBtn = el('button', 'fc-btn secondary', '✅ Gewusst');
    const retryBtn = el('button', 'fc-btn soft', '🔁 Noch üben');
    knowBtn.hidden = true;
    retryBtn.hidden = true;

    const doFlip = () => {
      flipCard.classList.toggle('is-flipped');
      playSound('flip');
      flipBtn.hidden = true;
      knowBtn.hidden = false;
      retryBtn.hidden = false;
    };
    flipCard.onclick = doFlip;
    flipBtn.onclick = doFlip;
    knowBtn.onclick = () => recordOutcome(true, 'Klasse! Gewusst.');
    retryBtn.onclick = () => recordOutcome(false, 'Kein Problem – kommt gleich nochmal!');

    controls.append(flipBtn, knowBtn, retryBtn);
    stage.append(controls);
    return;
  }

  // Prompt Card for choice / type / mic / listen / scramble / sentence
  const promptCard = el('div', 'fc-prompt-card');
  const dirLabel = el('div', 'fc-dir-label',
    p.mode === 'listen'
      ? 'Höre genau zu und tippe das Wort'
      : p.mode === 'sentence'
        ? `Beispielsatz bilden (${targetLang === 'de-DE' ? 'Deutsch' : lm.label})`
        : p.mode === 'ai-answer'
          ? 'Freie Antwort (KI-geprüft)'
          : p.mode === 'exam'
            ? `Prüfung · ${dirLabelText}`
            : dirLabelText
  );
  promptCard.append(dirLabel);

  if (p.mode === 'listen') {
    const listenBtn = el('button', 'fc-btn secondary', '🔊 Wort anhören');
    listenBtn.style.margin = '12px auto';
    listenBtn.onclick = () => speakWord(targetText, targetLang);
    promptCard.append(listenBtn);
    setTimeout(() => speakWord(targetText, targetLang), 180);
  } else {
    const wordEl = el('div', 'fc-word-big', p.mode === 'sentence' ? `${card.en} (${card.de})` : promptText);
    promptCard.append(wordEl);
    const speakBtn = el('button', 'fc-btn small', '🔊 Vorlesen');
    speakBtn.onclick = () => speakWord(p.mode === 'sentence' ? card.en : promptText, p.mode === 'sentence' ? lm.bcp47 : promptLang);
    const editBtn = el('button', 'fc-btn small', '✏️ Bereinigen');
    editBtn.title = 'Vokabel direkt bearbeiten';
    editBtn.onclick = () => { stopMicSession(); openCardModal(card); };
    const promptBtns = el('div', '');
    promptBtns.style.display = 'flex';
    promptBtns.style.gap = '8px';
    promptBtns.style.justifyContent = 'center';
    promptBtns.append(speakBtn, editBtn);
    promptCard.append(promptBtns);
  }
  stage.append(promptCard);

  if (p.mode === 'choice' || p.mode === 'exam') {
    const choices = buildChoices(card, p.groupCards, dir, 4);
    const grid = el('div', 'fc-choices');
    choices.forEach((ch, idx) => {
      const btn = el('button', 'fc-choice-btn');
      btn.append(el('span', 'fc-choice-num', String(idx + 1)), el('span', '', ch.text));
      btn.onclick = () => {
        if (p.answered) return;
        if (p.mode === 'exam') {
          p.answered = true;
          p.examResults.push({ card, promptText, expected: targetText, userAnswer: ch.text, correct: ch.correct });
          const updated = reviewCard(card, ch.correct);
          const idxInStore = state.data.cards.findIndex((c) => c.id === card.id);
          if (idxInStore >= 0) state.data.cards[idxInStore] = updated;
          if (ch.correct) p.correct += 1;
          else { p.wrong += 1; p.wrongIds.add(card.id); }
          saveLocalData();
          p.index += 1;
          renderPracticeCard();
          return;
        }
        grid.querySelectorAll('button').forEach((b, i) => {
          b.disabled = true;
          if (choices[i].correct) b.classList.add('is-correct');
        });
        if (!ch.correct) btn.classList.add('is-wrong');
        recordOutcome(ch.correct, ch.correct ? 'Richtig!' : `Richtig wäre: ${targetText}`);
      };
      grid.append(btn);
    });
    stage.append(grid);
    return;
  }

  if (p.mode === 'scramble') {
    // Use only the first clean variant (no "/", ",", or parenthetical hints) so kids don't get overwhelmed
    const firstVariant = String(targetText)
      .split(/[,/;]/)[0]
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[.,!?;:"'„“‚‘]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const cleanTarget = firstVariant || targetText.replace(/\s+/g, ' ').trim();
    const letters = cleanTarget.split('').sort(() => Math.random() - 0.5);
    const picked = [];
    const slots = el('div', 'fc-scramble-slots');
    const tiles = el('div', 'fc-scramble-tiles');

    const renderScramble = () => {
      slots.innerHTML = '';
      tiles.innerHTML = '';
      picked.forEach((entry, idx) => {
        const b = el('button', 'fc-tile slot', entry.ch === ' ' ? '␣' : entry.ch);
        b.onclick = () => {
          if (p.answered) return;
          picked.splice(idx, 1);
          renderScramble();
        };
        slots.append(b);
      });
      letters.forEach((ch, i) => {
        if (picked.some((x) => x.idx === i)) return;
        const b = el('button', 'fc-tile', ch === ' ' ? '␣' : ch);
        b.onclick = () => {
          if (p.answered) return;
          picked.push({ idx: i, ch });
          renderScramble();
        };
        tiles.append(b);
      });
    };
    renderScramble();

    const checkBtn = el('button', 'fc-btn primary', '✓ Prüfen');
    checkBtn.style.marginTop = '10px';
    checkBtn.onclick = () => {
      if (p.answered) return;
      const attempt = picked.map((x) => x.ch).join('');
      const res = checkTypedAnswer(attempt, cleanTarget);
      recordOutcome(res.correct, res.correct ? 'Super zusammengesetzt!' : `Lösung: ${cleanTarget}`);
    };
    stage.append(slots, tiles, checkBtn);
    return;
  }

  // Type / Listen / Mic / Sentence modes
  const form = el('form', '');
  form.style.display = 'flex';
  form.style.gap = '8px';
  form.style.flexWrap = 'wrap';

  const input = el('input', 'fc-input');
  input.style.flex = '1';
  input.style.minWidth = '200px';
  input.placeholder = p.mode === 'sentence'
    ? 'Schreib deinen Satz hier…'
    : 'Deine Antwort…';

  const micBtn = el('button', 'fc-btn', '🎤');
  micBtn.type = 'button';
  micBtn.title = 'Antwort einsprechen';
  const submitBtn = el('button', 'fc-btn primary', '✓ Prüfen');
  submitBtn.type = 'submit';
  form.append(input, micBtn, submitBtn);

  let meterFill = null;
  if (p.mode === 'mic' || p.mode === 'sentence') {
    const meterWrap = el('div', 'fc-mic-meter-wrap');
    const meter = el('div', 'fc-mic-meter');
    meterFill = el('div', 'fc-mic-meter-fill');
    meter.append(meterFill);
    meterWrap.append(el('span', 'muted', '🎙️ Pegel'), meter);
    form.append(meterWrap);
  }

  micBtn.onclick = () => {
    startMicRecognition(
      targetLang,
      (transcript, alts = []) => {
        const list = alts.length ? alts : [transcript];
        const exactAlt = list.find((a) => checkTypedAnswer(a, targetText).exact);
        input.value = exactAlt || transcript;
        if (meterFill) meterFill.style.width = '0%';
        if (p.mode === 'mic') form.requestSubmit();
      },
      (msg, isErr) => setMascot(isErr ? '🦊' : '🎤', msg),
      meterFill
    );
  };

  stage.append(form);
  if (p.mode !== 'mic') input.focus();
  else setTimeout(() => { if (!p.answered) micBtn.click(); }, 180);

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (p.answered) return;
    const val = input.value.trim();
    if (!val) return;

    if (p.mode === 'ai-answer') {
      submitBtn.disabled = true;
      setMascot('🦊', 'Kiki prüft deine Antwort…');
      try {
        const res = await fetch('/api/flashcards/check-answer', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            childId: state.child.id,
            question: promptText,
            expectedAnswer: targetText,
            userAnswer: val,
            explanation: card.exampleDe || '',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          submitBtn.disabled = false;
          return showBanner(data.error || 'Prüfung fehlgeschlagen.');
        }
        const msg = data.correct
          ? data.feedback
          : `${data.feedback} (Musterantwort: ${targetText})`;
        recordOutcome(Boolean(data.correct), msg, data.score === 'almost');
      } catch {
        submitBtn.disabled = false;
        showBanner('Verbindung fehlgeschlagen.');
      }
      return;
    }

    if (p.mode === 'sentence') {
      submitBtn.disabled = true;
      setMascot('🦊', 'Kiki liest deinen Satz…');
      try {
        const res = await fetch('/api/flashcards/check-sentence', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            childId: state.child.id,
            wordDe: card.de,
            wordEn: card.en,
            lang: p.groupLang || 'en',
            targetLang: dir === 'de-en' ? 'en' : 'de',
            userSentence: val,
            storedExample: dir === 'de-en' ? card.exampleEn : card.exampleDe,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          submitBtn.disabled = false;
          return showBanner(data.error || 'Prüfung fehlgeschlagen.');
        }
        const msg = [data.feedback, data.improved ? `Vorschlag: „${data.improved}“` : ''].filter(Boolean).join(' ');
        recordOutcome(Boolean(data.correct), msg, data.score === 'almost');
      } catch {
        submitBtn.disabled = false;
        showBanner('Verbindung fehlgeschlagen.');
      }
      return;
    }

    const res = checkAnswerWithAlternatives(
      val,
      targetText,
      p.allowAlts ? (dir === 'de-en' ? card.altEn || [] : card.altDe || []) : [],
      { allowShortTypo: p.mode === 'mic' }
    );
    if (res.usedAlternative) {
      recordOutcome(
        true,
        `Stimmt auch! („${val}“ ist eine andere Bedeutung) — offiziell im Test: „${targetText}“`,
        true
      );
    } else if (res.exact) {
      recordOutcome(true, 'Perfekt! 🎉');
    } else if (res.close) {
      recordOutcome(
        true,
        p.mode === 'mic' ? `Richtig verstanden! Lösung: ${targetText}` : `Fast richtig (kleiner Tippfehler)! Lösung: ${targetText}`,
        true
      );
    } else {
      recordOutcome(false, `Nicht ganz – richtig ist: ${targetText}`);
    }
  };
}

function recordOutcome(isCorrect, message, isAlmost = false) {
  stopMicSession();
  const p = state.practice;
  if (!p || p.answered) return;
  p.answered = true;

  const card = p.queue[p.index];
  const updated = reviewCard(card, isCorrect);
  const idxInStore = state.data.cards.findIndex((c) => c.id === card.id);
  if (idxInStore >= 0) state.data.cards[idxInStore] = updated;
  p.queue[p.index] = updated;

  if (isCorrect) {
    p.correct += 1;
    p.streak += 1;
    playSound('correct');
    setMascot('🦊', p.streak >= 3 ? `Wow! ${p.streak} richtige in Folge! 🌟` : 'Super gemacht!', true);
  } else {
    p.wrong += 1;
    p.streak = 0;
    p.wrongIds.add(card.id);
    playSound('wrong');
    setMascot('🦊', 'Kein Problem – wir üben das Wort gleich nochmal!');
    // Re-queue wrong card near the end if not already retried
    if (!p.retriedIds.has(card.id)) {
      p.retriedIds.add(card.id);
      const insertAt = Math.min(p.queue.length, p.index + 3);
      p.queue.splice(insertAt, 0, updated);
    }
  }
  saveLocalData();

  const fb = $('#practiceFeedback');
  fb.className = `fc-feedback ${isCorrect ? (isAlmost ? 'warn' : 'ok') : 'bad'}`;
  fb.innerHTML = '';
  fb.append(el('div', '', message));

  if (p.showExample && (card.exampleEn || card.exampleDe)) {
    const exBox = el('div', '');
    exBox.style.marginTop = '8px';
    exBox.style.paddingTop = '8px';
    exBox.style.borderTop = '1px solid var(--line)';
    exBox.style.display = 'flex';
    exBox.style.alignItems = 'center';
    exBox.style.justifyContent = 'space-between';
    exBox.style.gap = '8px';
    const exText = [card.exampleEn, card.exampleDe].filter(Boolean).join(' — ');
    const prefix = p.groupKind === 'quiz' ? '💡 Erklärung' : '💬 Beispiel';
    exBox.append(el('span', 'muted', `${prefix}: ${exText}`));
    const speakTextEx = card.exampleEn || card.exampleDe;
    const speakLangEx = card.exampleEn ? getVocabLang(p.groupLang).bcp47 : 'de-DE';
    if (speakTextEx) {
      const spk = el('button', 'fc-btn small', '🔊');
      spk.onclick = () => speakWord(speakTextEx, speakLangEx);
      exBox.append(spk);
    }
    fb.append(exBox);
  }

  fb.hidden = false;
  $('#practiceNextWrap').hidden = false;
  $('#practiceNextBtn').focus();
}

function finishPractice() {
  const p = state.practice;
  $('#practiceProgressFill').style.width = '100%';
  playSound('fanfare');
  launchConfetti();

  state.data.stats.rounds = (state.data.stats.rounds || 0) + 1;
  state.data.stats.stars = (state.data.stats.stars || 0) + p.correct;
  saveLocalData();

  setMascot('🦊', 'Geschafft! Du warst richtig fleißig!', true);
  const stage = $('#practiceStageBody');
  stage.innerHTML = '';
  $('#practiceFeedback').hidden = true;
  $('#practiceNextWrap').hidden = true;

  const summary = el('div', 'fc-prompt-card is-pop');
  const totalExam = p.examResults?.length || 0;
  const pctExam = totalExam ? Math.round((p.correct / totalExam) * 100) : 0;
  summary.innerHTML = p.mode === 'exam'
    ? `
      <div style="font-size:2.8rem">📝🏆</div>
      <h2>Prüfung beendet!</h2>
      <p>Punkte: <strong>${p.correct} / ${totalExam}</strong> (${pctExam}%)</p>
    `
    : `
      <div style="font-size:2.8rem">🏆⭐</div>
      <h2>Runde geschafft!</h2>
      <p>Richtig: <strong>${p.correct}</strong> · Nochmal geübt: <strong>${p.wrong}</strong></p>
    `;
  if (p.mode === 'exam' && p.examResults.some((r) => !r.correct)) {
    const errList = el('div', '');
    errList.style.textAlign = 'left';
    errList.style.marginTop = '12px';
    errList.append(el('strong', '', 'Zum Nachlernen:'));
    for (const r of p.examResults.filter((x) => !x.correct)) {
      const item = el('div', 'fc-row-ex', `❌ ${r.promptText} → Deine Wahl: „${r.userAnswer}“ · Richtig: „${r.expected}“`);
      errList.append(item);
    }
    summary.append(errList);
  }
  const btnRow = el('div', '');
  btnRow.style.display = 'flex';
  btnRow.style.gap = '10px';
  btnRow.style.justifyContent = 'center';
  btnRow.style.flexWrap = 'wrap';
  btnRow.style.marginTop = '14px';

  if (p.wrongIds.size > 0) {
    const retryHard = el('button', 'fc-btn secondary', `🔁 ${p.wrongIds.size} schwierige nochmal`);
    retryHard.onclick = () => {
      const hardCards = state.data.cards.filter((c) => p.wrongIds.has(c.id));
      state.practice = { ...p, queue: hardCards, index: 0, correct: 0, wrong: 0, streak: 0, wrongIds: new Set(), retriedIds: new Set() };
      renderPracticeCard();
    };
    btnRow.append(retryHard);
  }

  const backBtn = el('button', 'fc-btn primary', 'Zurück zu den Gruppen');
  backBtn.onclick = () => {
    state.practice = null;
    renderGroups();
  };
  btnRow.append(backBtn);
  summary.append(btnRow);
  stage.append(summary);
}

function launchConfetti() {
  const layer = $('#confettiLayer');
  layer.innerHTML = '';
  layer.hidden = false;
  const colors = ['#e8734a', '#4c8c7a', '#f2b705', '#6b8cff', '#ff6b9d'];
  for (let i = 0; i < 42; i++) {
    const piece = el('div', 'fc-confetti-piece');
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.6}s`;
    layer.append(piece);
  }
  setTimeout(() => {
    layer.hidden = true;
    layer.innerHTML = '';
  }, 2800);
}

/* ------------------------------ Events ------------------------------ */

function bindEvents() {
  $('#soundToggleBtn').onclick = () => {
    state.soundEnabled = !state.soundEnabled;
    localStorage.setItem(SOUND_KEY, state.soundEnabled ? 'on' : 'off');
    updateSoundButton();
    if (state.soundEnabled) playSound('correct');
  };

  $('#newGroupBtn').onclick = () => openGroupModal();
  $('#emptyNewGroupBtn').onclick = () => openGroupModal();
  $('#emptyDemoBtn').onclick = () => {
    const g = createGroup({ name: 'Englisch Starter', emoji: '🇬🇧' });
    state.data.groups.push(g);
    const demo = [
      ['der Apfel', 'apple', 'I eat a red apple.', 'Ich esse einen roten Apfel.'],
      ['der Hund', 'dog', 'The dog is playing in the garden.', 'Der Hund spielt im Garten.'],
      ['die Schule', 'school', 'We walk to school every morning.', 'Wir gehen jeden Morgen zur Schule.'],
      ['glücklich', 'happy', 'I am very happy today.', 'Ich bin heute sehr glücklich.'],
      ['lesen', 'to read', 'She likes to read funny books.', 'Sie liest gerne lustige Bücher.'],
    ];
    for (const [de, en, exampleEn, exampleDe] of demo) {
      state.data.cards.push(createCard({ groupId: g.id, de, en, exampleEn, exampleDe }));
    }
    saveLocalData();
    renderGroups();
  };

  $('#groupKindInput').onchange = syncGroupModalFields;
  $('#scanModeSelect').onchange = () => {
    $('#scanLangWrap').hidden = $('#scanModeSelect').value === 'quiz';
  };
  $('#saveGroupBtn').onclick = saveGroupModal;

  $('#groupFilterBar').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-group-filter]');
    if (!btn) return;
    state.groupFilter = btn.dataset.groupFilter;
    document.querySelectorAll('[data-group-filter]').forEach((b) =>
      b.classList.toggle('primary', b === btn)
    );
    renderGroups();
  });

  $('#aiGenBtn').onclick = () => {
    state.activeGroupId = null;
    $('#aiGenStatus').textContent = '';
    $('#aiGenModal').hidden = false;
    $('#aiGenPromptInput').focus();
  };
  document.querySelectorAll('[data-ai-preset]').forEach((btn) => {
    btn.onclick = () => {
      $('#aiGenPromptInput').value = btn.dataset.aiPreset;
    };
  });
  $('#runAiGenBtn').onclick = async () => {
    const prompt = $('#aiGenPromptInput').value.trim();
    if (!prompt) return ($('#aiGenStatus').textContent = 'Bitte gib ein Thema ein.');
    const count = Number($('#aiGenCountInput').value) || 25;
    const difficulty = $('#aiGenDiffInput').value;
    const subject = $('#aiGenSubjectInput').value.trim();
    const btn = $('#runAiGenBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Erstelle Fragen…';
    $('#aiGenStatus').textContent = `🤖 Kiki erstellt ${count} Lernkarten…`;
    try {
      const res = await fetch('/api/flashcards/generate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ childId: state.child.id, prompt, count, difficulty, subject }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        $('#aiGenStatus').textContent = data.error || 'Fehler beim Erstellen.';
        return;
      }
      closeAllModals();
      const shortTitle = subject || prompt.slice(0, 32);
      openImportPreview(data.items || [], {
        title: `🤖 Generierte Lernkarten (${data.items?.length || 0})`,
        showSourceControls: false,
        defaultGroupName: shortTitle,
        defaultGroupMeta: { kind: 'quiz', subject, emoji: '🧠' },
      });
    } catch {
      $('#aiGenStatus').textContent = 'Verbindung fehlgeschlagen.';
    } finally {
      btn.disabled = false;
      btn.textContent = '🚀 Fragen erstellen';
    }
  };
  $('#backToGroupsBtn').onclick = renderGroups;
  $('#detailPracticeBtn').onclick = () => openPracticeSetup(state.activeGroupId);
  $('#detailEditGroupBtn').onclick = () => openGroupModal(state.data.groups.find((g) => g.id === state.activeGroupId));
  $('#detailExportCsvBtn').onclick = () => downloadCsv(state.activeGroupId);
  $('#detailDeleteGroupBtn').onclick = () => {
    if (!confirm('Diese Gruppe und alle ihre Karten wirklich löschen?')) return;
    state.data.groups = state.data.groups.filter((g) => g.id !== state.activeGroupId);
    state.data.cards = state.data.cards.filter((c) => c.groupId !== state.activeGroupId);
    saveLocalData();
    renderGroups();
  };
  $('#addCardBtn').onclick = () => openCardModal();
  $('#saveCardBtn').onclick = saveCardModal;
  $('#cardSearchInput').oninput = renderCardList;

  $('#generateCardExampleBtn').onclick = async () => {
    const de = $('#cardDeInput').value.trim();
    const en = $('#cardEnInput').value.trim();
    if (!de && !en) return;
    const activeGrp = state.data.groups.find((g) => g.id === state.activeGroupId);
    const langCode = activeGrp?.lang || 'en';
    $('#cardSynonymsStatus').textContent = '⏳ Erstelle Beispielsatz…';
    try {
      const res = await fetch('/api/flashcards/example', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ childId: state.child.id, de, en, lang: langCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        $('#cardSynonymsStatus').textContent = data.error || 'Fehler beim Erstellen.';
        return;
      }
      if (data.exampleEn) $('#cardExEnInput').value = data.exampleEn;
      if (data.exampleDe) $('#cardExDeInput').value = data.exampleDe;
      $('#cardSynonymsStatus').textContent = data.source === 'ai' ? '✨ Beispielsatz per KI erstellt.' : '🌐 Beispielsatz geladen.';
    } catch {
      $('#cardSynonymsStatus').textContent = 'Fehler beim Erstellen.';
    }
  };

  $('#detailTranslateMissingBtn').onclick = async () => {
    const btn = $('#detailTranslateMissingBtn');
    const activeGrp = state.data.groups.find((g) => g.id === state.activeGroupId);
    const langCode = activeGrp?.lang || 'en';
    const groupCards = state.data.cards.filter((c) => c.groupId === state.activeGroupId);
    const todo = groupCards.filter((c) => !c.de || !c.en || c.de.toLowerCase() === c.en.toLowerCase());
    if (!todo.length) {
      return showBanner('Alle Karten dieser Gruppe haben bereits eine Übersetzung!', false);
    }
    btn.disabled = true;
    btn.textContent = `⏳ Übersetze ${todo.length}…`;
    try {
      const res = await fetch('/api/flashcards/translate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ childId: state.child.id, lang: langCode, items: todo.map((c) => ({ id: c.id, de: c.de, en: c.en })) }),
      });
      if (res.ok) {
        const data = await res.json();
        for (const tr of data.items || []) {
          const target = state.data.cards.find((c) => c.id === tr.id);
          if (target) {
            if (tr.de) target.de = tr.de;
            if (tr.en) target.en = tr.en;
          }
        }
        saveLocalData();
        renderCardList();
        showBanner(`${todo.length} Karten mit Google Translate übersetzt! 🌐`, false);
      }
    } catch {
      showBanner('Fehler beim Übersetzen.');
    } finally {
      btn.disabled = false;
      btn.textContent = '🌐 Fehlende übersetzen';
    }
  };

  $('#detailGenerateExamplesBtn').onclick = async () => {
    const btn = $('#detailGenerateExamplesBtn');
    const activeGrp = state.data.groups.find((g) => g.id === state.activeGroupId);
    const langCode = activeGrp?.lang || 'en';
    const groupCards = state.data.cards.filter((c) => c.groupId === state.activeGroupId);
    const todo = groupCards.filter((c) => !c.exampleEn);
    if (!todo.length) {
      return showBanner('Alle Karten dieser Gruppe haben bereits einen Beispielsatz!', false);
    }
    btn.disabled = true;
    let done = 0;
    for (const c of todo) {
      btn.textContent = `⏳ ${done + 1} / ${todo.length}…`;
      try {
        const res = await fetch('/api/flashcards/example', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ childId: state.child.id, de: c.de, en: c.en, lang: langCode }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.exampleEn) c.exampleEn = data.exampleEn;
          if (data.exampleDe) c.exampleDe = data.exampleDe;
        }
      } catch {}
      done++;
    }
    saveLocalData();
    renderCardList();
    btn.disabled = false;
    btn.textContent = '✨ Beispielsätze ergänzen';
    showBanner(`${done} Beispielsätze ergänzt! ✨`, false);
  };

  $('#fetchCardSynonymsBtn').onclick = async () => {
    const de = $('#cardDeInput').value.trim();
    const en = $('#cardEnInput').value.trim();
    if (!de && !en) return;
    const activeGrp = state.data.groups.find((g) => g.id === state.activeGroupId);
    const langCode = activeGrp?.lang || 'en';
    $('#cardSynonymsStatus').textContent = '⏳ Suche Bedeutungen…';
    try {
      const res = await fetch('/api/flashcards/synonyms', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ childId: state.child.id, de, en, lang: langCode }),
      });
      const data = await res.json().catch(() => ({}));
      const merge = (curStr, extra) => {
        const cur = curStr.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
        const set = new Set(cur.map((s) => s.toLowerCase()));
        for (const item of extra || []) {
          if (!set.has(item.toLowerCase())) {
            set.add(item.toLowerCase());
            cur.push(item);
          }
        }
        return cur.join(', ');
      };
      $('#cardAltDeInput').value = merge($('#cardAltDeInput').value, data.altDe);
      $('#cardAltEnInput').value = merge($('#cardAltEnInput').value, data.altEn);
      const added = (data.altDe?.length || 0) + (data.altEn?.length || 0);
      $('#cardSynonymsStatus').textContent = added ? `✅ ${added} Bedeutungen geladen.` : 'Keine weiteren gefunden.';
    } catch {
      $('#cardSynonymsStatus').textContent = 'Fehler beim Laden.';
    }
  };

  $('#detailFetchSynonymsBtn').onclick = async () => {
    const btn = $('#detailFetchSynonymsBtn');
    const activeGrp = state.data.groups.find((g) => g.id === state.activeGroupId);
    const langCode = activeGrp?.lang || 'en';
    const groupCards = state.data.cards.filter((c) => c.groupId === state.activeGroupId);
    const todo = groupCards.filter((c) => !(c.altDe?.length || c.altEn?.length));
    if (!todo.length) {
      return showBanner('Alle Karten in dieser Gruppe haben bereits weitere Bedeutungen!', false);
    }
    btn.disabled = true;
    let done = 0;
    for (const c of todo) {
      btn.textContent = `⏳ ${done + 1} / ${todo.length}…`;
      try {
        const res = await fetch('/api/flashcards/synonyms', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ childId: state.child.id, de: c.de, en: c.en, lang: langCode }),
        });
        if (res.ok) {
          const data = await res.json();
          c.altDe = data.altDe || [];
          c.altEn = data.altEn || [];
        }
      } catch {}
      done++;
    }
    saveLocalData();
    renderCardList();
    btn.disabled = false;
    btn.textContent = '🌐 Bedeutungen von Google holen';
    showBanner(`${done} Karten mit Google-Translate-Bedeutungen ergänzt! 🌐`, false);
  };

  // Scan
  $('#scanBtn').onclick = () => { state.activeGroupId = null; openScanModal(); };
  $('#detailScanBtn').onclick = openScanModal;
  $('#pickCameraBtn').onclick = () => $('#scanCameraInput').click();
  $('#pickLibraryBtn').onclick = () => $('#scanLibraryInput').click();
  $('#pickClipboardBtn').onclick = async () => {
    try {
      if (!navigator.clipboard?.read) {
        $('#scanStatus').textContent = 'Bitte drücke Cmd+V / Strg+V, um das Bild aus der Zwischenablage einzufügen.';
        return;
      }
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          return handleScanFile(blob);
        }
      }
      $('#scanStatus').textContent = 'Kein Bild-Inhalt in der Zwischenablage gefunden. (Hinweis Mac: Eine im Finder kopierte Datei liefert nur den Dateipfad – zieh die Datei einfach hier rein, oder kopiere das Bild in Vorschau/Screenshot.)';
    } catch {
      $('#scanStatus').textContent = 'Zugriff blockiert – drücke Cmd+V / Strg+V oder ziehe die Datei hier rein.';
    }
  };
  const dropZone = $('#scanDropZone');
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.style.outline = '2px dashed var(--accent)';
  });
  dropZone.addEventListener('dragleave', () => {
    dropZone.style.outline = '';
  });
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.style.outline = '';
    const file = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith('image/'));
    if (file) handleScanFile(file);
  });
  document.addEventListener('paste', (e) => {
    if ($('#scanModal').hidden) return;
    let file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
    if (!file && e.clipboardData?.items) {
      const imgItem = [...e.clipboardData.items].find((it) => it.kind === 'file' && it.type.startsWith('image/'));
      if (imgItem) file = imgItem.getAsFile();
    }
    if (file) {
      e.preventDefault();
      handleScanFile(file);
    }
  });
  $('#scanCameraInput').onchange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    handleScanFile(file);
  };
  $('#scanLibraryInput').onchange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    handleScanFile(file);
  };

  // Import
  $('#importChatBtn').onclick = () => { state.activeGroupId = null; openChatImport(); };
  $('#importExternalBtn').onclick = () => { state.activeGroupId = null; openImportPreview([], { title: '📥 CSV / Anki / Quizlet importieren', showSourceControls: true }); };
  $('#exportAllCsvBtn').onclick = () => downloadCsv(null);
  $('#chooseImportFileBtn').onclick = () => $('#importFileInput').click();
  $('#importFileInput').onchange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    if (file.name.endsWith('.json')) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed.groups) && Array.isArray(parsed.cards)) {
          state.data.groups.push(...parsed.groups);
          state.data.cards.push(...parsed.cards);
          saveLocalData();
          closeAllModals();
          renderGroups();
          return showBanner('JSON-Backup importiert! 🎉', false);
        }
      } catch {}
    }
    $('#importTextArea').value = text;
    const parsed = file.name.endsWith('.csv') ? parseCsvFlashcards(text) : parseExternalVocabText(text);
    const targetGrp = state.data.groups.find((g) => g.id === $('#importTargetGroup').value);
    const items = (targetGrp?.kind || 'vocab') === 'quiz'
      ? parsed
      : await autoTranslateMissingItems(parsed, targetGrp?.lang || 'en');
    state.importItems = items.map((x) => ({ checked: true, de: x.de, en: x.en, exampleDe: x.exampleDe || '', exampleEn: x.exampleEn || '', group: x.group || '' }));
    renderImportPreviewList();
  };
  $('#parseImportTextBtn').onclick = async () => {
    const raw = $('#importTextArea').value;
    const parsed = raw.includes(';') && raw.toLowerCase().includes('group') ? parseCsvFlashcards(raw) : parseExternalVocabText(raw);
    const targetGrp = state.data.groups.find((g) => g.id === $('#importTargetGroup').value);
    const items = (targetGrp?.kind || 'vocab') === 'quiz'
      ? parsed
      : await autoTranslateMissingItems(parsed, targetGrp?.lang || 'en');
    state.importItems = items.map((x) => ({ checked: true, de: x.de, en: x.en, exampleDe: x.exampleDe || '', exampleEn: x.exampleEn || '', group: x.group || '' }));
    renderImportPreviewList();
  };
  $('#cleanImportNumsBtn').onclick = () => {
    const stripNum = (s) => String(s || '').replace(/\s+(?:p\.\s*)?\d+(?:\s*[,;]\s*(?:p\.\s*)?\d+)*$/gi, '').replace(/\s+\d+(?=[,;])/g, '').trim();
    state.importItems = state.importItems.map((x) => ({
      ...x,
      de: stripNum(x.de),
      en: stripNum(x.en),
    }));
    renderImportPreviewList();
  };
  $('#swapImportColsBtn').onclick = () => {
    state.importItems = state.importItems.map((x) => ({
      ...x,
      de: x.en,
      en: x.de,
      exampleDe: x.exampleEn,
      exampleEn: x.exampleDe,
    }));
    renderImportPreviewList();
  };
  $('#importTargetGroup').onchange = () => {
    $('#importNewGroupWrap').hidden = $('#importTargetGroup').value !== '__new__';
  };
  $('#confirmImportBtn').onclick = confirmImport;

  // Split & Merge
  $('#splitMergeBtn').onclick = () => openSplitMergeModal('split');
  $('#detailSplitBtn').onclick = () => openSplitMergeModal('split');
  $('#tabSplitBtn').onclick = () => switchSplitMergeTab('split');
  $('#tabMergeBtn').onclick = () => switchSplitMergeTab('merge');
  $('#runSplitBtn').onclick = () => {
    const gid = $('#splitSourceSelect').value;
    const mode = $('#splitModeSelect').value;
    const group = state.data.groups.find((g) => g.id === gid);
    const cards = state.data.cards.filter((c) => c.groupId === gid);
    if (!group || cards.length < 2) return showBanner('Gruppe braucht mindestens 2 Karten zum Teilen.');
    const res = mode === 'difficulty' ? splitGroupByDifficulty(group, cards) : splitGroupEqual(group, cards, Number(mode));
    if (!res.groups.length) return showBanner('Keine Aufteilung nötig.');
    state.data.groups.push(...res.groups);
    state.data.cards.push(...res.cards);
    saveLocalData();
    closeAllModals();
    renderGroups();
    showBanner(`In ${res.groups.length} neue Gruppen geteilt! ✂️`, false);
  };
  $('#runMergeBtn').onclick = () => {
    const ids = [...document.querySelectorAll('#mergeChecklist input:checked')].map((x) => x.value);
    if (ids.length < 2) return showBanner('Bitte mindestens 2 Gruppen auswählen.');
    const targetName = $('#mergeTargetName').value.trim() || 'Zusammengefasste Gruppe';
    const dedupe = $('#mergeDedupeCheck').checked;
    const firstSrc = state.data.groups.find((g) => g.id === ids[0]);
    const res = mergeGroups(ids, state.data.cards, targetName, {
      kind: firstSrc?.kind || 'vocab',
      lang: firstSrc?.lang || 'en',
      subject: firstSrc?.subject || '',
      emoji: firstSrc?.emoji || '📚',
      dedupe,
    });
    state.data.groups.push(res.group);
    state.data.cards.push(...res.cards);
    saveLocalData();
    closeAllModals();
    renderGroups();
    showBanner(`„${res.group.name}“ mit ${res.cards.length} Karten erstellt! 🔗`, false);
  };

  // Practice
  $('#setupCancelBtn').onclick = renderGroups;
  $('#startPracticeBtn').onclick = startPractice;
  $('#quitPracticeBtn').onclick = () => {
    stopMicSession();
    state.practice = null;
    renderGroups();
  };
  $('#practiceNextBtn').onclick = () => {
    if (!state.practice) return;
    state.practice.index += 1;
    renderPracticeCard();
  };

  // Modal close buttons & backdrop
  document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closeAllModals));
  document.querySelectorAll('.overlay').forEach((ov) => {
    ov.onclick = (e) => {
      if (e.target === ov) closeAllModals();
    };
  });

  // Keyboard shortcuts during practice (disabled while any modal is open)
  document.addEventListener('keydown', (e) => {
    if ($('#practiceView').hidden || !state.practice) return;
    const modalOpen = [...document.querySelectorAll('.overlay')].some((o) => !o.hidden);
    if (modalOpen) return;
    if (e.key === 'Enter' && state.practice.answered) {
      e.preventDefault();
      $('#practiceNextBtn').click();
    } else if (state.practice.mode === 'choice' && !state.practice.answered && ['1', '2', '3', '4'].includes(e.key)) {
      const btn = document.querySelectorAll('.fc-choice-btn')[Number(e.key) - 1];
      if (btn) btn.click();
    }
  });
}

bindEvents();
boot();

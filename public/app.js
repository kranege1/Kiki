/* KidSafe — kids' chat client (no framework, no build step) */
import { renderMarkdown, escapeHtml, inline, renderLatexMath } from '/markdown.js';
import {
  boxNode,
  opNode,
  createTemplateNode,
  findParentOfList,
  insertNodeAtCursor,
  deleteNodeAt,
  listToLatex,
  listToExpr,
} from '/math-editor-core.js';
import { loadNerdamer, latexToExpr, runCas, buildCasPrompt } from '/cas-helper.js';
import { detectTopicShift } from '/topic-shift.js';
import { openQuizFromText } from '/quiz-modal.js';
import { openCardsImportModal } from '/cards-import-modal.js';
import { downloadPdfFromMarkdown } from '/pdf-export.js';
import {
  CHAT_GEMINI_VOICES,
  getChatTtsVoice,
  setChatTtsVoice,
  speakWithGemini,
  pauseGeminiSpeech,
  resumeGeminiSpeech,
  stopGeminiSpeech,
} from '/gemini-tts-client.js';

const AVATARS = { fox: '🦊', owl: '🦉', cat: '🐱', rocket: '🚀', bear: '🐻', frog: '🐸' };
const STORE_KEY = 'ks_child_id';
const THEME_KEY = 'ks_theme';

const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

let state = {
  child: null,
  children: [],
  conversationId: null,
  userHistory: [],
  busy: false,
  abort: null,
  images: [],
  killSwitch: false,
  usage: null,
  outOfBudget: false,
  pendingChild: null,
};

function convStorageKey(childId) {
  return `ks_conv_${childId}`;
}

function saveActiveConv(childId, convId) {
  if (!childId) return;
  try {
    if (convId) localStorage.setItem(convStorageKey(childId), convId);
  } catch {}
}




/* ------------------------------- theme ------------------------------- */
(function theme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'dark' || (!saved && matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.dataset.theme = 'dark';
  }
})();

/* --------------------------------- api -------------------------------- */
async function api(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'content-type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Fehler ${res.status}`);
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data;
}

/* --------------------------------- boot ------------------------------- */
async function boot() {
  let boot;
  try {
    boot = await api('/bootstrap');
  } catch (err) {
    setHint(err?.status ? `Serverfehler (${err.status}): ${err.message}` : 'Der Server ist gerade nicht erreichbar.', true);
    return;
  }
  if (!boot.setupComplete) {
    location.href = '/admin';
    return;
  }
  state.children = boot.children;
  state.killSwitch = boot.killSwitch;

  const saved = localStorage.getItem(STORE_KEY);
  const child = boot.children.find((c) => c.id === saved);
  if (child) selectChild(child, false);
  else if (boot.children.length === 1) selectChild(boot.children[0], false);
  else if (boot.children.length > 1) openProfiles();
  else {
    $('#emptyTitle').textContent = 'Noch kein Profil';
    $('#emptySub').textContent = 'Ein Elternteil muss zuerst im Admin-Bereich ein Kinderprofil anlegen.';
  }
  refreshStatus();
}

function refreshStatus() {
  const status = $('#statusLine');
  if (state.killSwitch) {
    status.classList.add('paused');
    status.innerHTML = '<i class="dot"></i> Pause';
  } else {
    status.classList.remove('paused');
    status.innerHTML = '<i class="dot"></i> bereit';
  }
}

function setChildHeader(child) {
  if (child) {
    $('#childName').textContent = child.name;
    $('#avatarEmoji').textContent = AVATARS[child.avatar] || '🦊';
  } else {
    $('#childName').textContent = 'Hallo!';
    $('#avatarEmoji').textContent = '🦊';
  }
}

function selectChild(child, announce = true) {
  if (child.hasPassword && !child.unlocked) {
    state.pendingChild = child;
    // Show who we are about to unlock, so the old name/avatar don't linger.
    setChildHeader(child);
    closeSheets();
    openLock(child);
    return;
  }
  state.child = child;
  localStorage.setItem(STORE_KEY, child.id);
  state.conversationId = null;
  state.userHistory = [];
  setChildHeader(child);
  $('#emptyTitle').textContent = `Hallo ${child.name}!`;
  $('#emptySub').textContent = 'Frag mich etwas, oder schick mir ein Foto von deinen Hausaufgaben.';
  clearMessages();
  $('#emptyState').hidden = false;
  closeSheets();
  heartbeat();
  refreshUsage();
  if (announce) setHint('');

  // Keep the same chat open until the child explicitly starts a new one
  const savedConvId = localStorage.getItem(convStorageKey(child.id));
  if (savedConvId && savedConvId !== '__new__') {
    loadConversation(savedConvId);
  } else if (!savedConvId) {
    api(`/conversations?childId=${encodeURIComponent(child.id)}`)
      .then((d) => {
        if (state.child?.id === child.id && !state.conversationId && d.conversations?.length) {
          loadConversation(d.conversations[0].id);
        }
      })
      .catch(() => {});
  }
}

/* ------------------------------ messages ------------------------------ */
function clearMessages() {
  [...document.querySelectorAll('.msg')].forEach((n) => n.remove());
  $('#emptyState').hidden = false;
}

function addMessage(role, text, { images = [], animate = true } = {}) {
  $('#emptyState').hidden = true;
  const wrap = el('div', `msg ${role}`);
  if (role === 'assistant') {
    const av = el('div', 'avatar', AVATARS[state.child?.avatar] || '🦊');
    wrap.append(av);
  }
  const bubble = el('div', 'bubble');
  bubble.innerHTML = role === 'assistant' ? renderMarkdown(text) : `<p>${inline(escapeHtml(text))}</p>`;
  if (images.length) {
    const row = el('div', 'thumbs-inline');
    for (const src of images) {
      const im = el('img');
      im.src = src;
      im.alt = 'Anhang';
      row.append(im);
    }
    bubble.append(row);
  }
  wrap.append(bubble);
  if (!animate) wrap.style.animation = 'none';
  if (role === 'assistant') enhanceCode(bubble);
  $('#messages').append(wrap);
  scrollDown();
  return bubble;
}

function scrollDown() {
  requestAnimationFrame(() => {
    const box = $('#messages');
    box.scrollTop = box.scrollHeight;
  });
}

function setHint(text, warn = false) {
  const hint = $('#hint');
  hint.textContent = text || '';
  hint.classList.toggle('warn', !!warn);
}

/* ------------------------------- sending ------------------------------ */
function showTopicSuggest(message, displayText) {
  const box = $('#topicSuggest');
  if (!box) return false;
  box.hidden = false;
  $('#topicNewChatBtn').onclick = () => {
    box.hidden = true;
    newChat();
    send(message, displayText, { skipTopicCheck: true });
  };
  $('#topicStayBtn').onclick = () => {
    box.hidden = true;
    send(message, displayText, { skipTopicCheck: true });
  };
  return true;
}

async function send(text, displayText, { skipTopicCheck = false } = {}) {
  if (state.busy) return;
  const message = String(text ?? $('#input').value).trim();
  if (!message && state.images.length === 0) return;
  if (!state.child) {
    openProfiles();
    return;
  }
  if (!skipTopicCheck && state.conversationId && state.images.length === 0 && detectTopicShift(state.userHistory, message)) {
    showTopicSuggest(message, displayText);
    return;
  }
  const suggestBox = $('#topicSuggest');
  if (suggestBox) suggestBox.hidden = true;
  if (state.killSwitch) {
    setHint('Der Assistent macht gerade Pause. Frag bitte deine Eltern.', true);
    return;
  }
  if (state.outOfBudget) {
    setHint('Für heute ist Schluss. Bis morgen!', true);
    return;
  }

  const images = state.images.slice();
  $('#input').value = '';
  autoGrow();
  clearImages();
  if (message) state.userHistory.push(message);
  addMessage('user', displayText || message || '(Foto)', { images });
  $('#emptyState').hidden = true;

  const bubble = addMessage('assistant', '');
  bubble.innerHTML = '<div class="typing"><i></i><i></i><i></i></div>';
  setBusy(true);

  const controller = new AbortController();
  state.abort = controller;
  let answer = '';
  let first = true;

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        childId: state.child.id,
        conversationId: state.conversationId,
        message,
        images: images.map((dataUrl, i) => ({ dataUrl, name: `foto-${i + 1}.jpg` })),
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      bubble.innerHTML = renderMarkdown(data.error || 'Das hat gerade nicht geklappt. Versuch es nochmal.');
      if (data.code === 'paused') state.killSwitch = true;
      if (data.code === 'time-limit' || data.code === 'message-limit') setHint(data.error, true);
      if (data.code === 'locked') {
        bubble.closest('.msg')?.remove();
        state.child.unlocked = false;
        state.pendingChild = state.child;
        openLock(state.child);
        return;
      }
      if (data.code === 'provider-not-configured') {
        bubble.innerHTML = renderMarkdown('Ich bin noch nicht ganz fertig eingerichtet. Mama oder Papa müssen im Admin-Bereich einen Schlüssel eintragen.');
      }
      refreshStatus();
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf('\n\n')) !== -1) {
        const chunk = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        const line = chunk.split('\n').find((l) => l.startsWith('data:'));
        if (!line) continue;
        let evt;
        try {
          evt = JSON.parse(line.slice(5).trim());
        } catch {
          continue;
        }
        if (evt.type === 'meta') {
          state.conversationId = evt.conversationId;
          saveActiveConv(state.child?.id, state.conversationId);
        } else if (evt.type === 'delta') {
          if (first) {
            bubble.innerHTML = '';
            first = false;
          }
          answer += evt.text;
          bubble.innerHTML = renderMarkdown(answer);
          scrollDown();
        } else if (evt.type === 'done') {
          if (!first) bubble.innerHTML = renderMarkdown(answer);
          enhanceCode(bubble);
          attachMeta(bubble, answer);
        } else if (evt.type === 'error') {
          bubble.innerHTML = renderMarkdown(evt.error || 'Da ist etwas schiefgelaufen.');
          setHint('Versuch es bitte noch einmal.', true);
        }
      }
    }
  } catch (err) {
    if (err.name === 'AbortError') {
      bubble.innerHTML = renderMarkdown(answer ? answer + '\n\n_(gestoppt)_' : '_(gestoppt)_');
      attachMeta(bubble, answer);
    } else {
      bubble.innerHTML = renderMarkdown('Ich habe dich gerade nicht verstanden. Versuch es bitte noch einmal.');
    }
  } finally {
    state.abort = null;
    setBusy(false);
    scrollDown();
    refreshUsage();
  }
}

let selRaf = null;
const SPEAKER_ICON = '<img class="action-icon" src="/icons/speaker.png" alt="" />';
const SPEAKER_MARKER_ICON = '<img class="action-icon" src="/icons/speaker-marker.png" alt="" />';
const CARDS_ICON = '<img class="action-icon" src="/icons/cards.png" alt="" />';
const CARDS_MARKER_ICON = '<img class="action-icon" src="/icons/cards-marker.png" alt="" />';
const PDF_ICON = '<img class="action-icon" src="/icons/pdf.png" alt="" />';
const PDF_MARKER_ICON = '<img class="action-icon" src="/icons/pdf-marker.png" alt="" />';

function updateSpeakerSelectionLabels() {
  const selObj = window.getSelection?.();
  const selText = String(selObj || '').trim();
  const anchor = selObj?.anchorNode || null;
  document.querySelectorAll('.msg .bubble').forEach((b) => {
    const active = Boolean(selText && anchor && b.contains(anchor));
    const btn = b.querySelector('.tts-play-btn');
    if (btn) {
      btn.classList.toggle('has-selection', active);
      btn.innerHTML = active ? SPEAKER_MARKER_ICON : SPEAKER_ICON;
      btn.title = active ? 'Nur markierten Text vorlesen' : 'Ganze Antwort vorlesen';
      btn.setAttribute('aria-label', btn.title);
    }
    const pBtn = b.querySelector('.pdf-export-btn');
    if (pBtn) {
      pBtn.classList.toggle('has-selection', active);
      pBtn.innerHTML = active ? PDF_MARKER_ICON : PDF_ICON;
      pBtn.title = active ? 'Nur markierten Text als PDF speichern' : 'Als PDF speichern / drucken';
      pBtn.setAttribute('aria-label', pBtn.title);
    }
    const cBtn = b.querySelector('.cards-import-btn');
    if (cBtn) {
      cBtn.classList.toggle('has-selection', active);
      cBtn.innerHTML = active ? CARDS_MARKER_ICON : CARDS_ICON;
      cBtn.title = active ? 'Markierung als Vokabeln/Lernkarten übernehmen' : 'In Vokabeln oder Lernkarten übernehmen';
      cBtn.setAttribute('aria-label', cBtn.title);
    }
  });
}
if (typeof document !== 'undefined') {
  document.addEventListener('selectionchange', () => {
    if (selRaf) return;
    selRaf = requestAnimationFrame(() => {
      selRaf = null;
      updateSpeakerSelectionLabels();
    });
  });
}

function attachMeta(bubble, text) {
  if (!text) return;
  try {
    localStorage.setItem('ks_flashcards_chat_import', text);
  } catch {}
  const meta = el('div', 'meta');
  const speak = el('button', 'tts-play-btn');
  speak.innerHTML = SPEAKER_ICON;
  speak.title = 'Ganze Antwort vorlesen';
  speak.setAttribute('aria-label', 'Ganze Antwort vorlesen');
  const pauseBtn = el('button', 'tts-pause-btn', '⏸');
  pauseBtn.title = 'Pausieren / Fortsetzen';
  pauseBtn.hidden = true;
  const stopBtn = el('button', 'tts-stop-btn', '⏹');
  stopBtn.title = 'Vorlesen stoppen';
  stopBtn.hidden = true;
  // Prevent mousedown from collapsing the user's text selection before onclick reads it
  speak.addEventListener('mousedown', (e) => e.preventDefault());
  speak.onclick = () => {
    const selObj = window.getSelection?.();
    const sel = String(selObj || '').trim();
    const useSel = Boolean(sel && selObj?.anchorNode && bubble.contains(selObj.anchorNode));
    speakText(useSel ? sel : text, {
      playBtn: speak,
      pauseBtn,
      stopBtn,
      isSelection: useSel,
    });
  };
  pauseBtn.onclick = () => togglePauseSpeech(pauseBtn);
  stopBtn.onclick = () => stopAllChatSpeech();
  const voiceSel = document.createElement('select');
  voiceSel.className = 'voice-toggle-select';
  voiceSel.title = 'Stimme zum Vorlesen wählen';
  voiceSel.setAttribute('aria-label', 'Stimme wählen');
  voiceSel.innerHTML = [
    ...CHAT_GEMINI_VOICES.map((g) => `<option value="${g.id}">${g.label}</option>`),
    '<option value="system">🔊 System-Stimme</option>',
  ].join('');
  voiceSel.value = getChatTtsVoice();
  voiceSel.onchange = () => {
    setChatTtsVoice(voiceSel.value);
    stopAllChatSpeech();
    document.querySelectorAll('.voice-toggle-select').forEach((s) => { s.value = voiceSel.value; });
    setHint(voiceSel.value === 'system' ? 'Stimme: System' : `Stimme: Gemini (${voiceSel.value})`);
  };
  const copy = el('button', '', '⧉');
  copy.title = 'Kopieren';
  copy.onclick = () => navigator.clipboard?.writeText(text).then(() => setHint('Kopiert.'));
  const cardsBtn = el('button', 'cards-import-btn');
  cardsBtn.innerHTML = CARDS_ICON;
  cardsBtn.title = 'In Vokabeln oder Lernkarten übernehmen';
  cardsBtn.setAttribute('aria-label', 'In Vokabeln oder Lernkarten übernehmen');
  cardsBtn.addEventListener('mousedown', (e) => e.preventDefault());
  cardsBtn.onclick = () => {
    const selObj = window.getSelection?.();
    const sel = String(selObj || '').trim();
    const useSel = Boolean(sel && selObj?.anchorNode && bubble.contains(selObj.anchorNode));
    openCardsImportModal(useSel ? sel : text, { childId: state.child?.id });
  };
  const pdfBtn = el('button', 'pdf-export-btn');
  pdfBtn.innerHTML = PDF_ICON;
  pdfBtn.title = 'Als PDF speichern / drucken';
  pdfBtn.setAttribute('aria-label', 'Als PDF speichern / drucken');
  pdfBtn.addEventListener('mousedown', (e) => e.preventDefault());
  pdfBtn.onclick = () => {
    const selObj = window.getSelection?.();
    const sel = String(selObj || '').trim();
    const useSel = Boolean(sel && selObj?.anchorNode && bubble.contains(selObj.anchorNode));
    exportBubbleToPdf(bubble, useSel ? sel : text);
  };
  const quizBtn = el('button', '', '🎯 Quiz');
  quizBtn.title = 'Interaktives Quiz direkt aus dieser Antwort starten';
  quizBtn.onclick = () => openQuizFromText(extractPdfMarkdown(text), { childId: state.child?.id });
  const progressTrack = el('div', 'tts-progress-track');
  const progressFill = el('div', 'tts-progress-fill');
  progressTrack.append(progressFill);
  meta.append(speak, pauseBtn, stopBtn, voiceSel, copy, cardsBtn, pdfBtn, quizBtn, progressTrack);
  bubble.append(meta);
}

function extractPdfMarkdown(rawText) {
  const raw = String(rawText || '').trim();
  const markerMatch = raw.match(/<!--\s*PDF_START\s*-->([\s\S]*?)<!--\s*PDF_END\s*-->/i);
  if (markerMatch) return markerMatch[1].trim();

  // Fallback: strip chatty intro before first Markdown heading and chatty outro at the end
  let lines = raw.replace(/\r/g, '').split('\n');
  const firstHeadingIdx = lines.findIndex((l) => /^#{1,3}\s+/.test(l.trim()));
  if (firstHeadingIdx > 0 && firstHeadingIdx <= 4) {
    lines = lines.slice(firstHeadingIdx);
  }
  while (lines.length > 2) {
    const last = lines[lines.length - 1].trim();
    if (!last || /^(viel (spaß|erfolg|glück)|wenn du |sag mir|tippe |klicke |du kannst|ich hoffe)/i.test(last) || /📄\s*PDF/i.test(last)) {
      lines.pop();
    } else {
      break;
    }
  }
  return lines.join('\n').trim() || raw;
}

function exportBubbleToPdf(bubble, rawText) {
  const pdfMd = extractPdfMarkdown(rawText);
  const bodyHtml = pdfMd ? renderMarkdown(pdfMd) : (() => {
    const clone = bubble.cloneNode(true);
    clone.querySelectorAll('.meta, .code-open').forEach((n) => n.remove());
    return clone.innerHTML;
  })();
  const tmp = document.createElement('div');
  tmp.innerHTML = bodyHtml;
  const firstHeading = tmp.querySelector('h1, h2, h3')?.textContent?.trim();
  const title = firstHeading || (pdfMd.split('\n')[0] || 'Kiki Lernblatt').replace(/^#+\s*/, '').slice(0, 60);

  // Remove any previous preview overlay
  document.getElementById('kikiPrintOverlay')?.remove();
  const prevTitle = document.title;

  const overlay = document.createElement('div');
  overlay.id = 'kikiPrintOverlay';
  overlay.className = 'kiki-print-overlay';

  const bar = document.createElement('div');
  bar.className = 'kiki-print-bar';
  const savePdfBtn = document.createElement('button');
  savePdfBtn.type = 'button';
  savePdfBtn.className = 'primary';
  savePdfBtn.textContent = '⬇ PDF speichern / teilen';
  const printBtn = document.createElement('button');
  printBtn.type = 'button';
  printBtn.textContent = '🖨 Drucken';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '✕ Zurück';
  bar.append(savePdfBtn, printBtn, closeBtn);

  const tip = document.createElement('p');
  tip.className = 'kiki-print-tip';
  tip.textContent = '„PDF speichern / teilen“ erzeugt eine echte PDF-Datei (ideal für iPad & „In Dateien sichern“).';

  const sheet = document.createElement('article');
  sheet.id = 'kikiPrintSheet';
  sheet.className = 'kiki-print-sheet';
  sheet.innerHTML = `<div class="doc-head"><span>🦊 Kiki – Lernblatt</span><span>${new Date().toLocaleDateString('de-AT')}</span></div>${bodyHtml}`;

  overlay.append(bar, tip, sheet);
  document.body.append(overlay);
  document.body.classList.add('is-printing-sheet');
  document.title = title;

  const close = () => {
    overlay.remove();
    document.body.classList.remove('is-printing-sheet');
    document.title = prevTitle;
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);

  closeBtn.addEventListener('click', close);
  savePdfBtn.addEventListener('click', async () => {
    savePdfBtn.disabled = true;
    const orig = savePdfBtn.textContent;
    savePdfBtn.textContent = 'Erstelle PDF …';
    try {
      await downloadPdfFromMarkdown(pdfMd || rawText, title);
    } finally {
      savePdfBtn.disabled = false;
      savePdfBtn.textContent = orig;
    }
  });
  printBtn.addEventListener('click', () => {
    window.print();
  });
}

function setBusy(busy) {
  state.busy = busy;
  const btn = $('#sendBtn');
  btn.textContent = busy ? '■' : '➜';
  btn.title = busy ? 'Stoppen' : 'Senden';
  btn.setAttribute('aria-label', btn.title);
  $('#micBtn').disabled = busy;
  updateComposerState();
}


/* ---------------------------- code blocks ----------------------------- */

function enhanceCode(bubble) {
  for (const pre of bubble.querySelectorAll('pre')) {
    if (pre.dataset.enhanced) continue;
    const code = pre.querySelector('code')?.textContent || '';
    if (!code.trim()) continue;
    pre.dataset.enhanced = '1';
    const button = el('button', 'code-open', '▶ Im Programmierer öffnen');
    button.type = 'button';
    button.onclick = () => {
      try {
        localStorage.setItem('ks_basic_program', code);
      } catch {}
      location.href = '/programmieren';
    };
    pre.after(button);

    // Lazy-render an interactive 3D diagram right above the code block when it contains 3D commands
    if (/\b(DRAWAXIS3D|BOX3D|CONE3D|CYLINDER3D|SPHERE3D|PYRAMID3D|TORUS3D|LINE3D|ARROW3D|TEXT3D)\b/i.test(code)) {
      import('/chat-diagram.js')
        .then((mod) => mod.mountChat3dPreview(pre, code))
        .catch(() => {});
    }
  }
}

/* ------------------------------- images ------------------------------- */
async function compressImage(file) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  const img = bitmap || (await loadImage(file));
  const max = 1000;
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  // Re-encoding drops EXIF/GPS metadata.
  return canvas.toDataURL('image/jpeg', 0.82);
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = reject;
    img.src = url;
  });
}

function clearImages() {
  state.images = [];
  $('#thumbs').hidden = true;
  $('#thumbs').innerHTML = '';
  $('#libraryInput').value = '';
  $('#cameraInput').value = '';
}

function renderThumbs() {
  const wrap = $('#thumbs');
  wrap.innerHTML = '';
  wrap.hidden = state.images.length === 0;
  state.images.forEach((src, index) => {
    const item = el('div', 'thumb');
    const img = el('img');
    img.src = src;
    const rm = el('button', '', '✕');
    rm.onclick = () => {
      state.images.splice(index, 1);
      renderThumbs();
    };
    item.append(img, rm);
    wrap.append(item);
  });
}

/* --------------------------------- tts -------------------------------- */
let activeSpeechControls = null;
let activeSpeechEngine = null;
let activeSpeechPaused = false;
let activeLoadingTimer = null;
let activeSysProgTimer = null;

function stopProgressTimers() {
  if (activeLoadingTimer) {
    clearInterval(activeLoadingTimer);
    activeLoadingTimer = null;
  }
  if (activeSysProgTimer) {
    clearInterval(activeSysProgTimer);
    activeSysProgTimer = null;
  }
}

function resetAllSpeechControls() {
  stopProgressTimers();
  document.querySelectorAll('.tts-pause-btn, .tts-stop-btn').forEach((b) => {
    b.hidden = true;
    if (b.classList.contains('tts-pause-btn')) b.textContent = '⏸';
  });
  document.querySelectorAll('.tts-play-btn.is-loading').forEach((b) => {
    b.classList.remove('is-loading');
  });
  document.querySelectorAll('.tts-progress-fill').forEach((f) => {
    f.classList.remove('is-loading', 'is-playing');
    f.style.width = '0%';
  });
  activeSpeechControls = null;
  activeSpeechEngine = null;
  activeSpeechPaused = false;
}

function stopAllChatSpeech() {
  stopGeminiSpeech();
  if ('speechSynthesis' in window) {
    try { speechSynthesis.cancel(); } catch {}
  }
  resetAllSpeechControls();
  setHint('');
}

function togglePauseSpeech(btn) {
  if (!activeSpeechEngine) return;
  if (activeSpeechEngine === 'gemini') {
    if (!activeSpeechPaused) {
      if (pauseGeminiSpeech()) {
        activeSpeechPaused = true;
        if (btn) btn.textContent = '▶';
        setHint('Vorlesen pausiert.');
      }
    } else if (resumeGeminiSpeech()) {
      activeSpeechPaused = false;
      if (btn) btn.textContent = '⏸';
      setHint('Liest weiter …');
    }
    return;
  }
  if ('speechSynthesis' in window) {
    try {
      if (!activeSpeechPaused) {
        speechSynthesis.pause();
        activeSpeechPaused = true;
        if (btn) btn.textContent = '▶';
        setHint('Vorlesen pausiert.');
      } else {
        speechSynthesis.resume();
        activeSpeechPaused = false;
        if (btn) btn.textContent = '⏸';
        setHint('Liest weiter …');
      }
    } catch {}
  }
}

function speakText(text, { playBtn = null, pauseBtn = null, stopBtn = null, isSelection = false } = {}) {
  const clean = String(text)
    .replace(/```[\s\S]*?```/g, ' Code. ')
    .replace(/[#*_`>]/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .trim();
  if (!clean) return;
  stopAllChatSpeech();

  const metaBar = playBtn?.closest('.meta');
  const fillEl = metaBar?.querySelector('.tts-progress-fill') || null;

  const startLoadingVisual = () => {
    stopProgressTimers();
    if (playBtn) playBtn.classList.add('is-loading');
    if (!fillEl) return;
    fillEl.classList.remove('is-playing');
    fillEl.classList.add('is-loading');
    fillEl.style.width = '4%';
    const started = Date.now();
    // Smoothly sweep across ~7 seconds (asymptotically reaching ~94% until playback starts)
    activeLoadingTimer = setInterval(() => {
      const elapsed = (Date.now() - started) / 1000;
      const pct = Math.min(94, 4 + 90 * (1 - Math.exp(-elapsed / 3.2)));
      fillEl.style.width = `${pct.toFixed(1)}%`;
    }, 80);
  };

  const startPlayingVisual = () => {
    stopProgressTimers();
    if (playBtn) playBtn.classList.remove('is-loading');
    if (!fillEl) return;
    fillEl.classList.remove('is-loading');
    fillEl.classList.add('is-playing');
    fillEl.style.width = '2%';
  };

  const setPlayProgress = (ratio) => {
    if (!fillEl) return;
    const pct = Math.max(0, Math.min(100, (ratio || 0) * 100));
    fillEl.style.width = `${pct.toFixed(1)}%`;
  };

  const showControls = (engine) => {
    activeSpeechEngine = engine;
    activeSpeechPaused = false;
    activeSpeechControls = { playBtn, pauseBtn, stopBtn };
    if (pauseBtn) { pauseBtn.hidden = false; pauseBtn.textContent = '⏸'; }
    if (stopBtn) stopBtn.hidden = false;
  };

  const prefix = isSelection ? 'Markierung: ' : '';
  const voice = getChatTtsVoice();
  if (voice !== 'system') {
    showControls('gemini');
    speakWithGemini(clean, {
      childId: state.child?.id,
      voice,
      onStatus: (msg) => setHint(prefix + msg),
      onLoading: () => startLoadingVisual(),
      onPlaying: () => startPlayingVisual(),
      onProgress: (ratio) => setPlayProgress(ratio),
      onEnd: () => {
        resetAllSpeechControls();
        setHint('');
      },
      onError: (err) => {
        stopProgressTimers();
        if (playBtn) playBtn.classList.remove('is-loading');
        setHint(`Gemini-Stimme nicht verfügbar – nutze System-Stimme. (${err?.message || 'Fehler'})`, true);
        if ('speechSynthesis' in window) {
          showControls('system');
          startPlayingVisual();
          const estMs = Math.max(1500, clean.length * 68);
          const started = Date.now();
          activeSysProgTimer = setInterval(() => {
            setPlayProgress(Math.min(0.98, (Date.now() - started) / estMs));
          }, 120);
          const utter = new SpeechSynthesisUtterance(clean);
          utter.lang = 'de-DE';
          utter.rate = state.child?.ageBand === '5-7' ? 0.85 : 0.95;
          utter.onend = () => resetAllSpeechControls();
          utter.onerror = () => resetAllSpeechControls();
          speechSynthesis.speak(utter);
        } else {
          resetAllSpeechControls();
        }
      },
    });
    return;
  }

  if (!('speechSynthesis' in window)) {
    setHint('Vorlesen geht auf diesem Gerät leider nicht.', true);
    return;
  }
  showControls('system');
  startPlayingVisual();
  const estMs = Math.max(1500, clean.length * 68);
  const started = Date.now();
  activeSysProgTimer = setInterval(() => {
    setPlayProgress(Math.min(0.98, (Date.now() - started) / estMs));
  }, 120);
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'de-DE';
  utter.rate = state.child?.ageBand === '5-7' ? 0.85 : 0.95;
  utter.onend = () => { resetAllSpeechControls(); setHint(''); };
  utter.onerror = () => resetAllSpeechControls();
  if (isSelection) setHint('🔊 Lese markierten Text …');
  speechSynthesis.speak(utter);
}

/* --------------------------------- stt -------------------------------- */
function startListening() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    setHint('Sprechen geht in diesem Browser leider nicht. Tippe deine Frage einfach.', true);
    return;
  }
  const rec = new SR();
  rec.lang = 'de-DE';
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  const btn = $('#micBtn');
  btn.classList.add('listening');
  setHint('Ich höre zu …');
  let finalText = '';
  rec.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const t = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalText += t;
      else interim += t;
    }
    $('#input').value = (finalText + interim).trim();
    autoGrow();
  };
  rec.onerror = () => setHint('Sprechen hat nicht geklappt. Versuch es nochmal.', true);
  rec.onend = () => {
    btn.classList.remove('listening');
    setHint('');
  };
  rec.start();
}

/* -------------------------------- usage ------------------------------- */

let watchDisplayedFrac = null;
let watchAnimRaf = null;

function buildWatchWedgePath(frac) {
  const cx = 32, cy = 39, r = 19.8;
  if (frac <= 0.001) return '';
  if (frac >= 0.999) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
  }
  const ang = (frac * 2 * Math.PI) - Math.PI / 2;
  const ex = cx + r * Math.cos(ang);
  const ey = cy + r * Math.sin(ang);
  const large = frac > 0.5 ? 1 : 0;
  return `M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)} Z`;
}

function animateWatchWedge(targetFrac) {
  const wedge = $('#watchWedge');
  if (!wedge) return;
  if (watchAnimRaf) {
    cancelAnimationFrame(watchAnimRaf);
    watchAnimRaf = null;
  }
  if (watchDisplayedFrac === null) {
    watchDisplayedFrac = targetFrac;
    wedge.setAttribute('d', buildWatchWedgePath(targetFrac));
    return;
  }
  const startFrac = watchDisplayedFrac;
  const diff = targetFrac - startFrac;
  if (Math.abs(diff) < 0.002) {
    watchDisplayedFrac = targetFrac;
    wedge.setAttribute('d', buildWatchWedgePath(targetFrac));
    return;
  }
  const startTime = performance.now();
  const duration = 650;
  const step = (now) => {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3); // cubic ease-out
    const cur = startFrac + diff * eased;
    watchDisplayedFrac = cur;
    wedge.setAttribute('d', buildWatchWedgePath(cur));
    if (t < 1) watchAnimRaf = requestAnimationFrame(step);
    else watchAnimRaf = null;
  };
  watchAnimRaf = requestAnimationFrame(step);
}

function updateHeaderStopwatch(usage) {
  const wrap = $('#headerWatch');
  if (!wrap) return;
  if (!usage || !Number.isFinite(Number(usage.minutesLimit)) || usage.minutesLimit <= 0) {
    wrap.hidden = true;
    return;
  }
  const limit = Number(usage.minutesLimit);
  const left = Math.max(0, Math.min(limit, Number(usage.minutesLeft) || 0));
  const frac = left / limit;

  wrap.hidden = false;
  wrap.classList.toggle('is-crit', left <= 2 || frac < 0.15);
  wrap.classList.toggle('is-warn', !(left <= 2 || frac < 0.15) && (left <= 5 || frac <= 0.4));
  const baseTip = left === 0
    ? 'Lernzeit für heute aufgebraucht'
    : `Noch ${left} von ${limit} Minuten übrig`;
  const bonusAvailable = Boolean(usage.bonusAvailable);
  wrap.classList.toggle('can-bonus', bonusAvailable);
  const tip = bonusAvailable
    ? `${baseTip} – tippe einmal für +5 Bonus-Minuten!`
    : `${baseTip} (5 Bonus-Minuten heute schon genutzt)`;
  wrap.title = tip;
  wrap.setAttribute('aria-label', tip);

  animateWatchWedge(frac);

  const label = $('#watchLabel');
  if (label) label.textContent = `${Math.round(left)}`;
}

function bindHeaderStopwatch() {
  const wrap = $('#headerWatch');
  if (!wrap || wrap.dataset.bound) return;
  wrap.dataset.bound = '1';
  const triggerBonus = async () => {
    wrap.classList.remove('is-pressed');
    void wrap.offsetWidth; // restart crown press animation
    wrap.classList.add('is-pressed');
    if (!state.child || !state.usage) return;
    if (!state.usage.bonusAvailable) {
      setHint('Du hast deine 5 Bonus-Minuten heute schon geholt. 😊');
      return;
    }
    try {
      const data = await api('/usage/bonus', {
        method: 'POST',
        body: JSON.stringify({ childId: state.child.id }),
      });
      renderUsage(data);
      setHint('⏱ +5 Bonus-Minuten für heute freigeschaltet!');
    } catch (err) {
      setHint(err?.message || 'Bonus-Minuten konnten nicht geholt werden.', true);
      refreshUsage();
    }
  };
  wrap.addEventListener('click', triggerBonus);
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerBonus();
    }
  });
}

function renderUsage(usage) {
  bindHeaderStopwatch();
  updateHeaderStopwatch(usage);
  const bar = $('#budget');
  if (!bar) return;
  if (!usage) {
    bar.hidden = true;
    return;
  }
  state.usage = usage;
  const out = usage.messagesLeft <= 0 || usage.minutesLeft <= 0;
  state.outOfBudget = out;
  bar.hidden = false;
  bar.classList.toggle('low', !out && (usage.messagesLeft <= 3 || usage.minutesLeft <= 5));
  bar.classList.toggle('out', out);

  if (out) {
    bar.textContent = 'Für heute ist Schluss. Bis morgen!';
  } else {
    const questions = usage.messagesLeft === 1 ? 'noch 1 Frage' : `noch ${usage.messagesLeft} Fragen`;
    const minutes = usage.minutesLeft === 1 ? '1 Minute' : `${usage.minutesLeft} Minuten`;
    bar.innerHTML = `<span>💬 ${questions}</span><span class="dotsep">·</span><span>⏱ ${minutes}</span>`;
  }
  updateComposerState();
}

async function refreshUsage() {
  if (!state.child) return;
  try {
    renderUsage(await api(`/usage?childId=${encodeURIComponent(state.child.id)}`));
  } catch {}
}

function updateComposerState() {
  const out = Boolean(state.outOfBudget);
  const input = $('#input');
  input.disabled = out;
  input.placeholder = out ? 'Für heute ist Schluss. Bis morgen!' : 'Schreib oder frag mich…';
  $('#cameraBtn').disabled = out;
  if (!state.busy) $('#sendBtn').disabled = out;
}

/* ------------------------------- heartbeat ---------------------------- */
let heartbeatTimer = null;
async function heartbeat() {
  if (!state.child) return;
  try {
    const data = await api('/heartbeat', {
      method: 'POST',
      body: JSON.stringify({ childId: state.child.id }),
    });
    renderUsage(data);
  } catch {}
}
function startHeartbeat() {
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  if (!state.child) return;
  heartbeatTimer = setInterval(() => {
    if (document.visibilityState === 'visible') heartbeat();
  }, 60_000);
}

/* ---------------------------- conversations --------------------------- */
async function openChats() {
  if (!state.child) return;
  $('#chatsSheet').hidden = false;
  const list = $('#chatList');
  list.innerHTML = '<li class="muted" style="padding:12px 4px">Lade …</li>';
  try {
    const data = await api(`/conversations?childId=${encodeURIComponent(state.child.id)}`);
    list.innerHTML = '';
    if (!data.conversations.length) {
      list.innerHTML = '<li class="muted" style="padding:12px 4px">Noch keine Chats.</li>';
      return;
    }
    for (const conv of data.conversations) {
      const li = el('li');
      const open = el('button', 'open');
      open.append(el('span', 't', conv.title || 'Chat'));
      open.append(el('span', 'd', new Date(conv.updatedAt).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })));
      open.onclick = () => loadConversation(conv.id);
      const del = el('button', 'del', '🗑');
      del.title = 'Löschen';
      del.onclick = async (e) => {
        e.stopPropagation();
        if (!confirm('Diesen Chat wirklich löschen?')) return;
        await fetch(`/api/conversations/${conv.id}?childId=${encodeURIComponent(state.child.id)}`, { method: 'DELETE' });
        li.remove();
      };
      li.append(open, del);
      list.append(li);
    }
  } catch {
    list.innerHTML = '<li class="muted" style="padding:12px 4px">Konnte nicht geladen werden.</li>';
  }
}

async function loadConversation(id) {
  if (!state.child) return;
  closeSheets();
  try {
    const data = await api(`/conversations/${id}?childId=${encodeURIComponent(state.child.id)}`);
    clearMessages();
    state.conversationId = id;
    saveActiveConv(state.child.id, id);
    state.userHistory = [];
    for (const m of data.conversation.messages) {
      if (m.role === 'user') {
        state.userHistory.push(m.text);
        addMessage('user', m.text, { animate: false });
      } else if (m.role === 'assistant') {
        const b = addMessage('assistant', m.text, { animate: false });
        attachMeta(b, m.text);
      }
    }
    if (!data.conversation.messages.length) $('#emptyState').hidden = false;
    scrollDown();
  } catch {
    if (localStorage.getItem(convStorageKey(state.child.id)) === id) {
      localStorage.removeItem(convStorageKey(state.child.id));
    }
    setHint('Der Chat konnte nicht geladen werden.', true);
  }
}

function newChat() {
  state.conversationId = null;
  state.userHistory = [];
  if (state.child) saveActiveConv(state.child.id, '__new__');
  const suggestBox = $('#topicSuggest');
  if (suggestBox) suggestBox.hidden = true;
  clearMessages();
  $('#emptyState').hidden = false;
  closeSheets();
  $('#input').focus();
}

/* ------------------------------- profiles ----------------------------- */
async function openProfiles() {
  // Re-fetch so a parent's name/avatar/password changes show up immediately.
  try {
    const boot = await api('/bootstrap');
    state.children = boot.children;
    state.killSwitch = boot.killSwitch;
    refreshStatus();
  } catch {}
  const list = $('#profileList');
  list.innerHTML = '';
  for (const child of state.children) {
    const card = el('button', 'profile-card');
    card.append(el('span', 'e', AVATARS[child.avatar] || '🦊'));
    card.append(el('strong', '', child.name));
    // selectChild() closes the sheets itself and may open the lock dialog,
    // so do not call closeSheets() here – that used to hide the lock again
    // and silently kept the previous child active.
    card.onclick = () => {
      selectChild(child);
    };
    list.append(card);
  }
  $('#profileSheet').hidden = false;
}


function openLock(child) {
  const sheet = $('#lockSheet');
  if (!sheet) return;
  $('#lockTitle').textContent = `Hallo ${child.name}!`;
  $('#lockInput').value = '';
  $('#lockErr').textContent = '';
  sheet.hidden = false;
  setTimeout(() => $('#lockInput').focus(), 60);
}

async function submitLock(event) {
  event.preventDefault();
  const child = state.pendingChild;
  if (!child) return;
  try {
    await api('/child-login', {
      method: 'POST',
      body: JSON.stringify({ childId: child.id, password: $('#lockInput').value }),
    });
    child.unlocked = true;
    state.pendingChild = null;
    $('#lockSheet').hidden = true;
    selectChild(child);
  } catch (err) {
    $('#lockErr').textContent = err.message;
    $('#lockInput').select();
  }
}

function closeSheets() {
  $('#profileSheet').hidden = true;
  $('#chatsSheet').hidden = true;
  $('#photoSheet').hidden = true;
  if ($('#lockSheet')) $('#lockSheet').hidden = true;
}

function openPhotoSheet() {
  $('#photoSheet').hidden = false;
}

async function addSelectedFiles(fileList) {
  const files = [...(fileList || [])].slice(0, 3 - state.images.length);
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    try {
      state.images.push(await compressImage(file));
    } catch {
      setHint('Das Bild konnte nicht gelesen werden.', true);
    }
  }
  renderThumbs();
}

/* --------------------------------- ui --------------------------------- */
function autoGrow() {
  const input = $('#input');
  input.style.height = 'auto';
  input.style.height = Math.min(132, input.scrollHeight) + 'px';
}

function bind() {
  $('#lockForm').addEventListener('submit', submitLock);
  $('#lockCancel').onclick = () => {
    state.pendingChild = null;
    setChildHeader(state.child);
    closeSheets();
    if (state.children.length > 1) openProfiles();
  };

  $('#composer').addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.busy) {
      state.abort?.abort();
      return;
    }
    send();
  });
  $('#input').addEventListener('input', autoGrow);
  $('#input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (!state.busy) send();
    }
  });
  $('#cameraBtn').onclick = openPhotoSheet;
  $('#choiceCamera').onclick = () => {
    closeSheets();
    $('#cameraInput').click();
  };
  $('#choiceLibrary').onclick = () => {
    closeSheets();
    $('#libraryInput').click();
  };
  $('#choiceCancel').onclick = closeSheets;
  $('#photoSheet').addEventListener('click', (e) => {
    if (e.target.id === 'photoSheet') closeSheets();
  });
  $('#micBtn').onclick = startListening;
  $('#chatsBtn').onclick = openChats;
  $('#profileBtn').onclick = () => (state.children.length > 1 ? openProfiles() : openChats());
  $('#newChatBtn').onclick = newChat;
  $('#profileSheet').addEventListener('click', (e) => {
    if (e.target.id === 'profileSheet') closeSheets();
  });
  $('#chatsSheet').addEventListener('click', (e) => {
    if (e.target.id === 'chatsSheet') closeSheets();
  });
  $('#quickChips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    if (chip.dataset.flashcards) {
      location.href = '/lernkarten';
      return;
    }
    if (chip.dataset.readalong) {
      location.href = '/lesetrainer';
      return;
    }
    if (chip.dataset.program) {
      location.href = '/programmieren';
      return;
    }
    if (chip.dataset.q) send(chip.dataset.q);
  });
  $('#libraryInput').addEventListener('change', async (e) => {
    await addSelectedFiles(e.target.files);
    e.target.value = '';
  });
  $('#cameraInput').addEventListener('change', async (e) => {
    await addSelectedFiles(e.target.files);
    e.target.value = '';
  });
  document.addEventListener('paste', (e) => {
    const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
    if (file) {
      compressImage(file).then((src) => {
        state.images.push(src);
        renderThumbs();
      });
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') heartbeat();
  });

  bindMathPanel();
}

function bindMathPanel() {
  const panel = $('#mathPanel');
  const canvasEl = $('#mathCanvas');
  const latexEl = $('#mathLatexInput');
  const previewBox = $('#mathRenderedPreview');
  const previewBtn = $('#mathPreviewBtn');
  if (!panel || !canvasEl) return;

  let root = [boxNode()];
  let cursor = { list: root, index: 1 };
  let selected = null;
  let manualLatex = false;
  let pendingFocusBox = null;

  const exitCurrentGroup = () => {
    selected = null;
    const parent = findParentOfList(root, cursor.list);
    cursor = parent ? { list: parent.list, index: parent.index } : { list: root, index: root.length };
    renderCanvas();
  };

  const syncLatexField = () => {
    manualLatex = false;
    const latex = listToLatex(root);
    if (latexEl) latexEl.value = latex;
    if (previewBox && !previewBox.hidden) {
      previewBox.innerHTML = renderLatexMath(escapeHtml(latex || ' '));
    }
  };

  const makeGap = (list, index) => {
    const g = el('span', `wf-gap${!selected && cursor.list === list && cursor.index === index ? ' active' : ''}`);
    g.onclick = (e) => {
      e.stopPropagation();
      selected = null;
      cursor = { list, index };
      renderCanvas();
    };
    return g;
  };

  const renderList = (list) => {
    const frag = document.createDocumentFragment();
    for (let i = 0; i <= list.length; i++) {
      frag.append(makeGap(list, i));
      if (i < list.length) frag.append(renderNode(list[i], list, i));
    }
    return frag;
  };

  const renderNode = (node, parentList, idxInParent) => {
    if (node.type === 'box') {
      const inp = el('input', 'wf-box');
      inp.value = node.value;
      inp.placeholder = '□';
      const resize = () => {
        inp.style.width = `${Math.max(28, inp.value.length * 10 + 14)}px`;
      };
      resize();
      inp.onclick = (e) => e.stopPropagation();
      inp.onfocus = () => {
        selected = null;
        cursor = { list: parentList, index: idxInParent + 1 };
        canvasEl.querySelectorAll('.wf-gap.active, .wf-selected').forEach((g) => g.classList.remove('active', 'wf-selected'));
      };
      inp.oninput = () => {
        node.value = inp.value;
        resize();
        syncLatexField();
      };
      inp.onkeydown = (e) => {
        if (e.key === 'Backspace' && inp.value === '') {
          if (parentList.length > 1) {
            e.preventDefault();
            parentList.splice(idxInParent, 1);
            cursor = { list: parentList, index: Math.max(0, idxInParent) };
            renderCanvas();
          } else if (parentList !== root) {
            e.preventDefault();
            const parent = findParentOfList(root, parentList);
            if (parent) {
              selected = { list: parent.list, index: parent.parentIndex };
              cursor = { list: parent.list, index: parent.index };
              renderCanvas();
              canvasEl.focus();
            }
          }
        } else if (e.key === 'ArrowRight' && inp.selectionStart === inp.value.length && idxInParent === parentList.length - 1) {
          e.preventDefault();
          exitCurrentGroup();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          exitCurrentGroup();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          $('#mathInsertBtn').click();
        }
      };
      if (pendingFocusBox === node) {
        pendingFocusBox = null;
        setTimeout(() => inp.focus(), 0);
      }
      return inp;
    }

    if (node.type === 'op') {
      const isSel = selected && selected.list === parentList && selected.index === idxInParent;
      const sp = el('span', `wf-op${isSel ? ' wf-selected' : ''}`, node.label);
      sp.onclick = (e) => {
        e.stopPropagation();
        selected = { list: parentList, index: idxInParent };
        cursor = { list: parentList, index: idxInParent + 1 };
        renderCanvas();
        canvasEl.focus();
      };
      return sp;
    }

    const markSelectable = (wrap, triggerEl) => {
      if (selected && selected.list === parentList && selected.index === idxInParent) {
        wrap.classList.add('wf-selected');
      }
      triggerEl.title = 'Klicken zum Markieren (dann ⌫ zum Löschen)';
      triggerEl.style.cursor = 'pointer';
      triggerEl.onclick = (e) => {
        e.stopPropagation();
        selected = { list: parentList, index: idxInParent };
        cursor = { list: parentList, index: idxInParent + 1 };
        renderCanvas();
        canvasEl.focus();
      };
      return wrap;
    };

    if (node.type === 'frac') {
      const w = el('span', 'wf-frac');
      const top = el('span', 'wf-frac-row'); top.append(renderList(node.num));
      const bar = el('span', 'wf-frac-bar');
      const bot = el('span', 'wf-frac-row'); bot.append(renderList(node.den));
      w.append(top, bar, bot);
      return markSelectable(w, bar);
    }

    if (node.type === 'pow') {
      const w = el('span', 'wf-pow');
      const b = el('span', ''); b.append(renderList(node.base));
      const hat = el('span', 'wf-op', '^');
      hat.style.fontSize = '0.7em';
      hat.style.opacity = '0.5';
      const s = el('span', 'wf-sup'); s.append(renderList(node.exp));
      w.append(b, hat, s);
      return markSelectable(w, hat);
    }

    if (node.type === 'sqrt' || node.type === 'nroot') {
      const w = el('span', 'wf-sqrt');
      if (node.type === 'nroot') {
        const d = el('span', 'wf-sup'); d.append(renderList(node.deg));
        w.append(d);
      }
      const rad = el('span', 'math-rad', '√');
      const body = el('span', 'wf-sqrt-body'); body.append(renderList(node.body));
      w.append(rad, body);
      return markSelectable(w, rad);
    }

    const w = el('span', 'wf-struct');
    if (node.type === 'sum' || node.type === 'prod' || node.type === 'int') {
      const sym = node.type === 'sum' ? '∑' : node.type === 'prod' ? '∏' : '∫';
      const symEl = el('span', 'wf-op', sym);
      const lo = el('span', 'wf-sub'); lo.append(renderList(node.lo));
      const hi = el('span', 'wf-sup'); hi.append(renderList(node.hi));
      const body = el('span', ''); body.append(renderList(node.body));
      w.append(symEl, lo, hi, body);
      if (node.type === 'int') w.append(el('span', 'wf-op', 'dx'));
      return markSelectable(w, symEl);
    }
    if (node.type === 'lim') {
      const symEl = el('span', 'wf-op', 'lim');
      const to = el('span', 'wf-sub'); to.append(renderList(node.to));
      const body = el('span', ''); body.append(renderList(node.body));
      w.append(symEl, to, body);
      return markSelectable(w, symEl);
    }
    if (node.type === 'log') {
      const symEl = el('span', 'wf-op', 'log');
      const base = el('span', 'wf-sub'); base.append(renderList(node.base));
      const body = el('span', ''); body.append(renderList(node.body));
      w.append(symEl, base, el('span', 'wf-op', '('), body, el('span', 'wf-op', ')'));
      return markSelectable(w, symEl);
    }
    if (node.type === 'ln' || node.type === 'sin' || node.type === 'cos' || node.type === 'tan') {
      const symEl = el('span', 'wf-op', `${node.type}(`);
      const body = el('span', ''); body.append(renderList(node.body));
      w.append(symEl, body, el('span', 'wf-op', ')'));
      return markSelectable(w, symEl);
    }
    if (node.type === 'abs') {
      const symEl = el('span', 'wf-op', '|');
      const body = el('span', ''); body.append(renderList(node.body));
      w.append(symEl, body, el('span', 'wf-op', '|'));
      return markSelectable(w, symEl);
    }
    return w;
  };

  const renderCanvas = () => {
    canvasEl.innerHTML = '';
    canvasEl.append(renderList(root));
    syncLatexField();
  };

  const placeNode = (node, focusTarget = null) => {
    if (selected) {
      selected.list.splice(selected.index, 1, node);
      cursor = { list: selected.list, index: selected.index + 1 };
      selected = null;
    } else {
      cursor = insertNodeAtCursor(cursor, node);
    }
    pendingFocusBox = focusTarget;
    renderCanvas();
  };

  const insertIntoChat = (snippet) => {
    const inp = $('#input');
    const start = inp.selectionStart ?? inp.value.length;
    const end = inp.selectionEnd ?? inp.value.length;
    inp.value = inp.value.slice(0, start) + snippet + inp.value.slice(end);
    const pos = start + snippet.length;
    inp.setSelectionRange(pos, pos);
    autoGrow();
    updateComposerState();
    inp.focus();
  };

  $('#mathBtn').onclick = () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) {
      pendingFocusBox = root[0]?.type === 'box' ? root[0] : null;
      renderCanvas();
    }
  };
  $('#mathCloseBtn').onclick = () => (panel.hidden = true);

  panel.querySelectorAll('[data-math-tab]').forEach((tab) => {
    tab.onclick = () => {
      const mode = tab.dataset.mathTab;
      panel.querySelectorAll('[data-math-tab]').forEach((t) => t.classList.toggle('active', t === tab));
      $('#mathKeysBasic').hidden = mode !== 'basic';
      $('#mathKeysProfi').hidden = mode !== 'profi';
    };
  });

  panel.querySelectorAll('[data-tpl]').forEach((btn) => {
    btn.onclick = () => {
      const res = createTemplateNode(btn.dataset.tpl);
      if (res) placeNode(res.node, res.focus);
    };
  });

  panel.querySelectorAll('[data-ins]').forEach((btn) => {
    btn.onclick = () => {
      placeNode(opNode(btn.dataset.ins.trim(), btn.textContent.trim()));
    };
  });

  const deleteSelectedOrBefore = () => {
    const res = deleteNodeAt(root, selected, cursor);
    cursor = res.cursor;
    selected = res.selected;
    pendingFocusBox = res.focus;
    renderCanvas();
  };

  canvasEl.onclick = (e) => {
    if (e.target === canvasEl) {
      selected = null;
      cursor = { list: root, index: root.length };
      renderCanvas();
    }
  };
  canvasEl.onkeydown = (e) => {
    if (e.target === canvasEl && (e.key === 'Backspace' || e.key === 'Delete')) {
      e.preventDefault();
      deleteSelectedOrBefore();
    }
  };

  $('#mathExitBtn').onclick = exitCurrentGroup;
  $('#mathBackspaceBtn').onclick = deleteSelectedOrBefore;

  if (previewBtn && previewBox) {
    previewBtn.onclick = () => {
      previewBox.hidden = !previewBox.hidden;
      if (!previewBox.hidden) {
        const latex = manualLatex && latexEl ? latexEl.value.trim() : listToLatex(root);
        previewBox.innerHTML = renderLatexMath(escapeHtml(latex || ' '));
      }
    };
  }

  $('#mathClearBtn').onclick = () => {
    const b = boxNode();
    root = [b];
    cursor = { list: root, index: 1 };
    selected = null;
    pendingFocusBox = b;
    const casRes = $('#mathCasResult');
    if (casRes) {
      casRes.hidden = true;
      casRes.innerHTML = '';
      casRes.classList.remove('is-error');
    }
    renderCanvas();
  };

  const casModeEl = $('#mathCasMode');
  const casCalcBtn = $('#mathCasCalcBtn');
  const casStepsBtn = $('#mathCasStepsBtn');
  const casResultEl = $('#mathCasResult');

  const evaluateCas = async () => {
    const latex = manualLatex && latexEl ? latexEl.value.trim() : listToLatex(root);
    const expr = manualLatex && latexEl ? latexToExpr(latex) : latexToExpr(listToExpr(root) || latex);
    if (!expr) {
      return { ok: false, error: 'Bitte gib zuerst eine Formel ein.' };
    }
    if (casResultEl) {
      casResultEl.hidden = false;
      casResultEl.classList.remove('is-error');
      casResultEl.textContent = 'Rechne …';
    }
    try {
      const nerdamer = await loadNerdamer();
      const mode = casModeEl ? casModeEl.value : 'simplify';
      const res = runCas(expr, mode, nerdamer);
      if (!res.ok) {
        if (casResultEl) {
          casResultEl.classList.add('is-error');
          casResultEl.textContent = res.error;
        }
        return res;
      }
      if (casResultEl) {
        casResultEl.classList.remove('is-error');
        casResultEl.innerHTML =
          `<div class="muted" style="font-size:0.78rem;margin-bottom:2px">${escapeHtml(res.modeLabel)} (exakt, offline):</div>` +
          renderLatexMath(escapeHtml(res.resultLatex));
      }
      return { ...res, latex };
    } catch (err) {
      const msg = err?.message || 'Mathe-Engine konnte nicht geladen werden.';
      if (casResultEl) {
        casResultEl.classList.add('is-error');
        casResultEl.textContent = msg;
      }
      return { ok: false, error: msg };
    }
  };

  if (casCalcBtn) {
    casCalcBtn.onclick = async () => {
      casCalcBtn.disabled = true;
      try {
        await evaluateCas();
      } finally {
        casCalcBtn.disabled = false;
      }
    };
  }

  if (casStepsBtn) {
    casStepsBtn.onclick = async () => {
      casStepsBtn.disabled = true;
      try {
        const res = await evaluateCas();
        if (!res.ok) return;
        const prompt = buildCasPrompt(res);
        const inputEl = $('#input');
        if (inputEl) {
          inputEl.value = prompt;
          autoGrow();
        }
        panel.hidden = true;
        if (!state.busy) send();
      } finally {
        casStepsBtn.disabled = false;
      }
    };
  }

  if (latexEl) {
    latexEl.oninput = () => {
      manualLatex = true;
      if (previewBox && !previewBox.hidden) {
        previewBox.innerHTML = renderLatexMath(escapeHtml(latexEl.value.trim() || ' '));
      }
    };
    latexEl.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        $('#mathInsertBtn').click();
      }
    };
  }

  $('#mathInsertBtn').onclick = () => {
    const latex = manualLatex && latexEl ? latexEl.value.trim() : listToLatex(root);
    if (latex) insertIntoChat(`$${latex}$ `);
    const b = boxNode();
    root = [b];
    cursor = { list: root, index: 1 };
    selected = null;
    renderCanvas();
  };

  // Click on any math-block's "½" button in chat to open it directly in the Formel-Editor
  const messagesEl = $('#messages');
  if (messagesEl) {
    messagesEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.math-edit-btn');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const latex = (btn.dataset.editLatex || '').trim();
      if (!latex) return;
      panel.hidden = false;
      manualLatex = true;
      if (latexEl) {
        latexEl.value = latex;
        latexEl.focus();
      }
      if (previewBox) {
        previewBox.hidden = false;
        previewBox.innerHTML = renderLatexMath(escapeHtml(latex));
      }
      if (casResultEl) {
        casResultEl.hidden = true;
        casResultEl.innerHTML = '';
        casResultEl.classList.remove('is-error');
      }
      panel.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
    });
  }
}

bind();
boot().then(startHeartbeat);

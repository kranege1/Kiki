/* KidSafe — kids' chat client (no framework, no build step) */
import { renderMarkdown, escapeHtml, inline, renderLatexMath } from '/markdown.js';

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
  busy: false,
  abort: null,
  images: [],
  killSwitch: false,
  usage: null,
  outOfBudget: false,
  pendingChild: null,
};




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
  } catch {
    setHint('Der Server ist gerade nicht erreichbar.', true);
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
  setChildHeader(child);
  $('#emptyTitle').textContent = `Hallo ${child.name}!`;
  $('#emptySub').textContent = 'Frag mich etwas, oder schick mir ein Foto von deinen Hausaufgaben.';
  clearMessages();
  $('#emptyState').hidden = false;
  closeSheets();
  heartbeat();
  refreshUsage();
  if (announce) setHint('');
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
async function send(text, displayText) {
  if (state.busy) return;
  const message = String(text ?? $('#input').value).trim();
  if (!message && state.images.length === 0) return;
  if (!state.child) {
    openProfiles();
    return;
  }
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

function attachMeta(bubble, text) {
  if (!text) return;
  try {
    localStorage.setItem('ks_flashcards_chat_import', text);
  } catch {}
  const meta = el('div', 'meta');
  const speak = el('button', '', '🔊');
  speak.title = 'Vorlesen';
  speak.onclick = () => speakText(text);
  const copy = el('button', '', '⧉');
  copy.title = 'Kopieren';
  copy.onclick = () => navigator.clipboard?.writeText(text).then(() => setHint('Kopiert.'));
  const cardsBtn = el('button', '', '🃏');
  cardsBtn.title = 'In Lernkarten übernehmen';
  cardsBtn.onclick = () => {
    try {
      localStorage.setItem('ks_flashcards_chat_import', text);
    } catch {}
    location.href = '/lernkarten?import=chat';
  };
  meta.append(speak, copy, cardsBtn);
  bubble.append(meta);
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
function speakText(text) {
  if (!('speechSynthesis' in window)) {
    setHint('Vorlesen geht auf diesem Gerät leider nicht.', true);
    return;
  }
  speechSynthesis.cancel();
  const clean = String(text)
    .replace(/```[\s\S]*?```/g, ' Code. ')
    .replace(/[#*_`>]/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1');
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'de-DE';
  utter.rate = state.child?.ageBand === '5-7' ? 0.85 : 0.95;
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

function renderUsage(usage) {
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
    for (const m of data.conversation.messages) {
      if (m.role === 'user') addMessage('user', m.text, { animate: false });
      else if (m.role === 'assistant') addMessage('assistant', m.text, { animate: false });
    }
    if (!data.conversation.messages.length) $('#emptyState').hidden = false;
    scrollDown();
  } catch {
    setHint('Der Chat konnte nicht geladen werden.', true);
  }
}

function newChat() {
  state.conversationId = null;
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
  const slotsEl = $('#mathSlots');
  const previewEl = $('#mathPreview');
  const latexEl = $('#mathLatexInput');
  if (!panel || !slotsEl) return;

  let currentTpl = 'frac';
  let exprParts = [];
  let cursorIndex = 0;
  let slotInputs = [];
  let manualLatex = false;

  const TEMPLATES = {
    frac: {
      build: ([a, b]) => `\\frac{${a || '1'}}{${b || '2'}}`,
      renderSlots: (update) => {
        const wrap = el('div', 'math-slot-frac');
        const a = el('input', 'math-slot-input');
        a.placeholder = 'Zähler';
        const bar = el('div', 'math-slot-bar');
        const b = el('input', 'math-slot-input');
        b.placeholder = 'Nenner';
        a.oninput = b.oninput = update;
        wrap.append(a, bar, b);
        return { wrap, inputs: [a, b] };
      },
    },
    pow: {
      build: ([a, b]) => `${a || 'x'}^{${b || '2'}}`,
      renderSlots: (update) => {
        const wrap = el('div', 'math-slots');
        const a = el('input', 'math-slot-input'); a.placeholder = 'Basis';
        const b = el('input', 'math-slot-input'); b.placeholder = 'Hoch';
        a.oninput = b.oninput = update;
        wrap.append(a, el('span', '', '^'), b);
        return { wrap, inputs: [a, b] };
      },
    },
    sqrt: {
      build: ([a]) => `\\sqrt{${a || '9'}}`,
      renderSlots: (update) => {
        const wrap = el('div', 'math-slots');
        const a = el('input', 'math-slot-input'); a.placeholder = 'Zahl';
        a.oninput = update;
        wrap.append(el('span', '', '√'), a);
        return { wrap, inputs: [a] };
      },
    },
    nroot: {
      build: ([n, a]) => `\\sqrt[${n || '3'}]{${a || '8'}}`,
      renderSlots: (update) => {
        const wrap = el('div', 'math-slots');
        const n = el('input', 'math-slot-input'); n.placeholder = 'n'; n.style.width = '44px';
        const a = el('input', 'math-slot-input'); a.placeholder = 'Zahl';
        n.oninput = a.oninput = update;
        wrap.append(n, el('span', '', '√'), a);
        return { wrap, inputs: [n, a] };
      },
    },
    sum: {
      build: ([lo, hi, expr]) => `\\sum_{${lo || 'i=1'}}^{${hi || 'n'}} ${expr || 'i'}`,
      renderSlots: (update) => {
        const wrap = el('div', 'math-slots');
        const lo = el('input', 'math-slot-input'); lo.placeholder = 'unten';
        const hi = el('input', 'math-slot-input'); hi.placeholder = 'oben';
        const ex = el('input', 'math-slot-input'); ex.placeholder = 'Term';
        lo.oninput = hi.oninput = ex.oninput = update;
        wrap.append(el('span', '', '∑'), lo, el('span', '', 'bis'), hi, ex);
        return { wrap, inputs: [lo, hi, ex] };
      },
    },
    prod: {
      build: ([lo, hi, expr]) => `\\prod_{${lo || 'i=1'}}^{${hi || 'n'}} ${expr || 'i'}`,
      renderSlots: (update) => {
        const wrap = el('div', 'math-slots');
        const lo = el('input', 'math-slot-input'); lo.placeholder = 'unten';
        const hi = el('input', 'math-slot-input'); hi.placeholder = 'oben';
        const ex = el('input', 'math-slot-input'); ex.placeholder = 'Term';
        lo.oninput = hi.oninput = ex.oninput = update;
        wrap.append(el('span', '', '∏'), lo, el('span', '', 'bis'), hi, ex);
        return { wrap, inputs: [lo, hi, ex] };
      },
    },
    int: {
      build: ([lo, hi, expr]) => (lo || hi ? `\\int_{${lo}}^{${hi}} ${expr || 'f(x)'}\\,dx` : `\\int ${expr || 'f(x)'}\\,dx`),
      renderSlots: (update) => {
        const wrap = el('div', 'math-slots');
        const lo = el('input', 'math-slot-input'); lo.placeholder = 'unten';
        const hi = el('input', 'math-slot-input'); hi.placeholder = 'oben';
        const ex = el('input', 'math-slot-input'); ex.placeholder = 'f(x)';
        lo.oninput = hi.oninput = ex.oninput = update;
        wrap.append(el('span', '', '∫'), lo, hi, ex, el('span', '', 'dx'));
        return { wrap, inputs: [lo, hi, ex] };
      },
    },
    lim: {
      build: ([to, expr]) => `\\lim_{${to || 'x\\to\\infty'}} ${expr || 'f(x)'}`,
      renderSlots: (update) => {
        const wrap = el('div', 'math-slots');
        const to = el('input', 'math-slot-input'); to.placeholder = 'x→∞';
        const ex = el('input', 'math-slot-input'); ex.placeholder = 'Term';
        to.oninput = ex.oninput = update;
        wrap.append(el('span', '', 'lim'), to, ex);
        return { wrap, inputs: [to, ex] };
      },
    },
    log: {
      build: ([base, a]) => `\\log_{${base || '10'}}(${a || 'x'})`,
      renderSlots: (update) => {
        const wrap = el('div', 'math-slots');
        const b = el('input', 'math-slot-input'); b.placeholder = 'Basis'; b.value = '10'; b.style.width = '46px';
        const a = el('input', 'math-slot-input'); a.placeholder = 'Wert';
        b.oninput = a.oninput = update;
        wrap.append(el('span', '', 'log'), b, el('span', '', '('), a, el('span', '', ')'));
        return { wrap, inputs: [b, a] };
      },
    },
    ln: {
      build: ([a]) => `\\ln(${a || 'x'})`,
      renderSlots: (update) => {
        const wrap = el('div', 'math-slots');
        const a = el('input', 'math-slot-input'); a.placeholder = 'Wert';
        a.oninput = update;
        wrap.append(el('span', '', 'ln('), a, el('span', '', ')'));
        return { wrap, inputs: [a] };
      },
    },
    abs: {
      build: ([a]) => `|${a || 'x'}|`,
      renderSlots: (update) => {
        const wrap = el('div', 'math-slots');
        const a = el('input', 'math-slot-input'); a.placeholder = 'Wert';
        a.oninput = update;
        wrap.append(el('span', '', '|'), a, el('span', '', '|'));
        return { wrap, inputs: [a] };
      },
    },
  };

  const hasSlotText = () => slotInputs.some((i) => i.value.trim() !== '');
  const clearSlots = () => slotInputs.forEach((i) => (i.value = ''));

  const currentSlotLatex = () => {
    const spec = TEMPLATES[currentTpl] || TEMPLATES.frac;
    return spec.build(slotInputs.map((i) => i.value.trim()));
  };

  const fullLatex = () => {
    const parts = [...exprParts];
    if (hasSlotText() || !parts.length) {
      parts.splice(cursorIndex, 0, currentSlotLatex());
    }
    return parts.join(' ');
  };

  const makeGap = (idx) => {
    const g = el('span', `math-gap${idx === cursorIndex ? ' active' : ''}`);
    g.title = 'Cursor hierher setzen';
    g.onclick = () => {
      cursorIndex = idx;
      updatePreview();
      slotInputs[0]?.focus();
    };
    return g;
  };

  const updatePreview = () => {
    manualLatex = false;
    previewEl.innerHTML = '';
    if (!exprParts.length) {
      const tok = el('span', 'math-token');
      tok.innerHTML = renderLatexMath(escapeHtml(currentSlotLatex()));
      previewEl.append(makeGap(0), tok);
      if (latexEl) latexEl.value = currentSlotLatex();
      return currentSlotLatex();
    }

    for (let i = 0; i <= exprParts.length; i++) {
      previewEl.append(makeGap(i));
      if (i === cursorIndex && hasSlotText()) {
        const ghost = el('span', 'math-token');
        ghost.style.opacity = '0.6';
        ghost.innerHTML = renderLatexMath(escapeHtml(currentSlotLatex()));
        previewEl.append(ghost, makeGap(i));
      }
      if (i < exprParts.length) {
        const tok = el('span', 'math-token');
        tok.innerHTML = renderLatexMath(escapeHtml(exprParts[i]));
        tok.title = 'Klicken zum Positionieren';
        tok.onclick = () => {
          cursorIndex = i + 1;
          updatePreview();
          slotInputs[0]?.focus();
        };
        previewEl.append(tok);
      }
    }
    const latex = fullLatex();
    if (latexEl) latexEl.value = latex;
    return latex;
  };

  const insertPartAtCursor = (latex) => {
    exprParts.splice(cursorIndex, 0, latex);
    cursorIndex += 1;
  };

  const commitCurrentSlotIfFilled = () => {
    if (hasSlotText()) {
      insertPartAtCursor(currentSlotLatex());
      clearSlots();
    }
  };

  const loadTemplate = (name) => {
    currentTpl = TEMPLATES[name] ? name : 'frac';
    slotsEl.innerHTML = '';
    const { wrap, inputs } = TEMPLATES[currentTpl].renderSlots(updatePreview);
    slotInputs = inputs;
    for (const inp of inputs) {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          $('#mathInsertBtn').click();
        }
      });
    }
    slotsEl.append(wrap);
    updatePreview();
    inputs[0]?.focus();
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
    if (!panel.hidden) loadTemplate(currentTpl);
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
      commitCurrentSlotIfFilled();
      loadTemplate(btn.dataset.tpl);
    };
  });

  panel.querySelectorAll('[data-ins]').forEach((btn) => {
    btn.onclick = () => {
      commitCurrentSlotIfFilled();
      insertPartAtCursor(btn.dataset.ins.trim());
      updatePreview();
      slotInputs[0]?.focus();
    };
  });

  $('#mathAddPartBtn').onclick = () => {
    insertPartAtCursor(currentSlotLatex());
    clearSlots();
    updatePreview();
    slotInputs[0]?.focus();
  };

  $('#mathBackspaceBtn').onclick = () => {
    if (hasSlotText()) {
      clearSlots();
    } else if (cursorIndex > 0 && exprParts.length) {
      exprParts.splice(cursorIndex - 1, 1);
      cursorIndex -= 1;
    }
    updatePreview();
    slotInputs[0]?.focus();
  };

  $('#mathClearBtn').onclick = () => {
    exprParts = [];
    cursorIndex = 0;
    clearSlots();
    updatePreview();
    slotInputs[0]?.focus();
  };

  if (latexEl) {
    latexEl.oninput = () => {
      manualLatex = true;
      previewEl.innerHTML = renderLatexMath(escapeHtml(latexEl.value.trim() || ''));
    };
    latexEl.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        $('#mathInsertBtn').click();
      }
    };
  }

  $('#mathInsertBtn').onclick = () => {
    const latex = manualLatex && latexEl ? latexEl.value.trim() : fullLatex();
    if (latex) insertIntoChat(`$${latex}$ `);
    exprParts = [];
    cursorIndex = 0;
    clearSlots();
    updatePreview();
  };
}

bind();
boot().then(startHeartbeat);

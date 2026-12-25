/* KidSafe — parent/admin client */
import { renderMarkdown } from '/markdown.js';

const AVATARS = { fox: '🦊', owl: '🦉', cat: '🐱', rocket: '🚀', bear: '🐻', frog: '🐸' };
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

let state = { setupRequired: false, settings: null, children: [], chats: [], currentChat: null };

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const eur = (n) => `${(Number(n) || 0).toFixed(2).replace('.', ',')} €`;
const eurFine = (n) => {
  const value = Number(n) || 0;
  if (value > 0 && value < 0.01) return `${value.toFixed(4).replace('.', ',')} €`;
  return eur(value);
};
const when = (iso) =>
  iso ? new Date(iso).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' }) : '–';

function toast(message) {
  const t = $('#toast');
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 2600);
}

async function api(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'content-type': 'application/json' },
    ...options,
  });
  if (res.status === 401 && !path.startsWith('/admin/login')) {
    showLogin();
    throw new Error('Nicht angemeldet.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Fehler ${res.status}`);
  return data;
}

/* ------------------------------- auth -------------------------------- */

async function init() {
  let session;
  try {
    session = await api('/admin/session');
  } catch {
    return;
  }

  try {
    const health = await fetch('/api/health').then((r) => r.json());
    const warn = $('#storageWarn');
    if (warn && location.protocol === 'https:' && health.storage !== 'blobs') {
      warn.hidden = false;
      warn.textContent =
        `Achtung: dauerhafter Speicher fehlt (storage="${health.storage}"). ` +
        'Die Anmeldung wird nicht zuverlässig halten und Daten können verloren gehen. ' +
        'Bitte @netlify/blobs installieren (npm install) und neu deployen; ' +
        'zusätzlich SESSION_SECRET als Umgebungsvariable setzen.';
    }
  } catch {}
  const loginHint = $('#loginHint');
  if (loginHint) {
    loginHint.textContent = session.hasEnvPassword
      ? 'Das Passwort ist in Netlify als ADMIN_PASSWORD hinterlegt.'
      : 'Tipp: Das Passwort kann auch über die Umgebungsvariable ADMIN_PASSWORD gesetzt werden.';
  }

  const reauth = new URLSearchParams(location.search).get('reauth') === '1';
  if (reauth && session.authed) {
    await api('/admin/logout', { method: 'POST' }).catch(() => {});
    session.authed = false;
    history.replaceState(null, '', '/admin');
  }

  if (session.setupRequired) showSetup();
  else if (session.authed) showAdmin();
  else showLogin();
}

function showSetup() {
  state.setupRequired = true;
  $('#loginView').hidden = false;
  $('#adminView').hidden = true;
  $('#loginTitle').textContent = 'Willkommen!';
  $('#loginSub').textContent = 'Lege zuerst ein Admin-Passwort fest. Damit schützt du alle Elternfunktionen.';
  $('#pwLabel').textContent = 'Neues Passwort (min. 8 Zeichen)';
  $('#confirmWrap').hidden = false;
  $('#loginBtn').textContent = 'Passwort speichern';
  $('#loginHint').textContent = 'Dieses Passwort kann auch über ADMIN_PASSWORD in der Umgebung gesetzt werden.';
  $('#password').autocomplete = 'new-password';
}

function showLogin() {
  state.setupRequired = false;
  $('#loginView').hidden = false;
  $('#adminView').hidden = true;
  $('#loginTitle').textContent = 'Elternbereich';
  $('#loginSub').textContent = 'Bitte melde dich an.';
  $('#pwLabel').textContent = 'Passwort';
  $('#confirmWrap').hidden = true;
  $('#loginBtn').textContent = 'Anmelden';
  $('#password').value = '';
  $('#password2').value = '';
  $('#loginErr').textContent = '';
}

function showAdmin() {
  $('#loginView').hidden = true;
  $('#adminView').hidden = false;
  loadAll();
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#loginErr');
  err.textContent = '';
  const password = $('#password').value;
  try {
    if (state.setupRequired) {
      if (password.length < 8) return (err.textContent = 'Mindestens 8 Zeichen.');
      if (password !== $('#password2').value) return (err.textContent = 'Die Passwörter stimmen nicht überein.');
      await api('/admin/setup', {
        method: 'POST',
        body: JSON.stringify({ password, remember: $('#rememberMe')?.checked === true }),
      });
      toast('Passwort gespeichert.');
    } else {
      await api('/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password, remember: $('#rememberMe')?.checked === true }),
      });
    }
    showAdmin();
  } catch (ex) {
    err.textContent = ex.message;
  }
});

$('#logoutBtn').addEventListener('click', async () => {
  await api('/admin/logout', { method: 'POST' }).catch(() => {});
  showLogin();
});

async function switchToKidsMode(targetUrl) {
  await api('/admin/logout', { method: 'POST' }).catch(() => {});
  await fetch('/api/child-logout', { method: 'POST' }).catch(() => {});
  location.href = targetUrl;
}
$('#toKidsChatBtn')?.addEventListener('click', () => switchToKidsMode('/'));
$('#toKidsCardsBtn')?.addEventListener('click', () => switchToKidsMode('/lernkarten'));

/* ------------------------------ navigation --------------------------- */

$$('.nav-item[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => {
    $$('.nav-item').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    for (const view of ['overview', 'chats', 'log', 'children', 'settings']) {
      $(`#view-${view}`).hidden = view !== btn.dataset.view;
    }
    if (btn.dataset.view === 'chats') loadChats();
    if (btn.dataset.view === 'log') loadLog();
    if (btn.dataset.view === 'settings') loadSettings();
  });
});

/* ------------------------------- overview ---------------------------- */

async function fetchReadalongSummary(childId) {
  try {
    return await api(`/readalong?childId=${encodeURIComponent(childId)}`);
  } catch {
    return null;
  }
}

function formatReadalongSummary(ra) {
  if (!ra) return 'Keine Lesetrainer-Daten';
  const s = ra.stats || {};
  const pts = Number(s.points) || 0;
  const stars = Number(s.stars) || 0;
  const words = Number(s.wordsRead) || 0;
  const last = Array.isArray(ra.redemptions) && ra.redemptions.length ? ra.redemptions[0] : null;
  const lastText = last
    ? `${esc(last.title || 'Belohnung')} (${when(last.redeemedAt)})`
    : 'noch nichts';
  return `📖 <strong>${pts}</strong> Punkte · ⭐ <strong>${stars}</strong> Sterne · <strong>${words.toLocaleString('de-AT')}</strong> Wörter · zuletzt eingelöst: ${lastText}`;
}

async function loadAll() {
  await Promise.allSettled([loadOverview(), loadChildren(), loadSettings()]);
}

function formatBytes(b) {
  const n = Number(b) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(n / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

function renderStorageGauge(stats) {
  if (!stats) return;
  const total = Number(stats.totalBytes) || 0;
  const limit = Number(stats.limitBytes) || 5 * 1024 * 1024;
  const pct = Math.min(100, (total / limit) * 100);
  const circ = 182.2;
  const ring = $('#blobRing');
  const pctEl = $('#blobPct');
  const totalEl = $('#blobTotalText');
  const barEl = $('#blobBreakdownBar');
  const legEl = $('#blobLegend');
  if (!ring || !pctEl || !totalEl || !barEl || !legEl) return;

  const color = pct >= 85 ? '#c62828' : pct >= 60 ? '#ef6c00' : '#2e7d32';
  ring.style.stroke = color;
  ring.style.strokeDashoffset = String(circ * (1 - pct / 100));
  pctEl.textContent = pct < 1 && total > 0 ? '<1%' : `${Math.round(pct)}%`;
  const free = Math.max(0, limit - total);
  const freePct = Math.max(0, Math.round(100 - pct));
  totalEl.textContent = `${formatBytes(total)} / ${formatBytes(limit)} (${freePct}% frei)`;

  const parts = [
    { key: 'conversations', label: 'Chats', color: '#e07a3d', bytes: stats.breakdown?.conversations || 0 },
    { key: 'flashcards', label: 'Lernkarten', color: '#3b82f6', bytes: stats.breakdown?.flashcards || 0 },
    { key: 'readalong', label: 'Lesetrainer', color: '#2e7d32', bytes: stats.breakdown?.readalong || 0 },
    { key: 'other', label: 'Sonstiges', color: '#8d8680', bytes: stats.breakdown?.other || 0 },
  ];
  const base = Math.max(limit, total, 1);
  barEl.innerHTML = parts
    .filter((p) => p.bytes > 0)
    .map((p) => `<i style="width:${((p.bytes / base) * 100).toFixed(2)}%;min-width:3px;background:${p.color};display:block;height:100%"></i>`)
    .join('');
  legEl.innerHTML = [
    ...parts.map((p) => `<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:9px;height:9px;border-radius:50%;background:${p.color};display:inline-block"></i>${p.label}: ${formatBytes(p.bytes)}</span>`),
    `<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:9px;height:9px;border-radius:50%;background:rgba(44,42,40,0.16);display:inline-block"></i>Frei: ${formatBytes(free)}</span>`,
  ].join('');
}

async function loadOverview() {
  let data;
  try {
    data = await api('/admin/overview');
  } catch (e) {
    toast(e.message);
    return;
  }

  $('#statToday').textContent = data.today.messages;
  $('#statTodayCost').textContent = eur(data.today.costEur);
  $('#statMonth').textContent = eur(data.month.costEur);
  const pct = data.month.budgetEur > 0 ? Math.min(100, (data.month.costEur / data.month.budgetEur) * 100) : 0;
  const bar = $('#budgetBar');
  bar.style.width = pct + '%';
  bar.classList.toggle('over', pct >= 100);
  $('#statBudget').textContent = data.month.budgetEur > 0
    ? `${Math.round(pct)} % von ${eur(data.month.budgetEur)} · ${data.month.messages} Fragen`
    : `${data.month.messages} Fragen im Monat`;

  $('#statModel').textContent = data.provider.kind === 'mock' ? 'Übungsmodus' : data.provider.model;
  const fallbackNote = data.provider.fallback ? ` · Ausweich: ${data.provider.fallback}` : '';
  $('#statStorage').textContent = `Speicher: ${data.storage || '?'} · ${data.provider.configured ? 'Key vorhanden' : 'kein Key'}${fallbackNote}`;
  if (data.storage === 'memory') {
    $('#statStorage').innerHTML = '<span style="color:var(--danger)">Warnung: kein dauerhafter Speicher – Daten gehen beim Neustart verloren.</span>';
  }
  renderStorageGauge(data.storageStats);
  $('#overviewSub').textContent = `Stand ${new Date().toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })}`;

  const kill = $('#killBar');
  kill.classList.toggle('on', data.killSwitch);
  $('#killTitle').textContent = data.killSwitch ? 'Chat ist pausiert' : 'Chat ist aktiv';
  $('#killSub').textContent = data.killSwitch ? 'Kinder sehen: „Der Assistent macht gerade Pause.“' : 'Kinder können Fragen stellen.';
  $('#killToggle').textContent = data.killSwitch ? 'Pause beenden' : 'Pause einschalten';

  $('#childUsage').innerHTML = data.perChild
    .map(
      (c) => `<tr>
        <td><strong>${esc(c.name)}</strong></td>
        <td>${c.messages}</td>
        <td>${c.minutes} / ${c.dailyMinutes} min</td>
        <td>${eur(c.costEur)}</td>
        <td class="muted" style="font-size:.82rem" data-overview-readalong="${esc(c.id)}">…</td>
      </tr>`
    )
    .join('') || '<tr><td colspan="5" class="muted">Noch keine Kinder angelegt.</td></tr>';

  Promise.allSettled(
    data.perChild.map(async (c) => {
      const ra = await fetchReadalongSummary(c.id);
      const cell = $(`[data-overview-readalong="${CSS.escape(c.id)}"]`);
      if (cell) cell.innerHTML = formatReadalongSummary(ra);
    })
  );

  const flagsPanel = $('#flagsPanel');
  flagsPanel.hidden = data.flags.length === 0;
  $('#flagsList').innerHTML = data.flags
    .map(
      (f) => `<div class="m row between" style="border-bottom:1px solid var(--line);padding:8px 0">
        <span><span class="badge warn">${esc(f.status)}</span> ${when(f.ts)}</span>
        <button class="btn small ghost" data-open-chat="${esc(f.conversationId)}">Chat öffnen</button>
      </div>`
    )
    .join('');

  $('#recentChats').innerHTML = data.recent
    .map(
      (c) => `<tr class="clickable" data-open-chat="${esc(c.id)}">
        <td><strong>${esc(c.title)}</strong>${c.hidden ? ' <span class="badge">entfernt</span>' : ''}</td>
        <td>${esc(c.childName)}</td>
        <td>${c.count}</td>
        <td class="muted" style="font-size:.8rem;white-space:nowrap">${
          c.tokens && (c.tokens.input || c.tokens.output)
            ? `${c.tokens.input.toLocaleString('de-AT')} rein<br>${c.tokens.output.toLocaleString('de-AT')} raus${
                c.tokens.cached ? `<br><span style="opacity:.75">${c.tokens.cached.toLocaleString('de-AT')} Cache</span>` : ''
              }`
            : '–'
        }</td>
        <td>${when(c.updatedAt)}</td>
      </tr>`
    )
    .join('') || '<tr><td colspan="5" class="muted">Noch keine Chats.</td></tr>';

  $('#footNote').textContent = `${data.storage || '?'} · ${data.provider.kind}`;
}

$('#killToggle').addEventListener('click', async () => {
  const isOn = $('#killBar').classList.contains('on');
  try {
    await api('/admin/settings', { method: 'PUT', body: JSON.stringify({ killSwitch: !isOn }) });
    toast(!isOn ? 'Chat pausiert.' : 'Chat wieder aktiv.');
    loadOverview();
  } catch (e) {
    toast(e.message);
  }
});

document.addEventListener('click', (e) => {
  const open = e.target.closest('[data-open-chat]');
  if (!open) return;
  $$('.nav-item[data-view]').forEach((b) => b.classList.remove('active'));
  $('.nav-item[data-view="chats"]').classList.add('active');
  for (const view of ['overview', 'chats', 'log', 'children', 'settings']) $(`#view-${view}`).hidden = view !== 'chats';
  openChat(open.dataset.openChat);
});

/* -------------------------------- chats ------------------------------ */

let chatRequestSeq = 0;

async function loadChats() {
  const seq = ++chatRequestSeq;
  const childId = $('#filterChild')?.value || '';
  const from = $('#filterDate')?.value || '';
  try {
    const data = await api(`/admin/conversations?childId=${encodeURIComponent(childId)}&from=${encodeURIComponent(from)}`);
    if (seq !== chatRequestSeq) return; // a newer request wins
    const select = $('#filterChild');
    if (select.options.length <= 1) {
      for (const c of data.children) select.append(new Option(c.name, c.id));
    }
    const info = $('#chatFilterInfo');
    if (info) {
      const childName = data.children.find((c) => c.id === childId)?.name;
      info.textContent = childName
        ? `${data.conversations.length} Chat(s) von ${childName}`
        : `${data.conversations.length} Chat(s) · alle Kinder`;
    }

    $('#chatsTable').innerHTML = data.conversations
      .map(
        (c) => `<tr class="clickable" data-open-chat="${esc(c.id)}">
          <td><strong>${esc(c.title)}</strong>${c.flagged ? ' <span class="badge warn">Hinweis</span>' : ''}${c.hidden ? ' <span class="badge">vom Kind entfernt</span>' : ''}</td>
          <td>${esc(c.childName)}</td>
          <td>${c.count}</td>
          <td class="muted" style="font-size:.8rem;white-space:nowrap">${
            c.tokens && c.tokens.total
              ? `${c.tokens.input.toLocaleString('de-AT')} rein<br>${c.tokens.output.toLocaleString('de-AT')} raus${
                  c.tokens.cached ? `<br><span style="opacity:.75">${c.tokens.cached.toLocaleString('de-AT')} Cache</span>` : ''
                }`
              : '–'
          }</td>
          <td>${when(c.updatedAt)}</td>
        </tr>`
      )
      .join('') || '<tr><td colspan="5" class="muted">Keine Chats gefunden.</td></tr>';
  } catch (e) {
    toast(e.message);
  }
}

$('#filterApply').addEventListener('click', loadChats);
$('#filterChild').addEventListener('change', loadChats);
$('#filterDate').addEventListener('change', loadChats);

async function openChat(id) {
  try {
    const data = await api(`/admin/conversations/${id}`);
    state.currentChat = data.conversation;
    $('#chatDetail').hidden = false;
    $('#chatDetailTitle').textContent =
      `${data.conversation.title} · ${data.childName}` +
      (data.conversation.hiddenAt ? ' · vom Kind entfernt' : '');
    $('#chatMessages').innerHTML = data.conversation.messages
      .map((m) => {
        const meta = m.role === 'assistant'
          ? `<div class="src">${m.model ? esc(m.model) : ''} · ${when(m.ts)}${
              m.tokens ? ` · ${m.tokens.input} in (${m.tokens.cached} cache) / ${m.tokens.output} out` : ''
            }${m.cost ? ` · ${eur(m.cost.eur)}` : ''}${m.status && m.status !== 'ok' ? ` · <span class="badge warn">${esc(m.status)}</span>` : ''}</div>`
          : `<div class="src">${when(m.ts)}${m.images?.length ? ' · ' + m.images.map((i) => esc(i.name)).join(', ') : ''}</div>`;
        return `<div class="m ${m.role === 'user' ? 'user' : ''}">${renderMarkdown(m.text)}${meta}</div>`;
      })
      .join('');
    $('#chatDetail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (e) {
    toast(e.message);
  }
}

$('#closeChat').addEventListener('click', () => {
  $('#chatDetail').hidden = true;
  state.currentChat = null;
});

$('#deleteChat').addEventListener('click', async () => {
  if (!state.currentChat) return;
  if (!confirm('Diesen Chat endgültig löschen?')) return;
  try {
    await api(`/admin/conversations/${state.currentChat.id}`, { method: 'DELETE' });
    $('#chatDetail').hidden = true;
    toast('Chat gelöscht.');
    loadChats();
    loadOverview();
  } catch (e) {
    toast(e.message);
  }
});


/* ------------------------------- log --------------------------------- */

async function loadLog() {
  const childId = $('#logChild').value || '';
  const from = $('#logFrom').value || '';
  const q = $('#logQuery').value.trim();
  try {
    const data = await api(
      `/admin/log?childId=${encodeURIComponent(childId)}&from=${encodeURIComponent(from)}&q=${encodeURIComponent(q)}`
    );
    const select = $('#logChild');
    if (select.options.length <= 1) {
      for (const c of data.children) select.append(new Option(c.name, c.id));
    }
    $('#logTable').innerHTML =
      data.entries
        .map(
          (e) => `<tr class="clickable" data-open-chat="${esc(e.conversationId)}">
            <td style="white-space:nowrap">${when(e.ts)}</td>
            <td>${esc(e.childName)}</td>
            <td>${esc(e.text).slice(0, 180)}${e.hidden ? ' <span class="badge">entfernt</span>' : ''}${e.flagged ? ' <span class="badge warn">Hinweis</span>' : ''}${e.images ? ` <span class="badge">${e.images} Bild</span>` : ''}</td>
            <td class="muted" style="font-size:.8rem;white-space:nowrap">
              ${
                e.tokens
                  ? `${e.tokens.input.toLocaleString('de-AT')} rein / ${e.tokens.output.toLocaleString('de-AT')} raus` +
                    (e.tokens.cached ? `<br><span style="opacity:.75">${e.tokens.cached.toLocaleString('de-AT')} aus Cache</span>` : '') +
                    (e.costEur ? `<br>${eurFine(e.costEur)}` : '')
                  : '–'
              }
            </td>
            <td class="muted" style="font-size:.85rem">${esc(e.answerPreview).slice(0, 100)}</td>
            <td class="muted" style="font-size:.85rem">${esc(e.conversationTitle)}</td>
          </tr>`
        )
        .join('') || '<tr><td colspan="6" class="muted">Keine Fragen gefunden.</td></tr>';
    $('#logCount').textContent = `${data.entries.length} von ${data.total} Fragen angezeigt`;
  } catch (e) {
    toast(e.message);
  }
}

$('#logApply').addEventListener('click', loadLog);
$('#logQuery').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loadLog();
});
$('#logCsv').addEventListener('click', () => {
  const params = new URLSearchParams({
    childId: $('#logChild').value || '',
    from: $('#logFrom').value || '',
    q: $('#logQuery').value.trim(),
  });
  window.location.href = `/api/admin/log.csv?${params.toString()}`;
});

/* ------------------------------- children ---------------------------- */

async function loadChildren() {
  let data;
  try {
    data = await api('/admin/children');
  } catch (e) {
    toast(e.message);
    return;
  }
  state.children = data.children || [];
  const host = $('#childrenList');
  const scanSel = $('#adminScanChildSelect');
  if (scanSel) {
    const prev = scanSel.value;
    scanSel.innerHTML = data.children.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    if (prev && data.children.some((c) => c.id === prev)) scanSel.value = prev;
  }
  if (!state.children.length) {
    host.innerHTML = '<div class="panel muted">Noch keine Kinder angelegt.</div>';
    return;
  }
  host.innerHTML = state.children
    .map((d) => `<div class="panel" data-child="${esc(d.id)}">
        <div class="row between" style="margin-bottom:12px">
          <h2 style="margin:0">${AVATARS[d.avatar] || '🦊'} ${esc(d.name)}</h2>
          <button class="btn small danger" data-del-child="${esc(d.id)}">Entfernen</button>
        </div>
        <div class="grid2">
          <label class="field"><span>Name</span><input type="text" data-f="name" value="${esc(d.name)}" /></label>
          <label class="field"><span>Avatar</span>
            <select data-f="avatar">${Object.entries(AVATARS)
              .map(([k, v]) => `<option value="${k}" ${d.avatar === k ? 'selected' : ''}>${v} ${k}</option>`)
              .join('')}</select>
          </label>
          <label class="field"><span>Altersgruppe</span>
            <select data-f="ageBand">${['5-7', '8-10', '11-13', '14+']
              .map((a) => `<option ${d.ageBand === a ? 'selected' : ''}>${a}</option>`)
              .join('')}</select>
          </label>
          <label class="field"><span>Leseniveau</span>
            <select data-f="readingLevel">
              <option value="early" ${d.readingLevel === 'early' ? 'selected' : ''}>Liest noch nicht sicher</option>
              <option value="normal" ${d.readingLevel !== 'early' ? 'selected' : ''}>Normal</option>
            </select>
          </label>
          <label class="field"><span>Minuten pro Tag</span><input type="number" data-f="dailyMinutes" min="5" max="240" value="${d.dailyMinutes}" /></label>
          <label class="field"><span>Passwort / PIN</span>
            <input type="text" data-f="password" maxlength="40" value="${esc(d.password || '')}" placeholder="leer = kein Passwort" autocomplete="off" />
            <small class="muted" style="font-size:.72rem">Wird im Klartext gespeichert, damit du es nachlesen kannst.</small>
          </label>
        </div>
        <div class="row" style="margin-top:12px">
          <label class="switch"><input type="checkbox" data-f="ttsEnabled" ${d.ttsEnabled !== false ? 'checked' : ''} /> Vorlesen erlaubt</label>
          <label class="switch"><input type="checkbox" data-f="active" ${d.active !== false ? 'checked' : ''} /> Profil aktiv</label>
        </div>
        <div class="muted" data-readalong-summary="${esc(d.id)}" style="font-size:.85rem;margin-top:10px">📖 Lesetrainer: wird geladen …</div>
        <div class="row" style="margin-top:14px">
          <button class="btn small" data-save-child="${esc(d.id)}">Speichern</button>
          <button class="btn small ghost" data-gen-pin="${esc(d.id)}">PIN vorschlagen</button>
        </div>
      </div>`)
    .join('');

  Promise.allSettled(
    state.children.map(async (d) => {
      const ra = await fetchReadalongSummary(d.id);
      const el = host.querySelector(`[data-readalong-summary="${CSS.escape(d.id)}"]`);
      if (el) el.innerHTML = formatReadalongSummary(ra);
    })
  );
}

document.addEventListener('click', async (e) => {
  const save = e.target.closest('[data-save-child]');
  if (save) {
    const panel = save.closest('[data-child]');
    const id = save.dataset.saveChild;
    const value = (name) => panel.querySelector(`[data-f="${name}"]`)?.value;
    const checked = (name) => panel.querySelector(`[data-f="${name}"]`)?.checked;
    try {
      await api(`/admin/child/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: value('name'),
          avatar: value('avatar'),
          ageBand: value('ageBand'),
          readingLevel: value('readingLevel'),
          dailyMinutes: Number(value('dailyMinutes')),
          ttsEnabled: checked('ttsEnabled'),
          active: checked('active'),
          password: value('password') || '',
        }),
      });
      toast('Gespeichert.');
      loadChildren();
    } catch (err) {
      toast(err.message);
    }
  }

  const pin = e.target.closest('[data-gen-pin]');
  if (pin) {
    const panel = pin.closest('[data-child]');
    const field = panel.querySelector('[data-f="password"]');
    if (field) {
      field.value = String(Math.floor(1000 + Math.random() * 9000));
      toast('PIN vorgeschlagen – noch speichern.');
    }
  }

  const del = e.target.closest('[data-del-child]');
  if (del) {
    if (!confirm('Kind und alle zugehörigen Chats wirklich löschen?')) return;
    try {
      await api(`/admin/child/${del.dataset.delChild}`, { method: 'DELETE' });
      toast('Gelöscht.');
      loadChildren();
      loadOverview();
    } catch (err) {
      toast(err.message);
    }
  }
});

$('#addChildForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  try {
    await api('/admin/child', {
      method: 'POST',
      body: JSON.stringify(Object.fromEntries(form)),
    });
    toast('Kind angelegt.');
    e.target.reset();
    loadChildren();
    loadOverview();
  } catch (err) {
    toast(err.message);
  }
});

/* ------------------------------- settings ---------------------------- */

const PROVIDER_ORDER = ['deepseek', 'gemini', 'openai', 'local', 'mock'];

function providerLabel(settings, kind) {
  if (kind === 'mock') return 'Übungsmodus (ohne Key)';
  return settings.providers?.[kind]?.label || kind;
}

function providerCard(kind, p) {
  const hint = p.keyHint ? ` (${esc(p.keyHint)})` : '';
  const badge = p.keyFromEnv
    ? `<span class="badge ok">Key aus Umgebungsvariable${hint}</span>`
    : p.hasKey
      ? `<span class="badge ok">Key gespeichert${hint}</span>`
      : '<span class="badge warn">Kein Key</span>';
  return `<div class="panel" data-provider="${kind}">
    <div class="row between" style="margin-bottom:6px">
      <h2 style="margin:0">${esc(p.label)}</h2>
      <div class="row" style="gap:6px">
        <button class="btn small ghost" type="button" data-check-provider="${kind}">🔍 Check</button>
        ${badge}
      </div>
    </div>
    <p class="muted" style="font-size:.82rem;margin-top:0">${esc(p.note || '')}</p>
    <div class="grid2">
      <label class="field"><span>Modell</span>
        <select data-p="model">
          ${(p.models || [])
            .map((m) => `<option value="${esc(m)}" ${p.model === m ? 'selected' : ''}>${esc(m)}</option>`)
            .join('')}
          <option value="__custom" ${(p.models || []).includes(p.model) ? '' : 'selected'}>Andere Modell-ID …</option>
        </select>
        <input type="text" data-p="modelCustom" placeholder="eigene Modell-ID"
          value="${(p.models || []).includes(p.model) ? '' : esc(p.model)}"
          ${(p.models || []).includes(p.model) ? 'hidden' : ''} style="margin-top:6px" />
      </label>
      <label class="field"><span>API-Key</span>
        <input type="password" data-p="apiKey" placeholder="leer lassen = unverändert" autocomplete="off" />
      </label>
      <label class="field"><span>Basis-URL</span><input data-p="baseUrl" value="${esc(p.baseUrl)}" /></label>
      <label class="field"><span>Preis Input (USD / 1M)</span><input type="number" step="0.001" min="0" data-p="priceIn" value="${p.prices.inputPerM}" /></label>
      <label class="field"><span>Preis Cache-Input</span><input type="number" step="0.001" min="0" data-p="priceCached" value="${p.prices.cachedPerM}" /></label>
      <label class="field"><span>Preis Output</span><input type="number" step="0.001" min="0" data-p="priceOut" value="${p.prices.outputPerM}" /></label>
    </div>
    <p class="muted" style="font-size:.78rem;margin:8px 0 0">
      Preise oben gelten für eigene/unbekannte Modelle. Für Modelle aus der eingebauten Preisliste
      (z. B. gemini-2.5-flash) wird der hinterlegte Richtpreis verwendet.
    </p>
    <div class="row" style="margin-top:10px">
      <label class="switch"><input type="checkbox" data-p="vision" ${p.vision ? 'checked' : ''} /> Modell kann Bilder lesen</label>
      <span class="badge">${esc((p.envKeys || []).join(' / '))}</span>
    </div>
    <div class="muted" data-check-status="${kind}" style="font-size:.82rem;margin-top:6px"></div>
    <p class="muted" style="font-size:.78rem;margin:8px 0 0">
      Vorbelegung aus dem Modellkatalog. Nur einschalten, wenn das gewählte Modell Bilder wirklich versteht
      (Gemini, GPT-4o/GPT-4.1) – sonst schlägt der Foto-Upload mit einem Anbieterfehler fehl.
      Bei DeepSeek und den meisten lokalen Modellen: aus.
    </p>
  </div>`;
}


function renderAgePrompts(settings) {
  const host = $('#agePrompts');
  if (!host) return;
  host.innerHTML = (settings.ageBands || [])
    .map(
      (band) => `<div class="panel" style="box-shadow:none;margin-top:12px" data-age-band="${esc(band)}">
        <div class="row between" style="margin-bottom:8px">
          <h3 style="margin:0">Alter ${esc(band)}</h3>
          <button class="btn small ghost" data-reset-age="${esc(band)}">Vorschlag einsetzen</button>
        </div>
        <textarea data-age-text="${esc(band)}" rows="7">${esc(settings.agePrompts?.[band] || '')}</textarea>
      </div>`
    )
    .join('');

  for (const button of $$('[data-reset-age]')) {
    button.addEventListener('click', () => {
      const band = button.dataset.resetAge;
      const area = $(`[data-age-text="${band}"]`);
      const suggestion = settings.ageDefaults?.[band];
      if (area && suggestion) {
        area.value = suggestion;
        toast(`Vorschlag für ${band} eingesetzt – noch speichern.`);
      }
    });
  }
}

async function loadSettings() {
  let data;
  try {
    data = await api('/admin/settings');
  } catch {
    return;
  }
  const s = data.settings;
  state.settings = s;

  $('#primaryKind').innerHTML = PROVIDER_ORDER.map(
    (k) => `<option value="${k}" ${s.primary === k ? 'selected' : ''}>${esc(providerLabel(s, k))}</option>`
  ).join('');

  $('#fallbackKind').innerHTML =
    '<option value="">Kein Ausweichmodell</option>' +
    PROVIDER_ORDER
      .map((k) => `<option value="${k}" ${s.fallback === k ? 'selected' : ''}>${esc(providerLabel(s, k))}</option>`)
      .join('');

  $('#providerCards').innerHTML = Object.entries(s.providers)
    .map(([kind, p]) => providerCard(kind, p))
    .join('');

  for (const select of $$('[data-p="model"]')) {
    select.addEventListener('change', () => {
      const card = select.closest('[data-provider]');
      const custom = card.querySelector('[data-p="modelCustom"]');
      if (custom) custom.hidden = select.value !== '__custom';
    });
  }

  for (const btn of $$('[data-check-provider]')) {
    btn.addEventListener('click', async () => {
      const kind = btn.dataset.checkProvider;
      const card = btn.closest('[data-provider]');
      const q = (name) => card.querySelector(`[data-p="${name}"]`);
      const statusEl = card.querySelector(`[data-check-status="${kind}"]`);
      const modelSelect = q('model');
      const model = modelSelect.value === '__custom' ? q('modelCustom').value.trim() : modelSelect.value;
      const apiKey = q('apiKey').value.trim();
      const baseUrl = q('baseUrl').value.trim();

      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = '⏳ Prüfe…';
      statusEl.textContent = 'Teste Verbindung und Bild-Unterstützung…';

      try {
        const res = await api('/admin/provider/check', {
          method: 'POST',
          body: JSON.stringify({ kind, model, apiKey, baseUrl }),
        });
        const visionBox = q('vision');
        if (visionBox) visionBox.checked = Boolean(res.vision);

        if (!res.connected) {
          statusEl.textContent = `❌ Nicht verbunden: ${res.error || 'Unbekannter Fehler'}`;
        } else if (res.vision) {
          statusEl.textContent = `✅ Verbunden (${res.model}) · 🖼️ Bilder möglich — Haken gesetzt!`;
        } else {
          statusEl.textContent = `✅ Verbunden (${res.model}) · 📝 Nur Text (keine Bilder) — Haken entfernt.`;
        }
      } catch (e) {
        statusEl.textContent = `❌ Prüfung fehlgeschlagen: ${e.message}`;
      } finally {
        btn.disabled = false;
        btn.textContent = orig;
      }
    });
  }

  $('#routingNote').textContent =
    'Das Hauptmodell antwortet. Ist es nicht erreichbar oder fehlt der Key, springt automatisch das Ausweichmodell ein – aber nur, solange noch kein Text angezeigt wurde.';

  $('#setPrompt').value = s.systemPrompt || '';
  renderAgePrompts(s);
  $('#setBudget').value = s.monthlyBudgetEur;
  $('#setMaxTokens').value = s.maxTokens;
  $('#setRetention').value = s.retentionDays;
  $('#setFx').value = s.fxRate;
  if ($('#setGoogleSearch')) $('#setGoogleSearch').checked = Boolean(s.googleSearchEnabled);
  if ($('#setWatchEnabled')) $('#setWatchEnabled').checked = Boolean(s.watchEnabled);
  if ($('#setWatchToken')) $('#setWatchToken').value = s.watchToken || '';
  if ($('#watchApiUrl')) $('#watchApiUrl').textContent = `${location.origin}/api/watch/ask`;
  updateWatchShortcutFields(s.watchToken || '');
  if ($('#setWatchChild')) {
    if (!state.children?.length) {
      try {
        const c = await api('/admin/children');
        state.children = c.children || [];
      } catch {}
    }
    const kids = state.children || [];
    $('#setWatchChild').innerHTML =
      kids
        .map((c) => `<option value="${esc(c.id)}" ${c.id === s.watchChildId ? 'selected' : ''}>${esc(c.name)}</option>`)
        .join('') || '<option value="">Kein Kindprofil</option>';
  }
  const envPassword = Boolean(s.adminPasswordFromEnv);
  $('#changePw').disabled = envPassword;
  $('#pwCurrent').disabled = envPassword;
  $('#pwNext').disabled = envPassword;
  $('#pwNote').textContent = envPassword
    ? 'Das Passwort ist in Netlify als ADMIN_PASSWORD hinterlegt. Änderungen sind nur dort möglich.'
    : '';
}

function buildWatchShortcutPrompt(shortUrl) {
  const target = shortUrl || `${location.origin}/api/watch/q/DEIN_TOKEN?q=`;
  return [
    'Erstelle einen Apple-Kurzbefehl mit dem Namen „Frag Kiki“ und aktiviere „Auf Apple Watch anzeigen“.',
    'Führe genau diese Aktionen in dieser Reihenfolge aus:',
    '1. Text diktieren (Sprache: Deutsch, Stoppen: Nach Pause).',
    '2. URL codieren (Modus: Codieren, Eingabe: Diktierter Text).',
    `3. Text: ${target} (ohne Zeilenumbruch).`,
    '4. Inhalte von URL abrufen (Methode: GET, URL: Text direkt gefolgt von URL-codierter Text, keine Header, kein JSON-Body).',
    '5. Ergebnis anzeigen (Inhalt: Inhalte von URL).',
    '6. Text vorlesen (Text: Inhalte von URL, Sprache: Deutsch, Warten bis beendet: Ein).',
  ].join('\n');
}

function updateWatchShortcutFields(token) {
  const shortUrl = token ? `${location.origin}/api/watch/q/${token}?q=` : '';
  if ($('#watchShortUrl')) $('#watchShortUrl').value = shortUrl;
  if ($('#watchShortcutPrompt')) $('#watchShortcutPrompt').value = buildWatchShortcutPrompt(shortUrl);
}

function collectSettingsPayload() {
  const providers = {};
  for (const card of $$('[data-provider]')) {
    const kind = card.dataset.provider;
    const q = (name) => card.querySelector(`[data-p="${name}"]`);
    const modelSelect = q('model');
    const model = modelSelect.value === '__custom'
      ? q('modelCustom').value.trim()
      : modelSelect.value;

    providers[kind] = {
      model,
      baseUrl: q('baseUrl').value.trim(),
      vision: q('vision').checked,
      prices: {
        inputPerM: Number(q('priceIn').value),
        cachedPerM: Number(q('priceCached').value),
        outputPerM: Number(q('priceOut').value),
      },
    };
    const key = q('apiKey').value.trim();
    if (key) providers[kind].apiKey = key;
  }

  const agePrompts = {};
  for (const area of $$('[data-age-text]')) {
    agePrompts[area.dataset.ageText] = area.value;
  }

  return {
    primary: $('#primaryKind').value,
    fallback: $('#fallbackKind').value,
    providers,
    agePrompts,
    systemPrompt: $('#setPrompt').value,
    monthlyBudgetEur: Number($('#setBudget').value),
    maxTokens: Number($('#setMaxTokens').value),
    retentionDays: Number($('#setRetention').value),
    fxRate: Number($('#setFx').value),
    googleSearchEnabled: Boolean($('#setGoogleSearch')?.checked),
    watchEnabled: Boolean($('#setWatchEnabled')?.checked),
    watchChildId: $('#setWatchChild')?.value || '',
  };
}

$('#watchToggleToken')?.addEventListener('click', () => {
  const inp = $('#setWatchToken');
  if (!inp) return;
  inp.type = inp.type === 'password' ? 'text' : 'password';
});

$('#watchCopyToken')?.addEventListener('click', async () => {
  const tok = $('#setWatchToken')?.value || '';
  if (!tok) return toast('Erst ein Token erzeugen.');
  try {
    await navigator.clipboard.writeText(tok);
    toast('Watch-Token kopiert.');
  } catch {
    $('#setWatchToken').type = 'text';
    $('#setWatchToken').select();
    toast('Token markiert – bitte manuell kopieren.');
  }
});

$('#watchCopyUrl')?.addEventListener('click', async () => {
  const url = $('#watchShortUrl')?.value || '';
  if (!url) return toast('Erst ein Token erzeugen.');
  try {
    await navigator.clipboard.writeText(url);
    toast('Kurzbefehl-URL kopiert.');
  } catch {
    $('#watchShortUrl').select();
    toast('URL markiert – bitte manuell kopieren.');
  }
});

$('#watchCopyPrompt')?.addEventListener('click', async () => {
  const text = $('#watchShortcutPrompt')?.value || '';
  if (!text) return toast('Kein Prompt vorhanden.');
  try {
    await navigator.clipboard.writeText(text);
    toast('Prompt für Kurzbefehle kopiert.');
  } catch {
    $('#watchShortcutPrompt').select();
    toast('Prompt markiert – bitte manuell kopieren.');
  }
});

$('#watchGenToken')?.addEventListener('click', async () => {
  const statusEl = $('#watchStatus');
  try {
    const res = await api('/admin/watch-token', { method: 'POST' });
    if ($('#setWatchToken')) {
      $('#setWatchToken').value = res.watchToken;
      $('#setWatchToken').type = 'text';
    }
    updateWatchShortcutFields(res.watchToken);
    if (statusEl) statusEl.textContent = '✅ Neues Token gespeichert – jetzt noch Zugang aktivieren & speichern.';
    toast('Neues Watch-Token erzeugt.');
  } catch (e) {
    if (statusEl) statusEl.textContent = `❌ ${e.message}`;
  }
});

$('#watchTestBtn')?.addEventListener('click', async () => {
  const statusEl = $('#watchStatus');
  const tok = $('#setWatchToken')?.value || '';
  if (!tok) {
    if (statusEl) statusEl.textContent = '⚠️ Bitte erst ein Token erzeugen.';
    return;
  }
  if (statusEl) statusEl.textContent = 'Teste Watch-API…';
  try {
    const res = await fetch('/api/watch/ask', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${tok}`,
      },
      body: JSON.stringify({ question: 'Warum ist der Himmel blau?' }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    if (statusEl) statusEl.textContent = `✅ „${data.answer}“`;
  } catch (e) {
    if (statusEl) statusEl.textContent = `❌ ${e.message}`;
  }
});

$('#saveSettings').addEventListener('click', async () => {
  try {
    await api('/admin/settings', { method: 'PUT', body: JSON.stringify(collectSettingsPayload()) });
    toast('Einstellungen gespeichert.');
    loadSettings();
    loadOverview();
  } catch (e) {
    toast(e.message);
  }
});


/* --------------------- model / price refresh ------------------------ */

function providerLabelFor(kind) {
  return state.settings?.providers?.[kind]?.label || kind;
}

function renderRefresh(data) {
  const host = $('#refreshResult');
  if (!data.results.length) {
    host.innerHTML =
      '<p class="muted" style="margin:12px 0 0">Kein Anbieter mit Key gefunden. Bitte zuerst den Key speichern, dann erneut prüfen.</p>';
    return;
  }

  const blocks = data.results.map((r) => {
    if (!r.ok) {
      const priceLink = state.settings?.providers?.[r.kind]?.pricingUrl;
      return `<div class="panel" style="margin-top:14px">
        <h3 style="margin-top:0">${esc(providerLabelFor(r.kind))}</h3>
        <p class="muted" style="margin:0 0 8px">${esc(r.error)}</p>
        ${priceLink ? `<a href="${esc(priceLink)}" target="_blank" rel="noopener">Preisliste öffnen ↗</a>` : ''}
      </div>`;
    }

    const rows = r.items
      .map((i) => {
        const price = i.storedPrice || i.price;
        const source = i.storedPrice ? 'eigener Preis' : i.price ? 'Katalog' : 'unbekannt';
        return `<tr data-model-row data-model="${esc(i.id)}">
          <td><code>${esc(i.id)}</code><br><span class="badge">${i.known ? 'bekannt' : 'neu'}</span></td>
          <td><input type="number" step="0.001" min="0" style="width:88px" data-price="in" value="${price ? price.inputPerM : ''}" placeholder="–" /></td>
          <td><input type="number" step="0.001" min="0" style="width:88px" data-price="cache" value="${price ? price.cachedPerM : ''}" placeholder="–" /></td>
          <td><input type="number" step="0.001" min="0" style="width:88px" data-price="out" value="${price ? price.outputPerM : ''}" placeholder="–" /></td>
          <td class="muted" style="font-size:.78rem">${source}</td>
        </tr>`;
      })
      .join('');

    return `<div class="panel" style="margin-top:14px" data-refresh-kind="${esc(r.kind)}">
      <div class="row between" style="margin-bottom:10px">
        <h3 style="margin:0">${esc(providerLabelFor(r.kind))} <span class="badge">${r.count} Modelle</span></h3>
        <div class="row">
          ${r.pricingUrl ? `<a class="btn small ghost" href="${esc(r.pricingUrl)}" target="_blank" rel="noopener">Preisliste ↗</a>` : ''}
          <button class="btn small" data-save-prices>Preise speichern</button>
        </div>
      </div>
      <table>
        <thead><tr><th>Modell</th><th>Input</th><th>Cache</th><th>Output</th><th>Quelle</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  });

  host.innerHTML =
    blocks.join('') +
    '<p class="muted" style="font-size:.78rem">Preise in USD je 1 Mio. Tokens. Anbieter haben keine Preis-API – die Modellliste wird live geholt, die Preise trägst du einmal aus der Preisliste ein. Sie gelten dann für alle Antworten dieses Modells.</p>';
}

document.addEventListener('click', async (e) => {
  const button = e.target.closest('[data-save-prices]');
  if (!button) return;
  const card = button.closest('[data-refresh-kind]');
  const kind = card.dataset.refreshKind;
  const modelPrices = {};

  for (const row of card.querySelectorAll('[data-model-row]')) {
    const value = (field) => row.querySelector(`[data-price="${field}"]`)?.value ?? '';
    if (value('in') === '' && value('cache') === '' && value('out') === '') continue;
    modelPrices[row.dataset.model] = {
      inputPerM: Number(value('in') || 0),
      cachedPerM: Number(value('cache') || 0),
      outputPerM: Number(value('out') || 0),
    };
  }

  try {
    await api('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ providers: { [kind]: { modelPrices } } }),
    });
    toast('Preise gespeichert.');
    await loadSettings();
  } catch (err) {
    toast(err.message);
  }
});

$('#refreshModels').addEventListener('click', async () => {
  const button = $('#refreshModels');
  const original = button.textContent;
  button.disabled = true;
  button.textContent = 'Prüfe …';
  try {
    await api('/admin/settings', { method: 'PUT', body: JSON.stringify(collectSettingsPayload()) });
    const data = await api('/admin/models/refresh', { method: 'POST', body: '{}' });
    renderRefresh(data);
    const ok = data.results.filter((r) => r.ok).length;
    toast(`${ok} Anbieter geprüft.`);
    await loadSettings();
  } catch (e) {
    toast(e.message);
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
});

$('#exportBtn').addEventListener('click', () => {
  window.location.href = '/api/admin/export';
});

$('#changePw').addEventListener('click', async () => {
  try {
    const res = await api('/admin/password', {
      method: 'POST',
      body: JSON.stringify({ current: $('#pwCurrent').value, next: $('#pwNext').value }),
    });
    toast('Passwort geändert.');
    $('#pwCurrent').value = '';
    $('#pwNext').value = '';
    if (res.note) $('#pwNote').textContent = res.note;
  } catch (e) {
    toast(e.message);
  }
});

/* ---------------- Eltern-Scan für Lernkarten ---------------- */
let adminScannedItems = [];

async function compressAdminImage(file) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  const img = bitmap || await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = URL.createObjectURL(file);
  });
  const max = 1200;
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

$('#adminScanBtn')?.addEventListener('click', () => $('#adminScanInput').click());
$('#adminScanInput')?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  $('#adminScanStatus').textContent = '⏳ Foto wird analysiert…';
  $('#adminScanDownloadCsv').hidden = true;
  $('#adminScanSaveLocal').hidden = true;
  try {
    const image = await compressAdminImage(file);
    const res = await api('/flashcards/scan', {
      method: 'POST',
      body: JSON.stringify({ image }),
    });
    adminScannedItems = res.items || [];
    if (!adminScannedItems.length) {
      $('#adminScanStatus').textContent = 'Keine Vokabeln auf dem Bild erkannt.';
      return;
    }
    $('#adminScanStatus').textContent = `✅ ${adminScannedItems.length} Vokabeln erkannt (${adminScannedItems.map((x) => `${x.de} = ${x.en}`).slice(0, 4).join(', ')}${adminScannedItems.length > 4 ? ' …' : ''}).`;
    $('#adminScanDownloadCsv').hidden = false;
    $('#adminScanSaveLocal').hidden = false;
  } catch (err) {
    $('#adminScanStatus').textContent = err.message;
  }
});

$('#adminScanDownloadCsv')?.addEventListener('click', () => {
  if (!adminScannedItems.length) return;
  const gName = ($('#adminScanGroupName').value || 'Buchseite Scan').trim();
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = ['group;de;en;example_de;example_en;box;correct_count;wrong_count;next_due'];
  for (const item of adminScannedItems) {
    lines.push([esc(gName), esc(item.de), esc(item.en), esc(item.exampleDe), esc(item.exampleEn), 1, 0, 0, ''].join(';'));
  }
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `lernkarten-${gName.replace(/[^a-z0-9_-]+/gi, '_')}.csv`;
  a.click();
});

$('#adminScanSaveLocal')?.addEventListener('click', async () => {
  if (!adminScannedItems.length) return;
  const childId = $('#adminScanChildSelect')?.value || localStorage.getItem('ks_child_id') || '';
  if (!childId) return toast('Bitte zuerst ein Kinderprofil auswählen.');

  let data = { groups: [], cards: [], stats: { rounds: 0, stars: 0 } };
  try {
    const remote = await api(`/flashcards?childId=${encodeURIComponent(childId)}`);
    if (remote && Array.isArray(remote.groups)) {
      data = {
        groups: remote.groups,
        cards: Array.isArray(remote.cards) ? remote.cards : [],
        stats: remote.stats || { rounds: 0, stars: 0 },
      };
    }
  } catch {}

  const gId = 'grp_' + Math.random().toString(36).slice(2, 10);
  const gName = ($('#adminScanGroupName').value || 'Buchseite Scan').trim();
  data.groups.push({ id: gId, name: gName, kind: 'vocab', lang: 'en', emoji: '📷', examDate: '', createdAt: new Date().toISOString() });
  for (const item of adminScannedItems) {
    data.cards.push({
      id: 'card_' + Math.random().toString(36).slice(2, 10),
      groupId: gId,
      de: item.de,
      en: item.en,
      exampleDe: item.exampleDe || '',
      exampleEn: item.exampleEn || '',
      altDe: [],
      altEn: [],
      box: 1,
      correctCount: 0,
      wrongCount: 0,
      streak: 0,
      nextDue: Date.now(),
      createdAt: new Date().toISOString(),
    });
  }

  try {
    await api('/flashcards', {
      method: 'PUT',
      body: JSON.stringify({ childId, ...data }),
    });
    try { localStorage.setItem(`ks_flashcards_v1_${childId}`, JSON.stringify(data)); } catch {}
    toast(`${adminScannedItems.length} Vokabeln zentral für das Kind gespeichert! ☁️`);
  } catch (err) {
    toast(err.message);
  }
});

init();

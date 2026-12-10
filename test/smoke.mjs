import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PORT = 8799;
const BASE = `http://127.0.0.1:${PORT}`;
const dataDir = await mkdtemp(path.join(tmpdir(), 'kiki-test-'));

const server = spawn(process.execPath, ['dev-server.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    DATA_DIR: dataDir,
    PROVIDER_KIND: 'mock',
    ADMIN_PASSWORD: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stdout.on('data', (d) => process.env.VERBOSE && process.stdout.write(d));
server.stderr.on('data', (d) => process.stderr.write(d));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 60; i++) {
  try {
    const res = await fetch(`${BASE}/api/health`);
    if (res.ok) break;
  } catch {}
  await wait(150);
}

let cookie = '';
let childCookie = '';
const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok, extra });
  console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`);
}

async function req(pathname, options = {}) {
  const headers = { 'content-type': 'application/json', ...(options.headers || {}) };
  const jar = [cookie, childCookie].filter(Boolean).join('; ');
  if (jar) headers.cookie = jar;
  const res = await fetch(`${BASE}${pathname}`, { ...options, headers, redirect: 'manual' });
  const set = res.headers.getSetCookie?.() || [];
  for (const c of set) {
    if (c.startsWith('ks_admin=')) cookie = c.split(';')[0];
    if (c.startsWith('ks_child=')) childCookie = c.split(';')[0];
  }
  return res;
}

try {
  const health = await req('/api/health');
  const healthBody = await health.json();
  check('health endpoint', health.ok && healthBody.ok, `storage=${healthBody.storage}`);

  const boot1 = await (await req('/api/bootstrap')).json();
  check('fresh install requires setup', boot1.setupComplete === false);

  const setup = await req('/api/admin/setup', { method: 'POST', body: JSON.stringify({ password: 'test-passwort-123' }) });
  check('setup creates admin password', setup.status === 200 && cookie.startsWith('ks_admin='));

  const setupCookie = (setup.headers.getSetCookie?.() || []).find((c) => c.startsWith('ks_admin=')) || '';
  check('admin session defaults to 30 minutes', setupCookie.includes('Max-Age=1800'));

  const remembered = await req('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password: 'test-passwort-123', remember: true }),
  });
  const rememberCookie = (remembered.headers.getSetCookie?.() || []).find((c) => c.startsWith('ks_admin=')) || '';
  check('remember me extends the session to 8 hours', rememberCookie.includes('Max-Age=28800'));
  check('remember me keeps the session valid', (await req('/api/admin/session')).ok);

  const session = await (await req('/api/admin/session')).json();
  check('session is authenticated', session.authed === true);
  check('no env password in this setup', session.hasEnvPassword === false);
  check('stored password hash exists', session.hasStoredPassword === true);

  const boot2 = await (await req('/api/bootstrap')).json();
  const child = boot2.children?.[0];
  check('default child profile exists', Boolean(child), child?.name);

  const chatRes = await req('/api/chat', {
    method: 'POST',
    body: JSON.stringify({
      childId: child.id,
      message: 'Du hilfst beim Bauen im Kiki-Dialekt. '.repeat(8) + 'Was ist 2+2?',
      displayMessage: 'Was ist 2+2?',
    }),
  });
  const raw = await chatRes.text();
  const events = raw
    .split('\n\n')
    .filter((c) => c.startsWith('data:'))
    .map((c) => {
      try {
        return JSON.parse(c.slice(5).trim());
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  const text = events.filter((e) => e.type === 'delta').map((e) => e.text).join('');
  const done = events.find((e) => e.type === 'done');
  const meta = events.find((e) => e.type === 'meta');
  check('chat streams deltas', chatRes.ok && text.includes('Übungsmodus'), `${text.length} chars`);
  check('chat sends meta + done', Boolean(meta?.conversationId) && Boolean(done));
  check('mock usage is costed', Boolean(done?.cost?.eur !== undefined));

  const usage = await (await req(`/api/usage?childId=${child.id}`)).json();
  check(
    'usage endpoint reports remaining budget',
    usage.messages === 1 && usage.messagesLeft === usage.messagesLimit - 1 && usage.minutesLeft === usage.minutesLimit,
    `${usage.messagesLeft} Fragen / ${usage.minutesLeft} Min`
  );

  const beat1 = await (await req('/api/heartbeat', { method: 'POST', body: JSON.stringify({ childId: child.id }) })).json();
  const beat2 = await (await req('/api/heartbeat', { method: 'POST', body: JSON.stringify({ childId: child.id }) })).json();
  check('heartbeat does not count on the first or duplicate ping', beat1.minutes === 0 && beat2.minutes === 0);

  const convs = await (await req(`/api/conversations?childId=${child.id}`)).json();
  check('conversation is listed', convs.conversations.length === 1);
  const adminConvs = await (await req('/api/admin/conversations')).json();
  const firstConv = adminConvs.conversations[0];
  const filtered = await (await req(`/api/admin/conversations?childId=${child.id}`)).json();
  check(
    'admin conversation filter works server-side',
    filtered.conversations.length > 0 && filtered.conversations.every((c) => c.childId === child.id)
  );
  check(
    'admin chat list carries token totals',
    firstConv.tokens.input > 0 && firstConv.tokens.output > 0,
    `${firstConv.tokens.input} / ${firstConv.tokens.output}`
  );

  const detail = await (await req(`/api/conversations/${meta.conversationId}?childId=${child.id}`)).json();
  check(
    'conversation contains both turns',
    detail.conversation.messages.length === 2 && detail.conversation.messages[1].role === 'assistant'
  );
  check(
    'conversation stores the child prompt, not the internal preprompt',
    detail.conversation.messages[0].text === 'Was ist 2+2?'
  );

  const overview = await (await req('/api/admin/overview')).json();
  check('overview counts messages', overview.today.messages === 1, `month cost ${overview.month.costEur.toFixed(4)} €`);
  check('overview reports provider', overview.provider.kind === 'mock');
  check(
    'overview recent chats carry tokens',
    overview.recent[0]?.tokens?.input > 0 && overview.recent[0]?.tokens?.output > 0,
    `${overview.recent[0]?.tokens?.input} / ${overview.recent[0]?.tokens?.output}`
  );

  const pause = await req('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ killSwitch: true }) });
  check('admin can pause chat', pause.ok);

  const blocked = await req('/api/chat', { method: 'POST', body: JSON.stringify({ childId: child.id, message: 'Hallo' }) });
  check('chat is blocked while paused', blocked.status === 423);

  await req('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ killSwitch: false }) });

  const settings = await (await req('/api/admin/settings')).json();
  check('settings contain per-provider price book', settings.settings.providers.deepseek.prices.outputPerM > 0);

  // A second question in the same conversation: the log must show both.
  const followUp = await req('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ childId: child.id, conversationId: meta.conversationId, message: 'Und was ist 3+3?' }),
  });
  await followUp.text();
  const log2 = await (await req('/api/admin/log')).json();
  check('log lists every question, not just the first', log2.entries.length === 2, `${log2.entries.length} Einträge`);
  check('log contains the follow-up question', log2.entries.some((e) => e.text.includes('3+3')));
  check('log links back to the conversation', log2.entries.every((e) => e.conversationId === meta.conversationId));
  check('log shows token usage per question', log2.entries.every((e) => e.tokens && e.tokens.input > 0 && e.tokens.output > 0));
  check('log carries a cost field per question', log2.entries.every((e) => Number.isFinite(e.costEur)));

  const csv = await req('/api/admin/log.csv');
  const csvText = await csv.text();
  check('log CSV export works', csv.ok && csvText.includes('3+3') && csvText.includes('Frage'));

  check(
    'age prompts exist for all four bands',
    ['5-7', '8-10', '11-13', '14+'].every(
      (band) => typeof settings.settings.agePrompts[band] === 'string' && settings.settings.agePrompts[band].length > 50
    )
  );
  check('age prompt defaults are exposed for reset', Boolean(settings.settings.ageDefaults['14+']));

  await req('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify({
      providers: { deepseek: { modelPrices: { 'deepseek-flash': { inputPerM: 0.1, cachedPerM: 0.01, outputPerM: 0.3 } } } },
    }),
  });
  const withPrices = (await (await req('/api/admin/settings')).json()).settings;
  check('per-model price can be stored', withPrices.providers.deepseek.modelPrices['deepseek-flash']?.outputPerM === 0.3);

  await req('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify({ agePrompts: { '14+': 'Sehr ausführlich und differenziert antworten.' } }),
  });
  const edited = (await (await req('/api/admin/settings')).json()).settings;
  check('age prompt can be edited and persists', edited.agePrompts['14+'].includes('ausführlich'));

  const switchRes = await req('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify({
      primary: 'gemini',
      fallback: 'deepseek',
      providers: {
        gemini: {
          apiKey: 'test-gemini-key',
          model: 'gemini-2.5-flash',
          prices: { inputPerM: 0.3, cachedPerM: 0.075, outputPerM: 2.5 },
        },
      },
    }),
  });
  const s2 = (await (await req('/api/admin/settings')).json()).settings;
  check('admin can switch primary to Gemini', switchRes.ok && s2.primary === 'gemini');
  check('Gemini key is stored but never returned', s2.providers.gemini.hasKey === true && s2.providers.gemini.apiKey === undefined);
  check('Gemini is marked vision-capable', s2.providers.gemini.vision === true);
  check('available Gemini models are selectable', s2.providers.gemini.models.includes('gemini-2.5-flash'));
  check('fallback provider is saved', s2.fallback === 'deepseek');
  check('Gemini price book is used', s2.providers.gemini.prices.outputPerM === 2.5);

  const exp = await req('/api/admin/export');
  const expText = await exp.text();
  const expJson = JSON.parse(expText);
  check('export excludes secrets', !expJson.settings.secret && !JSON.stringify(expJson.settings).includes('test-gemini-key'));

  const soft = await req(`/api/conversations/${meta.conversationId}?childId=${child.id}`, { method: 'DELETE' });
  const childAfter = await (await req(`/api/conversations?childId=${child.id}`)).json();
  check('child deletion hides the chat for the child', soft.ok && childAfter.conversations.length === 0);

  const adminAfter = await (await req('/api/admin/conversations')).json();
  const kept = adminAfter.conversations.find((c) => c.id === meta.conversationId);
  check('admin still sees the deleted chat', Boolean(kept) && kept.hidden === true);

  const reopened = await req(`/api/admin/conversations/${meta.conversationId}`);
  check('admin can open a chat the child deleted', reopened.ok);

  const log3 = await (await req('/api/admin/log')).json();
  check('log keeps questions from a hidden chat', log3.entries.length === 2 && log3.entries.every((e) => e.hidden));

  const del = await req(`/api/admin/conversations/${meta.conversationId}`, { method: 'DELETE' });
  const after = await (await req(`/api/conversations?childId=${child.id}`)).json();
  check('admin can delete a chat', del.ok && after.conversations.length === 0);

  const log4 = await (await req('/api/admin/log')).json();
  check('hard delete removes the questions from the log', log4.entries.length === 0);

  const refresh = await req('/api/admin/models/refresh', { method: 'POST', body: '{}' });
  const refreshBody = await refresh.json();
  check(
    'model refresh endpoint responds',
    refresh.ok && Array.isArray(refreshBody.results) && refreshBody.results.every((r) => 'kind' in r)
  );

  const childAdd = await req('/api/admin/child', {
    method: 'POST',
    body: JSON.stringify({ name: 'Mia', avatar: 'owl', ageBand: '8-10', dailyMinutes: 30 }),
  });
  const childBody = await childAdd.json();
  check('second child can be added', childAdd.ok && childBody.child?.name === 'Mia');

  const badLogin = await req('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: 'wrong' }) });
  check('wrong password is rejected', badLogin.status === 401);

  /* ---------------- per child password ---------------- */
  const adminCookie = cookie;
  const setPw = await req(`/api/admin/child/${child.id}`, {
    method: 'PUT',
    body: JSON.stringify({ password: '2468' }),
  });
  check('admin can set a child password', setPw.ok);

  // A parent logged into /admin must not silently unlock a child in the kid app.
  const adminBoot = await (await req('/api/bootstrap')).json();
  const adminLocked = adminBoot.children.find((c) => c.id === child.id);
  check('admin cookie does not unlock a password-protected child', adminLocked.unlocked === false);

  cookie = '';
  const bootLocked = await (await req('/api/bootstrap')).json();
  const locked = bootLocked.children.find((c) => c.id === child.id);
  check('locked child is reported as locked', locked.hasPassword === true && locked.unlocked === false);

  const blockedChat = await req('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ childId: child.id, message: 'ohne passwort' }),
  });
  check('chat is blocked without the child password', blockedChat.status === 401);

  const wrongChild = await req('/api/child-login', {
    method: 'POST',
    body: JSON.stringify({ childId: child.id, password: '0000' }),
  });
  check('wrong child password is rejected', wrongChild.status === 401);

  const rightChild = await req('/api/child-login', {
    method: 'POST',
    body: JSON.stringify({ childId: child.id, password: '2468' }),
  });
  check('right child password creates a session', rightChild.ok && childCookie.startsWith('ks_child='));

  const unlockedBoot = await (await req('/api/bootstrap')).json();
  check('child is unlocked after login', unlockedBoot.children.find((c) => c.id === child.id).unlocked === true);

  const chatWithPw = await req('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ childId: child.id, message: 'mit passwort' }),
  });
  check('chat works with a child session', chatWithPw.ok);
  await chatWithPw.text();

  // changing the password must invalidate the old session
  cookie = adminCookie;
  await req(`/api/admin/child/${child.id}`, { method: 'PUT', body: JSON.stringify({ password: '1357' }) });
  cookie = '';
  const afterChange = await req('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ childId: child.id, message: 'alter cookie' }),
  });
  check('password change invalidates the old child session', afterChange.status === 401);
} catch (err) {
  console.error(err);
  check('unexpected error', false, err.message);
} finally {
  server.kill();
  await rm(dataDir, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);

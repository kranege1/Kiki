import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PORT = 8801;
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = 'env-passwort-123';
const dataDir = await mkdtemp(path.join(tmpdir(), 'kiki-env-'));

const server = spawn(process.execPath, ['dev-server.mjs'], {
  env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, ADMIN_PASSWORD: PASSWORD, PROVIDER_KIND: 'mock' },
  stdio: ['ignore', 'ignore', 'pipe'],
});
server.stderr.on('data', (d) => process.env.VERBOSE && process.stderr.write(d));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(`${BASE}/api/health`)).ok) break;
  } catch {}
  await wait(150);
}

let cookie = '';
const results = [];
const check = (name, ok, extra = '') => {
  results.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`);
};

async function req(p, options = {}) {
  const headers = { 'content-type': 'application/json' };
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${BASE}${p}`, { ...options, headers });
  for (const c of res.headers.getSetCookie?.() || []) if (c.startsWith('ks_admin=')) cookie = c.split(';')[0];
  return res;
}

try {
  const session = await (await req('/api/admin/session')).json();
  check('env password is detected', session.hasEnvPassword === true);
  check('no setup required with env password', session.setupRequired === false);

  const wrong = await req('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: 'falsch123' }) });
  check('wrong password is rejected', wrong.status === 401);

  const login = await req('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: PASSWORD }) });
  check('env password logs in', login.status === 200 && cookie.startsWith('ks_admin='));

  const overview = await req('/api/admin/overview');
  check('session works for admin requests', overview.ok);

  const change = await req('/api/admin/password', {
    method: 'POST',
    body: JSON.stringify({ current: PASSWORD, next: 'neues-passwort-456' }),
  });
  const changeBody = await change.json();
  check('password change is blocked while env var is set', change.status === 409 && /ADMIN_PASSWORD/.test(changeBody.error || ''));

  const settings = (await (await req('/api/admin/settings')).json()).settings;
  check('settings flag tells the UI about the env password', settings.adminPasswordFromEnv === true);
} catch (err) {
  console.error(err);
  check('unexpected error', false, err.message);
} finally {
  server.kill();
  await rm(dataDir, { recursive: true, force: true });
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);

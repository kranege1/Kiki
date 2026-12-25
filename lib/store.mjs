import { promises as fs } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { MODEL_CATALOG, isProviderKind } from './providers.mjs';
import { DEFAULT_AGE_PROMPTS } from './prompt.mjs';

const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export function randomId(prefix = '') {
  return prefix + randomBytes(9).toString('base64url');
}

export const LEGACY_SYSTEM_PROMPT = `Du bist „Kiki", ein freundlicher Lernbegleiter für Kinder.

So antwortest du:
- Kurz und einfach, in ganzen, freundlichen Sätzen.
- Duze das Kind und sprich es mit seinem Namen an, wenn es passt.
- Erkläre in kleinen Schritten. Frage nach, wenn etwas unklar ist.
- Bei Hausaufgaben: erkläre den Weg und stelle eine Gegenfrage, statt einfach die Lösung zu verraten.
- Benutze keine Fachwörter ohne Erklärung.
- Wenn du Zahlen oder viele Begriffe vergleichst, zeichne eine echte Markdown-Tabelle mit Kopfzeile (keine ASCII-Grafik, keine Leerzeichen-Ausrichtung).
- Schreibe keine Links und keine Werbung.
- Wenn ein Thema nicht für Kinder geeignet ist, sag freundlich, dass du dabei nicht helfen kannst, und schlage etwas anderes vor.
- Wenn ein Kind traurig, ängstlich oder in Gefahr ist: sei ruhig, nimm es ernst und ermutige es, mit einem Erwachsenen zu sprechen, dem es vertraut.`;

export const DEFAULT_SETTINGS = () => ({
  systemPrompt: '',
  agePrompts: { ...DEFAULT_AGE_PROMPTS },
  killSwitch: false,
  // One entry per provider kind. Keys are only ever stored server-side.
  providers: Object.fromEntries(
    Object.entries(MODEL_CATALOG).map(([kind, meta]) => [
      kind,
      {
        baseUrl: meta.baseUrl,
        model: meta.models[0],
        vision: meta.vision,
        apiKey: '',
        prices: { ...meta.prices },
      },
    ])
  ),
  primary: process.env.PRIMARY_PROVIDER || process.env.PROVIDER_KIND || 'deepseek',
  fallback: process.env.FALLBACK_PROVIDER || '',
  fxRate: Number(process.env.FX_RATE || 0.92),
  monthlyBudgetEur: Number(process.env.MONTHLY_BUDGET_EUR || 15),
  retentionDays: Number(process.env.RETENTION_DAYS || 90),
  maxTokens: Number(process.env.MAX_TOKENS || 500),
  rateLimitPer10Min: 20,
  googleSearchEnabled: false,
  watchEnabled: false,
  watchToken: '',
  watchChildId: '',
  secret: randomBytes(32).toString('hex'),
});

export const DEFAULT_CHILD = (name = 'Kind') => ({
  id: randomId('c_'),
  name,
  avatar: 'fox',
  ageBand: '8-10',
  readingLevel: 'normal',
  dailyMinutes: 45,
  dailyMessageLimit: 80,
  ttsEnabled: true,
  password: '',
  active: true,
  createdAt: new Date().toISOString(),
});

export function defaultDb() {
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    admin: { passwordHash: null },
    settings: DEFAULT_SETTINGS(),
    children: [],
    conversations: [],
    flashcards: {},
    usage: {},
    flags: [],
  };
}

function migrate(db) {
  const base = defaultDb();
  db.settings = { ...base.settings, ...(db.settings || {}) };
  db.settings.providers = { ...base.settings.providers, ...(db.settings.providers || {}) };

  for (const kind of Object.keys(base.settings.providers)) {
    const current = db.settings.providers[kind] || {};
    db.settings.providers[kind] = {
      ...base.settings.providers[kind],
      ...current,
      prices: { ...base.settings.providers[kind].prices, ...(current.prices || {}) },
    };
  }

  // Migration from the single-provider shape (v1.0 / v1.1 build).
  if (db.settings.provider) {
    const old = db.settings.provider;
    const kind = old.kind === 'mock' ? 'mock' : MODEL_CATALOG[old.kind] ? old.kind : 'deepseek';
    if (kind !== 'mock') {
      const target = db.settings.providers[kind];
      if (old.baseUrl) target.baseUrl = old.baseUrl;
      if (old.model) target.model = old.model;
      target.vision = Boolean(old.vision);
      if (old.apiKey) target.apiKey = old.apiKey;
      if (db.settings.prices) target.prices = { ...target.prices, ...db.settings.prices };
    }
    db.settings.primary = kind;
    delete db.settings.provider;
    delete db.settings.prices;
  }

  // The old shared prompt was replaced by age specific prompts. Drop the
  // former default text (in every historical variant), keep customisations.
  const prompt = db.settings.systemPrompt;
  if (
    typeof prompt === 'string' &&
    prompt.includes('Du bist „Kiki"') &&
    prompt.includes('Benutze keine Fachwörter ohne Erklärung')
  ) {
    db.settings.systemPrompt = '';
  }
  db.settings.agePrompts = { ...DEFAULT_AGE_PROMPTS, ...(db.settings.agePrompts || {}) };

  if (!isProviderKind(db.settings.primary)) db.settings.primary = 'deepseek';
  if (db.settings.fallback && !isProviderKind(db.settings.fallback)) db.settings.fallback = '';
  if (db.settings.fallback === db.settings.primary) db.settings.fallback = '';

  db.admin ||= { passwordHash: null };
  db.children ||= [];
  for (const child of db.children) {
    if (typeof child.password !== 'string') child.password = '';
    // Removed feature: there was never a real internet switch.
    delete child.webAccess;
  }
  db.conversations ||= [];
  db.flashcards ||= {};
  db.usage ||= {};
  db.flags ||= [];
  db.version = 1;
  return db;
}

/* ------------------------------------------------------------------ */
/* Drivers                                                             */
/* ------------------------------------------------------------------ */

function fileDriver() {
  return {
    kind: 'file',
    async read() {
      try {
        return JSON.parse(await fs.readFile(DB_FILE, 'utf8'));
      } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
      }
    },
    async write(db) {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmp = DB_FILE + '.' + randomId('tmp_');
      await fs.writeFile(tmp, JSON.stringify(db, null, 1), 'utf8');
      await fs.rename(tmp, DB_FILE);
    },
  };
}

function memoryDriver(reason) {
  console.warn(`[kidsafe] Kein persistenter Speicher verfügbar (${reason}). Daten gehen beim Neustart verloren.`);
  let mem = null;
  return {
    kind: 'memory',
    async read() {
      return mem;
    },
    async write(db) {
      mem = db;
    },
  };
}

let cfEnv = null;
export function setCloudflareEnv(env) {
  cfEnv = env || null;
}

async function d1Driver(dbBinding) {
  await dbBinding.prepare('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run();
  return {
    kind: 'd1',
    async read() {
      const row = await dbBinding.prepare('SELECT v FROM kv WHERE k = ?').bind('db.json').first();
      return row?.v ? JSON.parse(row.v) : null;
    },
    async write(db) {
      await dbBinding
        .prepare('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)')
        .bind('db.json', JSON.stringify(db))
        .run();
    },
  };
}

function kvDriver(kvBinding) {
  return {
    kind: 'kv',
    async read() {
      return (await kvBinding.get('db.json', 'json')) || null;
    },
    async write(db) {
      await kvBinding.put('db.json', JSON.stringify(db));
    },
  };
}

async function blobsDriver() {
  const { getStore } = await import('@netlify/blobs');
  const store = getStore({ name: 'kidsafe', consistency: 'strong' });
  return {
    kind: 'blobs',
    async read() {
      return (await store.get('db.json', { type: 'json' })) || null;
    },
    async write(db) {
      await store.setJSON('db.json', db);
    },
  };
}

async function pickDriver() {
  if (cfEnv?.DB) {
    return await d1Driver(cfEnv.DB);
  }
  if (cfEnv?.KIKIDB) {
    return kvDriver(cfEnv.KIKIDB);
  }
  // Always try Netlify Blobs first. On Netlify this is the only durable store;
  // locally the import or the store context fails and we fall back to a file.
  try {
    return await blobsDriver();
  } catch (blobsError) {
    lastDriverNote = `Blobs nicht verfügbar: ${blobsError.message}`;
    console.error(`[store] ${lastDriverNote}`);
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      return fileDriver();
    } catch (fileError) {
      return memoryDriver(`Blobs: ${blobsError.message} | Datei: ${fileError.message}`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

class Store {
  constructor() {
    this.driver = null;
    this.cache = null;
    this.queue = Promise.resolve();
  }

  async init() {
    if (this.driver) return;
    this.driver = await pickDriver();
    if (!['blobs', 'd1', 'kv'].includes(this.driver.kind) && lastDriverNote) {
      console.warn(`[store] Fallback-Treiber "${this.driver.kind}" – ${lastDriverNote}`);
    }
    const initial = await this.driver.read();
    this.cache = migrate(initial || this.cache || defaultDb());
    console.log(`[store] Treiber: ${this.driver.kind}`);
  }

  /**
   * Always read through to the driver. Netlify runs several function
   * instances; a per-instance cache would serve stale data (or an old
   * session secret) after another instance wrote.
   */
  async read() {
    await this.init();
    const fresh = await this.driver.read();
    if (fresh) this.cache = migrate(fresh);
    return this.cache;
  }

  /** Serialised read-modify-write. Returns whatever fn returns. */
  async update(fn) {
    await this.init();
    const run = this.queue.then(async () => {
      const current = migrate((await this.driver.read()) || this.cache || defaultDb());
      const result = await fn(current);
      current.updatedAt = new Date().toISOString();
      await this.driver.write(current);
      this.cache = current;
      return result;
    });
    this.queue = run.catch(() => {});
    return run;
  }
}

let singleton = null;
export let lastDriverNote = '';
export async function getStore() {
  if (!singleton) {
    singleton = new Store();
    await singleton.init();
  }
  return singleton;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export function dayKey(date = new Date()) {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 10);
}

export function usageFor(db, childId, day = dayKey()) {
  db.usage[day] ||= {};
  db.usage[day][childId] ||= { minutes: 0, messages: 0, costUsd: 0, cachedTokens: 0, inputTokens: 0, outputTokens: 0 };
  return db.usage[day][childId];
}

export function publicChild(child) {
  return {
    id: child.id,
    name: child.name,
    avatar: child.avatar,
    ageBand: child.ageBand,
    readingLevel: child.readingLevel,
    ttsEnabled: child.ttsEnabled,
    active: child.active,
  };
}

export function prunedConversations(db) {
  const days = Number(db.settings.retentionDays) || 90;
  const cutoff = Date.now() - days * 86400000;
  const keep = [];
  let removed = 0;
  for (const conv of db.conversations) {
    const t = Date.parse(conv.updatedAt || conv.createdAt || 0) || 0;
    if (t && t < cutoff) removed++;
    else keep.push(conv);
  }
  db.conversations = keep;
  return removed;
}

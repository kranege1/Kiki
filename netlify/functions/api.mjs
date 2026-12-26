import { getStore, publicChild, usageFor, dayKey, randomId, prunedConversations, lastDriverNote } from '../../lib/store.mjs';
import { DEFAULT_AGE_PROMPTS, AGE_BANDS, buildSystemPrompt } from '../../lib/prompt.mjs';
import { hashPassword, verifyPassword, signSession, verifySession, parseCookies, sessionCookie, clearCookie, childCookie, clearChildCookie, CHILD_TTL_MS, REMEMBER_TTL_MS } from '../../lib/auth.mjs';
import { createHash } from 'node:crypto';
import {
  resolveProvider,
  providerInfo,
  computeCost,
  estimateUsage,
  envKeyFor,
  providerConfig,
  MODEL_CATALOG,
  MODEL_PRICES,
  priceForModel,
  listModels,
  apiKeyFor,
  isProviderKind,
  ProviderError,
} from '../../lib/providers.mjs';
import {
  moderateInput,
  sanitizeOutput,
  flagOutput,
  CRISIS_ANSWER,
  BLOCKED_ANSWER,
  IMAGE_UNSUPPORTED_ANSWER,
} from '../../lib/safety.mjs';
import { handleReadalongRoutes } from '../../lib/routes-readalong.mjs';
import { extractImageQuery, searchSafeImage } from '../../lib/image-search.mjs';
import {
  WATCH_SYSTEM_PROMPT_SUFFIX,
  generateWatchToken,
  extractWatchToken,
  verifyWatchToken,
  stripMarkdownForSpeech,
} from '../../lib/watch.mjs';

export const config = { path: '/api/*' };

const COOKIE = 'ks_admin';
const HISTORY_LIMIT = 10;

/* ---------------------------- helpers ---------------------------- */

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

const bad = (message, status = 400) => json({ error: message }, status);
const APP_VERSION = 'v2.3 (2026-12-21)';

function clientIp(req) {
  return (
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local'
  );
}

function isSecure(req) {
  return req.url.startsWith('https://') || (req.headers.get('x-forwarded-proto') || 'http') === 'https';
}

function sameOrigin(req) {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get('host');
  } catch {
    return false;
  }
}

function adminPasswordFromEnv() {
  return process.env.ADMIN_PASSWORD || '';
}

/** Stable across function instances when SESSION_SECRET is set. */
function sessionSecret(db) {
  return process.env.SESSION_SECRET || db.settings.secret;
}

function isAdmin(req, db) {
  const token = parseCookies(req).get(COOKIE);
  return Boolean(token && verifySession(token, sessionSecret(db)));
}

async function requireAdmin(req, db) {
  if (!isAdmin(req, db)) return json({ error: 'Nicht angemeldet.' }, 401);
  if (!sameOrigin(req)) return json({ error: 'Ungültige Herkunft.' }, 403);
  return null;
}

/* ------------------------- rate limiting ------------------------- */

const buckets = new Map();
const lastHeartbeat = new Map();

function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const entry = buckets.get(key) || { count: 0, reset: now + windowMs };
  if (now > entry.reset) {
    entry.count = 0;
    entry.reset = now + windowMs;
  }
  entry.count += 1;
  buckets.set(key, entry);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  }
  return entry.count <= limit;
}


/* ---------------------- child access control --------------------- */

function childPasswordVersion(child) {
  if (!child?.password) return '';
  return createHash('sha256').update(String(child.password)).digest('hex').slice(0, 16);
}

function childSession(req, db) {
  const token = parseCookies(req).get('ks_child');
  const data = token ? verifySession(token, sessionSecret(db)) : null;
  return data && data.childId ? data : null;
}

/** A child can be used without password, with a valid child cookie, or by an admin. */
function canAccessChild(req, db, childId) {
  const child = db.children.find((c) => c.id === childId);
  if (!child) return false;
  if (isAdmin(req, db)) return true;
  if (!child.password) return true;
  const session = childSession(req, db);
  return Boolean(
    session && session.childId === child.id && session.pv === childPasswordVersion(child)
  );
}

/* --------------------------- auth routes -------------------------- */

function passwordConfigured(db) {
  return Boolean(adminPasswordFromEnv() || db.admin?.passwordHash);
}

function checkPassword(db, password) {
  const env = adminPasswordFromEnv();
  if (env) return String(password) === env;
  return verifyPassword(password, db.admin?.passwordHash);
}

function requireSetupAllowed(db) {
  return !passwordConfigured(db);
}


function effectiveDailyMinutes(child, usage) {
  return (Number(child.dailyMinutes) || 0) + (Number(usage?.bonusMinutes) || 0);
}

function usagePayload(db, child) {
  const u = usageFor(db, child.id);
  const limit = effectiveDailyMinutes(child, u);
  return {
    minutes: u.minutes,
    minutesLimit: limit,
    minutesLeft: Math.max(0, limit - u.minutes),
    bonusAvailable: !(Number(u.bonusMinutes) > 0),
    messages: u.messages,
  };
}

/* ----------------------------- chat ------------------------------ */

function childById(db, id) {
  return db.children.find((c) => c.id === id && c.active !== false);
}

function buildHistory(conv, limit = HISTORY_LIMIT) {
  return (conv.messages || [])
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .slice(-limit);
}

function toProviderMessages(system, history, userMessage, images, vision) {
  const messages = [{ role: 'system', content: system }];
  for (const m of history) {
    if (m.role === 'user') messages.push({ role: 'user', content: m.text });
    else messages.push({ role: 'assistant', content: m.text });
  }
  if (images.length && vision) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: userMessage },
        ...images.map((img) => ({ type: 'image_url', image_url: { url: img.dataUrl } })),
      ],
    });
  } else {
    messages.push({ role: 'user', content: userMessage });
  }
  return messages;
}

function textOf(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((p) => (p.type === 'text' ? p.text : '[Bild]')).join(' ');
  return '';
}

function sseEvent(obj) {
  return new TextEncoder().encode(`data: ${JSON.stringify(obj)}\n\n`);
}

async function handleChat(req) {
  const store = await getStore();
  const body = await req.json().catch(() => null);
  if (!body || !body.childId) return bad('childId fehlt.');
  // Code-Hilfe schickt Syntaxregeln + Programm mit; 2 000 Zeichen waren zu knapp.
  const message = String(body.message || '').trim().slice(0, 16000);
  // What the child typed – stored in the conversation/audit log instead of a long internal prompt.
  const displayMessage = String(body.displayMessage || '').trim().slice(0, 2000) || message;
  const requestedMax = Number(body.maxTokens);
  const images = Array.isArray(body.images) ? body.images.slice(0, 3) : [];

  const db = await store.read();
  const streamMaxTokens = Number.isFinite(requestedMax)
    ? Math.min(8192, Math.max(100, Math.round(requestedMax)))
    : db.settings.maxTokens || 500;
  const child = childById(db, body.childId);
  if (!child) return bad('Dieses Profil gibt es nicht (mehr).', 404);
  if (!canAccessChild(req, db, child.id)) return json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401);

  if (!rateLimit(`${clientIp(req)}:${child.id}`, db.settings.rateLimitPer10Min || 20, 10 * 60 * 1000)) {
    return json({ error: 'Zu viele Anfragen. Bitte kurz warten.' }, 429);
  }
  if (db.settings.killSwitch) {
    return json({ error: 'Der Assistent macht gerade Pause. Frag bitte deine Eltern.', code: 'paused' }, 423);
  }
  if (!message && images.length === 0) return bad('Die Nachricht ist leer.');

  const budget = usageFor(db, child.id);
  if (budget.minutes >= effectiveDailyMinutes(child, budget)) {
    return json({ error: 'Für heute ist Schluss. Bis morgen!', code: 'time-limit' }, 429);
  }

  const moderation = moderateInput(message);
  const needsScripted = moderation.action !== 'allow';

  // Primary first, optional fallback second. A provider without a key is
  // skipped, so a misconfigured primary still lets the app answer.
  const chain = [];
  if (!needsScripted) {
    const kinds = [...new Set([db.settings.primary, db.settings.fallback].filter(Boolean))];
    let lastErr = null;
    for (const kind of kinds) {
      try {
        chain.push(resolveProvider({ ...db.settings, __childName: child.name }, kind));
      } catch (err) {
        lastErr = err;
      }
    }
    if (!chain.length) {
      console.error('[provider]', lastErr?.message);
      return json({ error: lastErr?.message || 'Kein Anbieter eingerichtet.', code: 'provider-not-configured' }, 503);
    }
  }

  const visionAvailable = chain.some((p) => p.vision);
  const imageNote = images.length > 0 && !visionAvailable;
  const scripted = moderation.action === 'crisis'
    ? CRISIS_ANSWER
    : moderation.action === 'block'
      ? BLOCKED_ANSWER
      : imageNote
        ? IMAGE_UNSUPPORTED_ANSWER
        : null;

  // Create or reuse conversation, persist the user turn.
  const convId = body.conversationId || null;
  let conversation;
  await store.update((d) => {
    prunedConversations(d);
    const ch = childById(d, child.id);
    if (!ch) throw new Error('child gone');
    let conv = convId
      ? d.conversations.find((c) => c.id === convId && c.childId === ch.id && !c.hiddenAt)
      : null;
    if (!conv) {
      conv = {
        id: randomId('conv_'),
        childId: ch.id,
        title: (displayMessage || 'Bild').slice(0, 48),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [],
      };
      d.conversations.push(conv);
    }
    conv.updatedAt = new Date().toISOString();
    conv.messages.push({
      id: randomId('m_'),
      role: 'user',
      text: displayMessage || '(Bild gesendet)',
      images: images.map((i) => ({ name: String(i.name || 'Bild').slice(0, 80) })),
      ts: new Date().toISOString(),
      flagged: moderation.action,
    });
    const u = usageFor(d, ch.id);
    u.messages += 1;
    conversation = { id: conv.id, title: conv.title };
    return conv;
  });

  const fullDb = await store.read();
  const conv = fullDb.conversations.find((c) => c.id === conversation.id);
  const history = conv ? buildHistory({ messages: conv.messages.slice(0, -1) }) : [];

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj) => controller.enqueue(sseEvent(obj));
      send({ type: 'meta', conversationId: conversation.id, title: conversation.title, date: new Date().toISOString() });

      if (scripted) {
        for (const chunk of scripted.match(/.{1,28}/g) || []) {
          send({ type: 'delta', text: chunk });
          await new Promise((r) => setTimeout(r, 18));
        }
        await finalize(fullDb, child, conversation.id, scripted, null, moderation.action);
        send({ type: 'done', usage: null, cost: null, scripted: true });
        controller.close();
        return;
      }

      let text = '';
      let usage = null;
      let used = null;
      let usedMessages = null;
      let lastErr = null;
      try {
        const imageQuery = !body.rawPrompt ? extractImageQuery(message) : null;
        const imagePromise = imageQuery ? searchSafeImage(imageQuery).catch(() => null) : Promise.resolve(null);
        const imageHint = imageQuery
          ? `\n\nZusatz-Hinweis (Foto): Unsere App zeigt dem Kind gleich automatisch ein echtes, freies Foto zu „${imageQuery}“ direkt unter deiner Antwort an! Sag NICHT, dass du keine Bilder zeigen kannst, sondern beschreibe einfach freundlich und spannend das Wichtigste über „${imageQuery}“.`
          : '';
        const isDrawRequest =
          !body.rawPrompt &&
          /(zeichn|zeichen|mal(?:e|en|st)?\b|skizzier|turtle|kegel|torus|quader|kugel|zylinder|pyramide|würfel|dreieck|rechteck|kreis|stern|figur|programm|skript|\bcode\b|plot|graph|kurve|parabel|funktion|f\s*\(x\)|\by\s*=|\bsin\s*\(|\bcos\s*\(|\btan\s*\(|\blog\s*\(|\bexp\s*\(|x\s*\^|x²|nullstell|scheitel|sinus|cosinus|diagramm|koordinat|darstell|veranschaulich|\bbasic\b)/i.test(message);
        const drawHint = isDrawRequest
          ? '\n\nZusatz-Hinweis (Kikis eingebauter Programmierer & Live-Grafik im Chat):\n' +
            'Diese App hat einen EINGEBAUTEN Kiki-BASIC-Programmierer (`/programmieren`) UND zeigt ```basic```-Codeblöcke mit Grafikbefehlen DIREKT im Chat als interaktives 2D/3D-Diagramm an!\n' +
            'WICHTIG: Sag NIEMALS „das ist ein Textchat“ oder „ich kann kein Bild malen“! Wenn das Kind ein Programm, einen Funktions-Plot, einen Graphen oder eine Zeichnung möchte, schreibe IMMER einen VOLLSTÄNDIGEN, LAUFFÄHIGEN ```basic```-Codeblock in Kikis BASIC-Dialekt (direkt darunter erscheint „▶ Im Programmierer öffnen“).\n' +
            'Verwende NIEMALS Python, matplotlib, JavaScript, Replit oder Google Colab – außer das Kind fragt AUSDRÜCKLICH nach dieser anderen Programmiersprache!\n' +
            'Erlaubte Grafik-Befehle (KEINE Zeilennummern, Kommentare mit REM oder \', Standard-Winkelmodus: DEG, umschaltbar mit RAD / DEG):\n' +
            '- Variablennamen unterscheiden Groß-/Kleinschreibung (`R` und `r` sind getrennte Variablen); Befehle & Funktionen (PRINT, SIN, COS, …) sind egal.\n' +
            '- Winkel: `DEG` / `RAD` als Befehl schaltet ab dieser Zeile um; `DEG(rad)` / `RAD(grad)` rechnen einzelne Werte um; `ATN2(y, x)` liefert Winkel in allen Quadranten.\n' +
            '- CLS, HOME, PENWIDTH n, COLOR "rot"|"blau"|"gruen"|"schwarz"|"orange" (oder vbRed, vbBlue, vbGreen, vbOrange, vbBlack, vbWhite, RGB(r,g,b))\n' +
            '- SETXY x, y (0,0 = Mitte, x nach rechts, y nach oben; zeichnet wenn PD aktiv ist, springt wenn PU aktiv ist), PU, PD, FD n, BK n, RT grad, LT grad\n' +
            '- Direkt-Grafik ohne Turtle: LINE x1, y1, x2, y2 | RECT x, y, b, h | ELLIPSE x, y, rx, ry | TRIANGLE x1, y1, x2, y2, x3, y3 | ARC x, y, r, start, end | CIRCLE x, y, r | PSET x, y | FILL / NOFILL | DASHED / SOLID (gestrichelt / durchgezogen) | HT (Turtle ausblenden) | DRAWAXIS xmin, xmax, ymin, ymax [, vbAxisCenter|vbAxisFrame|vbNone] (Koordinatensystem mit Achsen & Skalierung; vbAxisFrame füllt den Rahmen wie in MATLAB)\n' +
            '- 3D-Modus (mit Maus drehbar!): DRAWAXIS3D [bereich] | BOX3D x,y,z,dx,dy,dz | CONE3D x,y,z,r,h | CYLINDER3D x,y,z,r,h | SPHERE3D x,y,z,r | PYRAMID3D x,y,z,b,h | TORUS3D x,y,z,R,r | LINE3D x1,y1,z1,x2,y2,z2 | ARROW3D x1,y1,z1,x2,y2,z2 | POINT3D x,y,z | TEXT3D "r",x,y,z | CAMERA yaw,pitch\n' +
            '- WICHTIG für 3D-Beschriftungen: im 3D-Modus IMMER `TEXT3D "r", x, y, z` verwenden (NIEMALS 2D-`TEXT` mit 3 Koordinaten!). Wähle `DRAWAXIS3D` immer passend zur Objektgröße (z. B. `DRAWAXIS3D 5` für einen Kegel mit `r = 3, h = 4`, nicht `10`).\n' +
            '- TEXT "r", x, y (NUR 2D! für kurze Kürzel direkt an der Figur) | LEGEND "r = Radius" (Legende fest oben links; bei mehreren Zeilen je ein LEGEND oder mit Komma trennen)\n' +
            '- Maus & Schleife: `MOUSEX`, `MOUSEY`, `MOUSEBTN` (ohne Klammern; `MOUSEBTN` = 1 wenn gedrückt) | Unterprogramme: `SUB Name ... END SUB` + `CALL Name` | Schleifen: `FOR ... NEXT`, `WHILE ... WEND`, `DO ... LOOP`, `SELECT CASE ... END SELECT`.\n' +
            '- VERBOTEN (existiert hier NICHT!): `SCREEN`, `GOSUB`, Sprung-Labels wie `MAIN_LOOP:`, `MOUSE x, y, btn`, `SLEEP`, `INKEY$`, `$-Suffix-Funktionen`.\n' +
            '- Schleifen: FOR x = -3 TO 2 STEP 0.1 ... NEXT x (für Funktionsgraphen IMMER `PU` vor dem ersten `SETXY` und danach `PD` – sonst wird eine ungewollte Linie von `(0, 0)` zum ersten Punkt gezogen! Alternativ `LINE x1, y1, x2, y2`. Für 3D-Torus verschachtelte FOR-Schleifen in BEIDEN Richtungen).\n' +
            'Bei geometrischen Körpern (z. B. Kegel, Torus, Zylinder): zeichne die Figur vollständig mit Hilfslinien (z. B. für R und r). Schreibe direkt an die Figur nur KURZE Kürzel ("r", "R", "h", "M") mit TEXT (2D) bzw. TEXT3D (3D), und nutze LEGEND "..." für die Erklärungen!'
          : '';
        const isPdfRequest =
          !body.rawPrompt &&
          /\b(pdf|arbeitsblatt|übungsblatt|uebungsblatt|lernblatt|quizblatt|ausdruck|drucken|merkblatt)\b/i.test(message);
        const pdfHint = isPdfRequest
          ? '\n\nZusatz-Hinweis (PDF / Arbeitsblatt erstellen):\n' +
            'Wenn das Kind ein PDF, Übungsblatt, Arbeitsblatt oder Merkblatt möchte:\n' +
            '- Umschließe NUR das eigentliche Druck-Dokument (Überschrift, Aufgaben/Inhalt, ohne Begrüßung oder Schlusssatz) exakt mit `<!--PDF_START-->` und `<!--PDF_END-->`.\n' +
            '- Formatiere den Inhalt sauber mit Markdown-Überschriften (`#`, `##`), Aufzählungen oder Tabellen.\n' +
            '- Weise außerhalb der Marker kurz darauf hin, dass das Kind unter der Nachricht auf **„📄 PDF“** tippen kann.'
          : '';
        const activeChain = images.length > 0 && visionAvailable ? chain.filter((p) => p.vision) : chain;
        for (const provider of activeChain) {
          const messages = toProviderMessages(
            buildSystemPrompt(fullDb.settings, child, provider.kind) + imageHint + drawHint + pdfHint,
            history,
            message,
            images,
            provider.vision
          );
          let providerText = '';
          let providerUsage = null;
          try {
            for await (const evt of provider.stream(messages, { maxTokens: streamMaxTokens })) {
              if (evt.type === 'delta') {
                providerText += evt.text;
                send({ type: 'delta', text: evt.text });
              } else if (evt.type === 'done') {
                providerUsage = evt.usage;
              }
            }
            text = providerText;
            usage = providerUsage;
            usedMessages = messages;
            used = provider;
            break;
          } catch (err) {
            lastErr = err;
            // Once tokens reached the child we must not switch mid-answer.
            if (providerText) {
              text = providerText;
              usage = providerUsage;
              used = provider;
              throw err;
            }
            console.warn(`[chat] ${provider.kind} fehlgeschlagen, versuche nächsten Anbieter:`, err.message);
          }
        }

        if (!used) throw lastErr || new ProviderError('Kein Anbieter hat geantwortet.', 502);
        if (!usage) usage = estimateUsage(usedMessages || [], text);

        const foundImg = await imagePromise;
        let clean = sanitizeOutput(text);
        if (foundImg?.url) {
          const safeTitle = String(foundImg.title || imageQuery || 'Bild').replace(/[\[\]]/g, '');
          const imgMd = `\n\n![${safeTitle}](${foundImg.url})\n*Quelle: ${foundImg.source} (${foundImg.license})*`;
          send({ type: 'delta', text: imgMd });
          clean += imgMd;
        }
        const flags = flagOutput(clean);
        const cost = computeCost(fullDb.settings, usage, used.kind, used.model);
        await finalize(fullDb, child, conversation.id, clean, { usage, cost }, flags.length ? 'flagged' : 'ok', flags, used);
        send({
          type: 'done',
          usage,
          cost: cost ? { eur: cost.eur, usd: cost.usd, estimated: cost.estimated } : null,
          provider: used.kind,
        });
      } catch (err) {
        const msg =
          err instanceof ProviderError
            ? err.message
            : 'Da ist gerade etwas schiefgelaufen. Versuch es bitte nochmal.';
        console.error('[chat]', err?.message || err);
        send({ type: 'error', error: msg });
        if (!text) {
          await finalize(fullDb, child, conversation.id, msg, null, 'error', [], used);
        }
      } finally {
        try {
          controller.close();
        } catch {}
      }
    },
  });

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    },
  });
}

async function finalize(db, child, conversationId, text, meta, status, flags = [], provider = null) {
  const store = await getStore();
  await store.update((d) => {
    const conv = d.conversations.find((c) => c.id === conversationId);
    if (!conv) return;
    const cost = meta?.cost || null;
    conv.messages.push({
      id: randomId('m_'),
      role: 'assistant',
      text,
      ts: new Date().toISOString(),
      provider: provider?.kind || d.settings.primary,
      model: provider?.model || '',
      status,
      tokens: meta?.usage
        ? {
            input: meta.usage.prompt_tokens || 0,
            cached:
              meta.usage.prompt_cache_hit_tokens ??
              meta.usage.prompt_tokens_details?.cached_tokens ??
              0,
            output: meta.usage.completion_tokens || 0,
          }
        : null,
      cost: cost ? { usd: cost.usd, eur: cost.eur } : null,
      cacheRate: cost ? cost.cacheRate : null,
    });
    conv.updatedAt = new Date().toISOString();

    const u = usageFor(d, child.id);
    if (cost) {
      u.costUsd += cost.usd;
      u.inputTokens += cost.inputTokens;
      u.outputTokens += cost.outputTokens;
      u.cachedTokens += cost.cachedTokens;
    }
    if (status === 'flagged' || status === 'crisis' || status === 'unsafe-topic') {
      d.flags.push({
        id: randomId('f_'),
        childId: child.id,
        conversationId,
        ts: new Date().toISOString(),
        status,
        reasons: flags,
      });
    }
  });
}


/* ------------------------------------------------------------------ */
/* Flat question log (every question, not one row per conversation)     */
/* ------------------------------------------------------------------ */

function flattenQuestions(db, { childId = '', from = '', q = '' } = {}) {
  const needle = String(q || '').toLowerCase();
  const rows = [];
  for (const conv of db.conversations) {
    if (childId && conv.childId !== childId) continue;
    const child = db.children.find((c) => c.id === conv.childId);
    conv.messages.forEach((msg, index) => {
      if (msg.role !== 'user') return;
      if (from && (msg.ts || '') < from) return;
      if (needle && !String(msg.text || '').toLowerCase().includes(needle)) return;
      const reply = conv.messages[index + 1]?.role === 'assistant' ? conv.messages[index + 1] : null;
      rows.push({
        id: msg.id,
        conversationId: conv.id,
        conversationTitle: conv.title,
        childId: conv.childId,
        childName: child?.name || '?',
        ts: msg.ts,
        text: msg.text,
        images: msg.images?.length || 0,
        flagged: Boolean(msg.flagged && msg.flagged !== 'allow'),
        hidden: Boolean(conv.hiddenAt),
        answerPreview: reply ? String(reply.text || '').slice(0, 160) : '',
        model: reply?.model || '',
        provider: reply?.provider || '',
        tokens: reply?.tokens || null,
        cacheRate: reply?.cacheRate ?? null,
        costEur: reply?.cost?.eur || 0,
      });
    });
  }
  rows.sort((a, b) => String(b.ts || '').localeCompare(String(a.ts || '')));
  return rows;
}

function csvCell(value) {
  const text = String(value ?? '').replace(/"/g, '""');
  return `"${text}"`;
}

/* ---------------------- flashcards AI helpers --------------------- */

function authorizeFlashcardCaller(req, db, body) {
  if (isAdmin(req, db) && sameOrigin(req)) {
    const child = body.childId ? childById(db, body.childId) : null;
    return { ok: true, isAdmin: true, child };
  }
  const child = childById(db, body.childId);
  if (!child) return { error: json({ error: 'Profil nicht gefunden.' }, 404) };
  if (!canAccessChild(req, db, child.id)) {
    return { error: json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401) };
  }
  if (db.settings.killSwitch) {
    return { error: json({ error: 'Der Assistent macht gerade Pause.', code: 'paused' }, 423) };
  }
  const rate = db.settings.rateLimitPer10Min || 20;
  if (!rateLimit(`fc:${child.id}`, rate, 10 * 60 * 1000)) {
    return { error: json({ error: 'Kurz durchatmen – gleich geht es weiter.', code: 'rate' }, 429) };
  }
  const u = usageFor(db, child.id);
  if (u.minutes >= effectiveDailyMinutes(child, u)) {
    return { error: json({ error: 'Deine Lernzeit für heute ist um.', code: 'time_limit' }, 429) };
  }
  return { ok: true, isAdmin: false, child };
}

function resolveProviderChain(db, childName = 'Kind') {
  const kinds = [...new Set([db.settings.primary, db.settings.fallback].filter(Boolean))];
  const chain = [];
  let lastErr = null;
  for (const kind of kinds) {
    try {
      chain.push(resolveProvider({ ...db.settings, __childName: childName }, kind));
    } catch (err) {
      lastErr = err;
    }
  }
  return { chain, lastErr };
}

function extractJsonObject(raw) {
  const text = String(raw || '').trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;

  // 1. Try full JSON object or array
  const objStart = candidate.indexOf('{');
  const arrStart = candidate.indexOf('[');
  if (arrStart !== -1 && (objStart === -1 || arrStart < objStart)) {
    const arrEnd = candidate.lastIndexOf(']');
    if (arrEnd > arrStart) {
      try {
        const arr = JSON.parse(candidate.slice(arrStart, arrEnd + 1));
        if (Array.isArray(arr)) return { items: arr };
      } catch {}
    }
  }
  if (objStart !== -1) {
    const objEnd = candidate.lastIndexOf('}');
    if (objEnd > objStart) {
      try {
        return JSON.parse(candidate.slice(objStart, objEnd + 1));
      } catch {}
    }
  }

  // 2. Salvage complete item objects if JSON was truncated mid-stream
  const salvaged = [];
  const itemRe = /\{[^{}]*"de"\s*:\s*"(?:\\.|[^"\\])*"[^{}]*"en"\s*:\s*"(?:\\.|[^"\\])*"[^{}]*\}/g;
  for (const m of candidate.matchAll(itemRe)) {
    try {
      salvaged.push(JSON.parse(m[0]));
    } catch {}
  }
  return salvaged.length ? { items: salvaged } : null;
}

async function runProviderText(db, store, caller, { systemPrompt, userPrompt, images = [], maxTokens = 1000, requireVision = false }) {
  const { chain, lastErr } = resolveProviderChain(db, caller.child?.name || 'Kind');
  if (!chain.length) {
    return { error: json({ error: lastErr?.message || 'Kein Anbieter eingerichtet.', code: 'provider-not-configured' }, 503) };
  }
  const eligible = requireVision ? chain.filter((p) => p.vision) : chain;
  if (requireVision && !eligible.length) {
    const isMock = chain.every((p) => p.kind === 'mock');
    return {
      error: json({
        error: IMAGE_UNSUPPORTED_ANSWER,
        code: 'vision_unsupported',
        isMock,
      }, 400),
    };
  }

  let used = null;
  let text = '';
  let usage = null;
  let errOut = null;

  for (const provider of eligible) {
    if (provider.kind === 'mock') {
      return { mock: true, provider };
    }
    const userContent = images.length && provider.vision
      ? [
          { type: 'text', text: userPrompt },
          ...images.map((url) => ({ type: 'image_url', image_url: { url } })),
        ]
      : userPrompt;
    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ];
    try {
      let out = '';
      let outUsage = null;
      for await (const evt of provider.stream(messages, { maxTokens })) {
        if (evt.type === 'delta') out += evt.text;
        else if (evt.type === 'done') outUsage = evt.usage;
      }
      text = out;
      usage = outUsage || estimateUsage(messages, out);
      used = provider;
      break;
    } catch (err) {
      errOut = err;
    }
  }

  if (!used) {
    const msg = errOut instanceof ProviderError ? errOut.message : 'Der Anbieter hat gerade nicht geantwortet.';
    return { error: json({ error: msg }, 502) };
  }

  if (!caller.isAdmin && caller.child) {
    await store.update((d) => {
      const ch = childById(d, caller.child.id);
      if (!ch) return;
      const u = usageFor(d, ch.id);
      u.messages += 1;
      const cost = computeCost(d.settings, usage, used.kind, used.model);
      if (cost) {
        u.costEur = Number(((u.costEur || 0) + cost.eur).toFixed(6));
        u.costUsd = Number(((u.costUsd || 0) + cost.usd).toFixed(6));
      }
    });
  }

  return { text, usage, provider: used.kind, model: used.model };
}

function stripBookRefNumbers(str) {
  return String(str || '')
    .replace(/\s+(?:p\.\s*)?\d+(?:\s*[,;]\s*(?:p\.\s*)?\d+)*$/gi, '')
    .replace(/\s+\d+(?=[,;])/g, '')
    .trim();
}

function normalizeExtractedItems(items, { stripNumbers = false } = {}) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => {
      let de = String(item?.de || '').trim().slice(0, 200);
      let en = String(item?.en || '').trim().slice(0, 200);
      if (stripNumbers) {
        de = stripBookRefNumbers(de);
        en = stripBookRefNumbers(en);
      }
      return {
        de,
        en,
        exampleDe: String(item?.exampleDe || item?.example_de || '').trim().slice(0, 400),
        exampleEn: String(item?.exampleEn || item?.example_en || '').trim().slice(0, 400),
      };
    })
    .filter((item) => item.de && item.en)
    .slice(0, 120);
}

const FLASHCARD_LANG_LABELS = {
  en: 'Englisch',
  it: 'Italienisch',
  fr: 'Französisch',
  es: 'Spanisch',
};

function flashcardLangCode(lang) {
  return FLASHCARD_LANG_LABELS[lang] ? lang : 'en';
}

function flashcardLangLabel(lang) {
  return FLASHCARD_LANG_LABELS[flashcardLangCode(lang)];
}

async function handleFlashcardScan(req, db, store) {
  const body = await req.json().catch(() => ({}));
  const auth = authorizeFlashcardCaller(req, db, body);
  if (auth.error) return auth.error;

  const image = String(body.image || '');
  if (!image.startsWith('data:image/') || image.length > 3_500_000) {
    return bad('Bitte ein gültiges Bild (max. 2,5 MB) auswählen.');
  }

  const mode = body.mode === 'quiz' ? 'quiz' : 'vocab';
  const langCode = flashcardLangCode(body.lang);
  const langName = flashcardLangLabel(langCode);
  const systemPrompt = mode === 'quiz'
    ? `Du bist ein Lernkarten-Assistent für Schüler (alle Schulfächer auf Deutsch).
Lies den Inhalt der abgebildeten Schulbuch-/Heftseite und erstelle daraus präzise, kindgerechte Frage-Antwort-Lernkarten – bleibe streng bei den Inhalten auf dem Foto.
Format: "de" = kurze, klare Frage; "en" = knappe, richtige Antwort; "exampleDe" = kurze Erklärung oder Merkhilfe (falls hilfreich, sonst ""). "exampleEn" bleibt "".
Antworte ausschließlich mit validem JSON:
{"items":[{"de":"...","en":"...","exampleDe":"...","exampleEn":""}]}`
    : `Du bist ein präziser Vokabel-Scanner für Schulbücher (Deutsch ↔ ${langName}).
Extrahiere GENAU die Vokabeln, die auf der abgebildeten Buchseite stehen – erfinde keine neuen Wörter dazu.
Ordne immer das deutsche Wort in "de" und das ${langName}-Wort in "en" ein.
Wichtig: Lektions-/Seitenzahlen (z. B. "8", "14", "p. 83") und Lautschrift (z. B. "[ə'baut]") NICHT mit in "de" oder "en" übernehmen.
Wenn auf der Seite ein Beispielsatz zu einer Vokabel steht, übernimm diesen Satz exakt (Fremdsprache in "exampleEn", deutsche Übersetzung falls abgedruckt in "exampleDe"). Wenn kein Beispielsatz vorhanden ist, lasse exampleEn und exampleDe als "".
Antworte ausschließlich mit validem JSON in genau diesem Format:
{"items":[{"de":"...","en":"...","exampleEn":"...","exampleDe":"..."}]}`;

  const res = await runProviderText(db, store, auth, {
    systemPrompt,
    userPrompt: mode === 'quiz'
      ? 'Bitte erstelle aus dieser Schulbuch-/Heftseite passende Lernkarten (Frage, Antwort, Merkhilfe).'
      : `Bitte lies alle Deutsch-${langName}-Vokabeln und zugehörigen Beispielsätze exakt von dieser Buchseite aus.`,
    images: [image],
    maxTokens: 8192,
    requireVision: true,
  });
  if (res.error) return res.error;
  if (res.mock) {
    return json({ error: IMAGE_UNSUPPORTED_ANSWER, code: 'vision_unsupported', isMock: true }, 400);
  }

  const parsed = extractJsonObject(res.text);
  let items = normalizeExtractedItems(parsed?.items, { stripNumbers: mode === 'vocab' });

  // Fill missing or identical translations (e.g. "apple" <-> "apple") via Google Translate (vocab only)
  if (mode === 'vocab' && items.length) {
    items = await Promise.all(
      items.map(async (item) => {
        if ((!item.de || item.de.toLowerCase() === item.en.toLowerCase()) && item.en) {
          const tr = await fetchGoogleTranslateSynonyms(item.en, langCode, 'de').catch(() => []);
          if (tr[0]) return { ...item, de: tr[0] };
        }
        return item;
      })
    );
  }

  if (!items.length) {
    console.warn('[flashcards/scan] 0 items parsed. Raw output:', String(res.text || '').slice(0, 400));
  }
  return json({
    items,
    rawCount: items.length,
    provider: res.provider,
    model: res.model,
    rawNote: items.length ? undefined : String(res.text || '').slice(0, 220),
  });
}

async function handleFlashcardExtract(req, db, store) {
  const body = await req.json().catch(() => ({}));
  const auth = authorizeFlashcardCaller(req, db, body);
  if (auth.error) return auth.error;

  const text = String(body.text || '').trim().slice(0, 8000);
  if (!text) return bad('Kein Text zum Extrahieren vorhanden.');

  const systemPrompt = `Extrahiere alle Deutsch-Englisch-Vokabelpaare (und falls vorhanden Beispielsätze) aus dem Text.
Übernimm die Wörter exakt wie im Text. Wenn kein Beispielsatz vorhanden ist, lasse exampleEn und exampleDe leer ("").
Antworte ausschließlich mit validem JSON:
{"items":[{"de":"...","en":"...","exampleEn":"...","exampleDe":"..."}]}`;

  const res = await runProviderText(db, store, auth, {
    systemPrompt,
    userPrompt: text,
    maxTokens: 1200,
    requireVision: false,
  });
  if (res.error) return res.error;
  if (res.mock) {
    return json({ items: [], fallbackLocal: true });
  }

  const parsed = extractJsonObject(res.text);
  const items = normalizeExtractedItems(parsed?.items, { stripNumbers: true });
  return json({ items });
}

async function handleFlashcardCheckSentence(req, db, store) {
  const body = await req.json().catch(() => ({}));
  const auth = authorizeFlashcardCaller(req, db, body);
  if (auth.error) return auth.error;

  const wordDe = String(body.wordDe || '').trim().slice(0, 120);
  const wordEn = String(body.wordEn || '').trim().slice(0, 120);
  const targetLang = body.targetLang === 'de' ? 'de' : 'en';
  const foreignCode = flashcardLangCode(body.lang);
  const foreignLabel = flashcardLangLabel(foreignCode);
  const userSentence = String(body.userSentence || '').trim().slice(0, 400);
  const storedExample = String(body.storedExample || '').trim().slice(0, 400);

  if (!userSentence) return bad('Bitte schreib oder sprich zuerst einen Satz.');
  if (!wordDe && !wordEn) return bad('Vokabel fehlt.');

  const mod = moderateInput(userSentence);
  if (mod.action === 'crisis') return json({ correct: false, score: 'retry', feedback: CRISIS_ANSWER });
  if (mod.action === 'block') return json({ correct: false, score: 'retry', feedback: BLOCKED_ANSWER });

  const targetWord = targetLang === 'de' ? wordDe : wordEn;
  const langLabel = targetLang === 'de' ? 'Deutsch' : foreignLabel;
  const systemPrompt = `Du bist Kiki, ein freundlicher Lernbegleiter für Kinder.
Ein Kind soll einen eigenen Beispielsatz auf ${langLabel} mit der Vokabel "${targetWord}" (Bedeutung: "${wordDe}" = "${wordEn}") bilden.
Wichtig: Der Satz muss NICHT zum gespeicherten Beispielsatz passen – jeder eigene, sinnvolle Satz ist willkommen!
Prüfe:
1. Kommt die Vokabel (auch gebeugt/im Plural/in passender Zeitform) sinnvoll vor?
2. Ist der Satz verständlich und einigermaßen richtig? Kleine Tipp- oder Kommafehler bei Kindern sind "almost" (trotzdem richtig/loben + sanfter Tipp).
Antworte ausschließlich mit validem JSON:
{"correct":true,"score":"great","feedback":"Kurzes, freundliches Lob oder Tipp auf Deutsch (1-2 Sätze).","improved":"Optional korrigierter Satz, sonst leer"}
Erlaubte Werte für score: "great" (super), "almost" (verstanden, kleiner Tipp), "retry" (Wort fehlt oder passt noch nicht).`;

  const userPrompt = `Vokabel: ${wordEn} (${wordDe})\nGespeicherter Beispielsatz (nur zur Info): ${storedExample || 'keiner'}\nSatz vom Kind: "${userSentence}"`;

  const res = await runProviderText(db, store, auth, {
    systemPrompt,
    userPrompt,
    maxTokens: 350,
    requireVision: false,
  });
  if (res.error) return res.error;
  if (res.mock) {
    // Deterministic check in mock/offline mode.
    const cleanWord = targetWord.toLowerCase().replace(/^to\s+/, '').replace(/^(der|die|das)\s+/i, '');
    const stem = cleanWord.slice(0, Math.max(3, cleanWord.length - 1));
    const words = userSentence.split(/\s+/).filter(Boolean);
    const hasWord = stem && userSentence.toLowerCase().includes(stem);
    if (hasWord && words.length >= 3) {
      return json({
        correct: true,
        score: 'great',
        feedback: 'Super! Du hast das Wort in einem eigenen Satz benutzt. (Übungsmodus)',
        improved: '',
      });
    }
    return json({
      correct: false,
      score: 'retry',
      feedback: `Versuch einen ganzen Satz mit „${targetWord}“ (mindestens 3 Wörter).`,
      improved: '',
    });
  }

  const parsed = extractJsonObject(res.text);
  if (!parsed) {
    return json({
      correct: true,
      score: 'almost',
      feedback: sanitizeOutput(res.text).slice(0, 260) || 'Gut gemacht!',
      improved: '',
    });
  }
  return json({
    correct: Boolean(parsed.correct),
    score: ['great', 'almost', 'retry'].includes(parsed.score) ? parsed.score : (parsed.correct ? 'great' : 'retry'),
    feedback: sanitizeOutput(String(parsed.feedback || '')).slice(0, 300) || 'Gut gemacht!',
    improved: sanitizeOutput(String(parsed.improved || '')).slice(0, 300),
  });
}

async function fetchGoogleTranslateSynonyms(text, sl, tl) {
  const clean = String(text || '')
    .split(/[,/;]/)[0]
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  if (!clean) return [];

  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t&dt=bd&q=${encodeURIComponent(clean)}`;
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!res.ok) return [];
  const data = await res.json();

  const seen = new Set([clean.toLowerCase()]);
  const out = [];
  const add = (word) => {
    const w = String(word || '').trim();
    const low = w.toLowerCase();
    if (!w || seen.has(low) || w.length > 80) return;
    seen.add(low);
    out.push(w);
  };

  // Primary translation (data[0])
  if (Array.isArray(data?.[0])) {
    const joined = data[0].map((seg) => seg?.[0] || '').join('').trim();
    add(joined);
  }
  // Dictionary entries (data[1]): [[pos, [term1, term2, ...], ...], ...]
  if (Array.isArray(data?.[1])) {
    for (const block of data[1]) {
      if (Array.isArray(block?.[1])) {
        for (const term of block[1]) add(term);
      }
      if (Array.isArray(block?.[2])) {
        for (const entry of block[2]) {
          if (entry?.[0]) add(entry[0]);
        }
      }
    }
  }
  return out.slice(0, 12);
}

async function handleFlashcardSynonyms(req, db) {
  const body = await req.json().catch(() => ({}));
  const auth = authorizeFlashcardCaller(req, db, body);
  if (auth.error) return auth.error;

  const de = String(body.de || '').trim();
  const en = String(body.en || '').trim();
  const langCode = flashcardLangCode(body.lang);
  if (!de && !en) return bad('Wort fehlt.');

  try {
    const [altEn, altDe] = await Promise.all([
      de ? fetchGoogleTranslateSynonyms(de, 'de', langCode) : Promise.resolve([]),
      en ? fetchGoogleTranslateSynonyms(en, langCode, 'de') : Promise.resolve([]),
    ]);
    return json({ altDe, altEn, source: 'google-translate' });
  } catch (err) {
    return json({ altDe: [], altEn: [], error: err.message });
  }
}

async function handleFlashcardGenerate(req, db, store) {
  const body = await req.json().catch(() => ({}));
  const auth = authorizeFlashcardCaller(req, db, body);
  if (auth.error) return auth.error;

  const prompt = String(body.prompt || '').trim().slice(0, 600);
  if (!prompt) return bad('Bitte beschreibe das Thema für die Lernkarten.');

  const mod = moderateInput(prompt);
  if (mod.action === 'crisis') return bad(CRISIS_ANSWER, 400);
  if (mod.action === 'block') return bad(BLOCKED_ANSWER, 400);

  const count = clampInt(body.count, 1, 40, 15);
  const difficulty = ['leicht', 'mittel', 'schwer'].includes(String(body.difficulty || '').toLowerCase())
    ? String(body.difficulty).toLowerCase()
    : 'mittel';
  const subject = String(body.subject || '').trim().slice(0, 60);

  const systemPrompt = `Du bist Kiki, ein kindgerechter Lernkarten-Autor für Schüler.
Erstelle genau ${count} abwechslungsreiche Lernkarten (Frage ↔ Antwort) auf Deutsch zum Wunsch des Nutzers.
Schwierigkeitsgrad: ${difficulty}.${subject ? ` Fach: ${subject}.` : ''}
Regeln:
- "de" = kurze, klare Frage (1–2 Sätze).
- "en" = prägnante, eindeutige richtige Antwort (möglichst kurz, damit sie auch als Auswahlfeld passt).
- "exampleDe" = kurze kindgerechte Erklärung oder Eselsbrücke (1 Satz).
- "exampleEn" = "".
Antworte ausschließlich mit validem JSON:
{"items":[{"de":"...","en":"...","exampleDe":"...","exampleEn":""}]}`;

  const res = await runProviderText(db, store, auth, {
    systemPrompt,
    userPrompt: `Auftrag: ${prompt} (Anzahl: ${count}, Schwierigkeit: ${difficulty})`,
    maxTokens: 6000,
    requireVision: false,
  });
  if (res.error) return res.error;
  if (res.mock) {
    return json({
      items: [
        { de: 'Warum verlieren Laubbäume im Herbst ihre Blätter?', en: 'Um im Winter Wasser zu sparen', exampleDe: 'Über die Blätter verdunstet Wasser; im gefrorenen Boden können Wurzeln kein neues aufnehmen.', exampleEn: '' },
        { de: 'Nenne drei typische heimische Laubbäume.', en: 'Eiche, Buche, Birke', exampleDe: 'Auch Ahorn, Linde und Kastanie gehören zu den Laubbäumen.', exampleEn: '' },
        { de: 'Wie heißt der grüne Farbstoff in den Blättern?', en: 'Chlorophyll', exampleDe: 'Mit Chlorophyll betreibt der Baum Fotosynthese.', exampleEn: '' },
      ],
      source: 'mock',
    });
  }

  const parsed = extractJsonObject(res.text);
  const items = normalizeExtractedItems(parsed?.items, { stripNumbers: false });
  return json({ items, provider: res.provider, model: res.model });
}

async function handleFlashcardCheckAnswer(req, db, store) {
  const body = await req.json().catch(() => ({}));
  const auth = authorizeFlashcardCaller(req, db, body);
  if (auth.error) return auth.error;

  const question = String(body.question || '').trim().slice(0, 300);
  const expectedAnswer = String(body.expectedAnswer || '').trim().slice(0, 300);
  const userAnswer = String(body.userAnswer || '').trim().slice(0, 500);
  const explanation = String(body.explanation || '').trim().slice(0, 400);
  if (!userAnswer) return bad('Bitte gib zuerst eine Antwort ein.');

  const mod = moderateInput(userAnswer);
  if (mod.action === 'crisis') return json({ correct: false, score: 'retry', feedback: CRISIS_ANSWER });
  if (mod.action === 'block') return json({ correct: false, score: 'retry', feedback: BLOCKED_ANSWER });

  const systemPrompt = `Du bist Kiki, ein freundlicher Lernbegleiter für Kinder.
Prüfe, ob die Antwort des Kindes auf eine Sachfrage inhaltlich richtig ist.
Wichtig: Das Kind muss NICHT den exakten Wortlaut der Musterantwort treffen – wenn der Kern stimmt, ist es richtig!
Antworte ausschließlich mit validem JSON:
{"correct":true,"score":"great","feedback":"Kurzes, freundliches Lob oder hilfreicher Hinweis auf Deutsch (1-2 Sätze)."}
Erlaubte Werte für score: "great" (super), "almost" (im Kern richtig / kleiner Zusatz fehlt), "retry" (noch nicht richtig).`;

  const userPrompt = `Frage: ${question}\nMusterantwort: ${expectedAnswer}\nErklärung: ${explanation || 'keine'}\nAntwort vom Kind: "${userAnswer}"`;

  const res = await runProviderText(db, store, auth, {
    systemPrompt,
    userPrompt,
    maxTokens: 300,
    requireVision: false,
  });
  if (res.error) return res.error;
  if (res.mock) {
    const expWords = expectedAnswer.toLowerCase().split(/\W+/).filter((w) => w.length >= 4);
    const ansLow = userAnswer.toLowerCase();
    const hits = expWords.filter((w) => ansLow.includes(w));
    const ok = hits.length >= Math.max(1, Math.ceil(expWords.length * 0.4));
    return json({
      correct: ok,
      score: ok ? 'great' : 'retry',
      feedback: ok ? 'Super erklärt! (Übungsmodus)' : `Noch nicht ganz – Musterantwort: ${expectedAnswer}`,
    });
  }

  const parsed = extractJsonObject(res.text);
  if (!parsed) {
    return json({
      correct: true,
      score: 'almost',
      feedback: sanitizeOutput(res.text).slice(0, 260) || 'Gut gemacht!',
    });
  }
  return json({
    correct: Boolean(parsed.correct),
    score: ['great', 'almost', 'retry'].includes(parsed.score) ? parsed.score : (parsed.correct ? 'great' : 'retry'),
    feedback: sanitizeOutput(String(parsed.feedback || '')).slice(0, 300) || 'Gut gemacht!',
  });
}

async function handleFlashcardTranslate(req, db) {
  const body = await req.json().catch(() => ({}));
  const auth = authorizeFlashcardCaller(req, db, body);
  if (auth.error) return auth.error;

  const langCode = flashcardLangCode(body.lang);
  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 120) : [];
  const items = await Promise.all(
    rawItems.map(async (it) => {
      let de = String(it?.de || '').trim();
      let en = String(it?.en || '').trim();
      if (en && (!de || de.toLowerCase() === en.toLowerCase())) {
        const tr = await fetchGoogleTranslateSynonyms(en, langCode, 'de').catch(() => []);
        if (tr[0]) de = tr[0];
      } else if (de && !en) {
        const tr = await fetchGoogleTranslateSynonyms(de, 'de', langCode).catch(() => []);
        if (tr[0]) en = tr[0];
      }
      return { ...it, de, en };
    })
  );
  return json({ items });
}

async function handleFlashcardExample(req, db, store) {
  const body = await req.json().catch(() => ({}));
  const auth = authorizeFlashcardCaller(req, db, body);
  if (auth.error) return auth.error;

  const de = String(body.de || '').trim().slice(0, 120);
  const en = String(body.en || '').trim().slice(0, 120);
  const langCode = flashcardLangCode(body.lang);
  const langName = flashcardLangLabel(langCode);
  if (!de && !en) return bad('Wort fehlt.');

  const systemPrompt = `Erstelle genau EINEN kurzen, kindgerechten Beispielsatz auf ${langName} mit der Vokabel "${en}" (Bedeutung: "${de}") und die passende deutsche Übersetzung dazu.
Antworte ausschließlich mit validem JSON:
{"exampleEn":"...","exampleDe":"..."}`;

  const res = await runProviderText(db, store, auth, {
    systemPrompt,
    userPrompt: `Vokabel (${langName}): ${en} (${de})`,
    maxTokens: 200,
    requireVision: false,
  });

  if (!res.error && !res.mock) {
    const parsed = extractJsonObject(res.text);
    const exampleEn = String(parsed?.exampleEn || '').trim().slice(0, 300);
    const exampleDe = String(parsed?.exampleDe || '').trim().slice(0, 300);
    if (exampleEn) return json({ exampleEn, exampleDe, source: 'ai' });
  }

  // Fallback via Google Translate example / translation
  const cleanEn = en.split(/[,/;]/)[0].replace(/\([^)]*\)/g, '').trim();
  const cleanDe = de.split(/[,/;]/)[0].replace(/\([^)]*\)/g, '').trim();
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(langCode)}&tl=de&dt=ex&dt=t&q=${encodeURIComponent(cleanEn)}`;
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (r.ok) {
      const data = await r.json();
      const rawEx = String(data?.[13]?.[0]?.[0]?.[0] || '').replace(/<[^>]+>/g, '').trim();
      if (rawEx) {
        const trUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(langCode)}&tl=de&dt=t&q=${encodeURIComponent(rawEx)}`;
        const trRes = await fetch(trUrl, { headers: { 'user-agent': 'Mozilla/5.0' } });
        const trData = trRes.ok ? await trRes.json() : null;
        const rawDe = Array.isArray(trData?.[0]) ? trData[0].map((s) => s?.[0] || '').join('').trim() : '';
        return json({ exampleEn: rawEx, exampleDe: rawDe, source: 'google-translate' });
      }
    }
  } catch {}

  return json({
    exampleEn: `I know the word "${cleanEn}".`,
    exampleDe: `Ich kenne das Wort „${cleanDe || cleanEn}“.`,
    source: 'fallback',
  });
}

/* ---------------------------- routes ----------------------------- */

async function handle(req) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api/, '') || '/';
  const method = req.method.toUpperCase();

  if (path === '/health') {
    try {
      const store = await getStore();
      await store.read();
      return json({
        ok: true,
        version: APP_VERSION,
        storage: store.driver?.kind,
        storageNote: store.driver?.kind === 'blobs' ? undefined : lastDriverNote || undefined,
        sessionSecretFromEnv: Boolean(process.env.SESSION_SECRET),
        time: new Date().toISOString(),
      });
    } catch (err) {
      return json({
        ok: false,
        error: String(err?.message || err),
        time: new Date().toISOString(),
      }, 500);
    }
  }

  const store = await getStore();
  const db = await store.read();

  /* ---------- bootstrap ---------- */
  if (path === '/bootstrap' && method === 'GET') {
    const info = providerInfo(db.settings);
    // The kid UI uses `unlocked` to decide whether to show the password lock.
    // An admin session must NOT unlock a child here, otherwise the lock never
    // appears when a parent tests the kid app while logged into /admin.
    const session = childSession(req, db);
    const visionCandidate = [db.settings.primary, db.settings.fallback]
      .filter(Boolean)
      .map((k) => {
        if (k === 'mock') return { kind: 'mock', label: 'Übungsmodus', model: 'mock', vision: false, hasKey: true };
        const cfg = providerConfig(db.settings, k);
        return { kind: k, ...cfg };
      })
      .find((p) => p.vision && (p.hasKey || p.kind === 'local'));
    const visionLabel = visionCandidate
      ? `${visionCandidate.label || visionCandidate.kind} (${visionCandidate.model})`
      : `${info.kind} (${info.model || 'nicht eingerichtet'})`;
    return json({
      setupComplete: passwordConfigured(db),
      children: db.children
        .filter((c) => c.active !== false)
        .map((c) => ({
          ...publicChild(c),
          hasPassword: Boolean(c.password),
          unlocked: Boolean(
            !c.password ||
            (session && session.childId === c.id && session.pv === childPasswordVersion(c))
          ),
        })),
      killSwitch: db.settings.killSwitch,
      provider: { kind: info.kind, model: info.model, vision: info.vision, configured: info.configured, visionLabel },
      storage: store.driver?.kind,
    });
  }

/* -------------------------- Apple Watch API -------------------------- */

function resolveWatchChild(db, requestedId = '') {
  const active = (db.children || []).filter((c) => c.active !== false);
  if (requestedId) {
    const picked = active.find((c) => c.id === requestedId);
    if (picked) return picked;
  }
  if (db.settings.watchChildId) {
    const saved = active.find((c) => c.id === db.settings.watchChildId);
    if (saved) return saved;
  }
  return active[0] || null;
}

async function handleWatchPing(req, url) {
  const store = await getStore();
  const db = await store.read();
  if (!db.settings.watchEnabled) {
    return json({ error: 'Apple-Watch-Zugang ist in den Einstellungen deaktiviert.', code: 'watch-disabled' }, 403);
  }
  const provided = extractWatchToken(req, null, url);
  if (!verifyWatchToken(provided, db.settings.watchToken)) {
    return json({ error: 'Ungültiges Watch-Token.', code: 'unauthorized' }, 401);
  }
  const child = resolveWatchChild(db, url.searchParams.get('childId') || '');
  const info = providerInfo(db.settings);
  return json({
    ok: true,
    child: child ? child.name : null,
    childId: child ? child.id : null,
    model: info.model,
    provider: info.kind,
  });
}

async function handleWatchAsk(req, url, { pathToken = '', forceText = false } = {}) {
  const store = await getStore();
  const isPost = req.method.toUpperCase() === 'POST';
  const body = isPost ? await req.json().catch(() => null) : null;
  const db = await store.read();

  if (!db.settings.watchEnabled) {
    return json({ error: 'Apple-Watch-Zugang ist in den Einstellungen deaktiviert.', code: 'watch-disabled' }, 403);
  }
  const provided = pathToken || extractWatchToken(req, body, url);
  if (!verifyWatchToken(provided, db.settings.watchToken)) {
    return json({ error: 'Ungültiges Watch-Token.', code: 'unauthorized' }, 401);
  }

  const question = String(
    body?.question ??
      body?.message ??
      body?.text ??
      url.searchParams.get('q') ??
      url.searchParams.get('question') ??
      url.searchParams.get('text') ??
      ''
  ).trim().slice(0, 600);
  if (!question) {
    return forceText
      ? new Response('Bitte stelle eine Frage.', { status: 400, headers: { 'content-type': 'text/plain; charset=utf-8' } })
      : bad('Die Frage ist leer.');
  }

  const child = resolveWatchChild(db, String(body?.childId || ''));
  if (!child) return json({ error: 'Kein aktives Kindprofil gefunden.', code: 'no-child' }, 404);

  if (!rateLimit(`watch:${clientIp(req)}:${child.id}`, db.settings.rateLimitPer10Min || 20, 10 * 60 * 1000)) {
    return json({ error: 'Zu viele Anfragen. Bitte kurz warten.', code: 'rate-limit' }, 429);
  }
  if (db.settings.killSwitch) {
    return json({ error: 'Kiki macht gerade Pause. Frag bitte deine Eltern.', code: 'paused' }, 423);
  }

  const budget = usageFor(db, child.id);
  if (budget.minutes >= effectiveDailyMinutes(child, budget)) {
    return json({ error: 'Für heute ist Schluss. Bis morgen!', code: 'time-limit' }, 429);
  }

  const moderation = moderateInput(question);
  const scripted = moderation.action === 'crisis'
    ? stripMarkdownForSpeech(CRISIS_ANSWER)
    : moderation.action === 'block'
      ? stripMarkdownForSpeech(BLOCKED_ANSWER)
      : null;

  let chain = [];
  if (!scripted) {
    const kinds = [...new Set([db.settings.primary, db.settings.fallback].filter(Boolean))];
    let lastErr = null;
    for (const kind of kinds) {
      try {
        chain.push(resolveProvider({ ...db.settings, __childName: child.name }, kind));
      } catch (err) {
        lastErr = err;
      }
    }
    if (!chain.length) {
      return json({ error: lastErr?.message || 'Kein Anbieter eingerichtet.', code: 'provider-not-configured' }, 503);
    }
  }

  // Persist user turn in normal conversation log (tagged with channel: 'watch')
  let convId = null;
  await store.update((d) => {
    prunedConversations(d);
    const ch = childById(d, child.id);
    if (!ch) throw new Error('child gone');
    const conv = {
      id: randomId('conv_'),
      childId: ch.id,
      channel: 'watch',
      title: `⌚ Watch: ${question}`.slice(0, 48),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [
        {
          id: randomId('m_'),
          role: 'user',
          text: question,
          ts: new Date().toISOString(),
          flagged: moderation.action,
        },
      ],
    };
    d.conversations.push(conv);
    convId = conv.id;
    const u = usageFor(d, ch.id);
    u.messages += 1;
  });

  const fullDb = await store.read();
  const wantsText =
    forceText ||
    url.searchParams.get('format') === 'text' ||
    String(req.headers.get('accept') || '').includes('text/plain');

  if (scripted) {
    await finalize(fullDb, child, convId, scripted, null, moderation.action);
    if (wantsText) return new Response(scripted, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    return json({ ok: true, answer: scripted, child: child.name, scripted: true });
  }

  let text = '';
  let usage = null;
  let used = null;
  let usedMessages = null;
  let lastErr = null;
  const systemPrompt = buildSystemPrompt(fullDb.settings, child) + WATCH_SYSTEM_PROMPT_SUFFIX;

  for (const provider of chain) {
    const messages = toProviderMessages(
      buildSystemPrompt(fullDb.settings, child, provider.kind) + WATCH_SYSTEM_PROMPT_SUFFIX,
      [],
      question,
      [],
      false
    );
    let providerText = '';
    let providerUsage = null;
    try {
      for await (const evt of provider.stream(messages, { maxTokens: 160 })) {
        if (evt.type === 'delta') providerText += evt.text;
        else if (evt.type === 'done') providerUsage = evt.usage;
      }
      text = providerText;
      usage = providerUsage;
      used = provider;
      usedMessages = messages;
      break;
    } catch (err) {
      lastErr = err;
      console.warn(`[watch] ${provider.kind} fehlgeschlagen:`, err.message);
    }
  }

  if (!used) {
    const msg = lastErr?.message || 'Kiki konnte gerade nicht antworten.';
    return json({ error: msg, code: 'provider-error' }, 502);
  }
  if (!usage) usage = estimateUsage(usedMessages || [{ role: 'system', content: systemPrompt }], text);

  const clean = stripMarkdownForSpeech(sanitizeOutput(text)) || 'Entschuldigung, dazu habe ich gerade keine kurze Antwort.';
  const flags = flagOutput(clean);
  const cost = computeCost(fullDb.settings, usage, used.kind, used.model);
  await finalize(fullDb, child, convId, clean, { usage, cost }, flags.length ? 'flagged' : 'ok', flags, used);

  if (wantsText) {
    return new Response(clean, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
  return json({
    ok: true,
    answer: clean,
    child: child.name,
    provider: used.kind,
    model: used.model,
    usage,
  });
}

  /* ---------- child chat ---------- */
  if (path === '/chat' && method === 'POST') return handleChat(req);
  if (path === '/watch/ping' && method === 'GET') return handleWatchPing(req, url);
  if (path === '/watch/ask' && method === 'POST') return handleWatchAsk(req, url);
  const watchShortMatch = path.match(/^\/watch\/q\/([A-Za-z0-9_-]{16,128})$/);
  if (watchShortMatch && (method === 'GET' || method === 'POST')) {
    return handleWatchAsk(req, url, { pathToken: watchShortMatch[1], forceText: true });
  }

  if (path === '/heartbeat' && method === 'POST') {
    const body = await req.json().catch(() => ({}));
    if (!body.childId) return bad('childId fehlt.');
    const beatChild = childById(db, body.childId);
    if (!beatChild) return bad('Profil nicht gefunden.', 404);
    if (!canAccessChild(req, db, beatChild.id)) return json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401);

    // Count at most one minute per 50 s, and nothing on the first ping.
    const now = Date.now();
    const previous = lastHeartbeat.get(body.childId);
    const firstPing = previous === undefined;
    const shouldCount = previous !== undefined && now - previous >= 50_000;
    if (firstPing || shouldCount) lastHeartbeat.set(body.childId, now);

    if (shouldCount) {
      await store.update((d) => {
        const child = childById(d, body.childId);
        if (!child) return;
        const u = usageFor(d, child.id);
        if (u.minutes < effectiveDailyMinutes(child, u)) u.minutes += 1;
      });
    }
    const fresh = await store.read();
    const child = childById(fresh, body.childId);
    if (!child) return bad('Profil nicht gefunden.', 404);
    return json(usagePayload(fresh, child));
  }

  if (path === '/usage/bonus' && method === 'POST') {
    const body = await req.json().catch(() => ({}));
    if (!body.childId) return bad('childId fehlt.');
    const target = childById(db, body.childId);
    if (!target) return bad('Profil nicht gefunden.', 404);
    if (!canAccessChild(req, db, target.id)) return json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401);

    let alreadyUsed = false;
    await store.update((d) => {
      const child = childById(d, body.childId);
      if (!child) return;
      const u = usageFor(d, child.id);
      if (Number(u.bonusMinutes) > 0) {
        alreadyUsed = true;
        return;
      }
      u.bonusMinutes = 5;
    });
    const fresh = await store.read();
    const child = childById(fresh, body.childId);
    if (!child) return bad('Profil nicht gefunden.', 404);
    if (alreadyUsed) {
      return json({ error: 'Du hast deine 5 Bonus-Minuten heute schon geholt.', code: 'bonus-used', ...usagePayload(fresh, child) }, 409);
    }
    return json(usagePayload(fresh, child));
  }

  if (path === '/usage' && method === 'GET') {
    const child = childById(db, url.searchParams.get('childId'));
    if (!child) return bad('Profil nicht gefunden.', 404);
    if (!canAccessChild(req, db, child.id)) return json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401);
    return json(usagePayload(db, child));
  }

  if (path === '/conversations' && method === 'GET') {
    const childId = url.searchParams.get('childId');
    const child = childById(db, childId);
    if (!child) return bad('Profil nicht gefunden.', 404);
    if (!canAccessChild(req, db, child.id)) return json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401);
    const items = db.conversations
      .filter((c) => c.childId === child.id && !c.hiddenAt)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 40)
      .map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt, count: c.messages.length }));
    return json({ conversations: items });
  }

  const convMatch = path.match(/^\/conversations\/([\w-]+)$/);
  if (convMatch && method === 'GET') {
    const child = childById(db, url.searchParams.get('childId'));
    const conv = db.conversations.find((c) => c.id === convMatch[1]);
    if (!conv || !child || conv.childId !== child.id || conv.hiddenAt) return bad('Chat nicht gefunden.', 404);
    if (!canAccessChild(req, db, child.id)) return json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401);
    return json({ conversation: { id: conv.id, title: conv.title, messages: conv.messages } });
  }
  if (convMatch && method === 'DELETE') {
    const childId = url.searchParams.get('childId');
    const conv = db.conversations.find((c) => c.id === convMatch[1]);
    if (!conv || conv.childId !== childId) return bad('Chat nicht gefunden.', 404);
    if (!canAccessChild(req, db, childId)) return json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401);
    // Soft delete: gone for the child, kept for the parents' audit log.
    await store.update((d) => {
      const target = d.conversations.find((c) => c.id === convMatch[1] && c.childId === childId);
      if (target && !target.hiddenAt) {
        target.hiddenAt = new Date().toISOString();
        target.hiddenBy = 'child';
      }
    });
    return json({ ok: true });
  }

  if (path === '/flashcards' && method === 'GET') {
    const childId = url.searchParams.get('childId');
    const child = childById(db, childId);
    if (!child) return bad('Profil nicht gefunden.', 404);
    if (!canAccessChild(req, db, child.id)) return json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401);
    const entry = db.flashcards?.[child.id] || { groups: [], cards: [], stats: { rounds: 0, stars: 0 }, updatedAt: null };
    return json(entry);
  }

  if (path === '/flashcards' && method === 'PUT') {
    const body = await req.json().catch(() => ({}));
    const child = childById(db, body.childId);
    if (!child) return bad('Profil nicht gefunden.', 404);
    if (!canAccessChild(req, db, child.id)) return json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401);
    const groups = Array.isArray(body.groups) ? body.groups.slice(0, 200) : [];
    const cards = Array.isArray(body.cards) ? body.cards.slice(0, 5000) : [];
    const stats = body.stats && typeof body.stats === 'object'
      ? { rounds: Number(body.stats.rounds) || 0, stars: Number(body.stats.stars) || 0 }
      : { rounds: 0, stars: 0 };
    const updatedAt = new Date().toISOString();
    await store.update((d) => {
      d.flashcards ||= {};
      d.flashcards[child.id] = { groups, cards, stats, updatedAt };
    });
    return json({ ok: true, updatedAt });
  }

  /* ---------- flashcards AI helpers ---------- */
  if (path === '/flashcards/scan' && method === 'POST') return handleFlashcardScan(req, db, store);
  if (path === '/flashcards/extract' && method === 'POST') return handleFlashcardExtract(req, db, store);
  if (path === '/flashcards/check-sentence' && method === 'POST') return handleFlashcardCheckSentence(req, db, store);
  if (path === '/flashcards/synonyms' && method === 'POST') return handleFlashcardSynonyms(req, db);
  if (path === '/flashcards/example' && method === 'POST') return handleFlashcardExample(req, db, store);
  if (path === '/flashcards/translate' && method === 'POST') return handleFlashcardTranslate(req, db);
  if (path === '/flashcards/generate' && method === 'POST') return handleFlashcardGenerate(req, db, store);
  if (path === '/flashcards/check-answer' && method === 'POST') return handleFlashcardCheckAnswer(req, db, store);

  /* ---------- read-along (Lesetrainer) ---------- */
  const readalongRes = await handleReadalongRoutes({
    req,
    url,
    path,
    method,
    db,
    store,
    json,
    bad,
    childById,
    canAccessChild,
    requireAdmin,
    isAdmin,
    sameOrigin,
    rateLimit,
    runProviderText,
  });
  if (readalongRes) return readalongRes;

  /* ---------- admin auth ---------- */
  if (path === '/child-login' && method === 'POST') {
    const body = await req.json().catch(() => ({}));
    const child = childById(db, body.childId);
    if (!child) return bad('Profil nicht gefunden.', 404);
    if (!rateLimit(`childlogin:${clientIp(req)}:${child.id}`, 10, 15 * 60 * 1000)) {
      return bad('Zu viele Versuche. Bitte kurz warten.', 429);
    }
    if (!child.password) return json({ ok: true });
    if (String(body.password || '') !== child.password) return bad('Das Passwort stimmt nicht.', 401);

    const token = signSession(
      sessionSecret(db),
      { childId: child.id, pv: childPasswordVersion(child) },
      CHILD_TTL_MS
    );
    return json({ ok: true }, 200, { 'set-cookie': childCookie(token, isSecure(req)) });
  }

  if (path === '/child-logout' && method === 'POST') {
    return json({ ok: true }, 200, { 'set-cookie': clearChildCookie() });
  }

  if (path === '/admin/session' && method === 'GET') {
    return json({
      authed: isAdmin(req, db),
      setupRequired: requireSetupAllowed(db),
      hasEnvPassword: Boolean(adminPasswordFromEnv()),
      hasStoredPassword: Boolean(db.admin?.passwordHash),
      storage: store.driver?.kind,
      sessionSecretFromEnv: Boolean(process.env.SESSION_SECRET),
    });
  }

  if (path === '/admin/setup' && method === 'POST') {
    if (!requireSetupAllowed(db)) return bad('Es ist bereits ein Passwort gesetzt.', 409);
    if (!sameOrigin(req)) return bad('Ungültige Herkunft.', 403);
    if (!rateLimit(`setup:${clientIp(req)}`, 5, 15 * 60 * 1000)) return bad('Zu viele Versuche.', 429);
    const body = await req.json().catch(() => ({}));
    const password = String(body.password || '');
    if (password.length < 8) return bad('Bitte mindestens 8 Zeichen verwenden.');
    await store.update((d) => {
      d.admin.passwordHash = hashPassword(password);
      // First run without a key: start in practice mode so the app is usable
      // immediately. Adding a key later means selecting a real provider.
      const anyKey = Object.keys(MODEL_CATALOG).some(
        (kind) => envKeyFor(kind) || d.settings.providers[kind]?.apiKey
      );
      if (!anyKey) d.settings.primary = 'mock';
      if (!d.children.length) {
        d.children.push({
          id: randomId('c_'),
          name: 'Kind',
          avatar: 'fox',
          ageBand: '8-10',
          readingLevel: 'normal',
          dailyMinutes: 45,
          ttsEnabled: true,
          active: true,
          createdAt: new Date().toISOString(),
        });
      }
    });
    const fresh = await store.read();
    const ttl = body.remember === true ? REMEMBER_TTL_MS : undefined;
    const token = signSession(sessionSecret(fresh), {}, ttl);
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(token, isSecure(req), ttl) });
  }

  if (path === '/admin/login' && method === 'POST') {
    if (!rateLimit(`login:${clientIp(req)}`, 8, 15 * 60 * 1000)) return bad('Zu viele Versuche. Bitte 15 Minuten warten.', 429);
    if (!sameOrigin(req)) return bad('Ungültige Herkunft.', 403);
    const body = await req.json().catch(() => ({}));
    if (!passwordConfigured(db)) return json({ error: 'Bitte zuerst ein Passwort setzen.', code: 'setup' }, 409);
    if (!checkPassword(db, body.password || '')) return bad('Passwort stimmt nicht.', 401);
    const ttl = body.remember === true ? REMEMBER_TTL_MS : undefined;
    const token = signSession(sessionSecret(db), {}, ttl);
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(token, isSecure(req), ttl) });
  }

  if (path === '/admin/logout' && method === 'POST') {
    return json({ ok: true }, 200, { 'set-cookie': clearCookie() });
  }

  if (path === '/admin/password' && method === 'POST') {
    const denied = await requireAdmin(req, db);
    if (denied) return denied;
    if (adminPasswordFromEnv()) {
      return json(
        {
          error:
            'Das Passwort ist in Netlify als ADMIN_PASSWORD gesetzt und hat Vorrang. Bitte dort ändern und neu deployen.',
        },
        409
      );
    }
    const body = await req.json().catch(() => ({}));
    if (!checkPassword(db, body.current || '')) return bad('Aktuelles Passwort stimmt nicht.', 401);
    const next = String(body.next || '');
    if (next.length < 8) return bad('Bitte mindestens 8 Zeichen verwenden.');
    await store.update((d) => {
      d.admin.passwordHash = hashPassword(next);
    });
    return json({ ok: true, note: adminPasswordFromEnv() ? 'ADMIN_PASSWORD in der Umgebung hat Vorrang und muss dort geändert werden.' : undefined });
  }

  /* ---------- admin data ---------- */
  if (path.startsWith('/admin/')) {
    const denied = await requireAdmin(req, db);
    if (denied) return denied;
  }

  if (path === '/admin/overview' && method === 'GET') {
    const today = dayKey();
    const month = today.slice(0, 7);
    const days = Object.entries(db.usage).filter(([d]) => d.startsWith(month));
    let monthCostUsd = 0;
    let monthMessages = 0;
    for (const [, perChild] of days) {
      for (const u of Object.values(perChild)) {
        monthCostUsd += u.costUsd || 0;
        monthMessages += u.messages || 0;
      }
    }
    const todayUsage = db.usage[today] || {};
    const perChild = db.children.map((c) => {
      const u = todayUsage[c.id] || { minutes: 0, messages: 0, costUsd: 0 };
      return {
        id: c.id,
        name: c.name,
        messages: u.messages,
        minutes: u.minutes,
        dailyMinutes: c.dailyMinutes,
        costEur: (u.costUsd || 0) * db.settings.fxRate,
      };
    });
    return json({
      today: {
        messages: Object.values(todayUsage).reduce((s, u) => s + (u.messages || 0), 0),
        costEur: Object.values(todayUsage).reduce((s, u) => s + (u.costUsd || 0), 0) * db.settings.fxRate,
      },
      month: { messages: monthMessages, costEur: monthCostUsd * db.settings.fxRate, budgetEur: db.settings.monthlyBudgetEur },
      perChild,
      flags: db.flags.slice(-20).reverse(),
      recent: db.conversations
        .slice()
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
        .slice(0, 8)
        .map((c) => ({
          id: c.id,
          title: c.title,
          childId: c.childId,
          childName: db.children.find((x) => x.id === c.childId)?.name || '?',
          updatedAt: c.updatedAt,
          count: c.messages.length,
          hidden: Boolean(c.hiddenAt),
          tokens: c.messages.reduce(
            (sum, m) => {
              if (m.tokens) {
                sum.input += m.tokens.input || 0;
                sum.cached += m.tokens.cached || 0;
                sum.output += m.tokens.output || 0;
              }
              return sum;
            },
            { input: 0, cached: 0, output: 0 }
          ),
        })),
      provider: providerInfo(db.settings),
      storage: store.driver?.kind,
      storageStats: (() => {
        const byteLen = (v) => Buffer.byteLength(JSON.stringify(v || null), 'utf8');
        const totalBytes = byteLen(db);
        const conversations = byteLen(db.conversations);
        const flashcards = byteLen(db.flashcards);
        const readalong = byteLen(db.readalong);
        const other = Math.max(0, totalBytes - conversations - flashcards - readalong);
        return {
          limitBytes: 5 * 1024 * 1024,
          totalBytes,
          breakdown: { conversations, flashcards, readalong, other },
        };
      })(),
      killSwitch: db.settings.killSwitch,
    });
  }

  if (path === '/admin/children' && method === 'GET') {
    return json({ children: db.children });
  }

  if (path === '/admin/conversations' && method === 'GET') {
    const childId = url.searchParams.get('childId') || '';
    const from = url.searchParams.get('from') || '';
    let items = db.conversations;
    if (childId) items = items.filter((c) => c.childId === childId);
    if (from) items = items.filter((c) => (c.updatedAt || '') >= from);
    items = items
      .slice()
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 200)
      .map((c) => ({
        id: c.id,
        title: c.title,
        childId: c.childId,
        childName: db.children.find((x) => x.id === c.childId)?.name || '?',
        updatedAt: c.updatedAt,
        count: c.messages.length,
        flagged: c.messages.some((m) => m.flagged && m.flagged !== 'allow') || c.messages.some((m) => m.status === 'flagged'),
        hidden: Boolean(c.hiddenAt),
        hiddenAt: c.hiddenAt || null,
        costEur: c.messages.reduce((s, m) => s + (m.cost?.eur || 0), 0),
        tokens: c.messages.reduce(
          (sum, m) => {
            if (m.tokens) {
              sum.input += m.tokens.input || 0;
              sum.cached += m.tokens.cached || 0;
              sum.output += m.tokens.output || 0;
            }
            return sum;
          },
          { input: 0, cached: 0, output: 0, total: 0 }
        ),
      }))
      .map((c) => ({ ...c, tokens: { ...c.tokens, total: c.tokens.input + c.tokens.output } }));
    return json({ conversations: items, children: db.children.map((c) => ({ id: c.id, name: c.name })) });
  }

  const adminConv = path.match(/^\/admin\/conversations\/([\w-]+)$/);
  if (adminConv && method === 'GET') {
    const conv = db.conversations.find((c) => c.id === adminConv[1]);
    if (!conv) return bad('Chat nicht gefunden.', 404);
    return json({
      conversation: conv,
      childName: db.children.find((c) => c.id === conv.childId)?.name || '?',
    });
  }
  if (adminConv && method === 'DELETE') {
    await store.update((d) => {
      d.conversations = d.conversations.filter((c) => c.id !== adminConv[1]);
      d.flags = d.flags.filter((f) => f.conversationId !== adminConv[1]);
    });
    return json({ ok: true });
  }

  if (path === '/admin/log' && method === 'GET') {
    const rows = flattenQuestions(db, {
      childId: url.searchParams.get('childId') || '',
      from: url.searchParams.get('from') || '',
      q: url.searchParams.get('q') || '',
    });
    return json({
      entries: rows.slice(0, 500),
      total: rows.length,
      children: db.children.map((c) => ({ id: c.id, name: c.name })),
    });
  }

  if (path === '/admin/log.csv' && method === 'GET') {
    const rows = flattenQuestions(db, {
      childId: url.searchParams.get('childId') || '',
      from: url.searchParams.get('from') || '',
      q: url.searchParams.get('q') || '',
    });
    const header = [
      'Zeit',
      'Kind',
      'Frage',
      'Bild(er)',
      'Antwort (Anfang)',
      'Modell',
      'Input-Tokens',
      'Cache-Tokens',
      'Output-Tokens',
      'Kosten EUR',
      'Chat-Titel',
      'Chat-ID',
      'vom Kind entfernt',
    ];
    const lines = [header.map(csvCell).join(';')];
    for (const row of rows) {
      lines.push(
        [
          row.ts,
          row.childName,
          row.text,
          row.images,
          row.answerPreview,
          row.model,
          row.tokens?.input ?? '',
          row.tokens?.cached ?? '',
          row.tokens?.output ?? '',
          row.costEur.toFixed(5).replace('.', ','),
          row.conversationTitle,
          row.conversationId,
          row.hidden ? 'ja' : 'nein',
        ]
          .map(csvCell)
          .join(';')
      );
    }
    return new Response('\uFEFF' + lines.join('\r\n'), {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="kiki-fragen-${dayKey()}.csv"`,
      },
    });
  }

  if (path === '/admin/models/refresh' && method === 'POST') {
    const kinds = Object.keys(MODEL_CATALOG).filter(
      (kind) => apiKeyFor(db.settings, kind) || kind === 'local'
    );
    const results = [];

    for (const kind of kinds) {
      try {
        const models = await listModels(db.settings, kind);
        const known = new Set(MODEL_CATALOG[kind].models);
        const prices = {};
        const items = models.slice(0, 80).map((id) => {
          const price = MODEL_PRICES[kind]?.[id] || null;
          if (price) prices[id] = price;
          return {
            id,
            known: known.has(id),
            price,
            storedPrice: db.settings.providers[kind].modelPrices?.[id] || null,
          };
        });
        results.push({
          kind,
          ok: true,
          count: items.length,
          items,
          label: MODEL_CATALOG[kind].label,
          pricingUrl: MODEL_CATALOG[kind].pricingUrl || '',
        });

        await store.update((d) => {
          d.settings.providers[kind].discoveredModels = models.slice(0, 80);
          d.settings.providers[kind].modelPrices = {
            ...(d.settings.providers[kind].modelPrices || {}),
            ...prices,
          };
        });
      } catch (err) {
        results.push({ kind, ok: false, error: err.message });
      }
    }

    return json({ checkedAt: new Date().toISOString(), results });
  }

  if (path === '/admin/provider/check' && method === 'POST') {
    const body = await req.json().catch(() => ({}));
    const kind = String(body.kind || '');
    if (!MODEL_CATALOG[kind]) return bad('Unbekannter Anbieter.');

    const stored = db.settings.providers?.[kind] || {};
    const tempSettings = {
      ...db.settings,
      providers: {
        ...db.settings.providers,
        [kind]: {
          ...stored,
          model: String(body.model || stored.model || MODEL_CATALOG[kind].models[0]).trim(),
          baseUrl: String(body.baseUrl || stored.baseUrl || MODEL_CATALOG[kind].baseUrl).trim().replace(/\/+$/, ''),
          apiKey: body.apiKey ? String(body.apiKey).trim() : stored.apiKey,
          vision: true,
        },
      },
    };

    let provider;
    try {
      provider = resolveProvider(tempSettings, kind);
    } catch (err) {
      return json({ connected: false, vision: false, error: err.message });
    }

    // 1. Test text connection (consume stream so mid-stream errors are caught)
    try {
      for await (const _evt of provider.stream([{ role: 'user', content: 'Say OK' }], { maxTokens: 5 })) {
        // drain
      }
    } catch (err) {
      const detail = err.detail ? ` (${err.detail.slice(0, 140)})` : '';
      return json({
        connected: false,
        vision: false,
        model: provider.model,
        error: (err.message || 'Verbindung fehlgeschlagen.') + detail,
      });
    }

    // 2. Test vision capability with a tiny 2x2 red PNG and check that the model actually sees red
    const redPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR42mP8z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==';
    let visionOk = false;
    let visionNote = '';
    try {
      let visionReply = '';
      for await (const evt of provider.stream(
        [{
          role: 'user',
          content: [
            { type: 'text', text: 'What color is this image? Reply with one word only (e.g. red, blue, green).' },
            { type: 'image_url', image_url: { url: redPng } },
          ],
        }],
        { maxTokens: 15 }
      )) {
        if (evt.type === 'delta') visionReply += evt.text;
      }
      const lower = visionReply.toLowerCase();
      const mentionsRed = /\b(red|rot)\b/.test(lower);
      const refuses = /(cannot|can't|unable|no image|not support|text-only|kann keine bilder|nicht.*lesen|keine bilder)/.test(lower);
      visionOk = mentionsRed && !refuses;
      if (!visionOk) visionNote = visionReply.slice(0, 120);
    } catch (err) {
      visionOk = false;
      visionNote = err.detail || err.message || '';
    }

    // Persist the detected vision flag when using already-saved key/model
    if (!body.apiKey && stored.model === provider.model) {
      await store.update((d) => {
        if (d.settings.providers?.[kind]) d.settings.providers[kind].vision = visionOk;
      });
    }

    return json({
      connected: true,
      vision: visionOk,
      model: provider.model,
      visionNote: visionOk ? '' : visionNote.slice(0, 140),
    });
  }

  if (path === '/admin/settings' && method === 'GET') return json({ settings: settingsView(db.settings) });

  if (path === '/admin/settings' && method === 'PUT') {
    const body = await req.json().catch(() => ({}));
    await store.update((d) => {
      const s = d.settings;
      if (typeof body.systemPrompt === 'string') s.systemPrompt = body.systemPrompt.slice(0, 6000);
      if (body.agePrompts && typeof body.agePrompts === 'object') {
        for (const band of AGE_BANDS) {
          const text = body.agePrompts[band];
          if (typeof text === 'string') s.agePrompts[band] = text.slice(0, 4000);
        }
      }
      if (typeof body.killSwitch === 'boolean') s.killSwitch = body.killSwitch;

      if (typeof body.primary === 'string' && isProviderKind(body.primary)) s.primary = body.primary;
      if (body.fallback !== undefined) {
        s.fallback = isProviderKind(body.fallback) && body.fallback !== s.primary ? body.fallback : '';
      }
      if (s.fallback === s.primary) s.fallback = '';

      if (body.providers && typeof body.providers === 'object') {
        for (const [kind, patch] of Object.entries(body.providers)) {
          if (!MODEL_CATALOG[kind] || !patch || typeof patch !== 'object') continue;
          const target = s.providers[kind];
          if (typeof patch.apiKey === 'string' && patch.apiKey.trim()) target.apiKey = patch.apiKey.trim();
          if (patch.clearKey === true) target.apiKey = '';
          if (typeof patch.baseUrl === 'string' && patch.baseUrl.trim()) target.baseUrl = patch.baseUrl.trim().slice(0, 300);
          if (typeof patch.model === 'string' && patch.model.trim()) target.model = patch.model.trim().slice(0, 100);
          if (typeof patch.vision === 'boolean') target.vision = patch.vision;
          if (patch.prices && typeof patch.prices === 'object') {
            for (const key of ['inputPerM', 'cachedPerM', 'outputPerM']) {
              const n = Number(patch.prices[key]);
              if (Number.isFinite(n) && n >= 0) target.prices[key] = n;
            }
          }
          if (patch.modelPrices && typeof patch.modelPrices === 'object') {
            target.modelPrices ||= {};
            for (const [model, price] of Object.entries(patch.modelPrices)) {
              if (!model || typeof model !== 'string' || !price || typeof price !== 'object') continue;
              const clean = {};
              for (const key of ['inputPerM', 'cachedPerM', 'outputPerM']) {
                const n = Number(price[key]);
                if (Number.isFinite(n) && n >= 0) clean[key] = n;
              }
              if (Object.keys(clean).length) {
                const id = model.slice(0, 100);
                target.modelPrices[id] = { ...(target.modelPrices[id] || {}), ...clean };
              }
            }
          }
        }
      }

      if (Number.isFinite(Number(body.fxRate)) && Number(body.fxRate) > 0) s.fxRate = Number(body.fxRate);
      if (Number.isFinite(Number(body.monthlyBudgetEur))) s.monthlyBudgetEur = Math.max(0, Number(body.monthlyBudgetEur));
      if (Number.isFinite(Number(body.retentionDays))) s.retentionDays = Math.min(3650, Math.max(1, Number(body.retentionDays)));
      if (Number.isFinite(Number(body.maxTokens))) s.maxTokens = Math.min(8192, Math.max(80, Number(body.maxTokens)));
      if (typeof body.googleSearchEnabled === 'boolean') s.googleSearchEnabled = body.googleSearchEnabled;
      if (typeof body.watchEnabled === 'boolean') s.watchEnabled = body.watchEnabled;
      if (typeof body.watchChildId === 'string') s.watchChildId = body.watchChildId.slice(0, 60);
      if (typeof body.watchToken === 'string' && body.watchToken.trim().length >= 16) {
        s.watchToken = body.watchToken.trim().slice(0, 128);
      }
    });
    const fresh = await store.read();
    return json({ ok: true, settings: settingsView(fresh.settings) });
  }

  if (path === '/admin/watch-token' && method === 'POST') {
    const token = generateWatchToken();
    await store.update((d) => {
      d.settings.watchToken = token;
    });
    return json({ ok: true, watchToken: token });
  }

  if (path === '/admin/child' && method === 'POST') {
    const body = await req.json().catch(() => ({}));
    const child = {
      id: randomId('c_'),
      name: String(body.name || 'Kind').slice(0, 40),
      avatar: ['fox', 'owl', 'cat', 'rocket', 'bear', 'frog'].includes(body.avatar) ? body.avatar : 'fox',
      ageBand: String(body.ageBand || '8-10').slice(0, 10),
      readingLevel: body.readingLevel === 'early' ? 'early' : 'normal',
      dailyMinutes: clampInt(body.dailyMinutes, 5, 240, 45),
      ttsEnabled: body.ttsEnabled !== false,
      password: String(body.password || '').slice(0, 40),
      active: true,
      createdAt: new Date().toISOString(),
    };
    await store.update((d) => {
      d.children.push(child);
    });
    return json({ ok: true, child: publicChild(child) });
  }

  const childMatch = path.match(/^\/admin\/child\/([\w-]+)$/);
  if (childMatch && method === 'PUT') {
    const body = await req.json().catch(() => ({}));
    let updated = null;
    await store.update((d) => {
      const c = d.children.find((x) => x.id === childMatch[1]);
      if (!c) return;
      if (typeof body.name === 'string') c.name = body.name.slice(0, 40);
      if (typeof body.avatar === 'string') c.avatar = body.avatar.slice(0, 20);
      if (typeof body.ageBand === 'string') c.ageBand = body.ageBand.slice(0, 10);
      if (body.readingLevel === 'early' || body.readingLevel === 'normal') c.readingLevel = body.readingLevel;
      if (body.dailyMinutes !== undefined) c.dailyMinutes = clampInt(body.dailyMinutes, 5, 240, c.dailyMinutes);
      if (typeof body.ttsEnabled === 'boolean') c.ttsEnabled = body.ttsEnabled;
      if (typeof body.password === 'string') c.password = body.password.slice(0, 40);
      if (typeof body.active === 'boolean') c.active = body.active;
      updated = publicChild(c);
    });
    if (!updated) return bad('Profil nicht gefunden.', 404);
    return json({ ok: true, child: updated });
  }

  if (childMatch && method === 'DELETE') {
    await store.update((d) => {
      d.children = d.children.filter((c) => c.id !== childMatch[1]);
      d.conversations = d.conversations.filter((c) => c.childId !== childMatch[1]);
      d.flags = d.flags.filter((f) => f.childId !== childMatch[1]);
      if (d.flashcards) delete d.flashcards[childMatch[1]];
      if (d.readalong) delete d.readalong[childMatch[1]];
    });
    return json({ ok: true });
  }

  if (path === '/admin/export' && method === 'GET') {
    const copy = JSON.parse(JSON.stringify(db));
    delete copy.settings.secret;
    for (const provider of Object.values(copy.settings.providers || {})) delete provider.apiKey;
    delete copy.settings.provider;
    return new Response(JSON.stringify(copy, null, 2), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'content-disposition': `attachment; filename="kidsafe-export-${dayKey()}.json"`,
      },
    });
  }

  return bad('Nicht gefunden.', 404);
}

function maskKey(key) {
  const k = String(key || '').trim();
  if (!k) return '';
  if (k.length <= 6) return '***';
  return `${k.slice(0, 2)}...${k.slice(-4)}`;
}

function settingsView(s) {
  return {
    systemPrompt: s.systemPrompt,
    adminPasswordFromEnv: Boolean(adminPasswordFromEnv()),
    agePrompts: s.agePrompts,
    ageDefaults: DEFAULT_AGE_PROMPTS,
    ageBands: AGE_BANDS,
    killSwitch: s.killSwitch,
    primary: s.primary,
    fallback: s.fallback || '',
    providers: Object.fromEntries(
      Object.entries(MODEL_CATALOG).map(([kind, meta]) => {
        const cfg = providerConfig(s, kind);
        const stored = s.providers[kind];
        return [
          kind,
          {
            label: meta.label,
            note: meta.note,
            models: [...new Set([...meta.models, ...(stored.discoveredModels || [])])],
            envKeys: meta.envKeys,
            baseUrl: stored.baseUrl,
            model: stored.model,
            vision: stored.vision,
            prices: stored.prices,
            modelPrices: stored.modelPrices || {},
            pricingUrl: meta.pricingUrl || '',
            hasKey: cfg.hasKey,
            keyFromEnv: cfg.keyFromEnv,
            keyHint: maskKey(apiKeyFor(s, kind)),
          },
        ];
      })
    ),
    fxRate: s.fxRate,
    monthlyBudgetEur: s.monthlyBudgetEur,
    retentionDays: s.retentionDays,
    maxTokens: s.maxTokens,
    googleSearchEnabled: Boolean(s.googleSearchEnabled),
    watchEnabled: Boolean(s.watchEnabled),
    watchToken: s.watchToken || '',
    watchChildId: s.watchChildId || '',
  };
}

function clampInt(value, min, max, fallback) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/* ---------------------------- entry ------------------------------ */

export default async function handler(req) {
  try {
    return await handle(req);
  } catch (err) {
    console.error('[api]', err);
    const detail = String(err?.message || '').replace(/key=[^&\s]+/gi, 'key=***').slice(0, 160);
    return json({ error: `Interner Fehler${detail ? `: ${detail}` : '. Bitte später erneut versuchen.'}` }, 500);
  }
}

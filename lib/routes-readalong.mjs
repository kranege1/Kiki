import { usageFor } from './store.mjs';
import { apiKeyFor, computeCost } from './providers.mjs';
import { IMAGE_UNSUPPORTED_ANSWER } from './safety.mjs';

const DEFAULT_STATS = { points: 0, stars: 0, wordsRead: 0, textsCompleted: 0, bestStreak: 0 };

function authorizeReadalongCaller(req, db, body, { json, childById, canAccessChild, isAdmin, sameOrigin, rateLimit }) {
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
  if (!rateLimit(`ra:${child.id}`, rate, 10 * 60 * 1000)) {
    return { error: json({ error: 'Kurz durchatmen – gleich geht es weiter.', code: 'rate' }, 429) };
  }
  const u = usageFor(db, child.id);
  if (u.minutes >= child.dailyMinutes) {
    return { error: json({ error: 'Deine Lernzeit für heute ist um.', code: 'time_limit' }, 429) };
  }
  if (u.messages >= child.dailyMessageLimit) {
    return { error: json({ error: 'Du hast heute schon alle Fragen verbraucht.', code: 'message_limit' }, 429) };
  }
  return { ok: true, isAdmin: false, child };
}

function wrapPcmAsWav(pcmBuf, sampleRate) {
  const wavHeader = Buffer.alloc(44);
  wavHeader.write('RIFF', 0);
  wavHeader.writeUInt32LE(36 + pcmBuf.length, 4);
  wavHeader.write('WAVE', 8);
  wavHeader.write('fmt ', 12);
  wavHeader.writeUInt32LE(16, 16);
  wavHeader.writeUInt16LE(1, 20);
  wavHeader.writeUInt16LE(1, 22);
  wavHeader.writeUInt32LE(sampleRate, 24);
  wavHeader.writeUInt32LE(sampleRate * 2, 28);
  wavHeader.writeUInt16LE(2, 32);
  wavHeader.writeUInt16LE(16, 34);
  wavHeader.write('data', 36);
  wavHeader.writeUInt32LE(pcmBuf.length, 40);
  return Buffer.concat([wavHeader, pcmBuf]).toString('base64');
}

function estimateTtsUsage(ttsJson, text, inline, pcmLength) {
  const meta = ttsJson?.usageMetadata;
  if (meta && (meta.promptTokenCount || meta.candidatesTokenCount)) {
    const promptTokens = Number(meta.promptTokenCount || 0);
    const completionTokens = Number(
      meta.candidatesTokenCount || Math.max(0, (meta.totalTokenCount || 0) - promptTokens)
    );
    return { prompt_tokens: promptTokens, completion_tokens: completionTokens };
  }
  const rateMatch = String(inline.mimeType || '').match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const durationSec = pcmLength > 0 ? pcmLength / (sampleRate * 2) : Math.max(1, text.length / 15);
  return {
    prompt_tokens: Math.ceil(text.length / 4),
    completion_tokens: Math.max(1, Math.round(durationSec * 32)),
    estimated: true,
  };
}

export async function handleReadalongRoutes(ctx) {
  const {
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
  } = ctx;

  if (!path.startsWith('/readalong')) return null;

  if (path === '/readalong' && method === 'GET') {
    const childId = url.searchParams.get('childId');
    const child = childById(db, childId);
    if (!child) return bad('Profil nicht gefunden.', 404);
    if (!canAccessChild(req, db, child.id)) return json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401);
    const entry = db.readalong?.[child.id] || {
      texts: [],
      folders: [],
      rewards: null,
      stats: { ...DEFAULT_STATS },
      redemptions: [],
      updatedAt: null,
    };
    return json(entry);
  }

  if (path === '/readalong' && method === 'PUT') {
    const body = await req.json().catch(() => ({}));
    const child = childById(db, body.childId);
    if (!child) return bad('Profil nicht gefunden.', 404);
    if (!canAccessChild(req, db, child.id)) return json({ error: 'Bitte zuerst anmelden.', code: 'locked' }, 401);
    const texts = Array.isArray(body.texts) ? body.texts.slice(0, 200) : [];
    const folders = Array.isArray(body.folders)
      ? [...new Set(body.folders.map((f) => String(f || '').trim().slice(0, 40)).filter(Boolean))].slice(0, 50)
      : [];
    const s = body.stats && typeof body.stats === 'object' ? body.stats : {};
    const stats = {
      points: Math.max(0, Number(s.points) || 0),
      stars: Math.max(0, Number(s.stars) || 0),
      wordsRead: Math.max(0, Number(s.wordsRead) || 0),
      textsCompleted: Math.max(0, Number(s.textsCompleted) || 0),
      bestStreak: Math.max(0, Number(s.bestStreak) || 0),
    };
    const updatedAt = new Date().toISOString();
    await store.update((d) => {
      d.readalong ||= {};
      const prev = d.readalong[child.id] || {};
      d.readalong[child.id] = {
        texts,
        folders,
        rewards: Array.isArray(prev.rewards) ? prev.rewards : null,
        stats,
        redemptions: Array.isArray(prev.redemptions) ? prev.redemptions : [],
        updatedAt,
      };
    });
    return json({ ok: true, updatedAt });
  }

  if (path === '/readalong/shop' && method === 'PUT') {
    const denied = await requireAdmin(req, db);
    if (denied) return denied;
    const body = await req.json().catch(() => ({}));
    const child = childById(db, body.childId);
    if (!child) return bad('Profil nicht gefunden.', 404);
    const rewards = Array.isArray(body.rewards)
      ? body.rewards
          .slice(0, 50)
          .map((r) => ({
            id: String(r.id || `rew-${Date.now()}`),
            title: String(r.title || '').trim().slice(0, 80),
            cost: Math.max(10, Math.round(Number(r.cost) || 100)),
            icon: String(r.icon || '🎁').slice(0, 8),
          }))
          .filter((r) => r.title)
      : [];
    const updatedAt = new Date().toISOString();
    await store.update((d) => {
      d.readalong ||= {};
      const prev = d.readalong[child.id] || { texts: [], stats: { ...DEFAULT_STATS }, redemptions: [] };
      d.readalong[child.id] = { ...prev, rewards, updatedAt };
    });
    return json({ ok: true, rewards, updatedAt });
  }

  if (path === '/readalong/redeem' && method === 'POST') {
    const denied = await requireAdmin(req, db);
    if (denied) return denied;
    const body = await req.json().catch(() => ({}));
    const child = childById(db, body.childId);
    if (!child) return bad('Profil nicht gefunden.', 404);
    const title = String(body.title || '').trim().slice(0, 80);
    const cost = Math.max(1, Math.round(Number(body.cost) || 0));
    if (!title || !cost) return bad('Belohnung ungültig.');
    const cur = db.readalong?.[child.id] || { stats: { points: 0 } };
    if ((cur.stats?.points || 0) < cost) return bad('Nicht genug Punkte für diese Belohnung.');
    const entry = {
      id: `red-${Date.now()}`,
      rewardId: String(body.rewardId || ''),
      title,
      cost,
      redeemedAt: new Date().toISOString(),
    };
    let nextStats = null;
    let nextRedemptions = null;
    await store.update((d) => {
      d.readalong ||= {};
      const prev = d.readalong[child.id] || {
        texts: [],
        rewards: null,
        stats: { ...DEFAULT_STATS },
        redemptions: [],
      };
      nextStats = { ...prev.stats, points: Math.max(0, (prev.stats?.points || 0) - cost) };
      nextRedemptions = [entry, ...(prev.redemptions || [])].slice(0, 100);
      d.readalong[child.id] = { ...prev, stats: nextStats, redemptions: nextRedemptions, updatedAt: entry.redeemedAt };
    });
    return json({ ok: true, stats: nextStats, redemptions: nextRedemptions });
  }

  if (path === '/readalong/extract' && method === 'POST') {
    const body = await req.json().catch(() => ({}));
    const auth = authorizeReadalongCaller(req, db, body, {
      json,
      childById,
      canAccessChild,
      isAdmin,
      sameOrigin,
      rateLimit,
    });
    if (auth.error) return auth.error;

    const images = Array.isArray(body.images) ? body.images.slice(0, 2) : [];
    if (!images.length) return bad('Kein Bild übergeben.');
    const res = await runProviderText(db, store, auth, {
      systemPrompt:
        'Du liest abfotografierte Buchseiten oder Arbeitsblätter für ein Kind ab.\n' +
        'Gib NUR gültiges JSON zurück (ohne Markdown-Codeblock): {"title": "Kurzer Titel", "content": "Vollständiger abgetippter Lesetext"}.\n' +
        'Erhalte Absätze und Satzzeichen sauber, korrigiere offensichtliche Zeilenumbrüche mitten im Wort.',
      userPrompt: 'Bitte lies den Text auf diesem Bild vollständig vorlagegetreu ab.',
      images,
      maxTokens: 2500,
      requireVision: true,
    });
    if (res.error) return res.error;
    if (res.mock) {
      return json({ error: IMAGE_UNSUPPORTED_ANSWER, code: 'vision_unsupported', isMock: true }, 400);
    }
    const match = String(res.text || '').match(/\{[\s\S]*\}/);
    let parsed = null;
    try {
      parsed = match ? JSON.parse(match[0]) : null;
    } catch {}
    const content = String(parsed?.content || res.text || '').trim();
    const title = String(parsed?.title || 'Abgescannter Lesetext').trim().slice(0, 80);
    return json({ title, content, provider: res.provider });
  }

  if (path === '/readalong/generate' && method === 'POST') {
    const body = await req.json().catch(() => ({}));
    const auth = authorizeReadalongCaller(req, db, body, {
      json,
      childById,
      canAccessChild,
      isAdmin,
      sameOrigin,
      rateLimit,
    });
    if (auth.error) return auth.error;

    const topic = String(body.topic || '').trim().slice(0, 300);
    if (!topic) return bad('Bitte ein Thema angeben.');
    const lang = String(body.lang || 'de-DE');
    const res = await runProviderText(db, store, auth, {
      systemPrompt:
        `Du schreibst einen kindgerechten, klar formulierten Vorlesetext für ein ${auth.child?.age || 8}-jähriges Kind in Sprache "${lang}".\n` +
        'Gib NUR gültiges JSON zurück (ohne Markdown-Codeblock): {"title": "Kurzer Titel", "content": "Der Lesetext (ca. 40 bis 100 Wörter)"}.',
      userPrompt: `Thema / Wunsch: ${topic}`,
      maxTokens: 1200,
    });
    if (res.error) return res.error;
    if (res.mock) {
      return json({
        title: topic.slice(0, 40),
        content: `Heute geht es um ${topic}. Lies jeden Satz in Ruhe und achte auf die Punkte am Ende.`,
        provider: res.provider?.kind || 'mock',
      });
    }
    const match = String(res.text || '').match(/\{[\s\S]*\}/);
    let parsed = null;
    try {
      parsed = match ? JSON.parse(match[0]) : null;
    } catch {}
    const content = String(parsed?.content || res.text || '').trim();
    const title = String(parsed?.title || topic.slice(0, 40)).trim().slice(0, 80);
    return json({ title, content, provider: res.provider });
  }

  if (path === '/readalong/tts' && method === 'POST') {
    const body = await req.json().catch(() => ({}));
    const auth = authorizeReadalongCaller(req, db, body, {
      json,
      childById,
      canAccessChild,
      isAdmin,
      sameOrigin,
      rateLimit,
    });
    if (auth.error) return auth.error;

    const text = String(body.text || '').trim().slice(0, 1500);
    if (!text) return bad('Kein Text zum Vorlesen übergeben.');
    const geminiKey = apiKeyFor(db.settings, 'gemini');
    if (!geminiKey) return bad('Kein Gemini-API-Key hinterlegt.');
    const voiceName = String(body.voice || 'Leda').replace(/[^a-zA-Z]/g, '') || 'Leda';

    const ttsModels = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'];
    const payload = JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `Lies den folgenden Text ruhig, freundlich und deutlich für ein Kind vor:\n\n${text}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    let ttsRes = null;
    let usedTtsModel = ttsModels[0];
    let saw429 = false;
    let lastStatus = 0;
    let lastErrTxt = '';
    for (const model of ttsModels) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        { method: 'POST', headers: { 'content-type': 'application/json' }, body: payload }
      );
      if (res.ok) {
        ttsRes = res;
        usedTtsModel = model;
        break;
      }
      if (res.status === 429) saw429 = true;
      lastStatus = res.status;
      lastErrTxt = await res.text().catch(() => '');
      // Fall back to next TTS model on quota/not-found/server errors
      if (![404, 429, 500, 502, 503, 504].includes(res.status)) break;
    }
    if (!ttsRes) {
      if (saw429 || lastStatus === 429) {
        return json(
          { error: 'Das Gemini-Vorlese-Limit ist gerade erreicht. Bitte kurz warten oder die System-Stimme wählen.' },
          429
        );
      }
      return json({ error: `Gemini TTS Fehler (${lastStatus}): ${lastErrTxt.slice(0, 140)}` }, 502);
    }
    const ttsJson = await ttsRes.json().catch(() => ({}));
    const inline = ttsJson.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
    if (!inline?.data) return json({ error: 'Keine Audio-Daten von Gemini erhalten.' }, 502);

    let mimeType = String(inline.mimeType || 'audio/wav');
    let audioBase64 = inline.data;
    const rawBuf = Buffer.from(inline.data, 'base64');
    // Wrap raw PCM (audio/L16) into a standard 44-byte WAV container so all browsers play it cleanly
    if (/audio\/l16|pcm/i.test(mimeType)) {
      const rateMatch = mimeType.match(/rate=(\d+)/i);
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
      audioBase64 = wrapPcmAsWav(rawBuf, sampleRate);
      mimeType = 'audio/wav';
    }

    if (!auth.isAdmin && auth.child) {
      const usage = estimateTtsUsage(ttsJson, text, inline, rawBuf.length);
      await store.update((d) => {
        const ch = childById(d, auth.child.id);
        if (!ch) return;
        const u = usageFor(d, ch.id);
        u.messages += 1;
        const cost = computeCost(d.settings, usage, 'gemini', usedTtsModel);
        if (cost) {
          u.costEur = Number(((u.costEur || 0) + cost.eur).toFixed(6));
          u.costUsd = Number(((u.costUsd || 0) + cost.usd).toFixed(6));
        }
      });
    }

    return json({ audioBase64, mimeType, voice: voiceName });
  }

  if (path === '/readalong/image-to-3d' && method === 'POST') {
    const body = await req.json().catch(() => ({}));
    const auth = authorizeReadalongCaller(req, db, body, {
      json,
      childById,
      canAccessChild,
      isAdmin,
      sameOrigin,
      rateLimit,
    });
    if (auth.error) return auth.error;

    const images = Array.isArray(body.images) ? body.images.slice(0, 1) : [];
    if (!images.length) return bad('Kein Bild übergeben.');
    const hint = String(body.hint || '').trim().slice(0, 200);
    const DETAIL_PROFILES = {
      low: { range: '8 bis 14', maxParts: 18, maxTokens: 4096, extra: 'Einfache, klare Grundformen.' },
      medium: { range: '16 bis 30', maxParts: 40, maxTokens: 6144, extra: 'Ausgewogene Form und schöne Details.' },
      high: { range: '32 bis 50', maxParts: 65, maxTokens: 8192, extra: 'Viele Details: Ränder, Knöpfe, Fensterrahmen, Gelenke, Räder, passende Texturen.' },
      ultra: { range: '50 bis 80', maxParts: 95, maxTokens: 12000, extra: 'Sehr hohe Detailtiefe mit abgestuften Unterteilen, Kanten, Beschlägen, Lichtern und Materialwechseln.' },
    };
    const detailKey = Object.prototype.hasOwnProperty.call(DETAIL_PROFILES, body.detail) ? body.detail : 'medium';
    const detail = DETAIL_PROFILES[detailKey];

    const systemPrompt =
      'Du bist ein präziser 3D-Modellierer für eine Three.js-Werkstatt.\n' +
      'Analysiere das Bild und baue das Hauptmotiv erkennbar aus 3D-Grundkörpern nach.\n' +
      'Antworte AUSSCHLIESSLICH mit kompaktem, einzeiligem JSON (KEIN Markdown, KEIN Text davor oder danach, KEINE Leerzeichen-Einrückung):\n' +
      '{"title":"Name","objects":[{"name":"Teil","shape":"box","pos":[0,1,0],"rot":[0,0,0],"scale":[1,1,1],"color":"#e8734a","texture":"none","metalness":0.15,"roughness":0.45,"opacity":1,"emissive":0,"uv":[0.3,0.2,0.7,0.6]}]}\n' +
      'Erlaubte shapes (Basisgröße bei scale=[1,1,1]): box (1.2x1.2x1.2), sphere (d=1.36), cylinder (d=1.1,h=1.4), cone (d=1.3,h=1.5), torus (R=0.6,r=0.22), pyramid (d=1.5,h=1.4), plane (2.2x0.12x2.2).\n' +
      'Erlaubte textures: none, wood, stone, brick, checker, water, metal, gold.\n' +
      'uv = [x1,y1,x2,y2] (0..1, oben links = 0,0): der sichtbare Bildausschnitt, aus dem die echte Textur dieses Teils im Foto ausgeschnitten wird (nur innerhalb des Motivs, möglichst ohne Hintergrund).\n' +
      'Regeln: Y=oben, Boden bei y=0, Front=+Z, Teile sauber aneinander, Gesamtgröße ~2–4.5 Einheiten. ' +
      `Nutze ${detail.range} Teile. ${detail.extra} rot in Grad [-180..180], opacity 0.2..1, emissive 0..1.5.`;

    const userPrompt = hint
      ? `Baue dieses Objekt als kompaktes 3D-JSON nach. Hinweis: ${hint}`
      : 'Baue das Hauptmotiv auf diesem Bild als kompaktes 3D-JSON nach.';

    const res = await runProviderText(db, store, auth, {
      systemPrompt,
      userPrompt,
      images,
      maxTokens: detail.maxTokens,
      requireVision: true,
    });
    if (res.error) return res.error;
    if (res.mock) {
      return json({ error: IMAGE_UNSUPPORTED_ANSWER, code: 'vision_unsupported', isMock: true }, 400);
    }

    const salvage3dJson = (input) => {
      const cleaned = String(input || '')
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const firstBrace = cleaned.indexOf('{');
      const slice = firstBrace >= 0 ? cleaned.slice(firstBrace) : cleaned;
      const fixCommas = (s) => s.replace(/,\s*([}\]])/g, '$1');

      // 1) Direct parse (fast path)
      try {
        const lastBrace = slice.lastIndexOf('}');
        if (lastBrace > 0) {
          const obj = JSON.parse(fixCommas(slice.slice(0, lastBrace + 1)));
          if (obj && Array.isArray(obj.objects) && obj.objects.length) return obj;
        }
      } catch {}

      // 2) Truncated JSON recovery: extract title + every complete object inside "objects": [...]
      const titleMatch = slice.match(/"title"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
      const arrIdx = slice.indexOf('"objects"');
      const arrStart = arrIdx >= 0 ? slice.indexOf('[', arrIdx) : -1;
      const recovered = [];
      if (arrStart >= 0) {
        let depth = 0;
        let inStr = false;
        let esc = false;
        let objStart = -1;
        for (let i = arrStart + 1; i < slice.length; i++) {
          const ch = slice[i];
          if (inStr) {
            if (esc) esc = false;
            else if (ch === '\\') esc = true;
            else if (ch === '"') inStr = false;
            continue;
          }
          if (ch === '"') { inStr = true; continue; }
          if (ch === '{') {
            if (depth === 0) objStart = i;
            depth++;
          } else if (ch === '}') {
            depth--;
            if (depth === 0 && objStart >= 0) {
              try {
                const part = JSON.parse(fixCommas(slice.slice(objStart, i + 1)));
                if (part && typeof part === 'object' && (part.shape || part.pos || part.name)) {
                  recovered.push(part);
                }
              } catch {}
              objStart = -1;
            }
          }
        }
      }
      if (recovered.length) {
        return { title: titleMatch ? titleMatch[1] : 'Bild-3D-Modell', objects: recovered, truncated: true };
      }
      return null;
    };

    const rawText = String(res.text || '');
    const parsed = salvage3dJson(rawText);
    if (!parsed || !Array.isArray(parsed.objects) || !parsed.objects.length) {
      const preview = rawText.replace(/\s+/g, ' ').trim().slice(0, 120);
      return bad(
        preview
          ? `Die KI-Antwort war kein lesbares 3D-JSON (${res.provider || 'KI'}): „${preview}…“. Bitte erneut versuchen (oder kurz „Mittel“ testen).`
          : `Die KI (${res.provider || 'KI'}) hat eine leere Antwort zurückgegeben. Bitte erneut versuchen.`
      );
    }

    const SHAPES = new Set(['box', 'sphere', 'cylinder', 'cone', 'torus', 'pyramid', 'plane']);
    const TEXTURES = new Set(['none', 'wood', 'stone', 'brick', 'checker', 'water', 'metal', 'gold']);
    const clamp = (v, lo, hi, def) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : def;
    };
    const objects = parsed.objects.slice(0, detail.maxParts).map((o, idx) => {
      const shape = SHAPES.has(String(o?.shape || '').toLowerCase()) ? String(o.shape).toLowerCase() : 'box';
      const texture = TEXTURES.has(String(o?.texture || '').toLowerCase()) ? String(o.texture).toLowerCase() : 'none';
      const rawColor = String(o?.color || '#d99b66').trim();
      const color = /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : '#d99b66';
      const pos = Array.isArray(o?.pos) ? o.pos : [0, 0.7, 0];
      const rot = Array.isArray(o?.rot) ? o.rot : [0, 0, 0];
      const scale = Array.isArray(o?.scale) ? o.scale : [1, 1, 1];
      let uv = null;
      if (Array.isArray(o?.uv) && o.uv.length === 4) {
        const x1 = clamp(o.uv[0], 0, 1, 0);
        const y1 = clamp(o.uv[1], 0, 1, 0);
        const x2 = clamp(o.uv[2], 0, 1, 1);
        const y2 = clamp(o.uv[3], 0, 1, 1);
        if (x2 - x1 >= 0.04 && y2 - y1 >= 0.04) {
          uv = [+x1.toFixed(3), +y1.toFixed(3), +x2.toFixed(3), +y2.toFixed(3)];
        }
      }
      return {
        name: String(o?.name || `Teil ${idx + 1}`).slice(0, 40),
        shape,
        pos: [clamp(pos[0], -12, 12, 0), clamp(pos[1], -2, 14, 0.7), clamp(pos[2], -12, 12, 0)],
        rot: [clamp(rot[0], -360, 360, 0), clamp(rot[1], -360, 360, 0), clamp(rot[2], -360, 360, 0)],
        scale: [clamp(scale[0], 0.05, 8, 1), clamp(scale[1], 0.05, 8, 1), clamp(scale[2], 0.05, 8, 1)],
        color,
        texture,
        uv,
        metalness: clamp(o?.metalness, 0, 1, 0.15),
        roughness: clamp(o?.roughness, 0.04, 1, 0.45),
        opacity: clamp(o?.opacity, 0.15, 1, 1),
        emissive: clamp(o?.emissive, 0, 2, 0),
        repeat: clamp(o?.repeat, 1, 8, 1),
      };
    });

    const title = String(parsed.title || 'Bild-3D-Modell').trim().slice(0, 60);
    return json({ title, objects, provider: res.provider });
  }

  return null;
}

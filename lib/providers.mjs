/**
 * Provider layer.
 *
 * All cloud providers are spoken to through the OpenAI-compatible
 * /chat/completions shape: DeepSeek, Google Gemini (OpenAI compatibility
 * endpoint), OpenAI and local servers (Ollama, LM Studio, vLLM).
 *
 * A provider is a "kind"; each kind keeps its own base URL, model, key and
 * price book. `settings.primary` decides which one answers, `settings.fallback`
 * is used when the primary fails before the first token.
 */

export class ProviderError extends Error {
  constructor(message, status = 0, detail = '') {
    super(message);
    this.name = 'ProviderError';
    this.status = status;
    this.detail = detail;
  }
}

export const MODEL_CATALOG = {
  deepseek: {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com',
    vision: false,
    models: ['deepseek-chat', 'deepseek-reasoner'],
    envKeys: ['AI_API_KEY', 'DEEPSEEK_API_KEY'],
    prices: { inputPerM: 0.56, cachedPerM: 0.07, outputPerM: 1.68 },
    note: 'Günstig, gut im Erklären. Kann keine Bilder lesen.',
    pricingUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
  },
  gemini: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    vision: true,
    models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'],
    envKeys: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
    prices: { inputPerM: 0.3, cachedPerM: 0.075, outputPerM: 2.5 },
    note: 'Kann Bilder und PDFs lesen. Gute Wahl für Hausaufgaben-Fotos.',
    pricingUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    vision: true,
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'],
    envKeys: ['OPENAI_API_KEY'],
    prices: { inputPerM: 0.15, cachedPerM: 0.075, outputPerM: 0.6 },
    note: 'Solide Allzweck-Option mit Bildverständnis.',
    pricingUrl: 'https://openai.com/api/pricing/',
  },
  local: {
    label: 'Lokaler Server',
    baseUrl: 'http://localhost:11434/v1',
    vision: false,
    models: ['llama3.2', 'qwen2.5', 'mistral', 'gemma3'],
    envKeys: ['LOCAL_API_KEY'],
    prices: { inputPerM: 0, cachedPerM: 0, outputPerM: 0 },
    note: 'Ollama/LM Studio im eigenen Netz. Keine API-Kosten, dafür Hardware.',
    pricingUrl: '',
  },
};

export const PROVIDER_KINDS = [...Object.keys(MODEL_CATALOG), 'mock'];
export const isProviderKind = (kind) => PROVIDER_KINDS.includes(kind);

export function envKeyFor(kind) {
  for (const name of MODEL_CATALOG[kind]?.envKeys || []) {
    const val = String(process.env[name] || '').trim();
    // Ignore JWT tokens (e.g. auto-injected Netlify AI Gateway tokens starting with "eyJ")
    if (val && !val.startsWith('eyJ')) return val;
  }
  return '';
}

export function apiKeyFor(settings, kind) {
  return settings.providers?.[kind]?.apiKey || envKeyFor(kind) || '';
}

export function providerConfig(settings, kind) {
  const meta = MODEL_CATALOG[kind];
  const stored = settings.providers?.[kind] || {};
  return {
    kind,
    label: meta?.label || kind,
    baseUrl: (stored.baseUrl || meta?.baseUrl || '').replace(/\/+$/, ''),
    model: stored.model || meta?.models?.[0] || '',
    vision: stored.vision ?? meta?.vision ?? false,
    prices: stored.prices || meta?.prices || { inputPerM: 0, cachedPerM: 0, outputPerM: 0 },
    hasKey: Boolean(apiKeyFor(settings, kind)),
    keyFromEnv: Boolean(!stored.apiKey && envKeyFor(kind)),
  };
}

export function providerInfo(settings) {
  const primary = settings.primary === 'mock' ? 'mock' : (isProviderKind(settings.primary) ? settings.primary : 'deepseek');
  const cfg = primary === 'mock' ? { kind: 'mock', model: 'mock-kiki', vision: false, hasKey: true } : providerConfig(settings, primary);

  return {
    kind: cfg.kind,
    model: cfg.model,
    vision: cfg.vision,
    configured: primary === 'mock' ? true : cfg.hasKey,
    primary,
    fallback: settings.fallback || null,
    available: PROVIDER_KINDS.map((kind) => {
      if (kind === 'mock') {
        return { kind, label: 'Übungsmodus', model: 'mock-kiki', configured: true, vision: false, fromEnv: false };
      }
      const p = providerConfig(settings, kind);
      return {
        kind,
        label: p.label,
        model: p.model,
        configured: p.hasKey,
        vision: p.vision,
        fromEnv: p.keyFromEnv,
      };
    }),
  };
}


/* ------------------------------------------------------------------ */
/* Indicative price list (USD per 1M tokens, verified 2025-11)         */
/* Providers do not expose prices via API — these are reference values */
/* and can be overridden per provider in the admin panel.              */
/* ------------------------------------------------------------------ */

export const MODEL_PRICES = {
  deepseek: {
    'deepseek-chat': { inputPerM: 0.56, cachedPerM: 0.07, outputPerM: 1.68 },
    'deepseek-reasoner': { inputPerM: 0.56, cachedPerM: 0.07, outputPerM: 2.19 },
  },
  gemini: {
    'gemini-2.5-flash': { inputPerM: 0.3, cachedPerM: 0.075, outputPerM: 2.5 },
    'gemini-2.5-pro': { inputPerM: 1.25, cachedPerM: 0.31, outputPerM: 10.0 },
    'gemini-2.0-flash': { inputPerM: 0.1, cachedPerM: 0.025, outputPerM: 0.4 },
    'gemini-2.0-flash-lite': { inputPerM: 0.075, cachedPerM: 0.02, outputPerM: 0.3 },
  },
  openai: {
    'gpt-4o-mini': { inputPerM: 0.15, cachedPerM: 0.075, outputPerM: 0.6 },
    'gpt-4o': { inputPerM: 2.5, cachedPerM: 1.25, outputPerM: 10.0 },
    'gpt-4.1-mini': { inputPerM: 0.4, cachedPerM: 0.1, outputPerM: 1.6 },
    'gpt-4.1': { inputPerM: 2.0, cachedPerM: 0.5, outputPerM: 8.0 },
  },
  local: {},
};

export function priceForModel(settings, kind, model) {
  const stored = settings.providers?.[kind]?.modelPrices?.[model];
  if (stored) return stored;
  const known = MODEL_PRICES[kind]?.[model];
  if (known) return known;
  return providerConfig(settings, kind).prices;
}

export function isPriceKnown(kind, model) {
  return Boolean(MODEL_PRICES[kind]?.[model]);
}

/** Live model list from the provider (best effort, 8s timeout). */
export async function listModels(settings, kind) {
  const cfg = providerConfig(settings, kind);
  const key = apiKeyFor(settings, kind);
  const signal = AbortSignal.timeout(8000);
  let ids = [];

  if (kind === 'gemini') {
    if (!key) throw new ProviderError('Kein Gemini-Key hinterlegt.', 401);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
      { signal }
    );
    if (!res.ok) {
      let detail = '';
      try {
        const body = await res.text();
        detail = body.slice(0, 160);
      } catch {}
      throw new ProviderError(`Gemini antwortet nicht (${res.status})${detail ? ': ' + detail : ''}`, res.status);
    }
    const json = await res.json();
    ids = (json.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''));
  } else {
    const res = await fetch(`${cfg.baseUrl}/models`, {
      signal,
      headers: key ? { authorization: `Bearer ${key}` } : {},
    });
    if (!res.ok) {
      let detail = '';
      try {
        const body = await res.text();
        detail = body.replace(/\s+/g, ' ').slice(0, 140);
      } catch {}
      throw new ProviderError(
        res.status === 401
          ? `${cfg.label}: API-Key ungültig (401).`
          : `${cfg.label} antwortet nicht (${res.status})${detail ? ': ' + detail : ''}`,
        res.status
      );
    }
    const json = await res.json();
    ids = (json.data || json.models || []).map((m) => m.id || m.name).filter(Boolean);
  }

  return [...new Set(ids.filter(Boolean))].sort();
}

/* ------------------------------------------------------------------ */
/* Chat client                                                         */
/* ------------------------------------------------------------------ */

export function resolveProvider(settings, kind = settings.primary) {
  if (kind === 'mock') return mockProvider(settings);

  const meta = MODEL_CATALOG[kind];
  if (!meta) throw new ProviderError(`Unbekannter Anbieter: ${kind}`, 400);

  const cfg = providerConfig(settings, kind);
  const apiKey = apiKeyFor(settings, kind);
  if (!apiKey) {
    throw new ProviderError(
      `Für ${cfg.label} ist kein API-Key hinterlegt. Bitte im Admin unter Einstellungen eintragen.`,
      401
    );
  }

  if (kind === 'gemini' && (apiKey.startsWith('AQ.') || settings.googleSearchEnabled)) {
    return nativeGeminiProvider(cfg, apiKey, { googleSearch: Boolean(settings.googleSearchEnabled) });
  }

  return {
    kind,
    model: cfg.model,
    vision: cfg.vision,
    async *stream(messages, { maxTokens = 500, signal } = {}) {
      const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        signal,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model,
          messages,
          stream: true,
          stream_options: { include_usage: true },
          max_tokens: maxTokens,
          temperature: 0.6,
        }),
      });

      if (!res.ok) {
        let detail = '';
        try {
          detail = (await res.text()).slice(0, 500);
        } catch {}
        throw new ProviderError(
          res.status === 401 || res.status === 403
            ? `Der API-Key für ${cfg.label} wurde abgelehnt.`
            : res.status === 402 || res.status === 429
              ? `${cfg.label} meldet: kein Guthaben oder zu viele Anfragen (${res.status}).`
              : `${cfg.label} antwortet gerade nicht (${res.status}).`,
          res.status,
          detail
        );
      }
      if (!res.body) throw new ProviderError(`${cfg.label} hat keine Antwort geliefert.`, 502);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let usage = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (!data || data === '[DONE]') continue;
          let json;
          try {
            json = JSON.parse(data);
          } catch {
            continue;
          }
          if (json.usage) usage = json.usage;
          const delta = json.choices?.[0]?.delta?.content;
          if (delta) yield { type: 'delta', text: delta };
        }
      }
      yield { type: 'done', usage };
    },
  };
}

/** Used when a provider does not report token usage (e.g. some gateways). */
export function estimateUsage(messages, text) {
  const promptChars = JSON.stringify(messages).length;
  return {
    prompt_tokens: Math.ceil(promptChars / 4),
    completion_tokens: Math.ceil(String(text).length / 4),
    prompt_cache_hit_tokens: 0,
    estimated: true,
  };
}

function mockProvider(settings) {
  return {
    kind: 'mock',
    model: 'mock-kiki',
    vision: false,
    async *stream(messages) {
      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
      const text =
        typeof lastUser?.content === 'string'
          ? lastUser.content
          : lastUser?.content?.find?.((p) => p.type === 'text')?.text || '';
      const name = settings.__childName || 'du';
      const answer =
        `Das ist eine gute Frage, ${name}! ` +
        `Ich bin gerade im Übungsmodus und antworte ohne echten Anbieter. ` +
        `Du hast geschrieben: „${String(text).slice(0, 120)}“. ` +
        `Sobald ein API-Key hinterlegt ist, kommt hier eine richtige Antwort.`;
      for (const word of answer.split(/(\s+)/)) {
        await new Promise((r) => setTimeout(r, 12));
        yield { type: 'delta', text: word };
      }
      const input = 120;
      const output = Math.ceil(answer.length / 4);
      yield {
        type: 'done',
        usage: {
          prompt_tokens: input,
          completion_tokens: output,
          total_tokens: input + output,
          prompt_cache_hit_tokens: 0,
        },
      };
    },
  };
}

function toGeminiParts(content) {
  if (typeof content === 'string') return [{ text: content }];
  if (!Array.isArray(content)) return [{ text: String(content || '') }];
  const parts = [];
  for (const item of content) {
    if (item?.type === 'text' && item.text) {
      parts.push({ text: item.text });
    } else if (item?.type === 'image_url' && item.image_url?.url) {
      const m = String(item.image_url.url).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (m) {
        parts.push({ inlineData: { mimeType: m[1], data: m[2] } });
      }
    }
  }
  return parts.length ? parts : [{ text: '' }];
}

function nativeGeminiProvider(cfg, apiKey, { googleSearch = false } = {}) {
  return {
    kind: 'gemini',
    model: cfg.model,
    vision: cfg.vision,
    async *stream(messages, { maxTokens = 500, signal } = {}) {
      const sysMsgs = messages.filter((m) => m.role === 'system').map((m) => String(m.content || '')).filter(Boolean);
      const contents = messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: toGeminiParts(m.content),
        }));

      const body = {
        contents,
        generationConfig: { maxOutputTokens: maxTokens, temperature: 0.6 },
      };
      if (sysMsgs.length) {
        body.systemInstruction = { parts: [{ text: sysMsgs.join('\n\n') }] };
      }
      if (googleSearch) {
        body.tools = [{ google_search: {} }];
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        let detail = '';
        try { detail = (await res.text()).slice(0, 500); } catch {}
        throw new ProviderError(
          res.status === 401 || res.status === 403
            ? `Der API-Key für ${cfg.label} wurde abgelehnt.`
            : res.status === 429
              ? `${cfg.label} meldet: zu viele Anfragen (${res.status}).`
              : `${cfg.label} antwortet gerade nicht (${res.status}).`,
          res.status,
          detail
        );
      }
      if (!res.body) throw new ProviderError(`${cfg.label} hat keine Antwort geliefert.`, 502);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let usage = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (!data || data === '[DONE]') continue;
          let json;
          try { json = JSON.parse(data); } catch { continue; }
          const text = (json.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
          if (text) yield { type: 'delta', text };
          if (json.usageMetadata) {
            usage = {
              prompt_tokens: json.usageMetadata.promptTokenCount || 0,
              completion_tokens: json.usageMetadata.candidatesTokenCount || 0,
              prompt_tokens_details: { cached_tokens: json.usageMetadata.cachedContentTokenCount || 0 },
            };
          }
        }
      }
      yield { type: 'done', usage };
    },
  };
}

/* ------------------------------------------------------------------ */
/* Cost                                                                */
/* ------------------------------------------------------------------ */

export function computeCost(settings, usage, kind, model) {
  const cfg = providerConfig(settings, kind || settings.primary);
  const prices = priceForModel(settings, kind || settings.primary, model || cfg.model);
  const fx = Number(settings.fxRate) || 0.92;
  const prompt = Number(usage?.prompt_tokens || 0);
  const completion = Number(usage?.completion_tokens || 0);
  const cached = Number(
    usage?.prompt_cache_hit_tokens ?? usage?.prompt_tokens_details?.cached_tokens ?? 0
  );
  const fresh = Math.max(0, prompt - cached);

  const perM = (n, p) => (Number(n) / 1_000_000) * (Number(p) || 0);
  const usd = perM(fresh, prices.inputPerM) + perM(cached, prices.cachedPerM) + perM(completion, prices.outputPerM);

  return {
    usd,
    eur: usd * fx,
    inputTokens: prompt,
    cachedTokens: cached,
    outputTokens: completion,
    cacheRate: prompt > 0 ? cached / prompt : 0,
    estimated: Boolean(usage?.estimated),
  };
}

/* Kid-safe free image search (zero API keys):
 * NASA Image Library (space queries) -> Wikipedia DE -> Openverse -> Wikimedia Commons
 */

const USER_AGENT = 'KikiKidsAssistant/2.3 (https://kidsafe-kiki.sabine-k.workers.dev)';

const SPACE_RE = /\b(planet|mond|mars|jupiter|saturn|venus|merkur|uranus|neptun|pluto|rakete|raumschiff|astronaut|galaxie|milchstra|stern|nebel|sonne|erde|iss|weltraum|weltall|komet|asteroid|teleskop|nasa|schwarzes\s+loch)\b/i;

const IMAGE_REQ_RE = /(?:zeig(?:e)?\s*(?:mir)?\s*(?:mal)?\s*(?:ein|das)?\s*(?:bild|foto|abbildung)|(?:ein|das)\s*(?:bild|foto)\s*(?:von|vom|über|zu)|wie\s+sieht\s+(?:ein|eine|der|die|das)\s+(.+?)\s+aus)/i;

/**
 * Extracts a clean search term if the child is asking to see a picture/photo of something.
 */
export function extractImageQuery(message) {
  const msg = String(message || '').trim();
  if (!msg || msg.length > 180) return null;

  // Match "wie sieht ein/eine X aus?"
  const lookLike = msg.match(/wie\s+sieht\s+(?:ein|eine|einer|einem|der|die|das)\s+([^?.!]+?)\s+aus/i);
  if (lookLike) {
    return cleanQuery(lookLike[1]);
  }

  // Match "zeig mir ein Bild/Foto von (einem) X" / "Bild von X" / "Foto vom X"
  const pic = msg.match(/(?:bild|foto|abbildung)\s+(?:von|vom|über|zu)\s+(?:einem|einer|ein|eine|den|dem|der|die|das)?\s*([^?.!,;]+)/i);
  if (pic) {
    return cleanQuery(pic[1]);
  }

  if (IMAGE_REQ_RE.test(msg)) {
    const cleaned = msg
      .replace(/(?:zeig(?:e)?|mir|mal|bitte|ein|eine|einen|das|der|die|bild|foto|abbildung|von|vom|kannst|du|ich|möchte|will|sehen|anzeigen|lassen)/gi, ' ')
      .replace(/[?.!,;:]/g, ' ')
      .trim();
    return cleanQuery(cleaned);
  }

  return null;
}

function cleanQuery(raw) {
  let q = String(raw || '')
    .split(/\b(?:und|oder|mit|ohne|der|die|das|wo|wie|damit|weil|in\s+dem|auf\s+dem|im|am)\b/i)[0]
    .replace(/\b(bitte|mal|anzeigen|sehen|lassen|darstellen|dazu|hier|echtes|echten|echte|schönes|schöne|süßes|süßen|süße|kleines|kleinen|kleine|großes|großen|große|lustiges|lustige|tolles|tolle|körper|aufbau)\b/gi, ' ')
    .replace(/[?.!,;:"'„“()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!q || q.length < 2 || q.length > 60) return null;
  return q;
}

const JUNK_IMAGE_RE = /(flag_of|coat_of_arms|logo|icon|symbol|map_of|commons-logo|wiki\.png|protein|enzyme|molecule|molecular|pdb|crystal|structure|chromosome|genome|ovary|cho[_-]|diagram|chart|graph|schema|anatomy|dissection|skeleton|skull|stamp|briefmarke|coin|muenze|poster|cover|screenshot|patent|blueprint|formula|equation)/i;

function isSafeImageUrl(url, title = '') {
  if (!url || typeof url !== 'string') return false;
  if (!/^https:\/\//i.test(url)) return false;
  // Avoid icons, SVGs, flags, maps, logos, scientific/protein diagrams
  if (/\.(svg|gif)(\?|$)/i.test(url)) return false;
  if (JUNK_IMAGE_RE.test(url) || JUNK_IMAGE_RE.test(String(title || ''))) return false;
  return true;
}

async function fetchJson(url, timeoutMs = 3000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchNasa(query) {
  const data = await fetchJson(
    `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image&page_size=5`
  );
  const items = data?.collection?.items || [];
  for (const item of items) {
    const link = (item.links || []).find((l) => l.render === 'image' && isSafeImageUrl(l.href));
    if (!link) continue;
    const title = item.data?.[0]?.title || query;
    const nasaId = item.data?.[0]?.nasa_id;
    return {
      url: link.href,
      title,
      source: 'NASA',
      sourceUrl: nasaId ? `https://images.nasa.gov/details-${encodeURIComponent(nasaId)}` : 'https://images.nasa.gov',
      license: 'Public Domain',
    };
  }
  return null;
}

async function searchWikipediaDe(query) {
  const candidates = [query.trim()];
  const words = query.trim().split(/\s+/);
  if (words.length > 1) candidates.push(words[words.length - 1]);

  for (const cand of candidates) {
    const titleSlug = encodeURIComponent(cand.replace(/\s+/g, '_'));
    const direct = await fetchJson(`https://de.wikipedia.org/api/rest_v1/page/summary/${titleSlug}`);
    if (direct && direct.type !== 'disambiguation' && direct.thumbnail?.source && isSafeImageUrl(direct.thumbnail.source, direct.title)) {
      const thumb = direct.thumbnail.source.replace(/\/\d+px-/, '/640px-');
      return {
        url: direct.originalimage?.source && isSafeImageUrl(direct.originalimage.source, direct.title) && (direct.originalimage.width || 0) <= 1400
          ? direct.originalimage.source
          : thumb,
        title: direct.title || cand,
        source: 'Wikipedia',
        sourceUrl: direct.content_urls?.desktop?.page || `https://de.wikipedia.org/wiki/${titleSlug}`,
        license: 'CC / Wikimedia',
      };
    }

    // Fallback search on de.wikipedia if direct title didn't match
    const search = await fetchJson(
      `https://de.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cand)}&srlimit=3&format=json&origin=*`
    );
    const hit = search?.query?.search?.[0]?.title;
    if (!hit) continue;
    const hitSlug = encodeURIComponent(hit.replace(/\s+/g, '_'));
    const summary = await fetchJson(`https://de.wikipedia.org/api/rest_v1/page/summary/${hitSlug}`);
    if (summary && summary.thumbnail?.source && isSafeImageUrl(summary.thumbnail.source, summary.title)) {
      return {
        url: summary.thumbnail.source.replace(/\/\d+px-/, '/640px-'),
        title: summary.title || hit,
        source: 'Wikipedia',
        sourceUrl: summary.content_urls?.desktop?.page || `https://de.wikipedia.org/wiki/${hitSlug}`,
        license: 'CC / Wikimedia',
      };
    }
  }
  return null;
}

async function searchOpenverse(query) {
  const data = await fetchJson(
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&mature=false&page_size=5&license_type=commercial,modification`
  );
  const results = data?.results || [];
  for (const r of results) {
    const imgUrl = r.thumbnail || r.url;
    if (!isSafeImageUrl(imgUrl, r.title)) continue;
    if (/\.(png)(\?|$)/i.test(String(r.url || '')) && !r.source?.includes('flickr')) continue;
    return {
      url: imgUrl,
      title: r.title || query,
      source: `Openverse (${r.source || 'CC'})`,
      sourceUrl: r.foreign_landing_url || r.url,
      license: r.license ? `CC ${String(r.license).toUpperCase()}` : 'Creative Commons',
    };
  }
  return null;
}

async function searchWikimediaCommons(query) {
  const data = await fetchJson(
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=5&gsrsearch=${encodeURIComponent(query + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|size&iiurlwidth=800&format=json&origin=*`
  );
  const pages = Object.values(data?.query?.pages || {});
  for (const p of pages) {
    const info = p.imageinfo?.[0];
    const url = info?.thumburl || info?.url;
    if (!url || !isSafeImageUrl(url, p.title)) continue;
    if ((info?.width || 0) < 300 || (info?.height || 0) < 200) continue;
    const cleanTitle = String(p.title || query).replace(/^File:/i, '').replace(/\.[a-z0-9]+$/i, '');
    return {
      url,
      title: cleanTitle,
      source: 'Wikimedia Commons',
      sourceUrl: info?.descriptionurl || 'https://commons.wikimedia.org',
      license: 'Freie Lizenz',
    };
  }
  return null;
}

/**
 * Searches safe, free, zero-API-key image sources and returns the best match.
 */
export async function searchSafeImage(query) {
  const q = cleanQuery(query);
  if (!q) return null;

  if (SPACE_RE.test(q)) {
    const nasa = await searchNasa(q);
    if (nasa) return nasa;
  }

  const wiki = await searchWikipediaDe(q);
  if (wiki) return wiki;

  const openverse = await searchOpenverse(q);
  if (openverse) return openverse;

  return await searchWikimediaCommons(q);
}

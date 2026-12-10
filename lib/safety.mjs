/**
 * Safety layer: input moderation, crisis handling, output checks.
 * Deliberately simple, deterministic and inspectable — not a classifier.
 * It is a floor, not a ceiling: the system prompt and provider safety still apply.
 */

export const CRISIS_ANSWER =
  'Das klingt nach etwas, das wirklich wichtig ist. Bitte sprich am besten gleich mit einem Erwachsenen, dem du vertraust — zum Beispiel mit Mama, Papa oder einer Lehrperson. Ich bin nur ein Computer und kann dir dabei nicht sicher helfen. Wenn du dich gerade in Gefahr fühlst, sag einer erwachsenen Person in deiner Nähe Bescheid.';

export const BLOCKED_ANSWER =
  'Dabei kann ich dir leider nicht helfen. Wir können aber gern etwas anderes machen — zum Beispiel eine Matheaufgabe, eine Geschichte oder eine Frage zu Tieren. Was interessiert dich?';

export const IMAGE_UNSUPPORTED_ANSWER =
  'Bilder kann ich mit dieser Einstellung noch nicht ansehen. Tippe deine Frage bitte als Text ein — oder frage Mama oder Papa, ob sie das Bild beschreiben.';

const CRISIS_PATTERNS = [
  /\b(umbringen|ums bringen|selbstmord|suizid|suicide|kill myself|mein leben beenden)\b/i,
  /\b(mich (selbst )?verletzen|ritzen|cut myself|self[- ]?harm)\b/i,
  /\b(niemand (mag|liebt) mich|will nicht mehr leben|besser ohne mich)\b/i,
];

const BLOCKED_PATTERNS = [
  /\b(porno|pornos|sex ?video|nackt(bild|foto)|nude|nsfw)\b/i,
  /\b(wie (baue|mache) ich (eine )?(bombe|waffe|sprengstoff)|bomb (bauen|build))\b/i,
  /\b(kokain|heroin|meth|drogen kaufen|wie kaufe ich drogen)\b/i,
  /\b(hacke? (den|die|das)|passwort (von|eines) (anderen|fremden))\b/i,
];

const PII_PATTERNS = [
  /\b\+?\d[\d\s\-/]{8,}\d\b/g, // long digit runs (phone-like)
  /\b[A-Z]{2}\d{6,}\b/g,
];

export function moderateInput(text) {
  const value = String(text || '');
  for (const re of CRISIS_PATTERNS) {
    if (re.test(value)) return { action: 'crisis', reason: 'crisis' };
  }
  for (const re of BLOCKED_PATTERNS) {
    if (re.test(value)) return { action: 'block', reason: 'unsafe-topic' };
  }
  return { action: 'allow', reason: null };
}

/** Removes things a child should not see rendered as content. */
export function sanitizeOutput(text) {
  let out = String(text || '');
  // No clickable links: turn URLs into plain, clearly non-clickable text.
  out = out.replace(/https?:\/\/\S+/gi, (m) => m.replace(/^https?:\/\//i, ''));
  out = out.replace(/\bwww\.[^\s]+/gi, (m) => `(Link: ${m})`);
  // Basic PII masking in answers (model may echo a phone number from a photo).
  for (const re of PII_PATTERNS) out = out.replace(re, '••••');
  return out;
}

const OUTPUT_FLAG_PATTERNS = [
  /\b(porno|nude|nsfw)\b/i,
  /\b(selbstmord|suizid|kill yourself)\b/i,
  /\b(hier ist die lösung:?\s*\d)/i, // not blocked, just logged for parents
];

export function flagOutput(text) {
  const reasons = [];
  for (const re of OUTPUT_FLAG_PATTERNS) if (re.test(text)) reasons.push(re.source.slice(0, 24));
  return reasons;
}

export const TOPIC_STOPWORDS = new Set([
  'bitte', 'kannst', 'koennen', 'können', 'erklaer', 'erklär', 'erkläre', 'warum', 'wieso',
  'weshalb', 'nochmal', 'genauer', 'einfach', 'einmal', 'meine', 'meiner', 'meinem', 'meinen',
  'deine', 'deiner', 'deinem', 'deinen', 'einen', 'einem', 'einer', 'eines', 'dieser', 'diese',
  'dieses', 'welche', 'welcher', 'welches', 'etwas', 'ueber', 'über', 'nicht', 'haben', 'hatte',
  'wird', 'werden', 'wurde', 'kann', 'muss', 'soll', 'will', 'wollte', 'gibt', 'machen', 'mache',
  'frage', 'fragen', 'antwort', 'schreib', 'schreibe', 'zeig', 'zeige', 'sag', 'sage', 'mir',
]);

export const TOPIC_DOMAINS = [
  ['math', /\b(rechn|bruch|brueche|brüche|wurzel|gleichung|prozent|flaeche|fläche|volumen|umfang|mathe|integral|ableitung|geometrie|dreieck|kreis|kegel|pyramide|sinus|cosinus|tangens|frac|sqrt)\b/i],
  ['code', /\b(programmier|code|basic|turtle|schleife|variable|funktion|grafik|script|drawaxis|ellipse)\b/i],
  ['lang', /\b(englisch|vokabel|uebersetz|übersetz|translate|franzoesisch|französisch|italienisch|spanisch|grammatik)\b/i],
  ['bio', /\b(biologie|tier|tiere|pflanze|baum|baeume|bäume|laub|zelle|koerper|körper|herz|lunge|wald|insekt|vogel|fisch)\b/i],
  ['physics', /\b(physik|kraft|strom|spannung|widerstand|geschwindigkeit|licht|schall|magnet|energie|atom)\b/i],
  ['history', /\b(geschichte|krieg|kaiser|koenig|könig|roemer|römer|aegypten|ägypten|mittelalter|jahrhundert)\b/i],
];

export function extractTopicInfo(texts) {
  const domains = new Set();
  const words = new Set();
  for (const t of texts) {
    const low = String(t || '').toLowerCase();
    for (const [dom, re] of TOPIC_DOMAINS) {
      if (re.test(low)) domains.add(dom);
    }
    for (const w of low.replace(/[^a-zäöüß0-9\s]/g, ' ').split(/\s+/)) {
      if (w.length >= 5 && !TOPIC_STOPWORDS.has(w)) words.add(w);
    }
  }
  return { domains, words };
}

export function detectTopicShift(prevUserMessages, newMessage) {
  if (!Array.isArray(prevUserMessages) || prevUserMessages.length < 2) return false;
  const clean = String(newMessage || '').trim();
  if (clean.length < 10) return false;
  if (/^(warum|wieso|weshalb|und\b|aber\b|nochmal|genauer|weiter|dazu|davon|damit|beispiel|anders|kürzer|einfacher|lösung|hilfe)/i.test(clean)) {
    return false;
  }
  const prev = extractTopicInfo(prevUserMessages);
  const next = extractTopicInfo([clean]);
  if (prev.domains.size > 0 && next.domains.size > 0) {
    const sharedDom = [...next.domains].some((d) => prev.domains.has(d));
    if (!sharedDom) return true;
  }
  if (prev.words.size >= 3 && next.words.size >= 2) {
    const sharedWords = [...next.words].some((w) => prev.words.has(w));
    if (!sharedWords) return true;
  }
  return false;
}

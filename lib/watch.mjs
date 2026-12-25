import { randomBytes, timingSafeEqual } from 'node:crypto';

export const WATCH_SYSTEM_PROMPT_SUFFIX = `

Zusatz-Modus (Apple Watch / Kurze Sprachantwort):
- Antworte EXTREM kurz in maximal 2 einfachen, freundlichen Sätzen (etwa 15 bis 40 Wörter).
- Kein Markdown, keine Sternchen, keine Überschriften, keine Aufzählungen, keine Tabellen, keine Codeblöcke, keine Links und keine Emojis.
- Komm sofort zur Antwort – ideal zum schnellen Ablesen und Vorlesen auf der Apple Watch.`;

export function generateWatchToken() {
  return `kiki_w_${randomBytes(24).toString('base64url')}`;
}

export function extractWatchToken(req, body = null, url = null) {
  const auth = req.headers.get('authorization') || '';
  const bearer = auth.match(/^Bearer\s+(.+)$/i);
  if (bearer && bearer[1].trim()) return bearer[1].trim();
  const headerTok = (req.headers.get('x-kiki-token') || '').trim();
  if (headerTok) return headerTok;
  if (body && typeof body.token === 'string' && body.token.trim()) return body.token.trim();
  if (url) {
    const q = (url.searchParams.get('token') || '').trim();
    if (q) return q;
  }
  return '';
}

export function verifyWatchToken(provided, stored) {
  if (!provided || !stored || typeof provided !== 'string' || typeof stored !== 'string') {
    return false;
  }
  const a = Buffer.from(provided.trim());
  const b = Buffer.from(stored.trim());
  if (a.length !== b.length || a.length < 16) return false;
  return timingSafeEqual(a, b);
}

/**
 * Strips Markdown formatting and emojis-not-wanted cues so the answer reads cleanly
 * on an Apple Watch display and sounds natural when spoken aloud via Siri / TTS.
 */
export function stripMarkdownForSpeech(input) {
  let s = String(input || '');
  // Remove optional PDF markers
  s = s.replace(/<!--PDF_START-->|<!--PDF_END-->/g, '');
  // Remove fenced code blocks completely
  s = s.replace(/```[\s\S]*?```/g, ' ');
  // Remove images ![alt](url) -> alt
  s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  // Convert markdown links [text](url) -> text
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  // Remove headings, blockquotes, list markers
  s = s.replace(/^\s{0,3}(?:#{1,6}|>+|-|\*|\+|\d+\.)\s+/gm, '');
  // Remove bold/italic/code/strike markers
  s = s.replace(/(\*\*|__|\*|_|`|~~)/g, '');
  // Replace table pipes and separator rows
  s = s.replace(/^\|?\s*[-:| ]+\s*\|?$/gm, ' ');
  s = s.replace(/\|/g, ', ');
  // Collapse whitespace and newlines
  s = s.replace(/\s*\n+\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return s;
}

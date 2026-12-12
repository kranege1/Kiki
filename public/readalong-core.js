/**
 * Pure Read-Along helpers (word tokenization, fuzzy speech matching, syllables, scoring & badges).
 * Shared between browser UI (public/readalong.js) and unit tests (test/readalong.mjs).
 */

const NUMBER_WORDS_DE = {
  '0': 'null',
  '1': 'eins',
  '2': 'zwei',
  '3': 'drei',
  '4': 'vier',
  '5': 'fuenf',
  '6': 'sechs',
  '7': 'sieben',
  '8': 'acht',
  '9': 'neun',
  '10': 'zehn',
  '11': 'elf',
  '12': 'zwoelf',
  '13': 'dreizehn',
  '14': 'vierzehn',
  '15': 'fuenfzehn',
  '16': 'sechzehn',
  '17': 'siebzehn',
  '18': 'achtzehn',
  '19': 'neunzehn',
  '20': 'zwanzig',
};

const WORD_TO_NUM_DE = Object.fromEntries(Object.entries(NUMBER_WORDS_DE).map(([k, v]) => [v, k]));

const FILLER_WORDS_DE = new Set([
  'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer',
  'und', 'oder', 'aber', 'im', 'in', 'am', 'an', 'auf', 'aus', 'bei', 'mit', 'nach',
  'von', 'zu', 'zum', 'zur', 'es', 'er', 'sie', 'wir', 'ich', 'du', 'ist', 'sind',
  'war', 'hat', 'so', 'als', 'auch', 'noch', 'nur', 'mal', 'ja',
]);

export function isFillerWord(word) {
  return FILLER_WORDS_DE.has(normalizeWordForMatch(word));
}

export function normalizeWordForMatch(word) {
  return String(word || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[n];
}

export function wordsEquivalent(expectedRaw, spokenRaw, { allowPrefix = false, fuzzy = false } = {}) {
  const a = normalizeWordForMatch(expectedRaw);
  const b = normalizeWordForMatch(spokenRaw);
  if (!a || !b) return false;
  if (a === b) return true;
  if (NUMBER_WORDS_DE[a] && NUMBER_WORDS_DE[a] === b) return true;
  if (WORD_TO_NUM_DE[a] && WORD_TO_NUM_DE[a] === b) return true;
  // Allow minor speech-recognizer inflections on longer words (e.g. plural/ending difference of 1 char)
  if (a.length >= 5 && b.length >= 5 && (a.startsWith(b) || b.startsWith(a)) && Math.abs(a.length - b.length) <= 1) {
    return true;
  }
  // Tolerant mode: match long words early while still being pronounced
  if (allowPrefix && a.length >= 7 && b.length >= 5 && a.startsWith(b)) {
    return true;
  }
  // Tolerant mode: allow minor speech-recognizer typos (e.g. "Ewi" vs "Evi", "Ballet" vs "Ballett")
  if (fuzzy) {
    const maxDist = a.length >= 8 ? 2 : a.length >= 4 ? 1 : 0;
    if (maxDist > 0 && Math.abs(a.length - b.length) <= maxDist && levenshtein(a, b) <= maxDist) {
      return true;
    }
  }
  return false;
}

/**
 * Splits text into word tokens preserving punctuation for display and clean form for matching.
 */
export function tokenizeReadAlongText(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const tokens = [];
  let idx = 0;
  for (let li = 0; li < lines.length; li += 1) {
    const parts = lines[li].trim().split(/\s+/).filter(Boolean);
    for (let pi = 0; pi < parts.length; pi += 1) {
      const display = parts[pi];
      const clean = normalizeWordForMatch(display);
      if (!clean) continue;
      tokens.push({
        id: `word-${idx}`,
        index: idx,
        display,
        clean,
        lineBreakBefore: li > 0 && pi === 0 && tokens.length > 0,
      });
      idx += 1;
    }
  }
  return tokens;
}

/**
 * Checks recent spoken words from SpeechRecognition transcript against tokens[currentIndex..currentIndex+lookahead]
 * and optionally previously missed word indices (Duolingo-style catch-up in tolerant mode).
 * Returns { matchedIndex, skippedCount, matchedMissedIndices } or null.
 */
export function matchSpokenWords(
  tokens,
  currentIndex,
  transcript,
  { lookahead = 2, maxTokenIndex = null, missedIndices = [], allowPrefix = false, fuzzy = false } = {}
) {
  if (!Array.isArray(tokens) || !tokens.length) return null;
  const spokenList = String(transcript || '')
    .trim()
    .split(/\s+/)
    .map(normalizeWordForMatch)
    .filter(Boolean);
  if (!spokenList.length) return null;

  const recent = spokenList.slice(-4);
  // Also include adjacent compound pairs (e.g. "spitzen" + "schuhe" -> "spitzenschuhe")
  const candidates = [...recent];
  for (let i = 0; i < recent.length - 1; i += 1) {
    candidates.push(recent[i] + recent[i + 1]);
  }

  const matchedMissedIndices = [];
  for (const mIdx of missedIndices) {
    const expected = tokens[mIdx]?.clean;
    if (!expected) continue;
    if (candidates.some((sp) => wordsEquivalent(expected, sp, { allowPrefix, fuzzy }))) {
      matchedMissedIndices.push(mIdx);
    }
  }

  let matchedIndex = null;
  const matchedRangeIndices = [];
  if (currentIndex >= 0 && currentIndex < tokens.length) {
    const hardMax = maxTokenIndex !== null ? Math.min(tokens.length - 1, maxTokenIndex) : tokens.length - 1;
    const maxIdx = Math.min(hardMax, currentIndex + lookahead);
    for (let targetIdx = currentIndex; targetIdx <= maxIdx; targetIdx += 1) {
      const expected = tokens[targetIdx].clean;
      if (!expected) continue;
      if (candidates.some((sp) => wordsEquivalent(expected, sp, { allowPrefix, fuzzy }))) {
        matchedRangeIndices.push(targetIdx);
        // Never jump > 1 word ahead on a short/filler word (e.g. "sie", "im", "und")
        if (targetIdx <= currentIndex + 1 || (!isFillerWord(expected) && expected.length >= 4)) {
          matchedIndex = targetIdx;
        }
      }
    }
    if (matchedIndex !== null) {
      while (matchedRangeIndices.length && matchedRangeIndices[matchedRangeIndices.length - 1] > matchedIndex) {
        matchedRangeIndices.pop();
      }
    } else {
      matchedRangeIndices.length = 0;
    }
  }

  if (matchedIndex === null && !matchedMissedIndices.length) return null;
  return {
    matchedIndex,
    skippedCount: matchedIndex !== null ? matchedIndex - currentIndex : 0,
    matchedRangeIndices,
    matchedMissedIndices,
  };
}

/**
 * Groups tokens into calm 2-3 sentence focus blocks (max ~28 words per block).
 */
export function computeFocusBlocks(tokens, { sentencesPerBlock = 2, maxWords = 28 } = {}) {
  if (!Array.isArray(tokens) || !tokens.length) return [];
  const blocks = [];
  let start = 0;
  let sentences = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    const disp = tokens[i].display;
    const isSentenceEnd = /[.!?]["'„“»«)]*$/.test(disp);
    if (isSentenceEnd) sentences += 1;
    const count = i - start + 1;
    const isLast = i === tokens.length - 1;
    if (isLast || (isSentenceEnd && sentences >= sentencesPerBlock) || count >= maxWords) {
      blocks.push({ start, end: i });
      start = i + 1;
      sentences = 0;
    }
  }
  return blocks;
}

/**
 * Simple German syllable splitter for tap-to-hear-slowly reading assistance.
 */
export function splitIntoSyllables(word) {
  const raw = String(word || '').replace(/^[^a-zA-ZäöüÄÖÜß]+|[^a-zA-ZäöüÄÖÜß]+$/g, '');
  if (raw.length <= 3) return raw ? [raw] : [];
  const vowels = /[aeiouyäöüAEIOUYÄÖÜ]/;
  const syllables = [];
  let start = 0;
  let i = 1;
  while (i < raw.length - 1) {
    if (vowels.test(raw[i - 1]) && !vowels.test(raw[i])) {
      let nextV = i + 1;
      while (nextV < raw.length && !vowels.test(raw[nextV])) nextV += 1;
      if (nextV < raw.length) {
        const consCount = nextV - i;
        let splitAt = i;
        if (consCount >= 2) {
          const tail2 = raw.slice(nextV - 2, nextV).toLowerCase();
          if (['ch', 'sch', 'ck', 'st', 'sp', 'pf', 'qu'].includes(tail2) && nextV - 2 > i) {
            splitAt = nextV - 2;
          } else {
            splitAt = nextV - 1;
          }
        }
        if (splitAt - start >= 2) {
          syllables.push(raw.slice(start, splitAt));
          start = splitAt;
          i = nextV + 1;
          continue;
        }
      }
    }
    i += 1;
  }
  if (start < raw.length) syllables.push(raw.slice(start));
  return syllables.length ? syllables : [raw];
}

export function scoreWordRead({ assisted = false, streak = 0 } = {}) {
  if (assisted) {
    return { pointsDelta: 5, streakBonus: 0, newStreak: 0 };
  }
  const newStreak = streak + 1;
  const streakBonus = newStreak > 0 && newStreak % 10 === 0 ? 25 : 0;
  return { pointsDelta: 10 + streakBonus, streakBonus, newStreak };
}

export const READALONG_BADGES = [
  { id: 'first_text', icon: '📖', name: 'Erster Lesetext', desc: '1 Text fertig gelesen', check: (s) => (s.textsCompleted || 0) >= 1 },
  { id: 'streak_10', icon: '🔥', name: '10er-Lesefluss', desc: '10 Wörter am Stück ohne Hilfe', check: (s) => (s.bestStreak || 0) >= 10 },
  { id: 'words_100', icon: '🐝', name: 'Lesefleiß (100)', desc: '100 Wörter gelesen', check: (s) => (s.wordsRead || 0) >= 100 },
  { id: 'points_500', icon: '🏆', name: '500 Punkte-Profi', desc: '500 Lesepunkte gesammelt', check: (s) => (s.points || 0) >= 500 },
  { id: 'stars_10', icon: '🌟', name: 'Sternensammler', desc: '10 Lesesterne verdient', check: (s) => (s.stars || 0) >= 10 },
];

export function computeUnlockedBadges(stats = {}) {
  return READALONG_BADGES.filter((b) => b.check(stats)).map((b) => b.id);
}

export const DEFAULT_STARTER_TEXTS = [
  {
    id: 'starter-fuchs',
    title: 'Der kleine Fuchs im Wald',
    lang: 'de-DE',
    level: 'leicht',
    content:
      'Am Morgen wacht der kleine Fuchs auf. Er streckt seine Pfoten und schaut aus der Höhle. Die Sonne scheint warm durch die grünen Bäume. Heute möchte er einen neuen Freund finden.',
  },
  {
    id: 'starter-sterne',
    title: 'Die Reise zum Mond',
    lang: 'de-DE',
    level: 'mittel',
    content:
      'Mia baut im Garten eine silberne Rakete aus alten Kartons. Sie setzt ihren Helm auf und zählt laut rückwärts: fünf, vier, drei, zwei, eins, Start! Hoch über den Wolken funkeln tausend helle Sterne.',
  },
];

export const DEFAULT_REWARDS = [
  { id: 'rew-15min', title: '15 Minuten extra Spielzeit', cost: 250, icon: '🎮' },
  { id: 'rew-game', title: 'Gemeinsames Brettspiel', cost: 400, icon: '🎲' },
  { id: 'rew-ice', title: 'Ein Eis aussuchen', cost: 600, icon: '🍦' },
];

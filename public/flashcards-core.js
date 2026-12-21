/* Pure logic for Kiki Lernkarten (groups, Leitner SRS, split/merge, CSV, Anki/Quizlet import) */

export const DAY_MS = 24 * 60 * 60 * 1000;
export const BOX_INTERVALS_DAYS = [1, 2, 4, 7, 14];

export const VOCAB_LANGS = {
  en: { code: 'en', label: 'Englisch', flag: '🇬🇧', bcp47: 'en-US' },
  it: { code: 'it', label: 'Italienisch', flag: '🇮🇹', bcp47: 'it-IT' },
  fr: { code: 'fr', label: 'Französisch', flag: '🇫🇷', bcp47: 'fr-FR' },
  es: { code: 'es', label: 'Spanisch', flag: '🇪🇸', bcp47: 'es-ES' },
};

export function getVocabLang(code) {
  return VOCAB_LANGS[code] || VOCAB_LANGS.en;
}

const STARTER_DISTRACTORS = [
  { de: 'Apfel', en: 'apple' },
  { de: 'Hund', en: 'dog' },
  { de: 'Katze', en: 'cat' },
  { de: 'Haus', en: 'house' },
  { de: 'Schule', en: 'school' },
  { de: 'Buch', en: 'book' },
  { de: 'Wasser', en: 'water' },
  { de: 'Sonne', en: 'sun' },
];

export function makeId(prefix = 'fc_') {
  return prefix + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function createGroup({ id, name, kind = 'vocab', lang = 'en', subject = '', emoji = '', examDate = '', createdAt } = {}) {
  const cleanKind = kind === 'quiz' ? 'quiz' : 'vocab';
  const cleanLang = VOCAB_LANGS[lang] ? lang : 'en';
  const defaultEmoji = cleanKind === 'quiz' ? '🧠' : getVocabLang(cleanLang).flag;
  return {
    id: id || makeId('grp_'),
    name: String(name || 'Neue Gruppe').trim() || 'Neue Gruppe',
    kind: cleanKind,
    lang: cleanLang,
    subject: String(subject || '').trim(),
    emoji: emoji || defaultEmoji,
    examDate: String(examDate || '').trim(),
    createdAt: createdAt || new Date().toISOString(),
  };
}

export function createCard({
  id,
  groupId,
  de,
  en,
  exampleDe = '',
  exampleEn = '',
  altDe = [],
  altEn = [],
  box = 1,
  correctCount = 0,
  wrongCount = 0,
  streak = 0,
  nextDue = Date.now(),
  createdAt,
} = {}) {
  const cleanAlts = (arr) =>
    Array.isArray(arr)
      ? arr.map((x) => String(x || '').trim()).filter(Boolean)
      : String(arr || '')
          .split(/[,;]/)
          .map((x) => x.trim())
          .filter(Boolean);
  return {
    id: id || makeId('card_'),
    groupId: groupId || '',
    de: String(de || '').trim(),
    en: String(en || '').trim(),
    exampleDe: String(exampleDe || '').trim(),
    exampleEn: String(exampleEn || '').trim(),
    altDe: cleanAlts(altDe),
    altEn: cleanAlts(altEn),
    box: clampBox(box),
    correctCount: Math.max(0, Number(correctCount) || 0),
    wrongCount: Math.max(0, Number(wrongCount) || 0),
    streak: Math.max(0, Number(streak) || 0),
    nextDue: Number.isFinite(Number(nextDue)) ? Number(nextDue) : Date.now(),
    createdAt: createdAt || new Date().toISOString(),
  };
}

export function clampBox(box) {
  const n = Number.parseInt(box, 10);
  if (!Number.isFinite(n)) return 1;
  return Math.min(5, Math.max(1, n));
}

export function reviewCard(card, isCorrect, nowMs = Date.now()) {
  const prevBox = clampBox(card.box);
  if (isCorrect) {
    const nextBox = Math.min(5, prevBox + 1);
    const days = BOX_INTERVALS_DAYS[nextBox - 1] || 14;
    return {
      ...card,
      box: nextBox,
      correctCount: (card.correctCount || 0) + 1,
      streak: (card.streak || 0) + 1,
      lastReviewedAt: nowMs,
      nextDue: nowMs + days * DAY_MS,
    };
  }
  return {
    ...card,
    box: 1,
    wrongCount: (card.wrongCount || 0) + 1,
    streak: 0,
    lastReviewedAt: nowMs,
    nextDue: nowMs,
  };
}

export function isCardDue(card, nowMs = Date.now()) {
  return !card.nextDue || card.nextDue <= nowMs;
}

/**
 * Selects cards for a practice round.
 * - 'due': only due cards, ordered by lowest box then oldest nextDue.
 * - 'difficult': box <= 2 or wrongCount > correctCount.
 * - 'all': all cards, weighted so lower boxes appear much more often.
 */
export function selectPracticeCards(cards, { mode = 'due', limit = 10, nowMs = Date.now(), rng = Math.random } = {}) {
  const list = [...cards];
  if (!list.length) return [];

  if (mode === 'due') {
    const due = list.filter((c) => isCardDue(c, nowMs));
    due.sort((a, b) => {
      if (clampBox(a.box) !== clampBox(b.box)) return clampBox(a.box) - clampBox(b.box);
      return (a.nextDue || 0) - (b.nextDue || 0);
    });
    return due.slice(0, limit);
  }

  if (mode === 'difficult') {
    const hard = list.filter((c) => clampBox(c.box) <= 2 || (c.wrongCount || 0) > (c.correctCount || 0));
    hard.sort((a, b) => clampBox(a.box) - clampBox(b.box) || (b.wrongCount || 0) - (a.wrongCount || 0));
    return hard.slice(0, limit);
  }

  // 'all' (Test-Turbo): weighted random sampling without replacement, favoring lower boxes.
  const weights = { 1: 8, 2: 5, 3: 3, 4: 2, 5: 1 };
  const pool = list.map((card) => ({ card, weight: weights[clampBox(card.box)] || 1 }));
  const picked = [];
  const count = Math.min(limit, pool.length);
  while (picked.length < count && pool.length) {
    const total = pool.reduce((sum, item) => sum + item.weight, 0);
    let r = rng() * total;
    let idx = 0;
    for (; idx < pool.length - 1; idx++) {
      r -= pool[idx].weight;
      if (r <= 0) break;
    }
    picked.push(pool[idx].card);
    pool.splice(idx, 1);
  }
  return picked;
}

/* ------------------------ split & merge ------------------------ */

export function splitGroupEqual(group, groupCards, parts = 2) {
  const count = Math.max(2, Math.min(10, Number.parseInt(parts, 10) || 2));
  const actualParts = Math.min(count, Math.max(1, groupCards.length));
  const groups = [];
  const cards = [];
  const chunkSize = Math.ceil(groupCards.length / actualParts);

  for (let i = 0; i < actualParts; i++) {
    const slice = groupCards.slice(i * chunkSize, (i + 1) * chunkSize);
    if (!slice.length) continue;
    const newGroup = createGroup({
      name: `${group.name} (Teil ${i + 1})`,
      kind: group.kind || 'vocab',
      lang: group.lang || 'en',
      subject: group.subject || '',
      emoji: group.emoji,
      examDate: group.examDate,
    });
    groups.push(newGroup);
    for (const c of slice) {
      cards.push({ ...c, id: makeId('card_'), groupId: newGroup.id });
    }
  }
  return { groups, cards };
}

export function splitGroupByDifficulty(group, groupCards) {
  const hard = groupCards.filter((c) => clampBox(c.box) <= 2);
  const easy = groupCards.filter((c) => clampBox(c.box) > 2);
  const groups = [];
  const cards = [];
  if (hard.length) {
    const gHard = createGroup({ name: `${group.name} – Noch üben`, kind: group.kind || 'vocab', lang: group.lang || 'en', subject: group.subject || '', emoji: '🔥', examDate: group.examDate });
    groups.push(gHard);
    for (const c of hard) cards.push({ ...c, id: makeId('card_'), groupId: gHard.id });
  }
  if (easy.length) {
    const gEasy = createGroup({ name: `${group.name} – Sicher`, kind: group.kind || 'vocab', lang: group.lang || 'en', subject: group.subject || '', emoji: '⭐', examDate: group.examDate });
    groups.push(gEasy);
    for (const c of easy) cards.push({ ...c, id: makeId('card_'), groupId: gEasy.id });
  }
  return { groups, cards };
}

export function cardKey(card) {
  return `${normalizeText(card.de)}|${normalizeText(card.en)}`;
}

export function mergeGroups(sourceGroupIds, allCards, targetName, { kind = 'vocab', lang = 'en', subject = '', emoji = '📚', examDate = '', dedupe = true } = {}) {
  const idSet = new Set(sourceGroupIds);
  const newGroup = createGroup({ name: targetName || 'Zusammengefasst', kind, lang, subject, emoji, examDate });
  const seen = new Set();
  const mergedCards = [];

  for (const card of allCards) {
    if (!idSet.has(card.groupId)) continue;
    const key = cardKey(card);
    if (dedupe && seen.has(key)) continue;
    seen.add(key);
    mergedCards.push({ ...card, id: makeId('card_'), groupId: newGroup.id });
  }
  return { group: newGroup, cards: mergedCards };
}

/* ----------------------- answer checking ----------------------- */

export function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[.,!?;:"'„“‚‘`´]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function splitOutsideParens(str) {
  const parts = [];
  let cur = '';
  let depth = 0;
  for (const ch of String(str || '')) {
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;
    if (depth === 0 && (ch === ',' || ch === '/' || ch === ';')) {
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function buildExpectedVariants(expected) {
  const raw = String(expected || '');
  const variants = new Set();

  const add = (s) => {
    const n = normalizeText(s);
    if (n) variants.add(n);
    if (n.startsWith('to ') && n.length > 3) variants.add(n.slice(3).trim());
  };

  const addPart = (part) => {
    add(part);
    add(part.replace(/[()]/g, ' '));
    // Expand "(a, b) rest" -> "a rest", "b rest"
    const m = part.match(/^(.*?)\(([^)]+)\)(.*)$/);
    if (m && m[2].includes(',')) {
      for (const opt of m[2].split(',')) {
        if (opt.trim()) add(`${m[1]} ${opt.trim()} ${m[3]}`);
      }
    }
  };

  addPart(raw);
  for (const p of splitOutsideParens(raw)) {
    addPart(p);
  }

  return [...variants];
}

export function checkTypedAnswer(input, expected, { allowShortTypo = false } = {}) {
  const normIn = normalizeText(input);
  const normExp = normalizeText(expected);
  if (!normIn || !normExp) {
    return { exact: false, close: false, correct: false, normalizedInput: normIn, normalizedExpected: normExp };
  }

  const candidates = buildExpectedVariants(expected);
  // Also allow user to enter multiple comma/slash separated parts (e.g. "an, a")
  const inputParts = String(input)
    .split(/[,/;]/)
    .map((p) => normalizeText(p))
    .filter(Boolean);

  for (const cand of candidates) {
    if (normIn === cand) {
      return { exact: true, close: false, correct: true, normalizedInput: normIn, normalizedExpected: cand };
    }
  }
  if (inputParts.length > 1 && inputParts.every((p) => candidates.includes(p))) {
    return { exact: true, close: false, correct: true, normalizedInput: normIn, normalizedExpected: normExp };
  }
  const minTypoLen = allowShortTypo ? 3 : 4;
  for (const cand of candidates) {
    if (cand.length >= minTypoLen && levenshtein(normIn, cand) <= 1) {
      return { exact: false, close: true, correct: true, normalizedInput: normIn, normalizedExpected: cand };
    }
  }
  return { exact: false, close: false, correct: false, normalizedInput: normIn, normalizedExpected: normExp };
}

export function checkAnswerWithAlternatives(input, expected, alternatives = [], options = {}) {
  const primary = checkTypedAnswer(input, expected, options);
  if (primary.correct) {
    return { ...primary, usedAlternative: false, officialExpected: expected };
  }
  for (const alt of alternatives || []) {
    const res = checkTypedAnswer(input, alt, options);
    if (res.correct) {
      return {
        ...res,
        usedAlternative: true,
        matchedAlternative: alt,
        officialExpected: expected,
      };
    }
  }
  return { ...primary, usedAlternative: false, officialExpected: expected };
}

export function buildChoices(targetCard, poolCards, direction = 'de-en', count = 4, rng = Math.random) {
  const field = direction === 'en-de' ? 'de' : 'en';
  const correctText = targetCard[field];
  const seen = new Set([normalizeText(correctText)]);
  const distractors = [];

  const shuffledPool = [...poolCards].sort(() => rng() - 0.5);
  for (const c of shuffledPool) {
    if (c.id === targetCard.id) continue;
    const text = c[field];
    const norm = normalizeText(text);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    distractors.push({ text, correct: false });
    if (distractors.length >= count - 1) break;
  }

  if (distractors.length < count - 1) {
    const fallback = [...STARTER_DISTRACTORS].sort(() => rng() - 0.5);
    for (const item of fallback) {
      const text = item[field];
      const norm = normalizeText(text);
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      distractors.push({ text, correct: false });
      if (distractors.length >= count - 1) break;
    }
  }

  return [{ text: correctText, correct: true }, ...distractors].sort(() => rng() - 0.5);
}

/* ------------------------- CSV export/import ------------------------- */

function csvCell(val) {
  const s = String(val ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export function exportGroupsToCsv(groups, cards) {
  const groupMap = new Map(groups.map((g) => [g.id, g.name]));
  const header = ['group', 'de', 'en', 'example_de', 'example_en', 'box', 'correct_count', 'wrong_count', 'next_due'];
  const lines = [header.join(';')];
  for (const c of cards) {
    const gName = groupMap.get(c.groupId) || 'Allgemein';
    lines.push([
      csvCell(gName),
      csvCell(c.de),
      csvCell(c.en),
      csvCell(c.exampleDe || ''),
      csvCell(c.exampleEn || ''),
      c.box || 1,
      c.correctCount || 0,
      c.wrongCount || 0,
      c.nextDue || '',
    ].join(';'));
  }
  return '\uFEFF' + lines.join('\n');
}

function splitDelimitedLine(line, sep) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === sep && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseCsvFlashcards(csvText) {
  const clean = String(csvText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!clean) return [];
  const rawLines = clean.split('\n').filter((l) => l.trim());
  if (!rawLines.length) return [];

  const first = rawLines[0];
  const sep = first.includes(';') ? ';' : first.includes('\t') ? '\t' : ',';
  const firstCols = splitDelimitedLine(first, sep).map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, ''));

  const hasHeader = firstCols.some((h) => ['de', 'deutsch', 'en', 'englisch', 'english', 'german', 'front', 'back', 'group', 'gruppe'].includes(h));
  const startIdx = hasHeader ? 1 : 0;

  const colIdx = (names, fallback) => {
    for (const n of names) {
      const idx = firstCols.indexOf(n);
      if (idx !== -1) return idx;
    }
    return fallback;
  };

  const idxGroup = hasHeader ? colIdx(['group', 'gruppe', 'deck', 'test'], -1) : -1;
  const idxDe = hasHeader ? colIdx(['de', 'deutsch', 'german', 'back', 'bedeutung'], 0) : 0;
  const idxEn = hasHeader ? colIdx(['en', 'englisch', 'english', 'front', 'vokabel', 'word'], 1) : 1;
  const idxExDe = hasHeader ? colIdx(['example_de', 'beispiel_de', 'beispielsatz_de'], -1) : -1;
  const idxExEn = hasHeader ? colIdx(['example_en', 'beispiel_en', 'example', 'beispiel', 'satz'], 2) : 2;
  const idxBox = hasHeader ? colIdx(['box', 'fach'], -1) : -1;

  const items = [];
  for (let i = startIdx; i < rawLines.length; i++) {
    const cols = splitDelimitedLine(rawLines[i], sep);
    const de = (cols[idxDe] || '').trim();
    const en = (cols[idxEn] || '').trim();
    if (!de || !en) continue;
    items.push({
      group: idxGroup >= 0 ? (cols[idxGroup] || '').trim() : '',
      de,
      en,
      exampleDe: idxExDe >= 0 ? (cols[idxExDe] || '').trim() : '',
      exampleEn: idxExEn >= 0 ? (cols[idxExEn] || '').trim() : '',
      box: idxBox >= 0 ? clampBox(cols[idxBox]) : 1,
    });
  }
  return items;
}

/* -------------------- External / Anki / Quizlet -------------------- */

function stripHtmlAndSound(str) {
  return String(str || '')
    .replace(/\[sound:[^\]]+\]/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses Anki .txt/.tsv exports, Quizlet copy-paste, Markdown tables, or simple "word - translation" lists.
 */
export function parseExternalVocabText(rawText) {
  const clean = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = clean.split('\n');
  let ankiSep = '\t';
  const items = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Anki metadata headers
    if (line.startsWith('#')) {
      const sepMatch = line.match(/^#separator:(.+)$/i);
      if (sepMatch) {
        const val = sepMatch[1].trim().toLowerCase();
        if (val === 'tab') ankiSep = '\t';
        else if (val === 'semicolon') ankiSep = ';';
        else if (val === 'comma') ankiSep = ',';
        else if (val === 'pipe') ankiSep = '|';
      }
      continue;
    }

    // Markdown table row: | col1 | col2 | ... |
    if (line.startsWith('|') && line.endsWith('|')) {
      if (/^\|[\s:-]+\|/.test(line)) continue; // separator row
      const cells = line
        .slice(1, -1)
        .split('|')
        .map((c) => stripHtmlAndSound(c));
      if (cells.length >= 2) {
        const c0 = cells[0].toLowerCase();
        if (['deutsch', 'englisch', 'english', 'german', 'wort', 'vokabel', 'de', 'en'].includes(c0)) continue;
        if (cells[0] && cells[1]) {
          items.push({
            en: cells[0],
            de: cells[1],
            exampleEn: cells[2] || '',
            exampleDe: cells[3] || '',
          });
        }
      }
      continue;
    }

    // Skip obvious chat greetings / filler lines
    if (/^(hallo\b|hi\b|hey\b|guten\s+(tag|morgen|abend)|sehr\s+gerne|gerne[!,.]|hier\s+ist|viel\s+(spaß|erfolg|glück)|wenn\s+du\s|sag\s+mir|ich\s+hoffe)/i.test(line)) {
      continue;
    }
    // Skip placeholder form lines like "**Name:** ____"
    if (/_{3,}/.test(line)) continue;

    // Remove leading bullet/number markers like "1. ", "- ", "* "
    const stripped = line.replace(/^(?:\d+[.)]\s*|[-*•]\s+)/, '');

    let parts = null;
    if (stripped.includes(ankiSep)) {
      parts = splitDelimitedLine(stripped, ankiSep);
    } else if (stripped.includes('\t')) {
      parts = stripped.split('\t');
    } else if (stripped.includes(';')) {
      parts = stripped.split(';');
    } else if (stripped.includes('|')) {
      parts = stripped.split('|');
    } else if (/\s+[–—-]\s+/.test(stripped)) {
      parts = stripped.split(/\s+[–—-]\s+/);
    } else if (/\s*=\s*/.test(stripped)) {
      parts = stripped.split(/\s*=\s*/);
    } else if (/\s*:\s*/.test(stripped)) {
      parts = stripped.split(/\s*:\s*/);
    }

    if (parts && parts.length >= 2) {
      const cleanPart = (s) => stripHtmlAndSound(s).replace(/\*\*|__|`/g, '').trim();
      const first = cleanPart(parts[0]);
      const second = cleanPart(parts[1]);
      const third = parts[2] ? cleanPart(parts[2]) : '';
      const fourth = parts[3] ? cleanPart(parts[3]) : '';
      const isJunk = (s) => !s || /^[-_.*#:!?,;]+$/.test(s);
      if (!isJunk(first) && !isJunk(second)) {
        // Ignore long prose fragments accidentally split on "-" or ":"
        if (first.split(/\s+/).length > 9 && second.split(/\s+/).length > 9) continue;
        items.push({
          en: first,
          de: second,
          exampleEn: third,
          exampleDe: fourth,
        });
      }
    } else if (stripped && stripped.length <= 80 && !stripped.startsWith('|')) {
      const single = stripHtmlAndSound(stripped);
      if (single) {
        items.push({ en: single, de: '', exampleEn: '', exampleDe: '' });
      }
    }
  }

  return items;
}

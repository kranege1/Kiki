import assert from 'node:assert/strict';
import {
  tokenizeReadAlongText,
  normalizeWordForMatch,
  wordsEquivalent,
  matchSpokenWords,
  splitIntoSyllables,
  scoreWordRead,
  computeUnlockedBadges,
  isFillerWord,
  computeFocusBlocks,
} from '../public/readalong-core.js';

// Tokenization keeps punctuation for display and strips it for clean matching
const tokens = tokenizeReadAlongText('Hallo, Welt!\nWie geht es dir 3 mal?');
assert.equal(tokens.length, 8);
assert.equal(tokens[0].id, 'word-0');
assert.equal(tokens[0].display, 'Hallo,');
assert.equal(tokens[0].clean, 'hallo');
assert.equal(tokens[1].id, 'word-1');
assert.equal(tokens[1].display, 'Welt!');
assert.equal(tokens[1].clean, 'welt');
assert.equal(tokens[2].lineBreakBefore, true);
assert.equal(tokens[6].clean, '3');

// Normalization & equivalence
assert.equal(normalizeWordForMatch('Bäume!'), 'baeume');
assert.equal(normalizeWordForMatch('Straße?'), 'strasse');
assert.equal(wordsEquivalent('3', 'drei'), true);
assert.equal(wordsEquivalent('fünf', '5'), true);
assert.equal(wordsEquivalent('Freund', 'Freunde'), true);
assert.equal(wordsEquivalent('Ballettschule', 'Ballett', { allowPrefix: true }), true);
assert.equal(wordsEquivalent('Ballettschule', 'Ballett', { allowPrefix: false }), false);
assert.equal(wordsEquivalent('Evi', 'Ewi', { fuzzy: false }), false);
assert.equal(wordsEquivalent('Ballett', 'Ballet', { fuzzy: true }), true);
assert.equal(wordsEquivalent('Hund', 'Katze'), false);
assert.equal(isFillerWord('der'), true);
assert.equal(isFillerWord('Ballettschule'), false);

// Compound word split by speech recognizer ("Spitzen Schuhe" -> "Spitzenschuhe")
const compTokens = tokenizeReadAlongText('Spitzenschuhe');
assert.deepEqual(matchSpokenWords(compTokens, 0, 'Spitzen Schuhe', { lookahead: 2 }), {
  matchedIndex: 0,
  skippedCount: 0,
  matchedRangeIndices: [0],
  matchedMissedIndices: [],
});

// Focus blocks (2 sentences per block)
const longTokens = tokenizeReadAlongText('Satz eins. Satz zwei! Satz drei? Satz vier.');
const blocks = computeFocusBlocks(longTokens, { sentencesPerBlock: 2, maxWords: 28 });
assert.equal(blocks.length, 2);
assert.deepEqual(blocks[0], { start: 0, end: 3 });
assert.deepEqual(blocks[1], { start: 4, end: 7 });

// Fuzzy speech matching with lookahead, multi-word chunk catch-up & missed catch-up
const m1 = matchSpokenWords(tokens, 0, 'hallo');
assert.deepEqual(m1, { matchedIndex: 0, skippedCount: 0, matchedRangeIndices: [0], matchedMissedIndices: [] });
const m2 = matchSpokenWords(tokens, 0, 'hm welt', { lookahead: 2 });
assert.deepEqual(m2, { matchedIndex: 1, skippedCount: 1, matchedRangeIndices: [1], matchedMissedIndices: [] });
const mChunk = matchSpokenWords(tokens, 0, 'hallo welt wie geht', { lookahead: 6 });
assert.deepEqual(mChunk, { matchedIndex: 3, skippedCount: 3, matchedRangeIndices: [0, 1, 2, 3], matchedMissedIndices: [] });
const mExact = matchSpokenWords(tokens, 0, 'hm welt', { lookahead: 0 });
assert.equal(mExact, null);
const mCatchup = matchSpokenWords(tokens, 3, 'hallo', { lookahead: 4, missedIndices: [0] });
assert.deepEqual(mCatchup, { matchedIndex: null, skippedCount: 0, matchedRangeIndices: [], matchedMissedIndices: [0] });
// Filler word ("im") must not jump >1 word ahead
const jumpTokens = tokenizeReadAlongText('an und dreht sich im Kreis. Sie hat');
assert.equal(matchSpokenWords(jumpTokens, 0, 'im', { lookahead: 5, maxTokenIndex: 5 }), null);
const m3 = matchSpokenWords(tokens, 0, 'komplett anders');
assert.equal(m3, null);

// German syllable splitting
assert.deepEqual(splitIntoSyllables('lesen'), ['le', 'sen']);
assert.deepEqual(splitIntoSyllables('Sonne'), ['Son', 'ne']);
assert.deepEqual(splitIntoSyllables('Nachmittag'), ['Nach', 'mit', 'tag']);
assert.deepEqual(splitIntoSyllables('Baum'), ['Baum']);

// Scoring & streak bonus
assert.deepEqual(scoreWordRead({ assisted: false, streak: 0 }), { pointsDelta: 10, streakBonus: 0, newStreak: 1 });
assert.deepEqual(scoreWordRead({ assisted: false, streak: 9 }), { pointsDelta: 35, streakBonus: 25, newStreak: 10 });
assert.deepEqual(scoreWordRead({ assisted: true, streak: 7 }), { pointsDelta: 5, streakBonus: 0, newStreak: 0 });

// Badges
assert.deepEqual(computeUnlockedBadges({ textsCompleted: 1, bestStreak: 10, wordsRead: 100, points: 500, stars: 10 }), [
  'first_text',
  'streak_10',
  'words_100',
  'points_500',
  'stars_10',
]);

console.log('readalong: all assertions passed');

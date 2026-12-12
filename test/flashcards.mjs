import assert from 'node:assert/strict';
import {
  DAY_MS,
  createGroup,
  createCard,
  reviewCard,
  selectPracticeCards,
  splitGroupEqual,
  splitGroupByDifficulty,
  mergeGroups,
  checkTypedAnswer,
  checkAnswerWithAlternatives,
  buildChoices,
  exportGroupsToCsv,
  parseCsvFlashcards,
  parseExternalVocabText,
} from '../public/flashcards-core.js';

let passed = 0;
function check(cond, msg) {
  assert.ok(cond, msg);
  passed++;
}

// 1. Leitner SRS progression & reset
const now = 1_700_000_000_000;
let c1 = createCard({ groupId: 'g1', de: 'Apfel', en: 'apple', exampleEn: 'I eat an apple.' });
check(c1.box === 1, 'starts in box 1');
c1 = reviewCard(c1, true, now);
check(c1.box === 2 && c1.nextDue === now + 2 * DAY_MS, 'correct moves to box 2 (2 days)');
c1 = reviewCard(c1, true, now);
check(c1.box === 3 && c1.nextDue === now + 4 * DAY_MS, 'correct moves to box 3 (4 days)');
c1 = reviewCard(c1, false, now);
check(c1.box === 1 && c1.nextDue === now && c1.streak === 0, 'wrong resets to box 1 immediately');

// 2. Practice selection prioritizes due & lower-box cards
const cDue1 = createCard({ id: 'a', groupId: 'g1', de: 'eins', en: 'one', box: 1, nextDue: now - 1000 });
const cDue3 = createCard({ id: 'b', groupId: 'g1', de: 'drei', en: 'three', box: 3, nextDue: now - 2000 });
const cFuture = createCard({ id: 'c', groupId: 'g1', de: 'zukunft', en: 'future', box: 4, nextDue: now + DAY_MS });
const dueSelected = selectPracticeCards([cFuture, cDue3, cDue1], { mode: 'due', limit: 10, nowMs: now });
check(dueSelected.length === 2 && dueSelected[0].id === 'a' && dueSelected[1].id === 'b', 'due mode picks lower box first and excludes future cards');

const allSelected = selectPracticeCards([cFuture, cDue3, cDue1], { mode: 'all', limit: 2, nowMs: now, rng: () => 0.1 });
check(allSelected.length === 2, 'all mode respects limit');

// 3. Split & Merge groups
const gOrig = createGroup({ id: 'g1', name: 'Unit 1', emoji: '🇬🇧' });
const cards4 = [
  createCard({ groupId: 'g1', de: 'Hund', en: 'dog', box: 1 }),
  createCard({ groupId: 'g1', de: 'Katze', en: 'cat', box: 2 }),
  createCard({ groupId: 'g1', de: 'Maus', en: 'mouse', box: 4 }),
  createCard({ groupId: 'g1', de: 'Vogel', en: 'bird', box: 5 }),
];
const eqSplit = splitGroupEqual(gOrig, cards4, 2);
check(eqSplit.groups.length === 2 && eqSplit.cards.length === 4, 'equal split creates 2 groups with 4 cards');
check(eqSplit.groups[0].name === 'Unit 1 (Teil 1)', 'equal split names groups');

const diffSplit = splitGroupByDifficulty(gOrig, cards4);
check(diffSplit.groups.length === 2, 'difficulty split creates 2 groups');
check(diffSplit.cards.filter((c) => c.groupId === diffSplit.groups[0].id).length === 2, '2 hard cards in Noch üben');

const g2 = createGroup({ id: 'g2', name: 'Unit 2' });
const dupCard = createCard({ groupId: 'g2', de: 'hund', en: 'Dog!' });
const uniqueCard = createCard({ groupId: 'g2', de: 'Fisch', en: 'fish' });
const merged = mergeGroups(['g1', 'g2'], [...cards4, dupCard, uniqueCard], 'Schularbeit 1', { dedupe: true });
check(merged.group.name === 'Schularbeit 1' && merged.cards.length === 5, 'merge deduplicates normalized pairs');

// 4. Answer checking & choices
check(checkTypedAnswer('  Apple! ', 'apple').exact === true, 'case/punctuation tolerant exact match');
check(checkTypedAnswer('aple', 'apple').close === true, 'levenshtein 1 typo accepted as close');
check(checkTypedAnswer('banana', 'apple').correct === false, 'wrong word rejected');
check(checkTypedAnswer('glad', 'happy / glad').exact === true, 'slash alternative accepted');
check(checkTypedAnswer('a', 'a, an').exact === true, 'comma alternative 1 accepted');
check(checkTypedAnswer('an', 'a, an').exact === true, 'comma alternative 2 accepted');
check(checkTypedAnswer('an, a', 'a, an').exact === true, 'reordered comma alternatives accepted');
check(checkTypedAnswer('schrecklich', 'schrecklich, schlecht').exact === true, 'German comma alternative accepted');
check(checkTypedAnswer('to answer', '(to) answer').exact === true, 'parenthetical (to) accepted');
check(checkTypedAnswer('answer', '(to) answer').exact === true, 'without (to) accepted');
check(checkTypedAnswer('act', 'to act').exact === true, 'verb without to accepted');
check(checkTypedAnswer('are', '(you) are / (we, they) are').exact === true, 'bare verb are accepted');
check(checkTypedAnswer('you are', '(you) are / (we, they) are').exact === true, 'you are accepted');
check(checkTypedAnswer('we are', '(you) are / (we, they) are').exact === true, 'we are expanded from parens accepted');
check(checkTypedAnswer('they are', '(you) are / (we, they) are').exact === true, 'they are expanded from parens accepted');
check(checkTypedAnswer('wir sind', 'du bist, ihr seid, (wir, sie) sind').exact === true, 'wir sind accepted');
check(checkTypedAnswer('ihr seid', 'du bist, ihr seid, (wir, sie) sind').exact === true, 'ihr seid accepted');
check(checkTypedAnswer('ECT.', 'to act', { allowShortTypo: true }).close === true, 'mic 3-letter phonetic match ECT. -> to act accepted');
const altHit = checkAnswerWithAlternatives('furchtbar', 'schrecklich, schlecht', ['furchtbar', 'grauenhaft']);
check(altHit.correct && altHit.usedAlternative && altHit.officialExpected === 'schrecklich, schlecht', 'alternative meaning accepted and flagged');
const altOff = checkAnswerWithAlternatives('furchtbar', 'schrecklich, schlecht', []);
check(!altOff.correct, 'alternative rejected when disabled/empty');

const qGroup = createGroup({ name: 'Biologie Laubbäume', kind: 'quiz', subject: 'Biologie', emoji: '🧬' });
check(qGroup.kind === 'quiz' && qGroup.subject === 'Biologie', 'quiz group preserves kind and subject');
const qSplit = splitGroupEqual(qGroup, [
  createCard({ groupId: qGroup.id, de: 'Frage 1', en: 'Antwort 1' }),
  createCard({ groupId: qGroup.id, de: 'Frage 2', en: 'Antwort 2' }),
], 2);
check(qSplit.groups.every((g) => g.kind === 'quiz' && g.subject === 'Biologie'), 'split preserves quiz kind and subject');

const itGroup = createGroup({ name: 'Italienisch Urlaub', lang: 'it' });
check(itGroup.lang === 'it' && itGroup.emoji === '🇮🇹', 'Italian vocab group sets lang and flag');
const itSplit = splitGroupEqual(itGroup, [
  createCard({ groupId: itGroup.id, de: 'Hallo', en: 'ciao' }),
  createCard({ groupId: itGroup.id, de: 'Danke', en: 'grazie' }),
], 2);
check(itSplit.groups.every((g) => g.lang === 'it'), 'split preserves vocab language');

const choices = buildChoices(cards4[0], [cards4[0]], 'de-en', 4);
check(choices.length === 4 && choices.filter((x) => x.correct).length === 1, 'choices padded to 4 with 1 correct');

// 5. CSV round-trip
const csv = exportGroupsToCsv([gOrig], cards4);
check(csv.startsWith('\uFEFFgroup;de;en;example_de;example_en'), 'CSV has BOM and header');
const parsedCsv = parseCsvFlashcards(csv);
check(parsedCsv.length === 4 && parsedCsv[0].group === 'Unit 1' && parsedCsv[0].de === 'Hund', 'CSV round-trip preserves group and cards');

// 6. External Anki / Quizlet / Markdown import
const ankiTxt = `#separator:tab\n#html:true\n<b>apple</b>[sound:a.mp3]\tApfel\tI eat an apple.<br>Ich esse einen Apfel.\nrun\trennen`;
const ankiParsed = parseExternalVocabText(ankiTxt);
check(ankiParsed.length === 2 && ankiParsed[0].en === 'apple' && ankiParsed[0].de === 'Apfel', 'Anki export parsed & HTML/sound stripped');
check(ankiParsed[0].exampleEn.includes('I eat an apple.'), 'Anki 3rd column mapped to exampleEn');

const mdTable = `| Englisch | Deutsch | Beispiel |\n|---|---|---|\n| tree | Baum | The tree is tall. |`;
const mdParsed = parseExternalVocabText(mdTable);
check(mdParsed.length === 1 && mdParsed[0].en === 'tree' && mdParsed[0].de === 'Baum', 'Markdown table parsed');

const listTxt = `1. sun - Sonne\n2. moon - Mond`;
const listParsed = parseExternalVocabText(listTxt);
check(listParsed.length === 2 && listParsed[1].en === 'moon' && listParsed[1].de === 'Mond', 'Numbered dash list parsed');

console.log(`flashcards: ${passed} assertions passed`);

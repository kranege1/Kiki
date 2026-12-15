import assert from 'node:assert/strict';
import {
  TOPIC_STOPWORDS,
  TOPIC_DOMAINS,
  extractTopicInfo,
  detectTopicShift,
} from '../public/topic-shift.js';

// 1. Exports & extractTopicInfo sanity checks
assert.ok(TOPIC_STOPWORDS instanceof Set);
assert.ok(TOPIC_STOPWORDS.has('bitte'));
assert.ok(TOPIC_STOPWORDS.has('warum'));
assert.ok(Array.isArray(TOPIC_DOMAINS) && TOPIC_DOMAINS.length >= 6);

const info = extractTopicInfo(['Bitte erkläre mir Brüche und das Dreieck!', 'Noch eine Frage dazu.']);
assert.ok(info.domains.has('math'));
assert.ok(info.words.has('brüche'));
assert.ok(info.words.has('dreieck'));
assert.ok(!info.words.has('bitte'), 'stopwords are excluded');
assert.ok(!info.words.has('frage'), 'stopwords are excluded');
assert.ok(!info.words.has('dazu'), 'words shorter than 5 chars are excluded');

// 2. Short, empty, or insufficient history inputs return false
assert.equal(detectTopicShift(null, 'Erzähl mir etwas über Dinosaurier'), false);
assert.equal(detectTopicShift([], 'Erzähl mir etwas über Dinosaurier'), false);
assert.equal(detectTopicShift(['Nur eine Nachricht'], 'Erzähl mir etwas über Dinosaurier'), false);

const mathHistory = [
  'Wie löse ich eine Gleichung mit Brüchen?',
  'Kannst du mir noch eine Aufgabe mit einem Dreieck zeigen?',
];
assert.equal(detectTopicShift(mathHistory, ''), false);
assert.equal(detectTopicShift(mathHistory, '   '), false);
assert.equal(detectTopicShift(mathHistory, null), false);
assert.equal(detectTopicShift(mathHistory, 'Kurz?'), false);
assert.equal(detectTopicShift(mathHistory, '123456789'), false);

// 3. Follow-up questions stay false (even with different words/domains)
for (const prefix of [
  'Warum funktioniert das so bei den Römern?',
  'Wieso ist der Strom hier so stark?',
  'Weshalb brauchen Bäume Wasser?',
  'Und wie geht das auf Englisch?',
  'Aber was passiert bei einem Atom?',
  'Nochmal langsam zum Mitschreiben bitte',
  'Genauer gesagt meine ich die Geschichte',
  'Weiter mit dem nächsten Schritt bitte',
  'Dazu habe ich noch eine andere Idee',
  'Davon habe ich noch nie gehört',
  'Damit komme ich jetzt besser klar',
  'Beispiel für eine andere Aufgabe bitte',
  'Anders gefragt: wie geht das mit der Turtle?',
  'Kürzer wäre mir das viel lieber',
  'Einfacher erklärt wäre das super',
  'Lösung für die zweite Aufgabe bitte',
  'Hilfe bei diesem Schritt wäre toll',
]) {
  assert.equal(detectTopicShift(mathHistory, prefix), false, `follow-up prefix should stay false: ${prefix}`);
}

// Same domain + shared keyword stays false
assert.equal(
  detectTopicShift(mathHistory, 'Wie berechne ich den Umfang von diesem Dreieck?'),
  false
);

// 4. Domain changes return true
assert.equal(
  detectTopicShift(mathHistory, 'Erzähl mir etwas über das Mittelalter und die Römer'),
  true,
  'math -> history should detect topic shift'
);
assert.equal(
  detectTopicShift(
    [
      'Wie programmiere ich eine Schleife in Basic?',
      'Wie zeichnet die Turtle einen Kreis?',
    ],
    'Wie atmet ein Fisch unter Wasser?'
  ),
  true,
  'code -> bio should detect topic shift'
);
assert.equal(
  detectTopicShift(
    [
      'Was ist elektrische Spannung und Strom?',
      'Wie funktioniert ein Magnet in der Physik?',
    ],
    'Kannst du mir englische Vokabeln für Grammatik geben?'
  ),
  true,
  'physics -> lang should detect topic shift'
);

// Shared domain with shared keyword stays false
assert.equal(
  detectTopicShift(
    [
      'Wie funktioniert ein Magnet in der Physik?',
      'Welche Kraft wirkt auf den Magnet im Experiment?',
    ],
    'Wie stark ist die Kraft von diesem Magnet?'
  ),
  false,
  'same physics domain with shared keyword should stay false'
);

// 5. Unrelated keyword shifts (no domain match) return true
const spaceHistory = [
  'Wie viele Planeten kreisen um unsere Sonne?',
  'Wie weit ist der Jupiter von der Erde entfernt?',
];
assert.equal(
  detectTopicShift(spaceHistory, 'Welches Rezept eignet sich für einen leckeren Schokoladenkuchen?'),
  true,
  'unrelated keywords without domain match should detect topic shift'
);

// Same non-domain topic with shared keyword stays false
assert.equal(
  detectTopicShift(spaceHistory, 'Welche Monde kreisen eigentlich um den Jupiter?'),
  false,
  'shared keyword jupiter should stay false'
);

// Too few non-stopword keywords in previous or new message stays false
assert.equal(
  detectTopicShift(['Hallo Kiki', 'Wie geht es dir?'], 'Was ist das heute für ein Wetter?'),
  false,
  'fewer than 3 previous keywords should stay false'
);
assert.equal(
  detectTopicShift(spaceHistory, 'Backen ist toll!'),
  false,
  'fewer than 2 new keywords should stay false'
);

console.log('topic-shift tests: all passed');

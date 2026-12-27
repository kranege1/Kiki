import assert from 'node:assert/strict';
import {
  numberedListing,
  buildEditPrompt,
  extractCode,
  stripLineNumbers,
  hasLineNumbers,
  splitAnswer,
  diffLines,
} from '../public/code-assist.js';

assert.equal(
  numberedListing('PRINT 1\nPRINT 2'),
  '1 PRINT 1\n2 PRINT 2'
);
assert.equal(
  numberedListing('10 PRINT 1\n20 PRINT 2'),
  '10 PRINT 1\n20 PRINT 2',
  'existing numbers preserved'
);
assert.equal(numberedListing('PRINT 1\n\nPRINT 2'), '1 PRINT 1\n\n3 PRINT 2', 'real line numbers kept across blank lines');

const prompt = buildEditPrompt('FOR i = 1 TO 3\nPRINT i\nNEXT i', 'rückwärts zählen');
assert.ok(prompt.includes('1 FOR i = 1 TO 3'), 'listing has line numbers');
assert.ok(prompt.includes('Aufgabe: rückwärts zählen'));
assert.ok(/ohne Zeilennummern/i.test(prompt));
assert.ok(prompt.includes('--- CODE ANFANG ---'), 'code is delimited');
assert.ok(prompt.includes('NICHT Teil der Aufgabe'), 'code marked as context');
const freshPrompt = buildEditPrompt('PRINT 1', 'schreibe ein Sieb', { fresh: true });
assert.ok(!freshPrompt.includes('--- CODE ANFANG ---'), 'fresh prompt has no current code');
assert.ok(freshPrompt.includes('vollständig neues Programm'), 'fresh prompt says new program');
assert.ok(prompt.includes('kurze Erklärung'), 'asks for an explanation');
assert.ok(!prompt.includes('ohne Erklärung'), 'does not forbid explanations');

assert.equal(
  extractCode('Hier:\n```basic\nPRINT 1\n```\nViel Spaß'),
  'PRINT 1'
);
assert.equal(extractCode('```\nPRINT 2\n```'), 'PRINT 2');
assert.equal(extractCode('PRINT 3\nPRINT 4'), 'PRINT 3\nPRINT 4', 'unfenced code accepted');
assert.equal(extractCode('Das ist nur Text über ein Programm.'), null);
assert.equal(extractCode(''), null);

assert.equal(stripLineNumbers('10 PRINT 1\n20 PRINT 2'), 'PRINT 1\nPRINT 2');
assert.equal(stripLineNumbers('PRINT 1'), 'PRINT 1');

assert.equal(hasLineNumbers('10 PRINT 1\n20 PRINT 2'), true);
assert.equal(hasLineNumbers('PRINT 1\nPRINT 2'), false);
assert.equal(hasLineNumbers(''), false);

// splitAnswer
const split = splitAnswer('Ich zähle jetzt rückwärts.\n\n```basic\nFOR i = 3 TO 1 STEP -1\nNEXT i\n```\nFertig.');
assert.equal(split.code, 'FOR i = 3 TO 1 STEP -1\nNEXT i');
assert.ok(split.explanation.includes('rückwärts'));
assert.ok(split.explanation.includes('Fertig'));
assert.deepEqual(splitAnswer('nur Text'), { explanation: 'nur Text', code: '' });

// diffLines
const d1 = diffLines('PRINT 1\nPRINT 2', 'PRINT 1\nPRINT 3');
assert.deepEqual(d1.changed, [1]);
assert.equal(d1.added, 1);
const d2 = diffLines('A\nB', 'A\nB');
assert.deepEqual(d2.changed, []);
const d3 = diffLines('A', 'A\nB\nC');
assert.deepEqual(d3.changed, [1, 2]);

// the prompt must contain the exact dialect rules
const editPrompt = buildEditPrompt('PRINT 1', 'ändere etwas');
assert.ok(editPrompt.includes('RND(n)'), 'RND with parentheses documented');
assert.ok(editPrompt.includes('CIRCLE r'), 'CIRCLE with one radius documented');
assert.ok(editPrompt.includes('CIRCLE x, y, r'), 'positioned circle documented');
assert.ok(editPrompt.includes('SETXY x, y'), 'SETXY documented');
assert.ok(editPrompt.includes('RGB(r, g, b)'), 'RGB documented');
assert.ok(editPrompt.includes('Keine Zeilennummern'), 'no line numbers');

// robust extraction
assert.equal(extractCode('~~~basic\nPRINT 1\n~~~'), 'PRINT 1');
assert.equal(extractCode('Hier:\n```basic\nPRINT 1\n(abgeschnitten'), 'PRINT 1\n(abgeschnitten');
assert.equal(
  extractCode('Klar! Das Programm:\n\nDIM a(3)\na(0) = 1\nFOR i = 0 TO 1\n  PRINT a(i)\nNEXT i\n\nViel Spaß!'),
  'DIM a(3)\na(0) = 1\nFOR i = 0 TO 1\n  PRINT a(i)\nNEXT i'
);
const truncated = splitAnswer('Ich baue das so:\n```basic\nPRINT 1\n(ohne Ende');
assert.ok(truncated.code.includes('PRINT 1'));
assert.ok(truncated.explanation.includes('Ich baue das so'));

console.log('code-assist: 38 assertions passed');

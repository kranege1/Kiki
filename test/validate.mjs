import assert from 'node:assert/strict';
import { validateBasic } from '../public/basic.js';

const messages = (source) => validateBasic(source).map((e) => e.message);

assert.deepEqual(validateBasic('PRINT 1\nFOR i = 1 TO 3\n  PRINT i\nNEXT i'), [], 'valid program has no errors');

assert.ok(messages('PRINT (1 + 2').some((m) => /schließende Klammer/.test(m)), 'missing closing paren');
assert.ok(messages('PRINT 1 + 2)').some((m) => /zu viel/.test(m)), 'extra closing paren');
assert.ok(messages('PRINT SIN * 5').some((m) => /Klammern/.test(m)), 'builtin without parens');
assert.ok(messages('PRINT RND * 400').length === 0, 'RND without parens allowed');
assert.ok(messages('CIRCLE 1, 2').some((m) => /Radius oder/.test(m)), 'circle with two args');
assert.ok(messages('SETXY 10').some((m) => /x und y/.test(m)), 'setxy with one arg');
assert.ok(messages('FD').some((m) => /braucht eine Zahl/.test(m)), 'fd without arg');
assert.ok(messages('IF 1 = 1 THEN\nPRINT 1').some((m) => /END IF/.test(m)), 'missing END IF');
assert.ok(messages('NEXT i').some((m) => /NEXT ohne FOR/.test(m)), 'next without for');
assert.ok(messages('IF 1 = 1 THEN\nPRINT 1\nEND IF').length === 0, 'complete if is fine');
assert.ok(messages('PRINT "offen').some((m) => /Anführungszeichen/.test(m)), 'unterminated string');
assert.ok(messages('DIM x').some((m) => /AS/.test(m)), 'dim without type');
assert.ok(messages('FOR i = 1\nNEXT i').some((m) => /TO/.test(m)), 'for without TO');
assert.ok(messages('IF 1 = 1 THEN\nPRINT 1\nELSE\nPRINT 2\nEND IF').length === 0, 'else block is fine');

const lineInfo = validateBasic('PRINT 1\nPRINT (2');
assert.equal(lineInfo[0].line, 1, 'error points to the right line');

// parenthesis style is fine for commands
assert.deepEqual(validateBasic('CIRCLE(0, 0, 50)'), []);
assert.deepEqual(validateBasic('COLOR("rot")\nFD(50)\nSETXY(1, 2)'), []);
assert.ok(validateBasic('FD()').length > 0, 'empty parenthesis is still an error');

assert.deepEqual(validateBasic('COLOR RGB(0, 0, 255)'), []);
assert.ok(messages('COLOR RGB').some((m) => /Klammern/.test(m)), 'RGB needs parentheses');

// WHILE, INPUT and turtle extras
assert.ok(messages('WHILE i < 3\nPRINT i').some((m) => /WEND/.test(m)), 'missing WEND');
assert.ok(messages('WEND').some((m) => /WEND ohne WHILE/.test(m)), 'WEND without WHILE');
assert.ok(messages('INPUT').some((m) => /Variablenname/.test(m)), 'INPUT without variable');
assert.ok(messages('TEXT "Hallo", 0').some((m) => /Text, x und y/.test(m)), 'TEXT needs three parts');
assert.ok(messages('PENWIDTH').some((m) => /PENWIDTH braucht/.test(m)), 'PENWIDTH needs a number');
assert.ok(messages('FILL 1').some((m) => /keine Angaben/.test(m)), 'FILL takes no args');
assert.deepEqual(validateBasic('WHILE i < 3\nPRINT i\nWEND'), [], 'complete WHILE is fine');
assert.deepEqual(validateBasic('INPUT "Name"; n'), [], 'INPUT is fine');

// arrays
assert.deepEqual(validateBasic('DIM a(3)\na(0) = 5'), []);
assert.deepEqual(validateBasic('DIM a(3) AS INTEGER'), []);

// CONST, PSET, LINE, BEEP
assert.ok(messages('CONST PI').some((m) => /CONST/.test(m)), 'CONST without value');
assert.ok(messages('PSET 10').some((m) => /x und y/.test(m)), 'PSET needs two values');
assert.ok(messages('LINE 1, 2, 3').some((m) => /x1, y1, x2, y2/.test(m)), 'LINE needs four values');
assert.ok(messages('BEEP 1').some((m) => /keine Angaben/.test(m)), 'BEEP takes no args');
assert.deepEqual(validateBasic('CONST PI = 3.14\nPRINT PI'), []);
assert.deepEqual(validateBasic('PSET 1, 2\nLINE 1, 2, 3, 4\nBEEP'), []);

console.log('validate: 36 assertions passed');

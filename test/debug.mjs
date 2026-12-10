import assert from 'node:assert/strict';
import { runBasic } from '../public/basic.js';

const result = runBasic('DIM a(2)\na(0) = 1\na(1) = 2\nPRINT a(0) + a(1)', { debug: true });
const session = result.debug;

let snap = session.snapshot();
assert.equal(snap.line, 0, 'starts before the first line');
assert.equal(snap.done, false);

snap = session.step();
assert.equal(snap.line, 1, 'step moves to line 2');
snap = session.step();
assert.equal(snap.line, 2);
const names = snap.variables.map((v) => v.name);
assert.ok(names.includes('A'), 'array is listed');

snap = session.step();
snap = session.step();
assert.equal(snap.done, true, 'program finishes');
assert.equal(snap.error, null);

// lookup
const lookupSession = runBasic('punkte = 7\nPRINT punkte', { debug: true }).debug;
lookupSession.step();
assert.equal(lookupSession.lookup('PUNKTE'), 'PUNKTE = 7');
assert.equal(lookupSession.lookup('UNBEKANNT'), null);

// runtime error is reported by the session
const bad = runBasic('PRINT 1 / 0', { debug: true }).debug;
const err = bad.step();
assert.ok(err.error && /durch 0 teilen/.test(err.error.message), 'division error surfaces');

console.log('debug: 9 assertions passed');

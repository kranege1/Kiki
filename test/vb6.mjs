import assert from 'node:assert/strict';
import { runBasic } from '../public/basic.js';

function run(src) {
  const lines = [];
  let buf = '';
  runBasic(src, {
    onPrint: (text, nl = true) => {
      buf += text;
      if (nl) {
        lines.push(buf);
        buf = '';
      }
    },
  });
  if (buf) lines.push(buf);
  return lines;
}

assert.deepEqual(run('RANDOMIZE TIMER\nPRINT TRUE; FALSE'), ['10']);
assert.deepEqual(run('PRINT vbRed'), ['#e53935']);
assert.deepEqual(run('PRINT 7 \\ 2'), ['3']);
assert.deepEqual(run('PRINT CINT(2.6); CSTR(42); CBOOL(5); IIF(TRUE, "ja", "nein")'), ['3421ja']);
assert.deepEqual(run('a = 1\nb = 9\nSWAP a, b\nPRINT a; b'), ['91']);
assert.deepEqual(run('SUB Show(BYVAL x AS INTEGER)\nPRINT x\nEND SUB\nCALL Show(7)'), ['7']);
assert.deepEqual(run('i = 0\nDO WHILE i < 3\ni = i + 1\nLOOP\nPRINT i'), ['3']);
assert.deepEqual(run('j = 0\nDO\nj = j + 1\nIF j = 2 THEN EXIT DO\nLOOP UNTIL j > 10\nPRINT j'), ['2']);
assert.deepEqual(
  run('k = 2\nSELECT CASE k\nCASE 1\nPRINT "eins"\nCASE 2, 3\nPRINT "zwei-drei"\nCASE ELSE\nPRINT "sonst"\nEND SELECT'),
  ['zwei-drei']
);
assert.deepEqual(
  run('k = 9\nSELECT CASE k\nCASE 1\nPRINT "eins"\nCASE ELSE\nPRINT "sonst"\nEND SELECT'),
  ['sonst']
);

console.log('vb6: 10 assertions passed');

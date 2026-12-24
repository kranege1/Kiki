import assert from 'node:assert/strict';
import { runBasic, parseProgram, withImplicitLineNumbers, BasicError } from '../public/basic.js';

function run(source, extra = {}) {
  const lines = [];
  const turtleCalls = [];
  runBasic(source, {
    onPrint: (text) => lines.push(text),
    turtle: {
      forward: (n) => turtleCalls.push(['fd', n]),
      turn: (n) => turtleCalls.push(['turn', n]),
      home: () => turtleCalls.push(['home']),
      penUp: () => turtleCalls.push(['pu']),
      penDown: () => turtleCalls.push(['pd']),
      color: (c) => turtleCalls.push(['color', c]),
      circle: (r) => turtleCalls.push(['circle', r]),
      circleAt: (x, y, r) => turtleCalls.push(['circleAt', x, y, r]),
      setXY: (x, y) => turtleCalls.push(['setxy', x, y]),
      penWidth: (w) => turtleCalls.push(['width', w]),
      fill: (v) => turtleCalls.push(['fill', v]),
      text: (t, x, y) => turtleCalls.push(['text', t, x, y]),
      pset: (x, y) => turtleCalls.push(['pset', x, y]),
      line: (x1, y1, x2, y2) => turtleCalls.push(['line', x1, y1, x2, y2]),
      rect: (x, y, w, h) => turtleCalls.push(['rect', x, y, w, h]),
      ellipse: (x, y, rx, ry) => turtleCalls.push(['ellipse', x, y, rx, ry]),
      triangle: (x1, y1, x2, y2, x3, y3) => turtleCalls.push(['triangle', x1, y1, x2, y2, x3, y3]),
      arc: (x, y, r, s, e) => turtleCalls.push(['arc', x, y, r, s, e]),
      hideTurtle: () => turtleCalls.push(['ht']),
      showTurtle: () => turtleCalls.push(['st']),
      drawAxis: (xmin, xmax, ymin, ymax) => turtleCalls.push(['drawAxis', xmin, xmax, ymin, ymax]),
      legend: (v) => turtleCalls.push(['legend', v]),
      setDashed: (v) => turtleCalls.push(['dashed', v]),
      bgColor: (c) => turtleCalls.push(['bgColor', c]),
      arrow: (x1, y1, x2, y2) => turtleCalls.push(['arrow', x1, y1, x2, y2]),
      pause: (ms) => turtleCalls.push(['pause', ms]),
      drawAxis3D: (...a) => turtleCalls.push(['drawAxis3D', ...a]),
      box3D: (...a) => turtleCalls.push(['box3D', ...a]),
      cone3D: (...a) => turtleCalls.push(['cone3D', ...a]),
      cylinder3D: (...a) => turtleCalls.push(['cylinder3D', ...a]),
      sphere3D: (...a) => turtleCalls.push(['sphere3D', ...a]),
      pyramid3D: (...a) => turtleCalls.push(['pyramid3D', ...a]),
      torus3D: (...a) => turtleCalls.push(['torus3D', ...a]),
      line3D: (...a) => turtleCalls.push(['line3D', ...a]),
      arrow3D: (...a) => turtleCalls.push(['arrow3D', ...a]),
      camera3D: (...a) => turtleCalls.push(['camera3D', ...a]),
      point3D: (...a) => turtleCalls.push(['point3D', ...a]),
      text3D: (...a) => turtleCalls.push(['text3D', ...a]),
      beep: () => turtleCalls.push(['beep']),
      clear: () => turtleCalls.push(['clear']),
    },
    ...extra,
  });
  return { lines, turtleCalls };
}

assert.deepEqual(run('10 PRINT 2+3*4').lines, ['14']);
assert.deepEqual(run('10 LET A = 7\n20 PRINT A * 8').lines, ['56']);
assert.deepEqual(run('10 PRINT "Hallo " + "Welt"').lines, ['Hallo Welt']);
assert.deepEqual(run('10 PRINT "Hallo"; "!"').lines, ['Hallo!']);
assert.deepEqual(run('10 PRINT 1; 2; 3').lines, ['123']);
assert.deepEqual(run('A=5\nPRINT A*2').lines, ['10']);

// IF … THEN line number
assert.deepEqual(
  run('10 LET A=5\n20 IF A>3 THEN 50\n30 PRINT "klein"\n40 END\n50 PRINT "gross"').lines,
  ['gross']
);
assert.deepEqual(
  run('10 LET A=1\n20 IF A>3 THEN 50\n30 PRINT "klein"\n40 END\n50 PRINT "gross"').lines,
  ['klein']
);
// IF … THEN statement
assert.deepEqual(run('10 IF 1=1 THEN PRINT "ja"').lines, ['ja']);

// FOR loop
assert.deepEqual(run('10 FOR I=1 TO 3\n20 PRINT I\n30 NEXT I').lines, ['1', '2', '3']);
assert.deepEqual(run('10 FOR I=3 TO 1 STEP -1\n20 PRINT I\n30 NEXT I').lines, ['3', '2', '1']);
assert.deepEqual(run('10 FOR I=5 TO 1\n20 PRINT I\n30 NEXT I').lines, [], 'empty loop prints nothing');

// comparisons and boolean logic
assert.deepEqual(run('10 PRINT 3 > 2 AND 2 > 1').lines, ['1']);
assert.deepEqual(run('10 PRINT NOT 0').lines, ['1']);

// turtle
const t = run('10 HOME\n20 FD 50\n30 RT 90\n40 FD 30\n50 PU\n60 FD 10\n70 COLOR "rot"\n80 CIRCLE 20');
assert.deepEqual(t.turtleCalls[0], ['home']);
assert.deepEqual(t.turtleCalls[1], ['fd', 50]);
assert.deepEqual(t.turtleCalls[2], ['turn', -90]);
assert.deepEqual(t.turtleCalls[3], ['fd', 30]);
assert.deepEqual(t.turtleCalls[4], ['pu']);
assert.deepEqual(t.turtleCalls[6], ['color', 'rot']);
assert.deepEqual(t.turtleCalls[7], ['circle', 20]);

// functions
assert.deepEqual(run('10 PRINT INT(3.9); " "; ABS(-4); " "; ROUND(2.4)').lines, ['3 4 2']);

// errors
assert.throws(() => run('10 PRINT 1/0'), (e) => e instanceof BasicError && /durch 0/.test(e.message));
assert.throws(() => run('10 GOTO 99'), /Zeile 99/);
assert.throws(() => run('10 FOO'), /verstehe ich nicht|nicht ausführen/);
assert.throws(() => run('10 PRINT "offen'), (e) => /Anführungszeichen/.test(e.message));

// runaway loop is stopped
assert.throws(
  () => run('10 PRINT "x"\n20 GOTO 10', { maxOutput: 50 }),
  (e) => e instanceof BasicError && /zu viel|zu lange/.test(e.message)
);
assert.throws(
  () => run('10 GOTO 10', { maxSteps: 1000 }),
  (e) => e instanceof BasicError && /zu lange/.test(e.message)
);

// parsing: numbers sort, statements per line
const parsed = parseProgram('20 PRINT 2\n10 PRINT 1');
assert.equal(parsed.entries[0].number, 10);
assert.equal(parsed.labels.get(20), 1);

// comments
assert.deepEqual(run("10 REM das ist ein Kommentar: mit Doppelpunkt\n20 PRINT 5 ' auch das").lines, ['5']);

// line numbers are optional and can be assigned by the editor
assert.deepEqual(run('PRINT 1\nPRINT 2').lines, ['1', '2']);
assert.deepEqual(
  run('PRINT "a"\nGOTO 30\nPRINT "b"').lines,
  ['a', 'b'],
  'implicit numbers 10/20/30 make GOTO 30 work'
);
assert.equal(withImplicitLineNumbers('PRINT 1\nPRINT 2'), '10 PRINT 1\n20 PRINT 2');
assert.equal(withImplicitLineNumbers('10 PRINT 1'), '10 PRINT 1');
assert.throws(() => withImplicitLineNumbers('10 PRINT 1\nPRINT 2'), /alle Zeilen/);

// ---- VB6 style blocks ----
assert.deepEqual(
  run('IF 1 = 1 THEN\nPRINT "ja"\nELSE\nPRINT "nein"\nEND IF').lines,
  ['ja']
);
assert.deepEqual(
  run('IF 1 = 2 THEN\nPRINT "ja"\nELSE\nPRINT "nein"\nEND IF').lines,
  ['nein']
);
assert.deepEqual(
  run('LET X = 2\nIF X = 1 THEN\nPRINT "eins"\nELSEIF X = 2 THEN\nPRINT "zwei"\nELSE\nPRINT "anderes"\nEND IF').lines,
  ['zwei']
);
assert.deepEqual(
  run('FOR I = 1 TO 3\nIF I = 2 THEN\nPRINT "zwei"\nEND IF\nNEXT I').lines,
  ['zwei']
);

// ---- SUB ----
assert.deepEqual(
  run('SUB greet(name)\nPRINT "Hallo "; name\nEND SUB\nCALL greet("Mia")').lines,
  ['Hallo Mia']
);
assert.deepEqual(run('SUB hi()\nPRINT "hi"\nEND SUB\nCALL hi()').lines, ['hi']);
assert.deepEqual(
  run('LET G = 7\nSUB show()\nPRINT G\nEND SUB\nCALL show()').lines,
  ['7'],
  'SUB sees globals'
);
assert.deepEqual(
  run('SUB setQ()\nLET Q = 5\nEND SUB\nCALL setQ()\nPRINT Q').lines,
  ['0'],
  'SUB variables stay local'
);
assert.deepEqual(
  run('SUB early()\nPRINT "a"\nEXIT SUB\nPRINT "b"\nEND SUB\nCALL early()').lines,
  ['a']
);

// ---- FUNCTION ----
assert.deepEqual(
  run('FUNCTION double(n)\nRETURN n * 2\nEND FUNCTION\nPRINT double(21)').lines,
  ['42']
);
assert.deepEqual(
  run('FUNCTION add(a, b)\nadd = a + b\nEND FUNCTION\nPRINT add(2, 3)').lines,
  ['5'],
  'return value via function name'
);
assert.deepEqual(
  run('FUNCTION fact(n)\nIF n <= 1 THEN\nRETURN 1\nEND IF\nRETURN n * fact(n - 1)\nEND FUNCTION\nPRINT fact(5)').lines,
  ['120'],
  'recursion works'
);
assert.throws(
  () => run('SUB a()\nPRINT 1\nEND SUB\nCALL a(1)'),
  /braucht 0 Wert/
);

// block structure errors
assert.throws(() => run('IF 1 = 1 THEN\nPRINT "x"'), /END IF/);
assert.throws(() => run('END IF'), /END IF ohne IF/);
assert.throws(() => run('ELSE\nPRINT 1'), /ELSE ohne IF/);

// pen aliases
assert.deepEqual(
  run('PU\nPD\nPEN UP\nPEN DOWN\nSTIFT HOCH\nSTIFT RUNTER').turtleCalls,
  [['pu'], ['pd'], ['pu'], ['pd'], ['pu'], ['pd']]
);
assert.deepEqual(run('PEN "blau"').turtleCalls, [['color', 'blau']]);
assert.throws(() => run('STIFT SEITWAERTS'), /STIFT HOCH/);

// DIM with VB6 types
assert.deepEqual(run('DIM c AS INTEGER\nc = 2.7\nPRINT c').lines, ['3']);
assert.deepEqual(run('DIM s AS STRING\ns = 5\nPRINT s').lines, ['5']);
assert.deepEqual(run('DIM x AS INTEGER\nPRINT x').lines, ['0']);
assert.deepEqual(run('DIM a AS INTEGER, b AS STRING\nPRINT a; b').lines, ['0']);
assert.throws(() => run('DIM x AS FOO'), /Typ/);
assert.throws(() => run('DIM x\nPRINT x'), /AS/);
assert.deepEqual(run('SUB f(x AS INTEGER)\nPRINT x\nEND SUB\nCALL f(2.7)').lines, ['3']);
assert.deepEqual(
  run('FUNCTION half(n AS DOUBLE) AS INTEGER\nRETURN n / 2\nEND FUNCTION\nPRINT half(5)').lines,
  ['3']
);

// strict builtins and turtle argument counts
assert.throws(() => run('PRINT SIN * 200'), /Klammern/);
{
  const out = run('PRINT RND * 400');
  const val = Number(out.lines[0]);
  assert.ok(Number.isFinite(val) && val >= 0 && val < 400, `RND * 400 in [0, 400), got ${val}`);
}
assert.throws(() => run('FD 10, 20'), /nur eine Zahl/);

// position + positioned circles
assert.deepEqual(run('SETXY 10, 20').turtleCalls, [['setxy', 10, 20]]);
assert.deepEqual(run('CIRCLE 5').turtleCalls, [['circle', 5]]);
assert.deepEqual(run('CIRCLE 10, 20, 30').turtleCalls, [['circleAt', 10, 20, 30]]);
assert.throws(() => run('SETXY 10'), /x und y/);
assert.throws(() => run('CIRCLE 1, 2'), /Radius oder/);

// parenthesised command form
assert.deepEqual(run('FD(50)').turtleCalls, [['fd', 50]]);
assert.deepEqual(run('SETXY(10, 20)').turtleCalls, [['setxy', 10, 20]]);
assert.deepEqual(run('CIRCLE(0, 0, 50)').turtleCalls, [['circleAt', 0, 0, 50]]);
assert.deepEqual(run('CIRCLE(30)').turtleCalls, [['circle', 30]]);
assert.deepEqual(run('COLOR("blau")').turtleCalls, [['color', 'blau']]);

// RGB colours
assert.deepEqual(run('COLOR RGB(0, 0, 255)').turtleCalls, [['color', '#0000ff']]);
assert.deepEqual(run('COLOR RGB(255, 128, 0)').turtleCalls, [['color', '#ff8000']]);
assert.deepEqual(run('COLOR RGB(300, -5, 255)').turtleCalls, [['color', '#ff00ff']]);
assert.deepEqual(run('PRINT RGB(1, 2, 3)').lines, ['#010203']);

// WHILE … WEND
assert.deepEqual(
  run('LET i = 1\nWHILE i <= 3\nPRINT i\nLET i = i + 1\nWEND').lines,
  ['1', '2', '3']
);
assert.deepEqual(
  run('LET i = 5\nWHILE i < 3\nPRINT i\nWEND\nPRINT "fertig"').lines,
  ['fertig'],
  'false condition skips the loop'
);
assert.deepEqual(
  run('LET i = 0\nWHILE i < 2\nLET j = 0\nWHILE j < 2\nPRINT i; j\nLET j = j + 1\nWEND\nLET i = i + 1\nWEND').lines,
  ['00', '01', '10', '11'],
  'nested WHILE'
);

// string functions (without $)
assert.deepEqual(run('PRINT UCASE("hallo")').lines, ['HALLO']);
assert.deepEqual(run('PRINT LCASE("HALLO")').lines, ['hallo']);
assert.deepEqual(run('PRINT LEFT("Hallo", 2); "|"; RIGHT("Hallo", 3)').lines, ['Ha|llo']);
assert.deepEqual(run('PRINT MID("Hallo", 2, 3)').lines, ['all']);
assert.deepEqual(run('PRINT MID("Hallo", 3)').lines, ['llo']);
assert.deepEqual(run('PRINT INSTR("Hallo Welt", "Welt")').lines, ['7']);
assert.deepEqual(run('PRINT INSTR("Hallo", "xyz")').lines, ['0']);
assert.deepEqual(run('PRINT VAL("42") + 1').lines, ['43']);
assert.deepEqual(run('PRINT STR(42) + "!"').lines, ['42!']);
assert.deepEqual(run('PRINT CHR(65); ASC("A")').lines, ['A65']);

// extra maths
assert.deepEqual(run('PRINT SGN(-5); SGN(0); SGN(3)').lines, ['-101']);
assert.deepEqual(run('PRINT ROUND(TAN(45))').lines, ['1']);
assert.deepEqual(run('PRINT ROUND(ATN(1))').lines, ['45']);
assert.deepEqual(run('PRINT EXP(0); LOG(1); FIX(3.9)').lines, ['103']);

// pen width, fill, text
assert.deepEqual(run('PENWIDTH 8').turtleCalls, [['width', 8]]);
assert.deepEqual(run('FILL\nNOFILL').turtleCalls, [['fill', true], ['fill', false]]);
assert.deepEqual(run('TEXT "Hallo", 10, -20').turtleCalls, [['text', 'Hallo', 10, -20]]);

// INPUT with a stub dialog
const input = run('INPUT "Zahl"; n\nPRINT n + 1', { ask: () => '41' });
assert.deepEqual(input.lines, ['42']);
const name = run('INPUT "Name"; who\nPRINT "Hallo "; who', { ask: () => 'Mia' });
assert.deepEqual(name.lines, ['Hallo Mia']);

// arrays (VB6: DIM a(3) = indices 0..3)
assert.deepEqual(
  run('DIM a(3)\na(0) = 10\na(3) = 40\nPRINT a(0); " "; a(3); " "; UBOUND(a); " "; LBOUND(a)').lines,
  ['10 40 3 0']
);
assert.deepEqual(
  run('DIM a(2)\nFOR i = 0 TO UBOUND(a)\n  a(i) = i * 2\nNEXT i\nPRINT a(1); a(2)').lines,
  ['24']
);
assert.deepEqual(run('DIM a(1)\na(0) = 1\na(1) = 2\nPRINT a(0) + a(1)').lines, ['3']);
assert.deepEqual(run('DIM s(2) AS STRING\ns(0) = "Mia"\nPRINT s(0)').lines, ['Mia']);
assert.throws(() => run('DIM a(2)\nPRINT a(3)'), /Index 3/);
assert.throws(() => run('DIM a(2)\na(0 - 1) = 5'), /Index -1/);
assert.throws(() => run('PRINT UBOUND(x)'), /kein Feld/);
assert.deepEqual(run('DIM a(1)\na(0) = 1\nDIM a(3)\nPRINT a(0); UBOUND(a)').lines, ['03']);

// arrays are local to SUBs
assert.deepEqual(run('SUB fill()\nDIM a(1)\na(0) = 7\nPRINT a(0)\nEND SUB\nCALL fill()').lines, ['7']);
assert.throws(
  () => run('SUB fill()\nDIM a(1)\nEND SUB\nCALL fill()\nPRINT a(0)'),
  /kein Feld|kenne ich nicht/
);

// arrays are not limited to 1000 any more
assert.deepEqual(run('DIM a(1001)\nPRINT UBOUND(a)').lines, ['1001']);
assert.deepEqual(run('DIM a(5000)\na(4999) = 7\nPRINT a(4999)').lines, ['7']);
assert.throws(() => run('DIM a(100001)'), /höchstens/);

// VB6 operators and helpers
assert.deepEqual(run('PRINT "Hallo " & "Welt"').lines, ['Hallo Welt']);
assert.deepEqual(run('PRINT "a" & 1 & "b"').lines, ['a1b']);
assert.deepEqual(run('PRINT TRIM("  x  ") & "!"').lines, ['x!']);
assert.deepEqual(run('PRINT REPLACE("Hallo", "a", "o")').lines, ['Hollo']);
assert.deepEqual(run('PRINT "[" & SPACE(3) & "]"').lines, ['[   ]']);
assert.deepEqual(run('PRINT TIMER >= 0').lines, ['1']);

// CONST
assert.deepEqual(run('CONST PI = 3.14\nPRINT ROUND(PI * 2 * 100) / 100').lines, ['6.28']);
assert.throws(() => run('CONST PI = 3\nPI = 4'), /Konstante/);

// EXIT WHILE
assert.deepEqual(
  run('LET i = 1\nWHILE i <= 10\n  PRINT i\n  IF i = 3 THEN\n    EXIT WHILE\n  END IF\n  LET i = i + 1\nWEND').lines,
  ['1', '2', '3']
);

// PSET / LINE / BEEP
assert.deepEqual(run('PSET 10, 20').turtleCalls, [['pset', 10, 20]]);
assert.deepEqual(run('LINE 1, 2, 3, 4').turtleCalls, [['line', 1, 2, 3, 4]]);
assert.deepEqual(run('BEEP').turtleCalls, [['beep']]);
assert.deepEqual(run('PSET(1, 2)').turtleCalls, [['pset', 1, 2]]);

// classic non-turtle graphics: RECT, ELLIPSE, TRIANGLE, ARC, HT/ST
assert.deepEqual(run('RECT -20, 10, 40, 30').turtleCalls, [['rect', -20, 10, 40, 30]]);
assert.deepEqual(run('ELLIPSE 0, -60, 80, 25').turtleCalls, [['ellipse', 0, -60, 80, 25]]);
assert.deepEqual(run('TRIANGLE 0, 80, -60, -20, 60, -20').turtleCalls, [['triangle', 0, 80, -60, -20, 60, -20]]);
assert.deepEqual(run('ARC 0, 0, 50, 0, 180').turtleCalls, [['arc', 0, 0, 50, 0, 180]]);
assert.deepEqual(run('HT\nST').turtleCalls, [['ht'], ['st']]);
assert.deepEqual(run('HIDETURTLE\nSHOWTURTLE').turtleCalls, [['ht'], ['st']]);
assert.deepEqual(run('DRAWAXIS').turtleCalls, [['drawAxis', -10, 10, -10, 10]]);
assert.deepEqual(run('DRAWAXIS 5, 4').turtleCalls, [['drawAxis', -5, 5, -4, 4]]);
assert.deepEqual(run('DRAWAXIS -2, 3, -1, 4').turtleCalls, [['drawAxis', -2, 3, -1, 4]]);
assert.deepEqual(run('LEGEND "r = Radius"').turtleCalls, [['legend', 'r = Radius']]);
assert.deepEqual(run('LEGEND "R = 60", "r = 20"').turtleCalls, [['legend', 'R = 60'], ['legend', 'r = 20']]);
assert.deepEqual(run('DASHED\nSOLID').turtleCalls, [['dashed', true], ['dashed', false]]);
assert.deepEqual(run('BGCOLOR "schwarz"\nARROW 0, 0, 10, 20\nPAUSE 50').turtleCalls, [
  ['bgColor', 'schwarz'],
  ['arrow', 0, 0, 10, 20],
  ['pause', 50],
]);
assert.deepEqual(run('PRINT ROUND(PI * 100); " "; MIN(3, 9); " "; MAX(3, 9)').lines, ['314 3 9']);
assert.deepEqual(run('R = 60\nr = 20\nPRINT R; " "; r; " "; R + r').lines, ['60 20 80']);
assert.deepEqual(run('DRAWAXIS3D 5\nBOX3D 0, 0, 0, 2, 2, 2\nCONE3D 1, 1, 0, 1, 3\nSPHERE3D 0, 0, 0, 2\nARROW3D 0, 0, 0, 1, 2, 3\nCAMERA 45, 30').turtleCalls, [
  ['drawAxis3D', -5, 5, -5, 5, -5, 5],
  ['box3D', 0, 0, 0, 2, 2, 2],
  ['cone3D', 1, 1, 0, 1, 3],
  ['sphere3D', 0, 0, 0, 2],
  ['arrow3D', 0, 0, 0, 1, 2, 3],
  ['camera3D', 45, 30],
]);
assert.deepEqual(run('TORUS3D 0, 0, 0, 60, 20').turtleCalls, [['torus3D', 0, 0, 0, 60, 20]]);

// output limit is generous and explains itself
const many = run('FOR i = 1 TO 600\nPRINT i\nNEXT i');
assert.equal(many.lines.length, 600, '600 lines are fine');
assert.throws(() => run('FOR i = 1 TO 5\nPRINT i\nNEXT i', { maxOutput: 2 }), /schreibt zu viel/);

console.log('basic: 122 assertions passed');

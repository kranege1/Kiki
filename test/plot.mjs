import assert from 'node:assert/strict';
import { compileMathExpr, detectPlottedFunction, formatCoordValue } from '../public/code-plot.js';

const src = `
DRAWAXIS -8, 8, -4, 4
COLOR "blau"
LEGEND "f(x) = 3 * e^(-0.2 * x^2) * COS(x)"
RAD
FOR x = -8 TO 8 STEP 0.05
  y = 3 * EXP(-0.2 * x * x) * COS(x)
  IF x = -8 THEN SETXY x, y: PD ELSE SETXY x, y
NEXT x
`;

const plot = detectPlottedFunction(src, { blau: '#2e74c7' });
assert.ok(plot, 'detects plotted function');
assert.equal(plot.varName, 'x');
assert.equal(plot.yVar, 'y');
assert.equal(plot.angleMode, 'RAD');
assert.equal(plot.color, '#2e74c7');
assert.equal(Math.round(plot.evalFn(0) * 1000), 3000);
assert.equal(formatCoordValue(plot.evalFn(0)), '3');
assert.equal(formatCoordValue(plot.evalFn(Math.PI)), formatCoordValue(-3 * Math.exp(-0.2 * Math.PI * Math.PI)));

// DEG mode check
const degFn = compileMathExpr('SIN(x)', 'x', 'DEG');
assert.ok(degFn);
assert.equal(Math.round(degFn(90) * 1000), 1000);

// Power right-associativity check
const powFn = compileMathExpr('2^3', 'x', 'DEG');
assert.equal(powFn(0), 8);

console.log('plot: 10 assertions passed');

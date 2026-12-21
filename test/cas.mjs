import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { boxNode, opNode, listToExpr } from '../public/math-editor-core.js';
import { latexToExpr, runCas, buildCasPrompt } from '../public/cas-helper.js';

const nerdamerSrc = fs.readFileSync(new URL('../public/vendor/nerdamer.all.min.js', import.meta.url), 'utf8');
const ctx = { console };
ctx.window = ctx;
ctx.self = ctx;
vm.runInNewContext(nerdamerSrc, ctx);
const n = ctx.nerdamer;

// 1. listToExpr from equation tree
const fracExpr = listToExpr([
  { type: 'frac', num: [boxNode('2x+4')], den: [boxNode('2')] },
  opNode('+', '+'),
  { type: 'sqrt', body: [boxNode('9')] },
]);
assert.equal(fracExpr, '((2x+4)/(2)) + sqrt(9)');

// 2. latexToExpr from raw LaTeX
assert.equal(latexToExpr('\\frac{2x+4}{2}'), '((2*x+4)/(2))');
assert.equal(latexToExpr('\\sqrt{9} + 2\\cdot x'), 'sqrt(9) + 2*x');
assert.equal(latexToExpr('x^{2} - 9'), 'x^(2) - 9');

// 3. runCas modes
const simp = runCas(latexToExpr('2x + 3x - 4 + 1'), 'simplify', n);
assert.equal(simp.ok, true);
assert.equal(simp.resultText, '-3+5*x');

const exp = runCas(latexToExpr('(x+2)^{2}'), 'expand', n);
assert.equal(exp.ok, true);
assert.equal(exp.resultText, '4+4*x+x^2');

const fac = runCas(latexToExpr('x^{2} - 9'), 'factor', n);
assert.equal(fac.ok, true);
assert.equal(fac.resultText, '(-3+x)*(3+x)');

const diff = runCas(latexToExpr('x^{3} + 2x'), 'diff', n);
assert.equal(diff.ok, true);
assert.equal(diff.resultText, '2+3*x^2');

const intg = runCas(latexToExpr('3x^{2}'), 'integrate', n);
assert.equal(intg.ok, true);
assert.equal(intg.resultText, 'x^3 + C');

const sol = runCas(latexToExpr('2x + 4 = 10'), 'solve', n);
assert.equal(sol.ok, true);
assert.equal(sol.resultText, 'x = [3]');

// 4. buildCasPrompt includes verified result
const prompt = buildCasPrompt({ ...simp, latex: '2x + 3x - 4 + 1' });
assert.ok(prompt.includes('Geprüftes Endergebnis'));
assert.ok(prompt.includes(simp.resultLatex));

console.log('cas: 9 assertions passed');

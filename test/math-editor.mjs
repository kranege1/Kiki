import assert from 'node:assert/strict';
import {
  boxNode,
  opNode,
  createTemplateNode,
  findParentOfList,
  insertNodeAtCursor,
  deleteNodeAt,
  listToLatex,
  latexToList,
} from '../public/math-editor-core.js';
import { renderMarkdown } from '../public/markdown.js';

let passed = 0;
const check = (cond, msg) => {
  assert.ok(cond, msg);
  passed++;
};

// 1. Start with empty box, insert fraction, type 5 / 4
const b0 = boxNode();
let root = [b0];
let cursor = { list: root, index: 1 };
const frac1 = createTemplateNode('frac');
cursor = insertNodeAtCursor(cursor, frac1.node);
check(root.length === 1 && root[0].type === 'frac', 'empty root box replaced by fraction');
frac1.node.num[0].value = '5';
frac1.node.den[0].value = '4';
check(listToLatex(root) === '\\frac{5}{4}', 'simple fraction latex');

// 2. Nested fraction inside denominator of first fraction: 5 / (4 + 1/2)
cursor = { list: frac1.node.den, index: 1 };
cursor = insertNodeAtCursor(cursor, opNode('+', '+'));
const innerBox = boxNode();
cursor = insertNodeAtCursor(cursor, innerBox);
const nestedFrac = createTemplateNode('frac');
cursor = insertNodeAtCursor(cursor, nestedFrac.node);
nestedFrac.node.num[0].value = '1';
nestedFrac.node.den[0].value = '2';
check(listToLatex(root) === '\\frac{5}{4 + \\frac{1}{2}}', 'nested fraction inside denominator replaces trailing empty box');

// 3. Exit denominator back to root, add +, add power 4^3
const parentInfo = findParentOfList(root, frac1.node.den);
check(parentInfo && parentInfo.list === root && parentInfo.index === 1, 'findParentOfList exits denominator to root');
cursor = { list: parentInfo.list, index: parentInfo.index };
cursor = insertNodeAtCursor(cursor, opNode('+', '+'));
const pow1 = createTemplateNode('pow');
cursor = insertNodeAtCursor(cursor, pow1.node);
pow1.node.base[0].value = '4';
pow1.node.exp[0].value = '3';
check(listToLatex(root) === '\\frac{5}{4 + \\frac{1}{2}} + 4^{3}', 'exponent after fraction');

// 4. Huge formula: add sum, integral, nth root, log, abs
cursor = insertNodeAtCursor(cursor, opNode('=', '='));
const sum1 = createTemplateNode('sum');
sum1.node.lo[0].value = 'i=1';
sum1.node.hi[0].value = 'n';
const sqrt1 = createTemplateNode('nroot');
sqrt1.node.deg[0].value = '3';
sqrt1.node.body[0].value = '8';
sum1.node.body = [sqrt1.node];
cursor = insertNodeAtCursor(cursor, sum1.node);
cursor = insertNodeAtCursor(cursor, opNode('+', '+'));
const int1 = createTemplateNode('int');
int1.node.lo[0].value = '0';
int1.node.hi[0].value = '1';
int1.node.body[0].value = 'x^2';
cursor = insertNodeAtCursor(cursor, int1.node);

const hugeLatex = listToLatex(root);
check(hugeLatex.includes('\\sum_{i=1}^{n} \\sqrt[3]{8}') && hugeLatex.includes('\\int_{0}^{1} x^2\\,dx'), 'huge formula serialized');
const rendered = renderMarkdown(`$$${hugeLatex}$$`);
check(rendered.includes('class="math-block"') && rendered.includes('class="math-frac"') && rendered.includes('∑') && rendered.includes('∫'), 'huge formula renders cleanly in markdown.js');

// 4.5. Trig template sin(x)
const sin1 = createTemplateNode('sin');
sin1.node.body[0].value = 'x';
check(listToLatex([sin1.node]) === '\\sin(x)', 'sin(x) template serialized');

// 4.6. latexToList roundtrips (frac, pow, sqrt, log, sum, int, lim)
check(listToLatex(latexToList('\\frac{x^2}{a^2} + \\frac{y^2}{b^3} = 1')) === '\\frac{x^{2}}{a^{2}} + \\frac{y^{2}}{b^{3}} = 1', 'latexToList frac/pow roundtrip');
check(listToLatex(latexToList('\\log_{2}(8)')) === '\\log_{2}(8)', 'latexToList log roundtrip');
check(listToLatex(latexToList('\\sum_{i=1}^{n} i^2')) === '\\sum_{i = 1}^{n} i^{2}', 'latexToList sum roundtrip');
check(listToLatex(latexToList('\\int_{0}^{1} x^2\\,dx')) === '\\int_{0}^{1} x^{2}\\,dx', 'latexToList int roundtrip');
check(listToLatex(latexToList('\\lim_{x\\to 0} \\sin(x)')) === '\\lim_{x \\to 0} \\sin(x)', 'latexToList lim roundtrip');
const delNested = deleteNodeAt(root, { list: frac1.node.den, index: 2 }, cursor);
check(frac1.node.den.length === 2 && !delNested.selected, 'selected nested fraction deleted');

// Delete all items in denominator -> automatically restores one empty box
deleteNodeAt(root, { list: frac1.node.den, index: 1 }, delNested.cursor);
const finalDen = deleteNodeAt(root, { list: frac1.node.den, index: 0 }, delNested.cursor);
check(frac1.node.den.length === 1 && frac1.node.den[0].type === 'box' && finalDen.focus === frac1.node.den[0], 'deleting last item in denominator restores empty box');

// Delete entire root expression step by step
while (root.length > 1 || root[0].type !== 'box') {
  const res = deleteNodeAt(root, { list: root, index: root.length - 1 }, cursor);
  cursor = res.cursor;
}
check(root.length === 1 && root[0].type === 'box' && root[0].value === '', 'deleting entire huge formula leaves clean empty box');

console.log(`math-editor: ${passed} assertions passed`);

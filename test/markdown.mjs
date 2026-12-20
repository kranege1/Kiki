import assert from 'node:assert/strict';
import { renderMarkdown } from '../public/markdown.js';

const table = `Gerne! Hier ist das kleine Einmaleins:

| × | 1 | 2 | 3 |
|---|--:|:-:|:--|
| 1 | 1 | 2 | 3 |
| 2 | 2 | 4 | 6 |

Viel Spaß!`;

const html = renderMarkdown(table);
assert.ok(html.includes('<div class="table-wrap"><table>'), 'table wrapper rendered');
assert.ok(html.includes('<thead>'), 'thead rendered');
assert.ok(html.includes('<th'), 'header cells rendered');
assert.ok(!html.includes('|---'), 'separator row not printed');
assert.ok(!html.includes('| × |'), 'raw pipes not printed');
assert.ok(html.includes('text-align:right'), 'right alignment parsed');
assert.ok(html.includes('text-align:center'), 'center alignment parsed');
assert.ok(html.includes('<td'), 'body cells rendered');
assert.ok(html.includes('<p>Gerne!'), 'paragraph before table kept');
assert.ok(html.includes('Viel Spaß'), 'paragraph after table kept');

// no leading pipe (GFM allows it)
const noLead = renderMarkdown('a | b\n--- | ---\n1 | 2');
assert.ok(noLead.includes('<table>'), 'table without leading pipes works');

// inline formatting and escaping still fine
const inlineHtml = renderMarkdown('**fett** und *kursiv* mit `code` <script>');
assert.ok(inlineHtml.includes('<strong>fett</strong>'));
assert.ok(inlineHtml.includes('<em>kursiv</em>'));
assert.ok(inlineHtml.includes('<code>code</code>'));
assert.ok(inlineHtml.includes('&lt;script&gt;'), 'html is escaped');

// lists, headings, blockquotes, and horizontal rules
const lists = renderMarkdown('- eins\n- zwei\n\n1. erster\n2. zweiter\n\n# Haupttitel\n## Titel\n> Merksatz!\n---');
assert.ok(lists.includes('<ul><li>eins</li><li>zwei</li></ul>'));
assert.ok(lists.includes('<ol><li>erster</li>'));
assert.ok(lists.includes('<h3>Haupttitel</h3>'));
assert.ok(lists.includes('<h4>Titel</h4>'));
assert.ok(lists.includes('<blockquote><p>Merksatz!</p></blockquote>'));
assert.ok(lists.includes('<hr />'));

// pipes inside a code fence are not parsed as a table
const fence = renderMarkdown('```\na | b\n--- | ---\n1 | 2\n```');
assert.ok(!fence.includes('<table>'), 'code fence is not a table');

// a lone pipe line without separator is just text
const lone = renderMarkdown('| nur | text |');
assert.ok(!lone.includes('<table>'));

// Math rendering: fractions, sqrt, superscripts, and currency preservation
const mathHtml = renderMarkdown('Aufgabe:\n$$\\frac{1}{4} + \\frac{1}{4} = ?$$\nUnd inline $\\sqrt{9} = 3$, Preis $10.');
assert.ok(mathHtml.includes('class="math-block"'), 'display math block rendered');
assert.ok(mathHtml.includes('class="math-frac"') && mathHtml.includes('class="math-num">1<') && mathHtml.includes('class="math-den">4<'), 'fraction rendered as stacked numerator/denominator');
assert.ok(mathHtml.includes('class="math-sqrt"'), 'square root rendered');
assert.ok(mathHtml.includes('$10.'), 'standalone currency $10 not treated as math');

const profiHtml = renderMarkdown('$$\\sqrt[3]{8} = 2$$ und $\\sum_{i=1}^{n} i$');
assert.ok(profiHtml.includes('<sup>3</sup><span class="math-rad">√</span>'), 'nth root rendered');
assert.ok(profiHtml.includes('∑') && profiHtml.includes('<sub>i=1</sub>'), 'sum with bounds rendered');
const commaHtml = renderMarkdown('$6{,}5574$');
assert.ok(commaHtml.includes('6,5574') && !commaHtml.includes('{,}'), 'German LaTeX decimal comma {,} rendered as ,');
const singleDigitHtml = renderMarkdown('ergibt $8$?');
assert.ok(singleDigitHtml.includes('class="math-inline">8</span>?'), 'single-digit $8$ rendered as math');
const leftRightHtml = renderMarkdown('$\\left(\\frac{7}{6}\\right)$');
assert.ok(!leftRightHtml.includes('≤ft') && leftRightHtml.includes('( <span') || !leftRightHtml.includes('≤ft'), '\\left not mangled into ≤ft');
const unitHtml = renderMarkdown('$50\\% + 3\\,\\mathrm{cm}$');
assert.ok(unitHtml.includes('50%') && unitHtml.includes('cm') && !unitHtml.includes('\\mathrm'), '\\% and \\mathrm rendered cleanly');

console.log('markdown: 19 assertions passed');

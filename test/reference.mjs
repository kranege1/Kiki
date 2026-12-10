import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runBasic } from '../public/basic.js';

const html = readFileSync(new URL('../public/sprache.html', import.meta.url), 'utf8');

const decode = (text) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

const blocks = [...html.matchAll(/<div class="ref-example"><pre>([\s\S]*?)<\/pre>/g)].map((m) =>
  decode(m[1])
);

assert.ok(blocks.length >= 12, `expected at least 12 examples, found ${blocks.length}`);

for (const [index, code] of blocks.entries()) {
  const lines = [];
  try {
    runBasic(code, { onPrint: (text) => lines.push(text), maxSteps: 50000 });
  } catch (err) {
    assert.fail(`example ${index + 1} failed: ${err.message}\n---\n${code}`);
  }
}

console.log(`reference: ${blocks.length} examples run without errors`);

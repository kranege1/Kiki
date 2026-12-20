import assert from 'node:assert/strict';
import { buildSystemPrompt, DEFAULT_AGE_PROMPTS, SAFETY_RULES } from '../lib/prompt.mjs';

const child = (ageBand, extra = {}) => ({ name: 'Mia', ageBand, readingLevel: 'normal', ...extra });
const settings = { systemPrompt: '', agePrompts: DEFAULT_AGE_PROMPTS };

const young = buildSystemPrompt(settings, child('5-7'), 'mock');
const teen = buildSystemPrompt(settings, child('14+'), 'mock');

assert.ok(young.includes('Mia'), 'child name included');
assert.ok(young.includes(SAFETY_RULES), 'safety rules always present');
assert.ok(young.includes('kurze Sätze') && young.includes('Aufzählungen'), '5-7 gets simple-language + structured-formatting instruction');
assert.ok(teen.includes('ausführlich und differenziert'), '14+ gets detailed instruction');
assert.ok(teen.length > young.length, 'older band gets a richer prompt');
assert.ok(young.includes('Heutiges Datum'), 'date injected');

const early = buildSystemPrompt(settings, child('5-7', { readingLevel: 'early' }), 'mock');
assert.ok(early.includes('liest noch nicht sicher'), 'early reading level adds guidance');

const custom = buildSystemPrompt(
  { systemPrompt: 'Zusatzregel: keine Emojis.', agePrompts: { '8-10': 'Eigener Text für 8-10.' } },
  child('8-10'),
  'mock'
);
assert.ok(custom.includes('Zusatzregel: keine Emojis.'), 'shared base rules included');
assert.ok(custom.includes('Eigener Text für 8-10.'), 'custom age prompt overrides default');
assert.ok(!custom.includes(DEFAULT_AGE_PROMPTS['8-10']), 'default replaced by custom text');

const fallback = buildSystemPrompt({ systemPrompt: '', agePrompts: {} }, child('11-13'), 'mock');
assert.ok(fallback.includes(DEFAULT_AGE_PROMPTS['11-13']), 'missing entry falls back to default');

const mock = buildSystemPrompt(settings, child('8-10'), 'mock');
assert.ok(mock.includes('Übungsmodus'), 'mock hint present');

console.log('prompt: 11 assertions passed');

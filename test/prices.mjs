import assert from 'node:assert/strict';
import { priceForModel, MODEL_PRICES } from '../lib/providers.mjs';

const settings = {
  providers: {
    deepseek: {
      model: 'deepseek-chat',
      prices: { inputPerM: 9, cachedPerM: 9, outputPerM: 9 },
      modelPrices: { 'deepseek-flash': { inputPerM: 0.1, cachedPerM: 0.01, outputPerM: 0.3 } },
    },
  },
};

assert.equal(priceForModel(settings, 'deepseek', 'deepseek-flash').outputPerM, 0.3);
assert.equal(priceForModel(settings, 'deepseek', 'deepseek-chat').outputPerM, MODEL_PRICES.deepseek['deepseek-chat'].outputPerM);
assert.equal(priceForModel(settings, 'deepseek', 'ganz-neues-modell').inputPerM, 9, 'unknown falls back to provider price book');

const empty = { providers: { deepseek: { model: 'deepseek-chat', prices: { inputPerM: 1, cachedPerM: 1, outputPerM: 2 }, modelPrices: {} } } };
assert.equal(priceForModel(empty, 'deepseek', 'deepseek-flash').outputPerM, 2, 'no stored price → provider fallback');

console.log('prices: 4 assertions passed');

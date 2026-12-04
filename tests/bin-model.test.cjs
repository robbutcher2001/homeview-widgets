const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { createModuleLoader } = require('./helpers/module-loader.cjs');

test('bin selection is usable directly without Scriptable UI globals', async () => {
  const load = createModuleLoader({ root: resolve(__dirname, '..') });
  const { getBinsModel } = load('src/features/bins/model.js');
  const schedule = JSON.parse(readFileSync(resolve(__dirname, '../data/calendar.json'), 'utf8'));
  const model = getBinsModel({ schedule, now: new Date(2026, 11, 3, 12) });
  assert.equal(model.collectionDate, '2026-12-04');
  assert.equal(model.reminder, 'Tonight');
  assert.equal(model.pattern, 'green');
  assert.equal(model.disrupted, false);
});

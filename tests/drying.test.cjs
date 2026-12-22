const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { createModuleLoader } = require('./helpers/module-loader.cjs');
const { harness } = require('./helpers/household.cjs');
const { dryingResponse } = require('./helpers/drying.cjs');
const root = resolve(__dirname, '..');
const schedule = JSON.parse(readFileSync(resolve(root, 'data/calendar.json'), 'utf8'));
const { dryingState, binsVisible, nextHouseholdRefresh } = createModuleLoader({ root })('src/features/drying/model.js');
const noPackage = { detected: false, updatedAt: null };

test('Thursday bins start at 08:00, survive the afternoon cutoff and stop exactly at Friday midnight', () => {
  for (const [at, visible] of [
    ['2026-12-02T20:00:00Z', false], ['2026-12-03T07:59:59Z', false],
    ['2026-12-03T08:00:00Z', true], ['2026-12-03T23:59:59Z', true], ['2026-12-04T00:00:00Z', false],
    ['2027-07-01T06:59:59Z', false], ['2027-07-01T07:00:00Z', true],
    ['2027-07-01T22:59:59Z', true], ['2027-07-01T23:00:00Z', false],
  ]) assert.equal(binsVisible(new Date(at)), visible, at);
});

test('drying contract rejects stale, malformed and daylight-inconsistent advice', () => {
  const at = '2026-12-03T12:00:00Z';
  const valid = dryingResponse(at);
  assert.equal(dryingState(valid, new Date(at)).status, 'good');
  for (const changed of [
    { schemaVersion: 2 }, { status: 'unknown' }, { message: '' }, { message: 'x'.repeat(101) },
    { validUntil: at }, { validUntil: 'later' }, { status: 'quiet' },
    { sunset: null }, { cutoff: '2026-12-03T17:30:00.000Z' }, { nextChangeAt: null },
  ]) assert.throws(() => dryingState({ drying: { ...valid.drying, ...changed } }, new Date(at)));
  const before = dryingResponse('2026-12-03T05:59:59Z');
  assert.equal(dryingState(before, new Date('2026-12-03T05:59:59Z')).status, 'quiet');
  assert.throws(() => dryingState(before, new Date('2026-12-03T06:00:00Z')));
});

test('drying GET stays on the Pi, is shared per execution across releases, and never persists private data', async () => {
  const at = '2026-12-03T12:00:00Z';
  const first = harness({ at });
  const result = await first.load('src/features/drying/provider.js').loadDrying();
  assert.equal(result.status, 'good');
  const request = first.calls.requests[0];
  assert.equal(new URL(request.url).pathname, '/drying');
  assert.equal(new URL(request.url).port, '9002');
  assert.equal(request.method, 'GET');
  assert.equal(request.timeoutInterval, 5);
  assert.equal(request.body, undefined);
  const candidate = harness({ at, session: first.session });
  await candidate.load('src/features/drying/provider.js').loadDrying();
  assert.equal(candidate.calls.requests.length, 0);
  const nextRun = harness({ at });
  await nextRun.load('src/features/drying/provider.js').loadDrying();
  assert.equal(nextRun.calls.requests.length, 1);
  assert.equal(first.calls.storage, 0);
  assert.deepEqual(first.calls.logs, []);
});

test('one static Pi configuration drives both providers and changed configuration bypasses both run-local caches', async () => {
  const at = '2026-12-03T12:00:00Z';
  const first = harness({ at });
  await first.load('src/features/packages/provider.js').loadPackage();
  await first.load('src/features/drying/provider.js').loadDrying();
  const changed = harness({ at, session: first.session, piOverride: { host: 'other.example', port: 9123 } });
  await changed.load('src/features/packages/provider.js').loadPackage();
  await changed.load('src/features/drying/provider.js').loadDrying();
  assert.deepEqual(changed.calls.requests.map(request => request.url), [
    'http://other.example:9123/package', 'http://other.example:9123/drying',
  ]);
});

test('weather errors remain explicit; only valid quiet/unavailable advice is accepted with 502/503', async () => {
  const at = '2026-12-03T12:00:00Z';
  for (const options of [
    { offline: true }, { dryingStatus: 401 }, { dryingStatus: 500 }, { dryingStatus: 502 },
    { dryingBody: {} }, { dryingBody: dryingResponse('2026-12-03T11:00:00Z') },
  ]) {
    const h = harness({ at, ...options });
    const result = await h.load('src/features/drying/provider.js').loadDrying();
    assert.equal(result.status, 'unavailable');
    assert.equal(result.message, 'Drying unavailable');
    assert.deepEqual(h.calls.logs, []);
  }
  const quiet = harness({ at: '2026-12-03T22:00:00Z', dryingStatus: 502 });
  assert.equal((await quiet.load('src/features/drying/provider.js').loadDrying()).status, 'quiet');
});

test('Household shares bins and daylight advice with compact icons, then centres bins alone after cutoff', async () => {
  const day = harness({ at: '2026-12-03T12:00:00Z', body: noPackage });
  const widget = await day.load('src/app.js').render({ schedule });
  assert.ok(day.texts().includes('Tonight'));
  assert.ok(day.texts().includes('Good drying'));
  assert.deepEqual(day.calls.images.map(item => item.image), ['trash', 'sun.max']);
  assert.ok(day.calls.images.every(item => item.imageSize.width === 12));
  assert.deepEqual(widget.padding, [8, 0, 8, 10]);
  const night = harness({ at: '2026-12-03T22:00:00Z', body: noPackage });
  const alone = await night.load('src/app.js').render({ schedule });
  assert.ok(night.texts().includes('Tonight'));
  assert.ok(!night.texts().some(text => text.includes('Drying')));
  assert.deepEqual(night.calls.images.map(item => item.image), ['trash']);
  assert.equal(night.calls.images[0].imageSize.width, 24);
  assert.deepEqual(alone.padding, [8, 10, 8, 10]);
});

test('drying-only and quiet states centre each text row; expired calendars cannot suppress drying', async () => {
  for (const [at, expected] of [
    ['2026-12-04T12:00:00Z', ['Good drying', 'until 15:00']],
    ['2026-12-04T00:00:00Z', ['Drying advice', 'resumes at sunrise']],
  ]) {
    const h = harness({ at, body: noPackage });
    const widget = await h.load('src/app.js').render({ schedule: undefined });
    assert.deepEqual(h.texts(), expected);
    assert.equal(h.calls.images[0].imageSize.width, 24);
    for (const row of widget.children[1].children.filter(item => item.children)) {
      assert.deepEqual(row.children[0], { spacer: undefined });
      assert.deepEqual(row.children.at(-1), { spacer: undefined });
    }
  }
});

test('holiday council warnings coexist with drying without inventing a replacement date', async () => {
  const h = harness({ at: '2027-01-07T12:00:00Z', body: noPackage });
  await h.load('src/app.js').render({ schedule });
  assert.ok(h.texts().includes('Holiday delay: check council'));
  assert.ok(h.texts().includes('Good drying'));
  assert.ok(!h.texts().includes('Tonight'));
});

test('a standalone long warning uses separate centred rows so its continuation cannot left-align', async () => {
  const at = '2026-12-04T12:00:00Z';
  const body = dryingResponse(at, 'poor');
  body.drying.message = 'Not enough drying time';
  const h = harness({ at, body: noPackage, dryingBody: body });
  await h.load('src/app.js').render({ schedule });
  assert.deepEqual(h.texts(), ['Not enough', 'drying time']);
  assert.ok(h.calls.texts.every(item => item.lineLimit === 1 && item.textColor.hex === '#FFCA72'));
});

test('refresh requests target earlier solar/advice and Thursday boundaries without exceeding five minutes', () => {
  const at = new Date('2026-12-03T07:59:00Z');
  assert.equal(nextHouseholdRefresh(at).toISOString(), '2026-12-03T08:00:00.000Z');
  assert.equal(nextHouseholdRefresh(at, { nextChangeAt: new Date('2026-12-03T07:59:30Z') }).toISOString(), '2026-12-03T07:59:30.000Z');
  assert.equal(nextHouseholdRefresh(new Date('2027-07-01T22:59:00Z')).toISOString(), '2027-07-01T23:00:00.000Z');
});

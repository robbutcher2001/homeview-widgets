const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve, posix } = require('node:path');
const { test } = require('node:test');
const { createModuleLoader } = require('./helpers/module-loader.cjs');

const root = resolve(__dirname, '..');
const schedule = JSON.parse(readFileSync(resolve(root, 'data/calendar.json'), 'utf8'));
const response = JSON.parse(readFileSync(resolve(__dirname, 'fixtures/nre-journeys.json'), 'utf8'));
const routePath = '/documents/homeview-trains-settings.json';
const calendarPath = '/documents/homeview-calendar-settings.json';
const { widgetSettings } = createModuleLoader({ root })('src/config.js');

function harness({ parameter, shortcutParameter, at = '2026-12-04T12:32:00Z', files = new Map(), inApp = false,
  events = [{ title: 'Sample event', startDate: new Date('2026-12-04T13:00:00Z'),
    endDate: new Date('2026-12-04T14:00:00Z') }] } = {}) {
  const calls = { reads: [], writes: [], requests: [], calendars: 0, events: [], alerts: 0 };
  const texts = [];
  class Stack {
    addStack() { return new Stack(); }
    addSpacer() {}
    layoutVertically() {}
    setPadding() {}
    addText(value) { texts.push(value); return {}; }
  }
  const load = createModuleLoader({ root, globals: {
    args: { widgetParameter: parameter, shortcutParameter }, config: { runsInApp: inApp, runsInWidget: !inApp },
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [at])); }
      static now() { return Date.parse(at); }
    },
    FileManager: { local: () => ({
      documentsDirectory: () => '/documents', joinPath: posix.join,
      readString(path) { calls.reads.push(path); if (!files.has(path)) throw new Error('No settings'); return files.get(path); },
      writeString(path, text) { calls.writes.push(path); files.set(path, text); },
    }) },
    Calendar: { async forEvents() { calls.calendars++; return [{ identifier: 'test-calendar' }]; } },
    CalendarEvent: { async between(from, through, calendars) { calls.events.push(calendars); return events; } },
    Alert: class { constructor() { calls.alerts++; throw new Error('Unexpected selection UI'); } },
    Request: class {
      constructor(url) { this.url = url; this.response = { statusCode: 200 }; }
      async loadString() {
        calls.requests.push({ url: this.url, body: JSON.parse(this.body) });
        return JSON.stringify(response);
      }
    },
    ListWidget: Stack, Color: class {}, Font: { systemFont() {}, boldSystemFont() {} }, console: { warn() {} },
  } });
  return { load, files, calls, texts };
}

test('pipe parameters select only the two supported views and normalize whitespace/codes', () => {
  assert.equal(widgetSettings(' household ').view, 'household');
  assert.equal(widgetSettings('CALENDAR-TRAINS').view, 'calendar-trains');
  assert.equal(widgetSettings(' calendar-trains | aaa , bbb ').routeParameter, 'AAA,BBB');
  assert.equal(widgetSettings('calendar-trains').routeParameter, undefined);
  assert.equal(widgetSettings('calendar-trains|').error, 'route');
  assert.equal(widgetSettings('calendar-trains|AAA,AAA').error, 'route');
});

test('Household renders bins without calendar permission UI, train settings or NRE access', async () => {
  const h = harness({ inApp: true, parameter: 'household' });
  const widget = await h.load('src/app.js').render({ schedule });
  assert.ok(h.texts.includes('Bins in 6 days'));
  assert.ok(h.texts.includes('+ Garden waste'));
  assert.equal(h.calls.calendars, 0);
  assert.equal(h.calls.events.length, 0);
  assert.equal(h.calls.alerts, 0);
  assert.equal(h.calls.reads.length, 0);
  assert.equal(h.calls.writes.length, 0);
  assert.equal(h.calls.requests.length, 0);
  assert.equal(widget.refreshAfterDate.toISOString(), '2026-12-05T00:00:00.000Z');
});

test('Calendar + trains uses only its providers and renders calendar before train without needing bin data', async () => {
  const h = harness({ parameter: 'calendar-trains|AAA,BBB' });
  h.files.set(calendarPath, JSON.stringify({ schema_version: 1, calendarId: 'test-calendar' }));
  const widget = await h.load('src/app.js').render({ schedule: undefined });
  assert.deepEqual(h.texts, ['Next: Today 13:00 · Sample event', '12:45 BBB · Cancelled']);
  assert.equal(h.calls.requests.length, 1);
  assert.equal(h.calls.requests[0].body.origin.crs, 'AAA');
  assert.equal(h.calls.events.length, 1);
  assert.equal(h.calls.events[0].length, 1);
  assert.equal(h.calls.events[0][0].identifier, 'test-calendar');
  assert.equal(widget.refreshAfterDate.toISOString(), '2026-12-04T12:47:00.000Z');
});

test('alternating views share private train cache/settings without saving a global view or overwriting the route', async () => {
  const first = harness({ parameter: 'calendar-trains|AAA,BBB' });
  await first.load('src/app.js').render({ schedule });
  const saved = first.files.get(routePath);
  const household = harness({ files: first.files, parameter: 'household' });
  await household.load('src/app.js').render({ schedule });
  assert.equal(household.files.get(routePath), saved);
  assert.equal(household.calls.reads.length, 0);
  assert.equal(household.calls.writes.length, 0);
  const second = harness({ files: first.files, parameter: 'calendar-trains' });
  await second.load('src/app.js').render({ schedule });
  assert.ok(second.texts.includes('12:45 BBB · Cancelled'));
  assert.equal(second.calls.requests.length, 0);
  assert.deepEqual([...second.files.keys()].sort(), [routePath, '/documents/homeview-trains-cache.json'].sort());
});

test('retired, missing and unsupported configuration never selects a view or invokes providers', async () => {
  for (const parameter of [undefined, null, '', '   ', 'AAA,BBB', 'combined', 'combined|AAA,BBB',
    '{"view":"calendar-trains","route":"AAA,BBB"}', { view: 'household' },
    'private-example', 'household|AAA,BBB', 'calendar-trains|Example calendar|AAA,BBB']) {
    const h = harness({ parameter, inApp: true });
    await h.load('src/app.js').render({ schedule });
    assert.equal(h.texts[0], 'Set widget view');
    assert.ok(!h.texts.join(' ').includes('private-example'));
    assert.equal(h.calls.calendars, 0);
    assert.equal(h.calls.alerts, 0);
    assert.equal(h.calls.requests.length, 0);
    assert.equal(h.calls.reads.length, 0);
    assert.equal(h.calls.writes.length, 0);
  }
});

test('an invalid explicit route in the new calendar view never reuses saved settings', async () => {
  for (const route of ['invalid', '', null, 42, {}, 'AAA,AAA']) {
    const h = harness({ parameter: `calendar-trains|${route === null ? '' : String(route)}` });
    h.files.set(routePath, JSON.stringify({ origin: 'AAA', destination: 'BBB' }));
    await h.load('src/app.js').render({ schedule });
    assert.ok(h.texts.includes('Set train route'));
    assert.equal(h.calls.requests.length, 0);
    assert.equal(h.calls.calendars, 0);
    assert.equal(h.calls.reads.length, 0);
  }
});

test('Calendar + trains respects overnight NRE suppression and earlier calendar-event refreshes', async () => {
  const h = harness({ parameter: 'calendar-trains', at: '2026-12-04T23:00:00Z', events: [{
    title: 'Sample event', startDate: new Date('2026-12-04T23:15:00Z'), endDate: new Date('2026-12-04T23:45:00Z'),
  }] });
  h.files.set(calendarPath, JSON.stringify({ schema_version: 1, calendarId: 'test-calendar' }));
  const widget = await h.load('src/app.js').render({ schedule });
  assert.deepEqual(h.texts, ['Next: Today 23:15 · Sample event', 'Train updates from 06:00']);
  assert.equal(h.calls.requests.length, 0);
  assert.ok(!h.calls.reads.includes(routePath));
  assert.equal(widget.refreshAfterDate.toISOString(), '2026-12-04T23:15:00.000Z');
});

test('Household requests the next local midnight through daylight-saving and year boundaries', async () => {
  for (const [at, expected] of [
    ['2027-03-28T10:00:00Z', '2027-03-28T23:00:00.000Z'],
    ['2027-10-30T12:00:00Z', '2027-10-30T23:00:00.000Z'],
    ['2027-10-31T12:00:00Z', '2027-11-01T00:00:00.000Z'],
    ['2027-12-31T12:00:00Z', '2028-01-01T00:00:00.000Z'],
  ]) {
    const h = harness({ parameter: 'household', at });
    const widget = await h.load('src/app.js').render({ schedule });
    assert.equal(widget.refreshAfterDate.toISOString(), expected);
  }
});

test('a previously saved route cannot turn a retired parameter back into a view', async () => {
  for (const parameter of [undefined, '', 'AAA,BBB', 'combined']) {
    const h = harness({ parameter, inApp: true });
    const saved = JSON.stringify({ origin: 'AAA', destination: 'BBB' });
    h.files.set(routePath, saved);
    h.files.set(calendarPath, JSON.stringify({ schema_version: 1, calendarId: 'test-calendar' }));
    await h.load('src/app.js').render({ schedule });
    assert.equal(h.texts[0], 'Set widget view');
    assert.equal(h.calls.reads.length, 0);
    assert.equal(h.calls.writes.length, 0);
    assert.equal(h.calls.requests.length, 0);
    assert.equal(h.calls.calendars, 0);
    assert.equal(h.files.get(routePath), saved);
  }
});

test('an explicit Shortcuts input can preview a selected view in app without a saved view default', async () => {
  const h = harness({ inApp: true, shortcutParameter: 'household' });
  await h.load('src/app.js').render({ schedule });
  assert.ok(h.texts.includes('Bins in 6 days'));
  assert.equal(h.calls.calendars, 0);
  const background = harness({ shortcutParameter: 'household' });
  await background.load('src/app.js').render({ schedule });
  assert.equal(background.texts[0], 'Set widget view');
  const explicit = harness({ inApp: true, parameter: 'combined', shortcutParameter: 'household' });
  await explicit.load('src/app.js').render({ schedule });
  assert.equal(explicit.texts[0], 'Set widget view');
});

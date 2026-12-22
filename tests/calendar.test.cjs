const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve, posix } = require('node:path');
const { test } = require('node:test');
const { createModuleLoader } = require('./helpers/module-loader.cjs');

const root = resolve(__dirname, '..');
const load = createModuleLoader({ root });
const { queryWindow, nextCalendarEvents } = load('src/features/calendar/model.js');
const { calendarDaysBetween } = load('src/shared/dates.js');
const now = new Date('2026-12-09T12:00:00Z');
const settingsPath = '/documents/homeview-calendar-settings.json';
const selected = { identifier: 'test-subscription', title: 'Example subscription', isSubscribed: true };
const privateCalendar = { identifier: 'other-calendar', title: 'Other example', isSubscribed: false };
const schedule = JSON.parse(readFileSync(resolve(root, 'data/calendar.json'), 'utf8'));
const event = (start, end, title = 'Sample event', isAllDay = false) => ({
  startDate: new Date(start), endDate: new Date(end), title, isAllDay,
});
const future = event('2026-12-09T14:00:00Z', '2026-12-09T15:00:00Z');

const harness = ({ inApp = false, configured = true, at = now.toISOString(), files = new Map(),
  calendars = [privateCalendar, selected], events = [future], selection = 0,
  failList = false, failEvents = false, failSave = false, session = {} } = {}) => {
  if (configured && !files.has(settingsPath)) {
    files.set(settingsPath, JSON.stringify({ schema_version: 1, calendarId: selected.identifier }));
  }
  let timestamp = Date.parse(at);
  const calls = { lists: 0, queries: [], pickers: [], requests: 0, warnings: [] };
  const texts = [];
  const nodes = [];
  class Stack {
    addStack = () => { return this; };
    addSpacer = () => {};
    layoutVertically = () => {};
    layoutHorizontally = () => {};
    centerAlignContent = () => {};
    addImage = () => { return {}; };
    setPadding = () => {};
    addText = (text) => { texts.push(text); const node = {}; nodes.push(node); return node; };
  }
  const load = createModuleLoader({ root, globals: {
    globalThis: session, args: { widgetParameter: 'calendar-trains' },
    config: { runsInApp: inApp, runsInWidget: !inApp },
    FileManager: { local: () => ({
      documentsDirectory: () => '/documents', joinPath: posix.join,
      readString: (path) => { if (!files.has(path)) throw new Error('No settings'); return files.get(path); },
      writeString: (path, text) => { if (failSave) throw new Error('Disk full'); files.set(path, text); },
    }) },
    Calendar: { forEvents: async () => { calls.lists++; if (failList) throw new Error('Permission denied'); return calendars; } },
    CalendarEvent: { between: async (from, through, calendars) => {
      calls.queries.push({ from, through, calendars });
      if (failEvents) throw new Error('Private fixture detail');
      return events;
    } },
    Alert: class {
      constructor() { this.actions = []; calls.pickers.push(this); }
      addAction = (title) => { this.actions.push(title); };
      addCancelAction = (title) => { this.cancelTitle = title; };
      presentSheet = async () => { return selection; };
    },
    Request: class { constructor() { calls.requests++; throw new Error('Unexpected request'); } },
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [timestamp])); }
      static now = () => { return timestamp; };
    },
    Size: class { constructor(width, height) { this.width = width; this.height = height; } },
    SFSymbol: { named: () => { return { image: {}, applyFont: () => {} }; } },
    ListWidget: Stack, Color: class {}, Font: { systemFont: () => {}, boldSystemFont: () => {} },
    console: { warn: (value) => { calls.warnings.push(value); } },
  } });
  return { load, files, calls, texts, nodes, advance: (ms) => { timestamp += ms; } };
};

test('next event selection ignores expired/malformed entries and sorts upcoming dates', () => {
  const model = nextCalendarEvents([
    event('2026-12-09T16:00:00Z', '2026-12-09T17:00:00Z', 'Later sample'),
    event('2026-12-09T10:00:00Z', '2026-12-09T12:00:00Z', 'Finished sample'),
    null, { startDate: new Date('invalid'), endDate: now }, future,
  ], now, queryWindow(now).through);
  assert.equal(model.items[0].text, 'Today 14:00: Sample event');
  assert.equal(model.refreshAt, Date.parse('2026-12-09T14:00:00Z'));
});

test('ongoing and all-day events remain relevant until their exclusive end time', () => {
  const ongoing = event('2026-12-09T11:30:00Z', '2026-12-09T12:30:00Z');
  const model = nextCalendarEvents([future, ongoing], now, queryWindow(now).through);
  assert.equal(model.items[0].text, 'Now 11:30: Sample event');
  assert.equal(model.refreshAt, Date.parse('2026-12-09T12:30:00Z'));
  const allDay = event('2026-12-09T00:00:00Z', '2026-12-10T00:00:00Z', 'All-day example', true);
  assert.equal(nextCalendarEvents([allDay], now, queryWindow(now).through).items[0].text,
    'Today: All-day example');
  const nextDay = new Date('2026-12-10T00:00:00Z');
  assert.equal(nextCalendarEvents([allDay], nextDay, queryWindow(nextDay).through).items[0].text,
    'No events within 7 days');
});

test('event labels handle tomorrow, year boundaries, whitespace and untitled events', () => {
  const until = queryWindow(now).through;
  assert.equal(nextCalendarEvents([event('2026-12-10T08:00:00Z', '2026-12-10T09:00:00Z', '  Example\n event  ')], now, until).items[0].text,
    'Tomorrow 08:00: Example event');
  assert.equal(nextCalendarEvents([event('2027-01-02T08:00:00Z', '2027-01-02T09:00:00Z', '')], new Date('2026-12-30T12:00:00Z'), queryWindow(new Date('2026-12-30T12:00:00Z')).through).items[0].text,
    'Sat 08:00: Untitled event');
});

test('query bounds use local calendar days across DST and never claim no events beyond the window', () => {
  for (const date of [new Date(2027, 2, 27, 12), new Date(2027, 9, 30, 12)]) {
    const window = queryWindow(date);
    assert.equal(window.from.getHours(), 0);
    assert.equal(window.through.getHours(), 0);
    assert.equal(calendarDaysBetween(date, window.through), 8);
  }
  const until = queryWindow(now).through;
  assert.equal(nextCalendarEvents([event(until, new Date(until.getTime() + 3600000))], now, until).items[0].text,
    'No events within 7 days');
  assert.throws(() => nextCalendarEvents({}, now, until), /Invalid calendar events/);
});

test('two events include the seventh day ahead but exclude day eight and cap additional events', () => {
  const events = [
    event('2026-12-17T00:00:00Z', '2026-12-18T00:00:00Z', 'Outside window', true),
    event('2026-12-16T23:30:00Z', '2026-12-17T00:30:00Z', 'Seventh day'),
    event('2026-12-10T00:00:00Z', '2026-12-11T00:00:00Z', 'First sample', true),
  ];
  const model = nextCalendarEvents(events, now, queryWindow(now).through);
  assert.deepEqual(Array.from(model.items, (item) => item.text), ['Tomorrow: First sample', 'Wed 23:30: Seventh day']);
  const crowded = nextCalendarEvents([...events, future], now, queryWindow(now).through);
  assert.deepEqual(Array.from(crowded.items, (item) => item.text), ['Today 14:00: Sample event', 'Tomorrow: First sample']);
});

test('second event start advances refresh before a long ongoing event ends', () => {
  const ongoing = event('2026-12-09T11:00:00Z', '2026-12-10T17:00:00Z', 'Ongoing sample');
  const model = nextCalendarEvents([future, ongoing], now, queryWindow(now).through);
  assert.equal(model.items.length, 2);
  assert.equal(model.items[0].text, 'Now 11:00: Ongoing sample');
  assert.equal(model.refreshAt, future.startDate.getTime());
});

test('unconfigured widgets never invoke permission or calendar selection APIs', async () => {
  const h = harness({ configured: false });
  const model = await h.load('src/features/calendar/provider.js').loadCalendarEvents();
  assert.equal(model.items[0].text, 'Select calendar in app');
  assert.equal(h.calls.lists, 0);
  assert.equal(h.calls.pickers.length, 0);
  assert.equal(h.calls.queries.length, 0);
});

test('Run widget previews use the saved calendar without opening its picker or prompting initial setup', async () => {
  const configured = harness({ inApp: true });
  await configured.load('src/app.js').render({ action: 'run' });
  assert.equal(configured.calls.pickers.length, 0);
  assert.equal(configured.calls.queries.length, 1);
  assert.equal(configured.calls.queries[0].calendars[0].identifier, selected.identifier);
  const unconfigured = harness({ inApp: true, configured: false });
  await unconfigured.load('src/app.js').render({ action: 'run' });
  assert.ok(unconfigured.texts.includes('Select calendar in app'));
  assert.equal(unconfigured.calls.lists, 0);
  assert.equal(unconfigured.calls.pickers.length, 0);
});

test('the explicit calendar setup entry point is unavailable to background widgets', async () => {
  const h = harness();
  await assert.rejects(h.load('src/app.js').configureCalendar(), /Open Scriptable/);
  assert.equal(h.calls.lists, 0);
  assert.equal(h.calls.requests, 0);
  assert.equal(h.calls.pickers.length, 0);
});

test('app setup offers all event calendars and persists only the selected identifier', async () => {
  const h = harness({ inApp: true, configured: false, selection: 1 });
  const model = await h.load('src/features/calendar/provider.js').loadCalendarEvents();
  assert.equal(model.items[0].text, 'Today 14:00: Sample event');
  assert.deepEqual(h.calls.pickers[0].actions, [privateCalendar.title, selected.title]);
  assert.deepEqual(JSON.parse(h.files.get(settingsPath)), { schema_version: 1, calendarId: selected.identifier });
  assert.equal(h.calls.queries[0].calendars.length, 1);
  assert.equal(h.calls.queries[0].calendars[0], selected);
  assert.equal(h.calls.requests, 0);
  assert.ok(![...h.files.values()].join('').includes(future.title));
});

test('configured widgets query only the saved calendar without selection UI', async () => {
  const h = harness();
  await h.load('src/features/calendar/provider.js').loadCalendarEvents();
  assert.equal(h.calls.pickers.length, 0);
  assert.equal(h.calls.queries.length, 1);
  assert.equal(h.calls.queries[0].calendars.length, 1);
  assert.equal(h.calls.queries[0].calendars[0].identifier, selected.identifier);
});

test('manual runs can replace a saved calendar and subsequent widgets use the replacement', async () => {
  const app = harness({ inApp: true, selection: 0 });
  await app.load('src/features/calendar/provider.js').loadCalendarEvents();
  assert.deepEqual(app.calls.pickers[0].actions, [privateCalendar.title, `${selected.title} (current)`]);
  assert.equal(app.calls.pickers[0].cancelTitle, 'Keep current');
  assert.equal(app.calls.queries[0].calendars[0], privateCalendar);
  assert.equal(JSON.parse(app.files.get(settingsPath)).calendarId, privateCalendar.identifier);
  const widget = harness({ files: app.files });
  await widget.load('src/features/calendar/provider.js').loadCalendarEvents();
  assert.equal(widget.calls.pickers.length, 0);
  assert.equal(widget.calls.queries[0].calendars[0], privateCalendar);
});

test('keeping the current calendar leaves settings and the query unchanged', async () => {
  const app = harness({ inApp: true, selection: -1 });
  const saved = app.files.get(settingsPath);
  await app.load('src/features/calendar/provider.js').loadCalendarEvents();
  assert.equal(app.calls.pickers[0].cancelTitle, 'Keep current');
  assert.equal(app.files.get(settingsPath), saved);
  assert.equal(app.calls.queries[0].calendars[0], selected);
});

test('cached and candidate releases prompt once per execution; a new execution prompts again', async () => {
  const session = {};
  const cached = harness({ inApp: true, selection: 0, session });
  await cached.load('src/features/calendar/provider.js').loadCalendarEvents();
  const candidate = harness({ inApp: true, files: cached.files, session });
  await candidate.load('src/features/calendar/provider.js').loadCalendarEvents();
  assert.equal(cached.calls.pickers.length, 1);
  assert.equal(candidate.calls.pickers.length, 0);
  assert.equal(candidate.calls.queries[0].calendars[0], privateCalendar);
  const nextRun = harness({ inApp: true, files: cached.files, selection: -1 });
  await nextRun.load('src/features/calendar/provider.js').loadCalendarEvents();
  assert.equal(nextRun.calls.pickers.length, 1);
});

test('cancelled initial setup is not repeated during candidate validation', async () => {
  const session = {};
  const cached = harness({ inApp: true, configured: false, selection: -1, session });
  const first = await cached.load('src/features/calendar/provider.js').loadCalendarEvents();
  const candidate = harness({ inApp: true, configured: false, files: cached.files, session });
  const second = await candidate.load('src/features/calendar/provider.js').loadCalendarEvents();
  assert.equal(first.items[0].text, 'Select calendar in app');
  assert.equal(second.items[0].text, 'Select calendar in app');
  assert.equal(cached.calls.pickers[0].cancelTitle, 'Cancel');
  assert.equal(candidate.calls.pickers.length, 0);
  assert.equal(candidate.calls.queries.length, 0);
  assert.equal(candidate.files.has(settingsPath), false);
});

test('cancelled setup, empty calendar lists and stale selection never read another calendar', async () => {
  for (const options of [
    { inApp: true, configured: false, selection: -1 },
    { inApp: true, configured: false, calendars: [] },
    { calendars: [privateCalendar] },
  ]) {
    const h = harness(options);
    const model = await h.load('src/features/calendar/provider.js').loadCalendarEvents();
    assert.equal(model.items[0].warning, true);
    assert.equal(h.calls.queries.length, 0);
  }
});

test('a shared calendar without the subscription flag can be selected and reused by the widget', async () => {
  const app = harness({ inApp: true, configured: false, selection: 0 });
  const first = await app.load('src/features/calendar/provider.js').loadCalendarEvents();
  assert.equal(first.items[0].text, 'Today 14:00: Sample event');
  assert.equal(app.calls.queries[0].calendars[0], privateCalendar);
  assert.equal(JSON.parse(app.files.get(settingsPath)).calendarId, privateCalendar.identifier);
  const widget = harness({ files: app.files });
  const next = await widget.load('src/features/calendar/provider.js').loadCalendarEvents();
  assert.equal(next.items[0].text, 'Today 14:00: Sample event');
  assert.equal(widget.calls.pickers.length, 0);
  assert.equal(widget.calls.queries[0].calendars.length, 1);
  assert.equal(widget.calls.queries[0].calendars[0].identifier, privateCalendar.identifier);
});

test('permission, query, invalid payload and settings failures stay inside the calendar feature', async () => {
  for (const options of [{ failList: true }, { failEvents: true }, { events: {} },
    { inApp: true, configured: false, failSave: true }]) {
    const h = harness(options);
    await h.load('src/app.js').render({ schedule });
    assert.ok(h.texts.includes('Calendar unavailable · open app'));
    assert.ok(h.texts.includes('Set train route'));
    assert.ok(!h.texts.includes('Food + paper'));
    assert.ok(!h.calls.warnings.join('').includes('Private fixture detail'));
    assert.ok(!h.calls.warnings.join('').includes(selected.title));
  }
});

test('temporary calendar row can advance an overnight refresh without making train requests', async () => {
  const h = harness({ at: '2026-12-09T23:00:00Z', events: [
    event('2026-12-09T23:15:00Z', '2026-12-09T23:45:00Z'),
  ] });
  const app = h.load('src/app.js');
  const upcoming = await app.render({ schedule });
  assert.ok(h.texts.includes('Today 23:15: Sample event'));
  assert.equal(upcoming.refreshAfterDate.toISOString(), '2026-12-09T23:15:00.000Z');
  assert.equal(h.nodes[0].lineLimit, 2);
  h.advance(15 * 60000);
  const ongoing = await app.render({ schedule });
  assert.ok(h.texts.includes('Now 23:15: Sample event'));
  assert.equal(ongoing.refreshAfterDate.toISOString(), '2026-12-09T23:45:00.000Z');
  assert.equal(h.calls.requests, 0);
  assert.ok(!h.texts.some((text) => text.startsWith('Update:')));
});

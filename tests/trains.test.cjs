const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve, posix } = require('node:path');
const { test } = require('node:test');
const { createModuleLoader } = require('./helpers/module-loader.cjs');
const { dryingResponse } = require('./helpers/drying.cjs');

const root = resolve(__dirname, '..');
const response = JSON.parse(readFileSync(resolve(__dirname, 'fixtures/nre-journeys.json'), 'utf8'));
const calendar = JSON.parse(readFileSync(resolve(root, 'data/calendar.json'), 'utf8'));
const model = createModuleLoader({ root })('src/features/trains/model.js');
const minute = 60000;
const route = { origin: 'AAA', destination: 'BBB' };
const parameter = 'AAA,BBB';
const clone = (value) => JSON.parse(JSON.stringify(value));

const harness = ({ at = '2026-12-04T12:32:00Z', files = new Map(), data = response,
  status = 200, offline = false, diskFailure = false, routeParameter = 'calendar-trains|AAA,BBB' } = {}) => {
  let timestamp = Date.parse(at);
  const requests = [];
  const texts = [];
  const nodes = [];
  class Stack {
    addStack = () => { return new Stack(); };
    addSpacer = () => {};
    layoutVertically = () => {};
    layoutHorizontally = () => {};
    centerAlignContent = () => {};
    addImage = () => { return {}; };
    setPadding = () => {};
    addText = (value) => { texts.push(value); const node = {}; nodes.push(node); return node; };
  }
  const load = createModuleLoader({ root, globals: {
    args: { widgetParameter: routeParameter },
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [timestamp])); }
      static now = () => { return timestamp; };
    },
    FileManager: { local: () => ({
      documentsDirectory: () => '/documents', joinPath: posix.join,
      readString: (path) => { if (!files.has(path)) throw new Error('No cache'); return files.get(path); },
      writeString: (path, text) => { if (diskFailure) throw new Error('Disk full'); files.set(path, text); },
    }) },
    Request: class {
      constructor(url) { this.url = url; this.response = { statusCode: status }; }
      loadString = async () => {
        if (this.method === 'GET' && this.url.endsWith('/package')) {
          requests.push({ url: this.url, method: this.method });
          return JSON.stringify({ detected: false, updatedAt: null });
        }
        if (this.method === 'GET' && this.url.endsWith('/drying')) {
          requests.push({ url: this.url, method: this.method });
          return JSON.stringify(dryingResponse(timestamp));
        }
        requests.push({ url: this.url, method: this.method, headers: this.headers, body: JSON.parse(this.body) });
        if (offline) throw new Error('Offline');
        return typeof data === 'string' ? data : JSON.stringify(data);
      };
    },
    ListWidget: Stack,
    Color: class { constructor(hex) { this.hex = hex; } },
    Size: class { constructor(width, height) { this.width = width; this.height = height; } },
    SFSymbol: { named: () => { return { image: {}, applyFont: () => {} }; } },
    Font: { systemFont: () => {}, boldSystemFont: () => {} },
    console: { warn: () => {} },
  } });
  return { load, files, requests, texts, nodes, advance: (ms) => { timestamp += ms; } };
};

test('synthetic NRE response skips a departed train and keeps the next cancellation visible', () => {
  const train = model.nextTrain(response, new Date('2026-12-04T12:32:00Z'), route);
  assert.equal(train.text, '12:45 BBB · Cancelled');
  assert.equal(train.warning, true);
});

test('on-time and unknown statuses are explicit; missing live data never invents on-time status', () => {
  assert.equal(model.nextTrain(response, new Date('2026-12-04T12:20:00Z'), route).text, '12:25 BBB · On time');
  const unknown = clone(response);
  for (const item of [unknown.outwardJourneys[0], unknown.outwardJourneys[0].legs[0]]) {
    delete item.status; delete item.rawStatus;
  }
  assert.match(model.nextTrain(unknown, new Date('2026-12-04T12:20:00Z'), route).text, /Status unknown$/);
});

test('a delayed train remains eligible after its scheduled departure and uses leg-level realtime', () => {
  const delayed = clone(response);
  delayed.outwardJourneys[0].legs[0].timetable.realtime.departure = '2026-12-04T12:35:00Z';
  const train = model.nextTrain(delayed, new Date('2026-12-04T12:32:00Z'), route);
  assert.equal(train.text, '12:25 BBB · Delayed 10m');
});

test('unknown-length delays and invalid/non-direct journeys never claim an on-time departure', () => {
  const delayed = clone(response);
  delayed.outwardJourneys[0].status = 'Delayed';
  delayed.outwardJourneys[0].legs[0].timetable.realtime.departure = null;
  assert.match(model.nextTrain(delayed, new Date('2026-12-04T12:20:00Z'), route).text, /Delayed$/);
  for (const change of [
    (j) => { j.legs.push(clone(j.legs[0])); },
    (j) => { j.origin.crsCode = 'XXX'; },
    (j) => { j.destination.crsCode = 'XXX'; },
    (j) => { j.legs[0].isReplacementBus = true; },
    (j) => { j.timetable.scheduled.departure = 'invalid'; j.legs[0].timetable.scheduled.departure = 'invalid'; },
  ]) {
    const data = clone(response); data.outwardJourneys = data.outwardJourneys.slice(0, 1);
    change(data.outwardJourneys[0]);
    assert.equal(model.nextTrain(data, new Date('2026-12-04T12:20:00Z'), route).text, 'No direct trains');
  }
  assert.throws(() => model.nextTrain({}, new Date(), route), /Invalid NRE/);
});

test('local departure text handles summer time and the next calendar day', () => {
  const data = clone(response); data.outwardJourneys = data.outwardJourneys.slice(0, 1);
  data.outwardJourneys[0].timetable.scheduled.departure = '2027-07-02T23:29:00Z';
  data.outwardJourneys[0].legs[0].timetable.realtime.departure = null;
  assert.equal(model.nextTrain(data, new Date('2027-07-02T12:20:00Z'), route).text, 'Sat 00:29 BBB · On time');
});

test('provider posts the route and current time, shares its cache across source loads and polls at 15 minutes', async () => {
  const first = harness();
  await first.load('src/features/trains/provider.js').loadTrain({ parameter });
  assert.equal(first.requests.length, 1);
  const request = first.requests[0];
  assert.equal(request.url, 'https://jpservices.nationalrail.co.uk/journey-planner');
  assert.equal(request.method, 'POST');
  assert.equal(request.headers['Content-Type'], 'application/json');
  assert.equal(request.body.origin.crs, 'AAA');
  assert.equal(request.body.destination.crs, 'BBB');
  assert.equal(request.body.outwardTime.travelTime, '2026-12-04T12:32:00.000Z');
  assert.equal(request.body.outwardTime.type, 'DEPART');
  assert.equal(request.body.directTrains, true);
  const nextSourceLoad = harness({ files: first.files });
  const provider = nextSourceLoad.load('src/features/trains/provider.js');
  nextSourceLoad.advance(15 * minute - 1);
  await provider.loadTrain({ parameter });
  assert.equal(nextSourceLoad.requests.length, 0);
  nextSourceLoad.advance(1);
  await provider.loadTrain({ parameter });
  assert.equal(nextSourceLoad.requests.length, 1);
  assert.equal(nextSourceLoad.requests[0].body.outwardTime.travelTime, '2026-12-04T12:47:00.000Z');
});

test('expired on-time data is not shown on failed refresh; failures also wait 15 minutes before retrying', async () => {
  const first = harness({ at: '2026-12-04T12:10:00Z' });
  assert.match((await first.load('src/features/trains/provider.js').loadTrain({ parameter })).text, /On time/);
  const failed = harness({ at: '2026-12-04T12:25:00Z', files: first.files, offline: true });
  const provider = failed.load('src/features/trains/provider.js');
  assert.equal((await provider.loadTrain({ parameter })).text, 'Trains unavailable');
  await provider.loadTrain({ parameter });
  assert.equal(failed.requests.length, 1);
  failed.advance(15 * minute);
  await provider.loadTrain({ parameter });
  assert.equal(failed.requests.length, 2);
});

test('HTTP errors, invalid JSON and unexpected responses stay contained in the train feature', async () => {
  for (const settings of [{ status: 429 }, { data: '<html>blocked</html>' }, { data: {} }, { offline: true }]) {
    const h = harness(settings);
    const widget = await h.load('src/app.js').render({ schedule: calendar });
    assert.ok(h.texts.includes('Trains unavailable'));
    assert.ok(!h.texts.includes('Food + paper'));
    assert.equal(widget.refreshAfterDate.toISOString(), '2026-12-04T12:47:00.000Z');
  }
});

test('Calendar + trains contains only its two features and the 15-minute refresh', async () => {
  const h = harness();
  const widget = await h.load('src/app.js').render({ schedule: calendar });
  assert.deepEqual(h.texts, ['Select calendar in app', '12:45 AAA → BBB', 'Cancelled']);
  assert.ok(!h.texts.includes('Bins in 6 days'));
  assert.ok(!h.texts.includes('+ Garden waste'));
  assert.ok(!h.texts.some((text) => text.startsWith('Update:')));
  assert.ok(!h.texts.includes('Bins'));
  assert.equal(h.nodes[1].textColor.hex, '#FFCA72');
  assert.equal(widget.refreshAfterDate.toISOString(), '2026-12-04T12:47:00.000Z');
});

test('empty departures, broken caches and disk errors still produce a usable row', async () => {
  const empty = harness({ data: { outwardJourneys: [] } });
  assert.equal((await empty.load('src/features/trains/provider.js').loadTrain({ parameter })).text, 'No direct trains');
  const files = new Map([['/documents/homeview-trains-cache.json', '{broken']]);
  const broken = harness({ files, diskFailure: true });
  assert.match((await broken.load('src/features/trains/provider.js').loadTrain({ parameter })).text, /Cancelled$/);
});

test('private route parsing normalizes codes and rejects malformed or identical stations', () => {
  const { parseRoute } = createModuleLoader({ root })('src/features/trains/config.js');
  const parsed = parseRoute(' aaa , bbb ');
  assert.equal(parsed.origin, 'AAA');
  assert.equal(parsed.destination, 'BBB');
  for (const value of ['', null, 'Mon', 'AA,BBB', 'AAA,AAA', 'AAA,BBB,CCC', 'AAA,../', {}]) {
    assert.equal(parseRoute(value), null);
  }
  assert.throws(() => model.journeyRequest(new Date(), null), /Invalid train route/);
});

test('missing route makes no request and an invalid explicit parameter never reuses saved settings', async () => {
  for (const routeParameter of ['calendar-trains', 'calendar-trains|Mon', 'calendar-trains|AAA,AAA']) {
    const h = harness({ routeParameter });
    await h.load('src/app.js').render({ schedule: calendar });
    assert.ok(h.texts.includes('Set train route'));
    assert.equal(h.requests.length, 0);
    assert.ok(!h.texts.includes('Food + paper'));
  }
  const configured = harness();
  await configured.load('src/app.js').render({ schedule: calendar });
  const invalid = harness({ files: configured.files, routeParameter: 'calendar-trains|invalid' });
  await invalid.load('src/app.js').render({ schedule: calendar });
  assert.ok(invalid.texts.includes('Set train route'));
  assert.equal(invalid.requests.length, 0);
});

test('the explicit calendar view reuses only validated local route settings', async () => {
  const configured = harness();
  await configured.load('src/app.js').render({ schedule: calendar });
  const saved = JSON.parse(configured.files.get('/documents/homeview-trains-settings.json'));
  assert.deepEqual(saved, route);
  const preview = harness({ files: configured.files, routeParameter: 'calendar-trains' });
  await preview.load('src/app.js').render({ schedule: calendar });
  assert.ok(preview.texts.includes('12:45 AAA → BBB'));
  assert.equal(preview.requests.length, 0);
  configured.files.set('/documents/homeview-trains-settings.json', '{broken');
  const corrupt = harness({ files: configured.files, routeParameter: 'calendar-trains' });
  await corrupt.load('src/app.js').render({ schedule: calendar });
  assert.ok(corrupt.texts.includes('Set train route'));
  assert.equal(corrupt.requests.length, 0);
});

test('changing private route bypasses the old route cache and changes the displayed destination', async () => {
  const first = harness();
  await first.load('src/app.js').render({ schedule: calendar });
  const data = clone(response);
  for (const journey of data.outwardJourneys) {
    journey.origin.crsCode = 'CCC';
    journey.destination.crsCode = 'DDD';
  }
  const changed = harness({ files: first.files, data, routeParameter: 'calendar-trains|CCC,DDD' });
  await changed.load('src/app.js').render({ schedule: calendar });
  assert.equal(changed.requests.length, 1);
  assert.equal(changed.requests[0].body.origin.crs, 'CCC');
  assert.equal(changed.requests[0].body.destination.crs, 'DDD');
  assert.ok(changed.texts.includes('12:45 CCC → DDD'));
});

test('old single-route cache is reused while adding a second route and both remain cached', async () => {
  const files = new Map([['/documents/homeview-trains-cache.json', JSON.stringify({
    schema_version: 1, route: 'AAA-BBB', checkedAt: Date.parse('2026-12-04T12:30:00Z'), response,
  })]]);
  const first = harness({ files });
  await first.load('src/features/trains/provider.js').loadTrains({ parameter: 'AAA,BBB|CCC,DDD' });
  assert.equal(first.requests.length, 1);
  assert.equal(first.requests[0].body.origin.crs, 'CCC');
  const next = harness({ files });
  const trains = await next.load('src/features/trains/provider.js').loadTrains();
  assert.equal(trains.length, 2);
  assert.equal(next.requests.length, 0);
  assert.match(trains[0].text, /Cancelled$/);
});

test('malformed saved route lists never partially reuse a valid route', async () => {
  for (const routes of [[], [{ origin: 'AAA', destination: 'BBB' }, {}],
    [{ origin: 'AAA', destination: 'BBB' }, { origin: 'AAA', destination: 'BBB' }]]) {
    const files = new Map([['/documents/homeview-trains-settings.json', JSON.stringify({ schema_version: 2, routes })]]);
    const h = harness({ files, routeParameter: 'calendar-trains' });
    await h.load('src/app.js').render({});
    assert.ok(h.texts.includes('Set train route'));
    assert.equal(h.requests.length, 0);
  }
});

test('train lookup includes 06:00 and stops at 22:00 using local time, including summer time', async () => {
  for (const [at, active] of [
    ['2026-12-04T05:59:59.999Z', false], ['2026-12-04T06:00:00Z', true],
    ['2026-12-04T21:59:59Z', true], ['2026-12-04T22:00:00Z', false],
    ['2026-12-04T23:59:59Z', false], ['2026-12-05T00:00:00Z', false],
    ['2027-07-01T04:59:59Z', false], ['2027-07-01T05:00:00Z', true],
    ['2027-07-01T20:59:59Z', true], ['2027-07-01T21:00:00Z', false],
  ]) {
    const h = harness({ at });
    const train = await h.load('src/features/trains/provider.js').loadTrain({ parameter });
    assert.equal(h.requests.length, active ? 1 : 0, at);
    if (!active) {
      assert.equal(train.text, 'Train updates from 06:00');
      assert.equal(train.warning, false);
      assert.equal(h.files.size, 0, 'Overnight runs must not write failure cache entries');
    }
  }
});

test('overnight runs suppress cached results without changing the cache and request fresh data at 06:00', async () => {
  const evening = harness({ at: '2026-12-04T21:55:00Z' });
  await evening.load('src/app.js').render({ schedule: calendar });
  const cached = evening.files.get('/documents/homeview-trains-cache.json');
  for (const at of ['2026-12-04T22:00:00Z', '2026-12-05T00:00:00Z', '2026-12-05T05:59:59Z']) {
    const night = harness({ at, files: evening.files });
    await night.load('src/app.js').render({ schedule: calendar });
    assert.ok(night.texts.includes('Train updates from 06:00'));
    assert.equal(night.requests.length, 0);
    assert.equal(night.files.get('/documents/homeview-trains-cache.json'), cached);
  }
  const morning = harness({ at: '2026-12-05T06:00:00Z', files: evening.files });
  await morning.load('src/app.js').render({ schedule: calendar });
  assert.equal(morning.requests.length, 1);
  assert.equal(morning.requests[0].body.outwardTime.travelTime, '2026-12-05T06:00:00.000Z');
});

test('refresh requests stop at closing time and use calendar midnight/morning across DST and year boundaries', () => {
  for (const [at, expected] of [
    ['2026-12-04T12:32:00Z', '2026-12-04T12:47:00Z'],
    ['2026-12-04T21:55:00Z', '2026-12-04T22:00:00Z'],
    ['2026-12-04T22:00:00Z', '2026-12-05T00:00:00Z'],
    ['2026-12-05T00:00:00Z', '2026-12-05T06:00:00Z'],
    ['2026-12-05T05:59:59Z', '2026-12-05T06:00:00Z'],
    ['2026-12-05T06:00:00Z', '2026-12-05T06:15:00Z'],
    ['2026-12-31T22:00:00Z', '2027-01-01T00:00:00Z'],
    ['2027-03-28T00:00:00Z', '2027-03-28T05:00:00Z'],
    ['2027-10-30T23:00:00Z', '2027-10-31T06:00:00Z'],
  ]) {
    assert.equal(model.nextRefreshDate(new Date(at)).getTime(), Date.parse(expected), at);
  }
});

test('overnight Household refresh replaces Thursday bins with the quiet state at Friday midnight', async () => {
  const h = harness({ at: '2026-12-03T23:58:00Z', routeParameter: 'household' });
  const app = h.load('src/app.js');
  const thursday = await app.render({ schedule: calendar });
  assert.ok(h.texts.includes('Tonight'));
  assert.equal(thursday.refreshAfterDate.toISOString(), '2026-12-04T00:00:00.000Z');
  h.advance(2 * minute);
  h.texts.length = 0;
  const friday = await app.render({ schedule: calendar });
  assert.ok(h.texts.includes('Drying advice resumes'));
  assert.ok(!h.texts.includes('Bins in 6 days'));
  assert.ok(!h.texts.includes('Tonight'));
  assert.equal(friday.refreshAfterDate.toISOString(), '2026-12-04T00:05:00.000Z');
  assert.equal(h.requests.length, 2); // One package and one drying GET in this execution.
  assert.ok(h.requests.every(request => request.method === 'GET'));
});

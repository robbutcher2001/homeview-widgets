const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { createModuleLoader } = require('./helpers/module-loader.cjs');

const root = resolve(__dirname, '..');
const otherEndpoint = 'https://other.example/package';
const schedule = JSON.parse(readFileSync(resolve(root, 'data/calendar.json'), 'utf8'));
const stamp = '2026-12-19T12:00:00.000Z';
const { packageState, nextPackageRefreshDate } = createModuleLoader({ root })('src/features/packages/model.js');

const harness = ({ session = {}, body = { detected: true, updatedAt: stamp }, status = 200,
  offline = false, parameter = 'household', endpointOverride, at = '2026-12-04T22:30:00Z' } = {}) => {
  const calls = { requests: [], storage: 0, logs: [], texts: [], images: [] };
  class Stack {
    children = [];
    addStack = () => { const child = new Stack(); this.children.push(child); return child; };
    addSpacer = (size) => { this.children.push({ spacer: size }); };
    layoutVertically = () => {};
    layoutHorizontally = () => {};
    centerAlignContent = () => {};
    setPadding = (...padding) => { this.padding = padding; };
    addText = (value) => {
      const text = { value };
      calls.texts.push(text);
      this.children.push(text);
      return text;
    };
    addImage = (image) => {
      const item = { image };
      calls.images.push(item);
      this.children.push(item);
      return item;
    };
  }
  const readSource = (path) => {
    const source = readFileSync(path, 'utf8');
    return endpointOverride && path.endsWith('/packages/provider.js') ?
      source.replace(/const ENDPOINT = '[^']+';/, `const ENDPOINT = ${JSON.stringify(endpointOverride)};`) : source;
  };
  const load = createModuleLoader({ root, readSource, globals: {
    globalThis: session, args: { widgetParameter: parameter }, config: { runsInWidget: true },
    Date: class extends Date { constructor(...args) { super(...(args.length ? args : [at])); } },
    FileManager: { local: () => { calls.storage++; throw new Error('Unexpected storage access'); } },
    Request: class {
      constructor(url) { this.url = url; this.response = { statusCode: status }; }
      loadString = async () => {
        calls.requests.push(this);
        if (offline) throw new Error(`Private request failed: ${this.url}`);
        return typeof body === 'string' ? body : JSON.stringify(body);
      };
    },
    Calendar: { forEvents: () => { throw new Error('Unexpected calendar access'); } },
    Alert: class { constructor() { throw new Error('Unexpected picker'); } },
    ListWidget: Stack, Font: { systemFont: (size) => size, boldSystemFont: (size) => size },
    Color: class { constructor(hex) { this.hex = hex; } },
    Size: class { constructor(width, height) { this.width = width; this.height = height; } },
    SFSymbol: { named: (name) => ({ image: name, applyFont: () => {} }) },
    console: { warn: (value) => calls.logs.push(value), log: (value) => calls.logs.push(value) },
  } });
  return { calls, session, load, texts: () => calls.texts.map((item) => item.value) };
};



test('state validation distinguishes initial false from true and rejects malformed responses', () => {
  assert.equal(packageState({ detected: false, updatedAt: null }).detected, false);
  assert.equal(packageState({ detected: true, updatedAt: stamp }).detected, true);
  for (const value of [null, [], {}, { detected: 'true', updatedAt: stamp }, { detected: 1, updatedAt: stamp },
    { detected: true, updatedAt: null }, { detected: false }, { detected: false, updatedAt: 'yesterday' },
    { detected: true, updatedAt: '2026-02-30T12:00:00.000Z' }]) assert.throws(() => packageState(value));
});

test('provider always GETs the fixed endpoint without parameters, settings or disk state', async () => {
  const first = harness();
  const state = await first.load('src/features/packages/provider.js').loadPackage();
  assert.equal(state.detected, true);
  assert.equal(state.available, true);
  const request = first.calls.requests[0];
  assert.equal(new URL(request.url).pathname, '/package');
  assert.equal(new URL(request.url).port, '9002');
  assert.equal(request.method, 'GET');
  assert.equal(request.body, undefined);
  assert.equal(request.timeoutInterval, 5);
  assert.equal(request.headers['Cache-Control'], 'no-cache');
  assert.equal(first.calls.storage, 0);
  const next = harness({ body: { detected: false, updatedAt: null } });
  assert.equal((await next.load('src/features/packages/provider.js').loadPackage()).detected, false);
  assert.equal(next.calls.requests[0].url, request.url);
  assert.equal(next.calls.storage, 0);
});





test('Household rejects endpoint parameters before storage or network access', async () => {
  for (const parameter of ['household|http://pi.example:9002/package', 'household|', 'household|extra|field']) {
    const h = harness({ parameter });
    await h.load('src/app.js').render({ schedule });
    assert.equal(h.texts()[0], 'Set widget view');
    assert.equal(h.calls.requests.length, 0);
    assert.equal(h.calls.storage, 0);
  }
});

test('cached and candidate source share one GET per execution, but a changed source endpoint fetches separately', async () => {
  const first = harness();
  await first.load('src/features/packages/provider.js').loadPackage();
  const candidate = harness({ session: first.session, body: { detected: false, updatedAt: stamp } });
  assert.equal((await candidate.load('src/features/packages/provider.js').loadPackage()).detected, true);
  assert.equal(candidate.calls.requests.length, 0);
  const changed = harness({ session: first.session, endpointOverride: otherEndpoint, body: { detected: false, updatedAt: stamp } });
  assert.equal((await changed.load('src/features/packages/provider.js').loadPackage()).detected, false);
  assert.equal(changed.calls.requests.length, 1);
  assert.equal(changed.calls.requests[0].url, otherEndpoint);
  const later = harness({ body: { detected: false, updatedAt: stamp } });
  assert.equal((await later.load('src/features/packages/provider.js').loadPackage()).detected, false);
  assert.equal(later.calls.requests.length, 1);
});

test('failed or invalid responses are unknown, not false, and neither logs nor disk retain private state', async () => {
  for (const options of [{ offline: true }, { status: 500 }, { status: 404 }, { body: '<html>not JSON</html>' },
    { body: {} }, { body: { detected: 'true', updatedAt: stamp } }]) {
    const h = harness(options);
    const state = await h.load('src/features/packages/provider.js').loadPackage();
    assert.equal(state.available, false);
    assert.equal(state.detected, undefined);
    assert.deepEqual(h.calls.logs, []);
    assert.equal(h.calls.storage, 0);
    const candidate = harness({ session: h.session });
    assert.equal((await candidate.load('src/features/packages/provider.js').loadPackage()).available, false);
    assert.equal(candidate.calls.requests.length, 0);
  }
});

test('a package takes over Household day or night, during holiday disruption and after calendar exhaustion', async () => {
  for (const at of ['2026-12-19T02:00:00Z', '2026-12-24T23:59:00Z', '2026-12-25T00:00:00Z',
    '2027-01-07T12:00:00Z', '2027-12-19T12:00:00Z']) {
    const h = harness({ at });
    const widget = await h.load('src/app.js').render({ schedule: undefined });
    assert.deepEqual(h.texts(), ['Package', 'outside!']);
    assert.deepEqual(widget.padding, [8, 10, 8, 10]);
    assert.deepEqual(h.calls.images.map((item) => item.image), ['shippingbox']);
    assert.equal(h.calls.images[0].imageSize.width, 24);
    assert.ok(h.calls.texts.every((item) => item.lineLimit === 1 && item.textColor.hex === '#FFCA72'));
    const content = widget.children[1];
    for (const row of content.children.filter((item) => item.children)) {
      assert.deepEqual(row.children[0], { spacer: undefined });
      assert.deepEqual(row.children.at(-1), { spacer: undefined });
    }
    assert.equal(h.calls.requests.length, 1);
    assert.equal(h.calls.requests[0].method, 'GET');
    assert.equal(h.calls.storage, 0);
  }
});

test('clearing a package on the next execution restores the centred bin display', async () => {
  const active = harness({ parameter: 'household' });
  await active.load('src/app.js').render({ schedule });
  const cleared = harness({ parameter: 'household', body: { detected: false, updatedAt: stamp } });
  const widget = await cleared.load('src/app.js').render({ schedule });
  assert.ok(cleared.texts().some((text) => text.startsWith('Bins in ')));
  assert.ok(!cleared.texts().includes('Package'));
  assert.deepEqual(cleared.calls.images.map((item) => item.image), ['trash']);
  assert.equal(cleared.calls.images[0].imageSize.width, 24);
  assert.deepEqual(widget.padding, [8, 10, 8, 10]);
  assert.equal(widget.refreshAfterDate.toISOString(), '2026-12-04T22:35:00.000Z');
});

test('after a positive result a failed run warns instead of reusing an old alert, then recovers', async () => {
  const active = harness({ parameter: 'household' });
  await active.load('src/app.js').render({ schedule });
  const offline = harness({ parameter: 'household', offline: true });
  await offline.load('src/app.js').render({ schedule });
  assert.ok(offline.texts().includes('Packages unavailable'));
  assert.ok(!offline.texts().includes('outside!'));
  const recovered = harness({ parameter: 'household' });
  await recovered.load('src/app.js').render({ schedule });
  assert.deepEqual(recovered.texts(), ['Package', 'outside!']);
});

test('an unreachable Pi shows an explicit warning alongside bins using compact top-aligned icons', async () => {
  const h = harness({ offline: true });
  const widget = await h.load('src/app.js').render({ schedule });
  assert.ok(h.texts().includes('Packages unavailable'));
  assert.ok(h.texts().some((text) => text.startsWith('Bins in ')));
  assert.ok(!h.texts().includes('outside!'));
  assert.deepEqual(widget.padding, [8, 0, 8, 10]);
  assert.deepEqual(h.calls.images.map((item) => item.image), ['shippingbox', 'trash']);
  assert.ok(h.calls.images.every((item) => item.imageSize.width === 12));
  const content = widget.children[1];
  for (const row of content.children.filter((item) => item.children)) {
    assert.equal(row.children[0].size.width, 12);
    assert.equal(row.children[1].spacer, 4);
    const textRow = row.children[2].children[0];
    assert.equal(typeof textRow.children[0].value, 'string');
  }
  assert.equal(widget.refreshAfterDate.toISOString(), '2026-12-04T22:35:00.000Z');
});

test('package polling targets five minutes 24/7 and local midnight across DST and year boundaries', () => {
  for (const [at, expected] of [
    ['2026-12-19T02:00:00Z', '2026-12-19T02:05:00.000Z'],
    ['2026-12-19T23:58:00Z', '2026-12-20T00:00:00.000Z'],
    ['2027-03-28T00:58:00Z', '2027-03-28T01:03:00.000Z'],
    ['2027-03-28T22:58:00Z', '2027-03-28T23:00:00.000Z'],
    ['2027-10-30T22:58:00Z', '2027-10-30T23:00:00.000Z'],
    ['2027-10-31T00:58:00Z', '2027-10-31T01:03:00.000Z'],
    ['2027-12-31T23:58:00Z', '2028-01-01T00:00:00.000Z'],
  ]) assert.equal(nextPackageRefreshDate(new Date(at)).toISOString(), expected);
});

import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test, type TestContext } from 'node:test';
import { createApp } from '../src/app.ts';
import type { WeatherOptions } from '../src/weather.ts';

const start = async (t: TestContext, options: WeatherOptions = { env: {} }) => {
  const server = createApp(options).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise<void>((resolve, reject) => {
    server.closeAllConnections();
    server.close(error => error ? reject(error) : resolve());
  }));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  return {
    get: () => fetch(`${base}/package`),
    post: (body: unknown) => fetch(`${base}/package`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }),
    request: (path: string, options?: RequestInit) => fetch(`${base}${path}`, options),
  };
};

test('JSON POST sets and clears the same state; GET is uncached and timestamps updates', async t => {
  const app = await start(t);
  const initial = await app.get();
  assert.equal(initial.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await initial.json(), { detected: false, updatedAt: null });
  for (const detected of [true, true, false, false]) {
    const response = await app.post({ detected });
    assert.equal(response.status, 200);
    const state = await response.json();
    assert.equal(state.detected, detected);
    assert.ok(Number.isFinite(Date.parse(state.updatedAt)));
    assert.deepEqual(await (await app.get()).json(), state);
  }
});

test('UniFi alarm envelopes decode text once and share state with direct HomeKit updates', async t => {
  const app = await start(t);
  for (const detected of [true, false]) {
    const response = await app.post({ alarm_id: 'synthetic-alarm', text: JSON.stringify({ detected }) });
    assert.equal(response.status, 200);
    const state = await response.json();
    assert.equal(state.detected, detected);
    assert.ok(Number.isFinite(Date.parse(state.updatedAt)));
    assert.deepEqual(await (await app.get()).json(), state);
    const direct = await app.post({ detected: !detected });
    assert.equal(direct.status, 200);
    assert.equal((await (await app.get()).json()).detected, !detected);
  }
});

test('invalid wrapped payloads return 400 without changing the last state or timestamp', async t => {
  const app = await start(t);
  const state = await (await app.post({ detected: true })).json();
  for (const text of [undefined, null, true, 42, {}, [], '', '{bad', 'null', 'false', '[]', '{}',
    '{"detected":"false"}', '{"detected":0}', '{"detected":null}',
    JSON.stringify(JSON.stringify({ detected: false })), JSON.stringify({ text: '{"detected":false}' })]) {
    const response = await app.post({ alarm_id: 'synthetic-alarm', text });
    assert.equal(response.status, 400);
    assert.deepEqual(await (await app.get()).json(), state);
  }
});

test('explicit top-level detected takes precedence and invalid direct values never use wrapped values', async t => {
  const app = await start(t);
  const direct = await app.post({ detected: false, text: '{"detected":true}' });
  assert.equal(direct.status, 200);
  const state = await direct.json();
  assert.equal(state.detected, false);
  assert.equal((await app.post({ detected: 'false', text: '{"detected":true}' })).status, 400);
  assert.deepEqual(await (await app.get()).json(), state);
});

test('state changes require the JSON boolean and query strings cannot override it', async t => {
  const app = await start(t);
  for (const body of [{}, { alarm: { name: 'Synthetic package alarm' } }]) {
    assert.equal((await app.request('/package?detected=true', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })).status, 400);
  }
  const response = await app.request('/package?detected=true', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"detected":false}',
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).detected, false);
});

test('invalid JSON, booleans and content types never change the current state', async t => {
  const app = await start(t);
  const state = await (await app.post({ detected: true })).json();
  for (const body of [{}, null, [], { detected: 'false' }, { detected: 0 }, { alarm: {} }]) {
    assert.equal((await app.post(body)).status, 400);
  }
  assert.equal((await app.request('/package', { method: 'POST', body: '{}' })).status, 415);
  for (const body of ['', '{bad', 'null', '[]']) {
    assert.equal((await app.request('/package', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    })).status, 400);
  }
  assert.deepEqual(await (await app.get()).json(), state);
});

test('oversized JSON is rejected without changing state', async t => {
  const app = await start(t);
  const response = await app.request('/package', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ detected: true, extra: 'x'.repeat(65 * 1024) }),
  });
  assert.equal(response.status, 413);
  assert.equal((await (await app.get()).json()).detected, false);
});

test('removed and unknown routes return 404 and unsupported methods cannot mutate', async t => {
  const app = await start(t);
  const method = await app.request('/package', { method: 'PUT' });
  assert.equal(method.status, 405);
  assert.equal(method.headers.get('allow'), 'GET, POST');
  assert.equal((await app.request('/health')).status, 404);
  assert.equal((await app.request('/health', { method: 'POST' })).status, 404);
  assert.equal((await app.request('/package', { method: 'HEAD' })).status, 405);
  assert.equal((await app.request('/missing', { method: 'POST' })).status, 404);
  assert.equal((await (await app.get()).json()).detected, false);
});

test('new server instances start false rather than inheriting earlier process state', async t => {
  const first = await start(t);
  await first.post({ detected: true });
  const restarted = await start(t);
  assert.deepEqual(await (await restarted.get()).json(), { detected: false, updatedAt: null });
});

test('GET /drying returns compact upstream weather; other methods cannot request it', async t => {
  let calls = 0;
  const app = await start(t, {
    env: { MET_OFFICE_API_KEY: 'synthetic', WEATHER_LATITUDE: '0', WEATHER_LONGITUDE: '0' },
    now: () => Date.parse('2026-12-21T12:00:00Z'),
    fetch: async () => {
      calls++;
      return Response.json({ features: [{ properties: { location: { name: 'Synthetic forecast site' }, timeSeries: [{
        time: '2026-12-21T13:00Z', screenTemperature: 8, screenRelativeHumidity: 80,
        windSpeed10m: 2, probOfPrecipitation: 10,
      }] } }] });
    },
  });
  for (const method of ['POST', 'PUT', 'HEAD', 'DELETE']) {
    const response = await app.request('/drying', { method });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'GET');
  }
  assert.equal(calls, 0);
  const weather = await app.request('/drying');
  assert.equal(weather.status, 200);
  assert.equal(weather.headers.get('cache-control'), 'no-store');
  const sample = await weather.json();
  assert.equal(sample.temperatureC, 8);
  assert.equal(sample.locationName, 'Synthetic forecast site');
  assert.equal((await app.request('/drying')).status, 200);
  assert.equal(calls, 1);
  assert.deepEqual(await (await app.get()).json(), { detected: false, updatedAt: null });
});

test('unconfigured or unavailable weather never prevents package set, clear or GET', async t => {
  const app = await start(t);
  assert.equal((await app.request('/drying')).status, 503);
  for (const detected of [true, false]) {
    assert.equal((await app.post({ detected })).status, 200);
    assert.equal((await (await app.get()).json()).detected, detected);
  }
  const failed = await start(t, {
    env: { MET_OFFICE_API_KEY: 'synthetic', WEATHER_LATITUDE: '0', WEATHER_LONGITUDE: '0' },
    now: () => Date.parse('2026-12-21T12:00:00Z'),
    fetch: async () => new Response('private error', { status: 401 }),
  });
  const response = await failed.request('/drying');
  assert.equal(response.status, 502);
  const body = await response.json();
  assert.equal(body.error, 'Met Office request failed');
  assert.equal(body.upstreamStatus, 401);
  assert.equal(body.drying.schemaVersion, 1);
  assert.equal((await failed.post({ detected: true })).status, 200);
  assert.equal((await (await failed.get()).json()).detected, true);
});

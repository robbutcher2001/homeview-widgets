import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test, type TestContext } from 'node:test';
import { createApp } from '../src/app.ts';

const start = async (t: TestContext) => {
  const server = createApp().listen(0, '127.0.0.1');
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

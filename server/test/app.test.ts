import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test, type TestContext } from 'node:test';
import { createApp } from '../src/app.ts';

const start = async (t: TestContext, options: Parameters<typeof createApp>[0] = {}) => {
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

test('webhook diagnostics report content type, body shape and rejection status without scalar values or headers', async t => {
  const logs: string[] = [];
  const app = await start(t, { webhookDebug: true, log: entry => logs.push(entry) });
  assert.equal((await app.post({ detected: true })).status, 200);
  assert.equal((await app.request('/package', { method: 'POST', body: '{"detected":false}' })).status, 415);
  assert.equal((await app.request('/package?private-query=hidden', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'secret-auth', Cookie: 'secret-cookie' },
    body: JSON.stringify({ alarm: { name: 'Private alarm title', sources: [{ device: 'private-camera-id' }] },
      customMessage: JSON.stringify({ detected: true }), timestamp: 123456789 }),
  })).status, 400);
  assert.equal((await app.request('/package', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad-secret-json',
  })).status, 400);
  assert.equal((await app.post({ detected: false, extra: 'x'.repeat(65 * 1024) })).status, 413);
  assert.equal(logs.length, 5);
  const entries = logs.map(entry => JSON.parse(entry));
  assert.deepEqual(entries.map(entry => entry.status), [200, 415, 400, 400, 413]);
  assert.equal(entries[0].contentType, 'application/json');
  assert.deepEqual(entries[0].body, { detected: 'boolean' });
  assert.match(entries[1].contentType, /^text\/plain/);
  assert.equal(entries[1].body, 'undefined');
  assert.deepEqual(entries[2].body, { alarm: { name: 'string', sources: 'array' },
    customMessage: { type: 'string', json: { detected: 'boolean' } }, timestamp: 'number' });
  assert.ok(entries.every(entry => entry.event === 'package-webhook' && Number.isFinite(Date.parse(entry.receivedAt))));
  for (const secret of ['Private alarm title', 'private-camera-id', '123456789', 'secret-auth',
    'secret-cookie', 'private-query', 'bad-secret-json']) assert.ok(!logs.join('\n').includes(secret));
  // Logging must not relax validation or let rejected requests clear the flag.
  assert.equal((await (await app.get()).json()).detected, true);
  assert.equal(logs.length, 5); // GET polling stays quiet.
});

test('disabled diagnostics stay quiet and unrelated requests are not logged', async t => {
  const logs: string[] = [];
  const disabled = await start(t, { webhookDebug: false, log: entry => logs.push(entry) });
  await disabled.post({ detected: true });
  await disabled.get();
  assert.equal(logs.length, 0);
  const enabled = await start(t, { webhookDebug: true, log: entry => logs.push(entry) });
  await enabled.get();
  await enabled.request('/health', { method: 'POST' });
  assert.equal(logs.length, 0);
});

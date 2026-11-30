// Exercise the full bootstrap with local fixtures and in-memory Scriptable APIs.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve, posix } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(resolve(__dirname, '../scriptable/Bootstrap.js'), 'utf8');
const calendar = readFileSync(resolve(__dirname, '../data/calendar.json'), 'utf8');
const oldCode = 'module.exports.render = async () => new ListWidget("Set day");';
const newCode = 'module.exports.render = async () => new ListWidget("Fri 4 Dec");';
const cacheDir = '/documents/homeview-bin-widget-cache';
const now = Date.UTC(2026, 10, 30, 22);
const hour = 60 * 60 * 1000;

async function run({ inApp = false, age = hour, offline = false, empty = false } = {}) {
  const stamp = String(now - age);
  const files = new Map(empty ? [] : [
    [`${cacheDir}/bin-widget.js`, oldCode],
    [`${cacheDir}/calendar.json`, calendar],
    [`${cacheDir}/code-checked-at.txt`, stamp],
    [`${cacheDir}/schedule-checked-at.txt`, stamp],
  ]);
  const requests = [];
  let widget;
  let completed = false;
  class ListWidget {
    constructor(label) { this.texts = label ? [label] : []; }
    addSpacer() {}
    setPadding() {}
    addText(value) { this.texts.push(value); return { centerAlignText() {} }; }
    async presentSmall() { this.previewed = true; }
  }
  const context = {
    config: { runsInApp: inApp, runsInWidget: !inApp },
    FileManager: { local: () => ({
      joinPath: posix.join,
      documentsDirectory: () => '/documents',
      fileExists: (path) => path === cacheDir || files.has(path),
      createDirectory() {},
      readString: (path) => files.get(path),
      writeString: (path, text) => files.set(path, text),
      remove: (path) => files.delete(path),
    }) },
    Request: class {
      constructor(url) { this.url = url; this.response = { statusCode: 200 }; }
      async loadString() {
        requests.push(this.url);
        if (offline) throw new Error('Offline fixture');
        return new URL(this.url).pathname.endsWith('.js') ? newCode : calendar;
      }
    },
    importModule(path) {
      const module = { exports: {} };
      // Only test-owned fixture code is executed; no network source is imported.
      runInNewContext(files.get(path), { module, ListWidget });
      return module.exports;
    },
    ListWidget,
    Color: class { static white() {} static gray() {} },
    Font: { boldSystemFont() {}, systemFont() {} },
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [now])); }
      static now() { return now; }
    },
    console: { warn() {}, error() {} },
    Script: { setWidget(value) { widget = value; }, complete() { completed = true; } },
  };
  await runInNewContext(`(async () => {\n${source}\n})()`, context);
  assert.ok(completed);
  return { files, requests, widget, stamp };
}

test('manual app run replaces a fresh cached renderer immediately', async () => {
  const { files, requests, widget } = await run({ inApp: true });
  assert.equal(requests.length, 2);
  assert.equal(files.get(`${cacheDir}/bin-widget.js`), newCode);
  assert.equal(files.get(`${cacheDir}/bin-widget-previous.js`), oldCode);
  assert.equal(files.get(`${cacheDir}/code-checked-at.txt`), String(now));
  assert.deepEqual(widget.texts, ['Fri 4 Dec']);
  assert.equal(widget.previewed, true);
});

test('background widget keeps fresh cache without requesting GitHub', async () => {
  const { requests, widget } = await run();
  assert.equal(requests.length, 0);
  assert.deepEqual(widget.texts, ['Set day']);
  assert.equal(widget.previewed, undefined);
});

test('background widget checks again when the successful check is 24 hours old', async () => {
  const { requests, widget } = await run({ age: 24 * hour });
  assert.equal(requests.length, 2);
  assert.deepEqual(widget.texts, ['Fri 4 Dec']);
});

test('offline manual refresh preserves cached code and successful-check timestamps', async () => {
  const { files, requests, widget, stamp } = await run({ inApp: true, offline: true });
  assert.equal(requests.length, 2);
  assert.equal(files.get(`${cacheDir}/bin-widget.js`), oldCode);
  assert.equal(files.get(`${cacheDir}/code-checked-at.txt`), stamp);
  assert.equal(files.get(`${cacheDir}/schedule-checked-at.txt`), stamp);
  assert.deepEqual(widget.texts, ['Set day']);
});

test('first run offline supplies a fallback instead of a blank widget', async () => {
  const { requests, widget } = await run({ inApp: true, offline: true, empty: true });
  assert.equal(requests.length, 2);
  assert.deepEqual(widget.texts, ['Bins', 'Check configuration']);
});

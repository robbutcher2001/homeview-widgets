// Full module-aware bootstrap with local fixtures and in-memory Scriptable APIs.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve, posix } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const { createModuleLoader } = require('./helpers/module-loader.cjs');
const { dryingResponse } = require('./helpers/drying.cjs');
const source = readFileSync(resolve(__dirname, '../scriptable/Bootstrap.js'), 'utf8');
const calendar = readFileSync(resolve(__dirname, '../data/calendar.json'), 'utf8');
const cacheDir = '/documents/homeview-bin-widget-cache';
const activePath = `${cacheDir}/active-source.json`;
const previousPath = `${cacheDir}/previous-source.json`;
const oldCommit = 'a'.repeat(40);
const newCommit = 'b'.repeat(40);
const now = Date.UTC(2026, 10, 30, 22);
const hour = 60 * 60 * 1000;
const manifest = { schema_version: 1, entry: 'src/app.js', files: ['src/app.js', 'src/feature.js', 'data/calendar.json'] };
const oldCode = 'module.exports.render = async () => new ListWidget("Cached source");';
const newFiles = {
  'src/app.js': 'const { create } = importModule("./feature.js"); module.exports.render = async () => create();',
  'src/feature.js': 'module.exports.create = () => new ListWidget("Fresh source");',
  'data/calendar.json': calendar,
};

const run = async ({ inApp = false, age = hour, offline = false, mode = 'current',
  remoteCommit = newCommit, remoteManifest = manifest, overrides = {}, failRequest,
  failPromotion = false, failWrite = false, sharedFiles, failStorage = false,
  menuChoice = 0, previewChoice = 0, failReset = false,
  remoteFiles = newFiles, disableNativeImports = false, runtimeGlobals = {},
  packageResponse = { detected: false, updatedAt: null } } = {}) => {
  const files = sharedFiles || new Map();
  const stamp = now - age;
  let initialState;
  if (!sharedFiles && mode === 'current') {
    initialState = { commit: oldCommit, directory: `${oldCommit}-1-seed`, checkedAt: stamp };
    const directory = `${cacheDir}/releases/${initialState.directory}`;
    for (const [path, text] of Object.entries({ ...newFiles, 'src/app.js': oldCode })) files.set(`${directory}/${path}`, text);
    files.set(`${directory}/widget-manifest.json`, JSON.stringify(manifest));
    files.set(activePath, JSON.stringify(initialState));
  }
  if (!sharedFiles && mode === 'legacy') {
    files.set(`${cacheDir}/bin-widget.js`, oldCode);
    files.set(`${cacheDir}/calendar.json`, calendar);
  }
  const directories = new Set(['/documents']);
  const addDirectory = (path) => {
    const parts = path.split('/');
    for (let index = 2; index <= parts.length; index++) directories.add(parts.slice(0, index).join('/'));
  };
  for (const path of files.keys()) addDirectory(posix.dirname(path));
  const requests = [];
  const revisions = [];
  const logs = [];
  const nativeImports = [];
  const dialogs = [];
  const operations = [];
  let widget;
  let completed = false;
  class ListWidget {
    constructor(label) { this.texts = label ? [label] : []; }
    addSpacer = () => {};
    addStack = () => { return this; };
    layoutVertically = () => {};
    layoutHorizontally = () => {};
    centerAlignContent = () => {};
    addImage = () => { return {}; };
    setPadding = () => {};
    addText = (value) => { this.texts.push(value); return { centerAlignText: () => {} }; };
    presentSmall = async () => { this.previewed = true; };
  }
  const read = (path) => {
    operations.push({ type: 'read', path });
    if (!files.has(path)) throw new Error(`Missing cached file: ${path}`);
    return files.get(path);
  };
  const globals = {
    config: { runsInApp: inApp, runsInWidget: !inApp },
    FileManager: { local: () => {
      operations.push({ type: 'storage' });
      if (failStorage) throw new Error('Storage unavailable');
      return {
      joinPath: posix.join, documentsDirectory: () => '/documents',
      fileExists: (path) => directories.has(path) || files.has(path),
      createDirectory: addDirectory, readString: read,
      writeString: (path, text) => {
        if (failWrite && path.endsWith('/src/feature.js')) throw new Error('Disk write failed');
        files.set(path, text);
      },
      move: (from, to) => {
        if (files.has(to) || directories.has(to)) throw new Error('An item with the same name already exists');
        if (failPromotion && to === activePath) {
          files.delete(to); // Interrupted replacement: previous pointer must recover.
          throw new Error('Pointer replacement interrupted');
        }
        files.set(to, read(from)); files.delete(from);
      },
      remove: (path) => {
        operations.push({ type: 'remove', path });
        if (failReset && path === cacheDir) throw new Error('Could not clear source');
        for (const key of [...files.keys()]) if (key === path || key.startsWith(path + '/')) files.delete(key);
        for (const key of [...directories]) if (key === path || key.startsWith(path + '/')) directories.delete(key);
      },
    }; } },
    Request: class {
      constructor(url) { this.url = url; this.response = { statusCode: 200 }; }
      loadString = async () => {
        requests.push(this.url);
        if (offline) throw new Error('Offline fixture');
        const url = new URL(this.url);
        if (url.pathname === '/package' && this.method === 'GET') return JSON.stringify(packageResponse);
        if (url.pathname === '/drying' && this.method === 'GET') return JSON.stringify(dryingResponse(now));
        if (url.hostname === 'api.github.com') return JSON.stringify({ sha: remoteCommit });
        assert.equal(url.hostname, 'raw.githubusercontent.com');
        const parts = url.pathname.split('/').filter(Boolean);
        revisions.push(parts[2]);
        const path = parts.slice(3).join('/');
        if (path === failRequest) throw new Error('HTTP 404 fixture');
        if (path === 'scriptable/widget-manifest.json') return JSON.stringify(remoteManifest);
        const text = overrides[path] === undefined ? remoteFiles[path] : overrides[path];
        if (text === undefined) throw new Error(`Unexpected request: ${path}`);
        return text;
      };
    },
    ListWidget, Color: class { static white = () => {}; },
    Size: class { constructor(width, height) { this.width = width; this.height = height; } },
    SFSymbol: { named: () => { return { image: {}, applyFont: () => {} }; } },
    Font: { boldSystemFont: () => {}, systemFont: () => {} },
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [now])); }
      static now = () => { return now; };
    },
    console: {
      log: (value) => { logs.push(value); },
      warn: (value) => { logs.push(value); },
      error: (value) => { logs.push(value); },
    },
    Script: { setWidget: (value) => { widget = value; }, complete: () => { completed = true; } },
    ...runtimeGlobals,
  };
  const FeatureAlert = runtimeGlobals.Alert;
  globals.Alert = class {
    actions = [];
    addAction = title => { this.actions.push(title); };
    addDestructiveAction = title => { this.actions.push(title); this.destructive = title; };
    addCancelAction = title => { this.cancelTitle = title; };
    presentSheet = async () => {
      dialogs.push(this);
      if (this.title === 'HomeView') return menuChoice;
      if (this.title === 'Preview widget' || this.title === 'Preview after reset') return previewChoice;
      if (!FeatureAlert) throw new Error('Unexpected feature picker');
      const picker = new FeatureAlert();
      picker.title = this.title;
      picker.message = this.message;
      this.actions.forEach(title => picker.addAction(title));
      picker.addCancelAction(this.cancelTitle);
      return picker.presentSheet();
    };
  };
  const nativeLoader = createModuleLoader({ root: '/', globals, readSource: read });
  globals.importModule = (name) => {
    nativeImports.push(name);
    if (disableNativeImports) throw new Error('Native imports disabled for test');
    return nativeLoader(name);
  };
  await runInNewContext(`(async () => {\n${source}\n})()`, globals);
  assert.ok(completed);
  return { files, requests, revisions, widget, stamp, initialState, logs, nativeImports, dialogs, operations };
};

const assertCached = (result) => {
  assert.deepEqual(result.widget.texts, ['Cached source']);
  assert.deepEqual(JSON.parse(result.files.get(activePath)), result.initialState);
};

test('manual app run downloads a pinned module tree and promotes it after rendering', async () => {
  const result = await run({ inApp: true });
  assert.equal(result.requests.length, 5);
  assert.ok(result.revisions.every((revision) => revision === newCommit));
  const state = JSON.parse(result.files.get(activePath));
  assert.equal(state.commit, newCommit);
  assert.equal(state.checkedAt, now);
  assert.deepEqual(JSON.parse(result.files.get(previousPath)), result.initialState);
  assert.deepEqual(result.widget.texts, ['Fresh source']);
  assert.equal(result.widget.previewed, true);
});

test('background widget keeps fresh cache without requesting GitHub', async () => {
  const result = await run();
  assert.equal(result.requests.length, 0);
  assert.equal(result.logs.length, 0);
  assertCached(result);
});

test('background widget checks again at 24 hours; an unchanged commit only needs metadata', async () => {
  const updated = await run({ age: 24 * hour });
  assert.deepEqual(updated.widget.texts, ['Fresh source']);
  const unchanged = await run({ age: 24 * hour, remoteCommit: oldCommit });
  assert.equal(unchanged.requests.length, 1);
  assert.equal(JSON.parse(unchanged.files.get(activePath)).checkedAt, now);
  assert.deepEqual(unchanged.widget.texts, ['Cached source']);
});

test('offline manual refresh preserves working source and successful-check timestamp', async () => {
  assertCached(await run({ inApp: true, offline: true }));
});

test('partial module download or disk write never replaces the working release', async () => {
  assertCached(await run({ inApp: true, failRequest: 'src/feature.js' }));
  assertCached(await run({ inApp: true, failWrite: true }));
});

test('bad syntax, missing render and render failures leave the working release active', async () => {
  for (const code of ['module.exports.render = (', 'await Promise.resolve(); module.exports = {};', 'module.exports = {};',
    'module.exports.render = async () => { throw new Error("Broken"); };']) {
    assertCached(await run({ inApp: true, overrides: { 'src/app.js': code } }));
  }
});

test('invalid calendar and invalid GitHub commit responses preserve the working release', async () => {
  assertCached(await run({ inApp: true, overrides: { 'data/calendar.json': '{"schema_version":2}' } }));
  assertCached(await run({ inApp: true, remoteCommit: '../../untrusted' }));
});

test('unsafe manifest paths and undeclared/dynamic imports are rejected', async () => {
  for (const path of ['../escape.js', 'src/../escape.js', 'https://example.com/a.js']) {
    assertCached(await run({ inApp: true, remoteManifest: { ...manifest, files: [...manifest.files, path] } }));
  }
  for (const code of [
    'const x = importModule("../../escape"); module.exports = {};',
    'const name = "./feature.js"; const x = importModule(name); module.exports = {};',
  ]) assertCached(await run({ inApp: true, overrides: { 'src/app.js': code } }));
});

test('interrupted active-pointer replacement recovers the previous source on the next offline run', async () => {
  for (const remoteCommit of [newCommit, oldCommit]) {
    const failed = await run({ inApp: true, failPromotion: true, remoteCommit });
    assert.deepEqual(failed.widget.texts, ['Cached source']);
    assert.ok(failed.files.has(previousPath));
    const recovered = await run({ sharedFiles: failed.files, offline: true });
    assert.deepEqual(recovered.widget.texts, ['Cached source']);
  }
});

test('legacy single-file caches remain usable offline and survive a successful migration', async () => {
  const offline = await run({ mode: 'legacy', offline: true });
  assert.deepEqual(offline.widget.texts, ['Cached source']);
  const migrated = await run({ mode: 'legacy' });
  assert.deepEqual(migrated.widget.texts, ['Fresh source']);
  assert.equal(migrated.files.get(`${cacheDir}/bin-widget.js`), oldCode);
});

test('first run offline supplies an actionable download fallback', async () => {
  const { widget } = await run({ mode: 'empty', offline: true });
  assert.deepEqual(widget.texts, ['Bins', 'Download failed\nRun in Scriptable online']);
});

test('an early storage exception produces a visible startup fallback instead of escaping', async () => {
  const result = await run({ mode: 'empty', failStorage: true });
  assert.deepEqual(result.widget.texts, ['Bins', 'Startup failed\nRun in Scriptable for details']);
  assert.ok(result.logs.some((line) => line.includes('Storage unavailable')));
  assert.equal(result.requests.length, 0);
});

test('the actual module graph renders Calendar + trains through Bootstrap', async () => {
  const realManifest = JSON.parse(readFileSync(resolve(__dirname, '../scriptable/widget-manifest.json'), 'utf8'));
  const remoteFiles = Object.fromEntries(realManifest.files.map((path) => [
    path, readFileSync(resolve(__dirname, '..', path), 'utf8'),
  ]));
  const result = await run({ mode: 'empty', remoteManifest: realManifest, remoteFiles, disableNativeImports: true,
    runtimeGlobals: { args: { widgetParameter: 'calendar-trains' } },
  });
  assert.ok(result.widget.texts.includes('Train updates'));
  assert.ok(result.widget.texts.includes('Select calendar in app'));
  assert.ok(!result.widget.texts.includes('Food + paper'));
  assert.ok(!result.widget.texts.some((text) => text.startsWith('Update:')));
  assert.equal(result.nativeImports.length, 0);
});

test('shared source dependencies evaluate once in the same context without native imports', async () => {
  const result = await run({ mode: 'empty', disableNativeImports: true, overrides: {
    'src/app.js': `
      const first = importModule('./feature.js');
      const second = importModule('./feature');
      module.exports.render = async () => new ListWidget(
        first === second && globalThis.fixtureModuleLoads === 1 ? 'One shared context' : 'Duplicate evaluation');`,
    'src/feature.js': 'globalThis.fixtureModuleLoads = (globalThis.fixtureModuleLoads || 0) + 1; module.exports = {};',
  } });
  assert.deepEqual(result.widget.texts, ['One shared context']);
  assert.equal(result.nativeImports.length, 0);
});

test('two widget instances choose different views from the same downloaded release', async () => {
  const realManifest = JSON.parse(readFileSync(resolve(__dirname, '../scriptable/widget-manifest.json'), 'utf8'));
  const remoteFiles = Object.fromEntries(realManifest.files.map((path) => [
    path, readFileSync(resolve(__dirname, '..', path), 'utf8'),
  ]));
  const first = await run({ mode: 'empty', inApp: true, remoteManifest: realManifest, remoteFiles,
    disableNativeImports: true, runtimeGlobals: { args: { widgetParameter: 'household' } },
  });
  assert.ok(first.widget.texts.includes('Drying advice'));
  assert.ok(!first.widget.texts.includes('Train updates'));
  assert.ok(!first.widget.texts.includes('Select calendar in app'));
  const activeState = first.files.get(activePath);
  const second = await run({ sharedFiles: first.files, disableNativeImports: true,
    runtimeGlobals: { args: { widgetParameter: 'calendar-trains' } },
  });
  assert.deepEqual(second.widget.texts, ['Select calendar in app', 'Train updates', 'resume at 06:00']);
  assert.equal(second.requests.length, 0);
  assert.equal(second.nativeImports.length, 0);
  assert.equal(second.files.get(activePath), activeState);
  const third = await run({ sharedFiles: second.files, disableNativeImports: true,
    runtimeGlobals: { args: { widgetParameter: 'household' } },
  });
  assert.ok(third.widget.texts.includes('Drying advice'));
  assert.equal(third.requests.length, 2);
  assert.ok(third.requests[0].endsWith('/package'));
  assert.equal(third.logs.length, 0);
});

test('retired parameters render setup from the new release instead of rolling back to old source', async () => {
  const realManifest = JSON.parse(readFileSync(resolve(__dirname, '../scriptable/widget-manifest.json'), 'utf8'));
  assert.ok(!realManifest.files.some((path) => path.includes('combined')));
  const remoteFiles = Object.fromEntries(realManifest.files.map((path) => [
    path, readFileSync(resolve(__dirname, '..', path), 'utf8'),
  ]));
  const updated = await run({ inApp: true, remoteManifest: realManifest, remoteFiles, disableNativeImports: true,
    runtimeGlobals: { args: { widgetParameter: 'household' } },
  });
  const activeState = updated.files.get(activePath);
  const offline = await run({ sharedFiles: updated.files, offline: true, disableNativeImports: true,
    runtimeGlobals: { args: { widgetParameter: 'combined' } },
  });
  assert.equal(offline.widget.texts[0], 'Set widget view');
  assert.ok(!offline.widget.texts.includes('Cached source'));
  assert.equal(offline.files.get(activePath), activeState);
  assert.equal(offline.requests.length, 0);
  assert.equal(offline.logs.length, 0);
});

test('calendar reselection prompts once while cached and candidate source both render', async () => {
  const realManifest = JSON.parse(readFileSync(resolve(__dirname, '../scriptable/widget-manifest.json'), 'utf8'));
  const remoteFiles = Object.fromEntries(realManifest.files.map((path) => [
    path, readFileSync(resolve(__dirname, '..', path), 'utf8'),
  ]));
  const calendars = [{ identifier: 'example-first', title: 'Example first' },
    { identifier: 'example-second', title: 'Example second' }];
  let prompts = 0;
  let selection = 0;
  const queries = [];
  const options = { inApp: true, menuChoice: 1, remoteManifest: realManifest, remoteFiles, disableNativeImports: true,
    runtimeGlobals: {
      args: { widgetParameter: 'calendar-trains' },
      Calendar: { forEvents: async () => { return calendars; } },
      CalendarEvent: { between: async (from, through, selected) => { queries.push(selected[0].identifier); return []; } },
      Alert: class {
        addAction = () => {};
        addCancelAction = () => {};
        presentSheet = async () => { prompts++; return selection; };
      },
    },
  };
  const first = await run({ ...options, mode: 'empty', remoteCommit: oldCommit });
  assert.equal(prompts, 1);
  selection = 1;
  const updated = await run({ ...options, sharedFiles: first.files });
  assert.equal(prompts, 2); // One additional picker, shared by both source releases.
  assert.deepEqual(queries, ['example-first', 'example-second', 'example-second']);
  assert.equal(JSON.parse(updated.files.get(activePath)).commit, newCommit);
  assert.equal(JSON.parse(updated.files.get('/documents/homeview-calendar-settings.json')).calendarId, 'example-second');
  assert.ok(updated.widget.texts.includes('No events within 7 days'));
});

test('repeated manual checks replace existing pointers using native non-overwriting moves', async () => {
  const first = await run({ inApp: true });
  const second = await run({ inApp: true, sharedFiles: first.files });
  const third = await run({ inApp: true, sharedFiles: second.files });
  for (const result of [second, third]) {
    assert.equal(result.requests.length, 1);
    assert.ok(!result.logs.some((line) => line.includes('Source update:')));
    assert.equal(JSON.parse(result.files.get(activePath)).commit, newCommit);
    assert.deepEqual(result.widget.texts, ['Fresh source']);
  }
  assert.ok(third.files.has(`${activePath}.backup`));
  assert.ok(third.files.has(`${previousPath}.backup`));
});

test('real Household modules share one package GET across source updates and keep Pi failures inside the feature', async () => {
  const realManifest = JSON.parse(readFileSync(resolve(__dirname, '../scriptable/widget-manifest.json'), 'utf8'));
  const remoteFiles = Object.fromEntries(realManifest.files.map((path) => [path, readFileSync(resolve(__dirname, '..', path), 'utf8')]));
  const options = { inApp: true, remoteManifest: realManifest, remoteFiles, disableNativeImports: true,
    runtimeGlobals: { args: { widgetParameter: 'household' } },
  };
  const first = await run({ ...options, mode: 'empty', remoteCommit: oldCommit,
    packageResponse: { detected: true, updatedAt: '2026-11-30T21:00:00.000Z' } });
  assert.deepEqual(first.widget.texts, ['Package', 'outside!']);
  assert.equal(first.requests.filter((url) => url.endsWith('/package')).length, 1);
  const updated = await run({ ...options, sharedFiles: first.files,
    packageResponse: { detected: false, updatedAt: '2026-11-30T22:00:00.000Z' } });
  assert.ok(updated.widget.texts.includes('Drying advice'));
  assert.equal(updated.requests.filter(url => url.endsWith('/drying')).length, 1);
  assert.ok(!updated.widget.texts.includes('outside!'));
  assert.equal(updated.requests.filter((url) => url.endsWith('/package')).length, 1);
  assert.equal(JSON.parse(updated.files.get(activePath)).commit, newCommit);
  const offline = await run({ sharedFiles: updated.files, offline: true, disableNativeImports: true,
    runtimeGlobals: { args: { widgetParameter: 'household' } } });
  assert.ok(offline.widget.texts.includes('Packages unavailable'));
  assert.ok(offline.widget.texts.includes('Drying unavailable'));
  assert.ok(!offline.widget.texts.includes('outside!'));
  assert.equal(JSON.parse(offline.files.get(activePath)).commit, newCommit);
  assert.equal(offline.logs.length, 0);
});

test('a malformed primary pointer can recover its backup without a network request', async () => {
  const first = await run();
  first.files.set(`${activePath}.backup`, first.files.get(activePath));
  first.files.set(activePath, '{broken');
  const recovered = await run({ sharedFiles: first.files, offline: true });
  assert.deepEqual(recovered.widget.texts, ['Cached source']);
  assert.equal(recovered.requests.length, 0);
});

test('the app menu precedes source loading and a cancelled menu or preview does not touch storage or network', async () => {
  for (const options of [{ menuChoice: -1 }, { menuChoice: 0, previewChoice: -1 }, { menuChoice: 2, previewChoice: -1 }]) {
    const result = await run({ inApp: true, ...options });
    assert.equal(result.widget, undefined);
    assert.equal(result.requests.length, 0);
    assert.deepEqual(result.operations, []);
    assert.deepEqual(JSON.parse(result.files.get(activePath)), result.initialState);
    assert.deepEqual(result.dialogs[0].actions, ['Run widget', 'Choose calendar', 'Clear source cache and re-download']);
    assert.equal(result.dialogs[0].destructive, 'Clear source cache and re-download');
  }
});

test('background runs never show management menus or honor a simulated reset selection', async () => {
  const result = await run({ menuChoice: 2 });
  assertCached(result);
  assert.deepEqual(result.dialogs, []);
  assert.ok(!result.operations.some(operation => operation.type === 'remove' && operation.path === cacheDir));
});

test('reset bypasses broken old source, removes all source/rollback files and re-downloads an unchanged revision', async () => {
  const seeded = await run();
  const oldState = JSON.parse(seeded.files.get(activePath));
  const oldEntry = `${cacheDir}/releases/${oldState.directory}/src/app.js`;
  seeded.files.set(oldEntry, 'throw new Error("Old source must not execute"); module.exports = {};');
  seeded.files.set(`${cacheDir}/releases/unused/stray.js`, 'unused branch source');
  seeded.files.set(`${cacheDir}/bin-widget.js`, 'legacy source');
  seeded.files.set(`${activePath}.backup`, JSON.stringify(oldState));
  seeded.files.set(previousPath, JSON.stringify(oldState));
  seeded.files.set(`${previousPath}.backup`, JSON.stringify(oldState));
  const privateFiles = new Map([
    ['/documents/homeview-calendar-settings.json', '{"schema_version":1,"calendarId":"example-calendar"}'],
    ['/documents/homeview-trains-settings.json', '{"schema_version":2,"routes":[{"origin":"AAA","destination":"BBB"}]}'],
    ['/documents/homeview-trains-cache.json', '{"synthetic":"private cache content"}'],
  ]);
  for (const [path, text] of privateFiles) seeded.files.set(path, text);
  const reset = await run({ inApp: true, menuChoice: 2, previewChoice: 1,
    sharedFiles: seeded.files, remoteCommit: oldCommit });
  assert.equal(reset.requests.length, 5);
  assert.deepEqual(reset.widget.texts, ['Fresh source']);
  assert.ok(!reset.operations.some(operation => operation.type === 'read' && operation.path === oldEntry));
  assert.equal(reset.files.has(oldEntry), false);
  assert.equal(reset.files.has(`${cacheDir}/releases/unused/stray.js`), false);
  assert.equal(reset.files.has(`${cacheDir}/bin-widget.js`), false);
  for (const path of [previousPath, `${previousPath}.backup`, `${activePath}.backup`]) assert.equal(reset.files.has(path), false);
  for (const [path, text] of privateFiles) assert.equal(reset.files.get(path), text);
  const fresh = JSON.parse(reset.files.get(activePath));
  assert.equal(fresh.commit, oldCommit);
  assert.notEqual(fresh.directory, oldState.directory);
  assert.ok(!reset.logs.some(line => line.includes('Cached source')));
});

test('explicit reset offline removes old fallback source and shows a download error, preserving private settings', async () => {
  const seeded = await run();
  const settings = '/documents/homeview-calendar-settings.json';
  seeded.files.set(settings, 'private selection');
  const result = await run({ inApp: true, menuChoice: 2, offline: true, sharedFiles: seeded.files });
  assert.equal(result.files.has(activePath), false);
  assert.ok(![...result.files.keys()].some(path => path.startsWith(`${cacheDir}/`)));
  assert.equal(result.files.get(settings), 'private selection');
  assert.ok(result.widget.texts.some(text => text.includes('Download failed')));
});

test('a failed reset stops before source downloads or pointer writes', async () => {
  const result = await run({ inApp: true, menuChoice: 2, failReset: true });
  assert.equal(result.requests.length, 0);
  assert.deepEqual(JSON.parse(result.files.get(activePath)), result.initialState);
  assert.ok(result.widget.texts.some(text => text.includes('Startup failed')));
});

test('manual previews explicitly choose either view without saving a default or opening calendar selection', async () => {
  const realManifest = JSON.parse(readFileSync(resolve(__dirname, '../scriptable/widget-manifest.json'), 'utf8'));
  const remoteFiles = Object.fromEntries(realManifest.files.map(path => [path, readFileSync(resolve(__dirname, '..', path), 'utf8')]));
  for (const previewChoice of [0, 1]) {
    const result = await run({ inApp: true, mode: 'empty', remoteManifest: realManifest, remoteFiles, previewChoice });
    assert.deepEqual(result.dialogs.map(dialog => dialog.title), ['HomeView', 'Preview widget']);
    assert.ok(result.widget.texts.includes(previewChoice === 0 ? 'Train updates' : 'Drying advice'));
    assert.ok(![...result.files.keys()].some(path => /settings\.json$/.test(path)));
  }
});

test('Choose calendar works without a widget parameter and never invokes the other feature providers', async () => {
  const realManifest = JSON.parse(readFileSync(resolve(__dirname, '../scriptable/widget-manifest.json'), 'utf8'));
  const remoteFiles = Object.fromEntries(realManifest.files.map(path => [path, readFileSync(resolve(__dirname, '..', path), 'utf8')]));
  let selections = 0;
  const result = await run({ inApp: true, mode: 'empty', menuChoice: 1, remoteManifest: realManifest, remoteFiles,
    runtimeGlobals: {
      Calendar: { forEvents: async () => [{ identifier: 'example-selected', title: 'Example calendar' }] },
      CalendarEvent: { between: async (_from, _through, calendars) => {
        assert.equal(calendars[0].identifier, 'example-selected'); return [];
      } },
      Alert: class {
        addAction = () => {};
        addCancelAction = () => {};
        presentSheet = async () => { selections++; return 0; };
      },
    },
  });
  assert.equal(selections, 1);
  assert.ok(result.widget.texts.includes('No events within 7 days'));
  assert.equal(JSON.parse(result.files.get('/documents/homeview-calendar-settings.json')).calendarId, 'example-selected');
  assert.ok(result.requests.every(url => ['api.github.com', 'raw.githubusercontent.com'].includes(new URL(url).hostname)));
});

test('old source lacking calendar setup is not rendered by the new Choose calendar action', async () => {
  const result = await run({ inApp: true, menuChoice: 1, overrides: {
    'src/app.js': 'module.exports.render = async () => { throw new Error("Old render must not run"); }; module.exports.configureCalendar = async () => new ListWidget("Calendar configured");',
  } });
  assert.deepEqual(result.widget.texts, ['Calendar configured']);
  assert.ok(!result.logs.some(line => line.includes('Old render must not run')));
});

// HomeView - replace this installed loader manually; source updates through GitHub.
// This module-aware loader replaces older single-file bootstraps once.
// The train route is a private Widget Parameter. Bin settings live in src/.
const OWNER = "robbutcher2001";
const REPO = "homeview-widgets";
const REF = "main";
const DAY_MS = 24 * 60 * 60 * 1000;
let fm, cacheDir, releasesDir, activePath, previousPath;

const reportFailure = (label, error) => {
  console.warn(`${label}: ${error}`);
};

const initializeCache = () => {
  fm = FileManager.local();
  cacheDir = fm.joinPath(fm.documentsDirectory(), "homeview-bin-widget-cache");
  releasesDir = fm.joinPath(cacheDir, "releases");
  activePath = fm.joinPath(cacheDir, "active-source.json");
  previousPath = fm.joinPath(cacheDir, "previous-source.json");
  if (!fm.fileExists(releasesDir)) fm.createDirectory(releasesDir, true);
};

const appRunOptions = async () => {
  if (!config.runsInApp) return {};
  const menu = new Alert();
  menu.title = "HomeView";
  menu.message = "Run a preview, choose a calendar or reset downloaded source. Reset affects both widgets and removes offline backups. Calendar and train settings are kept. Internet is required to download again.";
  menu.addAction("Run widget");
  menu.addAction("Choose calendar");
  menu.addDestructiveAction("Clear source cache and re-download");
  menu.addCancelAction("Cancel");
  const choice = await menu.presentSheet();
  if (![0, 1, 2].includes(choice)) return null;
  if (choice === 1) return { action: "choose-calendar" };

  const action = choice === 2 ? "reset" : "run";
  const supplied = typeof args !== "undefined" &&
    [args.widgetParameter, args.shortcutParameter].some(value => value !== undefined && value !== null && value !== "");
  if (supplied) return { action };
  const preview = new Alert();
  preview.title = choice === 2 ? "Preview after reset" : "Preview widget";
  preview.message = "Choose a view for this preview only. Your Home Screen widget parameters stay unchanged.";
  preview.addAction("Calendar + trains");
  preview.addAction("Household");
  preview.addCancelAction("Cancel");
  const view = await preview.presentSheet();
  if (![0, 1].includes(view)) return null;
  return { action, previewParameter: view === 0 ? "calendar-trains" : "household" };
};

const readPointer = (path) => {
  try {
    const state = JSON.parse(fm.readString(path));
    if (!state || !/^[a-f0-9]{40}$/.test(state.commit) ||
        typeof state.directory !== "string" ||
        !/^[a-f0-9]{40}-[0-9]+-[a-z0-9]+$/.test(state.directory) ||
        !state.directory.startsWith(`${state.commit}-`) ||
        !Number.isFinite(state.checkedAt) || state.checkedAt < 0) return null;
    return state;
  } catch (_) { return null; }
};

const readState = (path) => {
  return readPointer(path) || readPointer(`${path}.backup`);
};

const writeState = (path, state) => {
  const temporary = `${path}.tmp-${Math.random().toString(36).slice(2)}`;
  const backup = `${path}.backup`;
  try {
    fm.writeString(temporary, JSON.stringify(state));
    // Native moves on the device reject existing destinations. Retain a recovery
    // pointer and move only into vacant paths, after the candidate has rendered.
    if (fm.fileExists(path)) {
      if (readPointer(path)) {
        if (fm.fileExists(backup)) fm.remove(backup);
        fm.move(path, backup);
      } else fm.remove(path); // Preserve an existing valid backup of a broken pointer.
    }
    fm.move(temporary, path);
  } catch (error) {
    if (!fm.fileExists(path) && fm.fileExists(backup)) {
      try { fm.move(backup, path); }
      catch (_) { /* readState can recover from the backup on the next run. */ }
    }
    throw error;
  } finally {
    if (fm.fileExists(temporary)) fm.remove(temporary);
  }
};

const validateManifest = (text) => {
  const manifest = JSON.parse(text);
  if (!manifest || manifest.schema_version !== 1 || manifest.entry !== "src/app.js" ||
      Object.keys(manifest).some((key) => !["schema_version", "entry", "files"].includes(key)) ||
      !Array.isArray(manifest.files) || manifest.files.length < 2 || manifest.files.length > 64 ||
      manifest.files.some((path) => typeof path !== "string" ||
        !/^(src\/([A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.js|data\/calendar\.json)$/.test(path)) ||
      new Set(manifest.files.map((path) => path.toLowerCase())).size !== manifest.files.length ||
      !manifest.files.includes(manifest.entry) || !manifest.files.includes("data/calendar.json")) {
    throw new Error("Unsupported widget source manifest");
  }
  return manifest;
};

const validateCalendar = (text) => {
  const json = JSON.parse(text);
  if (!json || json.schema_version !== 1 ||
      typeof json.valid_from !== "string" || typeof json.valid_through !== "string" ||
      !json.coloured_dates || Array.isArray(json.coloured_dates) ||
      typeof json.coloured_dates !== "object" || Object.keys(json.coloured_dates).length === 0 ||
      Object.values(json.coloured_dates).some((value) => value !== "green" && value !== "blue")) {
    throw new Error("Downloaded JSON has an unsupported calendar schema");
  }
  return json;
};

const resolveSource = (parent, name, manifest) => {
  if (typeof name !== "string" || !name.startsWith(".")) throw new Error(`Non-relative module import: ${parent}`);
  const parts = parent.split("/").slice(0, -1);
  for (const part of name.split("/")) {
    if (part === ".") continue;
    if (part === "..") {
      if (!parts.length) throw new Error(`Module import escapes release: ${parent}`);
      parts.pop();
    } else parts.push(part);
  }
  let dependency = parts.join("/");
  if (!dependency.endsWith(".js")) dependency += ".js";
  if (!dependency.startsWith("src/") || !manifest.files.includes(dependency)) {
    throw new Error(`Undeclared module import in ${parent}: ${name}`);
  }
  return dependency;
};

const validateSource = (path, text, manifest) => {
  if (!text || text.length > 200000 || !text.includes("module.exports")) {
    throw new Error(`Invalid Scriptable module: ${path}`);
  }
  // Require literal relative imports into the declared source tree. This is a
  // dependency/path check, not a security sandbox for code from the trusted repo.
  const calls = text.match(/\bimportModule\s*\(/g) || [];
  const imports = [...text.matchAll(/\bimportModule\s*\(\s*["']([^"']+)["']\s*\)/g)];
  if (calls.length !== imports.length) throw new Error(`Non-literal module import: ${path}`);
  for (const match of imports) resolveSource(path, match[1], manifest);
};

const releaseLoaders = new Map();

const sourceLoader = (directory, manifest) => {
  if (releaseLoaders.has(directory)) return releaseLoaders.get(directory);
  const modules = new Map();
  const load = (path) => {
    if (!path.startsWith("src/") || !manifest.files.includes(path)) throw new Error("Undeclared source module");
    if (modules.has(path)) return modules.get(path).exports;
    const source = fm.readString(fm.joinPath(directory, path));
    validateSource(path, source, manifest);
    const module = { exports: {}, filename: fm.joinPath(directory, path) };
    modules.set(path, module);
    try {
      // Run unmodified trusted source in this JavaScript context. The injected
      // import function resolves relative paths and evaluates each module once.
      // No bundling, generated artifact or native recursive import is needed.
      const execute = new Function("module", "exports", "importModule", `"use strict";\n${source}\n//# sourceURL=homeview/${path}`);
      execute(module, module.exports, (name) => load(resolveSource(path, name, manifest)));
    } catch (error) {
      modules.delete(path);
      throw error;
    }
    return module.exports;
  };
  releaseLoaders.set(directory, load);
  return load;
};

const downloadText = async (url, githubApi = false) => {
  const req = new Request(`${url}?t=${Date.now()}`);
  req.timeoutInterval = 10;
  if (githubApi) req.headers = { Accept: "application/vnd.github+json" };
  const body = await req.loadString();
  if (req.response && req.response.statusCode !== 200) throw new Error(`HTTP ${req.response.statusCode}`);
  return body;
};

const resolveCommit = async () => {
  // Public repository metadata needs no token. Pin all raw requests to one commit.
  const metadata = JSON.parse(await downloadText(
    `https://api.github.com/repos/${OWNER}/${REPO}/commits/${encodeURIComponent(REF)}`, true));
  if (!metadata || !/^[a-f0-9]{40}$/.test(metadata.sha)) throw new Error("Invalid GitHub commit response");
  return metadata.sha;
};

const renderRelease = async (state, options) => {
  const directory = fm.joinPath(releasesDir, state.directory);
  const manifest = validateManifest(fm.readString(fm.joinPath(directory, "widget-manifest.json")));
  for (const path of manifest.files) {
    const contents = fm.readString(fm.joinPath(directory, path));
    if (path.endsWith(".js")) validateSource(path, contents, manifest);
  }
  const schedule = validateCalendar(fm.readString(fm.joinPath(directory, "data/calendar.json")));
  const remote = sourceLoader(directory, manifest)(manifest.entry);
  if (typeof remote.render !== "function") throw new Error("Widget module has no render export");
  const render = options.action === "choose-calendar" ? remote.configureCalendar : remote.render;
  if (typeof render !== "function") throw new Error("Update source to use calendar setup");
  const widget = await render({ schedule, ...options });
  if (!widget || typeof widget.addText !== "function") throw new Error("Renderer did not return a widget");
  return widget;
};

const stageRelease = async (commit) => {
  const base = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${commit}`;
  const manifestText = await downloadText(`${base}/scriptable/widget-manifest.json`);
  const manifest = validateManifest(manifestText);
  // Nothing is written until every request has completed and basic checks pass.
  const downloads = await Promise.all(manifest.files.map((path) => downloadText(`${base}/${path}`)));
  if (downloads.reduce((size, text) => size + text.length, 0) > 1000000) throw new Error("Widget source is too large");
  for (let index = 0; index < manifest.files.length; index++) {
    const path = manifest.files[index];
    if (path.endsWith(".js")) validateSource(path, downloads[index], manifest);
    else validateCalendar(downloads[index]);
  }
  const state = {
    commit,
    directory: `${commit}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    checkedAt: Date.now(),
  };
  const directory = fm.joinPath(releasesDir, state.directory);
  try {
    fm.createDirectory(directory, true);
    for (let index = 0; index < manifest.files.length; index++) {
      const path = fm.joinPath(directory, manifest.files[index]);
      fm.createDirectory(path.slice(0, path.lastIndexOf("/")), true);
      fm.writeString(path, downloads[index]);
    }
    fm.writeString(fm.joinPath(directory, "widget-manifest.json"), manifestText);
    return state;
  } catch (error) {
    if (fm.fileExists(directory)) fm.remove(directory);
    throw error;
  }
};

const legacyWidget = async () => {
  // Keep old single-file caches as a migration/offline fallback, without overwriting them.
  const schedulePath = fm.joinPath(cacheDir, "calendar.json");
  const schedule = validateCalendar(fm.readString(schedulePath));
  for (const name of ["bin-widget.js", "bin-widget-previous.js"]) {
    try {
      const remote = importModule(fm.joinPath(cacheDir, name));
      const widget = await remote.render({ schedule });
      if (widget && typeof widget.addText === "function") return widget;
    } catch (error) { console.warn(`Legacy renderer unavailable: ${error}`); }
  }
  return null;
};

const fallbackWidget = (message = "Download failed\nRun in Scriptable online") => {
  const widget = new ListWidget();
  widget.backgroundColor = new Color("#192536");
  widget.setPadding(0, 12, 0, 12);
  widget.addSpacer();
  const title = widget.addText("Bins");
  title.font = Font.boldSystemFont(22);
  title.textColor = Color.white();
  title.centerAlignText();
  const status = widget.addText(message);
  status.font = Font.systemFont(12);
  status.textColor = new Color("#FFCA72");
  status.centerAlignText();
  widget.addSpacer();
  widget.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000);
  return widget;
};

const runBootstrap = async () => {
  const options = await appRunOptions();
  if (!options) { Script.complete(); return; }
  initializeCache();
  if (options.action === "reset") {
    // This installed Bootstrap is outside the cache. No downloaded module has
    // loaded in this run, so this run cannot restore pointers to old source.
    if (fm.fileExists(cacheDir)) fm.remove(cacheDir);
    releaseLoaders.clear();
    initializeCache();
  }
  const active = readState(activePath);
  const previous = readState(previousPath);
  let cached = null;
  for (const state of [active, previous]) {
    if (!state) continue;
    try {
      cached = { state, widget: await renderRelease(state, options) };
      break;
    } catch (error) { reportFailure("Cached source", error); }
  }
  let widget = cached && cached.widget;
  const due = config.runsInApp || !active || !cached || cached.state !== active ||
    active.checkedAt > Date.now() || Date.now() - active.checkedAt >= DAY_MS;
  if (due) {
    let candidate = null;
    try {
      const commit = await resolveCommit();
      if (cached && cached.state.commit === commit) {
        // Same immutable revision: no need to download unchanged modules again.
        writeState(previousPath, cached.state);
        writeState(activePath, { ...cached.state, checkedAt: Date.now() });
      } else {
        candidate = await stageRelease(commit);
        const rendered = await renderRelease(candidate, options);
        // Preserve a working release pointer before attempting to promote the candidate.
        if (cached) writeState(previousPath, cached.state);
        writeState(activePath, candidate);
        widget = rendered;
      }
    } catch (error) {
      reportFailure("Source update", error);
      // Remove only this unaccepted candidate; never remove active/previous releases.
      try {
        const saved = readState(activePath);
        if (candidate && (!saved || saved.directory !== candidate.directory)) {
          const directory = fm.joinPath(releasesDir, candidate.directory);
          if (fm.fileExists(directory)) fm.remove(directory);
        }
      } catch (cleanupError) { console.warn(`Candidate cleanup failed: ${cleanupError}`); }
    }
  }
  if (!widget && options.action !== "choose-calendar") {
    try { widget = await legacyWidget(); }
    catch (error) { reportFailure("Legacy cache", error); }
  }
  if (!widget) widget = fallbackWidget();
  Script.setWidget(widget);
  if (!config.runsInWidget) await widget.presentSmall();
  Script.complete();
};

try {
  await runBootstrap();
} catch (error) {
  reportFailure("Bootstrap", error);
  const widget = fallbackWidget("Startup failed\nRun in Scriptable for details");
  Script.setWidget(widget);
  if (!config.runsInWidget) await widget.presentSmall();
  Script.complete();
}

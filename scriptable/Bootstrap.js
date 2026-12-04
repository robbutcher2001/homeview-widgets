// HomeView - install this bootstrap once, then update source through GitHub.
// This module-aware loader replaces older single-file bootstraps once.
// Leave Widget Parameter empty. Friday collection/Thursday reminders live in src/.
const OWNER = "robbutcher2001";
const REPO = "homeview-widgets";
const REF = "main";
const DAY_MS = 24 * 60 * 60 * 1000;
const fm = FileManager.local();
const cacheDir = fm.joinPath(fm.documentsDirectory(), "homeview-bin-widget-cache");
const releasesDir = fm.joinPath(cacheDir, "releases");
const activePath = fm.joinPath(cacheDir, "active-source.json");
const previousPath = fm.joinPath(cacheDir, "previous-source.json");
if (!fm.fileExists(releasesDir)) fm.createDirectory(releasesDir, true);

function readState(path) {
  try {
    const state = JSON.parse(fm.readString(path));
    if (!state || !/^[a-f0-9]{40}$/.test(state.commit) ||
        typeof state.directory !== "string" ||
        !/^[a-f0-9]{40}-[0-9]+-[a-z0-9]+$/.test(state.directory) ||
        !state.directory.startsWith(`${state.commit}-`) ||
        !Number.isFinite(state.checkedAt) || state.checkedAt < 0) return null;
    return state;
  } catch (_) { return null; }
}

function writeState(path, state) {
  const temporary = `${path}.tmp-${Math.random().toString(36).slice(2)}`;
  try {
    fm.writeString(temporary, JSON.stringify(state));
    // A single pointer moves only after a whole release has rendered successfully.
    fm.move(temporary, path);
  } finally {
    if (fm.fileExists(temporary)) fm.remove(temporary);
  }
}

function validateManifest(text) {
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
}

function validateCalendar(text) {
  const json = JSON.parse(text);
  if (!json || json.schema_version !== 1 ||
      typeof json.valid_from !== "string" || typeof json.valid_through !== "string" ||
      !json.coloured_dates || Array.isArray(json.coloured_dates) ||
      typeof json.coloured_dates !== "object" || Object.keys(json.coloured_dates).length === 0 ||
      Object.values(json.coloured_dates).some((value) => value !== "green" && value !== "blue")) {
    throw new Error("Downloaded JSON has an unsupported calendar schema");
  }
  return json;
}

function validateSource(path, text, manifest) {
  if (!text || text.length > 200000 || !text.includes("module.exports")) {
    throw new Error(`Invalid Scriptable module: ${path}`);
  }
  // Require literal relative imports into the declared source tree. This is a
  // dependency/path check, not a security sandbox for code from the trusted repo.
  const calls = text.match(/\bimportModule\s*\(/g) || [];
  const imports = [...text.matchAll(/\bimportModule\s*\(\s*["']([^"']+)["']\s*\)/g)];
  if (calls.length !== imports.length) throw new Error(`Non-literal module import: ${path}`);
  for (const match of imports) {
    if (!match[1].startsWith(".")) throw new Error(`Non-relative module import: ${path}`);
    const parts = path.split("/").slice(0, -1);
    for (const part of match[1].split("/")) {
      if (part === ".") continue;
      if (part === "..") {
        if (!parts.length) throw new Error(`Module import escapes release: ${path}`);
        parts.pop();
      }
      else parts.push(part);
    }
    let dependency = parts.join("/");
    if (!dependency.endsWith(".js")) dependency += ".js";
    if (!dependency.startsWith("src/") || !manifest.files.includes(dependency)) {
      throw new Error(`Undeclared module import in ${path}: ${match[1]}`);
    }
  }
}

async function downloadText(url, githubApi = false) {
  const req = new Request(`${url}?t=${Date.now()}`);
  req.timeoutInterval = 10;
  if (githubApi) req.headers = { Accept: "application/vnd.github+json" };
  const body = await req.loadString();
  if (req.response && req.response.statusCode !== 200) throw new Error(`HTTP ${req.response.statusCode}`);
  return body;
}

async function resolveCommit() {
  // Public repository metadata needs no token. Pin all raw requests to one commit.
  const metadata = JSON.parse(await downloadText(
    `https://api.github.com/repos/${OWNER}/${REPO}/commits/${encodeURIComponent(REF)}`, true));
  if (!metadata || !/^[a-f0-9]{40}$/.test(metadata.sha)) throw new Error("Invalid GitHub commit response");
  return metadata.sha;
}

async function renderRelease(state) {
  const directory = fm.joinPath(releasesDir, state.directory);
  const manifest = validateManifest(fm.readString(fm.joinPath(directory, "widget-manifest.json")));
  for (const path of manifest.files) {
    const contents = fm.readString(fm.joinPath(directory, path));
    if (path.endsWith(".js")) validateSource(path, contents, manifest);
  }
  const schedule = validateCalendar(fm.readString(fm.joinPath(directory, "data/calendar.json")));
  const remote = importModule(fm.joinPath(directory, manifest.entry));
  if (typeof remote.render !== "function") throw new Error("Widget module has no render export");
  const widget = await remote.render({ schedule });
  if (!widget || typeof widget.addText !== "function") throw new Error("Renderer did not return a widget");
  return widget;
}

async function stageRelease(commit) {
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
}

async function legacyWidget() {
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
}

function fallbackWidget() {
  const widget = new ListWidget();
  widget.backgroundColor = new Color("#192536");
  widget.setPadding(0, 12, 0, 12);
  widget.addSpacer();
  const title = widget.addText("Bins");
  title.font = Font.boldSystemFont(22);
  title.textColor = Color.white();
  title.centerAlignText();
  const status = widget.addText("Download failed\nRun in Scriptable online");
  status.font = Font.systemFont(12);
  status.textColor = new Color("#FFCA72");
  status.centerAlignText();
  widget.addSpacer();
  widget.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000);
  return widget;
}

const active = readState(activePath);
const previous = readState(previousPath);
let cached = null;
for (const state of [active, previous]) {
  if (!state) continue;
  try {
    cached = { state, widget: await renderRelease(state) };
    break;
  } catch (error) { console.warn(`Cached source unavailable: ${error}`); }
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
      const rendered = await renderRelease(candidate);
      // Preserve a working release pointer before attempting to promote the candidate.
      if (cached) writeState(previousPath, cached.state);
      writeState(activePath, candidate);
      widget = rendered;
    }
  } catch (error) {
    console.warn(`GitHub source update failed; using last working cache: ${error}`);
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
if (!widget) {
  try { widget = await legacyWidget(); }
  catch (error) { console.warn(`No legacy cache: ${error}`); }
}
if (!widget) widget = fallbackWidget();
Script.setWidget(widget);
if (!config.runsInWidget) await widget.presentSmall();
Script.complete();

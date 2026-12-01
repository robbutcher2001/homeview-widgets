// HomeView Bin Collections - one-time Scriptable bootstrap.
// Verify the GitHub repository below, then install as a Scriptable script.
// Friday collections and Thursday-night reminders are fixed in the renderer.
// Leave the widget parameter empty.
// Garden waste is included automatically for this subscribing household.

const OWNER = "robbutcher2001";
const REPO = "homeview-widgets";
const REF = "main";

const BASE_URL = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${REF}`;
const DAY_MS = 24 * 60 * 60 * 1000;
const fm = FileManager.local();
const cacheDir = fm.joinPath(fm.documentsDirectory(), "homeview-bin-widget-cache");
if (!fm.fileExists(cacheDir)) fm.createDirectory(cacheDir, true);

const files = {
  code: fm.joinPath(cacheDir, "bin-widget.js"),
  previousCode: fm.joinPath(cacheDir, "bin-widget-previous.js"),
  schedule: fm.joinPath(cacheDir, "calendar.json"),
};

function stampPath(key) { return fm.joinPath(cacheDir, `${key}-checked-at.txt`); }
function due(key, path) {
  // Running in the app is an explicit refresh; background widgets keep daily checks.
  if (config.runsInApp) return true;
  if (!fm.fileExists(path)) return true;
  const stamp = stampPath(key);
  if (!fm.fileExists(stamp)) return true;
  const last = Number(fm.readString(stamp));
  return !Number.isFinite(last) || Date.now() - last >= DAY_MS;
}

async function downloadText(url) {
  const req = new Request(`${url}?t=${Date.now()}`);
  req.timeoutInterval = 10;
  const body = await req.loadString();
  if (req.response && req.response.statusCode !== 200) {
    throw new Error(`HTTP ${req.response.statusCode}`);
  }
  return body;
}

function validateCalendar(text) {
  const json = JSON.parse(text);
  if (json.schema_version !== 1 ||
      typeof json.valid_from !== "string" ||
      typeof json.valid_through !== "string" ||
      typeof json.coloured_dates !== "object" ||
      json.coloured_dates === null ||
      Object.keys(json.coloured_dates).length === 0) {
    throw new Error("Downloaded JSON has an unsupported schema");
  }
  for (const value of Object.values(json.coloured_dates)) {
    if (value !== "green" && value !== "blue") {
      throw new Error("Downloaded JSON includes an invalid collection type");
    }
  }
}

async function updateIfDue(key, path, relativeUrl, validate, keepPrevious) {
  if (!due(key, path)) return;
  try {
    const contents = await downloadText(`${BASE_URL}/${relativeUrl}`);
    validate(contents);
    if (!fm.fileExists(path) || contents !== fm.readString(path)) {
      if (keepPrevious && fm.fileExists(path)) {
        fm.writeString(files.previousCode, fm.readString(path));
      }
      fm.writeString(path, contents);
    }
    fm.writeString(stampPath(key), String(Date.now()));
  } catch (error) {
    console.warn(`GitHub ${key} update failed; using cache if available: ${error}`);
  }
}

function fallbackWidget(message) {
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
}

await updateIfDue(
  "code", files.code, "scriptable/bin-widget.js",
  (text) => { if (!text.includes("module.exports")) throw new Error("Not a Scriptable module"); },
  true
);
await updateIfDue(
  "schedule", files.schedule, "data/calendar.json",
  validateCalendar, false
);

let widget;
try {
  if (!fm.fileExists(files.schedule) || !fm.fileExists(files.code)) {
    throw new Error("Initial GitHub download required");
  }
  const schedule = JSON.parse(fm.readString(files.schedule));
  const input = { schedule };
  try {
    const remote = importModule(files.code);
    widget = await remote.render(input);
  } catch (error) {
    if (!fm.fileExists(files.previousCode)) throw error;
    console.warn(`Latest widget code failed; restoring prior code: ${error}`);
    const remote = importModule(files.previousCode);
    widget = await remote.render(input);
    fm.writeString(files.code, fm.readString(files.previousCode));
    // Try the remote code again next time the widget refreshes.
    if (fm.fileExists(stampPath("code"))) fm.remove(stampPath("code"));
  }
} catch (error) {
  console.error(`Bin widget error: ${error}`);
  widget = fallbackWidget("Check configuration");
}

Script.setWidget(widget);
if (!config.runsInWidget) await widget.presentSmall();
Script.complete();

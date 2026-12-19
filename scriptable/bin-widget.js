// Downloaded from GitHub by Bootstrap.js. No manual installation needed.
// Export one render function so the bootstrap can update the UI independently.

// This household's collection is Friday; bins go out on Thursday night.
const COLLECTION_WEEKDAY = 5;
const STATUS_COLOR = "#9BD09A";
const WARNING_COLOR = "#FFCA72";
const TONIGHT_COLOR = "#FF5C5C";

const text = (stack, value, size, color, bold) => {
  // Scriptable ignores text alignment inside stacks. Centre each row with spacers.
  const row = stack.addStack();
  row.addSpacer();
  const item = row.addText(value);
  item.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  item.textColor = new Color(color);
  item.lineLimit = 2;
  item.minimumScaleFactor = 0.7;
  row.addSpacer();
  return item;
};

const localDateKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const fromDateKey = (key) => {
  const [year, month, day] = key.split("-").map(Number);
  // Noon avoids timezone jumps and UTC off-by-one errors.
  return new Date(year, month - 1, day, 12, 0, 0);
};

const putOutDate = (collectionKey) => {
  const collection = fromDateKey(collectionKey);
  return new Date(collection.getFullYear(), collection.getMonth(), collection.getDate() - 1, 12);
};

const putOutReminder = (today, collectionKey) => {
  const putOut = putOutDate(collectionKey);
  // Compare local calendar-day components, not elapsed hours across DST changes.
  const dayNumber = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  const days = dayNumber(putOut) - dayNumber(today);
  if (days === 0) return "Tonight";
  if (days === 1) return "Tomorrow night";
  return `in ${days} days`;
};

module.exports.render = async ({ schedule }) => {
  const widget = new ListWidget();
  widget.backgroundColor = new Color("#192536");
  widget.setPadding(8, 6, 8, 6);

  widget.addSpacer();
  const content = widget.addStack();
  content.layoutVertically();

  const symbol = SFSymbol.named("trash");
  if (symbol) {
    symbol.applyFont(Font.systemFont(24));
    const iconRow = content.addStack();
    iconRow.addSpacer();
    const icon = iconRow.addImage(symbol.image);
    icon.imageSize = new Size(24, 24);
    icon.tintColor = new Color("#61DCA3");
    iconRow.addSpacer();
    content.addSpacer(4);
  }

  text(content, "Bins", 22, "#FFFFFF", true);
  content.addSpacer(14);

  const now = new Date();
  const today = localDateKey(now);
  const next = Object.keys(schedule.coloured_dates)
    .filter((key) => fromDateKey(key).getDay() === COLLECTION_WEEKDAY &&
      localDateKey(putOutDate(key)) >= today)
    .sort()[0];

  if (!next) {
    text(content, "No dates", 17, WARNING_COLOR, true);
    content.addSpacer(4);
    text(content, "Update calendar", 11, WARNING_COLOR);
  } else {
    const colour = schedule.coloured_dates[next];
    const delayed = schedule.delayed_pickup_period;
    const disrupted = delayed && today <= delayed.through &&
      (today >= delayed.from || (next >= delayed.from && next <= delayed.through));
    const reminder = putOutReminder(now, next);
    const reminderColor = reminder === "Tonight" ? TONIGHT_COLOR : "#FFFFFF";
    // A normal Thursday reminder must not imply a known replacement holiday date.
    text(content, disrupted ? "Holiday delay: check council" : reminder,
      disrupted ? 12 : 17, disrupted ? WARNING_COLOR : reminderColor, true);
    content.addSpacer(10);
    if (colour === "green") {
      text(content, "Refuse + recycling", 12, STATUS_COLOR);
      text(content, "Food + paper", 11, STATUS_COLOR);
    } else {
      text(content, "Food + paper", 12, STATUS_COLOR);
      const breakDates = schedule.garden_waste_break;
      const duringBreak = breakDates && next >= breakDates.start && next < breakDates.resume;
      text(content, duringBreak ? "Garden waste paused" : "+ Garden waste", 11,
        duringBreak ? WARNING_COLOR : STATUS_COLOR);
    }
  }

  widget.addSpacer();
  // Re-render hourly if iOS allows; GitHub downloads are rate-limited to daily.
  widget.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000);
  return widget;
};

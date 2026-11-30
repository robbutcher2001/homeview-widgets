// Downloaded from GitHub by Bootstrap.js. No manual installation needed.
// Export one render function so the bootstrap can update the UI independently.

// This household's collection is Friday; bins go out on Thursday night.
const COLLECTION_WEEKDAY = 5;

function text(stack, value, size, color, bold) {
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
}

function localDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function fromDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  // Noon avoids timezone jumps and UTC off-by-one errors.
  return new Date(year, month - 1, day, 12, 0, 0);
}

function putOutReminder(today, collectionKey) {
  const collection = fromDateKey(collectionKey);
  const putOut = new Date(collection.getFullYear(), collection.getMonth(), collection.getDate() - 1, 12);
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1, 12);
  const putOutKey = localDateKey(putOut);
  if (putOutKey === localDateKey(today)) return "Put out tonight";
  if (putOutKey === localDateKey(tomorrow)) return "Put out tomorrow night";
  return "Put out Thu night";
}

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
  content.addSpacer(7);

  const now = new Date();
  const today = localDateKey(now);
  const next = Object.keys(schedule.coloured_dates)
    .filter((key) => key >= today && fromDateKey(key).getDay() === COLLECTION_WEEKDAY)
    .sort()[0];

  if (!next) {
    text(content, "No dates", 17, "#FFCA72", true);
    content.addSpacer(4);
    text(content, "Update calendar", 11, "#D1DBE6");
  } else {
    const colour = schedule.coloured_dates[next];
    const date = fromDateKey(next);
    const monthName = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][date.getMonth()];
    const delayed = schedule.delayed_pickup_period;
    const disrupted = delayed && today <= delayed.through &&
      (today >= delayed.from || (next >= delayed.from && next <= delayed.through));
    text(content, `${disrupted ? "Nominal " : ""}Fri ${date.getDate()} ${monthName}`, 17, "#FFFFFF", true);
    content.addSpacer(3);
    // A normal Thursday reminder must not imply a known replacement holiday date.
    text(content, disrupted ? "Holiday delay: check council" : putOutReminder(now, next),
      disrupted ? 9 : 11, disrupted ? "#FFCA72" : "#D1DBE6");
    content.addSpacer(5);
    if (colour === "green") {
      text(content, "Refuse + recycling", 12, "#9BD09A");
      text(content, "Food + paper", 11, "#D1DBE6");
    } else {
      text(content, "Food + paper", 12, "#8EBFFF");
      const breakDates = schedule.garden_waste_break;
      const duringBreak = breakDates && next >= breakDates.start && next < breakDates.resume;
      text(content, duringBreak ? "Garden waste paused" : "+ Garden waste", 11,
        duringBreak ? "#FFCA72" : "#D1DBE6");
    }
  }

  widget.addSpacer();
  // Re-render hourly if iOS allows; GitHub downloads are rate-limited to daily.
  widget.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000);
  return widget;
};

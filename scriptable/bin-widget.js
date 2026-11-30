// Downloaded from GitHub by Bootstrap.js. No manual installation needed.
// Export one render function so the bootstrap can update the UI independently.

function text(stack, value, size, color, bold) {
  const item = stack.addText(value);
  item.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  item.textColor = new Color(color);
  item.centerAlignText();
  item.lineLimit = 2;
  item.minimumScaleFactor = 0.7;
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

function dayFromWidgetParameter(parameter) {
  const [day] = String(parameter || "").trim().toLowerCase().split(/[,\s]+/);
  const days = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5 };
  return days[day.slice(0, 3)];
}

module.exports.render = async ({ schedule, widgetParameter }) => {
  const widget = new ListWidget();
  widget.backgroundColor = new Color("#192536");
  widget.setPadding(8, 6, 8, 6);

  widget.addSpacer();
  const outer = widget.addStack();
  outer.addSpacer();
  const content = outer.addStack();
  content.layoutVertically();
  content.centerAlignContent();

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

  const weekday = dayFromWidgetParameter(widgetParameter);
  if (!weekday) {
    text(content, "Set day", 17, "#FFCA72", true);
    content.addSpacer(4);
    text(content, "Widget parameter:\nMon / Tue / Wed / Thu / Fri", 10, "#D1DBE6");
  } else {
    const today = localDateKey(new Date());
    const next = Object.keys(schedule.coloured_dates)
      .filter((key) => key >= today && fromDateKey(key).getDay() === weekday)
      .sort()[0];

    if (!next) {
      text(content, "No dates", 17, "#FFCA72", true);
      content.addSpacer(4);
      text(content, "Update calendar", 11, "#D1DBE6");
    } else {
      const colour = schedule.coloured_dates[next];
      const date = fromDateKey(next);
      const dayName = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][date.getDay()];
      const monthName = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][date.getMonth()];
      text(content, `${dayName} ${date.getDate()} ${monthName}`, 17, "#FFFFFF", true);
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
      const delayed = schedule.delayed_pickup_period;
      if (delayed && next >= delayed.from && next <= delayed.through) {
        content.addSpacer(4);
        text(content, "Holiday delay: check council", 9, "#FFCA72");
      }
    }
  }

  outer.addSpacer();
  widget.addSpacer();
  // Re-render hourly if iOS allows; GitHub downloads are rate-limited to daily.
  widget.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000);
  return widget;
};

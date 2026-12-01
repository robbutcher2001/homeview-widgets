// Render repository code with minimal Scriptable mocks; no iPhone layout simulation.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(resolve(__dirname, '../scriptable/bin-widget.js'), 'utf8');
const calendar = JSON.parse(readFileSync(resolve(__dirname, '../data/calendar.json'), 'utf8'));

async function render(today, widgetParameter, schedule = calendar, hasSymbol = true) {
  const texts = [];
  const images = [];
  class Stack {
    addStack() { return new Stack(); }
    addSpacer() {}
    layoutVertically() {}
    centerAlignContent() {}
    setPadding() {}
    addText(value) {
      texts.push(value);
      return { centerAlignText() {} };
    }
    addImage(image) {
      const item = { image };
      images.push(item);
      return item;
    }
  }
  const context = {
    module: { exports: {} },
    ListWidget: Stack,
    Color: class { constructor(hex) { this.hex = hex; } },
    Size: class { constructor(width, height) { Object.assign(this, { width, height }); } },
    Font: { systemFont() {}, boldSystemFont() {} },
    SFSymbol: { named: (name) => hasSymbol ? { image: name, applyFont() {} } : null },
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [...today, 12])); }
    },
  };
  runInNewContext(source, context);
  await context.module.exports.render({ schedule, widgetParameter });
  return { texts, images };
}

test('Thursday-night reminder and garden waste need no widget parameter or Friday date', async () => {
  const { texts } = await render([2027, 0, 18]);
  assert.ok(!texts.some((value) => /Fri|Nominal/.test(value)));
  assert.ok(texts.includes('in 3 days'));
  assert.ok(texts.includes('+ Garden waste'));
  assert.ok(texts.includes('Food + paper'));
});

test('green week retains its service list without claiming garden is due', async () => {
  const { texts } = await render([2027, 0, 11]);
  assert.ok(texts.includes('Refuse + recycling'));
  assert.ok(!texts.some((text) => text.includes('Garden')));
});

test('annual suspension is shown as paused rather than due', async () => {
  const { texts } = await render([2027, 0, 7]);
  assert.ok(texts.includes('Garden waste paused'));
  assert.ok(!texts.includes('+ Garden waste'));
});

test('break includes its start and excludes its resume date', async () => {
  const schedule = { ...calendar, garden_waste_break: { start: '2027-01-08', resume: '2027-01-22' } };
  assert.ok((await render([2027, 0, 7], undefined, schedule)).texts.includes('Garden waste paused'));
  assert.ok((await render([2027, 0, 21], undefined, schedule)).texts.includes('+ Garden waste'));
});

test('legacy weekday parameters cannot override Friday', async () => {
  const expected = (await render([2027, 0, 18])).texts;
  for (const parameter of ['', 'Mon', 'Thu,garden', 'Fri', 'invalid']) {
    assert.deepEqual((await render([2027, 0, 18], parameter)).texts, expected);
  }
});

test('Thursday says tonight and Friday advances to the next put-out week', async () => {
  const thursday = await render([2026, 11, 3]);
  assert.ok(thursday.texts.includes('Refuse + recycling'));
  assert.ok(thursday.texts.includes('Tonight'));
  for (const day of [4, 5]) {
    const { texts } = await render([2026, 11, day]);
    assert.ok(!texts.includes('Refuse + recycling'));
    assert.ok(texts.includes('+ Garden waste'));
    assert.ok(texts.includes(`in ${10 - day} days`));
  }
});

test('countdown uses lowercase in from Friday to Tuesday before tomorrow and tonight', async () => {
  for (const [day, reminder] of [
    [4, 'in 6 days'], [5, 'in 5 days'], [6, 'in 4 days'],
    [7, 'in 3 days'], [8, 'in 2 days'], [9, 'Tomorrow night'], [10, 'Tonight'],
  ]) {
    assert.ok((await render([2026, 11, day])).texts.includes(reminder), `December ${day}`);
  }
});

test('countdown counts local calendar days across daylight-saving transitions', async () => {
  for (const [today, reminder] of [
    [[2027, 2, 26], 'in 6 days'],
    [[2027, 2, 28], 'in 4 days'],
    [[2027, 9, 29], 'in 6 days'],
    [[2027, 9, 31], 'in 4 days'],
  ]) {
    assert.ok((await render(today)).texts.includes(reminder), `${today}: ${reminder}`);
  }
});

test('bin selection still uses Friday colour when Thursday has a different pattern', async () => {
  const schedule = { ...calendar, coloured_dates: { ...calendar.coloured_dates, '2027-01-21': 'green' } };
  const { texts } = await render([2027, 0, 21], undefined, schedule);
  assert.ok(texts.includes('Tonight'));
  assert.ok(texts.includes('+ Garden waste'));
  assert.ok(!texts.includes('Refuse + recycling'));
});

test('Wednesday says tomorrow night and Thursday says tonight across month boundaries', async () => {
  for (const [today, reminder] of [
    [[2026, 11, 2], 'Tomorrow night'],
    [[2026, 11, 3], 'Tonight'],
    [[2027, 5, 30], 'Tomorrow night'],
    [[2027, 6, 1], 'Tonight'],
  ]) {
    const { texts } = await render(today);
    assert.ok(texts.includes(reminder), `${today}: ${reminder}`);
  }
});

test('relative reminder is tied to the selected Friday, not just today\'s weekday', async () => {
  const schedule = {
    ...calendar,
    coloured_dates: { ...calendar.coloured_dates },
    schedule_exceptions: {
      ...calendar.schedule_exceptions,
      no_collection: [...calendar.schedule_exceptions.no_collection, '2026-12-04'],
    },
  };
  delete schedule.coloured_dates['2026-12-04'];
  for (const day of [2, 3]) {
    const { texts } = await render([2026, 11, day], undefined, schedule);
    assert.ok(texts.includes('+ Garden waste'));
    assert.ok(texts.includes(`in ${10 - day} days`));
    assert.ok(!texts.includes('Tonight'));
    assert.ok(!texts.includes('Tomorrow night'));
  }
});

test('holiday warnings take precedence over Wednesday and Thursday reminders', async () => {
  for (const day of [6, 7]) {
    const { texts } = await render([2027, 0, day]);
    assert.ok(texts.includes('Holiday delay: check council'));
    assert.ok(!texts.some((value) => /^(in \d+ days|Tomorrow night|Tonight)$/.test(value)));
  }
});

test('put-out selection crosses month and year boundaries using explicit dates', async () => {
  assert.ok((await render([2027, 0, 30])).texts.includes('+ Garden waste'));
  const newYear = await render([2026, 11, 31]);
  assert.ok(newYear.texts.includes('Garden waste paused'));
  assert.ok(newYear.texts.includes('Holiday delay: check council'));
  assert.ok(!newYear.texts.some((value) => /^in \d+ days$/.test(value)));
});

test('holiday warning remains while disruption is ongoing even if next Friday is later', async () => {
  const { texts } = await render([2027, 0, 9]);
  assert.ok(!texts.some((value) => /Fri|Nominal/.test(value)));
  assert.ok(texts.includes('Holiday delay: check council'));
  assert.ok(!texts.some((value) => /^in \d+ days$/.test(value)));
});

test('calendar exhaustion does not invent another Friday or a put-out reminder', async () => {
  for (const today of [[2027, 10, 26], [2027, 10, 30], [2027, 11, 1]]) {
    const { texts } = await render(today);
    assert.ok(texts.includes('No dates'));
    assert.ok(texts.includes('Update calendar'));
    assert.ok(!texts.some((value) => /^in \d+ days$/.test(value)));
  }
});

test('bin icon is a compact green symbol and missing symbols do not prevent rendering', async () => {
  const { images } = await render([2027, 0, 18]);
  assert.equal(images.length, 1);
  assert.equal(images[0].image, 'trash');
  assert.equal(images[0].imageSize.width, 24);
  assert.equal(images[0].imageSize.height, 24);
  assert.equal(images[0].tintColor.hex, '#61DCA3');
  const withoutIcon = await render([2027, 0, 18], undefined, calendar, false);
  assert.equal(withoutIcon.images.length, 0);
  assert.ok(withoutIcon.texts.includes('Bins'));
});

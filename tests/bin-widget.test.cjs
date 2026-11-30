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

test('garden waste is automatic for every normal weekday in a blue week', async () => {
  for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']) {
    const { texts } = await render([2027, 0, 18], day);
    assert.ok(texts.includes('+ Garden waste'), day);
    assert.ok(texts.includes('Food + paper'), day);
  }
});

test('green week retains its service list without claiming garden is due', async () => {
  const { texts } = await render([2027, 0, 11], 'Mon');
  assert.ok(texts.includes('Refuse + recycling'));
  assert.ok(!texts.some((text) => text.includes('Garden')));
});

test('annual suspension is shown as paused rather than due', async () => {
  const { texts } = await render([2027, 0, 8], 'Fri');
  assert.ok(texts.includes('Garden waste paused'));
  assert.ok(!texts.includes('+ Garden waste'));
});

test('break includes its start and excludes its resume date', async () => {
  const schedule = { ...calendar, garden_waste_break: { start: '2027-01-18', resume: '2027-01-19' } };
  assert.ok((await render([2027, 0, 18], 'Mon', schedule)).texts.includes('Garden waste paused'));
  assert.ok((await render([2027, 0, 19], 'Tue', schedule)).texts.includes('+ Garden waste'));
});

test('weekday parsing accepts existing parameters without a subscription switch', async () => {
  assert.deepEqual((await render([2027, 0, 18], ' Mon,garden ')).texts,
    (await render([2027, 0, 18], 'Mon')).texts);
  assert.ok((await render([2027, 0, 18], '')).texts.includes('Set day'));
});

test('bin icon is a compact green symbol and missing symbols do not prevent rendering', async () => {
  const { images } = await render([2027, 0, 18], 'Mon');
  assert.equal(images.length, 1);
  assert.equal(images[0].image, 'trash');
  assert.equal(images[0].imageSize.width, 24);
  assert.equal(images[0].imageSize.height, 24);
  assert.equal(images[0].tintColor.hex, '#61DCA3');
  const withoutIcon = await render([2027, 0, 18], 'Mon', calendar, false);
  assert.equal(withoutIcon.images.length, 0);
  assert.ok(withoutIcon.texts.includes('Bins'));
});

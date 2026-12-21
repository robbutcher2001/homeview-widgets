const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { createModuleLoader } = require('./module-loader.cjs');
const { dryingResponse } = require('./drying.cjs');
const root = resolve(__dirname, '../..');
const stamp = '2026-12-19T12:00:00.000Z';

const harness = ({ session = {}, body = { detected: true, updatedAt: stamp }, status = 200,
  offline = false, parameter = 'household', endpointOverride, piOverride, dryingBody, dryingStatus = 200, at = '2026-12-04T22:30:00Z' } = {}) => {
  const calls = { requests: [], storage: 0, logs: [], texts: [], images: [] };
  class Stack {
    children = [];
    addStack = () => { const child = new Stack(); this.children.push(child); return child; };
    addSpacer = (size) => { this.children.push({ spacer: size }); };
    layoutVertically = () => {};
    layoutHorizontally = () => {};
    centerAlignContent = () => {};
    setPadding = (...padding) => { this.padding = padding; };
    addText = (value) => {
      const text = { value };
      calls.texts.push(text);
      this.children.push(text);
      return text;
    };
    addImage = (image) => {
      const item = { image };
      calls.images.push(item);
      this.children.push(item);
      return item;
    };
  }
  const readSource = (path) => {
    const source = readFileSync(path, 'utf8');
    if (piOverride && path.endsWith('/shared/config.js')) return source.replace(
      /const PI = Object.freeze\(.+\);/, `const PI = Object.freeze(${JSON.stringify(piOverride)});`);
    return endpointOverride && path.endsWith('/packages/provider.js') ?
      source.replace(/const ENDPOINT = .*;/, `const ENDPOINT = ${JSON.stringify(endpointOverride)};`) : source;
  };
  const load = createModuleLoader({ root, readSource, globals: {
    globalThis: session, args: { widgetParameter: parameter }, config: { runsInWidget: true },
    Date: class extends Date { constructor(...args) { super(...(args.length ? args : [at])); } },
    FileManager: { local: () => { calls.storage++; throw new Error('Unexpected storage access'); } },
    Request: class {
      constructor(url) { this.url = url; this.response = { statusCode: url.endsWith('/drying') ? dryingStatus : status }; }
      loadString = async () => {
        calls.requests.push(this);
        if (offline) throw new Error(`Private request failed: ${this.url}`);
        if (this.url.endsWith('/drying')) return JSON.stringify(dryingBody ?? dryingResponse(at));
        return typeof body === 'string' ? body : JSON.stringify(body);
      };
    },
    Calendar: { forEvents: () => { throw new Error('Unexpected calendar access'); } },
    Alert: class { constructor() { throw new Error('Unexpected picker'); } },
    ListWidget: Stack, Font: { systemFont: (size) => size, boldSystemFont: (size) => size },
    Color: class { constructor(hex) { this.hex = hex; } },
    Size: class { constructor(width, height) { this.width = width; this.height = height; } },
    SFSymbol: { named: (name) => ({ image: name, applyFont: () => {} }) },
    console: { warn: (value) => calls.logs.push(value), log: (value) => calls.logs.push(value) },
  } });
  return { calls, session, load, texts: () => calls.texts.map((item) => item.value) };
};

module.exports = { harness };

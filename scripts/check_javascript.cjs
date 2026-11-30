// Parse repository source only. Node is a development tool, not the widget runtime.
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { Script } = require('node:vm');

for (const name of ['Bootstrap.js', 'bin-widget.js']) {
  const filename = resolve(__dirname, '../scriptable', name);
  // Scriptable permits top-level await. An async function supplies that context
  // without executing the source or pretending this is a Node runtime module.
  new Script(`(async function () {\n${readFileSync(filename, 'utf8')}\n})`, { filename });
  console.log(`Syntax OK: scriptable/${name}`);
}

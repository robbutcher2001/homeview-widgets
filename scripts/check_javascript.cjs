// Development-only checks: parse source and verify the hand-maintained manifest.
const { readFileSync, readdirSync } = require('node:fs');
const { resolve, posix } = require('node:path');
const { Script } = require('node:vm');
const assert = require('node:assert/strict');
const root = resolve(__dirname, '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'scriptable/widget-manifest.json'), 'utf8'));
assert.equal(manifest.schema_version, 1);
assert.equal(manifest.entry, 'src/app.js');
assert.deepEqual(Object.keys(manifest).sort(), ['entry', 'files', 'schema_version']);
assert.ok(Array.isArray(manifest.files) && manifest.files.length >= 2 && manifest.files.length <= 64);
assert.equal(new Set(manifest.files.map((path) => path.toLowerCase())).size, manifest.files.length);
assert.ok(manifest.files.includes(manifest.entry) && manifest.files.includes('data/calendar.json'));
for (const path of manifest.files) {
  assert.match(path, /^(src\/([A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.js|data\/calendar\.json)$/);
}
function sourceFiles(directory) {
  return readdirSync(resolve(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = `${directory}/${entry.name}`;
    return entry.isDirectory() ? sourceFiles(path) : path.endsWith('.js') ? [path] : [];
  });
}
assert.deepEqual(manifest.files.filter((path) => path.endsWith('.js')).sort(), sourceFiles('src').sort(),
  'Every widget source module must be listed in widget-manifest.json');
for (const name of ['scriptable/Bootstrap.js', 'scriptable/bin-widget.js', ...sourceFiles('src')]) {
  const text = readFileSync(resolve(root, name), 'utf8');
  // Only the installed entry script may await at top level. Source modules use
  // synchronous wrappers and export async functions; parse without executing.
  const wrapper = name.startsWith('src/') ? 'function (module, exports, importModule)' : 'async function ()';
  new Script(`(${wrapper} {\n${text}\n})`, { filename: name });
  if (name.startsWith('src/')) {
    assert.ok(text.includes('module.exports'), `Missing Scriptable export: ${name}`);
    const calls = text.match(/\bimportModule\s*\(/g) || [];
    const imports = [...text.matchAll(/\bimportModule\s*\(\s*["']([^"']+)["']\s*\)/g)];
    assert.equal(calls.length, imports.length, `Use literal relative imports: ${name}`);
    for (const match of imports) {
      assert.ok(match[1].startsWith('.'), `Non-relative module import: ${name}`);
      let dependency = posix.normalize(posix.join(posix.dirname(name), match[1]));
      if (!dependency.endsWith('.js')) dependency += '.js';
      assert.ok(manifest.files.includes(dependency) && dependency.startsWith('src/'),
        `Undeclared module import in ${name}: ${match[1]}`);
    }
  }
  console.log(`Syntax OK: ${name}`);
}
console.log('Manifest covers all source modules and their imports');

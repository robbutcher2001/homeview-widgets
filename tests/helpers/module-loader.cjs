// Test-only implementation of Scriptable's relative importModule resolution.
const { readFileSync } = require('node:fs');
const { resolve, dirname, sep } = require('node:path');
const { runInNewContext } = require('node:vm');

const createModuleLoader = ({ root, globals = {}, readSource = (path) => readFileSync(path, 'utf8') }) => {
  const cache = new Map();
  root = resolve(root);
  const load = (name, parent = root) => {
    let path = resolve(parent, name);
    if (!path.endsWith('.js')) path += '.js';
    if (path !== root && !path.startsWith(root === sep ? root : root + sep)) {
      throw new Error(`Module escaped test root: ${path}`);
    }
    if (cache.has(path)) return cache.get(path).exports;
    const module = { exports: {} };
    cache.set(path, module);
    try {
      runInNewContext(readSource(path), {
        ...globals, module, importModule: (dependency) => load(dependency, dirname(path)),
      }, { filename: path });
    } catch (error) {
      cache.delete(path);
      throw error;
    }
    return module.exports;
  };
  return load;
};

module.exports = { createModuleLoader };

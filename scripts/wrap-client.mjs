import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import pkg from '../package.json' with { type: 'json' };

const clientEntry = path.resolve('dist/client/index.js');
const raw = await readFile(clientEntry, 'utf8');
const marker = 'window.__ModuleLoader__.load(';
if (!raw.startsWith(marker)) {
  const wrapped = `window.__ModuleLoader__.load({\n  id: ${JSON.stringify(pkg.name)},\n  factory: (require) => {\n    var module = { exports: {} };\n    var exports = module.exports;\n${raw}\n    return module.exports;\n  }\n});\n`;
  await writeFile(clientEntry, wrapped, 'utf8');
  console.log('Wrapped dist/client/index.js for DSH __ModuleLoader__.');
}

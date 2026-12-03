import { createHash, randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import manifest from '../vendor/ppt-master/manifest.json' with { type: 'json' };

const directory = new URL('../vendor/ppt-master/', import.meta.url);
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

async function prepare(asset) {
  const destination = new URL(asset.filename, directory);
  const existing = await readFile(destination).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (existing && sha256(existing) === asset.sha256) return;

  let contents;
  try {
    const response = await fetch(asset.url, { signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    contents = Buffer.from(await response.arrayBuffer());
  } catch (cause) {
    throw new Error('Unable to download ' + asset.url + ' while packing Craft.', { cause });
  }
  if (sha256(contents) !== asset.sha256) throw new Error('Checksum mismatch for ' + asset.filename);

  const temporary = new URL(asset.filename + '.' + randomUUID() + '.tmp', directory);
  try {
    await writeFile(temporary, contents, { flag: 'wx' });
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
  console.log('Packaged ' + asset.filename);
}

await Promise.all(Object.values(manifest).map(prepare));

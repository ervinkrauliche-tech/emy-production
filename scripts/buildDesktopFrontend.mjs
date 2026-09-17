import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { build } from 'vite';

const dist = resolve(process.cwd(), 'dist');
const assetOrigin = String(process.env.EMY_DESKTOP_ASSET_ORIGIN || 'https://www.useemy.com').replace(/\/+$/, '');
const textExtensions = new Set(['.html', '.js', '.css', '.json', '.webmanifest']);

async function rewriteAssetPaths(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filePath = join(directory, entry.name);
    if (entry.isDirectory()) { await rewriteAssetPaths(filePath); continue; }
    if (!textExtensions.has(extname(entry.name))) continue;
    const source = await readFile(filePath, 'utf8');
    const next = source.replaceAll('/emy/', `${assetOrigin}/emy/`);
    if (next !== source) await writeFile(filePath, next, 'utf8');
  }
}

await build();
await rewriteAssetPaths(dist);
await rm(resolve(dist, 'emy'), { recursive: true, force: true });
for (const filename of ['emy-launcher-512.png', 'emy-play-store-icon-source.png', 'icon-512.png']) {
  await rm(resolve(dist, filename), { force: true });
}

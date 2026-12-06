// Bundle esbuild des pages + versions précompressées (gzip) servies par http-server -g.
import { build } from 'esbuild';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const entries = { app: 'web/src/main.js', chiffres: 'web/src/chiffres.js', embed: 'web/src/embed.js', video: 'web/src/video.js' };
const entryPoints = Object.fromEntries(Object.entries(entries).filter(([, f]) => existsSync(f)));
await build({
  entryPoints, bundle: true, minify: true, format: 'esm', splitting: true, outdir: 'web/build',
  target: ['es2020'], legalComments: 'none', chunkNames: 'chunk-[hash]', logLevel: 'info',
});
for (const f of readdirSync('web/build')) {
  if (!f.endsWith('.js')) continue;
  const p = join('web/build', f);
  writeFileSync(p + '.gz', gzipSync(readFileSync(p), { level: 9 }));
}
for (const f of ['web/styles.css', 'web/data/glaciers.json']) writeFileSync(f + '.gz', gzipSync(readFileSync(f), { level: 9 }));

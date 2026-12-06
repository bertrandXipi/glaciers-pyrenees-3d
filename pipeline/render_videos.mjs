// Rendu local des vidéos verticales 9:16, des images avant/après (carrousel) et de l'image de partage.
// Chrome sans interface (playwright-core, canal « chrome ») + ffmpeg. Aucun service distant.
// Usage : node pipeline/render_videos.mjs [videos|stills|og|all] [--only=aneto,ossoue] [--langs=fr,en] [--fps=30] [--test]
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const WEB = join(ROOT, 'web');
const OUT = join(ROOT, 'media');
const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const what = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'all';
const FPS = +(args.fps || 30);
const TEST = !!args.test;
const LANGS = (args.langs || 'fr').split(',');
const GLACIERS = (args.only || 'aneto,monte-perdido,ossoue,maladeta,oulettes').split(',');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
function serve() {
  return new Promise((ok) => {
    const srv = createServer(async (req, res) => {
      try {
        const p = join(WEB, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        if (!p.startsWith(WEB)) throw new Error('hors racine');
        const body = await readFile(p);
        res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' });
        res.end(body);
      } catch (e) { res.writeHead(404); res.end(); }
    });
    srv.listen(0, '127.0.0.1', () => ok(srv));
  });
}

async function openPage(browser, port, w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console', m.text()); });
  await page.goto(`http://127.0.0.1:${port}/video.html`, { waitUntil: 'load' });
  if (w > h) await page.evaluate(() => document.body.classList.add('landscape'));
  return page;
}

function ffmpeg(out, fps) {
  const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  return p;
}

import { execFileSync } from 'node:child_process';
import { existsSync, renameSync } from 'node:fs';
function duration(f) {
  try { return +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim(); } catch (e) { return 0; }
}
async function renderVideo(browser, port, setup, out, seconds) {
  if (!args.force && existsSync(out) && Math.abs(duration(out) - seconds) < 0.1) { console.log('  = déjà rendu', out); return; }
  for (let essai = 1; essai <= 2; essai++) {
    try { await renderVideoOnce(browser, port, setup, out + '.part.mp4', seconds); renameSync(out + '.part.mp4', out); return; }
    catch (e) { console.error(`  ! échec ${out} (essai ${essai}) : ${e.message}`); }
  }
  throw new Error('rendu impossible : ' + out);
}
async function renderVideoOnce(browser, port, setup, out, seconds) {
  const [w, h] = [1080, 1920];
  const page = await openPage(browser, port, w, h);
  await page.evaluate((s) => window.__setup(s), { ...setup, fps: FPS, seconds });
  const total = Math.round(FPS * seconds);
  const ff = ffmpeg(out, FPS);
  let ffErr = null;
  ff.stdin.on('error', (e) => { ffErr = e; });
  ff.on('exit', (c) => { if (c) ffErr = ffErr || new Error('ffmpeg code ' + c); });
  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    await page.evaluate((k) => window.__frame(k), i);
    if (ffErr) throw ffErr;
    const buf = await page.screenshot({ type: 'jpeg', quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 60 === 0) process.stdout.write(`\r  ${out.split('/').pop()} ${i}/${total} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  await page.close();
  if (ffErr) throw ffErr;
  console.log(`\r  ✓ ${out} (${((Date.now() - t0) / 1000).toFixed(0)} s)        `);
}

async function renderStill(browser, port, setup, out, w, h) {
  const page = await openPage(browser, port, w, h);
  await page.evaluate((s) => window.__setup(s), { ...setup, kind: 'still', fps: 1, seconds: 1 });
  await page.evaluate(() => window.__frame(0));
  await page.screenshot({ path: out, type: out.endsWith('.png') ? 'png' : 'jpeg', ...(out.endsWith('.png') ? {} : { quality: out.includes('/web/media/') ? 80 : 92 }) });
  await page.close();
  console.log('  ✓', out);
}

const srv = await serve();
const port = srv.address().port;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] });
try {
  await mkdir(join(OUT, 'videos'), { recursive: true });
  await mkdir(join(OUT, 'carrousel'), { recursive: true });
  if (what === 'videos' || what === 'all') {
    for (const lang of LANGS) {
      for (const g of GLACIERS) await renderVideo(browser, port, { kind: 'glacier', glacier: g, lang }, join(OUT, 'videos', `${g}_9x16_${lang}.mp4`), TEST ? 3 : 22);
      await renderVideo(browser, port, { kind: 'all', lang }, join(OUT, 'videos', `tous-les-glaciers_9x16_${lang}.mp4`), TEST ? 4 : 30);
    }
  }
  if (what === 'stills' || what === 'all') {
    for (const lang of LANGS) {
      for (const g of GLACIERS) {
        await renderStill(browser, port, { glacier: g, lang, year: 2024, yearB: 1850, split: 0.5 }, join(OUT, 'carrousel', `${g}_avant-apres_1850-2024_${lang}.jpg`), 1080, 1350);
        for (const y of [1850, 1984, 2024, 2034]) await renderStill(browser, port, { glacier: g, lang, year: y, ghost: y > 1850 }, join(OUT, 'carrousel', `${g}_${y}_${lang}.jpg`), 1080, 1350);
        await renderStill(browser, port, { glacier: g, lang, year: 2024, mode: 1 }, join(OUT, 'carrousel', `${g}_epaisseur-perdue_2024_${lang}.jpg`), 1080, 1350);
      }
    }
  }
  if (what === 'thumbs' || what === 'all') {
    // vignettes sans texte pour le module presse (web/media/)
    await mkdir(join(WEB, 'media'), { recursive: true });
    for (const g of GLACIERS) for (const y of [1850, 1984, 2024, 2034]) {
      await renderStill(browser, port, { glacier: g, lang: 'fr', year: y, ghost: y > 1850, clean: true }, join(WEB, 'media', `${g}_${y}.jpg`), 800, 600);
    }
  }
  if (what === 'og' || what === 'all') {
    await renderStill(browser, port, { glacier: 'aneto', lang: 'fr', year: 2024, yearB: 1850, split: 0.5 }, join(WEB, 'og.png'), 1200, 630);
  }
} finally {
  await browser.close();
  srv.close();
}

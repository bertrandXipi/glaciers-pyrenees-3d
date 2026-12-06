// Tests de la page web (Chrome sans interface) et des fonctions de calcul.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { serve } from '../scripts/static-server.mjs';
import { interp, statusAt, lossSince1850, extinctionYear } from '../web/src/data.js';

const cat = JSON.parse(readFileSync(new URL('../data/glaciers.json', import.meta.url)));
let browser, server;
before(async () => {
  server = await serve(new URL('../web', import.meta.url).pathname);
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
});
after(async () => { await browser?.close(); server?.srv.close(); });

test('interpolation des séries publiées', () => {
  const an = cat.glaciers.aneto;
  assert.equal(interp(an, 1981, 'engage'), 135.7);
  assert.equal(interp(an, 2022, 'engage'), 48.1);
  const mid = interp(an, 2021, 'engage');
  assert.ok(mid < 52 && mid > 48.1);
  assert.equal(interp(an, 2030, 'rcp45'), 6);
  assert.equal(interp(an, 2030, 'engage'), 12);
  assert.equal(statusAt(an, 2011, 'engage').kind, 'mesure');
  assert.equal(statusAt(an, 1990, 'engage').kind, 'interp');
  assert.ok(Math.abs(lossSince1850(cat.glaciers.ossoue, 2024, 'engage') - (1 - 22 / 112.6)) < 1e-9);
  assert.equal(extinctionYear(cat.glaciers['monte-perdido'], 'engage'), 2034);
});

async function open(path, viewport = { width: 1280, height: 800 }) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(server.url + path);
  return { page, errors };
}

test('page 3D : chargement, clavier, langues', async () => {
  const { page, errors } = await open('/index.html?g=aneto&y=2024');
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  assert.equal(await page.textContent('#year-out'), '2024');
  assert.match(await page.textContent('#s-area'), /34/);
  // clavier : flèche droite = +1 an
  await page.focus('#view');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.textContent('#year-out'), '2025');
  // touche 3 = Ossoue
  await page.keyboard.press('3');
  await page.waitForFunction(() => document.querySelector('#g-name').textContent.includes('Ossoue'));
  // curseur temporel
  await page.fill('#year', '1850');
  await page.dispatchEvent('#year', 'input');
  assert.match(await page.textContent('#s-area'), /113/);
  // langue
  await page.click('[data-lang="en"]');
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
  assert.match(await page.textContent('h1'), /last glaciers/);
  // accessibilité de base : chaque bouton a un nom, la toile a un libellé
  const unnamed = await page.$$eval('button', (bs) => bs.filter((b) => !(b.getAttribute('aria-label') || b.textContent.trim())).length);
  assert.equal(unnamed, 0);
  assert.match(await page.getAttribute('#view', 'aria-label'), /Ossoue/);
  // la 3D a bien dessiné quelque chose
  const ok = await page.evaluate(() => !!window.__app?.terrain?.mesh);
  assert.ok(ok);
  assert.deepEqual(errors, []);
  await page.close();
});

test('modes avant/après et épaisseur perdue', async () => {
  const { page, errors } = await open('/index.html?g=monte-perdido&y=2024');
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  await page.click('#compare');
  assert.equal(await page.isVisible('#split'), true);
  await page.click('#mode-loss');
  assert.equal(await page.getAttribute('#mode-loss', 'aria-pressed'), 'true');
  assert.match(page.url(), /mode=loss|g=monte-perdido/);
  assert.deepEqual(errors, []);
  await page.close();
});

test('mobile : pas de défilement horizontal', async () => {
  const { page, errors } = await open('/index.html?g=aneto', { width: 375, height: 760 });
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(over <= 0, `débordement horizontal ${over}px`);
  assert.deepEqual(errors, []);
  await page.close();
});

test('module presse et pages statiques', async () => {
  const { page, errors } = await open('/embed.html?g=ossoue&lang=es');
  await page.waitForFunction(() => document.querySelector('#area').textContent !== '—');
  assert.equal(await page.getAttribute('html', 'lang'), 'es');
  await page.fill('#y', '1850');
  await page.dispatchEvent('#y', 'input');
  assert.match(await page.textContent('#area'), /113/);
  for (const p of ['/chiffres.html', '/chiffres.en.html', '/sources.html', '/presse.html']) {
    await page.goto(server.url + p);
    assert.ok((await page.textContent('h1')).length > 5, p);
  }
  assert.deepEqual(errors.filter((e) => !/404/.test(e)), []);
  await page.close();
});

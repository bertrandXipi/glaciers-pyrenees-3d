// Capture rapide d'une page : node scripts/shot.mjs <url> <sortie.png> [largeur] [hauteur] [attente ms]
import { chromium } from 'playwright-core';
const [url, out, w = 1440, h = 900, wait = 2500] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(+wait);
await page.screenshot({ path: out });
console.log(logs.join('\n') || 'console vide');
await browser.close();

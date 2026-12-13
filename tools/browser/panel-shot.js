// Vérifie l'interface du panel GCFI (localhost:4310)
const { chromium } = require('playwright-core');
const path = require('path');
const OUT = path.join(__dirname, 'gcfi');
require('fs').mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('PAGE: ' + e.message));

  await page.goto('http://localhost:4310/login', { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(OUT, '01-login.png') });

  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(2500);
  console.log('url après login:', page.url());
  await page.screenshot({ path: path.join(OUT, '02-dashboard.png'), fullPage: true });

  for (const [view, file] of [['vente', '03-vente'], ['tickets', '04-tickets'], ['routeurs', '05-routeurs'], ['reversements', '06-reversements']]) {
    await page.locator('.nav-item[data-view="' + view + '"]').click();
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(OUT, file + '.png'), fullPage: true });
    console.log(view, 'ok');
  }

  // Vente réelle depuis l'interface
  await page.locator('.nav-item[data-view="vente"]').click();
  await page.waitForTimeout(1500);
  await page.locator('#msisdn').fill('+236 72 45 11 80');
  await page.locator('[data-pay="orange"]').click();
  await page.waitForTimeout(2000);
  const code = await page.locator('#ticket-out .mono').innerText();
  console.log('code ticket affiché:', code);
  await page.screenshot({ path: path.join(OUT, '07-vente-apres.png'), fullPage: true });

  console.log('erreurs console:', errors.length ? errors.join('\n') : '(aucune)');
  await browser.close();
})();

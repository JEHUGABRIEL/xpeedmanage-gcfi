// Parcourt le panel XpeedManage après connexion : liens du menu, captures, erreurs.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const EMAIL = 'jehubin@gmail.com';
const PASSWORD = 'Password123*/';
const OUT = path.join(__dirname, 'panel');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);

  const failed = [];
  const consoleErrors = [];
  page.on('requestfailed', (r) => failed.push(r.method() + ' ' + r.url() + ' ' + (r.failure() || {}).errorText));
  page.on('response', (r) => { if (r.status() >= 500) failed.push('HTTP ' + r.status() + ' ' + r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });

  await page.goto('https://xpeedmanage.com/gestionspeed/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.locator('input[type="email"]').first().fill(EMAIL);
  await page.locator('input[type="password"]').first().fill(PASSWORD);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(5000);

  console.log('URL panel:', page.url());

  // Liens de la barre latérale
  const links = await page.evaluate(() => {
    const seen = new Map();
    document.querySelectorAll('nav a[href], aside a[href], a[href*="/gestionspeed/"]').forEach((a) => {
      const label = (a.innerText || '').trim().replace(/\s+/g, ' ');
      if (a.href.includes('/gestionspeed') && !seen.has(a.href) && label) seen.set(a.href, label);
    });
    return [...seen.entries()].map(([href, label]) => ({ href, label }));
  });
  console.log('liens trouves:', links.length);
  fs.writeFileSync(path.join(OUT, 'links.json'), JSON.stringify(links, null, 2));

  const results = [];
  let i = 0;
  for (const l of links) {
    i++;
    const name = String(i).padStart(2, '0');
    try {
      await page.goto(l.href, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(2500);
      const text = await page.evaluate(() => document.body ? document.body.innerText.slice(0, 3000) : '');
      const file = path.join(OUT, name + '.png');
      await page.screenshot({ path: file, fullPage: false });
      results.push({ label: l.label, href: l.href, text });
      console.log(name, l.label, '->', page.url());
    } catch (e) {
      results.push({ label: l.label, href: l.href, error: e.message.split('\n')[0] });
      console.log(name, l.label, 'ERREUR', e.message.split('\n')[0]);
    }
  }

  fs.writeFileSync(path.join(OUT, 'texts.json'), JSON.stringify(results, null, 2));
  console.log('--- erreurs console ---');
  console.log([...new Set(consoleErrors)].slice(0, 10).join('\n') || '(aucune)');
  console.log('--- requetes en echec ---');
  console.log([...new Set(failed)].slice(0, 10).join('\n') || '(aucune)');

  await browser.close();
})();

// Teste le changement de pays (devise) et la page de paiement de l'abonnement.
const { chromium } = require('playwright-core');
const path = require('path');
const OUT = path.join(__dirname, 'panel');

const EMAIL = 'jehubin@gmail.com';
const PASSWORD = 'Password123*/';
const BASE = 'https://xpeedmanage.com/gestionspeed/gcfi-telecom-1';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(25000);

  await page.goto('https://xpeedmanage.com/gestionspeed/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.locator('input[type="email"]').first().fill(EMAIL);
  await page.locator('input[type="password"]').first().fill(PASSWORD);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(5000);

  // 1. Modifier le pays de l'utilisateur
  await page.goto(BASE + '/users', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  await page.getByRole('link', { name: 'Modifier', exact: true }).first().click();
  await page.waitForTimeout(3000);

  const formFields = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.fi-fo-field-wrp').forEach((w) => {
      const label = (w.querySelector('label')?.innerText || '').replace(/\s+/g, ' ').trim();
      const input = w.querySelector('input, select, textarea');
      const opts = input && input.tagName === 'SELECT' ? [...input.options].map((o) => o.text.trim()).filter(Boolean) : null;
      if (label) out.push({ label, tag: input?.tagName, opts: opts ? opts.slice(0, 5) : null });
    });
    return out;
  });
  console.log('=== Formulaire utilisateur ===');
  formFields.forEach((f) => console.log(' -', f.label, f.opts ? '-> ' + f.opts.join(' | ') : ''));

  // Le pays est un widget Choices : on ouvre et on choisit la Centrafrique
  const labels = await page.evaluate(() => [...document.querySelectorAll('.fi-fo-field-wrp label')].map((l) => l.innerText.trim()));
  const idx = labels.findIndex((l) => /pays/i.test(l));
  console.log('index du champ pays:', idx);

  const inners = page.locator('.choices__inner');
  if (idx >= 0 && (await inners.count()) > idx) {
    await inners.nth(idx).click();
    await page.waitForTimeout(800);
    const opt = page.locator('.choices__list--dropdown .choices__item', { hasText: /Centrafricaine/i }).first();
    if (await opt.count()) {
      await opt.click();
      await page.waitForTimeout(800);
      console.log('pays choisi');
    } else {
      console.log('option Centrafrique introuvable');
    }
    await page.getByRole('button', { name: /Enregistrer|Sauvegarder/i }).first().click();
    await page.waitForTimeout(4000);
    console.log('succès:', await page.evaluate(() => document.querySelector('.fi-no-notification')?.innerText.trim() || 'aucune notification'));
  }
  await page.screenshot({ path: path.join(OUT, 'flow4-user-country.png'), fullPage: true });

  // 2. Devise affichée sur le tableau de bord
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3500);
  const dash = await page.evaluate(() => document.body.innerText);
  const currency = (dash.match(/\b(XOF|XAF|XOF|EUR|USD)\b/g) || []).slice(0, 5);
  console.log('\n=== devise affichée ===', JSON.stringify(currency));
  await page.screenshot({ path: path.join(OUT, 'flow4-dashboard-after.png'), fullPage: true });

  // 3. Page de paiement de l'abonnement
  await page.goto(BASE + '/settings', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const pay = page.getByRole('link', { name: /Payer mon abonnement/i }).first();
  if (await pay.count()) {
    await pay.click();
    await page.waitForTimeout(4000);
    const txt = await page.evaluate(() => document.body.innerText);
    console.log('\n=== page abonnement ===');
    console.log(txt.slice(0, 1500).replace(/\n{2,}/g, '\n'));
    await page.screenshot({ path: path.join(OUT, 'flow4-subscription.png'), fullPage: true });
  }

  await browser.close();
})();

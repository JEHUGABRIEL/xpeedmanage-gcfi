// Page de paiement de l'abonnement.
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

  await page.goto(BASE + '/settings', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);

  const el = page.getByText('Payer mon abonnement', { exact: true }).first();
  console.log('bouton trouvé:', await el.count());
  await el.click();
  await page.waitForTimeout(5000);
  console.log('URL:', page.url());
  const txt = await page.evaluate(() => document.body.innerText);
  console.log('\n=== page abonnement ===');
  console.log(txt.replace(/\n{2,}/g, '\n').slice(0, 2000));
  await page.screenshot({ path: path.join(OUT, 'flow5-subscription.png'), fullPage: true });

  await browser.close();
})();

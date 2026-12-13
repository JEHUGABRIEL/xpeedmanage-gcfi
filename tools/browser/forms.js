// Ouvre les formulaires de création et relève les champs proposés.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'panel');

const EMAIL = 'jehubin@gmail.com';
const PASSWORD = 'Password123*/';
const BASE = 'https://xpeedmanage.com/gestionspeed/gcfi-telecom-1';

async function dumpForm(page, name) {
  await page.waitForTimeout(2500);
  const data = await page.evaluate(() => {
    const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const fields = [];
    document.querySelectorAll('.fi-fo-field-wrp, form .fi-fo-field-wrp').forEach((w) => {
      const label = clean(w.querySelector('label')?.innerText);
      const input = w.querySelector('input, select, textarea');
      const opts = input && input.tagName === 'SELECT'
        ? [...input.options].map((o) => clean(o.text)).filter(Boolean)
        : null;
      if (label || input) fields.push({ label, type: input ? input.tagName + (input.type ? ':' + input.type : '') : null, options: opts });
    });
    return {
      title: clean(document.querySelector('h1')?.innerText),
      fields,
      tabs: [...document.querySelectorAll('.fi-tabs-item, [role="tab"]')].map((t) => clean(t.innerText)).filter(Boolean),
      buttons: [...document.querySelectorAll('button')].map((b) => clean(b.innerText)).filter(Boolean).slice(0, 20),
    };
  });
  fs.writeFileSync(path.join(OUT, 'form-' + name + '.json'), JSON.stringify(data, null, 2));
  console.log('\n=== ' + name + ' : ' + data.title + ' ===');
  data.fields.forEach((f) => console.log(' - ' + f.label + ' [' + f.type + ']' + (f.options ? ' -> ' + f.options.join(' | ') : '')));
  if (data.tabs.length) console.log(' onglets : ' + data.tabs.join(' | '));
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);

  await page.goto('https://xpeedmanage.com/gestionspeed/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.locator('input[type="email"]').first().fill(EMAIL);
  await page.locator('input[type="password"]').first().fill(PASSWORD);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(5000);

  const cases = [
    ['routers', '/routers', 'Créer'],
    ['ticket-types', '/ticket-types', 'Créer'],
    ['payment', '/payment-provider-configs', 'Ajouter un Provider'],
    ['resellers', '/resellers', 'Nouveau Revendeur'],
  ];

  for (const [name, url, btn] of cases) {
    try {
      await page.goto(BASE + url, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(2000);
      await page.getByRole('link', { name: btn, exact: true }).first().click({ timeout: 8000 })
        .catch(async () => { await page.getByRole('button', { name: btn }).first().click(); });
      await dumpForm(page, name);
      await page.screenshot({ path: path.join(OUT, 'form-' + name + '.png'), fullPage: true });
      await page.goBack();
    } catch (e) {
      console.log('\n=== ' + name + ' ERREUR : ' + e.message.split('\n')[0]);
    }
  }

  // Paramètres : onglet "Paramètres Plateforme"
  try {
    await page.goto(BASE + '/settings', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);
    const tab = page.getByText('Paramètres Plateforme', { exact: true }).first();
    if (await tab.count()) { await tab.click(); await page.waitForTimeout(1500); }
    await dumpForm(page, 'settings-plateforme');
    await page.screenshot({ path: path.join(OUT, 'form-settings.png'), fullPage: true });
  } catch (e) {
    console.log('settings ERREUR', e.message.split('\n')[0]);
  }

  await browser.close();
})();

// Crée un tarif puis tente de générer des tickets : on veut voir les erreurs réelles.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'panel');

const EMAIL = 'jehubin@gmail.com';
const PASSWORD = 'Password123*/';
const BASE = 'https://xpeedmanage.com/gestionspeed/gcfi-telecom-1';

const notify = async (page) => page.evaluate(() => {
  const n = document.querySelector('.fi-no-notification');
  const errs = [...document.querySelectorAll('.fi-fo-field-wrp-error-message')].map((e) => e.innerText.trim());
  return { notification: n ? n.innerText.replace(/\s+/g, ' ').trim() : null, errs };
});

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

  // --- Tarif ---
  await page.goto(BASE + '/ticket-types', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.getByRole('link', { name: 'Créer', exact: true }).first().click();
  await page.waitForTimeout(2000);
  const inputs = page.locator('.fi-fo-field-wrp input');
  await inputs.nth(0).fill('Pass 24 heures');
  await inputs.nth(1).fill('1500');
  await inputs.nth(2).fill('1');
  const sel = page.locator('.fi-fo-field-wrp select').first();
  const opts = await sel.evaluate((s) => [...s.options].map((o) => ({ v: o.value, t: o.text.trim() })));
  console.log('options routeur:', JSON.stringify(opts));
  if (opts.length > 1) await sel.selectOption(opts[opts.length - 1].v);
  await page.getByRole('button', { name: /^Créer$/ }).first().click();
  await page.waitForTimeout(5000);
  console.log('\n=== Création tarif ===');
  console.log(JSON.stringify(await notify(page)));
  console.log('URL:', page.url());
  await page.screenshot({ path: path.join(OUT, 'flow-tarif.png'), fullPage: true });

  // --- Boutons de la page Tickets ---
  await page.goto(BASE + '/tickets', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const actions = await page.evaluate(() =>
    [...document.querySelectorAll('a, button')]
      .map((e) => (e.innerText || '').replace(/\s+/g, ' ').trim())
      .filter((t) => t && t.length < 40)
  );
  console.log('\n=== Actions page Tickets ===');
  console.log([...new Set(actions)].join(' | '));

  const gen = page.getByRole('link', { name: /Générer|Nouveau|Créer/i }).first();
  if (await gen.count()) {
    console.log('clic sur:', await gen.innerText());
    await gen.click();
    await page.waitForTimeout(2500);
    const fields = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('.fi-fo-field-wrp').forEach((w) => {
        const label = (w.querySelector('label')?.innerText || '').replace(/\s+/g, ' ').trim();
        const input = w.querySelector('input, select, textarea');
        const opts = input && input.tagName === 'SELECT' ? [...input.options].map((o) => o.value + '=' + o.text.trim()) : null;
        if (label) out.push({ label, tag: input?.tagName, type: input?.type, opts });
      });
      return out;
    });
    console.log('\n=== Formulaire de génération ===');
    fields.forEach((f) => console.log(' -', f.label, f.opts ? '-> ' + f.opts.join(' | ') : ''));
    await page.screenshot({ path: path.join(OUT, 'flow-generate.png'), fullPage: true });
    fs.writeFileSync(path.join(OUT, 'generate-fields.json'), JSON.stringify(fields, null, 2));
  }

  await browser.close();
})();

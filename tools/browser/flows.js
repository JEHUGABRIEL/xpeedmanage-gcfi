// Teste les parcours : pays/devise, création d'un routeur, création d'un tarif.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'panel');

const EMAIL = 'jehubin@gmail.com';
const PASSWORD = 'Password123*/';
const BASE = 'https://xpeedmanage.com/gestionspeed/gcfi-telecom-1';
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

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

  // --- 1. Onglet Mon Compte ---
  await page.goto(BASE + '/settings', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const accountFields = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.fi-fo-field-wrp').forEach((w) => {
      const label = (w.querySelector('label')?.innerText || '').replace(/\s+/g, ' ').trim();
      const input = w.querySelector('input, select, textarea');
      const opts = input && input.tagName === 'SELECT' ? [...input.options].map((o) => o.text.trim()).filter(Boolean) : null;
      const value = input ? input.value : '';
      if (label) out.push({ label, tag: input ? input.tagName : null, value, opts });
    });
    return out;
  });
  console.log('\n=== Mon Compte ===');
  accountFields.forEach((f) => console.log(' -', f.label, '| valeur:', f.value, f.opts ? '| options: ' + f.opts.join(', ') : ''));
  await page.screenshot({ path: path.join(OUT, 'flow-account.png'), fullPage: true });

  // --- 2. Créer un routeur ---
  try {
    await page.goto(BASE + '/routers', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    await page.getByRole('link', { name: 'Créer', exact: true }).first().click();
    await page.waitForTimeout(2000);
    await page.locator('input[type="text"]').nth(0).fill('GCFI-Test-Bangui');
    await page.locator('input[type="text"]').nth(1).fill('gcfi-test-bangui');
    await page.locator('select').first().selectOption({ label: 'Mikrotik' });
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: /Créer|Enregistrer|Sauvegarder/i }).first().click();
    await page.waitForTimeout(6000);
    const msg = await page.evaluate(() => {
      const n = document.querySelector('.fi-no-notification, [role="status"], .fi-fo-field-wrp-error-message');
      const errs = [...document.querySelectorAll('.fi-fo-field-wrp-error-message')].map((e) => e.innerText.trim());
      return { notification: n ? n.innerText.replace(/\s+/g, ' ').trim() : null, errs };
    });
    console.log('\n=== Création routeur ===');
    console.log(JSON.stringify(msg));
    await page.screenshot({ path: path.join(OUT, 'flow-router-created.png'), fullPage: true });
    console.log('URL:', page.url());
  } catch (e) {
    console.log('\nrouteur ERREUR', e.message.split('\n')[0]);
  }

  // --- 3. État après création ---
  await page.goto(BASE + '/routers', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  console.log('\n=== Liste routeurs ===');
  console.log((await page.evaluate(() => document.body.innerText)).slice(0, 900).replace(/\n{2,}/g, '\n'));
  await page.screenshot({ path: path.join(OUT, 'flow-routers-list.png'), fullPage: true });

  await browser.close();
})();

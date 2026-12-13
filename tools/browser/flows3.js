// Vérifie le sélecteur de routeur et les actions Intégration / VPN du routeur.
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

  // 1. Sélecteur de routeur dans le formulaire de tarif
  await page.goto(BASE + '/ticket-types/create', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  const inner = page.locator('.choices__inner').first();
  if (await inner.count()) {
    await inner.click();
    await page.waitForTimeout(1200);
  }
  const choices = await page.evaluate(() =>
    [...document.querySelectorAll('.choices__list--dropdown .choices__item')].map((e) => e.innerText.trim())
  );
  console.log('=== options du sélecteur routeur (Choices) ===');
  console.log(JSON.stringify(choices, null, 2));
  await page.screenshot({ path: path.join(OUT, 'flow3-tarif-form.png'), fullPage: true });

  if (choices.length) {
    await page.getByRole('option', { name: choices[0] }).first().click().catch(async () => {
      await page.locator('.choices__list--dropdown .choices__item').first().click();
    });
    await page.waitForTimeout(800);
    const inputs2 = page.locator('.fi-fo-field-wrp input');
    await inputs2.nth(0).fill('Pass 24 heures');
    await inputs2.nth(1).fill('1500');
    await inputs2.nth(2).fill('1');
    await page.getByRole('button', { name: /^Créer$/ }).first().click();
    await page.waitForTimeout(5000);
    const res = await page.evaluate(() => ({
      url: location.href,
      notif: document.querySelector('.fi-no-notification')?.innerText.replace(/\s+/g, ' ').trim() || null,
      errs: [...document.querySelectorAll('.fi-fo-field-wrp-error-message')].map((e) => e.innerText.trim()),
    }));
    console.log('=== résultat création tarif ===');
    console.log(JSON.stringify(res));
    await page.screenshot({ path: path.join(OUT, 'flow3-tarif-created.png'), fullPage: true });
  }

  // 2. Page du routeur : actions
  await page.goto(BASE + '/routers', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  await page.getByRole('link', { name: 'GCFI-Test-Bangui' }).first().click();
  await page.waitForTimeout(3500);
  console.log('\n=== Fiche routeur ===');
  console.log((await page.evaluate(() => document.body.innerText)).slice(0, 1500).replace(/\n{2,}/g, '\n'));
  await page.screenshot({ path: path.join(OUT, 'flow3-router-view.png'), fullPage: true });

  // 3. Bouton Intégration (liste)
  await page.goto(BASE + '/routers', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const integ = page.getByRole('link', { name: 'Intégration', exact: true }).first();
  if (await integ.count()) {
    await integ.click();
    await page.waitForTimeout(4000);
    console.log('\n=== Écran Intégration ===');
    console.log((await page.evaluate(() => document.body.innerText)).slice(0, 1800).replace(/\n{2,}/g, '\n'));
    await page.screenshot({ path: path.join(OUT, 'flow3-integration.png'), fullPage: true });
  } else {
    console.log('pas de bouton Intégration');
  }

  await browser.close();
})();

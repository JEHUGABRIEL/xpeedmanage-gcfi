// Essaie de se connecter au panel XpeedManage avec le compte fourni.
const { chromium } = require('playwright-core');
const path = require('path');

const EMAIL = 'jehubin@gmail.com';
const PASSWORD = 'Password123*/';
const OUT = __dirname;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);

  const log = (...a) => console.log('[etape]', ...a);
  const responses = [];
  page.on('response', (r) => {
    if (r.url().includes('livewire') || r.request().method() === 'POST') {
      responses.push(r.request().method() + ' ' + r.status() + ' ' + r.url());
    }
  });

  try {
    log('ouverture de la page de connexion');
    await page.goto('https://xpeedmanage.com/gestionspeed/login', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    log('titre =', await page.title());

    const email = page.locator('input[type="email"], input[id="data.email"]').first();
    const pass = page.locator('input[type="password"], input[id="data.password"]').first();
    await email.fill(EMAIL);
    await pass.fill(PASSWORD);
    log('champs remplis');
    await page.screenshot({ path: path.join(OUT, '01-login-filled.png') });

    log('clic sur Se connecter');
    await page.locator('button[type="submit"]').first().click();
    await page.waitForTimeout(8000);

    log('url =', page.url());
    const text = await page.evaluate(() => document.body ? document.body.innerText.slice(0, 2000) : '(pas de body)');
    log('texte =\n' + text);
    await page.screenshot({ path: path.join(OUT, '02-after-login.png'), fullPage: true });
    log('capture 02 enregistree');
  } catch (e) {
    console.log('[erreur]', e.message.split('\n')[0]);
    try {
      console.log('[url actuelle]', page.url());
      await page.screenshot({ path: path.join(OUT, '99-erreur.png') });
    } catch (_) {}
  }

  console.log('--- requetes POST / livewire ---');
  console.log(responses.join('\n') || '(aucune)');
  await browser.close();
})();

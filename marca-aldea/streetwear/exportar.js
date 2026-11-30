const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2600, height: 1400 } });
  await p.goto('file://' + __dirname + '/ropa.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  await p.locator('#t').screenshot({ path: __dirname + '/tablero-aldea-supply.png' });
  for (const id of ['pecho-staff','espalda-staff','pecho-profe','espalda-profe','pecho-guardavida','espalda-guardavida']) await p.locator('#' + id).screenshot({ path: `${__dirname}/estampa-${id}.png`, omitBackground: true });
  await b.close(); })();

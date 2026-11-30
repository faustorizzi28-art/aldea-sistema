const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2400, height: 1400 } });
  await p.goto('file://' + __dirname + '/remeras.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  await p.locator('#tablero').screenshot({ path: __dirname + '/tablero-remeras-aldea.png' });
  for (const id of await p.$$eval('.estampa', e => e.map(x => x.id))) await p.locator('#' + id).screenshot({ path: `${__dirname}/estampa-${id}.png`, omitBackground: true });
  await b.close(); })();

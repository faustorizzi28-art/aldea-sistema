const { chromium } = require('playwright');
const { execSync } = require('child_process');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2400, height: 1400 } });
  const go = async () => { await p.goto('file://' + __dirname + '/remeras.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500); };
  await go();
  for (const id of await p.$$eval('.estampa', e => e.map(x => x.id))) await p.locator('#' + id).screenshot({ path: `${__dirname}/estampa-${id}.png`, omitBackground: true });
  execSync(`python3 -c "
from PIL import Image
import glob
for f in glob.glob('${__dirname}/estampa-*.png'):
  im=Image.open(f); bb=im.getbbox(); im.crop((max(bb[0]-60,0),max(bb[1]-60,0),min(bb[2]+60,im.width),min(bb[3]+60,im.height))).save(f)
"`);
  await go();
  await p.locator('#tablero').screenshot({ path: __dirname + '/tablero-remeras-aldea.png' });
  await b.close(); })();

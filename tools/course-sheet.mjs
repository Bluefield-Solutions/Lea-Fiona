// Shows every act of the middle of a world as one strip, for the eye.
//   node tools/course-sheet.mjs out.png 1 [hero] [ticks]
import fs from 'node:fs';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
const [, , out = 'course.png', world = '1', hero = 'lea', ticks = '30', only = ''] = process.argv;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 864, height: 456 } });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto(pathToFileURL('dist-standalone/index.html').href);
await page.waitForFunction(() => window.__game);
await page.waitForTimeout(700);
const url = await page.evaluate(async ({ world, hero, ticks, only }) => {
  const g = window.__game; g.stop(); g.setCharacter(hero); g.startLevelByIndex(world - 1); g.testStep(5);
  const j = g.level.journey, U = 32, cam = g.camera, acts = only ? [j.acts[only - 1]] : j.acts, k = .5;
  const cv = document.createElement('canvas'), src = document.querySelector('canvas');
  const rows = Math.min(g.level.groundRow + 3, 23), H = rows * U * k;
  cv.width = 64 * U * k; cv.height = (H + 10) * acts.length;
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < acts.length; i++) {
    const [a, b] = acts[i], p = g.player;
    p.x = (a + 2) * U; p.y = g.level.groundRow * U - p.height; p.velX = 0; g.testStep(ticks);
    // Pictures load when they are first asked for.
    for (let pass = 0; pass < 2; pass++) {
      for (let x = a * U; x < b * U; x += cam.width) for (let y = (g.level.groundRow + 3) * U - cam.height, n = 0; n < 2; n++, y -= cam.height) {
        const Y = Math.max(0, y); cam.x = x; cam.y = Y; g.render(0);
        if (pass) c.drawImage(src, (x - a * U) * k, i * (H + 10) + (Y - (g.level.groundRow + 3) * U) * k + H, cam.width * k, cam.height * k);
      }
      if (!pass) await new Promise(r => setTimeout(r, 120));
    }
    c.fillStyle = '#fff'; c.fillRect((b - a) * U * k, i * (H + 10), cv.width, H + 10); c.fillRect(0, i * (H + 10) + H, cv.width, 10);
  }
  return cv.toDataURL('image/png');
}, { world: +world, hero, ticks: +ticks, only: +only });
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await browser.close();

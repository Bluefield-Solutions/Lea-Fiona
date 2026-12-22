// The first pictures of a world are drawn while its artwork is still loading.
// Every world has to draw then, too: at once, without art, all along the level.
import { chromium } from 'playwright';
const html = process.argv[2] ? 'file://' + process.argv[2] : process.env.MOVEMENT_HTML || 'file://' + process.cwd() + '/dist-standalone/index.html';
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
let bad = 0;
await Promise.all([[1, 10], [11, 20]].map(async ([from, to]) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // No picture ever arrives, except for those the start of the game waits for.
  await page.addInitScript(() => {
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    window.holdImages = () => Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set() {} });
  });
  await page.goto(html);
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => { window.__game.stop(); window.holdImages(); });
  for (let world = from; world <= to; world++) {
    const work = page.evaluate(world => {
      const g = window.__game;
      g.startLevelByIndex(world - 1);
      for (let x = 0; x < g.level.width * 32; x += 640) {
        g.camera.x = x; g.player.x = x + 200; g.render();
      }
      return g.level.name;
    }, world);
    const name = await Promise.race([work, new Promise(f => setTimeout(f, 15_000, null))]).catch(e => 'ERROR ' + e.message);
    if (!name || name.startsWith('ERROR') || errors.length) {
      bad++;
      console.log(`world ${world}: ${name ?? 'drawing never ends'} ${errors.splice(0).join(' | ')}`);
      if (!name) return;
    }
  }
}));
console.log(bad ? `cold start failed in ${bad} world(s)` : 'cold start: all 20 worlds draw without their pictures');
await browser.close();
process.exit(bad ? 1 : 0);

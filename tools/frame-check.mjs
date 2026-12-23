// Draws every world along its whole length and compares the places with each
// other: one that takes many times longer than the usual one is a mistake in
// the drawing (as in the last third of world 19, until December 2026).
//   node tools/frame-check.mjs [html]
import { chromium } from 'playwright';
const html = process.argv[2] ? 'file://' + process.argv[2] : process.env.MOVEMENT_HTML || 'file://' + process.cwd() + '/dist-standalone/index.html';
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(html);
await page.waitForFunction(() => window.__game);
await page.waitForTimeout(800);
const measure = world => page.evaluate(async world => {
  const g = window.__game;
  g.stop(); g.selectedCharacter = 'lea'; g.startLevelByIndex(world - 1);
  const draw = () => { const t = performance.now(); g.render(); g.renderer.ctx.getImageData(0, 0, 1, 1); return performance.now() - t; };
  for (let i = 0; i < 12; i++) { g.testStep(1); draw(); await new Promise(f => setTimeout(f, 12)); }
  const at = [], length = g.level.width * 32 - g.camera.width;
  for (let i = 0; i < 14; i++) {
    g.camera.x = length * i / 13; g.player.x = g.camera.x + 200;
    draw(); draw(); draw();
    // The fastest of a few: a busy computer only ever adds time.
    at.push(Math.min(...Array.from({ length: 5 }, draw)));
  }
  return at;
}, world);
const worlds = [];
for (let world = 1; world <= 20; world++) worlds.push(await measure(world));
const usual = worlds.flat().sort((a, b) => a - b)[worlds.flat().length >> 1];
// A place that stands out is measured again: the start of the program and other
// work on the computer pass, a mistake in the drawing stays.
for (let round = 0; round < 2; round++) for (const [i, at] of worlds.entries()) {
  if (Math.max(...at) <= usual * 4) continue;
  console.log(`world ${i + 1} again, it was ${at.map(v => v.toFixed(0)).join(' ')} ms`);
  const again = await measure(i + 1);
  worlds[i] = at.map((v, k) => Math.min(v, again[k]));
}
await browser.close();
let bad = 0;
worlds.forEach((at, i) => {
  const worst = Math.max(...at), slow = worst > usual * 4;
  if (slow) bad++;
  console.log(`world ${String(i + 1).padStart(2)}: ${at.map(v => v.toFixed(0)).join(' ')} ms${slow ? `   TOO SLOW: ${(worst / usual).toFixed(1)} times the usual ${usual.toFixed(1)} ms` : ''}`);
});
console.log(bad ? `${bad} world(s) with a place that draws far too slowly` : `frame check: no place takes more than four times the usual ${usual.toFixed(1)} ms`);
process.exit(bad ? 1 : 0);

// Plays all worlds with all heroes from start to flag, keys only: no warps,
// no injected pickups, no altered stats. Routes come from record-routes.mjs.
//   node tools/world-playthrough.mjs [html]
//   FORM=feuer | MOBILE_QA=1 | WORLD_CAPTURES=dir | JOBS=4
//   SHIFT=1..3: every hero plays the grade of another one
import fs from 'node:fs';
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const form = process.env.FORM || 'normal';
const mobile = process.env.MOBILE_QA === '1';
const out = process.env.WORLD_CAPTURES;
if (out) fs.mkdirSync(out, { recursive: true });
const routes = JSON.parse(fs.readFileSync(new URL(form === 'normal' ? './world-routes.json' : `./world-routes-${form}.json`, import.meta.url), 'utf8'));
const heroes = ['fiona', 'lea', 'vio', 'stephan'], shift = Number(process.env.SHIFT || 0);
const grades = Object.fromEntries(heroes.map((h, i) => [h, (i + shift) % 4]));
const jobs = [];
for (let world = 0; world < 20; world++) for (const hero of heroes) jobs.push({ world, hero, route: routes[world + 1]?.[heroes[grades[hero]]] });
const results = [], errors = [];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
async function worker() {
  const page = await browser.newPage(mobile
    ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }
    : { viewport: { width: 864, height: 456 } });
  page.on('pageerror', e => errors.push(e.message));
  if (shift) await page.addInitScript(grades => localStorage.setItem('lea_fiona_v2', JSON.stringify({ version: 2, activeProfileId: 'p', profiles: [{ id: 'p', name: 'P', settings: { grades } }] })), grades);
  await page.goto(pathToFileURL(process.argv[2] || 'dist-standalone/index.html').href);
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => window.__game.stop());
  await page.addScriptTag({ path: fileURLToPath(new URL('./lib/route-bot.js', import.meta.url)) });
  for (let job; (job = jobs.shift());) {
    if (!job.route) { results.push({ world: job.world + 1, hero: job.hero, state: 'no route' }); continue; }
    const { frames, ...info } = await page.evaluate(({ world, hero, route, form, mobile, capture }) => {
      const g = window.__game, frames = [];
      const bot = new RouteBot(g, { world, hero, form, mobile, plan: route.jumps, boss: route.boss });
      // Rendering must never influence the simulation.
      const draw = () => { const saved = bot.random; g.render(); bot.random = saved; };
      bot.run(b => {
        if (b.t % 90 === 0) draw();
        if (capture && g.player.x / g.level.flagPosition.x > [.09, .33, .61, .89][frames.length]) {
          draw(); frames.push(g.renderer.ctx.canvas.toDataURL('image/jpeg', .88).split(',')[1]);
        }
        return false;
      });
      draw();
      const result = { ...bot.result, grade: g.level.journey.rank };
      bot.release();
      return { ...result, frames };
    }, { ...job, form, mobile, capture: !!out });
    frames.forEach((f, j) => fs.writeFileSync(`${out}/${info.world}-${info.hero}-${j}.jpg`, Buffer.from(f, 'base64')));
    results.push(info);
    if (info.state !== 'level_complete') console.log(JSON.stringify(info));
  }
}
await Promise.all(Array.from({ length: Number(process.env.JOBS || 3) }, worker));
await browser.close();
const lost = results.filter(r => r.state !== 'level_complete');
console.log(`${results.length - lost.length} of ${results.length} runs reach the flag (${form}${mobile ? ', touch' : ''}${shift ? ', grades ' + heroes.map(h => h + ' ' + grades[h]).join(' ') : ''})`);
assert.deepEqual(errors, []);
assert(results.every(r => r.grade === undefined || r.grade === grades[r.hero]), 'wrong grade');
assert.equal(lost.length, 0, 'A level changed? Run tools/record-routes.mjs, then look at what it cannot solve.');

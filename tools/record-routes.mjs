// Searches a playable input route for each world and hero and stores it in
// tools/world-routes.json. Run after a level change:
//   node tools/record-routes.mjs                 all worlds, all heroes
//   node tools/record-routes.mjs 3 lea,vio       world 3 only
//   ROUTE_SEED=2 …                              another search order, if none was found
//   FORM=feuer node tools/record-routes.mjs      other outfits (gross, stern, grossStern, feuer, umhang)
import fs from 'node:fs';
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HEROES = ['fiona', 'lea', 'vio', 'stephan'];
const [, , worldArg = 'all', heroArg = HEROES.join()] = process.argv;
const worlds = worldArg === 'all' ? [...Array(20).keys()] : worldArg.split(',').map(n => n - 1);
const form = process.env.FORM || 'normal';
const file = new URL(form === 'normal' ? './world-routes.json' : `./world-routes-${form}.json`, import.meta.url);
const jobs = [];
for (const world of worlds) for (const hero of heroArg.split(',')) jobs.push({ world, hero });
const missing = [];
const seed = Number(process.env.ROUTE_SEED || 0);
const budget = Number(process.env.ROUTE_BUDGET || 60) * 1000;

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
async function worker() {
  const page = await browser.newPage({ viewport: { width: 864, height: 456 } });
  await page.goto(pathToFileURL(process.env.GAME_HTML || 'dist-standalone/index.html').href);
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => window.__game.stop());
  await page.addScriptTag({ path: fileURLToPath(new URL('./lib/route-bot.js', import.meta.url)) });
  for (let job; (job = jobs.shift());) {
    const found = await page.evaluate(async ({ world, hero, form, budget, seed }) => {
      // jungle-playthrough proves that world 1 can be finished without a scratch.
      const clean = world === 0;
      const g = window.__game, started = performance.now();
      let state = 7919 * (world + 1) + 104729 * seed;
      const rnd = n => (state = (Math.imul(state, 1103515245) + 12345) >>> 0, Math.floor(state / 65536) % n);
      const WAITS = [0, 0, 1, 2, 3, 5, 8, 11, 15, 20, 28], HOLDS = [8, 11, 14, 17, 20, 23, 26, 26];
      let far = 0, why = '';
      for (let attempt = 0; performance.now() - started < budget; attempt++) {
        const bot = new RouteBot(g, { world, hero, form, clean });
        const root = { g, bot };
        bot.run(b => b.hungry);
        const visits = new Map(), stack = [];
        const open = () => ({ back: routeSnapshot(root), plan: bot.plan.slice(), boss: bot.boss, tries: 0 });
        stack.push(open());
        const slice = performance.now();
        while (stack.length && !bot.won && performance.now() - started < budget && performance.now() - slice < 25000) {
          const node = stack[stack.length - 1];
          if (node.tries++ >= 16) { stack.pop(); continue; }
          node.back();
          const jump = [WAITS[rnd(WAITS.length)], HOLDS[rnd(HOLDS.length)]];
          if (node.tries > 6) jump.push([0, 12, 25, 45, 70, -12, -22][rnd(7)]);
          bot.plan = [...node.plan, jump];
          bot.boss = node.tries === 1 ? node.boss : [2 + rnd(9), 50 + rnd(60), 9 + rnd(12)];
          const from = g.player.x;
          bot.run(b => b.hungry);
          if (g.player.x > far) { far = g.player.x; }
          if (bot.won) break;
          if (bot.fail) { why = bot.fail; continue; }
          const key = (g.player.x >> 4) + '/' + (g.player.y >> 4), n = (visits.get(key) || 0) + 1;
          visits.set(key, n);
          if (n > 3 || g.player.x < from - 120) continue;
          // Bound the depth of dead branches: only the newest nodes matter.
          stack.push(open());
          if (stack.length > 60) stack.splice(1, 1);
        }
        const won = bot.won, route = { jumps: bot.plan, boss: bot.boss };
        bot.release();
        if (won) {
          // The snapshot is only an accelerator. Prove the route from a clean start.
          const check = new RouteBot(g, { world, hero, form, clean, plan: route.jumps, boss: route.boss }).run();
          const ok = check.won, info = check.result;
          check.release();
          if (ok) return { route, info, ms: Math.round(performance.now() - started), attempt };
          why = 'replay ' + info.fail + ' at ' + info.col;
        }
        await new Promise(r => setTimeout(r));
      }
      return { far: Math.round(far / 32), width: g.level.width, why };
    }, { ...job, form, budget, seed });
    const name = job.world + 1 + ' ' + job.hero;
    if (found.route) {
      const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
      (all[job.world + 1] ??= {})[job.hero] = found.route;
      fs.writeFileSync(file, '{\n' + Object.entries(all).sort((a, b) => a[0] - b[0]).map(([w, r]) => ` "${w}":{\n` +
        HEROES.filter(h => r[h]).map(h => `  "${h}":${JSON.stringify(r[h])}`).join(',\n') + '\n }').join(',\n') + '\n}\n');
      console.log(name, 'ok', found.info.t, 'ticks', found.route.jumps.length, 'jumps', found.ms, 'ms');
    } else { missing.push(name); console.log(name, 'NO ROUTE', JSON.stringify(found)); }
  }
  await page.close();
}
await Promise.all(Array.from({ length: Number(process.env.JOBS || 3) }, worker));
await browser.close();
if (missing.length) { console.log('missing:', missing.join(', ')); process.exit(1); }

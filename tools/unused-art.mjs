// Which embedded images does the game really draw? Plays every world with every
// hero and compares the drawn data URIs with the ones in the bundle.
//   node tools/unused-art.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';

const html = process.argv[2] || 'dist-standalone/index.html';
const id = s => createHash('sha1').update(s).digest('hex').slice(0, 12);
const bundle = new Map(); // id -> size
for (const m of fs.readFileSync(html, 'utf8').matchAll(/data:image\/[a-z+]+;base64,([A-Za-z0-9+/=]{200,})/g)) bundle.set(id(m[1]), m[1].length);
const names = new Map();
const add = (name, b64) => names.set(id(b64), name);
for (const f of fs.readdirSync('attached_assets')) if (/\.(png|jpe?g|webp)$/.test(f)) add('attached_assets/' + f, fs.readFileSync('attached_assets/' + f).toString('base64'));
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.tsx?$/.test(p)) { let k = 0; for (const m of fs.readFileSync(p, 'utf8').matchAll(/data:image\/[a-z+]+;base64,([A-Za-z0-9+/=]{200,})/g)) add(p + '#' + k++, m[1]); } else if (/\.(png|jpe?g|webp)$/.test(p)) add(p, fs.readFileSync(p).toString('base64')); } };
walk('client/src');

const routes = JSON.parse(fs.readFileSync(new URL('./world-routes.json', import.meta.url), 'utf8'));
const drawn = new Map(); // id -> first caller
const jobs = [];
for (let world = 0; world < 20; world++) for (const hero of ['fiona', 'lea', 'vio', 'stephan']) jobs.push({ world, hero, route: routes[world + 1][hero] });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
await Promise.all([0, 1, 2, 3].map(async () => {
  const page = await browser.newPage({ viewport: { width: 864, height: 456 } });
  await page.addInitScript(() => {
    const seen = window.__seen = new Map(), real = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (img, ...a) { if (img instanceof HTMLImageElement && !seen.has(img.src)) seen.set(img.src, new Error().stack.split('\n').slice(2, 7).map(l => l.trim().split(' ')[1]).join(' < ')); return real.call(this, img, ...a); };
  });
  await page.goto(pathToFileURL(html).href);
  await page.waitForFunction(() => window.__game);
  await page.waitForTimeout(800);
  const collect = async () => {
    for (const s of await page.evaluate(() => {
      const out = [...window.__seen];
      window.__seen.clear();
      // Images used by the interface.
      for (const el of document.querySelectorAll('*')) {
        for (const m of getComputedStyle(el).backgroundImage.matchAll(/url\("(data:image[^"]+)"\)/g)) out.push([m[1], 'interface']);
        if (el instanceof HTMLImageElement) out.push([el.src, 'interface']);
      }
      return out;
    })) { const k = id(s[0].split('base64,')[1] || s[0]); if (!drawn.has(k)) drawn.set(k, s[1]); }
  };
  await collect();
  await page.evaluate(() => window.__game.stop());
  await page.addScriptTag({ path: fileURLToPath(new URL('./lib/route-bot.js', import.meta.url)) });
  for (let job; (job = jobs.shift());) {
    await page.evaluate(({ world, hero, route }) => {
      const g = window.__game, bot = new RouteBot(g, { world, hero, plan: route.jumps, boss: route.boss });
      bot.run(b => { if (b.t % 45 === 0) {
        // Show every costume, then put the hero back exactly as they were.
        const r = b.random, p = g.player, keep = {};
        const looks = [{}, { isPoweredUp: true }, { isPoweredUp: true, hasFire: true }, { hasCape: true }, { starTimer: 90, starTotal: 300 }, { superMoveTimer: 20, superMoveTotal: 40 }, { isDead: true }];
        const look = looks[(b.t / 45) % looks.length];
        for (const k in look) keep[k] = p[k];
        Object.assign(p, look);
        g.render();
        Object.assign(p, keep);
        b.random = r;
      }
      return false;
    });
      g.render();
      bot.release();
    }, job);
    await collect();
  }
}));
await browser.close();
const rows = [...bundle].filter(([k]) => !drawn.has(k)).map(([k, size]) => [size, names.get(k) || '?' + k]).sort((a, b) => b[0] - a[0]);
const total = [...bundle.values()].reduce((a, b) => a + b, 0), idle = rows.reduce((a, r) => a + r[0], 0);
console.log(`${bundle.size} images, ${(total / 1e6).toFixed(2)} MB. Never drawn: ${rows.length}, ${(idle / 1e6).toFixed(2)} MB`);
for (const [size, name] of rows) console.log((size / 1000).toFixed(0).padStart(6) + ' KB  ' + name);
if (process.env.SHOW_DRAWN) for (const [k, by] of drawn) if (names.get(k)?.includes('/assets/') || /fiona_|lea_n/.test(names.get(k))) console.log('drawn', names.get(k), 'by', by);

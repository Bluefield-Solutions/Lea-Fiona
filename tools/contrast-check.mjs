// Grey-scale test of every world: does the play layer stand out from the scenery?
//   node tools/contrast-check.mjs [build.html] [folder for grey pictures]
// The scenery alone and the finished picture are compared in lightness (CIE L*).
// Counted is the outline: how much of it differs from the scenery right beside it.
import fs from 'node:fs';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';

const [html = 'dist-standalone/index.html', out] = process.argv.slice(2);
if (out) fs.mkdirSync(out, { recursive: true });
const STEP = 12;                 // difference in L* that the eye still separates at a glance
export const LIMIT = { ground: .8, hero: .7, foe: .65, find: .7 };
const only = (process.env.WORLDS || '').split(',').filter(Boolean).map(Number);
const worlds = Array.from({ length: 20 }, (_, i) => i + 1).filter(w => !only.length || only.includes(w));

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
async function run(list) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await page.goto(pathToFileURL(html).href);
  await page.waitForFunction(() => window.__game);
  await page.waitForTimeout(400);
  await page.evaluate(step => {
    const g = window.__game; g.stop();
    Object.defineProperty(g, 'lowFx', { get: () => false, set() {} });
    const lum = new Float32Array(256).map((_, v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    const copy = document.createElement('canvas');
    const light = cv => {
      copy.width = cv.width; copy.height = cv.height;
      const c = copy.getContext('2d', { willReadFrequently: true }); c.drawImage(cv, 0, 0);
      const d = c.getImageData(0, 0, cv.width, cv.height).data, L = new Float32Array(cv.width * cv.height);
      for (let i = 0; i < L.length; i++) {
        const y = .2126 * lum[d[i * 4]] + .7152 * lum[d[i * 4 + 1]] + .0722 * lum[d[i * 4 + 2]];
        L[i] = y > .008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
      }
      return L;
    };
    window.look = async (world, at, grey) => {
      let seed = 7;
      Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const place = () => {
        g.setCharacter(['lea', 'fiona', 'vio', 'stephan'][world % 4]); g.startLevelByIndex(world);
        g.renderer.time = g.renderer.poseTime = 0;
        const p = g.player, solid = (c, r) => g.level.tiles[r][c] && g.level.tiles[r][c] !== 40;
        let base = 0;
        for (let r = 4; r < g.level.tiles.length; r++) if (g.level.tiles[r].filter(Boolean).length > g.level.width * .6) { base = r; break; }
        let c = Math.floor(at * g.level.width);
        while (c < g.level.width - 9 && !(solid(c, base) && !solid(c, base - 1) && !solid(c, base - 2) && solid(c + 1, base))) c++;
        p.x = c * 32; p.y = base * 32 - p.height; p.velX = p.velY = 0;
        g.input.keys.clear();
        // The camera glides: put it next to the hero before anything is measured.
        const see = () => { g.camera.x = Math.max(0, Math.min(g.camera.worldWidth - g.camera.width, p.x - g.camera.width * .4)); };
        see(); for (let i = 0; i < 12; i++) g.testStep(1); see();
        p.isDead = false; p.invincibleTimer = p.shieldCharges = 0;
      };
      place(); g.render(); await new Promise(f => setTimeout(f, 60)); seed = 7; place();
      const r = g.renderer, box = {}; let back;
      r.afterBackdrop = () => { back = light(g.canvas); };
      g.render(); r.afterBackdrop = undefined;
      const full = light(g.canvas), w = g.canvas.width, h = g.canvas.height, k = w / r.viewportW, cam = g.camera;
      // Share of outline pixels that differ from the scenery next to them.
      // Finds shine and turn: there the strongest edge up to their middle counts.
      const outline = (x, y, a, b, reach = 3) => {
        const x0 = Math.max(4, Math.round((x - cam.x) * k)), y0 = Math.max(4, Math.round((y - cam.y) * k));
        const x1 = Math.min(w - 5, Math.round((x + a - cam.x) * k)), y1 = Math.min(h - 5, Math.round((y + b - cam.y) * k));
        if (x1 - x0 < 8 || y1 - y0 < 8) return null;
        const own = i => Math.abs(full[i] - back[i]) > 3;
        let n = 0, seen = 0;
        for (let v = y0; v < y1; v++) for (const side of [1, -1]) {
          let u = side > 0 ? x0 : x1;
          while (side > 0 ? u < x1 : u > x0) { const i = v * w + u; if (own(i) && own(i + side) && own(i + 2 * side)) break; u += side; }
          if (side > 0 ? u >= x1 : u <= x0) continue;
          let best = 0; const from = back[v * w + u - side * 3];
          for (let q = 0; q < Math.round(reach * k); q++) best = Math.max(best, Math.abs(full[v * w + u + side * q] - from));
          n++; if (best >= step) seen++;
        }
        return n > 6 ? seen / n : null;
      };
      const p = g.player;
      if (p.x < cam.x || p.x > cam.x + cam.width) throw new Error('figure out of view in world ' + (world + 1));
      box.hero = [outline(p.x - 9, p.y - 8, p.width + 18, p.height + 8)];
      box.foe = []; box.find = [];
      for (const e of g.entities) {
        if (!e.alive || e.x < cam.x + 8 || e.x + e.width > cam.x + cam.width - 8 || e.y < cam.y + 8 || e.y + e.height > cam.y + cam.height - 8) continue;
        if (Math.abs(e.x - p.x) < 40 && Math.abs(e.y - p.y) < 50) continue;
        const find = /coin|power|wing|star/i.test(e.type || '');
        const v = outline(e.x - 5, e.y - 5, e.width + 10, e.height + 8, find ? e.width / 2 + 5 : 3); if (v !== null) box[find ? 'find' : 'foe'].push(v);
      }
      // Top edge of the ground, column by column.
      let n = 0, seen = 0;
      const row = Math.round((p.y + p.height) / 32), T = g.level.tiles;
      for (let u = 6; u < w - 6; u += 3) {
        const c = Math.floor((u / k + cam.x) / 32); let q = -1;
        for (let r2 = 0; r2 < T.length; r2++) if ([1, 2, 7, 10, 19, 20, 21, 24, 25, 26, 27, 28, 29].includes(T[r2][c])) { const y = (r2 * 32 - cam.y) * k; if (y > 10 && y < h - 14 && !T[r2 - 1]?.[c]) { q = y; break; } }
        if (q < 0) continue;
        // On hills the edge lies higher: look for the first own pixel.
        let v = Math.round(q) + 6; const lim = Math.max(6, v - 130 * k);
        while (v > lim && Math.abs(full[v * w + u] - back[v * w + u]) > 3) v--;
        let best = 0; const from = back[Math.max(0, v - 2) * w + u];
        for (let s = 1; s < Math.round(4 * k); s++) best = Math.max(best, Math.abs(full[(v + s) * w + u] - from));
        n++; if (best >= step) seen++;
      }
      box.ground = [n > 20 ? seen / n : null];
      if (grey) { const c = g.canvas.getContext('2d'); const im = c.getImageData(0, 0, w, h); for (let i = 0; i < full.length; i++) im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = full[i] * 2.55; copy.width = w; copy.height = h; copy.getContext('2d').putImageData(im, 0, 0); box.png = copy.toDataURL('image/png'); }
      return box;
    };
  }, STEP);
  const res = [];
  for (const world of list) {
    const sum = { ground: [], hero: [], foe: [], find: [] };
    for (const at of [.06, .22, .38, .54, .7, .86]) {
      const b = await page.evaluate(([w, a, o]) => window.look(w, a, o), [world - 1, at, !!out && at === .38]);
      if (b.png) fs.writeFileSync(`${out}/grey-${String(world).padStart(2, '0')}.png`, Buffer.from(b.png.split(',')[1], 'base64'));
      for (const k in sum) sum[k].push(...b[k].filter(v => v !== null));
    }
    // Mean over all sights of this world.
    res.push([world, Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, v.length ? v.reduce((a, c) => a + c) / v.length : null]))]);
  }
  await page.close();
  return res;
}
const parts = Array.from({ length: 4 }, (_, i) => worlds.filter((_, k) => k % 4 === i)).filter(p => p.length);
const all = (await Promise.all(parts.map(run))).flat().sort((a, b) => a[0] - b[0]);
await browser.close();
const pct = v => v === null ? '  – ' : String(Math.round(v * 100)).padStart(3) + '%';
let bad = 0;
console.log('Welt  Boden  Figur  Gegner  Fund');
for (const [w, r] of all) {
  const low = Object.keys(LIMIT).filter(k => r[k] !== null && r[k] < LIMIT[k]);
  bad += low.length;
  console.log(`${String(w).padStart(3)}   ${pct(r.ground)}   ${pct(r.hero)}   ${pct(r.foe)}   ${pct(r.find)}${low.length ? '   zu schwach: ' + low.join(', ') : ''}`);
}
console.log(`Grenze ${Object.values(LIMIT).map(pct).join('   ')}   ${bad ? bad + ' Werte darunter' : 'alle Welten bestehen'}`);
process.exit(bad ? 1 : 0);

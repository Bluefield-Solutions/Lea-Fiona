// A child at the controls: presses this and that, all over a world, with all
// enemies and machines running. Whoever holds both directions and jumps and
// still does not leave the spot is wedged. Also counts jumps that end at a
// ceiling right after take-off, where nothing can be hit.
//   node tools/wedge.mjs [html]   WORLDS=4,7  HEROES=fiona,lea  JOBS=3  SEED=1
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';

const html = pathToFileURL(process.argv[2] || 'dist-standalone/index.html').href;
const worlds = (process.env.WORLDS || Array.from({ length: 20 }, (_, i) => i + 1).join(',')).split(',').map(Number);
const heroes = (process.env.HEROES || 'fiona,lea,vio,stephan').split(',');
const jobs = worlds.flatMap(w => heroes.map(hero => ({ w, hero, seed: Number(process.env.SEED || 1), step: Number(process.env.STEP || 9), ticks: Number(process.env.TICKS || 900) })));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });

function wedge({ w, hero, seed, step, ticks }) {
  const g = window.__game, U = 32, K = g.input.keys;
  let s = seed * 7919 + w; const rnd = () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296);
  const native = Math.random; Math.random = rnd;
  const out = [], start = () => { K.clear(); g.stop(); g.setCharacter(hero); g.startLevelByIndex(w - 1); g.testStep(16); g.warpCooldown = 1e6; };
  start();
  const l0 = g.level, width = Math.floor(l0.flagPosition.x / U) - 4, places = [];
  for (let c = 4; c < width; c += step) places.push(c);
  let n = 0;
  for (const c of places) {
    const p = g.player, l = g.level, P = g.physics;
    // Set down on the highest or lowest floor of this column, large or small.
    const big = rnd() < .5; if (big && !p.isPoweredUp) p.powerUp(); if (!big && p.isPoweredUp) p.shrink();
    const floors = [];
    for (let r = 3; r <= l.groundRow; r++) if (P.isSolid(c, r) && !P.isHazard(c, r) && [1, 2, 3].every(i => !P.isSolid(c, r - i) && !P.isHazard(c, r - i))) floors.push(r);
    if (!floors.length) continue;
    const row = floors[Math.floor(rnd() * floors.length)];
    g.bonusRoom = null; p.isDead = false; p.flight = null; p.concealed = false; p.resetMovement(); p.gravityAxis = 0; p.x = c * U + 16 - p.width / 2; p.y = row * U - p.height; g.camera.snapTo(p.x, p.y);
    let rested = 0, hold = 0, keys = [], box = null, since = 0, both = 0, jumps = 0, path = ''; const trail = [];
    const fresh = () => { box = [p.x, p.x, p.y, p.y]; since = 0; both = 0; jumps = 0; };
    fresh();
    for (let t = 0; t < ticks; t++) {
      if (hold-- <= 0) {
        const q = rnd(); hold = 14 + Math.floor(rnd() * 46);
        const dir = q < .5 ? 'ArrowRight' : q < .86 ? 'ArrowLeft' : '';
        keys = [dir, rnd() < .62 ? ' ' : '', rnd() < .4 ? 'Shift' : '', rnd() < .07 ? 'ArrowDown' : ''].filter(Boolean);
        if (keys.includes(' ')) { jumps++; rested = 4; }
        path += dir === 'ArrowRight' ? 'r' : dir ? 'l' : '-';
      }
      K.clear(); if (rested > 0) rested--; for (const q of keys) if (q !== ' ' || !rested) K.set(q, true);
      p.invincibleTimer = 40; p.lives = 9; g.safe.saves = 0; g.time = g.timeRemaining = 400; g.warpCooldown = 1e6;
      g.testStep(1); n++;
      trail.push([Math.round(p.x), +p.y.toFixed(1), +p.velY.toFixed(1), keys.map(q => q.replace('Arrow', '')[0]).join('')].join(' ')); if (trail.length > 14) trail.shift();
      if (g.state !== 'playing' || p.isDead) { g.state = 'playing'; p.isDead = false; break; }
      if (g.level !== l) return { w, hero, out, n, note: 'level changed' };
      const waits = p.concealed || p.flight || p.isClimbing || p.isSwinging || p.isVineSwinging || g.duel?.active;
      box = [Math.min(box[0], p.x), Math.max(box[1], p.x), Math.min(box[2], p.y), Math.max(box[3], p.y)];
      if (box[1] - box[0] > 40 || box[3] - box[2] > 40 || waits) { fresh(); continue; }
      since++; if (keys.includes('ArrowRight') || keys.includes('ArrowLeft')) both++;
      if (both > 150 && jumps > 2) { out.push({ col: +((p.x + p.width / 2) / U).toFixed(1), row: +((p.y + p.height) / U).toFixed(1), big, from: c, ground: p.onGround, vx: +p.velX.toFixed(2), vy: +p.velY.toFixed(2), axis: !!p.gravityAxis, path: path.slice(-6), trail }); break; }
    }
  }
  Math.random = native; K.clear();
  return { w, hero, out, n };
}
const start = Date.now(); let bad = 0, ticks = 0;
await Promise.all(Array.from({ length: Number(process.env.JOBS || 3) }, async () => {
  const page = await browser.newPage({ viewport: { width: 864, height: 456 } });
  page.on('pageerror', e => { bad++; console.log('FEHLER', e.message); });
  await page.goto(html); await page.waitForFunction(() => window.__game);
  for (let job; (job = jobs.shift());) {
    const r = await page.evaluate(wedge, job);
    bad += r.out.length; ticks += r.n;
    if (r.out.length || r.note) console.log(`Welt ${r.w} ${r.hero} ${r.note || ''}`, r.out.map(o => JSON.stringify(o)).join('\n    '));
  }
}));
await browser.close();
console.log(bad ? `${bad} Klemmstellen` : 'Nirgends verklemmt', `(${(ticks / 1000).toFixed(0)}k Ticks, ${((Date.now() - start) / 1000).toFixed(0)} s)`);
if (bad) process.exitCode = 1;

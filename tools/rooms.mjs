// Every secret room above the clouds, for every hero, small and big: hit the
// block, climb the vine out of the picture, romp about up there, leave through
// the hole and walk on. Only keys are used from the block onwards.
//   node tools/rooms.mjs [html]      WORLDS=3,5  SHOTS=dir
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';

const worlds = (process.env.WORLDS || Array.from({ length: 20 }, (_, i) => i + 1).join(',')).split(',').map(Number);
const shots = process.env.SHOTS;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
const issues = [];
let visits = 0;
const jobs = worlds.slice();
await Promise.all([0, 1].map(async () => {
  const page = await browser.newPage({ viewport: { width: 864, height: 456 } });
  page.on('pageerror', e => issues.push('ERROR ' + e.message));
  await page.goto(pathToFileURL(process.argv[2] || 'dist-standalone/index.html').href);
  await page.waitForFunction(() => window.__game);
  for (let w; (w = jobs.shift());) {
    if (shots) { await page.evaluate(w => { const g = window.__game; g.stop(); g.startLevelByIndex(w - 1); g.testStep(5); g.render(); }, w); await page.waitForTimeout(1500); }
    const out = await page.evaluate(({ w, shots }) => {
      const g = window.__game, K = g.input.keys, U = 32, bad = [], pics = []; let done = 0, info = '';
      g.stop();
      for (const [hero, big] of [['fiona', false], ['lea', true], ['vio', false], ['stephan', true]]) {
        K.clear(); g.setCharacter(hero); g.startLevelByIndex(w - 1); g.testStep(16);
        const p = g.player, l = g.level, h = l.hideouts?.[0], fail = why => bad.push(`Welt ${w} ${l.theme} ${hero} ${why} bei ${(p.x / U).toFixed(1)}/${((p.y + p.height) / U).toFixed(1)}`);
        if (!h) { fail('hat keinen Raum'); break; }
        const cellar = !!l.warpPipes?.length;
        info = `Ranke bei ${h.c}, Strecke ${l.journey.start}-${l.journey.start + l.journey.length}, Keller ${cellar ? l.warpPipes[0].from.col : '-'}, Breite ${l.width}`;
        g.entities = g.entities.filter(e => !('dizzy' in e)); if (big) p.powerUp();
        const step = (n, ...keys) => { for (let i = 0; i < n && !p.isDead; i++) { K.clear(); keys.forEach(k => K.set(k, true)); p.invincibleTimer = 5; g.testStep(1); } K.clear(); };
        p.x = (h.c + .5) * U - p.width / 2; p.y = l.groundRow * U - p.height; p.velX = p.velY = 0; g.camera.snapTo(p.x, p.y);
        step(10); step(22, ' '); step(60);
        if (!h.open) { fail('Block geht nicht auf'); continue; }
        for (let i = 0; i < 40 && Math.abs(p.x + p.width / 2 - (h.c + 1.5) * U) > 5; i++) step(1, 'ArrowRight');
        if (shots && hero === 'vio') { step(40, 'ArrowUp'); g.render(); pics.push(g.renderer.ctx.canvas.toDataURL('image/jpeg', .85)); }
        for (let i = 0; i < 520 && !g.inBonusRoom; i++) step(1, 'ArrowUp');
        if (!g.inBonusRoom) { fail('kommt nicht oben an'); continue; }
        const room = g.bonusRoom, before = g.coinsThisLevel; let seed = 7 * w + hero.length;
        const rnd = n => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0, (seed >>> 16) % n);
        step(20);
        if (shots && hero === 'vio') { g.render(); pics.push(g.renderer.ctx.canvas.toDataURL('image/jpeg', .85)); }
        // Romp about, away from the hole.
        for (let i = 0; i < 70 && g.inBonusRoom; i++) {
          const right = p.x < room.left + 5 * U || p.x < room.left + 11 * U && rnd(2);
          step(8 + rnd(20), right ? 'ArrowRight' : 'ArrowLeft', ...(rnd(3) ? [' '] : [])); step(rnd(8));
          if (g.inBonusRoom && (p.x < room.left - 1 || p.x + p.width > room.right + 1 || p.y < room.top - 1)) { fail('verlässt den Raum'); break; }
        }
        const got = g.coinsThisLevel - before; if (got < 5) fail('nur ' + got + ' Münzen');
        for (let i = 0; i < 500 && g.inBonusRoom; i++) step(1, 'ArrowRight', ...(i % 50 < 12 && i > 60 && i < 260 ? [' '] : []));
        if (g.inBonusRoom) { fail('findet nicht hinaus'); continue; }
        step(200); const x = p.x;
        if (p.isDead || !p.onGround) { fail('landet nicht'); continue; }
        step(20, 'ArrowRight'); if (Math.abs(p.x - x) < 20) { step(20, 'ArrowLeft'); if (Math.abs(p.x - x) < 20) fail('steht fest nach der Rückkehr'); }
        done++;
      }
      return { bad, done, pics, info };
    }, { w, shots: !!shots });
    visits += out.done; issues.push(...out.bad);
    console.log(`Welt ${w}: ${out.done}/4  ${out.info}`);
    if (shots) out.pics.forEach((q, i) => fs.writeFileSync(`${shots}/raum-${w}-${i}.jpg`, Buffer.from(q.split(',')[1], 'base64')));
  }
}));
await browser.close();
issues.forEach(q => console.log('FEHLER', q));
console.log(`${visits} Besuche, ${issues.length} Fehler`);
process.exit(issues.length ? 1 : 0);

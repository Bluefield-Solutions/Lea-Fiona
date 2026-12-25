import { test, expect } from '@playwright/test';

// Loops, points, tubes and cable cars carry everybody, small and big, to the
// far end. And no spring may ever hold a hero in the air.
test('loops, points, tubes and springs let everybody go on', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/'); await page.waitForFunction(() => !!(window as any).__game);
  const { issues, seen } = await page.evaluate(() => {
    const g = (window as any).__game, U = 32, out: string[] = [], seen = { loops: 0, points: 0, tubes: 0, springs: 0 };
    g.stop(); g.setUiPaused(false);
    const run = (n: number, ...k: string[]) => { for (let i = 0; i < n; i++) { g.input.keys.clear(); for (const a of k) g.input.keys.set(a, true); g.testStep(1); } };
    for (let w = 0; w < 20; w++) for (const [hero, big] of [['fiona', false], ['stephan', true]] as const) {
      g.setCharacter(hero); g.startLevelByIndex(w);
      const p = g.player, l = g.level, j = l.journey;
      const check = (ok: boolean, why: string) => { if (!ok) out.push(`${l.theme} ${hero} ${why} ${(p.x / U).toFixed(1)}/${((p.y + p.height) / U).toFixed(1)}`); };
      if (big) p.powerUp();
      const alone = () => { g.entities = g.entities.filter((e: any) => 'way' in e || 'pace' in e); p.invincibleTimer = 0; p.lives = 9; };
      const put = (x: number, y: number) => { p.resetMovement(); p.isDead = false; p.x = x - p.width / 2; p.y = y - p.height; p.velX = p.velY = 0; g.camera.snapTo(p.x, p.y); alone(); };
      for (const r of j.rides) {
        if (!('way' in r)) continue;
        if (r.lines[0].loops?.length) {
          seen.loops++; put(r.x + r.width / 2, r.y);
          let round = 0;
          for (let t = 0; t < 1600 && !r.done && !r.sinking && !p.isDead; t++) { run(1); if (r.strapped) round = Math.max(round, Math.abs(p.tilt)); }
          // A car on a broken rail trembles at its end instead of being done.
          check((r.done > 0 || r.sinking > 0) && !p.isDead && round > 3, 'loop'); run(2); check(p.tilt === 0 && p.onGround, 'upright after the loop');
          run(6, 'ArrowRight'); check(p.x + p.width / 2 > r.x, 'can walk again'); r.home();
        }
        if (r.lamp) {
          seen.points++; put(r.x + r.width / 2, r.y);
          for (let t = 0; t < 400 && !r.line && !p.isDead; t++) run(1, ...(p.x + p.width / 2 > r.lamp.x - 84 && p.x < r.lamp.x + 20 ? [' '] : []));
          check(r.line === 1, 'the lamp can be reached');
          for (let t = 0; t < 1600 && !r.done && !p.isDead; t++) run(1);
          check(r.done > 0 && !p.isDead, 'the upper line arrives'); r.home(); check(r.line === 0, 'points go back');
        }
      }
      for (const d of j.devices) if ('way' in d && 'ready' in d) {
        seen.tubes++; const [x, y] = d.way[0]; put(x, y + p.height / 2); run(2); check(d.at >= 0, 'tube takes the hero in');
        for (let t = 0; t < 400 && d.at >= 0; t++) run(1);
        const [ex, ey] = d.way.at(-1); check(d.at < 0 && Math.hypot(p.x + p.width / 2 - ex, p.y + p.height / 2 - ey) < 90, 'tube lets go');
        run(4); check(p.tilt === 0 && g.fits(p.x + p.footInset, p.y, p.width - 2 * p.footInset, p.height), 'free after the tube');
        // Whoever simply keeps running, or even sprints, must not drop into the abyss behind it.
        for (const keys of [['ArrowRight'], ['ArrowRight', 'Shift']]) {
          for (const q of j.devices) if ('way' in q && 'ready' in q) q.reset();
          put(x, y + p.height / 2); run(2, ...keys);
          for (let t = 0; t < 400 && d.at >= 0; t++) run(1, ...keys);
          let safe = false;
          for (let t = 0; t < 110 && !safe && !p.isDead; t++) { run(1, ...keys); safe = p.onGround && t > 60 || j.devices.some((q: any) => q !== d && 'way' in q && q.at >= 0); if (p.y > (l.groundRow + 1) * U) break; }
          check(safe, 'runs on after the tube ' + keys.length);
          for (const q of j.devices) if ('way' in q && 'ready' in q) q.reset();
        }
      }
      // A dive onto a spring: nobody may hang in the air afterwards.
      const pads: [number, number][] = [];
      l.tiles.forEach((row: number[], r: number) => { if (r < l.groundRow) row.forEach((t, c) => { if (t === 34) pads.push([c, r]); }); });
      for (const [c, r] of pads.slice(0, 4)) {
        if ([1, 2, 3, 4, 5].some(i => g.physics.isSolid(c, r - i))) continue;
        seen.springs++; put((c + .5) * U, (r - 3) * U); p.velY = 2; run(1); run(12, 'ArrowDown');
        let still = 0, most = 0, y = p.y;
        for (let t = 0; t < 120; t++) { run(1); still = !p.onGround && Math.abs(p.y - y) < .05 ? still + 1 : 0; most = Math.max(most, still); y = p.y; }
        check(most < 30, 'hangs in the air');
      }
    }
    return { issues: out, seen };
  });
  expect(issues).toEqual([]);
  expect(seen.loops).toBeGreaterThanOrEqual(8); expect(seen.points).toBeGreaterThanOrEqual(4);
  expect(seen.tubes).toBeGreaterThanOrEqual(8); expect(seen.springs).toBeGreaterThan(20);
});

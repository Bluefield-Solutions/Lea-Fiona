import { test, expect, type Page } from '@playwright/test';

// The moves for those who practise, and the help for those who are stuck.
async function boot(page: Page) {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__game);
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.setCharacter('lea'); g.startLevelByIndex(0); g.stop(); g.testStep(5); g.entities.length = 0;
    (window as any).keys = (...k: string[]) => { g.input.keys.clear(); for (const n of k) g.input.keys.set(n, true); };
    // Free run on open ground, counted from the take-off to the landing.
    (window as any).flight = (hold: string[]) => {
      const p = g.player; let top = p.y, x = p.x, n = 0;
      const floor = p.y;
      (window as any).keys(...hold);
      do { g.testStep(1); top = Math.min(top, p.y); n++; } while ((!p.onGround || n < 3) && n < 150);
      return { far: Math.abs(p.x - x), high: floor - top, kind: p.jumpKind, n };
    };
    const field = (window as any).field = () => {
      const p = g.player; g.input.keys.clear();
      g.physics.terrainHills = [];
      for (let c = 2; c < 60; c++) for (let r = 0; r < g.level.height; r++) g.physics.setTile(c, r, r >= 13 ? 1 : 0);
      p.resetMovement(); if (p.isDucking) p.performUnduck();
      p.x = 200; p.y = 416 - p.height; p.invincibleTimer = 9999; g.testStep(3);
    };
    field();
  });
}

test('a jump out of a slide carries farther and lower than a running jump', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const w = window as any, g = w.__game, p = g.player;
    const run = () => { w.field(); w.keys('ArrowRight', 'Shift'); for (let i = 0; i < 45; i++) g.testStep(1); p.isPCharged = false; p.runChargeTimer = 0; };
    run(); const normal = w.flight(['ArrowRight', 'Shift', 'ArrowUp']);
    run(); w.keys('ArrowRight', 'Shift', 'ArrowDown'); g.testStep(3);
    const sliding = p.isSliding;
    w.keys('ArrowRight', 'Shift', 'ArrowDown', 'ArrowUp'); g.testStep(1);
    const kind = p.jumpKind;
    const long = w.flight(['ArrowRight', 'Shift', 'ArrowDown', 'ArrowUp']);
    g.input.keys.clear(); g.testStep(30);
    return { normal, long, kind, sliding, ducking: p.isDucking };
  });
  console.log(JSON.stringify(r));
  expect(r.sliding).toBe(true);
  expect(r.kind).toBe('weit');
  expect(r.long.far).toBeGreaterThan(r.normal.far * 1.03);
  expect(r.long.high).toBeLessThan(r.normal.high);
  expect(r.ducking, 'she stands up again').toBe(false);
});

test('a jump right after a pound goes higher than one from a stand', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const w = window as any, g = w.__game, p = g.player;
    w.field(); const normal = w.flight(['ArrowUp']);
    w.field(); w.keys('ArrowUp'); g.testStep(14); w.keys(); g.testStep(1); w.keys('ArrowDown');
    let n = 0; g.testStep(1); const pound = p.isGroundPounding;
    while (!p.onGround && n++ < 80) g.testStep(1);
    w.keys(); g.testStep(6);
    const high = w.flight(['ArrowUp']);
    w.field(); return { normal, high, pound };
  });
  console.log(JSON.stringify(r));
  expect(r.pound).toBe(true);
  expect(r.high.high).toBeGreaterThan(r.normal.high * 1.2);
});

test('whoever loses three lives at one place gets help', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => {
    const g = (window as any).__game, p = g.player, out: any[] = [];
    p.lives = 9;
    for (let i = 0; i < 3; i++) {
      p.shrink?.(); p.shieldCharges = 0; g.safe.saves = 0;
      p.isDead = true; p.deathTimer = 91; g.testStep(1);
      out.push([p.isDead, p.isPoweredUp, p.shieldCharges, g.safe.saves]);
    }
    return out;
  });
  expect(r[0]).toEqual([false, false, 0, 0]);
  expect(r[1]).toEqual([false, false, 0, 0]);
  expect(r[2]).toEqual([false, true, 1, 1]);
});

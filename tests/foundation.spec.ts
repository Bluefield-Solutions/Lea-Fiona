import { test, expect, type Page } from '@playwright/test';

async function boot(page: Page) {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__game);
  await page.evaluate(() => (window as any).__game.setUiPaused(false));
}

test('every bonus pipe carries every hero down and back up', async ({ page }) => {
  test.setTimeout(60_000);
  await boot(page);
  const result = await page.evaluate(() => {
    const g = (window as any).__game;
    g.stop();
    const issues: string[] = [];
    let rooms = 0;
    for (let i = 0; i < 20; i++) for (const hero of ['fiona', 'lea', 'vio', 'stephan']) {
      g.setCharacter(hero);
      g.startLevelByIndex(i);
      if (!g.level.warpPipes) continue;
      if (hero === 'fiona') rooms++;
      const [entry, exit] = g.level.warpPipes;
      for (const [pipe, inside] of [[entry, true], [exit, false]] as const) {
        const p = g.player;
        g.entities.length = 0;
        g.warpCooldown = 0;
        g.input.keys.clear();
        Object.assign(p, { x: (pipe.from.col + 1) * 32 - p.width / 2, y: pipe.from.row * 32 - p.height, velX: 0, velY: 0, onGround: true });
        // Real standing first: this is where gravity used to block the pipe.
        g.testStep(12);
        g.input.keys.set('ArrowDown', true);
        g.testStep(3);
        g.input.keys.clear();
        if (!!g.inBonusRoom !== inside) issues.push(`${g.level.theme} ${hero} ${inside ? 'down' : 'back'}`);
      }
    }
    return { issues, rooms };
  });
  expect(result.issues).toEqual([]);
  expect(result.rooms).toBe(10);
});

test('terrain strips survive a camera cut followed by a level change', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await boot(page);
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.stop();
    g.startLevelByIndex(0);
    g.render();
    // Strip 0, then straight to strip 2: slot 1 stays unused.
    g.camera.snapTo(150 * 32, g.player.y);
    g.render();
    g.startLevelByIndex(2);
    g.render();
  });
  expect(errors).toEqual([]);
});

test('one failing frame is reported and the game keeps running', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await boot(page);
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.startLevelByIndex(0);
    const real = g.render;
    g.render = function () {
      g.renderer.ctx.save();
      g.renderer.ctx.translate(500, 500);
      g.render = real;
      throw Error('test frame');
    };
  });
  await expect.poll(() => errors).toEqual(['test frame']);
  const before = await page.evaluate(() => (window as any).__game.levelFrame);
  await expect.poll(() => page.evaluate(() => (window as any).__game.levelFrame)).toBeGreaterThan(before + 5);
});

test('gate bosses stay on the hero side of their gate', async ({ page }) => {
  await boot(page);
  const escaped = await page.evaluate(() => {
    const g = (window as any).__game;
    g.stop();
    const out: string[] = [];
    let gates = 0;
    for (let i = 0; i < 20; i++) {
      g.setCharacter('stephan');
      g.startLevelByIndex(i);
      const gate = g.level.bossGate;
      if (!gate) continue;
      gates++;
      const boss = g.entities.find((e: any) => typeof e.maxHp === 'number');
      // The gym ends with a routine instead of a fight.
      if (!boss) { if (!g.routine.running) out.push(g.level.theme + ' without finale'); continue; }
      for (let t = 0; t < 600; t++) {
        // Stay close enough to keep the boss awake, but out of reach.
        Object.assign(g.player, { x: (gate.col - 13) * 32, y: 150, velX: 0, velY: 0, invincibleTimer: 99 });
        g.testStep(1);
        if (boss.x + boss.width > gate.col * 32 + 2) { out.push(g.level.theme + ' tick ' + t); break; }
      }
    }
    return { out, gates };
  });
  expect(escaped).toEqual({ out: [], gates: 20 });
});

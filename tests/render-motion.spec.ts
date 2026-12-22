import { test, expect } from '@playwright/test';

test('120 Hz draws intermediate positions without extra physics steps', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__game);
  const samples = await page.evaluate(() => {
    const g = (window as any).__game;
    g.stop();
    g.startLevelByIndex(0);
    g.setUiPaused(false);
    // The boss stays: without it the gate would open and shake the camera.
    g.entities = g.entities.filter((e: any) => e.maxHp);
    g.input.keys.set('ArrowRight', true);
    g.testStep(24);
    const draws: number[] = [];
    const cycles: number[] = [];
    const draw = g.renderer.drawPlayer.bind(g.renderer);
    g.renderer.drawPlayer = (x: number, ...args: unknown[]) => {
      draws.push(x + g.camera.x);
      cycles.push(g.renderer.heroPose.cycle);
      draw(x, ...args);
    };
    g.running = true;
    g.lastTimestamp = g.accumulator = 0;
    const startX = g.player.x;
    const startCycle = g.player.motion.current.cycle;
    const frames = [];
    try {
      for (const tick of [1.25, 1.75, 2.25, 2.75]) {
        g.gameLoop(tick * g.fixedDt);
        cancelAnimationFrame(g.rafId);
        frames.push({ x: g.player.x, cycle: g.player.motion.current.cycle, camera: g.camera.x, time: g.renderer.time });
      }
    } finally {
      g.renderer.drawPlayer = draw;
      g.stop();
    }
    return { startX, startCycle, frames, draws, cycles };
  });
  const { startX, startCycle, frames, draws, cycles } = samples;
  expect(draws).toHaveLength(4);
  expect(frames[0].x).toBeGreaterThan(startX);
  expect(frames[2].time).toBe(frames[0].time + 1);
  for (const i of [0, 2]) {
    expect(frames[i + 1]).toEqual(frames[i]);
    const from = i === 0 ? startX : frames[i - 1].x;
    const cycle = i === 0 ? startCycle : frames[i - 1].cycle;
    const stride = frames[i].cycle - cycle;
    expect(stride).toBeGreaterThan(0);
    expect(cycles[i]).toBeCloseTo(cycle + stride * .25, 6);
    expect(cycles[i + 1]).toBeCloseTo(cycle + stride * .75, 6);
    const dx = frames[i].x - from;
    expect(draws[i]).toBeCloseTo(from + dx * .25);
    expect(draws[i + 1]).toBeCloseTo(from + dx * .75);
  }
});

test('a short jump tap between simulation steps fires once', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__game);
  const state = await page.evaluate(() => {
    const g = (window as any).__game;
    // Pause only the animation loop. stop() also removes keyboard listeners.
    g.running = false;
    cancelAnimationFrame(g.rafId);
    g.startLevelByIndex(0);
    g.setUiPaused(false);
    g.entities.length = 0;
    g.testStep(25);
    const grounded = g.player.onGround;
    const before = g.player.y;
    for (const type of ['keydown', 'keyup']) {
      window.dispatchEvent(new KeyboardEvent(type, { key: 'ArrowUp' }));
    }
    g.testStep(1);
    const jumped = g.player.y < before && g.player.jumpedThisFrame;
    g.testStep(1);
    return { grounded, jumped, repeated: g.input.jumpPressed || g.player.doubleJumpedThisFrame };
  });
  expect(state).toEqual({ grounded: true, jumped: true, repeated: false });
});

test('every hero stands on both shoes at every screen density', async ({ browser }) => {
  for (const deviceScaleFactor of [1, 2]) {
    const page = await browser.newPage({ deviceScaleFactor });
    await page.goto('/');
    await page.waitForFunction(() => !!(window as any).__game);
    const low = await page.evaluate(async () => {
      const g = (window as any).__game, r = g.renderer, result: Record<string, number> = {};
      g.stop();
      g.startLevelByIndex(0);
      g.testStep(2);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = Math.ceil(200 * g.renderScaleX);
      const c = canvas.getContext('2d')!, keep = r.ctx, rest = g.player.motion.current.constructor;
      for (const hero of ['lea', 'fiona', 'stephan', 'vio']) {
        const draw = () => {
          c.setTransform(g.renderScaleX, 0, 0, g.renderScaleX, 0, 0);
          c.clearRect(0, 0, 200, 200);
          r.ctx = c; r.heroPose = new rest(); r.playerFlipAngle = 0;
          r.drawPlayer(74, 80, 52, 80, 1, 0, false, false, 0, false, 0, false, 0, false, false, false, false, 0, 300,
            false, 0, false, 0, 1, hero === 'lea', false, hero === 'stephan', hero === 'vio', false, false);
          r.ctx = keep;
        };
        const lowest = () => {
          const { data, width, height } = c.getImageData(0, 0, canvas.width, canvas.height);
          for (let i = width * height - 1; i >= 0; i--) if (data[i * 4 + 3] > 128) return Math.floor(i / width) / g.renderScaleX;
          return 0;
        };
        for (let k = 0; k < 60; k++) { draw(); if (lowest()) break; await new Promise(f => setTimeout(f, 50)); }
        result[hero] = lowest();
      }
      return result;
    });
    // The floor lies at 160.
    for (const y of Object.values(low)) { expect(y).toBeGreaterThan(157); expect(y).toBeLessThan(162); }
    await page.close();
  }
});

test('the hero cheers in full view before the result card appears', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__game);
  await page.evaluate(() => {
    const g = (window as any).__game;
    g.startLevelByIndex(2);
    g.entities = [];
    const flag = g.level.flagPosition;
    g.player.x = flag.x - 40; g.player.y = 120; g.camera.x = flag.x - 430;
  });
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(() => (window as any).__game.state === 'level_complete');
  await page.keyboard.up('ArrowRight');
  const card = page.locator('[data-testid="levelcomplete-overlay"]');
  expect(await card.count()).toBe(0);
  await page.waitForFunction(() => (window as any).__game.player.motion.current.cheer > .9);
  // Any layer over the scene has to be redrawn or out of the way.
  const clear = await page.evaluate(() => {
    const g = (window as any).__game;
    return !g.isPostActive() || g.post.canvas.style.visibility === 'visible';
  });
  expect(clear).toBe(true);
  // Touched the flag high up in the air, cheers on the ground.
  await page.waitForFunction(() => (window as any).__game.player.onGround, undefined, { timeout: 2000 });
  await expect(card).toBeVisible({ timeout: 4000 });
  await page.evaluate(() => (window as any).__game.goToTitle());
  await page.waitForFunction(() => {
    const g = (window as any).__game;
    return !g.isPostActive() || g.post.canvas.style.visibility === 'hidden';
  });
});

// The ground used to be rounded to whole game pixels while the hero was not:
// it trembled below the shoes at every speed that is no whole number.
test('ground and hero move in equal steps, even with rounded time stamps', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__game);
  const steps = await page.evaluate(() => {
    const g = (window as any).__game, result: number[][] = [];
    const project = g.camera.constructor.prototype.projectActor;
    for (const hz of [60, 120]) {
      g.stop();
      g.startLevelByIndex(0);
      g.setUiPaused(false);
      g.entities.length = 0;
      g.input.keys.set('ArrowRight', true);
      g.testStep(24);
      const gaps: number[] = [];
      g.camera.projectActor = function (actor: unknown, lag: number, out: { x: number }) {
        const at = project.call(this, actor, lag, out);
        if (actor === g.player) gaps.push(at.x - this.worldToScreen(0, 0).x);
        return at;
      };
      g.running = true;
      g.accumulator = 0;
      g.lastTimestamp = 1000;
      for (let i = 1; i <= hz * .4; i++) {
        const before = gaps.length;
        g.gameLoop(Math.round(1000 + i * 1000 / hz));
        cancelAnimationFrame(g.rafId);
        gaps.length = Math.min(gaps.length, before + 1);
      }
      g.stop();
      delete g.camera.projectActor;
      result.push(gaps.slice(3).map((x, i) => x - gaps[i + 2]));
    }
    return result;
  });
  for (const run of steps) {
    expect(run.length).toBeGreaterThan(15);
    expect(Math.min(...run)).toBeGreaterThan(0);
    expect(Math.max(...run) - Math.min(...run)).toBeLessThan(.05);
  }
});

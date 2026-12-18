import { test, expect } from '@playwright/test';

test('120 Hz draws intermediate positions without extra physics steps', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__game);
  const samples = await page.evaluate(() => {
    const g = (window as any).__game;
    g.stop();
    g.startLevelByIndex(0);
    g.setUiPaused(false);
    g.entities.length = 0;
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

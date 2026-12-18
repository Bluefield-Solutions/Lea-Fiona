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
    const draw = g.renderer.drawPlayer.bind(g.renderer);
    g.renderer.drawPlayer = (x: number, ...args: unknown[]) => {
      draws.push(x + g.camera.x);
      draw(x, ...args);
    };
    g.running = true;
    g.lastTimestamp = g.accumulator = 0;
    const startX = g.player.x;
    const frames = [];
    try {
      for (const tick of [1.25, 1.75, 2.25, 2.75]) {
        g.gameLoop(tick * g.fixedDt);
        cancelAnimationFrame(g.rafId);
        frames.push({ x: g.player.x, camera: g.camera.x, time: g.renderer.time });
      }
    } finally {
      g.renderer.drawPlayer = draw;
      g.stop();
    }
    return { startX, frames, draws };
  });
  const { startX, frames, draws } = samples;
  expect(draws).toHaveLength(4);
  expect(frames[0].x).toBeGreaterThan(startX);
  expect(frames[2].time).toBe(frames[0].time + 1);
  for (const i of [0, 2]) {
    expect(frames[i + 1]).toEqual(frames[i]);
    const from = i === 0 ? startX : frames[i - 1].x;
    const dx = frames[i].x - from;
    expect(draws[i]).toBeCloseTo(from + dx * .25);
    expect(draws[i + 1]).toBeCloseTo(from + dx * .75);
  }
});

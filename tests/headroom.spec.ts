import { test, expect } from '@playwright/test';

// Wherever a step or a spring asks for a jump there is room for it: no block
// hangs in the way that could just as well hang elsewhere.
test('nobody bumps their head at a take-off', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/'); await page.waitForFunction(() => !!(window as any).__game);
  const issues = await page.evaluate(async () => {
    const { lowBlocks } = await import(/* @vite-ignore */ '/src/game/course/clearance.ts' as string);
    const g = (window as any).__game, out: string[] = []; g.stop();
    for (let w = 0; w < 20; w++) for (const hero of ['fiona', 'lea', 'vio', 'stephan']) {
      g.setCharacter(hero); g.startLevelByIndex(w);
      const l = g.level, solid = (c: number, r: number) => g.physics.isSolid(c, r);
      for (const q of lowBlocks(l)) {
        if (![8, 10].includes(l.tiles[q.r][q.c])) continue;
        // The roof of a chamber may be low.
        let a = q.c, b = q.c;
        while ([8, 10].includes(l.tiles[q.r][a - 1])) a--;
        while ([8, 10].includes(l.tiles[q.r][b + 1])) b++;
        let roof = solid(a - 1, q.r) || solid(b + 1, q.r);
        for (let c = a; c <= b; c++) roof ||= solid(c, q.r + 1);
        if (roof) continue;
        out.push(`${w + 1} ${l.theme} ${hero} ${JSON.stringify(q)}`);
      }
    }
    return out;
  });
  expect(issues).toEqual([]);
});

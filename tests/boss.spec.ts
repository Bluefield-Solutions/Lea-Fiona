import { test, expect } from '@playwright/test';

// A jump on the head of a boss costs it one life, at any time of the fight and
// wherever on the head; beside the head it costs nothing.
type Any = Record<string, any>;
test('every jump on the head of a boss counts once and ends in a clean bounce', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/');
  await page.waitForFunction(() => !!(window as Any).__game);
  const out = await page.evaluate(() => {
    const g = (window as Any).__game, bad: string[] = []; let hits = 0;
    g.unlockedLevels = 20;
    for (const world of [0, 4, 7, 16]) for (const hero of ['lea', 'stephan']) for (const tall of [false, true])
      for (const act of ['pace', 'ready', 'gap']) for (const off of [-.42, -.2, 0, .2, .42]) for (const speed of [3, 10]) {
        g.selectedCharacter = hero; g.startLevelByIndex(world); g.stop();
        const p = g.player, a = g.level.arena, b = g.entities.find((e: Any) => e.who);
        p.resetMovement(); if (tall) p.applyFire(); p.invincibleTimer = 0;
        p.x = b.x - 170; p.y = b.floor - p.height - 2; g.testStep(4);
        b.act = act; b.clock = 60; b.move = 'leap'; if (act === 'gap') b.dizzy = 60;
        p.x = b.x + b.width * (.5 + off) - p.width / 2; p.y = b.y - p.height - 6; p.velY = speed; p.velX = 0; p.onGround = false;
        const name = [world + 1, hero, tall ? 'tall' : 'small', act, off, speed].join(' '), hp = b.hp;
        g.testStep(12);
        if (b.hp !== hp - 1) bad.push(name + ' life ' + (hp - b.hp));
        else hits++;
        let up = 1e9; for (let f = 0; f < 45; f++) { g.testStep(1); up = Math.min(up, p.y + p.height); }
        if (up > b.floor - b.height - 40) bad.push(name + ' no bounce');
        if (b.hp !== hp - 1) bad.push(name + ' hit twice');
        if (p.isDead || (tall && !p.hasFire)) bad.push(name + ' hurt');
        void a;
      }
    return { bad, hits };
  });
  expect(out.bad).toEqual([]); expect(out.hits).toBe(480);
});

test('beside the head nothing counts, and a fall writes no line twice', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as Any).__game);
  const out = await page.evaluate(() => {
    const g = (window as Any).__game; g.selectedCharacter = 'lea'; g.startLevelByIndex(0); g.stop();
    const p = g.player, b = g.entities.find((e: Any) => e.who), lines: string[] = [], make = g.acquireFloatingText.bind(g);
    g.acquireFloatingText = (x: number, y: number, t: string, s: number) => { lines.push(t); return make(x, y, t, s); };
    const place = () => { p.resetMovement(); p.x = b.x - 170; p.y = b.floor - p.height - 2; g.testStep(4); b.act = 'pace'; b.clock = 99; };
    place(); p.x = b.x - p.width + 14; p.y = b.y + b.height * .45 - p.height; p.velY = 6; p.onGround = false; g.testStep(6);
    const side = b.hp;
    // Down to the second phase, then the hero falls in the middle of it.
    place(); p.invincibleTimer = 0; b.hp = 2; g.testStep(30); lines.length = 0;
    p.lives = 5; p.invincibleTimer = 0; p.die(); g.testStep(110);
    return { side, lines: lines.filter(t => /welle/.test(t)).length };
  });
  expect(out.side).toBe(3); expect(out.lines).toBeLessThan(2);
});

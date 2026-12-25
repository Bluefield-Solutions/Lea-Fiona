import { test, expect } from '@playwright/test';

// Letting go of a swinging vine: one press, in the direction of the swing, to
// the next vine, whatever the moment and without touching the direction keys.
type Any = Record<string, any>;
for (const world of [0, 13]) test(`one press flies to the next vine in world ${world + 1}`, async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as Any).__game);
  const seen = await page.evaluate(world => {
    const g = (window as Any).__game, T = 32, sum = { tries: 0, next: 0, same: 0, back: 0, fell: 0, kept: 0 };
    g.unlockedLevels = 20; g.selectedCharacter = 'lea';
    const hang = (i: number, ticks: number) => {
      g.startLevelByIndex(world); g.stop(); g.testStep(2);
      const p = g.player, v = g.level.swingRopes[i];
      g.entities = []; p.invincibleTimer = 99999; p.resetMovement();
      p.x = v.col * T; p.y = v.row * T + v.len; p.onGround = false; p.isVineSwinging = true; p.vineIndex = i; p.vineTimer = 5;
      g.testStep(ticks);
      return p;
    };
    const ropes = (g.startLevelByIndex(world), g.stop(), g.level.swingRopes);
    for (let i = 0; i < ropes.length; i++) for (let ph = 0; ph < 12; ph++) {
      const p = hang(i, 20 + ph * 11);
      g.input.keys.set(' ', true); g.testStep(3); g.input.keys.set(' ', false);
      const way = p.vineReleaseDir, x = p.x;
      const there = ropes.some((r: Any, k: number) => k !== i && (r.col - ropes[i].col) * way > 0 && Math.abs(r.col - ropes[i].col) < 9);
      if (there) sum.tries++;
      for (let f = 0; f < 150; f++) {
        g.testStep(1);
        if (p.isDead) { sum.fell++; break; }
        if (p.isVineSwinging) { if (p.vineIndex === i) sum.same++; else if (there && (ropes[p.vineIndex].col - ropes[i].col) * way > 0) sum.next++; break; }
        if (p.onGround) { if ((p.x - x) * way < 0) sum.back++; break; }
      }
    }
    // Jump is still held when the hand reaches the vine: the hero hangs on.
    const p = hang(0, 1); p.isVineSwinging = false; p.vineIndex = -1; g.input.keys.set(' ', true);
    g.testStep(60); sum.kept = +p.isVineSwinging; g.input.keys.clear();
    return sum;
  }, world);
  expect(seen.tries).toBeGreaterThan(20);
  expect(seen.next / seen.tries).toBeGreaterThan(.93);
  expect(seen).toMatchObject({ same: 0, back: 0, fell: 0, kept: 1 });
});

// A tall hero once stood in the ground with both feet inside the lowest barrel:
// every shot ended at once and the hero hung above it for good.
for (const world of [0, 7, 14]) test(`every barrel in world ${world + 1} shoots, small, tall and ducking`, async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as Any).__game);
  const bad = await page.evaluate(world => {
    const g = (window as Any).__game, out: string[] = [], list = () => g.level.journey.devices.filter((d: Any) => d.aim !== undefined && d.tx !== undefined);
    g.unlockedLevels = 20;
    for (const hero of ['lea', 'stephan']) for (const form of ['small', 'tall', 'ducking']) {
      g.selectedCharacter = hero; g.startLevelByIndex(world); g.stop();
      for (let i = 0, n = list().length; i < n; i++) {
        g.startLevelByIndex(world); g.stop(); g.testStep(1);
        const all = list(), d = all[i], p = g.player, name = `${hero} ${form} ${i}`;
        g.entities = []; p.resetMovement();
        if (form !== 'small') p.applyFire();
        const height = p.height;
        if (form === 'ducking') { p.isDucking = true; p.height = p.poweredDuckHeight; }
        p.x = d.x - p.width / 2; p.y = d.y - p.height / 2; p.onGround = false; g.testStep(3);
        if (!d.inside || !p.concealed) { out.push(name + ' not in'); continue; }
        if (p.height !== height) out.push(name + ' stays small');
        for (let f = 0; f < 240 && d.inside; f++) g.testStep(1);
        const next = all.find((o: Any) => Math.hypot(o.x - d.tx, o.y - d.ty) < 8);
        let there = false;
        for (let f = 0; f < 120 && !there; f++) { g.testStep(1); there = next ? next.inside > 0 : p.onGround && Math.abs(p.x - d.x) > 90; }
        if (!there) out.push(name + ' does not arrive');
      }
    }
    return out;
  }, world);
  expect(bad).toEqual([]);
});

test('steps that grow over a pit carry whoever simply walks on', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as Any).__game);
  const out = await page.evaluate(() => {
    const g = (window as Any).__game, bad: string[] = []; let n = 0; g.unlockedLevels = 20;
    const list = () => (g.level.journey?.devices ?? []).filter((d: Any) => d.cells && d.pace !== undefined);
    for (let w = 0; w < 20; w++) for (const hero of ['lea', 'stephan']) for (const run of [false, true]) {
      g.selectedCharacter = hero; g.startLevelByIndex(w); g.stop();
      for (let i = 0, all = list().length; i < all; i++) {
        g.startLevelByIndex(w); g.stop(); g.testStep(1);
        const d = list()[i], p = g.player, c = d.cells[0];
        if (g.physics.isSolid(c.c, g.level.groundRow)) continue;
        g.entities = []; p.resetMovement(); p.invincibleTimer = 9999; p.x = d.x - 90; p.y = g.floorY - p.height - 2; g.testStep(20);
        g.input.keys.set('ArrowRight', true); if (run) g.input.keys.set('Shift', true);
        let there = false;
        for (let f = 0; f < 260 && !there && p.y + p.height < g.floorY + 40; f++) { g.testStep(1); there = p.onGround && p.x + p.width / 2 > (c.c + 1.3) * 32; }
        g.input.keys.clear(); n++; if (!there) bad.push(`${w + 1} ${hero} ${run} ${i}`);
      }
    }
    return { bad, n };
  });
  expect(out.n).toBeGreaterThan(15); expect(out.bad).toEqual([]);
});

test('a broken rail gives time to leap, the fallen car is back after a rescue', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as Any).__game);
  const out = await page.evaluate(() => {
    const g = (window as Any).__game, res: Any[] = []; g.unlockedLevels = 20;
    for (const world of [1, 7]) for (const hero of ['fiona', 'stephan']) {
      g.selectedCharacter = hero; g.startLevelByIndex(world); g.stop(); g.testStep(1);
      const p = g.player, cars = g.level.journey.rides.filter((r: Any) => r.lines?.[0].bare), a = cars.findIndex((r: Any) => r.drop > 0);
      const [one, two, three] = cars.slice(a, a + 3); g.entities = g.entities.filter((e: Any) => e.skin);
      p.resetMovement(); p.invincibleTimer = 9999; p.x = one.x + 50; p.y = one.y - p.height - 4;
      let time = 0; const leap = (from: Any, to: Any) => {
        for (let f = 0; f < 1500 && !from.sinking; f++) g.testStep(1);
        time = from.drop; g.input.keys.set('ArrowRight', true);
        let jumped = false;
        for (let f = 0; f < 130 && !to.going; f++) {
          if (!jumped && p.x + p.width / 2 > from.x + from.width - 34) { g.input.keys.set(' ', true); jumped = true; }
          g.testStep(1);
        }
        g.input.keys.clear(); return to.going > 0;
      };
      const first = leap(one, two), second = leap(two, three);
      for (let f = 0; f < 900 && !three.done; f++) g.testStep(1);
      const end = three.done > 0 && !p.isDead && p.y < g.floorY;
      one.home(); res.push([first, second, end, time >= 40, one.sinking]);
    }
    return res;
  });
  for (const r of out) expect(r).toEqual([true, true, true, true, 0]);
});

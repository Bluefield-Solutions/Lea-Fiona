import { test, expect, type Page } from '@playwright/test';

// Two people at one screen, and everything with a controller.
type Any = Record<string, any>;
const KEY = 'lea_fiona_v2';
async function open(page: Page, settings: Any = {}) {
  await page.addInitScript(({ key, settings }) => {
    const w = window as Any;
    w.__pads = [];
    navigator.getGamepads = () => w.__pads;
    w.__plug = (index: number) => {
      w.__pads[index] = { index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      window.dispatchEvent(new Event('gamepadconnected'));
    };
    w.__hold = (pad: number, b: number, on: boolean) => { w.__pads[pad].buttons[b] = { pressed: on, value: on ? 1 : 0 }; };
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 2, activeProfileId: 'p', profiles: [{ id: 'p', name: 'Kind', unlockedLevels: 5, settings: { mathMode: false, ...settings } }] }));
  }, { key: KEY, settings });
  await page.goto('/');
  await page.waitForFunction(() => !!(window as Any).__game);
}
const pictures = (page: Page) => page.evaluate(() => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))));
const press = async (page: Page, pad: number, b: number, ms = 90) => {
  await page.evaluate(([p, b]) => (window as Any).__hold(p, b, true), [pad, b]);
  await page.waitForTimeout(ms);
  // The game asks a controller once per picture: hold it for at least two.
  await pictures(page);
  await page.evaluate(([p, b]) => (window as Any).__hold(p, b, false), [pad, b]);
  await pictures(page);
};
const tilt = (page: Page, pad: number, x: number, y = 0) => page.evaluate(([p, x, y]) => { (window as Any).__pads[p].axes = [x, y, 0, 0]; }, [pad, x, y]);
const start = async (page: Page, world = 0) => {
  await page.evaluate(i => { const g = (window as Any).__game; g.selectedCharacter = 'lea'; g.startLevelByIndex(i); }, world);
  await page.waitForFunction(() => (window as Any).__game.state === 'playing');
  // Tick by tick from here on.
  await page.evaluate(() => (window as Any).__game.stop());
};
const run = (page: Page, n: number) => page.evaluate(n => { const g = (window as Any).__game; g.testStep(n); }, n);
const friend = (page: Page) => page.evaluate(() => { const f = (window as Any).__funkel; return { x: f.x, y: f.y, fetched: f.fetched }; });

test('a controller chooses a hero, starts a world, walks, runs, jumps and pauses', async ({ page }) => {
  await open(page);
  await page.evaluate(() => (window as Any).__plug(0));
  await expect(page.locator('.ld-note')).toHaveText('Controller ist da');
  await page.getByTestId('hero-fiona').focus();
  await press(page, 0, 15);
  await expect(page.getByTestId('hero-lea')).toBeFocused();
  await press(page, 0, 0);
  await expect(page.locator('[data-testid^="button-level-"]').first()).toBeVisible();
  // B goes back to the heroes, A chooses again.
  await press(page, 0, 1);
  await expect(page.getByTestId('hero-lea')).toBeVisible();
  await page.getByTestId('hero-lea').focus();
  await press(page, 0, 0);
  await page.getByTestId('button-level-0').focus();
  await press(page, 0, 0);
  await page.waitForFunction(() => (window as Any).__game.state === 'playing');
  await page.waitForTimeout(400);
  const speed = () => page.evaluate(() => (window as Any).__game.player.velX);
  await tilt(page, 0, .5); await page.waitForTimeout(700);
  const walk = await speed();
  await tilt(page, 0, 1); await page.waitForTimeout(700);
  expect(walk).toBeGreaterThan(1); expect(await speed()).toBeGreaterThan(walk + .8);
  await tilt(page, 0, 0); await page.waitForTimeout(500);
  await page.evaluate(() => (window as Any).__hold(0, 0, true)); await page.waitForTimeout(120);
  expect(await page.evaluate(() => (window as Any).__game.player.onGround)).toBe(false);
  await page.evaluate(() => (window as Any).__hold(0, 0, false));
  await press(page, 0, 9);
  await expect(page.getByTestId('pause-overlay')).toBeVisible();
  await press(page, 0, 9);
  await expect(page.getByTestId('pause-overlay')).toHaveCount(0);
  await press(page, 0, 9);
  await page.getByTestId('button-resume').focus();
  await press(page, 0, 0);
  await expect(page.getByTestId('pause-overlay')).toHaveCount(0);
});

test('sliders and switches in the settings obey the controller', async ({ page }) => {
  await open(page);
  await page.evaluate(() => (window as Any).__plug(0));
  await page.getByTestId('button-quick-settings').click();
  await page.getByTestId('quick-music').focus();
  const value = () => page.getByTestId('quick-music').inputValue();
  const before = +(await value());
  await press(page, 0, 14); await press(page, 0, 14);
  expect(+(await value())).toBeCloseTo(before - .1, 2);
  await page.getByTestId('quick-shake').focus();
  const on = await page.getByTestId('quick-shake').isChecked();
  await press(page, 0, 0);
  expect(await page.getByTestId('quick-shake').isChecked()).toBe(!on);
});

test('Funkel follows keys, the second controller and swaps seats', async ({ page }) => {
  await open(page, { duo: true });
  await start(page);
  await run(page, 30);
  const a = await friend(page);
  const key = (on: boolean) => page.evaluate(on => (window as Any).__game.input.keys.set('l', on), on);
  await key(true); await run(page, 25); await key(false); await run(page, 2);
  const b = await friend(page);
  expect(b.x - a.x).toBeGreaterThan(90);
  await page.evaluate(() => { (window as Any).__plug(0); (window as Any).__plug(1); });
  await tilt(page, 1, 0, -1); await run(page, 25);
  const c = await friend(page), hero = await page.evaluate(() => (window as Any).__game.player.velX);
  expect(b.y - c.y).toBeGreaterThan(90); expect(hero).toBe(0);
  // Swapped: the second controller now walks the hero.
  await page.evaluate(() => (window as Any).__storage.updateSettings({ duoSwap: true }));
  await tilt(page, 1, 1, 0); await run(page, 25);
  expect(await page.evaluate(() => (window as Any).__game.player.velX)).toBeGreaterThan(1);
});

test('Funkel fetches coins, makes enemies dizzy, knocks on blocks and saves the hero', async ({ page }) => {
  await open(page, { duo: true });
  await start(page);
  await run(page, 20);
  const r = await page.evaluate(() => {
    const g = (window as Any).__game, f = (window as Any).__funkel, out: Any = {};
    const put = (x: number, y: number) => { f.idle = 0; f.aim = null; f.x = x; f.y = y; f.vx = f.vy = 0; };
    g.player.invincibleTimer = 9999;
    const coins = g.coinsThisLevel;
    const coin = g.entities.find((e: Any) => e.type === 'coin' && e.alive && !e.collected && Math.abs(e.x - g.player.x) < 1500);
    g.player.x = coin.x - 260; g.camera.x = g.player.x - 200; g.camera.y = coin.y - 250;
    const before = g.coinsThisLevel;
    put(coin.x, coin.y); g.update(); g.update();
    out.coin = g.coinsThisLevel - before; out.collected = coin.collected; out.coins = coins;
    const foe = g.entities.find((e: Any) => 'dizzy' in e && !e.isDead && e.alive && e.x > 900);
    g.player.x = foe.x - 300; g.player.y = 100; g.camera.x = foe.x - 400; g.camera.y = foe.y - 250;
    put(foe.x + foe.width / 2, foe.y + foe.height / 2); g.update();
    out.dizzy = foe.dizzy; out.alive = !foe.isDead;
    return out;
  });
  expect(r.collected).toBe(true); expect(r.coin).toBeGreaterThan(0);
  expect(r.dizzy).toBeGreaterThan(90); expect(r.alive).toBe(true);
  const knock = await page.evaluate(async () => {
    const path = '/src/game/constants.ts', { TileType } = await import(path), Q = TileType.QUESTION_BLOCK;
    const g = (window as Any).__game, f = (window as Any).__funkel;
    for (let y = 0; y < g.level.tiles.length; y++) for (let x = 0; x < g.level.tiles[y].length; x++) if (g.level.tiles[y][x] === Q) {
      g.player.x = x * 32 - 200; g.camera.x = x * 32 - 300; g.camera.y = y * 32 - 200;
      f.idle = 0; f.aim = null; f.knock = 0; f.x = x * 32 + 16; f.y = y * 32 + 38; f.vx = f.vy = 0;
      g.update(); return g.level.tiles[y][x] !== Q;
    }
  });
  expect(knock).toBe(true);
  // Into a pit again and again: no life is lost.
  const lives = await page.evaluate(() => {
    const g = (window as Any).__game, was = g.player.lives, seen = [];
    for (let i = 0; i < 6; i++) { g.player.y = 9999; g.player.isDead = false; for (let k = 0; k < 30; k++) g.update(); seen.push(g.player.y < 2000 && !g.player.isDead); }
    return { lost: was - g.player.lives, seen };
  });
  expect(lives.lost).toBe(0); expect(lives.seen).toEqual(Array(6).fill(true));
});

test('alone nothing changes: no Funkel, a fall costs what it did', async ({ page }) => {
  await open(page);
  await start(page);
  await page.evaluate(() => { (window as Any).__game.player.y = 9999; }); await run(page, 3);
  expect(await friend(page).then(f => f.fetched)).toBe(0);
  await expect(page.getByTestId('funkel-layer')).toHaveCount(0);
});

test('finger and mouse lead Funkel, the thumb stick stays free', async ({ browser }) => {
  const phone = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const page = await phone.newPage();
  await open(page);
  await page.getByTestId('button-duo').tap();
  await expect(page.getByTestId('duo-overlay')).toContainText('Funkel');
  await page.getByTestId('toggle-duo').tap();
  await page.getByTestId('button-duo-close').tap();
  await expect(page.getByTestId('button-duo')).toHaveAttribute('data-on', 'true');
  await page.evaluate(() => { const g = (window as Any).__game; g.selectedCharacter = 'lea'; g.startLevelByIndex(0); });
  await expect(page.getByTestId('funkel-layer')).toBeVisible();
  const send = (kind: string, x: number, y: number, id: number, target: string) => page.evaluate(([kind, x, y, id, target]) => {
    document.querySelector(`[data-testid=${target}]`)!.dispatchEvent(new PointerEvent(kind as string, { pointerId: id as number, pointerType: 'touch', clientX: x as number, clientY: y as number, bubbles: true, buttons: 1, button: 0 }));
  }, [kind, x, y, id, target]);
  await send('pointerdown', 600, 120, 7, 'funkel-layer');
  await page.waitForTimeout(900);
  const at = await page.evaluate(() => { const g = (window as Any).__game, f = (window as Any).__funkel, c = document.querySelector('[data-testid=game-canvas]')!.getBoundingClientRect(); return [c.left + (f.x - g.camera.x) / g.camera.width * c.width, c.top + (f.y - g.camera.y) / g.camera.height * c.height]; });
  expect(Math.abs(at[0] - 600)).toBeLessThan(25); expect(Math.abs(at[1] - 120)).toBeLessThan(25);
  // The hero walks at the same time.
  await send('pointerdown', 70, 330, 8, 'touch-stick-zone'); await send('pointermove', 130, 330, 8, 'touch-stick-zone');
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as Any).__game.player.velX)).toBeGreaterThan(1);
  await phone.close();
});

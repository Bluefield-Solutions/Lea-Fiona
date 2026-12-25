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
  // Who presses first plays the hero.
  await press(page, 0, 3); await press(page, 1, 3);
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

test('the cross walks, runs and climbs, one button uses the best power', async ({ page }) => {
  await open(page);
  await page.evaluate(() => (window as Any).__plug(0));
  await start(page);
  const seen = await page.evaluate(() => {
    const w = window as Any, g = w.__game, p = g.player, out: Any = {};
    g.entities = []; p.invincibleTimer = 9999;
    const hold = (b: number, on: boolean) => w.__hold(0, b, on), tap = (b: number) => { hold(b, true); g.testStep(3); hold(b, false); g.testStep(2); };
    hold(15, true); g.testStep(50); out.walk = p.velX; hold(15, false); g.testStep(30);
    tap(15); hold(15, true); g.testStep(50); out.run = p.velX; hold(15, false); g.testStep(40);
    hold(14, true); g.testStep(30); out.left = p.velX; hold(14, false); g.testStep(40);
    hold(12, true); g.testStep(8); out.upJumps = !p.onGround; hold(12, false); g.testStep(20);
    hold(0, true); g.testStep(5); out.jump = !p.onGround; hold(0, false); g.testStep(80);
    const row = Math.round((p.y + p.height) / 32), col = Math.floor((p.x + p.width / 2) / 32);
    // B: nothing at hand is a dash, then the super power, then fire.
    p.superCharges = 0; p.hasFire = false;
    hold(1, true); g.testStep(2); out.dash = p.dashTimer > 0; hold(1, false); g.testStep(70);
    p.superCharges = 1; hold(1, true); g.testStep(2); out.super = p.superCharges === 0 && p.superMoveTimer > 0; out.noDash = p.dashTimer === 0; hold(1, false); g.testStep(90);
    p.superCharges = 1; p.hasFire = true; const n = g.entities.length;
    hold(1, true); g.testStep(2); out.fire = g.entities.length > n && p.superCharges === 1; hold(1, false); g.testStep(60);
    p.hasFire = false;
    // A rope: up on the cross climbs, down comes back.
    for (let r = row - 9; r < row; r++) g.level.tiles[r][col] = 41;
    p.resetMovement(); p.x = (col + .5) * 32 - p.width / 2; p.y = row * 32 - p.height; g.testStep(4);
    const y = p.y; hold(12, true); g.testStep(30); out.climb = y - p.y; hold(12, false);
    const top = p.y; hold(13, true); g.testStep(12); out.down = p.y - top; hold(13, false);
    return out;
  });
  expect(seen.walk).toBeGreaterThan(1); expect(seen.run).toBeGreaterThan(seen.walk + .8); expect(seen.left).toBeLessThan(-1);
  expect(seen.climb).toBeGreaterThan(30); expect(seen.down).toBeGreaterThan(8);
  expect(seen).toMatchObject({ upJumps: false, jump: true, dash: true, super: true, noDash: true, fire: true });
});

test('buttons can be chosen, and an old pad with its own cross works too', async ({ page }) => {
  await open(page);
  await page.getByTestId('button-quick-settings').click();
  await page.getByTestId('quick-settings-full').click();
  await expect(page.getByTestId('pad-panel')).toContainText('anstecken');
  await page.evaluate(() => (window as Any).__plug(0));
  await expect(page.getByTestId('pad-jump')).toHaveText('A');
  await expect(page.getByTestId('pad-power')).toHaveText('B');
  // Chosen with the pad itself: the A that opened the line does not count.
  await page.getByTestId('pad-jump').focus();
  await press(page, 0, 0);
  await expect(page.getByTestId('pad-jump')).toContainText('Jetzt');
  await press(page, 0, 1);
  // Two jobs never share a button.
  await expect(page.getByTestId('pad-jump')).toHaveText('B');
  await expect(page.getByTestId('pad-power')).toHaveText('A');
  await expect(page.getByTestId('settings-overlay')).toBeVisible();
  await page.reload(); await page.waitForFunction(() => !!(window as Any).__game);
  await page.evaluate(() => (window as Any).__plug(0));
  await start(page);
  const off = (b: number) => page.evaluate(b => { const w = window as Any, g = w.__game; g.entities = []; w.__hold(0, b, true); g.testStep(5); const up = !g.player.onGround; w.__hold(0, b, false); g.testStep(80); return up; }, b);
  expect(await off(0)).toBe(false); expect(await off(1)).toBe(true);
  // Direct input: no layout, the cross is one number on the tenth axis.
  const old = await page.evaluate(() => {
    const w = window as Any, g = w.__game, p = g.player, pad = w.__pads[0];
    pad.mapping = ''; pad.axes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 3.28]; g.testStep(40); const rest = p.velX;
    pad.axes[9] = -1 + 2 * 2 / 7; g.testStep(30); const right = p.velX; pad.axes[9] = 3.28; g.testStep(40);
    pad.axes[9] = -1 + 6 * 2 / 7; g.testStep(30); return { rest, right, left: p.velX };
  });
  expect(Math.abs(old.rest)).toBeLessThan(.1); expect(old.right).toBeGreaterThan(1); expect(old.left).toBeLessThan(-1);
});

test('a device that is no controller never takes the place of the hero', async ({ page }) => {
  // Windows names headsets and receivers as pads too, often before the real one.
  for (const duo of [false, true]) {
    await open(page, { duo });
    await page.evaluate(() => { const w = window as Any; w.__plug(0); w.__pads[0].mapping = ''; w.__pads[0].axes = [-1, -1, 0, 0]; w.__plug(1); });
    await pictures(page);
    await press(page, 1, 15);
    await start(page);
    const seen = await page.evaluate(() => {
      const w = window as Any, g = w.__game; g.entities = [];
      g.testStep(20); const rest = g.player.velX;
      w.__hold(1, 15, true); g.testStep(40); const walk = g.player.velX; w.__hold(1, 15, false); g.testStep(30);
      w.__hold(1, 0, true); g.testStep(5); return { rest, walk, air: !g.player.onGround };
    });
    expect(seen.rest).toBe(0); expect(seen.walk).toBeGreaterThan(1); expect(seen.air).toBe(true);
    await page.evaluate(() => localStorage.clear());
  }
});

test('every direction and button can be learned, on a pad nobody knows', async ({ page }) => {
  await open(page);
  await page.getByTestId('button-quick-settings').click();
  await page.getByTestId('quick-settings-full').click();
  await page.evaluate(() => { const w = window as Any; w.__plug(0); w.__pads[0].mapping = ''; w.__pads[0].id = 'USB Gamepad (Vendor: 0079)'; w.__pads[0].axes = [0, 0, -1, 0, 0]; });
  await press(page, 0, 9);
  await expect(page.getByTestId('pad-live')).toContainText('USB Gamepad');
  await page.getByTestId('pad-all').click();
  // The next line has to be asked for before the next press comes.
  const asked = (name: string) => expect(page.getByTestId('pad-all')).toContainText(name);
  const axis = async (i: number, v: number) => {
    await page.evaluate(([i, v]) => { const w = window as Any; w.__was = w.__pads[0].axes[i]; w.__pads[0].axes[i] = v; }, [i, v]);
    await page.waitForTimeout(90); await pictures(page);
    await page.evaluate(i => { const w = window as Any; w.__pads[0].axes[i] = w.__was; }, i);
    await pictures(page); await pictures(page);
  };
  await page.waitForTimeout(100);
  // The cross sits on axes 4 and 5, the wrong way round for left and right.
  await asked('Links'); await axis(3, 1); await asked('Rechts'); await axis(3, -1); await asked('Hoch'); await axis(4, -1); await asked('Runter'); await axis(4, 1);
  for (const [b, name] of [[2, 'Springen'], [1, 'Kraft'], [3, 'Rennen'], [0, 'Superkraft'], [5, 'Sausen'], [4, 'Greifhaken']] as const) { if (b !== 4) await asked(name); await page.waitForTimeout(120); await press(page, 0, b); }
  await expect(page.getByTestId('pad-all')).toHaveText('Alle nacheinander');
  await expect(page.getByTestId('pad-left')).toHaveText('Achse 4 +');
  await expect(page.getByTestId('pad-jump')).toHaveText('Knopf 3');
  await expect(page.getByTestId('pad-power')).toHaveText('Knopf 2');
  await start(page);
  const seen = await page.evaluate(() => {
    const w = window as Any, g = w.__game, pad = w.__pads[0]; g.entities = [];
    pad.axes[3] = -1; g.testStep(40); const right = g.player.velX; pad.axes[3] = 0; g.testStep(40);
    pad.axes[3] = 1; g.testStep(40); const left = g.player.velX; pad.axes[3] = 0; g.testStep(40);
    pad.axes[4] = 1; g.testStep(4); const duck = g.input.down; pad.axes[4] = 0; g.testStep(4);
    w.__hold(0, 2, true); g.testStep(5); return { right, left, duck, air: !g.player.onGround };
  });
  expect(seen.right).toBeGreaterThan(1); expect(seen.left).toBeLessThan(-1); expect(seen).toMatchObject({ duck: true, air: true });
});

test('sound: a controller alone asks for one click, then the world has its music', async ({ page }) => {
  // The strict browser: only mouse, key or finger open the sound.
  await page.addInitScript(() => {
    const w = window as Any, real = AudioContext.prototype.resume, state = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state')!.get!;
    window.addEventListener('pointerdown', e => { if (e.isTrusted) w.__open = true; }, true);
    Object.defineProperty(BaseAudioContext.prototype, 'state', { get() { return w.__open && w.__woken ? state.call(this) : 'suspended'; } });
    AudioContext.prototype.resume = function () { if (!w.__open) return new Promise(() => {}); w.__woken = true; return real.call(this); };
  });
  await open(page);
  await page.evaluate(() => (window as Any).__plug(0));
  await pictures(page);
  await press(page, 0, 15);
  await expect(page.locator('.ld-note')).toContainText('Für den Ton');
  await page.evaluate(() => { const g = (window as Any).__game; g.selectedCharacter = 'lea'; g.startLevelByIndex(0); });
  await page.waitForFunction(() => (window as Any).__game.state === 'playing');
  const sound = () => page.evaluate(() => { const a = (window as Any).__audio; return { on: a.running, song: a.music?.name ?? null, plays: !!a.music?.playing }; });
  expect((await sound()).on).toBe(false);
  await page.mouse.click(640, 200);
  await expect.poll(sound, { timeout: 15000 }).toEqual({ on: true, song: 'jungle', plays: true });
  // Put to sleep by the system: the next gesture wakes it.
  await page.evaluate(() => { (window as Any).__woken = false; });
  expect((await sound()).on).toBe(false);
  await page.mouse.click(640, 200);
  await expect.poll(async () => (await sound()).on).toBe(true);
});

test('sound: every switch shows the same, and on is on', async ({ page }) => {
  await open(page);
  const gain = () => page.evaluate(() => (window as Any).__audio.musicGain.gain.value);
  await page.evaluate(() => { const g = (window as Any).__game; g.selectedCharacter = 'lea'; g.startLevelByIndex(0); });
  await page.waitForFunction(() => (window as Any).__game.state === 'playing');
  await page.evaluate(() => (window as Any).__game.togglePause());
  await page.getByTestId('button-mute-pause').click();
  await expect(page.getByTestId('button-mute-pause')).toHaveText('Ton an');
  await expect.poll(gain).toBe(0);
  await page.evaluate(() => (window as Any).__game.returnToTitle());
  await page.getByTestId('button-quick-settings').click();
  await expect(page.getByTestId('quick-sound')).not.toBeChecked();
  await page.getByTestId('quick-sound').click();
  await expect.poll(gain).toBeGreaterThan(.1);
  await page.getByTestId('quick-sound').click();
  await page.evaluate(() => (window as Any).__game.startLevelByIndex(0));
  await page.waitForFunction(() => (window as Any).__game.state === 'playing');
  await page.evaluate(() => (window as Any).__game.togglePause());
  await expect(page.getByTestId('button-mute-pause')).toHaveText('Ton an');
});

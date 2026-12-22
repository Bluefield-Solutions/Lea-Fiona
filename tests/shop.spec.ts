import { test, expect, type Page } from '@playwright/test';

// The shop: buying, trying on, saving, taking over old purchases, the effect
// of every gadget and the visit after a level.
const KEY = 'lea_fiona_v2';
type Any = Record<string, any>;
async function open(page: Page, profile: Any = {}) {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(({ key, profile }) => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({ version: 2, activeProfileId: 'p', profiles: [{ id: 'p', name: 'Kind', unlockedLevels: 20, settings: { mathMode: false }, ...profile }] }));
  }, { key: KEY, profile });
  await page.goto('/');
  await page.waitForFunction(() => !!(window as Any).__game);
  return errors;
}
const saved = async (page: Page) => {
  await page.waitForTimeout(300);
  return page.evaluate(k => JSON.parse(localStorage.getItem(k)!).profiles[0], KEY);
};

test('buys clothes, wears them in the level and keeps them after a reload', async ({ page }) => {
  const errors = await open(page, { totalCoins: 300 });
  await page.getByTestId('hero-lea').click();
  await page.getByTestId('title-shop').click();
  await expect(page.getByTestId('shop-coins')).toHaveText('300');
  await page.getByTestId('shop-top-turn').click();
  await page.getByTestId('shop-farbe-rot').click();
  await page.getByTestId('shop-muster-punkte').click();
  await expect(page.getByTestId('shop-buy')).toContainText('115');
  await page.getByTestId('shop-tab-hat').click();
  await page.getByTestId('shop-hut-cap').click();
  await page.getByTestId('shop-buy').click();
  await expect(page.getByTestId('shop-coins')).toHaveText('145');
  await expect(page.getByTestId('shop-buy')).toHaveCount(0);
  await page.getByTestId('shop-look-0').click();
  await page.getByTestId('button-shop-close').click();
  const p = await saved(page);
  expect(p.outfits.lea).toEqual({ top: { piece: 'top-turn', a: 'rot', print: 'punkte' }, hat: 'hut-cap' });
  expect(p.looks.lea[0]).toEqual(p.outfits.lea);
  expect(p.totalCoins).toBe(145);

  await page.reload();
  await page.waitForFunction(() => !!(window as Any).__game);
  const worn = await page.evaluate(() => {
    const g = (window as Any).__game; g.stop();
    g.setCharacter('lea'); g.startLevelByIndex(3);
    const lea = g.renderer.heroOutfit; g.testStep(30); g.render(0);
    g.setCharacter('fiona'); g.startLevelByIndex(4);
    return { lea, fiona: g.renderer.heroOutfit };
  });
  expect(worn.lea.hat).toBe('hut-cap');
  expect(worn.fiona).toEqual({});
  expect(errors).toEqual([]);
});

test('trying on is free and unpaid things go back', async ({ page }) => {
  await open(page, { totalCoins: 20 });
  await page.getByTestId('hero-fiona').click();
  await page.getByTestId('title-shop').click();
  await page.getByTestId('shop-tab-back').click();
  await page.getByTestId('shop-ruecken-fee').click();
  await expect(page.getByTestId('shop-buy')).toContainText('110');
  await page.getByTestId('shop-buy').click();
  await expect(page.getByTestId('shop-note')).toContainText('fehlen noch 110');
  await page.getByTestId('button-shop-close').click();
  const p = await saved(page);
  expect(p.totalCoins).toBe(20);
  expect(p.outfits?.fiona ?? {}).toEqual({});
  // A free colour is worn at once.
  await page.getByTestId('title-shop').click();
  await page.getByTestId('shop-tab-shoes').click();
  await page.getByTestId('shop-farbe-gelb').click();
  await page.getByTestId('button-shop-close').click();
  expect((await saved(page)).outfits.fiona).toEqual({ shoes: { a: 'gelb' } });
});

test('takes over what was bought in the old boutique', async ({ page }) => {
  await open(page, { totalCoins: 5, ownedCosmetics: ['cap'], equippedCosmetic: 'cap', wardrobeOwned: ['cap', 'herzbrille', 'schleife'], wardrobeEquipped: { kopf: 'cap', brille: 'herzbrille' } });
  const fit = await page.evaluate(() => { const g = (window as Any).__game; g.stop(); g.setCharacter('vio'); g.startLevelByIndex(0); return g.renderer.heroOutfit; });
  expect(fit).toEqual({ hat: 'hut-cap', glasses: 'brille-herz' });
  await page.evaluate(() => (window as Any).__game.returnToTitle());
  await page.getByTestId('hero-vio').click();
  await page.getByTestId('title-shop').click();
  await page.getByTestId('shop-tab-neck').click();
  await expect(page.getByTestId('shop-hals-fliege')).toHaveAttribute('data-own', 'true');
  await page.getByTestId('shop-tab-hat').click();
  await expect(page.getByTestId('shop-hut-schleife')).toHaveAttribute('data-own', 'true');
});

for (const gadget of ['magnet', 'blase', 'ballon', 'schirm', 'herz', 'klee', 'kompass']) test('gadget works: ' + gadget, async ({ page }) => {
  const errors = await open(page, { totalCoins: 0, wardrobeOwned: ['ding-' + gadget], gadget });
  const r = await page.evaluate(gadget => {
    const g = (window as Any).__game; g.stop(); g.setCharacter('stephan'); g.startLevelByIndex(0);
    const p = g.player, out: Record<string, any> = { shield: p.shieldCharges, saves: g.safe.saves, lives: p.lives };
    g.render(0);
    if (gadget === 'schirm') {
      const fall = (held: boolean) => { p.y = 60; p.x = 200; p.velY = 1; p.onGround = false; let t = 0; while (!p.onGround && t < 400) { p.jumpHeld = held; g.input.touchJump = held; g.testStep(1); t++; } return t; };
      out.free = fall(false); out.held = fall(true);
    }
    const coins = g.entities.filter((e: Any) => e.collect && e.width === 20);
    if (gadget === 'magnet') {
      const c = coins[0]; c.x = p.x + 70; c.y = p.y + 20; g.testStep(30); out.caught = !c.alive;
    }
    if (gadget === 'klee') { for (let i = 0; i < 4; i++) { const c = coins[i]; c.x = p.x + 10; c.y = p.y + 20; g.testStep(2); } out.earned = g.earned; out.coins = g.coinsThisLevel; }
    g.testStep(10); g.render(0);
    return out;
  }, gadget);
  if (gadget === 'magnet') expect(r.caught).toBe(true);
  if (gadget === 'blase') expect(r.shield).toBe(1); else expect(r.shield).toBe(0);
  if (gadget === 'ballon') expect(r.saves).toBe(2); else expect(r.saves).toBe(0);
  if (gadget === 'schirm') expect(r.held).toBeGreaterThan(r.free * 1.5);
  if (gadget === 'klee') { expect(r.coins).toBe(4); expect(r.earned).toBe(6); }
  if (gadget === 'herz') {
    const plain = await page.evaluate(() => { const g = (window as Any).__game; return g.player.lives; });
    expect(plain).toBe(r.lives); expect(r.lives).toBeGreaterThan(1);
  }
  expect(errors).toEqual([]);
});

test('leads from the finished level through the shop to the next one', async ({ page }) => {
  await open(page, { totalCoins: 200 });
  await page.getByTestId('hero-fiona').click();
  await page.getByTestId('button-level-0').click();
  await page.evaluate(() => {
    const g = (window as Any).__game; g.stop(); g.entities = g.entities.filter((e: Any) => !e.maxHp); g.testStep(1);
    const p = g.player; p.x = g.level.flagPosition.x + 1; p.y = g.level.flagPosition.y + 150; p.velX = p.velY = 0; g.testStep(1);
  });
  await page.getByTestId('button-level-shop').click();
  // Two new stars: without a hit and in time.
  await expect(page.getByTestId('shop-coins')).toHaveText('230');
  await page.getByTestId('shop-tab-gadget').click();
  await page.getByTestId('shop-ding-blase').click();
  await page.getByTestId('shop-buy').click();
  await page.getByTestId('button-shop-close').click();
  await page.getByTestId('button-next-level').click();
  const g = await page.evaluate(() => { const g = (window as Any).__game; return { level: g.currentLevelIndex, shield: g.player.shieldCharges }; });
  expect(g).toEqual({ level: 1, shield: 1 });
});

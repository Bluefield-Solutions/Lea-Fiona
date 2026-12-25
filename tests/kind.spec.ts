import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Nothing a child does may cost progress: sums, the choice of the grade, a
// broken or missing save, a lost race.
const KEY = 'lea_fiona_v2';
type Any = Record<string, any>;
async function open(page: Page, profile: Any = {}, extra: Any = {}) {
  await page.addInitScript(({ key, profile, extra }) => {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({ version: 2, activeProfileId: 'p', profiles: [{ id: 'p', name: 'Kind', ...profile }] }));
    for (const k in extra) localStorage.setItem(k, extra[k]);
  }, { key: KEY, profile, extra });
  await page.goto('/');
  await page.waitForFunction(() => !!(window as Any).__game);
}
const openWorlds = (page: Page) => page.locator('[data-testid^="button-level-"][aria-disabled="false"]').count();
const solve = (text: string) => {
  const [, a, op, b] = text.match(/(\d+)\s*([+−·:])\s*(\d+)/)!;
  return op === '+' ? +a + +b : op === '−' ? +a - +b : op === '·' ? +a * +b : +a / +b;
};
async function answer(page: Page, n: number) {
  await expect(page.getByTestId('mathquiz-feedback')).toHaveText(/^\s*$/);
  for (const d of String(n)) await page.keyboard.press(d);
  await page.keyboard.press('Enter');
}

for (const hero of ['fiona', 'lea', 'vio', 'stephan']) test(`wrong sums cost ${hero} nothing, there is a tip and an easier one`, async ({ page }) => {
  test.setTimeout(60000);
  await open(page, { unlockedLevels: 8, settings: { mathUnlocked: 8 } });
  await page.getByTestId('hero-' + hero).click();
  expect(await openWorlds(page)).toBe(8);
  await page.getByTestId('button-level-7').click();
  await page.waitForFunction(() => (window as Any).__game.state === 'playing');
  await page.evaluate(() => { const g = (window as Any).__game; g.stop(); g.setEngineState('level_complete'); });
  await page.getByTestId('button-math-quiz').click();
  const question = page.getByTestId('mathquiz-question'), progress = page.getByTestId('mathquiz-progress');
  for (let i = 0; i < 3; i++) {
    const before = await question.innerText();
    await answer(page, 99);
    await expect(page.getByTestId('mathquiz-tip')).toContainText('Tipp:');
    expect(await question.innerText()).toBe(before);
    await answer(page, 99);
    await expect(page.getByTestId('mathquiz-tip')).toContainText('leichtere');
    await expect(question).not.toHaveText(before);
    await answer(page, solve(await question.innerText()));
    await expect(page.getByTestId('mathquiz-tip')).toHaveCount(0);
    if (i < 2) await expect(progress).toHaveAttribute('aria-label', new RegExp(`Aufgabe ${i + 2} von`));
  }
  if (hero === 'lea') {
    for (let i = 3; i < 10; i++) {
      await expect(progress).toHaveAttribute('aria-label', new RegExp(`Aufgabe ${i + 1} von`));
      await answer(page, solve(await question.innerText()));
    }
  }
  // The next world opens and starts.
  await page.waitForFunction(() => (window as Any).__game.currentLevelIndex === 8);
  await page.waitForTimeout(300);
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).profiles[0].unlockedLevels, KEY)).toBe(9);
});

test('sums on or off, the same worlds are open', async ({ page }) => {
  await open(page, { unlockedLevels: 6, bestScores: [900, 800, 700, 0, 500], settings: { mathUnlocked: 1 } });
  await page.getByTestId('hero-fiona').click();
  expect(await openWorlds(page)).toBe(6);
  await page.getByTestId('toggle-math-mode').click();
  await expect(page.getByTestId('button-level-6')).toHaveAttribute('aria-disabled', 'true');
  expect(await openWorlds(page)).toBe(6);
  // The switch opens everything and gives the journey back afterwards.
  await page.getByTestId('toggle-all-levels').click();
  await expect(page.getByTestId('button-level-19')).toHaveAttribute('aria-disabled', 'false');
  expect(await openWorlds(page)).toBe(20);
  await page.getByTestId('toggle-all-levels').click();
  expect(await openWorlds(page)).toBe(6);
});

for (const mathMode of [true, false]) test(`whoever beats the boss may go on, whatever is pressed (sums ${mathMode ? 'on' : 'off'})`, async ({ page }) => {
  await open(page, { unlockedLevels: 1, settings: { mathMode, mathUnlocked: 1 } });
  await page.getByTestId('hero-lea').click();
  const enter = async () => {
    await page.getByTestId('button-level-0').click();
    await page.waitForFunction(() => (window as Any).__game.state === 'playing');
  };
  await enter();
  // Beaten, and left before the flag.
  await page.evaluate(() => {
    const g = (window as Any).__game; g.stop(); g.entities = g.entities.filter((e: Any) => e.phase === undefined || e.act === undefined);
    Object.defineProperty(g.routine, 'running', { get: () => false, configurable: true });
    g.testStep(3); g.start(); g.returnToTitle();
  });
  await expect(page.getByTestId('button-level-1')).toHaveAttribute('aria-disabled', 'false');
  // At the flag of world 2 straight to the map, then a fresh start of the page.
  await page.getByTestId('button-level-1').click();
  await page.waitForFunction(() => (window as Any).__game.state === 'playing');
  await page.evaluate(() => (window as Any).__game.setEngineState('level_complete'));
  await page.getByTestId('button-complete-title').click();
  await expect(page.getByTestId('button-level-2')).toHaveAttribute('aria-disabled', 'false');
  await page.waitForTimeout(400); await page.reload();
  await page.getByTestId('hero-lea').click();
  await expect(page.getByTestId('button-level-2')).toHaveAttribute('aria-disabled', 'false');
  await expect(page.getByTestId('button-level-3')).toHaveAttribute('aria-disabled', 'true');
});

test('any hero plays any grade, the worlds follow the grade', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('hero-stephan')).toContainText('Profi');
  await page.getByTestId('hero-stephan').click();
  await page.getByTestId('button-grade').click();
  await expect(page.getByTestId('grade-3')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('grade-0').click();
  await expect(page.getByTestId('button-grade')).toHaveText('Leicht');
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByTestId('hero-stephan')).toContainText('Leicht');
  await expect(page.getByTestId('hero-vio')).toContainText('Schwer');
  await page.getByTestId('hero-stephan').click();
  await page.getByTestId('button-level-0').click();
  await page.waitForFunction(() => (window as Any).__game.state === 'playing');
  expect(await page.evaluate(() => {
    const g = (window as Any).__game, boss = g.entities.find((e: Any) => e.type === 'boss');
    g.stop();
    return [g.player.character, g.level.journey.rank, g.player.lives, g.player.shieldCharges, g.safe.saves, boss.maxHp];
  })).toEqual(['stephan', 0, 6, 0, Infinity, 3]);
});

test('a lost game offers the next easier grade', async ({ page }) => {
  await open(page);
  await page.getByTestId('hero-vio').click();
  await page.getByTestId('button-level-0').click();
  await page.waitForFunction(() => (window as Any).__game.state === 'playing');
  await page.evaluate(() => (window as Any).__game.setEngineState('game_over'));
  await page.getByTestId('button-retry-easier').click();
  await page.waitForFunction(() => (window as Any).__game.state === 'playing');
  expect(await page.evaluate(() => { const g = (window as Any).__game; return [g.player.character, g.level.journey.rank, g.player.lives]; })).toEqual(['vio', 1, 5]);
});

test('the save goes into a file, comes back, and can be undone', async ({ page }) => {
  await open(page, { name: 'Alt', unlockedLevels: 7, totalCoins: 321, settings: { mathMode: false, grades: { stephan: 1, lea: 9 } } });
  const row = page.locator('[data-testid^="profile-row-"]');
  await page.getByTestId('button-profile-pill').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('button-save-export').click();
  const file = await (await download).path(), text = readFileSync(file, 'utf8');
  expect(JSON.parse(text).save.profiles[0].totalCoins).toBe(321);
  // Another device: nothing there yet.
  await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ version: 2, activeProfileId: 'n', profiles: [{ id: 'n', name: 'Neu' }] })), KEY);
  await page.reload();
  await page.getByTestId('button-profile-pill').click();
  await expect(row).toContainText(['Neu']);
  const pick = (body: string) => page.getByTestId('input-save-file').setInputFiles({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(body) });
  for (const bad of ['Quatsch', '{}', '{"game":"lea-und-fiona","save":{"profiles":[]}}']) {
    await pick(bad);
    await expect(page.getByTestId('save-note')).toContainText('nichts geändert');
    await expect(row).toContainText(['Neu']);
  }
  await pick(text);
  await expect(page.getByTestId('save-found')).toContainText('Alt (Welt 7, 321 Münzen)');
  await expect(row).toContainText(['Neu']);
  await page.getByTestId('button-save-replace').click();
  await expect(row).toContainText(['Alt']);
  await page.reload();
  await expect(page.getByTestId('hero-stephan')).toContainText('Mittel');
  await expect(page.getByTestId('hero-lea')).toContainText('Mittel');
  await page.getByTestId('button-profile-pill').click();
  await page.getByTestId('button-save-undo').click();
  await expect(row).toContainText(['Neu']);
});

test('a broken save falls back to the last readable one', async ({ page }) => {
  await open(page, { name: 'Heil', totalCoins: 55 });
  await page.evaluate(k => localStorage.setItem(k, '{"version":2,"profi'), KEY);
  await page.reload();
  await page.getByTestId('button-profile-pill').click();
  await expect(page.locator('[data-testid^="profile-row-"]')).toContainText(['Heil']);
});

test('the rival slows down after two lost races and another try is possible', async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => {
    const g = (window as Any).__game, out: any[] = [];
    g.stop(); g.setCharacter('lea'); g.startLevel(0);
    const q = g.pursuit, p = g.player, at = (x: number) => { p.x = x - p.width / 2; q.update(g); };
    const lose = () => { at(q.start + 5); for (let i = 0; i < 400 && q.state === 'racing'; i++) q.update(g); out.push(q.state); };
    const full = q.speed, delay = q.delay;
    lose(); at(q.start - 120); out.push(q.state, q.speed === full);
    lose(); at(q.start - 120); out.push(q.speed < full, q.delay > delay);
    const milder = q.speed;
    // Falling during a race counts too.
    for (let i = 0; i < 2; i++) { at(q.start + 5); q.reset(g, true); }
    out.push(q.speed < milder);
    // The next start of the world remembers it, a win ends it.
    g.restartCurrentLevel(); out.push(g.pursuit.speed < milder);
    g.player.x = q.start + 5; q.update(g); g.player.x = q.finish + 5; q.update(g); out.push(q.state);
    g.restartCurrentLevel(); out.push(q.speed === full);
    return out;
  })).toEqual(['caught', 'waiting', true, 'caught', true, true, true, true, 'won', true]);
});

test('Safari on the phone gets the hint for the home screen once', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: false }));
  await open(page);
  await page.getByTestId('home-hint').getByRole('button').click();
  await page.reload();
  await expect(page.getByTestId('hero-lea')).toBeVisible();
  await expect(page.getByTestId('home-hint')).toHaveCount(0);
});

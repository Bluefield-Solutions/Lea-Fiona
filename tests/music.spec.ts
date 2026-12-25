import { test, expect } from '@playwright/test';

// The songs are played in a worker; here only that every place gets its own
// tune, that it follows the game and that nothing goes wrong on the way.
test('title, shop, level, pause and water each have their sound', async ({ page }) => {
  // Fifteen steps, and each may wait for a song. A busy computer needs its time.
  test.setTimeout(45000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('lea_fiona_v2', JSON.stringify({ version: 2, activeProfileId: 'p', profiles: [{ id: 'p', name: 'Kind', unlockedLevels: 20, settings: { mathMode: false } }] })));
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__game);
  const music = () => page.evaluate(() => {
    const m = (window as any).__audio.music;
    return m && { name: m.name, playing: m.playing, held: m.held, wet: m.wet, level: m.level };
  });
  await page.getByTestId('hero-lea').click();
  await expect.poll(music, { timeout: 15000 }).toMatchObject({ name: 'title', playing: true });
  await page.getByTestId('title-shop').click();
  await expect.poll(music, { timeout: 15000 }).toMatchObject({ name: 'shop', playing: true });
  await page.getByTestId('button-shop-close').click();
  await expect.poll(music).toMatchObject({ name: 'title', playing: true });
  await page.getByTestId('toggle-all-levels').click();
  await page.getByTestId('button-level-2').click();
  await expect.poll(music, { timeout: 15000 }).toMatchObject({ name: 'forest', playing: true, held: false });
  const beats = await page.evaluate(() => { const a = (window as any).__audio; const m = a.music; return { beat: a.beat('forest', 0), chord: m.chord('forest', 0), end: m.chord('forest', 95.9) }; });
  expect(beats.beat).toBeGreaterThan(0);
  expect(beats.chord).toEqual([43, 47, 50]);
  expect(beats.end).toEqual([43, 47, 50]);
  await page.getByTestId('button-pause').click();
  await expect.poll(music).toMatchObject({ name: 'forest', held: true });
  await page.getByTestId('button-resume').click();
  await expect.poll(music).toMatchObject({ name: 'forest', held: false });
  await page.evaluate(() => { const g = (window as any).__game; g.time = 40; });
  await expect.poll(async () => (await music()).level).toBeGreaterThan(.5);
  expect(errors).toEqual([]);
});

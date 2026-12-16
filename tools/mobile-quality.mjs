// Run after build:standalone. Optional argument: deployed game URL.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
    const page = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const link = process.argv[2] || pathToFileURL('dist-standalone/index.html').href;
    await page.goto(link, { timeout: 90000 });
    await page.waitForFunction(() => window.__game);
    await page.waitForTimeout(500);
    console.log((await page.locator('body').innerText()).split('\n')[0]);
    await page.getByText('Vio', { exact: true }).first().tap();
    await page.locator('[data-testid^="button-level-"]').first().tap();
    const cd = await page.context().newCDPSession(page);
    const touch = async (type, ...points) => cd.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
    const results = [];
    const readInput = () => page.evaluate(() => {
        const g = window.__game, i = g.input;
        return [i.left, i.right, i.jump, i.down, i.run, g.uiPaused, g.levelFrame];
    });
    const released = [false, false, false, false, false];
    const wait = ms => page.waitForTimeout(ms);
    for (let i = 0; i < 20; i++) {
        await page.evaluate(i => { const g = window.__game; g.startLevelByIndex(i); g.input.resetTouchState(); }, i);
        await wait(400);
        await page.evaluate(() => {
            const c = document.querySelector('[data-testid=game-canvas]').getBoundingClientRect();
            const pads = [...document.querySelectorAll('.lf-actions button,[data-testid^=button-touch-]')];
            if (c.width < innerWidth - 1 || c.height < innerHeight - 1)
                throw Error('canvas coverage');
            for (const p of pads) {
                const r = p.getBoundingClientRect();
                if (!r.width)
                    continue;
                if (r.x < 0 || r.right > innerWidth || r.y < 0 || r.bottom > innerHeight ||
                    !p.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
                    throw Error('obscured: ' + p.dataset.testid);
            }
        });
        const box = await page.getByTestId('button-touch-jump').boundingBox();
        if (!box)
            throw Error('missing jump ' + i);
        const j = [box.x + box.width / 2, box.y + box.height / 2, 2];
        await page.evaluate(() => {
            const g = window.__game, p = g.player;
            let then = 0;
            window.probe = { frames: [], x: p.x, y: p.y, peak: 0, run: false, n: 0, quality: g.renderer.quality };
            const a = window.probe;
            function sample(t) { if (a !== window.probe)
                return; if (then)
                a.frames.push(t - then); then = t; a.peak = Math.max(a.peak, a.y - p.y); a.run ||= g.input.right && g.input.run; a.n++; requestAnimationFrame(sample); }
            requestAnimationFrame(sample);
        });
        await touch('Start', [78, 294, 1]);
        await touch('Move', [133, 294, 1]);
        await touch('Start', [133, 294, 1], j);
        await page.waitForTimeout(270);
        await touch('End');
        await page.evaluate(async () => { for (let i = 0; i < 42 && window.probe.n < 42; i++)
            await new Promise(requestAnimationFrame); });
        const data = await page.evaluate(() => {
            const g = window.__game, p = g.player, a = window.probe, f = a.frames.sort((a, b) => a - b);
            return { world: g.level.theme, n: f.length, avg: +(f.reduce((x, y) => x + y, 0) / f.length).toFixed(1), p95: Math.round(f[Math.floor(f.length * .95)]), over50: f.filter(v => v > 50).length, dx: Math.round(p.x - a.x), peak: Math.round(a.peak), run: a.run, stuck: g.input.right || g.input.jump || g.input.run, quality: g.renderer.quality };
        });
        console.log(JSON.stringify(data));
        results.push(data);
    }
    // Cancel, rotate, and resume while holding a direction.
    await touch('Start', [74, 290, 1]);
    await touch('Move', [125, 290, 1]);
    await touch('Start', [125, 290, 1], [190, 294, 2]);
    await touch('End', [190, 294, 2]);
    assert.ok((await readInput())[1]);
    await touch('Cancel');
    await wait(70);
    assert.deepEqual((await readInput()).slice(0, 5), released);
    await touch('Start', [74, 290, 1]);
    await touch('Move', [125, 290, 1]);
    await page.setViewportSize({ width: 390, height: 844 });
    await wait(250);
    const portrait = await readInput();
    assert.deepEqual(portrait.slice(0, 6), [...released, true]);
    await wait(240);
    assert.deepEqual(await readInput(), portrait);
    await touch('End').catch(() => { });
    await page.setViewportSize({ width: 844, height: 390 });
    await wait(300);
    assert.ok((await readInput())[6] > portrait[6]);
    console.log('errors', errors);
    assert.deepEqual(errors, []);
    assert.equal(new Set(results.map(r => r.world)).size, 20);
    assert.ok(results.every(d => d.run && d.dx > 0 && d.peak > 20 && !d.stuck));
}
finally {
    await b.close();
}

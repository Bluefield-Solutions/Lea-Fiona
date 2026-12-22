// Compare the picture of two builds: every world at four places, and the hero
// in every costume. Same seed and same ticks, so any difference is a real change.
//   node tools/visual-check.mjs <before.html> [after.html] [report-folder]
// SCENERY=1 leaves the hero out: the check after a change of the figures.
// Exit 1 when a view differs and is not named in ALLOW (comma list, e.g. "w16,lea").
import fs from 'node:fs';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';

const [before, after = 'dist-standalone/index.html', out = 'qa-logs/visual'] = process.argv.slice(2);
if (!before) { console.error('Usage: node tools/visual-check.mjs <before.html> [after.html] [report-folder]'); process.exit(2); }
const limit = +(process.env.LIMIT || 0.002); // share of pixels that may differ
const allow = (process.env.ALLOW || '').split(',').filter(Boolean);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const views = [];
for (let world = 0; world < 20; world++) for (const at of [.04, .3, .58, .86]) views.push({ name: `w${world + 1}-${Math.round(at * 100)}`, world, at, hero: ['lea', 'fiona', 'vio', 'stephan'][world % 4] });
const looks = { klein: {}, gross: { isPoweredUp: true }, feuer: { isPoweredUp: true, hasFire: true }, umhang: { hasCape: true }, stern: { starTimer: 200, starTotal: 300 }, besiegt: { isDead: true } };
for (const hero of ['lea', 'fiona', 'vio', 'stephan']) for (const look in looks) for (const world of [0, 12]) views.push({ name: `${hero}-${look}${world ? '-welt13' : ''}`, world, at: .04, hero, look: looks[look] });

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
async function open(html) {
  const page = await browser.newPage({ viewport: { width: 864, height: 456 } });
  page.setDefaultTimeout(60000);
  await page.goto(pathToFileURL(html).href);
  await page.waitForFunction(() => window.__game);
  await page.waitForTimeout(600);
  await page.evaluate(scenery => {
    const g = window.__game;
    g.stop();
    if (scenery) g.renderer.drawPlayer = () => {};
    // The game switches effects off on a busy machine. That is not a change of the picture.
    Object.defineProperty(g, 'lowFx', { get: () => false, set() {} });
    window.shoot = async ({ world, at, hero, look }) => {
      let seed = 7;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const shot = () => {
        g.setCharacter(hero);
        g.startLevelByIndex(world);
        const r = g.renderer, p = g.player;
        r.time = r.poseTime = 0;
        const col = Math.floor(at * g.level.width);
        // First column with firm ground from here on.
        for (let c = col; c < g.level.width - 4; c++) {
          let y = -1;
          for (let row = 2; row < g.level.tiles.length; row++) if (g.physics.isSolid?.(c, row) ?? g.level.tiles[row][c] === 1) { y = row; break; }
          if (y > 0) { if (at > .05) { p.x = c * 32; p.y = y * 32 - p.height; } break; }
        }
        p.invincibleTimer = 0;
        for (let i = 0; i < 24; i++) g.testStep(1);
        Object.assign(p, look || {});
        g.render();
      };
      // The first pass only asks for the pictures of this place, the second one counts.
      shot();
      await new Promise(f => setTimeout(f, 60));
      seed = 7;
      shot();
      return g.canvas.toDataURL('image/png');
    };
  }, !!process.env.SCENERY);
  return page;
}
const compare = await browser.newPage();
await compare.evaluate(() => {
  const load = src => new Promise(f => { const i = new Image(); i.onload = () => f(i); i.src = src; });
  window.diff = async (a, b) => {
    const [A, B] = await Promise.all([load(a), load(b)]);
    const w = A.width, h = A.height, px = i => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, w, h); };
    const p = px(A), q = px(B), mark = new ImageData(w, h);
    let n = 0;
    for (let i = 0; i < p.data.length; i += 4) {
      const d = Math.max(Math.abs(p.data[i] - q.data[i]), Math.abs(p.data[i + 1] - q.data[i + 1]), Math.abs(p.data[i + 2] - q.data[i + 2]));
      if (d > 24) { n++; mark.data[i] = 255; mark.data[i + 2] = 200; mark.data[i + 3] = 255; }
    }
    const c = document.createElement('canvas'); c.width = w * 3; c.height = h;
    const x = c.getContext('2d');
    x.drawImage(A, 0, 0); x.drawImage(B, w, 0); x.fillStyle = '#111'; x.fillRect(w * 2, 0, w, h);
    const m = document.createElement('canvas'); m.width = w; m.height = h; m.getContext('2d').putImageData(mark, 0, 0);
    x.drawImage(m, w * 2, 0);
    return { share: n / (w * h), sheet: c.toDataURL('image/webp', .8) };
  };
});
const queue = [...views], changed = [];
await Promise.all([0, 1].map(async () => {
  const [a, b] = await Promise.all([open(before), open(after)]);
  for (let v; (v = queue.shift());) {
    const [x, y] = await Promise.all([a, b].map(p => p.evaluate(s => window.shoot(s), v)));
    const r = await compare.evaluate(([x, y]) => window.diff(x, y), [x, y]);
    if (r.share > limit) {
      changed.push([v.name, r.share]);
      fs.writeFileSync(`${out}/${v.name}.webp`, Buffer.from(r.sheet.split(',')[1], 'base64'));
    }
  }
}));
await browser.close();
changed.sort((a, b) => b[1] - a[1]);
const bad = changed.filter(([n]) => !allow.some(k => n === k || n.startsWith(k + '-')));
console.log(`${views.length} views, ${changed.length} changed, ${bad.length} not expected`);
for (const [n, s] of changed) console.log(`  ${n.padEnd(24)} ${(s * 100).toFixed(2)} %`);
process.exitCode = bad.length ? 1 : 0;

#!/usr/bin/env node
// Shows heroes in clothes from the shop, drawn by the game itself.
//   node tools/outfit-sheet.mjs out.png '[["lea",{"top":{"a":"rot"}}], …]' [zoom] [columns]
// A third entry sets fields of the pose, a fourth turns the figure: 1 or -1.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const [out, list, zoom = '2', columns = '8'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
const p = await b.newPage({ viewport: { width: 900, height: 480 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto(pathToFileURL(process.env.GAME_HTML ?? 'dist-standalone/index.html').href);
await p.waitForFunction(() => window.__game); await p.waitForTimeout(900);
const url = await p.evaluate(({ list, zoom, columns }) => {
  const g = window.__game, r = g.renderer; g.stop(); g.startLevelByIndex(0);
  const W = 104, H = 118, n = Math.min(columns, list.length), rows = Math.ceil(list.length / n);
  const cv = document.createElement('canvas'); cv.width = n * W * zoom; cv.height = rows * H * zoom;
  const c = cv.getContext('2d'), keep = r.ctx, Pose = g.player.motion.current.constructor;
  c.scale(zoom, zoom); c.fillStyle = '#93b9c6'; c.fillRect(0, 0, cv.width, cv.height);
  r.ctx = c; r.playerFlipAngle = 0; r.heroLight = 0; r.currentTheme = 'jungle'; r.time = r.poseTime = 60;
  list.forEach(([hero, outfit, pose = {}, dir = 1, move = 0], i) => {
    const x = i % n * W, y = (i / n | 0) * H, floor = y + H - 8;
    c.fillStyle = '#5d7d5c'; c.fillRect(x + 1, floor, W - 2, 7);
    r.heroOutfit = outfit; r.heroFacing = dir; r.heroPose = Object.assign(new Pose(), pose);
    r.drawPlayer(x + W / 2 - 26, floor - 80 - (pose.air ? 6 : 0), 52, 80, dir, 0, false, false, 0, false, 0, false, 0, false, false, false, false, 0, 300, false, 0, false,
      move ? 100 - move * 100 : 0, 100, hero === 'lea', false, hero === 'stephan', hero === 'vio', false, false);
  });
  r.ctx = keep; r.heroOutfit = null;
  return cv.toDataURL('image/png');
}, { list: JSON.parse(list), zoom: +zoom, columns: +columns });
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close();

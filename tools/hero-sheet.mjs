// Draw one hero in every state of the movement on one sheet.
//   node tools/hero-sheet.mjs <hero> [out.png] [build.html ...]
// Several builds are drawn as rows below each other, for a before/after view.
// ONLY=run,jump limits the states, ZOOM=2.4 sets the size, LOOK=star|gross|feuer|umhang.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';

const [hero = 'lea', out = 'qa-logs/hero-sheet.png', ...builds] = process.argv.slice(2);
if (!builds.length) builds.push('dist-standalone/index.html');
const zoom = +(process.env.ZOOM || 2.4), only = (process.env.ONLY || '').split(',').filter(Boolean);
const look = process.env.LOOK || '', columns = +(process.env.COLUMNS || 10);

const states = [];
const add = (group, label, pose, extra = {}) => { if (!only.length || only.includes(group)) states.push({ label, pose: { nearStep: pose.gait ?? 0, farStep: pose.gait ?? 0, loft: pose.air ?? 0, ...pose }, extra }); };
add('stand', 'Stehen', {});
add('stand', 'Strecken', { idle: 1 });
add('stand', 'Blinzeln', {}, { time: 4 });
add('stand', 'Freude', { delight: 1 });
add('stand', 'Winken', { greet: 1, wave: .5 });
for (const [i, b] of [.4, 1.57, 3.4, 4.7].entries()) add('stand', `Tanz ${i + 1}`, { dance: 1, beat: b });
add('stand', 'Jubel tief', { cheer: 1, beat: 0 });
add('stand', 'Jubel hoch', { cheer: 1, beat: 1.57 });
add('stand', 'Kante', { balance: 1, glance: 1 });
add('stand', 'Schieben', { push: 1, lean: .1 });
for (let i = 0; i < 8; i++) add('walk', `Gehen ${i + 1}`, { cycle: i / 8, gait: .95, pace: .28, lean: .06, hair: .16, twist: Math.cos((i / 8 + .024) * Math.PI * 2) * .9 });
for (let i = 0; i < 10; i++) add('run', `Lauf ${i + 1}`, { cycle: i / 10, gait: 1, pace: 1, lean: .21, hair: .58, cloth: .55, tress: .5, twist: Math.cos((i / 10 + .024) * Math.PI * 2) });
add('jump', 'Absprung', { air: .55, leap: 1, vertical: -10, spring: -2.6, hair: .1, lean: .1 });
add('jump', 'Steigen', { air: 1, leap: 1, vertical: -7, hair: -.1, lean: .1 });
add('jump', 'Scheitel', { air: 1, leap: 1, vertical: -1, hair: .1, lean: .1 });
add('jump', 'Fallen', { air: 1, leap: .1, vertical: 5, hair: .4, lean: .08 });
add('jump', 'Tief fallen', { air: 1, leap: 0, vertical: 11, hair: .55, lean: .08 });
add('jump', 'Vor Boden', { air: 1, leap: 0, vertical: 10, brace: 1, hair: .5, lean: .1 });
add('jump', 'Stand: Absprung', { air: .55, high: 1, vertical: -10, hair: .1 });
add('jump', 'Stand: Steigen', { air: 1, high: 1, vertical: -7, hair: -.1 });
add('jump', 'Stand: Scheitel', { air: 1, high: 1, vertical: -1, hair: .1 });
add('jump', 'Stand: Fallen', { air: 1, high: 1, vertical: 5, hair: .4 });
add('jump', 'Faust: Steigen', { air: 1, fist: 1, vertical: -7, lean: .1 });
add('jump', 'Faust: Scheitel', { air: 1, fist: 1, vertical: -1, lean: .1 });
add('jump', 'Trick 1', { air: 1, vertical: -5, trick: .25 });
add('jump', 'Trick 2', { air: 1, vertical: -2, trick: .5 });
add('jump', 'Trick 3', { air: 1, vertical: 1, trick: .75 });
add('jump', 'Abprall', { air: 1, bounce: 1, vertical: -5 });
add('jump', 'Landung', { load: .85, spring: 3.5, hair: -.2, lean: .2 });
add('jump', 'Nachfedern', { load: .35, spring: -1.5, hair: .1, lean: .08 });
add('action', 'Bremsen', { brake: 1, lean: .16, hair: -.3, pace: .6 });
add('action', 'Rutschen', { slide: 1, crouch: 1, hair: .7, pace: 1 });
add('action', 'Ducken', { crouch: 1 });
add('action', 'Wand', { air: 1, wall: 1, vertical: 1.5, lean: -.17, hair: -.2 });
add('action', 'Ranke', { grip: 1, hair: .3 });
add('action', 'Klettern', { climb: 1, climbCycle: .3, rope: 3 });
add('action', 'Schwimmen', { swim: 1, stroke: .6, hair: .5 });
add('action', 'Stampfer', { dive: 1, air: 1, vertical: 14, hair: -.5 });
add('action', 'Gleiten', { glide: 1, air: 1, vertical: 1.5, hair: .5 });
add('action', 'Greifen', { reach: 1, air: 1, vertical: -1 });
add('action', 'Treffer', { hurt: 1, air: .6, vertical: -3, lean: -.18 });
add('action', 'Besiegt', { faint: 1, air: 1, flip: -1.1 });
add('action', 'Umdrehen 1', { yaw: 2.2, turn: .7 });
add('action', 'Umdrehen 2', { yaw: .9, turn: .5 });
add('action', 'Anprall', { recoil: 1, lean: -.23 });
for (const p of [.15, .35, .5, .65, .85]) add('power', `Spezial ${p * 100}`, {}, { move: p });

const PI = Math.PI;
if (hero === 'lea') {
  for (const [n, v] of [['Absprung', -9], ['öffnen', -6], ['Spagat', 0], ['schließen', 6], ['fallen', 10]]) add('gym', `Spagatsprung: ${n}`, { air: 1, leap: 1, vertical: v, hair: .2 });
  for (const v of [-6, 0, 5]) add('gym', `Ringsprung ${v}`, { air: 1, leap: 1, fist: 1, vertical: v, hair: .2 });
  for (const v of [-7, 0, 5]) add('gym', `Strecksprung ${v}`, { air: 1, high: 1, vertical: v });
  for (let i = 1; i < 8; i++) add('gym', `Salto offen ${i}`, { air: 1, salto: 1, flip: i / 8 * PI * 2 });
  for (let i = 0; i <= 10; i++) add('gym', `Rad ${i * 36}`, { gym: i % 10 ? 1 : .4, support: 1, open: .62, over: i / 10 * PI * 2 });
  for (let i = 0; i <= 10; i++) add('gym', `Überschlag ${i * 36}`, { gym: i % 10 ? 1 : .4, support: 1, open: 1, over: i / 10 * PI * 2 });
  for (const o of [0, .5, 1]) add('gym', `Handstand ${o}`, { gym: 1, support: 1, open: o, over: PI });
  add('gym', 'Standwaage', { scale: 1 }); add('gym', 'Bodenspagat', { sit: 1 }); add('gym', 'Abgang', { finish: 1 }); add('gym', 'Abprall Grätsche', { air: 1, bounce: 1, vertical: -3 });
}
for (let i = 0; i <= 8; i++) add('turn', `Wende ${i + 1}`, { yaw: Math.PI * (1 - i / 8), turn: .5 * Math.sin(i / 8 * Math.PI) });
for (let i = 0; i <= 8; i++) add('turn', `Laufwende ${i + 1}`, { yaw: Math.PI * (1 - i / 8), cycle: i / 24, gait: .8, pace: .7, lean: .15, hair: .2, cloth: .3, tress: .3 });
for (let i = 1; i <= 9; i++) add('turn', `Kreis ${i * 36}`, { air: 1, twirl: 1, spin: i / 10 * Math.PI * 2 });

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 900, height: 480 } });
const pictures = [];
for (const html of builds) {
  await page.goto(pathToFileURL(path.resolve(html)).href);
  await page.waitForFunction(() => window.__game);
  await page.waitForTimeout(700);
  pictures.push(await page.evaluate(async ({ hero, states, zoom, look, columns }) => {
    const g = window.__game, r = g.renderer;
    g.stop(); g.setCharacter(hero); g.startLevelByIndex(0);
    const W = 104, H = 112, n = Math.min(columns, states.length), rows = Math.ceil(states.length / n);
    const cv = document.createElement('canvas');
    cv.width = n * W * zoom; cv.height = rows * H * zoom;
    const c = cv.getContext('2d'), keep = r.ctx;
    const paint = () => {
      c.setTransform(zoom, 0, 0, zoom, 0, 0);
      c.fillStyle = '#8fb6c4'; c.fillRect(0, 0, cv.width, cv.height);
      r.ctx = c; r.heroFacing = 1; r.playerFlipAngle = 0; r.heroLight = 0; r.stillScenery = false; r.currentTheme = 'jungle';
      const rest = g.player.motion.current.constructor;
      states.forEach((s, i) => {
        const x = i % n * W, y = (i / n | 0) * H, floor = y + H - 14;
        c.fillStyle = '#5d7d5c'; c.fillRect(x + 1, floor, W - 2, 13);
        c.fillStyle = '#12303a'; c.font = '8px sans-serif'; c.fillText(s.label, x + 4, floor + 9);
        const big = look === 'gross' || look === 'feuer';
        r.heroPose = Object.assign(new rest(), { size: big ? 1.175 : 1 }, s.pose);
        if (s.pose.trick) Object.assign(r.heroPose, hero === 'fiona' || hero === 'vio'
          ? { twirl: 1, spin: s.pose.trick * Math.PI * 2 } : { tuck: 1, flip: s.pose.trick * Math.PI * 2 });
        r.time = r.poseTime = s.extra.time ?? 60;
        const w = big ? 61 : 52, h = big ? 94 : 80, total = 100;
        const lift = s.pose.air ? 6 : s.pose.grip ? 4 : 0;
        r.drawPlayer(x + W / 2 - w / 2, floor - h - lift, w, h, 1, 0, false, false, 0, false, 0, false, 0, false, false, false, false,
          look === 'star' ? 200 : 0, 300, false, 0, big, s.extra.move ? 100 - s.extra.move * total : 0, total,
          hero === 'lea', look === 'feuer', hero === 'stephan', hero === 'vio', look === 'umhang', !!s.pose.glide);
      });
      r.ctx = keep;
    };
    paint();
    await new Promise(f => setTimeout(f, 500));
    paint();
    return cv.toDataURL('image/png');
  }, { hero, states, zoom, look, columns }));
}
fs.mkdirSync(path.dirname(out), { recursive: true });
if (pictures.length === 1) fs.writeFileSync(out, Buffer.from(pictures[0].split(',')[1], 'base64'));
else {
  await page.setContent(`<body style="margin:0;font:bold 20px sans-serif;background:#fff">${pictures.map((p, i) => `<div style="padding:6px 10px">${builds[i]}</div><img src="${p}" style="display:block">`).join('')}`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: out, fullPage: true });
}
await browser.close();
console.log(out);

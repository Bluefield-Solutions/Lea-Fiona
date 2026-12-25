// Looks for places where a hero gets stuck. Starting at the beginning of a
// world, it tries every kind of move from every place that can be reached,
// with the real physics. A place that can be entered but from which nothing
// leads on any more is a trap. It also reports floors on which the hero stops
// although nothing stands in the way.
//   node tools/explore.mjs [html]      WORLDS=4,7  HERO=lea  BIG=1  JOBS=3
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';

const html = pathToFileURL(process.argv[2] || 'dist-standalone/index.html').href;
const worlds = (process.env.WORLDS || Array.from({ length: 20 }, (_, i) => i + 1).join(',')).split(',').map(Number);
const forms = process.env.BIG === undefined ? [0, 1] : [Number(process.env.BIG)];
const hero = process.env.HERO || 'fiona';
const jobs = worlds.flatMap(w => forms.map(big => ({ w, big })));
const found = []; let bad = 0;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });

/** Runs in the page. */
function explore({ w, big, hero }) {
  const g = window.__game, U = 32, K = g.input.keys;
  g.stop(); K.clear(); g.selectedCharacter = hero; g.startLevelByIndex(w - 1); g.testStep(16);
  const p = g.player, l = g.level, P = g.physics, flag = l.flagPosition.x / U;
  const foe = e => 'dizzy' in e || typeof e.maxHp === 'number';
  const clean = () => { g.entities = g.entities.filter(e => !foe(e)); };
  clean(); if (big) p.powerUp();
  p.doubleJumpUnlocked = false;
  // The gate before the goal opens with the end of the fight.
  const goal = l.bossGate ? l.bossGate.col - 6 : flag - 3;
  for (let i = 0; i < 80; i++) g.testStep(1);
  // Every machine gets one state it can be put into again and again.
  const kind = d => 'gate' in d ? 'tide' : 'patience' in d ? 'crumble' : 'mode' in d ? 'swap' : 'lamp' in d ? 'bloom' : 'plan' in d ? 'wonder' : 'calm' in d && 'stare' in d ? 'watcher' : '';
  const D0 = (l.journey?.devices || []).map(d => ({ d, k: kind(d) }));
  for (const { d, k } of D0) { if (k === 'wonder') d.state = 'over'; if (k === 'bloom') { d.life = 0; d.on = 1; for (let i = 0; i < 400; i++) d.before(g, p); } }
  const isPlat = e => 'deltaX' in e && 'prevX' in e && 'tiles' in e || 'way' in e || 'amplitude' in e && 'prevX' in e;
  const plats = g.entities.filter(isPlat);
  const stand = () => { const x = p.x + p.width / 2, f = p.y + p.height; return plats.findIndex(e => x > e.x - 24 && x < e.x + e.width + 24 && Math.abs(e.y - f) < 7); };
  const tidy = n => {
    for (const { d, k } of D0) {
      if (k === 'tide' || k === 'crumble' || k === 'watcher') d.reset(g);
      if (k === 'swap') { const row = Math.round((p.y + p.height) / U), c = d.cells.find(q => q.r === row && (q.c + 1) * U > p.x + p.footInset && q.c * U < p.x + p.width - p.footInset); if (c && c.g !== d.phase) { d.phase = c.g; d.set(g); } if (d.mode === 'beat') d.clock = d.period * (n.tried & 1 ? .6 : .05) | 0; }
    }
    for (const e of plats) if ('way' in e) e.home();
  };
  const plain = {}; for (const k of Object.keys(p)) if (['number', 'boolean', 'string'].includes(typeof p[k])) plain[k] = p[k];
  const keep = { doors: 1 };
  const put = n => {
    Object.assign(p, plain); p.x = n.x; p.y = n.y - p.height; p.flight = null; p.velX = p.velY = 0; p.onGround = true; p.gravityAxis = n.axis;
    p.starTimer = 0; p.lives = 9; p.invincibleTimer = 1e6; K.clear(); g.safe.saves = 0; g.warpCooldown = 1e6; g.time = g.timeRemaining = 400;
    tidy(n);
    if (n.on >= 0) { const e = plats[n.on]; if (n.end) { e.at = e.total; e.done = 1; e.update(); [e.x, e.y] = e.spot(e.total); e.prevX = e.x; e.prevY = e.y; } p.x = e.x + n.dx; p.y = e.y - p.height; }
    g.camera.snapTo(p.x, p.y);
  };
  const key = () => { const i = stand(); return i >= 0 ? (plats[i].done ? 'E' : 'P') + i + ',' + Math.round((p.x - plats[i].x) / 32) : place(); };
  const place = () => Math.round(p.x / 16) + ',' + Math.round((p.y + p.height) / 8) + (p.gravityAxis ? 'f' : '');
  const calm = () => p.onGround && !p.isDucking && !p.concealed && !p.flight && !p.isClimbing && !p.tilt && Math.abs(p.velX) < .3 && !(plats[stand()]?.going);
  const R = 'ArrowRight', L = 'ArrowLeft', J = ' ', S = 'Shift', D = 'ArrowDown', V = 'ArrowUp';
  // Each move: at which tick which keys are held.
  const moves = [
    ['geht rechts', t => t < 26 ? [R] : []], ['geht links', t => t < 26 ? [L] : []],
    ['springt rechts', t => t < 40 ? [R, ...(t < 22 ? [J] : [])] : []], ['springt links', t => t < 40 ? [L, ...(t < 22 ? [J] : [])] : []],
    ['kurz rechts', t => t < 22 ? [R, ...(t < 6 ? [J] : [])] : []], ['kurz links', t => t < 22 ? [L, ...(t < 6 ? [J] : [])] : []],
    ['hoch dann rechts', t => t < 60 ? [...(t < 24 ? [J] : []), ...(t > 14 ? [R] : [])] : []], ['hoch dann links', t => t < 60 ? [...(t < 24 ? [J] : []), ...(t > 14 ? [L] : [])] : []],
    ['Anlauf rechts', t => t < 78 ? [R, S, ...(t > 26 && t < 52 ? [J] : [])] : []], ['Anlauf links', t => t < 78 ? [L, S, ...(t > 26 && t < 52 ? [J] : [])] : []],
  ];
  // Down through a plank, straight and to both sides.
  const down = [['fällt durch', t => t < 3 ? [D] : t < 8 ? [D, J] : []], ['fällt nach rechts durch', t => t < 3 ? [D] : t < 8 ? [D, J] : t < 40 ? [R] : []], ['fällt nach links durch', t => t < 3 ? [D] : t < 8 ? [D, J] : t < 40 ? [L] : []]];
  const later = [
    ['klettert', t => t < 150 ? [V] : t < 172 ? [R, J] : []], ['klettert links', t => t < 150 ? [V] : t < 172 ? [L, J] : []],
    ['klettert lang', t => t < 340 ? [V] : t < 362 ? [R, J] : []], ['klettert lang links', t => t < 340 ? [V] : t < 362 ? [L, J] : []],
    ['Sprung ans Seil', t => t < 10 ? [J] : t < 300 ? [V] : t < 322 ? [R, J] : []],
    ['wartet lang, springt rechts', t => t > 150 && t < 190 ? [R, ...(t < 172 ? [J] : [])] : []], ['wartet lang, springt links', t => t > 150 && t < 190 ? [L, ...(t < 172 ? [J] : [])] : []],
    ['wartet, springt hoch rechts', t => t > 90 && t < 150 ? [...(t < 114 ? [J] : []), ...(t > 104 ? [R] : [])] : []], ['wartet, springt hoch links', t => t > 90 && t < 150 ? [...(t < 114 ? [J] : []), ...(t > 104 ? [L] : [])] : []],
    ['duckt', t => t < 40 ? [D] : []], ['duckt rechts', t => t < 90 ? [D, R] : []], ['duckt links', t => t < 90 ? [D, L] : []],
    ['hält rechts', t => t < 400 ? [R] : []], ['springt und hält rechts', t => t < 400 ? [R, ...(t < 22 ? [J] : [])] : []],
    ['läuft und springt', t => t < 260 ? [R, ...(t % 46 > 20 && t % 46 < 42 ? [J] : [])] : []], ['läuft und springt links', t => t < 260 ? [L, ...(t % 46 > 20 && t % 46 < 42 ? [J] : [])] : []],
    ['wartet', () => []], ['wartet, springt rechts', t => t > 90 && t < 130 ? [R, ...(t < 112 ? [J] : [])] : []], ['wartet, springt links', t => t > 90 && t < 130 ? [L, ...(t < 112 ? [J] : [])] : []],
    ['rechts, Wandsprung', t => t < 150 ? [t % 52 < 26 ? R : L, ...(t % 26 < 18 ? [J] : [])] : []], ['links, Wandsprung', t => t < 150 ? [t % 52 < 26 ? L : R, ...(t % 26 < 18 ? [J] : [])] : []],
  ];
  let rounds = 0; const nodes = new Map(), queue = [], halts = new Map();
  let steps = 0, from = null;
  const node = () => {
    const k = key(); let n = nodes.get(k);
    if (!n) { n = { k, on: stand(), end: !!plats[stand()]?.done, dx: stand() >= 0 ? p.x - plats[stand()].x : 0, x: p.x, y: p.y + p.height, axis: p.gravityAxis, to: new Set(), back: new Set(), by: '', dead: false, prev: from, tried: 0, lid: p.onOneWayGround && stand() < 0 }; nodes.set(k, n); queue.push(n); }
    return n;
  };
  // Nothing solid beside the body, and yet it does not move.
  const free = dir => {
    if (stand() >= 0) return false;
    const x = dir > 0 ? p.x + p.width + 6 : p.x - 6, c = Math.floor(x / U);
    for (let y = p.y + 6; y < p.y + p.height - 3; y += 8) if (P.isSolid(c, Math.floor(y / U))) return false;
    if (g.entities.some(e => 'width' in e && e !== p && (e.isSolid || e.solid || 'group' in e) && x > e.x - 4 && x < e.x + e.width + 4)) return false;
    return c > 0 && c < l.width - 1;
  };
  const go = (n, [name, plan]) => {
    put(n); let still = 0, last = p.x; from = n;
    for (let t = 0; t < 900; t++) {
      K.clear(); for (const q of plan(t)) K.set(q, true);
      p.invincibleTimer = 1e6; p.lives = 9; g.testStep(1); steps++;
      if (p.isDead || p.y > l.height * U - 40) { n.dead = true; p.isDead = false; g.state = 'playing'; return; }
      if (g.inBonusRoom || g.state !== 'playing') { n.exit = true; g.state = 'playing'; return; }
      if (name.startsWith('geht') && t > 5 && t < 26) { const dir = name.endsWith('rechts') ? 1 : -1; still = Math.abs(p.x - last) < .2 && p.onGround ? still + 1 : 0; if (still === 8 && free(dir)) halts.set(Math.round(p.x / 16) + '|' + dir, { col: +((p.x + p.width / 2) / U).toFixed(1), row: +((p.y + p.height) / U).toFixed(1), dir }); }
      last = p.x;
      const idle = !plan(t).length && !plan(t + 1).length && t > 20;
      if (idle && calm() && (!name.startsWith('wartet') || t > 192)) break;
    }
    if (!calm() || P.intersectsHazard(p)) return;
    const m = node(); if (m === n) return;
    if (!m.by) m.by = name;
    n.to.add(m); m.back.add(n);
  };
  from = null; node();
  const limit = 9000, began = performance.now();
  while (queue.length && nodes.size < limit && performance.now() - began < 300000) {
    const n = queue.shift();
    if (n.x / U > goal) continue;
    for (const m of n.lid ? [...moves, ...down] : moves) go(n, m);
    // Blocks that come and go with the beat: once early, once late in the beat.
    if (D0.some(({ d, k }) => k === 'swap' && d.mode === 'beat' && n.x > d.left - 99 && n.x < d.right + 99)) { n.tried = 1; for (const m of moves) go(n, m); n.tried = 0; }
    // At a dead end the last places before it get every move there is.
    if (!queue.length) { const ends = [...nodes.values()].filter(q => !q.more && q.x / U <= goal).sort((a, b) => b.x - a.x), top = Math.max(...[...nodes.values()].map(q => q.x)); if (ends.length && top / U <= goal && rounds++ < 14) for (const q of [...new Set([...ends.filter(q => q.x > top - 14 * U).sort((a, b) => a.y - b.y).slice(0, 14), ...ends.slice(0, 14)])]) { q.more = 1; for (const m of later) go(q, m); } }
    if (queue.length === 0) for (const q of nodes.values()) if (!q.more && q.x / U <= goal && q.to.size < 3) { q.more = 1; for (const m of later) go(q, m); }
  }
  // The set moves cannot cross every row of springs or every beat. A child would
  // try this and that: so do we, from the last places, until somebody lands beyond.
  let seed = 7 * w + 1; const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const wild = top => {
    const a = Array.from({ length: 13 }, () => [12 + rnd() * 50 | 0, rnd() < .74 ? R : rnd() < .5 ? L : '', rnd() < .5, rnd() < .25, rnd() < .16]); let done = false;
    return ['probiert', t => {
      if (done || (done = t > 30 && p.onGround && !p.tilt && p.x > top + 60)) return [];
      for (const [n, dir, jump, run, up] of a) { if ((t -= n) < 0) return [up ? V : '', dir, jump ? J : '', run ? S : ''].filter(Boolean); }
      return [];
    }];
  };
  const spread = () => { while (queue.length && nodes.size < limit && performance.now() - began < 300000) { const n = queue.shift(); if (n.x / U <= goal) { for (const m of n.lid ? [...moves, ...down] : moves) go(n, m); if (n.to.size < 2) for (const m of later) go(n, m); } } };
  for (let tries = 0; tries < 60 && performance.now() - began < 300000; tries++) {
    const all = [...nodes.values()], top = Math.max(...all.map(q => q.x)); if (top / U > goal) break;
    const last = all.filter(q => q.x > top - 16 * U).sort((a, b) => b.x - a.x || a.y - b.y).slice(0, 24);
    for (let i = 0; i < 80 && !queue.some(q => q.x > top + 40); i++) go(last[rnd() * last.length | 0], wild(top));
    spread();
  }
  // Which places lead on? Walk backwards from the goal and from every exit.
  const lead = () => {
    const ok = new Set(), list = [...nodes.values()].filter(n => n.x / U > goal || n.exit);
    list.forEach(n => ok.add(n));
    while (list.length) for (const b of list.pop().back) if (!ok.has(b)) { ok.add(b); list.push(b); }
    return ok;
  };
  let ok = lead();
  for (let round = 0; round < 3; round++) {
    const lost = [...nodes.values()].filter(n => !ok.has(n) && n.tried < 2);
    if (!lost.length) break;
    for (const n of lost) { n.tried++; for (const m of [...later, ...moves]) go(n, m); }
    ok = lead();
  }
  // Corners that none of these ways has found: set the hero down there. From
  // everywhere the body fits there has to be a way out.
  const corners = new Set(), tall = 3, seats = [];
  for (let c = 4; c < goal; c++) for (let r = 3; r <= l.groundRow + 6 && r < l.height; r++) {
    if (!(P.isSolid(c, r) || P.isOneWay(c, r)) || P.isHazard(c, r)) continue;
    let room = true; for (let i = 1; i <= tall; i++) if (P.isSolid(c, r - i) || P.isHazard(c, r - i)) room = false;
    if (!room) continue;
    for (const off of [0, .5]) {
      const x = (c + .5 + off) * U - p.width / 2, y = r * U;
      if (!g.fits(x, y - p.height, p.width, p.height - 1) || g.entities.some(e => (e.solid || e.isSolid || 'hTiles' in e) && x + p.width > e.x && x < e.x + e.width && y > e.y && y - p.height < e.y + e.height)) continue;
      const a = Math.round(x / 16), b = Math.round(y / 8);
      if ([-2, -1, 0, 1, 2].some(i => nodes.has((a + i) + ',' + b))) continue;
      seats.push([x, y]);
    }
  }
  for (const [x, y] of seats) {
    if (performance.now() - began > 300000) break;
    const seat = { k: 'seat', on: -1, dx: 0, x, y, axis: 0, to: new Set(), back: new Set(), by: '', tried: 0, prev: null, lid: true };
    put(seat); g.testStep(12); if (p.isDead || !calm() || P.intersectsHazard(p)) { p.isDead = false; g.state = 'playing'; continue; }
    from = null; const k = key(); if (nodes.has(k)) continue;
    const n = node(); n.corner = true; corners.add(n);
  }
  const roam = () => { for (let i = 0; queue.length && i < 4000 && performance.now() - began < 300000; i++) { const n = queue.shift(); if (n.x / U <= goal) for (const m of [...moves, ...down]) go(n, m); } };
  roam(); ok = lead();
  for (let round = 0; round < 2; round++) { for (const n of [...nodes.values()].filter(n => !ok.has(n))) { n.tried++; for (const m of [...later, ...moves, ...down]) go(n, m); } roam(); ok = lead(); }
  const far = Math.max(...[...nodes.values()].map(n => n.x / U));
  const traps = [...nodes.values()].filter(n => !ok.has(n)).map(n => ({ col: +((n.x + p.width / 2) / U).toFixed(1), row: +(n.y / U).toFixed(1), by: n.by || (n.corner ? 'hingesetzt' : ''), dead: n.dead, from: n.prev ? +((n.prev.x + p.width / 2) / U).toFixed(1) + '/' + (n.prev.y / U).toFixed(1) : '' }));
  return { w, big, name: l.name, theme: l.theme, nodes: nodes.size, seats: corners.size, steps, far: +far.toFixed(1), goal: +goal.toFixed(1), ground: l.groundRow, acts: l.journey?.acts, unfinished: performance.now() - began >= 300000, traps, halts: [...halts.values()] };
}
const start = Date.now();
await Promise.all(Array.from({ length: Number(process.env.JOBS || 3) }, async () => {
  const page = await browser.newPage({ viewport: { width: 864, height: 456 } });
  page.on('pageerror', e => { bad++; console.log('ERROR', e.message); });
  for (let job; (job = jobs.shift());) {
    await page.goto(html); await page.waitForFunction(() => window.__game);
    const t = Date.now(), r = await page.evaluate(explore, { ...job, hero });
    found.push(r); if (r.traps.length || r.far < r.goal) bad++;
    const cols = {}; for (const q of r.traps) { const k = Math.round(q.col / 4) * 4 + '/' + Math.round(q.row); (cols[k] ??= []).push(q); }
    console.log(`Welt ${String(r.w).padStart(2)} ${r.big ? 'groß ' : 'klein'} ${r.theme.padEnd(11)} Plätze ${String(r.nodes).padStart(5)} (${r.seats} Ecken)  weit ${r.far}/${r.goal}  Fallen ${r.traps.length} an ${Object.keys(cols).length} Stellen  Halt ohne Grund ${r.halts.length}  ${((Date.now() - t) / 1000).toFixed(0)} s, ${(r.steps / 1000).toFixed(0)}k Ticks`);
    if (r.far < r.goal) { console.log('     KOMMT NICHT WEITER bei', r.far, 'Akt', r.acts.findIndex(([a, b]) => r.far >= a && r.far < b), r.unfinished ? 'Zeit um' : ''); continue; }
    for (const [k, q] of Object.entries(cols).slice(0, 12)) console.log('     Falle bei', k, 'Boden', r.ground, 'x' + q.length, q[0].by, 'von', q[0].from);
    for (const h of r.halts.slice(0, 12)) console.log('     Halt bei', JSON.stringify(h));
  }
}));
await browser.close();
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(found));
console.log(bad ? `${bad} Welten mit Fallen` : 'Keine Fallen, jedes Ziel erreichbar', `${((Date.now() - start) / 1000).toFixed(0)} s`);
if (bad) process.exitCode = 1;

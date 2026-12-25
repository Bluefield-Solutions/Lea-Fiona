// Browser-side helper shared by record-routes.mjs and the playthrough gates.
// A route is a list of jumps [wait, hold, pause?]: stand for `pause` ticks,
// run for `wait` grounded ticks, then hold the jump key for `hold` ticks.
// A negative pause walks back instead. Only keys are used: no warps, no
// injected pickups, no changed stats.
(() => {
  const BOSS = 360;
  // Height of a full jump, tick by tick.
  const RISE = [0, -11, -22, -33, -44, -54, -64, -74, -83, -91, -100, -107, -114, -121, -126, -131, -136, -140, -143, -145, -148, -150, -151, -152, -153, -153, -153, -153, -152, -150, -148, -144, -139, -134, -127, -119, -111, -101, -90, -78, -66, -54, -42, -30, -18, -6, 0];
  class RouteBot {
    constructor(g, { world, hero, plan = [], boss = [6, 80, 12], form = 'normal', seed = 456 + world, mobile = false, clean = false }) {
      this.g = g; this.world = world; this.hero = hero; this.plan = plan; this.boss = boss; this.mobile = mobile; this.clean = clean;
      this.random = seed; this.went = 0; this.rank = ['fiona', 'lea', 'vio', 'stephan'].indexOf(hero);
      this.t = 0; this.j = 0; this.hold = 0; this.delay = 0; this.prev = -10; this.pause = 0;
      this.best = 0; this.bestAt = 0; this.fail = '';
      this.native = Math.random;
      Math.random = () => ((this.random = (Math.imul(this.random, 1664525) + 1013904223) >>> 0) / 4294967296);
      if (mobile) g.input.resetTouchState();
      g.input.keys.clear();
      g.foeSeed = seed; g.setCharacter(hero); g.pursuit.losses.clear(); g.startLevelByIndex(world); g.testStep(16);
      this.rank = g.level?.journey?.rank ?? this.rank;
      // Otherwise the flag of an earlier run would count for this world.
      if (g.currentLevelIndex !== world || g.state !== 'playing') this.fail = 'world did not start';
      // Optional outfit pass: inject only the first pickup.
      const p = g.player;
      // A new player has not earned the second jump yet.
      p.doubleJumpUnlocked = false;
      if (form === 'feuer') p.applyFire();
      if (form === 'umhang') p.applyCape();
      if (form.startsWith('gross')) p.powerUp();
      if (form.toLowerCase().includes('stern')) p.applyStar();
      if (p.character !== hero || p.isPoweredUp !== ['feuer', 'umhang', 'gross', 'grossStern'].includes(form)) this.fail = 'wrong start';
    }
    release() { Math.random = this.native; this.g.input.keys.clear(); if (this.mobile) this.g.input.resetTouchState(); }
    get won() { return !this.fail && this.g.state === 'level_complete'; }
    rival() {
      const g = this.g, p = g.player;
      if (!g.level.bossGate || g.bossGateOpened) return null;
      // The gym ends with hoops instead of a fight.
      if (g.routine?.running && p.x > g.level.arena.left * 32 - 60) {
        const open = g.routine.hoops.filter(h => !h.points && g.level.arena.row * 32 - h.y < 180);
        return open.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0] || null;
      }
      return g.entities.find(e => typeof e.maxHp === 'number' && e.alive && !e.isDead && (Math.abs(e.x - p.x) < BOSS || g.level.arena && p.x > g.level.arena.left * 32 - 20)) || null;
    }
    // The rope beside the hero is longer than any jump.
    tall() {
      const g = this.g, p = g.player, col = Math.floor((p.x + p.width / 2) / 32);
      let n = 0;
      for (let r = 0; r < g.level.height; r++) if (g.physics.getTile(col, r) === 41) n++;
      return n > 9;
    }
    // True when the bot stands at a decision point and has no jump left.
    get hungry() {
      const p = this.g.player;
      return !this.fail && !this.won && this.j >= this.plan.length && p.onGround && this.t - this.prev > 6 && this.hold <= 0 && !this.rival();
    }
    // Looks 54 ticks ahead for a handful of moves and takes the one that
    // stays clear longest. Sees only what a player sees too: things in the
    // air, marks on the floor, the way a boss is facing.
    dodge(b, keys) {
      const g = this.g, p = g.player, a = g.level.arena, floor = a.row * 32, H = 54;
      const lo = a.left * 32 - 20, hi = a.right * 32 - 8, w = p.width, h = p.height, [lead, near] = this.boss;
      const shots = g.entities.filter(e => 'look' in e && e.alive).map(e => ({ x: e.x, y: e.y, w: e.width, h: e.height, vx: e.velX, vy: e.velY, g: e.weight }));
      const want = b.width / 2 + 105 + near, calm = b.act === 'pace' || b.act === 'gap' || b.act === 'intro';
      const jumpMark = (b.move === 'leap' || b.move === 'dive' || b.move === 'burrow') && !calm ? b.marks[b.marks.length - 1] : null;
      const charge = b.move === 'charge' && !calm, start = b.act === 'ready' ? b.clock : 0;
      const speed = 4.1 + .35 * this.rank + .4 * b.phase;
      const hits = (l, t, r, d, m = 4) => (px, py) => px + w > l - m && px < r + m && py + h > t - m && py < d + m;
      const frames = [];
      for (let t = 1; t <= H; t++) {
        const list = [];
        for (const s of shots) {
          s.vy = Math.min(12, s.vy + s.g); s.x += s.vx; s.y += s.vy;
          if (s.y < floor) list.push(hits(s.x, s.y, s.x + s.w, s.y + s.h));
        }
        if (jumpMark) {
          const left = jumpMark.t - t;
          if (left < 15 && left > -3) list.push(hits(jumpMark.x - b.width * .4, 0, jumpMark.x + b.width * .4, floor));
        }
        if (!b.ghost && !b.passing && !(jumpMark && t > start)) {
          const run = charge ? Math.max(0, t - start - (b.who.air ? 20 : 0)) * speed * b.direction : calm ? b.velX * t : 0;
          const x = Math.max(a.left * 32, Math.min(a.right * 32 - b.width, b.x + run));
          list.push(hits(x + b.width * .12, (charge && t > start ? floor - b.height : b.y) + b.height * .3, x + b.width * .88, floor));
          // Never stand right in front of the muzzle.
          if (!calm && (b.move === 'shot' || b.move === 'split') && b.shots < 1) { const m = b.x + b.width / 2; list.push(hits(b.direction > 0 ? m : m - 150, floor - 50, b.direction > 0 ? m + 150 : m, floor)); }
        }
        for (const wave of g.duel.waves) {
          const r = wave.radius + t * 4.6;
          if (wave.radius >= 0 && t < 12) for (const d of [-1, 1]) list.push(hits(g.duel.x + d * r - 12, floor - 26, g.duel.x + d * r + 12, floor));
        }
        frames.push(list);
      }
      let best = null;
      for (const dir of [0, -1, 1]) for (const at of [-1, 0, 5, 10, 16, 23]) {
        let x = p.x, y = p.y, vx = p.velX, k = -1, clear = H;
        if (!p.onGround) { k = 0; while (k < RISE.length - 2 && RISE[k + 1] - RISE[k] < p.velY - .6) k++; }
        const base = k >= 0 ? p.y - RISE[k] : p.y;
        if (at >= 0 && !p.onGround) continue;
        for (let t = 0; t < H; t++) {
          vx = dir ? Math.max(-6.8, Math.min(6.8, vx + dir * (vx * dir < 0 ? 1.8 : .9))) : vx * .8;
          x = Math.min(hi, x + vx);
          if (at === t) k = 0;
          if (k >= 0) { k++; y = k < RISE.length ? base + RISE[k] : floor - h; if (y >= floor - h) { y = floor - h; k = -1; } }
          if (frames[t].some(f => f(x, y))) { clear = t; break; }
        }
        const gap = Math.abs(x + w / 2 - b.x - b.width / 2);
        // Room to both sides is worth something: corners are traps.
        const score = clear * 50 - Math.abs(gap - want) * .5 - (at >= 0 ? 60 + at : 0) - Math.max(0, 90 - Math.min(x - lo, hi - x)) * .6 - Math.max(0, lo - x) * 3 - (dir ? 3 : 0) + (dir && dir === this.went ? 8 : 0);
        if (!best || score > best.score) best = { score, dir, at };
      }
      this.went = best.dir;
      if (best.dir) { keys.set(best.dir > 0 ? 'ArrowRight' : 'ArrowLeft', true); keys.set('Shift', true); }
      if (best.at === 0 || p.velY < 0) keys.set('ArrowUp', true);
    }
    tick() {
      const g = this.g, p = g.player, keys = g.input.keys, t = this.t;
      keys.clear();
      const b = this.rival();
      if (b && 'points' in b) {
        const dx = b.x - p.x - p.width / 2, dir = Math.sign(dx) || 1;
        // Take a run-up, then through the ring.
        if (Math.abs(dx) < 60 && p.onGround && Math.abs(p.velX) < 1) this.away = 26;
        if (this.away-- > 0) keys.set(dir > 0 ? 'ArrowLeft' : 'ArrowRight', true);
        else keys.set(dir > 0 ? 'ArrowRight' : 'ArrowLeft', true);
        if (p.onGround && Math.abs(dx) < 120 && t % 3 || p.velY < 0) keys.set('ArrowUp', true);
        else if (p.velY > 1 && p.y + p.height / 2 > b.y + 20 && t % 6 === 0) keys.set('ArrowUp', true);
      } else if (b && b.act === 'gap' && b.dizzy > 12) {
        // It sees stars: run up and jump on its head.
        const [lead, near, beat] = this.boss;
        const delta = b.x + b.width / 2 - p.x - p.width / 2 + lead * b.velX - 4 * p.velX;
        if (Math.abs(delta) > 5) keys.set(delta > 0 ? 'ArrowRight' : 'ArrowLeft', true);
        if (Math.abs(delta) > near) keys.set('Shift', true);
        if ((p.onGround && t % beat < beat - 2) || p.velY < 0) keys.set('ArrowUp', true);
        if (p.velY > 2 && p.y + p.height > b.y + 8 && t % 8 === 0) keys.set('ArrowUp', true);
      } else if (b) {
        this.dodge(b, keys);
      } else {
        const next = this.plan[this.j];
        let dir = 1;
        if (next && p.onGround && t - this.prev > 6 && this.hold <= 0) {
          const pause = next[2] ?? 0;
          if (this.pause < Math.abs(pause)) { this.pause++; dir = pause > 0 ? 0 : -1; }
          else if (this.delay++ >= next[0]) { this.hold = next[1]; this.prev = t; this.j++; this.delay = this.pause = 0; }
        }
        if (dir) keys.set(dir > 0 ? 'ArrowRight' : 'ArrowLeft', true);
        if (dir > 0) keys.set('Shift', true);
        if (this.hold-- > 0) keys.set('ArrowUp', true);
        // In the air at a rope that leads to the top of a wall: hold on.
        if (p.onRope && !p.onGround && !p.isClimbing && this.tall()) keys.set('ArrowUp', true);
        // Ladder rope: all the way up, then off to the right.
        if (p.isClimbing) {
          const col = Math.floor((p.x + p.width / 2) / 32), row = Math.floor((p.y - 6) / 32);
          keys.clear(); keys.set(g.physics.getTile(col, row) === 41 ? 'ArrowUp' : 'ArrowRight', true);
        }
        // Rope: let go on the forward swing.
        if (p.isVineSwinging || p.isSwinging) {
          keys.delete('ArrowUp');
          if ((p.vineVX > 1.3 && p.vineTimer > 5) || (p.isSwinging && p.swingVX > 1.6 && p.swingTimer > 5)) keys.set('ArrowUp', true);
        }
      }
      if (t % 12 === 0) keys.set('f', true);
      if (this.mobile) {
        // Same route through the touch flags.
        const input = g.input;
        input.touchLeft = keys.has('ArrowLeft'); input.touchRight = keys.has('ArrowRight');
        input.stickRun = keys.has('Shift');
        input.setJumpButton(keys.has('ArrowUp'));
        input.setAction('touchFire', keys.has('f')); input.setAction('touchSuper', keys.has('q'));
        keys.clear();
      }
      const oldX = p.x, l = g.level;
      g.testStep(1);
      this.t++;
      if (!Number.isFinite(p.x + p.y + g.camera.x + g.camera.y)) this.fail = 'invalid movement';
      else if (this.won) return;
      else if (p.height !== (p.isDucking ? (p.isPoweredUp ? p.poweredDuckHeight : p.duckHeight) : (p.isPoweredUp ? p.poweredHeight : p.normalHeight)) || p.width !== (p.isPoweredUp ? p.poweredWidth : p.normalWidth)) this.fail = 'shape';
      else if (p.isDead) this.fail = 'dead';
      else if (this.clean && g.tookHitThisLevel) this.fail = 'hit';
      else if (p.x < oldX - 64 && !g.inBonusRoom) this.fail = 'rescue';
      else if (p.y > 32 * ((l.groundRow ?? l.height - 2) + 3)) this.fail = 'drop';
      else if (g.state !== 'playing') this.fail = g.state;
      if (p.x > this.best + 16 || b) { this.best = Math.max(this.best, p.x); this.bestAt = this.t; }
      if (this.t - this.bestAt > 420) this.fail = 'stuck';
      // A walk-back may not lose the bot: long fights are bounded too.
      if (this.t > 9000) this.fail = 'time';
    }
    run(until = () => false) {
      while (!this.fail && !this.won && !until(this)) this.tick();
      return this;
    }
    get result() {
      const g = this.g, p = g.player;
      return { world: this.world + 1, theme: g.level.theme, hero: this.hero, state: this.fail ? 'failed' : g.state, fail: this.fail, t: this.t, jumps: this.j, col: Math.round(p.x / 32), width: g.level.width, coins: g.coinsThisLevel, lives: p.lives };
    }
  }

  // Copies every mutable object reachable from `root` and puts the values back
  // in place. Lets the search branch without replaying a level from the start.
  const SKIP = new Set(['renderer', 'canvas', 'ctx', 'native', 'plan']);
  function snapshot(root) {
    const records = [], seen = new Set(), stack = [root];
    const push = v => { if (v && typeof v === 'object' && !seen.has(v)) { seen.add(v); stack.push(v); } };
    seen.add(root);
    while (stack.length) {
      const o = stack.pop();
      if (o instanceof Node || o instanceof Promise || o === window || o instanceof WeakMap) continue;
      if (Array.isArray(o)) { records.push([0, o, o.slice()]); for (const v of o) push(v); }
      else if (ArrayBuffer.isView(o)) records.push([1, o, o.slice()]);
      else if (o instanceof Map) { records.push([2, o, [...o]]); for (const [k, v] of o) { push(k); push(v); } }
      else if (o instanceof Set) { records.push([3, o, [...o]]); for (const v of o) push(v); }
      else {
        const copy = {};
        for (const k of Object.keys(o)) {
          const v = o[k];
          if (SKIP.has(k) || typeof v === 'function') continue;
          copy[k] = v; push(v);
        }
        records.push([4, o, copy]);
      }
    }
    return () => {
      for (const [kind, o, copy] of records) {
        if (kind === 0) { o.length = copy.length; for (let i = 0; i < copy.length; i++) o[i] = copy[i]; }
        else if (kind === 1) o.set(copy);
        else if (kind === 2) { o.clear(); for (const [k, v] of copy) o.set(k, v); }
        else if (kind === 3) { o.clear(); for (const v of copy) o.add(v); }
        else {
          for (const k of Object.keys(o)) if (!(k in copy) && !SKIP.has(k) && typeof o[k] !== 'function') delete o[k];
          for (const k in copy) if (o[k] !== copy[k]) { try { o[k] = copy[k]; } catch { /* getter only */ } }
        }
      }
    };
  }
  window.RouteBot = RouteBot;
  window.routeSnapshot = snapshot;
})();

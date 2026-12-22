// Browser-side helper shared by record-routes.mjs and the playthrough gates.
// A route is a list of jumps [wait, hold, pause?]: stand for `pause` ticks,
// run for `wait` grounded ticks, then hold the jump key for `hold` ticks.
// A negative pause walks back instead. Only keys are used: no warps, no
// injected pickups, no changed stats.
(() => {
  const BOSS = 360;
  class RouteBot {
    constructor(g, { world, hero, plan = [], boss = [6, 80, 12], form = 'normal', seed = 456 + world, mobile = false }) {
      this.g = g; this.world = world; this.hero = hero; this.plan = plan; this.boss = boss; this.mobile = mobile;
      this.random = seed;
      this.t = 0; this.j = 0; this.hold = 0; this.delay = 0; this.prev = -10; this.pause = 0;
      this.best = 0; this.bestAt = 0; this.fail = '';
      this.native = Math.random;
      Math.random = () => ((this.random = (Math.imul(this.random, 1664525) + 1013904223) >>> 0) / 4294967296);
      if (mobile) g.input.resetTouchState();
      g.input.keys.clear();
      g.setCharacter(hero); g.startLevelByIndex(world); g.testStep(16);
      // Optional outfit pass: inject only the first pickup.
      const p = g.player;
      if (form === 'feuer') p.applyFire();
      if (form === 'umhang') p.applyCape();
      if (form.startsWith('gross')) p.powerUp();
      if (form.toLowerCase().includes('stern')) p.applyStar();
      if (p.character !== hero || p.isPoweredUp !== ['feuer', 'umhang', 'gross', 'grossStern'].includes(form)) this.fail = 'wrong start';
    }
    release() { Math.random = this.native; this.g.input.keys.clear(); if (this.mobile) this.g.input.resetTouchState(); }
    get won() { return this.g.state === 'level_complete'; }
    rival() {
      const g = this.g, p = g.player;
      if (!g.level.bossGate || g.bossGateOpened) return null;
      return g.entities.find(e => typeof e.maxHp === 'number' && e.alive && !e.isDead && Math.abs(e.x - p.x) < BOSS) || null;
    }
    // True when the bot stands at a decision point and has no jump left.
    get hungry() {
      const p = this.g.player;
      return !this.fail && !this.won && this.j >= this.plan.length && p.onGround && this.t - this.prev > 6 && this.hold <= 0 && !this.rival();
    }
    tick() {
      const g = this.g, p = g.player, keys = g.input.keys, t = this.t;
      keys.clear();
      const b = this.rival();
      if (b) {
        const [lead, near, beat] = this.boss;
        const delta = b.x + b.width / 2 - p.x - p.width / 2 + lead * b.velX - 4 * p.velX;
        if (Math.abs(delta) > 5) keys.set(delta > 0 ? 'ArrowRight' : 'ArrowLeft', true);
        if (Math.abs(delta) > near) keys.set('Shift', true);
        if ((p.onGround && t % beat < beat - 2) || p.velY < 0) keys.set('ArrowUp', true);
        if (p.velY > 2 && p.y + p.height > b.y + 8 && t % 8 === 0) keys.set('ArrowUp', true);
        if (t % 12 === 0) keys.set('q', true);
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
        // Rope: let go on the forward swing.
        if (p.isVineSwinging || p.isSwinging) {
          keys.delete('ArrowUp');
          if ((p.vineVX > 1.3 && p.vineTimer > 5) || (p.isSwinging && p.swingTimer % 8 === 6)) keys.set('ArrowUp', true);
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
      else if (p.height !== (p.isDucking ? (p.isPoweredUp ? 63 : 60) : (p.isPoweredUp ? 94 : 80)) || p.width !== (p.isPoweredUp ? 61 : 52)) this.fail = 'shape';
      else if (p.isDead) this.fail = 'dead';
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
      return { world: this.world + 1, theme: g.level.theme, hero: this.hero, state: g.state, fail: this.fail, t: this.t, jumps: this.j, col: Math.round(p.x / 32), width: g.level.width, coins: g.coinsThisLevel, lives: p.lives };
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

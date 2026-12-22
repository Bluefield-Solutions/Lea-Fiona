import { magnetic } from '../satchel';
import { advanceEnemy } from '../enemyMotion';
// Per-entity physics + AI step. Pulled out of engine.updatePlaying() so
// the per-type switch lives in its own file. Also runs the post-update
// bookkeeping (particle tick, shockwave aging, off-screen culling, pool
// recycling, alive filter). Enemies live in foes.ts.
import {
  Entity, Coin, SpinningCoin, PowerUp, Geyser, Fireball, Koopa, MagicBolt, BombExplosion, PlayerFireball,
  BabyDragon, DragonEgg, Coconut, Snowball, Missile, MovingPlatform, Spring, Crate, Switch, Door, FireBarrier,
} from '../entities';
import { Foe } from '../entities/enemies';
import { audio } from '../audio';
import { TILE_SIZE, MAGNET_RANGE, MAGNET_PULL_SPEED } from '../constants';
import { stepFoe, foesBefore, foesAfter } from './foes';
import type { GameEngine } from '../engine';

export function stepEntities(engine: GameEngine): void {
  const player = engine.player;
  const physics = engine.physics;
  foesBefore(engine);
  const wakeDistance=Math.max(engine.camera.width+256,1152);
  for (const entity of engine.entities) {
    if (!entity.alive) continue;
    // Leave distant encounters asleep until the player approaches. In
    // particular, bosses cannot fire projectiles across the entire course.
    if (Math.abs(entity.x-player.x)>wakeDistance &&
        (entity instanceof Coin || entity instanceof MovingPlatform ||
         entity instanceof Foe && !entity.isDead && !(entity instanceof Koopa && entity.isShell))) continue;

    // Zeitlupen-Uhr: while active, every freezable enemy + their
    // projectiles skip update + physics entirely. Visuals stay frozen
    // mid-animation; player wades through the tableau.
    if (engine.clockFrozen && engine.isFreezableEnemy(entity)) continue;

    const beforeX=entity.x;
    if (entity instanceof MovingPlatform) {
      entity.update(1); // pendelt nur; Carry der Spielerin macht die Engine
    } else if (entity instanceof Spring) {
      entity.update(1); // nur Animations-/Cooldown-Tick; Launch macht die Engine
    } else if (entity instanceof Crate) {
      entity.update(1);              // Schwerkraft + Push-Ausklang
      physics.moveEntity(entity);    // fällt, ruht auf Boden, blockt an Wänden
    } else if (entity instanceof Switch || entity instanceof Door || entity instanceof FireBarrier) {
      entity.update(1);              // Animation; Logik macht die Engine (Player-/Fireball-Pass)
    } else if (entity instanceof Foe) {
      stepFoe(engine, entity);
    } else if (entity instanceof PowerUp) {
      if (entity.anchored) continue;
      entity.update(1);
      if (!entity.emerging) {
        const result = physics.moveEntity(entity);
        if (result.hitWall) entity.reverseDirection();
      }
    } else if (entity instanceof Geyser || entity instanceof BombExplosion || entity instanceof SpinningCoin) {
      entity.update(1);
    } else if (entity instanceof Fireball) {
      // Fireball is a falling projectile: ignore tile collision so it can
      // fall through floors/ceilings and just dies on lifetime expiry.
      entity.update(1);
    } else if (entity instanceof MagicBolt) {
      entity.update(1);
      // World-edge despawn so bolts never accumulate forever.
      if (entity.x < -50 || entity.x > engine.level.width * TILE_SIZE + 50) {
        entity.alive = false;
      }
      // Tile collision: bolts now fizzle on solid walls/ceilings/floors
      // so a Wizard tucked behind cover can't snipe through stone.
      // Sample the bolt's centre-tile — cheap and accurate enough at the
      // bolt's 18 px hitbox.
      if (entity.alive) {
        const cx = entity.x + entity.width / 2;
        const cy = entity.y + entity.height / 2;
        const col = Math.floor(cx / TILE_SIZE);
        const row = Math.floor(cy / TILE_SIZE);
        if (physics.isSolid(col, row)) {
          entity.alive = false;
          engine.spawnStompParticles(cx, cy);
          audio.playSfx('blockHit');
        }
      }
    } else if (entity instanceof Coin) {
      entity.update(1);
      // Münz-Magnet: while the gadget is active, pull every coin in
      // MAGNET_RANGE toward the player's centre. Done here so the
      // pickup check on the next pass collects it naturally.
      if ((player.magnetTimer > 0 || magnetic()) && !entity.collected) {
        const px = player.x + player.width / 2;
        const py = player.y + player.height / 2;
        const ex = entity.x + entity.width / 2;
        const ey = entity.y + entity.height / 2;
        const dx = px - ex;
        const dy = py - ey;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.5 && dist < MAGNET_RANGE) {
          entity.x += (dx / dist) * MAGNET_PULL_SPEED;
          entity.y += (dy / dist) * MAGNET_PULL_SPEED;
        }
      }
    } else if (entity instanceof DragonEgg) {
      // Ei schlüpft bei Annäherung; danach spawnt ein Baby-Drache an seiner Stelle.
      entity.proximity(player.x + player.width / 2, player.y + player.height / 2);
      entity.update(1);
      if (entity.hatched) {
        const bx = entity.x + entity.width / 2 - 13;
        const by = entity.y + entity.height - 24;
        engine.entities.push(new BabyDragon(bx, by));
        engine.spawnStompParticles(entity.x + entity.width / 2, entity.y + entity.height * 0.4);
        audio.playSfx('powerup');
      }
    } else if (entity instanceof Coconut) {
      entity.update(1);
      const r = physics.moveEntity(entity);
      // An Wand oder Decke aufprallen → zerschellt (kleines Stomp-Funkeln).
      if (r.hitWall || r.hitCeiling || r.hitFloor) {
        entity.alive = false;
        engine.spawnStompParticles(entity.x + entity.width / 2, entity.y + entity.height / 2);
      }
      if (entity.x < -50 || entity.x > engine.level.width * TILE_SIZE + 50) {
        entity.alive = false;
      }
    } else if (entity instanceof Snowball) {
      entity.update(1);
      const r = physics.moveEntity(entity);
      // Sobald der Schneeball den Boden trifft, beginnt er zu rollen statt
      // weiter zu fallen — dann wächst er auch.
      if (r.hitFloor) entity.rolling = true;
      // An einer Wand zerschellen (klassische Schneeball-Mechanik).
      if (r.hitWall) {
        entity.alive = false;
        engine.spawnStompParticles(entity.x + entity.width / 2, entity.y + entity.height / 2);
      }
      if (entity.x < -50 || entity.x > engine.level.width * TILE_SIZE + 50) {
        entity.alive = false;
      }
    } else if (entity instanceof Missile) {
      entity.update(1);
      // Bursts on the floor of the arena, passes over everything else.
      const floor = (engine.level.arena?.row ?? engine.level.height) * TILE_SIZE;
      if (entity.y + entity.height > floor) {
        entity.alive = false;
        engine.spawnStompParticles(entity.x + entity.width / 2, floor - 6);
        engine.spawnDust(entity.x + entity.width / 2, floor - 3, entity.frame % 2 ? 1 : -1);
        audio.playSfx('blockHit', engine.panForWorldX(entity.x));
      }
    } else if (entity instanceof PlayerFireball) {
      entity.update(1);
      const result = physics.moveEntity(entity);
      if (result.hitWall || result.hitCeiling) {
        entity.alive = false;
        engine.spawnStompParticles(entity.x + entity.width / 2, entity.y + entity.height / 2);
      } else if (entity.onGround && entity.velY >= 0) {
        // Solid-ground hit: bounce instead of dying.
        entity.bounce();
      }
    }
    advanceEnemy(entity,beforeX);
  }

  foesAfter(engine);

  for (const p of engine.particles) {
    p.update(1);
  }

  // Tick shockwaves and drop expired ones. Cheap O(n) — in-place
  // two-pointer compaction so we don't allocate a fresh array each frame.
  {
    let w = 0;
    for (let r = 0; r < engine.shockwaves.length; r++) {
      const s = engine.shockwaves[r];
      s.age++;
      if (s.age < s.max) engine.shockwaves[w++] = s;
    }
    engine.shockwaves.length = w;
  }

  // Tick Flügelschlag-Puffs (Doppelsprung) analog zu den Shockwaves.
  {
    let w = 0;
    for (let r = 0; r < engine.wingFlutters.length; r++) {
      const f = engine.wingFlutters[r];
      f.age++;
      if (f.age < f.max) engine.wingFlutters[w++] = f;
    }
    engine.wingFlutters.length = w;
  }

  // Tick Coin-Pop-Ringe (Feinschliff) analog zu den Shockwaves.
  {
    let w = 0;
    for (let r = 0; r < engine.coinPops.length; r++) {
      const c = engine.coinPops[r];
      c.age++;
      if (c.age < c.max) engine.coinPops[w++] = c;
    }
    engine.coinPops.length = w;
  }

  // Keep the original iteration order, recycling and compacting in one
  // pass. Only check persistence for actors actually outside the course.
  const floor=engine.level.height*TILE_SIZE+200, left=engine.camera.x-600;
  let live=0;
  for(const e of engine.entities){
    if(e.alive && (e.y>floor||e.x+e.width<left) && !engine.isCullExempt(e)){e.alive=false;if(e instanceof Foe)e.lost=true;}
    // Whatever beats an enemy, it always gets its own way out.
    if(!e.alive && e instanceof Foe && !e.lost && !e.isDead){e.alive=true;e.fall();}
    if(e.alive)engine.entities[live++]=e;
    else engine.recycleEntity(e);
  }
  engine.entities.length=live;
  live=0;
  for(const p of engine.particles){
    if(p.alive)engine.particles[live++]=p;
    else engine.recycleParticle(p);
  }
  engine.particles.length=live;
}

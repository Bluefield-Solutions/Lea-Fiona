import type { GameEngine } from '../engine';
import {
  Direction, TILE_SIZE as U, MOUSE_DIVE_FRAMES, MOUSE_FLEE_RANGE, MOUSE_HIDE_COOLDOWN, MOUSE_HIDE_DURATION,
  MOUSE_HOLE_ENTER_DIST, MOUSE_LURE_COOLDOWN, MOUSE_NIBBLE_DIST, MOUSE_NIBBLE_DURATION, MOUSE_POP_FRAMES,
} from '../constants';
import {
  BabyDragon, BanzaiBill, BigBoo, BombOmb, Boss, Ghost, Goomba, Koopa, Bat, Mouse, PiranhaPlant,
  SpikeBall, Fish, Wizard,
} from '../entities';
import { course, type Foe } from '../entities/enemies';
import { audio, type Sfx } from '../audio';
import { scene } from '../enemyMotion';
import { followHabit, mingle, stopAt } from './habits';
import { stepBoss } from './fight';

const near:Foe[]=[];
/** What everybody sees this frame: the hero and the beat of the music. */
export function foesBefore(g:GameEngine){
  const p=g.player;
  course.rank=g.level.journey?.rank??0;
  scene.x=p.x+p.width/2;scene.y=p.y+p.height*.3;
  scene.beat=g.levelBeat;
  near.length=0;
}
export function foesAfter(g:GameEngine){mingle(g,near);}

// The dinosaurs of the plush world make small noises when they are close.
function purr(g:GameEngine,e:Foe,sound:Sfx,every:number){
  if(g.level.theme==='plush' && (e.frame+Math.floor(e.x))%every===0 && Math.abs(e.x-g.player.x)<380)
    audio.playSfx(sound,g.panForWorldX(e.x));
}

export function stepFoe(g:GameEngine,e:Foe){
  const p=g.player,px=p.x+p.width/2,py=p.y+p.height/2;
  if(e instanceof Boss){
    stepBoss(g,e);
    g.duel.observe(g,e);
    return;
  }
  if(Math.abs(e.x-p.x)<700)near.push(e);
  if(e instanceof Mouse && !e.isDead && mouseBefore(g,e))return;
  if(!e.isDead){
    if('activate' in e)(e as unknown as {activate(x:number,y:number):void}).activate(e instanceof BanzaiBill?px:p.x,py);
    if(e instanceof BabyDragon)e.chase(px);
    if(e instanceof PiranhaPlant)e.sensePlayer(px);
    if(e instanceof BigBoo)e.watch(px,py,p.direction);
  }
  e.update(1);
  followHabit(g,e);
  if(e.grounded && !(e instanceof Wizard && e.teleportPhase>0)){
    const hit=g.physics.moveEntity(e);
    if(e instanceof Koopa && e.isShell){
      if(!e.shellMoving)return;
      // A kicked shell never comes back: it breaks on the wall.
      if(hit.hitWall){
        g.spawnDust(e.x+e.width/2,e.y+e.height/2,e.direction);
        g.spawnStompParticles(e.x+e.width/2,e.y+e.height/2);
        audio.playSfx('brickBreak',g.panForWorldX(e.x));
        e.alive=false;e.lost=true;
      }else g.checkShellCollisions(e);
      return;
    }
    if(!e.isDead){
      if(hit.hitWall){if(e instanceof SpikeBall)e.reverseDirection();else stopAt(g,e,true);}
      else if(hit.edgeDetected && e.edgeBehavior)stopAt(g,e,false);
    }
  }
  if(e.isDead)return;
  // Nobody disturbs a finale: small enemies stop in front of the stage.
  const area=g.level.arena,edge=area?(area.left-2)*U-e.width:0;
  if(area && e.x>edge && e.x<area.right*U){
    e.x=edge;e.strike=e.windupTimer=0;
    if(e.direction===Direction.RIGHT)e.reverseDirection();
    if(e instanceof BanzaiBill||e instanceof Ghost){e.fall();return;}
  }
  if(e instanceof Goomba)purr(g,e,'dinoStep',32);
  if(e instanceof Koopa)purr(g,e,'dinoSnore',170);
  if(e instanceof Bat && e.active)purr(g,e,'dinoFlutter',46);
  if(e instanceof Mouse)mouseAfter(g,e);
  if(e instanceof BombOmb && e.shouldExplode)g.detonateBomb(e);
  if(e instanceof Fish && (e.x<0||e.x>(g.level.width-1)*U))e.reverseDirection();
  if((e instanceof Ghost||e instanceof BanzaiBill) && (e.x<-200||e.x>g.level.width*U+200)){e.alive=false;e.lost=true;}
}

/** Holes, cheese and panic. True while the mouse is below the ground. */
function mouseBefore(engine:GameEngine,e:Mouse):boolean{
  const player=engine.player;
  // Maus: Fußspuren altern lassen (die älteste liegt vorne).
  if (e.tracks.length) {
    for (const tr of e.tracks) tr.life--;
    while (e.tracks.length && e.tracks[0].life <= 0) e.tracks.shift();
  }
  // Maus: Burrow-Sequenz (einsinken → versteckt → auftauchen) abwickeln.
  if (e.burrow !== 0) {
    e.velX = 0; e.velY = 0;
    e.burrowTimer--;
    if (e.burrowTimer <= 0) {
      if (e.burrow === 1) {              // eingesunken → jetzt versteckt
        e.burrow = 2; e.burrowTimer = MOUSE_HIDE_DURATION;
      } else if (e.burrow === 2) {       // versteckt → auftauchen beginnt
        e.burrow = 3; e.burrowTimer = MOUSE_POP_FRAMES;
        const cx = e.x + e.width / 2;
        engine.spawnDust(cx, e.y + e.height - 2, 1);
        engine.spawnDust(cx, e.y + e.height - 2, -1);
        audio.playSfx('mousePiep', engine.panForWorldX(cx));
      } else {                                // aufgetaucht → wieder draußen
        e.burrow = 0; e.hideCd = MOUSE_HIDE_COOLDOWN; e.fleeing = false;
      }
    }
    return true;   // während der Burrow-Sequenz keine Bewegung/Kollision
  }
  // Maus: Flucht-Zustand VOR dem Update setzen (braucht die Spielerposition).
  if (!e.isDead) {
    if (e.hideCd > 0) {
      // Frisch aus dem Loch: erst kurz normal weiterhuschen (kein erneutes Verstecken).
      e.hideCd--;
      e.fleeing = false; e.lured = false; e.nibbling = false;
    } else {
      const center = e.x + e.width / 2;
      const wasFleeing = e.fleeing;
      if (Math.abs(player.x - e.x) < MOUSE_FLEE_RANGE) {
        e.fleeing = true;
        e.lured = false; e.nibbling = false;   // Köder abbrechen, ab in den Bau
        // Ziel: nächstes Mauseloch — die Maus flüchtet in ihren Bau.
        let holeX = e.homeX, best = Infinity;
        for (const o of engine.entities) {
          if (o instanceof Mouse) { const d = Math.abs(o.homeX - center); if (d < best) { best = d; holeX = o.homeX; } }
        }
        e.fleeDir = holeX < center ? Direction.LEFT : Direction.RIGHT;
        if (!wasFleeing) audio.playSfx('mousePiep', engine.panForWorldX(center));
        // Am Loch angekommen? Sichtbar hineinflitzen (einsinken), dann verschwinden.
        if (best < MOUSE_HOLE_ENTER_DIST) {
          e.burrow = 1;
          e.burrowTimer = MOUSE_DIVE_FRAMES;
          e.velX = 0;
          engine.spawnDust(center, e.y + e.height - 2, e.fleeDir === Direction.LEFT ? -1 : 1);
          audio.playSfx('mousePiep', engine.panForWorldX(center));
          return true;   // ab ins Loch — diesen Frame nicht mehr bewegen
        }
      } else {
        e.fleeing = false;
        // Käse-Köder: neugierig zum Käse am eigenen Loch laufen und knabbern.
        const cheeseX = e.homeX + 15;   // deckt sich mit der Käse-Deko (s.x + 15)
        if (e.lureCd > 0) {
          e.lureCd--; e.lured = false; e.nibbling = false;
        } else if (e.nibbling) {
          e.nibbleTimer--;
          if (e.nibbleTimer % 16 === 0) {   // Krümel beim Knabbern
            engine.particles.push(engine.acquireParticle(cheeseX, e.y + e.height - 4, (Math.random() - 0.5) * 0.7, -0.7, '#e8bf5a', 1.1, 22));
          }
          if (e.nibbleTimer <= 0) { e.nibbling = false; e.lureCd = MOUSE_LURE_COOLDOWN; }
        } else if (Math.abs(cheeseX - center) < MOUSE_NIBBLE_DIST) {
          e.nibbling = true; e.nibbleTimer = MOUSE_NIBBLE_DURATION; e.lured = false;
          e.direction = cheeseX < center ? Direction.LEFT : Direction.RIGHT;
        } else {
          e.lured = true;
          e.direction = cheeseX < center ? Direction.LEFT : Direction.RIGHT;
        }
      }
    }
  }
  return false;
}
function mouseAfter(engine:GameEngine,e:Mouse){
  // Maus: Laufstaub beim Rennen/Fliehen (am Boden, gedrosselt).
  if (!e.isDead && e.onGround
      && Math.abs(e.velX) > 1.4 && Math.random() < 0.4) {
    const mdir = e.velX < 0 ? -1 : 1;
    engine.spawnRunDust(e.x + e.width / 2 - mdir * e.width * 0.3,
      e.y + e.height - 2, -mdir);
  }
  // Maus: Fußspur-Abdrücke beim Fliehen (bleiben kurz liegen, verblassen).
  if (e.fleeing && e.onGround) {
    if (e.trackCd > 0) e.trackCd--;
    else {
      const mdir = e.velX < 0 ? -1 : 1;
      e.tracks.push({ x: e.x + e.width / 2 - mdir * e.width * 0.28, y: e.y + e.height - 1.5, life: 34 });
      if (e.tracks.length > 8) e.tracks.shift();
      e.trackCd = 7;
    }
  }
}

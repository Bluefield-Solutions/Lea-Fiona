import {
  Direction, EntityType, FIREBALL_LIFETIME,
  FIREBALL_SPEED, GRAVITY, MAGIC_BOLT_AMP, MAGIC_BOLT_FREQ,
  MAGIC_BOLT_LIFETIME, MAGIC_BOLT_SPEED, MAX_FALL_SPEED, PLAYER_FIREBALL_BOUNCE,
  PLAYER_FIREBALL_GRAVITY, PLAYER_FIREBALL_LIFETIME, PLAYER_FIREBALL_SPEED, WIZARD_CAST_INTERVAL,
  WIZARD_TELEPORT_FADE, WIZARD_TELEPORT_INTERVAL, WIZARD_TELEPORT_RANGE,
  COCONUT_GRAVITY, COCONUT_LIFETIME, COCONUT_SPEED,
  SNOWBALL_GROW_RATE, SNOWBALL_LIFETIME, SNOWBALL_MAX_SIZE, SNOWBALL_SPEED, SNOWBALL_START_SIZE,
} from '../constants';
import { Entity } from './base';
import { Foe, course, notice, dice } from './enemies';

export class Fireball extends Entity {
  lifetime = FIREBALL_LIFETIME;
  variant: 'fire' | 'ice' | 'plasma';

  constructor(x: number, y: number, variant: 'fire' | 'ice' | 'plasma' = 'fire') {
    super(x, y, 18, 18, EntityType.FIREBALL);
    this.velY = FIREBALL_SPEED;
    this.variant = variant;
  }

  update(dt: number) {
    super.update(dt);
    this.velY = Math.min(MAX_FALL_SPEED, this.velY + GRAVITY * 0.5);
    this.lifetime--;
    if (this.lifetime <= 0) this.alive = false;
  }
}

// Magier (Wizard) — stands on the ground, periodically casts a sinusoidal
// MagicBolt aimed at the player, and teleports a short distance from time
// to time. Stompable like a Goomba.

export class Wizard extends Foe {
  homeX:number;homeY:number;
  castTimer:number;teleportTimer:number;
  // 0 = visible, otherwise out → relocate → in.
  teleportPhase=0;
  /** True for the one frame in which a bolt leaves the staff. */
  castedThisFrame=false;
  activateDistance=360;
  constructor(x:number,y:number){
    super(x,y,32,40,EntityType.WIZARD);
    this.homeX=x;this.homeY=y;this.awake=false;this.worth=2;
    this.castTimer=Math.round(WIZARD_CAST_INTERVAL*(.5+dice()*.4));
    this.teleportTimer=WIZARD_TELEPORT_INTERVAL*(.5+dice()*.5);
  }
  activate(playerX:number){if(Math.abs(playerX-this.x)<this.activateDistance)this.awake=true;}
  update(dt:number){
    super.update(dt);
    this.castedThisFrame=false;
    this.ghost=this.teleportPhase>0;
    if(this.isDead)return;
    if(this.teleportPhase>0){
      if(--this.teleportPhase===WIZARD_TELEPORT_FADE){
        this.x=this.homeX+(dice()*2-1)*WIZARD_TELEPORT_RANGE;
        this.y=this.homeY;
      }
      return;
    }
    if(!this.awake||this.stagger)return;
    this.strike=this.castTimer>WIZARD_CAST_INTERVAL-16?1:0;
    this.castTimer--;
    this.windupTimer=this.castTimer<=notice[course.rank]?Math.max(0,this.castTimer):0;
    // Never vanishes in the middle of a spell.
    if(--this.teleportTimer<=0 && !this.windupTimer && !this.strike){
      this.teleportPhase=WIZARD_TELEPORT_FADE*2;
      this.teleportTimer=WIZARD_TELEPORT_INTERVAL;
      return;
    }
    if(this.castTimer<=0){this.castedThisFrame=true;this.castTimer=WIZARD_CAST_INTERVAL;}
  }
  /** Opacity while teleporting. */
  get teleportAlpha(){
    const half=WIZARD_TELEPORT_FADE,t=this.teleportPhase;
    return t===0||this.isDead?1:t>half?(t-half)/half:1-t/half;
  }
}

// Sinusoidal magic projectile cast by Wizards. Hazard on touch.
// Killed by Star-mode contact or by leaving the world.

export class MagicBolt extends Entity {
  startY: number;
  flyTimer = 0;
  lifetime = MAGIC_BOLT_LIFETIME;

  constructor(x: number, y: number, dir: Direction) {
    super(x, y, 18, 18, EntityType.MAGIC_BOLT);
    this.direction = dir;
    this.velX = dir === Direction.LEFT ? -MAGIC_BOLT_SPEED : MAGIC_BOLT_SPEED;
    this.startY = y;
  }

  update(dt: number) {
    super.update(dt);
    this.flyTimer++;
    this.x += this.velX;
    this.y = this.startY + Math.sin(this.flyTimer * MAGIC_BOLT_FREQ) * MAGIC_BOLT_AMP;
    this.lifetime--;
    if (this.lifetime <= 0) this.alive = false;
  }

  // Reset for object pooling.
  reset(x: number, y: number, dir: Direction) {
    this.x = x;
    this.y = y;
    this.width = 18;
    this.height = 18;
    this.direction = dir;
    this.velX = dir === Direction.LEFT ? -MAGIC_BOLT_SPEED : MAGIC_BOLT_SPEED;
    this.velY = 0;
    this.startY = y;
    this.flyTimer = 0;
    this.lifetime = MAGIC_BOLT_LIFETIME;
    this.alive = true;
    this.frame = 0;
  }
}

// ===========================================================================
// PlayerFireball: short-lived projectile thrown by the player while holding
// the Fire-Flower power-up. Bounces along the ground until its lifetime
// runs out or it strikes an enemy. Pooled by the engine.
// ===========================================================================

export class PlayerFireball extends Entity {
  lifetime = PLAYER_FIREBALL_LIFETIME;

  constructor(x: number, y: number, dir: Direction) {
    super(x, y, 16, 16, EntityType.PLAYER_FIREBALL);
    this.direction = dir;
    this.velX = dir === Direction.LEFT ? -PLAYER_FIREBALL_SPEED : PLAYER_FIREBALL_SPEED;
    this.velY = 0;
  }

  update(dt: number) {
    super.update(dt);
    this.velY += PLAYER_FIREBALL_GRAVITY;
    if (this.velY > MAX_FALL_SPEED) this.velY = MAX_FALL_SPEED;
    this.lifetime--;
    if (this.lifetime <= 0) this.alive = false;
  }

  // Engine calls this on solid-ground contact to bounce the ball.
  bounce() {
    this.velY = PLAYER_FIREBALL_BOUNCE;
  }

  // Reset for object pooling: re-use a dead instance instead of allocating.
  reset(x: number, y: number, dir: Direction) {
    this.x = x;
    this.y = y;
    this.width = 16;
    this.height = 16;
    this.direction = dir;
    this.velX = dir === Direction.LEFT ? -PLAYER_FIREBALL_SPEED : PLAYER_FIREBALL_SPEED;
    this.velY = 0;
    this.lifetime = PLAYER_FIREBALL_LIFETIME;
    this.alive = true;
    this.frame = 0;
    this.onGround = false;
  }
}


// ===========================================================================
// Theme-Projektile (Task #18): Coconut, Snowball, UFO-Laser
// ===========================================================================

// Vom Affen geworfene Kokosnuss — ballistische Bahn, Schaden bei Kontakt.
// Bewegung erfolgt extern über physics.moveEntity (entity_step.ts), so
// dass Wände und Decken die Frucht stoppen statt sie passieren zu lassen.
export class Coconut extends Entity {
  lifetime = COCONUT_LIFETIME;
  spin = 0;

  constructor(x: number, y: number, dir: Direction) {
    super(x, y, 16, 16, EntityType.COCONUT);
    this.direction = dir;
    this.velX = (dir === Direction.LEFT ? -1 : 1) * COCONUT_SPEED;
    this.velY = -3.8;
  }

  update(_dt: number) {
    this.velY = Math.min(MAX_FALL_SPEED, this.velY + COCONUT_GRAVITY);
    this.spin += 0.3;
    this.lifetime--;
    if (this.lifetime <= 0) this.alive = false;
  }
}

// Vom Yeti gerollter Schneeball — fällt zum Boden, rollt dann horizontal
// weiter und wächst dabei. Echte Tile-Kollisionen via physics.moveEntity.
export class Snowball extends Entity {
  lifetime = SNOWBALL_LIFETIME;
  size = SNOWBALL_START_SIZE;
  spin = 0;
  rolling = false;

  constructor(x: number, y: number, dir: Direction) {
    super(x, y, SNOWBALL_START_SIZE, SNOWBALL_START_SIZE, EntityType.SNOWBALL);
    this.direction = dir;
    this.velX = (dir === Direction.LEFT ? -1 : 1) * SNOWBALL_SPEED;
  }

  update(_dt: number) {
    // Schwerkraft solange wir noch in der Luft sind. Sobald der Boden
    // erreicht ist (rolling=true, gesetzt im entity_step nach hitFloor),
    // fällt der Schneeball nicht mehr — er rollt nur noch.
    if (!this.rolling) {
      this.velY = Math.min(MAX_FALL_SPEED, this.velY + GRAVITY * 0.4);
    } else {
      this.velY = 1; // sanftes Andrücken an den Boden, falls eine Stufe fällt
      // Wachstum nur während des Rollens — typisches Schneeball-Verhalten.
      if (this.size < SNOWBALL_MAX_SIZE) {
        this.size = Math.min(SNOWBALL_MAX_SIZE, this.size + SNOWBALL_GROW_RATE);
        const newSize = Math.round(this.size);
        // Von unten wachsen lassen, damit der Ball auf dem Boden bleibt.
        this.y -= newSize - this.height;
        this.width = newSize;
        this.height = newSize;
      }
    }
    // Spin-Geschwindigkeit hängt von der horizontalen Bewegung ab.
    this.spin += this.velX * 0.05;
    this.lifetime--;
    if (this.lifetime <= 0) this.alive = false;
  }
}

// Vom Mini-UFO abgefeuerter Laser — fällt senkrecht herab. Stirbt beim
// Auftreffen auf Boden (siehe entity_step.ts).
/** What the finale bosses throw. The looks are painted in renderer/shots.ts. */
export type Look='coconut'|'snow'|'crystal'|'rock'|'pillow'|'bolt'|'spark'|'trash'|'case'|'leaf'|'pearl'|'gear';
export class Missile extends Entity {
  spin=0;lifetime=260;
  constructor(x:number,y:number,readonly look:Look,vx:number,vy:number,readonly weight=.34,size=22){
    super(x-size/2,y-size/2,size,size,EntityType.COCONUT);
    this.velX=vx;this.velY=vy;this.direction=vx<0?Direction.LEFT:Direction.RIGHT;
  }
  update(dt:number){
    super.update(dt);
    this.velY=Math.min(12,this.velY+this.weight);
    this.x+=this.velX;this.y+=this.velY;
    this.spin+=.04*this.velX+.05;
    if(--this.lifetime<=0)this.alive=false;
  }
}

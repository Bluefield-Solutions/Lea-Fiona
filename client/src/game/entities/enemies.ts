import {
  BABY_DRAGON_AGGRO, BANZAI_BILL_AGGRO_RANGE, BANZAI_BILL_SIZE, BANZAI_BILL_SPEED,
  BAT_FLY_AMPLITUDE, BAT_FLY_SPEED, BAT_SPEED, BIG_BOO_SIZE, BIG_BOO_SPEED, BOMB_EXPLOSION_FRAMES,
  BOMB_OMB_FUSE_FRAMES, BOMB_OMB_SPEED, BABY_DRAGON_JUMP_FORCE, BABY_DRAGON_JUMP_INTERVAL, BABY_DRAGON_SPEED,
  CHUCK_WALK_SPEED, CRAB_SPEED, DEER_JUMP_FORCE, DEER_JUMP_INTERVAL, DEER_SPEED, Direction,
  DRAGON_EGG_CRACK_FRAMES, DRAGON_EGG_HATCH_RANGE, ENEMY_SPEED, EntityType,
  FISH_FLY_AMPLITUDE, FISH_FLY_SPEED, FISH_SPEED, GEYSER_ACTIVE, GEYSER_HEIGHT, GEYSER_INTERVAL, GEYSER_WARN,
  GHOST_FLY_AMPLITUDE, GHOST_FLY_SPEED, GHOST_SPEED, GRAVITY,
  KANGAROO_JUMP_FORCE, KANGAROO_JUMP_INTERVAL, KANGAROO_SPEED, KNIGHT_SPEED,
  LAVA_SLIME_HOP_FORCE, LAVA_SLIME_HOP_INTERVAL, LAVA_SLIME_SPEED, MAX_FALL_SPEED,
  MOUSE_FLEE_SPEED, MOUSE_JUMP_FORCE, MOUSE_JUMP_INTERVAL, MOUSE_SNIFF_DURATION, MOUSE_SNIFF_INTERVAL, MOUSE_SPEED,
  PIRANHA_HIDE_TIME, PIRANHA_SHOW_TIME, RAT_SPEED,
  SEAGULL_AMPLITUDE, SEAGULL_FLY_SPEED, SEAGULL_SPEED, SHEEP_JUMP_FORCE, SHEEP_JUMP_INTERVAL, SHEEP_SPEED,
  SNAKE_SPEED, SPIDER_DROP_SPEED, SPIDER_SPEED, SPIKE_BALL_ROLL_RATE, SPIKE_BALL_SPEED, TILE_SIZE,
  TRASHCAN_SPEED, TURTLE_SPEED, YETI_SPEED,
} from '../constants';
import { Entity } from './base';

// One promise for the whole game: nobody attacks without a sign. The easier
// the hero, the longer the sign and the longer the rest after an attack.
export const notice=[60,50,40,32];
export const respite=[180,145,110,85];
// Difficulty of the course that is being played, 0 (Fiona) to 3 (Stephan).
export const course={rank:0};
/** The dice of enemies and bosses. They roll apart from sparks and pollen, so
 *  the same start always leads to the same fight and can be replayed. */
let state=1;
export const seedDice=(n:number)=>{state=n|0||1;};
export const dice=()=>{
  state=Math.imul(state^state>>>15,0x2c1b3c6d)+0x9e3779b9|0;
  return ((state^state>>>13)>>>0)/4294967296;
};

export type Habit='charge'|'beat'|'pounce'|'flit'|'gust'|'dig'|'whistle'|'doze'|'armour'|'hide'|'snow'|'lob'
  |'boo'|'puff'|'moon'|'snap'|'roll'|'bounce'|'scan'|'glide'|'pack'|'swoop'|'dash'|'hop';

/** How much larger an enemy is than the measure it was built with. The small
 *  ones stand at about three fifths of a hero, the big ones eye to eye. Plants
 *  belong to their pipes, bosses and giants have a size of their own. */
const fixed=new Set([EntityType.BOSS,EntityType.PIRANHA,EntityType.BIG_BOO,EntityType.BANZAI_BILL]);
export const grown=(type:EntityType,h:number)=>fixed.has(type)?1:h<=30?1.34:h<=40?1.24:1.14;

/** Everything that walks, hops or flies against the hero. */
export class Foe extends Entity {
  isDead=false;deadTimer=0;deadFor=34;
  /** Walks on the floor. Flyers move by themselves. */
  grounded=true;
  edgeBehavior=true;
  patrol?:[number,number];
  habit:Habit|null=null;
  /** Price in multiples of a plain kill. */
  worth=1;
  hits=1;hitsTaken=0;
  /** Too heavy for shells and shockwaves. */
  tough=false;
  stompable=true;
  // Sign, attack, rest.
  windupTimer=0;strike=0;span=0;rest=0;run=0;homeY=0;
  /** A look over the edge before turning back. */
  pause=0;private turning=false;
  /** Startled or shoved. */
  stagger=0;
  dizzy=0;stunTimer=0;
  asleep=false;awake=true;
  /** Cannot be touched right now: below the ground or fading. */
  ghost=false;
  /** A stomp bounces off for the moment. */
  armour=false;
  swell=0;sunk=0;faint=0;glow?:string;
  /** Gone for another reason than being beaten. */
  lost=false;
  gentle=false;
  get charging(){return this.strike>0;}
  get still(){return this.pause>0||this.windupTimer>0||this.dizzy>0||this.stunTimer>0||this.stagger>5||this.asleep;}

  constructor(x:number,y:number,w:number,h:number,type:EntityType,public speed=0){
    // Grows from the soles and to both sides, so it stands where it was put.
    const k=grown(type,h);
    super(x-w*(k-1)/2,y-h*(k-1),w*k,h*k,type);
    this.direction=Direction.LEFT;
    this.velX=-speed;
  }

  update(dt:number){
    super.update(dt);
    if(this.isDead){
      this.deadTimer++;
      this.velX*=.9;
      this.velY=Math.min(MAX_FALL_SPEED,this.velY+GRAVITY*(this.grounded?1:.7));
      if(!this.grounded){this.x+=this.velX;this.y+=this.velY;}
      if(this.deadTimer>this.deadFor)this.alive=false;
      return;
    }
    if(this.rest)this.rest--;
    if(this.stagger)this.stagger--;
    if(this.dizzy)this.dizzy--;
    if(this.stunTimer)this.stunTimer--;
    if(this.pause && --this.pause===0 && this.turning){this.turning=false;this.flip();}
    if(!this.grounded)return;
    if(this.patrol && !this.pause && !this.strike){
      if(this.x<=this.patrol[0] && this.direction<0 || this.x>=this.patrol[1] && this.direction>0)this.turn();
    }
    this.velX=this.still?0:this.direction*this.speed;
    this.velY=Math.min(MAX_FALL_SPEED,this.velY+GRAVITY);
  }

  private flip(){this.direction=this.direction===Direction.LEFT?Direction.RIGHT:Direction.LEFT;}
  /** At an edge or a wall: stop, look, then walk back. */
  turn(){
    if(this.pause||this.isDead)return;
    this.pause=18;this.turning=true;this.velX=0;
  }
  /** At once, for shells, balls and whoever is pushed. */
  reverseDirection(){this.flip();this.velX=-this.velX;}

  /** A hit from above. True when it was the last one. */
  stomp():boolean{
    this.hitFlash=7;
    this.windupTimer=this.strike=this.sunk=0;this.ghost=false;
    if(++this.hitsTaken<this.hits){this.stunTimer=44;return false;}
    this.fall();
    return true;
  }
  fall(from=0){
    this.isDead=true;this.deadTimer=0;this.hitFlash=7;
    this.windupTimer=this.strike=this.dizzy=this.stunTimer=0;
    this.asleep=this.ghost=this.armour=false;this.swell=this.sunk=this.faint=0;this.glow=undefined;
    this.velX=this.grounded?0:-this.direction*1.7;
    this.velY=this.grounded?0:-3.4+from;
  }
  startle(){
    if(this.isDead||this.tough||this.armour)return;
    this.stagger=16;this.windupTimer=this.strike=0;this.asleep=false;this.rest=Math.max(this.rest,40);
    if(this.grounded && this.onGround)this.velY=-3.1;
  }
}

/** The native of a world. Its habit makes the character. */
export class Goomba extends Foe {
  constructor(x:number,y:number,patrol?:[number,number]){
    super(x,y,28,28,EntityType.GOOMBA,ENEMY_SPEED);
    this.patrol=patrol;
  }
}

// Trots along and leaps now and then. It crouches before every leap.
class Hopper extends Foe {
  jumpTimer=0;
  get jumpIn(){return this.still||this.strike?99:this.every-this.jumpTimer;}
  constructor(x:number,y:number,w:number,h:number,type:EntityType,speed:number,public every:number,public force:number){
    super(x,y,w,h,type,speed);
  }
  update(dt:number){
    super.update(dt);
    if(this.isDead||this.still||this.strike||!this.onGround)return;
    if(++this.jumpTimer>=this.every){this.velY=this.force;this.jumpTimer=0;this.onGround=false;}
  }
}
export class Deer extends Hopper {
  constructor(x:number,y:number){super(x,y,34,34,EntityType.DEER,DEER_SPEED,DEER_JUMP_INTERVAL,DEER_JUMP_FORCE);this.habit='pounce';}
}
export class BrownDeer extends Hopper {
  constructor(x:number,y:number){super(x,y,34,34,EntityType.DEER_BROWN,DEER_SPEED,DEER_JUMP_INTERVAL,DEER_JUMP_FORCE);this.habit='pounce';}
}
export class Sheep extends Hopper {
  constructor(x:number,y:number){super(x,y,36,32,EntityType.SHEEP,SHEEP_SPEED,SHEEP_JUMP_INTERVAL,SHEEP_JUMP_FORCE);this.habit='charge';}
}
export class Kangaroo extends Hopper {
  constructor(x:number,y:number){super(x,y,34,50,EntityType.KANGAROO,KANGAROO_SPEED,KANGAROO_JUMP_INTERVAL,KANGAROO_JUMP_FORCE);this.habit='pounce';this.worth=2;}
  /** Smaller, rarer hops for the youngest. */
  calm(){this.gentle=true;this.speed*=.6;this.every*=1.4;this.force*=.7;}
}
export class LavaSlime extends Hopper {
  constructor(x:number,y:number){super(x,y,30,22,EntityType.LAVA_SLIME,LAVA_SLIME_SPEED,LAVA_SLIME_HOP_INTERVAL,LAVA_SLIME_HOP_FORCE);this.habit='hop';this.tough=true;}
}
export class BabyDragon extends Hopper {
  hatchPop=8;
  constructor(x:number,y:number){super(x,y,26,24,EntityType.BABY_DRAGON,BABY_DRAGON_SPEED,BABY_DRAGON_JUMP_INTERVAL,BABY_DRAGON_JUMP_FORCE);this.habit='glide';}
  chase(playerX:number){
    const dx=playerX-this.x-this.width/2;
    if(!this.still && !this.strike && Math.abs(dx)>14 && Math.abs(dx)<BABY_DRAGON_AGGRO)this.direction=dx<0?Direction.LEFT:Direction.RIGHT;
    if(this.hatchPop>0)this.hatchPop--;
  }
}
export class Turtle extends Foe {
  constructor(x:number,y:number){super(x,y,36,30,EntityType.TURTLE,TURTLE_SPEED);this.habit='hide';}
}
export class Rat extends Foe {
  constructor(x:number,y:number){super(x,y,32,22,EntityType.RAT,RAT_SPEED);this.habit='pack';}
}
export class TrashCan extends Foe {
  constructor(x:number,y:number){super(x,y,30,32,EntityType.TRASH_CAN,TRASHCAN_SPEED);this.habit='snap';}
}
export class Snake extends Foe {
  blueTongue=false;
  constructor(x:number,y:number){super(x,y,32,16,EntityType.SNAKE,SNAKE_SPEED);this.habit='snap';}
}
export class CharginChuck extends Foe {
  constructor(x:number,y:number){super(x,y,36,44,EntityType.CHARGIN_CHUCK,CHUCK_WALK_SPEED);this.habit='charge';this.hits=3;this.worth=2;this.deadFor=44;}
}
export class Yeti extends Foe {
  constructor(x:number,y:number){super(x,y,36,44,EntityType.YETI,YETI_SPEED);this.habit='snow';this.hits=2;this.worth=2;this.tough=true;this.deadFor=44;}
}
export class Ape extends Foe {
  constructor(x:number,y:number){super(x,y,32,36,EntityType.APE,0);this.habit='lob';this.worth=2;this.tough=true;this.deadFor=44;}
}
export class Knight extends Foe {
  blockFlash=0;
  constructor(x:number,y:number){super(x,y,32,40,EntityType.KNIGHT,KNIGHT_SPEED);this.habit='charge';this.hits=2;this.worth=2;this.tough=true;this.deadFor=44;}
  update(dt:number){super.update(dt);if(this.blockFlash>0)this.blockFlash--;}
  /** The shield covers the side the knight looks to. */
  isShieldedFrom(playerCenterX:number){
    if(this.isDead||this.stunTimer>0||this.dizzy>0)return false;
    return (playerCenterX>this.x+this.width/2)===(this.direction===Direction.RIGHT);
  }
}

/** Two stomps: the first one makes it furious. */
export class Crab extends Foe {
  isAngry=false;
  constructor(x:number,y:number){super(x,y,30,22,EntityType.CRAB,CRAB_SPEED);this.habit='dig';this.hits=2;}
  stomp(){
    if(this.stunTimer>0)return false;
    const down=super.stomp();
    if(!down){this.stunTimer=30;this.isAngry=true;this.speed=CRAB_SPEED*1.8;this.habit='charge';this.worth=2;}
    return down;
  }
}

/** Kuschel-Mäuschen: flees into its hole, sniffs, loves cheese. Never attacks. */
export class Mouse extends Foe {
  jumpTimer = 0;
  fleeing = false;
  fleeDir = Direction.LEFT;
  sniffing = false;
  sniffTimer = 0;
  // Mauseloch-Interaktion (Logik/Positionen in entity_step).
  readonly homeX: number;      // Weltmitte des eigenen Lochs (= Spawn)
  // Burrow-Sequenz: 0 draußen · 1 einsinken · 2 versteckt · 3 auftauchen.
  burrow: 0 | 1 | 2 | 3 = 0;
  burrowTimer = 0;
  hideCd = 0;                  // Schonfrist nach dem Auftauchen
  // Fußspuren (Weltkoordinaten, verblassen). trackCd drosselt das Setzen.
  tracks: { x: number; y: number; life: number }[] = [];
  trackCd = 0;
  // Käse-Köder (Logik in entity_step): neugierig zum Käse laufen & knabbern.
  lured = false;
  nibbling = false;
  nibbleTimer = 0;
  lureCd = 0;

  constructor(x: number, y: number) {
    super(x, y, 30, 28, EntityType.MOUSE);
    this.direction = Direction.LEFT;
    this.velX = -MOUSE_SPEED;
    this.homeX = x + 15;       // deckt sich mit der Loch-Deko (e.x + 15)
  }

  update(dt: number) {
    super.update(dt);
    if (this.isDead || this.still) return;
    if (this.fleeing) {
      // Panik-Sprint zum Bau — kein Schnuppern/Knabbern.
      this.direction = this.fleeDir;
      this.velX = this.direction === Direction.LEFT ? -MOUSE_FLEE_SPEED : MOUSE_FLEE_SPEED;
      this.sniffing = false;
      this.sniffTimer = 0;
    } else if (this.nibbling) {
      this.velX = 0;     // steht am Käse und knabbert (Richtung von entity_step gesetzt)
      this.sniffing = false;
    } else if (this.lured) {
      // Neugierig Richtung Käse laufen (Richtung von entity_step gesetzt).
      this.velX = this.direction === Direction.LEFT ? -MOUSE_SPEED : MOUSE_SPEED;
      this.sniffing = false;
    } else {
      this.sniffTimer++;
      if (this.sniffing) {
        this.velX = 0;   // steht und schnuppert
        if (this.sniffTimer >= MOUSE_SNIFF_DURATION) { this.sniffing = false; this.sniffTimer = 0; }
      } else {
        this.velX = this.direction === Direction.LEFT ? -MOUSE_SPEED : MOUSE_SPEED;
        if (this.sniffTimer >= MOUSE_SNIFF_INTERVAL) { this.sniffing = true; this.sniffTimer = 0; }
      }
    }
    // Kurze Hüpfer nur beim normalen Umherlaufen (nicht beim Schnuppern/Knabbern).
    if (this.onGround && !this.sniffing && !this.nibbling) {
      this.jumpTimer++;
      if (this.jumpTimer >= MOUSE_JUMP_INTERVAL) {
        this.velY = MOUSE_JUMP_FORCE;
        this.jumpTimer = 0;
        this.onGround = false;
      }
    }
  }
}

export class Koopa extends Foe {
  isShell=false;
  shellMoving=false;
  // Enemies cleared since the last kick, for the bonus chain.
  shellCombo=0;
  shellSpeed=9; // faster than a running hero, so a kicked shell gets away
  /** A shell just kicked does not hurt the one who kicked it. */
  kickGrace=0;
  constructor(x:number,y:number){super(x,y,28,36,EntityType.KOOPA,ENEMY_SPEED);this.habit='snap';}
  update(dt:number){
    const slide=this.velX;
    super.update(dt);
    if(this.isDead)return;
    if(this.kickGrace>0)this.kickGrace--;
    if(this.isShell)this.velX=this.shellMoving?this.direction*this.shellSpeed:Math.abs(slide)<.1?0:slide*.95;
  }
  stomp(){
    this.windupTimer=this.strike=this.pause=0;
    if(this.isShell){this.shellMoving=!this.shellMoving;if(!this.shellMoving)this.velX=0;return false;}
    this.isShell=true;this.habit=null;this.patrol=undefined;
    const flat=24*1.24;
    this.velX=0;this.y+=this.height-flat;this.height=flat;
    return true;
  }
  kick(dir:Direction){
    this.shellMoving=true;this.direction=dir;this.kickGrace=16;this.shellCombo=0;
  }
  startle(){if(!this.isShell)super.startle();}
}

// Flyers wake when the hero comes near and swing around their own height.
class Flyer extends Foe {
  startY:number;flyTimer=0;active=false;activateDistance=280;
  constructor(x:number,y:number,w:number,h:number,type:EntityType,speed:number,public wing:number,public beat:number){
    super(x,y,w,h,type,speed);this.startY=y;this.grounded=false;this.awake=false;this.velX=0;
  }
  activate(playerX:number){
    if(this.active||Math.abs(playerX-this.x)>=this.activateDistance)return;
    this.active=this.awake=true;
    this.direction=playerX<this.x?Direction.LEFT:Direction.RIGHT;
  }
  get cruise(){return this.startY+Math.sin(this.flyTimer)*this.wing;}
  update(dt:number){
    super.update(dt);
    if(this.isDead||!this.active)return;
    this.flyTimer+=this.beat;
    if(this.windupTimer||this.strike||this.stagger){this.velX*=.8;return;}
    const old=this.y;
    this.y+=(this.cruise-this.y)*(Math.abs(this.cruise-this.y)>6?.09:1);
    this.velY=this.y-old;
    if(this.patrol && (this.x<this.patrol[0]&&this.direction<0||this.x>this.patrol[1]&&this.direction>0))this.reverseDirection();
    this.velX=this.direction*this.speed;
    this.x+=this.velX;
  }
}
export class Bat extends Flyer {
  constructor(x:number,y:number){super(x,y,28,22,EntityType.BAT,BAT_SPEED,BAT_FLY_AMPLITUDE,BAT_FLY_SPEED);this.activateDistance=250;this.habit='swoop';this.worth=2;}
  calm(){this.gentle=true;this.speed*=.55;this.wing*=.6;this.beat*=.7;}
}
export class Fish extends Flyer {
  constructor(x:number,y:number){super(x,y,28,18,EntityType.FISH,FISH_SPEED,FISH_FLY_AMPLITUDE,FISH_FLY_SPEED);this.habit='dash';}
}
export class Seagull extends Flyer {
  constructor(x:number,y:number){super(x,y,36,22,EntityType.SEAGULL,SEAGULL_SPEED,SEAGULL_AMPLITUDE,SEAGULL_FLY_SPEED);this.activateDistance=420;this.habit='swoop';this.worth=2;this.tough=true;}
}
/** Neither stomp nor slide reaches a ghost. */
export class Ghost extends Flyer {
  constructor(x:number,y:number,readonly variant:'castle'|'space'='castle'){
    super(x,y,28,28,EntityType.GHOST,GHOST_SPEED,GHOST_FLY_AMPLITUDE,GHOST_FLY_SPEED);
    this.activateDistance=320;this.habit='dash';this.stompable=false;this.tough=true;
  }
}
/** Creeps up from behind and hides its face when looked at. */
export class BigBoo extends Flyer {
  hidden=false;
  constructor(x:number,y:number){
    super(x,y,BIG_BOO_SIZE,BIG_BOO_SIZE,EntityType.BIG_BOO,BIG_BOO_SPEED,GHOST_FLY_AMPLITUDE,GHOST_FLY_SPEED);
    this.activateDistance=360;this.habit='dash';this.worth=2;this.deadFor=44;
  }
  watch(playerX:number,playerY:number,facing:Direction){
    if(!this.active||this.isDead)return;
    const dx=playerX-this.x-this.width/2;
    this.hidden=this.ghost=!this.strike && dx*facing<0;
    this.speed=this.hidden?0:BIG_BOO_SPEED;
    if(this.hidden){this.windupTimer=0;return;}
    if(!this.strike && Math.abs(dx)>20)this.direction=dx<0?Direction.LEFT:Direction.RIGHT;
    const dy=playerY-this.y-this.height/2;
    this.startY+=Math.sign(dy)*Math.min(.3,Math.abs(dy)*.01);
  }
}

/** Hums on the spot, then flies straight through. */
export class BanzaiBill extends Foe {
  active=false;
  constructor(x:number,y:number,dir:Direction=Direction.LEFT){
    super(x,y,BANZAI_BILL_SIZE,BANZAI_BILL_SIZE,EntityType.BANZAI_BILL,BANZAI_BILL_SPEED);
    this.direction=dir;this.velX=0;this.grounded=false;this.worth=2;this.deadFor=44;
  }
  activate(playerX:number,playerY:number){
    if(this.active||Math.hypot(playerX-this.x-this.width/2,playerY-this.y-this.height/2)>=BANZAI_BILL_AGGRO_RANGE)return;
    this.active=true;this.windupTimer=notice[course.rank];
  }
  update(dt:number){
    super.update(dt);
    if(this.isDead||!this.active)return;
    if(this.windupTimer>0){this.windupTimer--;return;}
    this.strike=1;
    this.velX=this.direction*this.speed;this.x+=this.velX*dt;
  }
}

/** Rustles at the rim of its pipe, then shoots up. */
export class PiranhaPlant extends Foe {
  pipeX:number;pipeTopY:number;
  hideTimer:number;showTimer=0;isHiding=true;
  emergeOffset=0;maxEmerge=38;
  playerNear=false;
  constructor(pipeCol:number,pipeTopRow:number){
    super(pipeCol*TILE_SIZE+TILE_SIZE-24,pipeTopRow*TILE_SIZE,48,40,EntityType.PIRANHA);
    this.pipeX=pipeCol*TILE_SIZE;this.pipeTopY=pipeTopRow*TILE_SIZE;
    this.grounded=false;this.worth=2;this.deadFor=26;
    // Leaves room for a whole sign before the first bite.
    this.hideTimer=Math.round((PIRANHA_HIDE_TIME-notice[0]-2)*dice());
  }
  update(dt:number){
    const x=this.x;
    super.update(dt);
    this.x=x;
    if(this.isDead)this.emergeOffset=Math.max(0,this.emergeOffset-2);
    else if(this.playerNear){
      // Never spears a hero who stands on the rim.
      this.emergeOffset=Math.max(0,this.emergeOffset-2.5);
      this.isHiding=true;this.hideTimer=this.showTimer=this.windupTimer=this.strike=0;
    }else if(this.isHiding){
      const wait=notice[course.rank];
      if(++this.hideTimer>=PIRANHA_HIDE_TIME-wait){
        this.windupTimer=PIRANHA_HIDE_TIME-this.hideTimer;
        this.emergeOffset+=(11+Math.sin(this.frame*.7)*1.5-this.emergeOffset)*.2;
      }else this.emergeOffset=Math.max(0,this.emergeOffset-.8);
      if(this.hideTimer>=PIRANHA_HIDE_TIME){this.isHiding=false;this.showTimer=this.windupTimer=0;}
    }else{
      this.strike=++this.showTimer<34?1:0;
      this.emergeOffset=Math.min(this.maxEmerge,this.emergeOffset+2.2);
      if(this.showTimer>=PIRANHA_SHOW_TIME){this.isHiding=true;this.hideTimer=0;}
    }
    this.y=this.pipeTopY-this.emergeOffset;
  }
  sensePlayer(playerCenterX:number){this.playerNear=Math.abs(playerCenterX-this.pipeX-TILE_SIZE)<TILE_SIZE*1.6;}
  get isExposed(){return !this.isDead && this.emergeOffset>13;}
}

/** Trembles on its thread, then drops and climbs back. */
export class Spider extends Foe {
  startY:number;webLength=0;maxWebLength=120;
  private returning=false;
  constructor(x:number,y:number){
    super(x,y,20,20,EntityType.SPIDER);
    this.startY=y;this.grounded=false;this.awake=false;this.worth=2;this.velX=0;
  }
  activate(playerX:number){
    if(this.awake||this.rest||Math.abs(playerX-this.x)>=180)return;
    this.awake=true;this.windupTimer=notice[course.rank];
  }
  update(dt:number){
    super.update(dt);
    if(this.isDead||!this.awake)return;
    this.velY=0;
    if(this.windupTimer>0){
      this.windupTimer--;
      this.y=this.startY+7+Math.sin(this.frame*.9)*1.4;
    }else if(!this.returning){
      this.strike=1;
      this.velY=SPIDER_DROP_SPEED;this.y+=this.velY;
      if(this.y-this.startY>=this.maxWebLength){this.returning=true;this.strike=0;}
    }else{
      this.y-=SPIDER_SPEED;
      if(this.y<=this.startY){this.y=this.startY;this.returning=this.awake=false;this.rest=respite[course.rank]>>1;}
    }
    this.webLength=Math.max(0,this.y-this.startY);
  }
}

/** A stomp lights the fuse instead of beating it. */
export class BombOmb extends Foe {
  isLit=false;fuseTimer=0;
  constructor(x:number,y:number){super(x,y,30,30,EntityType.BOMB_OMB,BOMB_OMB_SPEED);this.habit='snap';}
  update(dt:number){
    super.update(dt);
    if(this.isDead||!this.isLit)return;
    this.velX=0;this.fuseTimer++;
  }
  light(){
    if(this.isLit||this.isDead)return;
    this.isLit=true;this.habit=null;this.windupTimer=this.strike=this.fuseTimer=0;
  }
  get shouldExplode(){return this.isLit && this.fuseTimer>=BOMB_OMB_FUSE_FRAMES && !this.isDead;}
  get fuseFraction(){return this.isLit?Math.min(1,this.fuseTimer/BOMB_OMB_FUSE_FRAMES):0;}
}

/** Rolls over every ledge and hurts from above as well. */
export class SpikeBall extends Foe {
  roll=0;
  constructor(x:number,y:number){
    super(x,y,32,32,EntityType.SPIKE_BALL,SPIKE_BALL_SPEED);
    this.habit='charge';this.edgeBehavior=false;this.stompable=false;
  }
  update(dt:number){super.update(dt);if(!this.isDead)this.roll+=this.velX/SPIKE_BALL_SPEED*SPIKE_BALL_ROLL_RATE;}
}

export class DragonEgg extends Entity {
  cracking = false;
  crackTimer = 0;
  hatched = false;              // von der Engine gelesen: dann Baby-Drache spawnen
  wobble = 0;

  constructor(x: number, y: number) {
    // etwas kleiner als ein Tile, sitzt auf dem Boden.
    super(x, y, 26, 30, EntityType.DRAGON_EGG);
  }

  /** Von der Engine je Frame mit der Spieler-Mitte gefüttert. */
  proximity(playerX: number, playerY: number) {
    if (this.hatched) return;
    const dx = playerX - (this.x + this.width / 2);
    const dy = playerY - (this.y + this.height / 2);
    const near = Math.abs(dx) < DRAGON_EGG_HATCH_RANGE && Math.abs(dy) < DRAGON_EGG_HATCH_RANGE * 1.4;
    if (near && !this.cracking) this.cracking = true;
  }

  update(dt: number) {
    super.update(dt);
    this.wobble += 1;
    if (this.cracking && !this.hatched) {
      this.crackTimer++;
      if (this.crackTimer >= DRAGON_EGG_CRACK_FRAMES) {
        this.hatched = true;
        this.alive = false;      // Ei verschwindet, Engine spawnt den Baby-Drachen
      }
    }
  }
}

/** Sprengbrunnen: rests, bubbles as a warning, then shoots up. */
export class Geyser extends Entity {
  phase: 0 | 1 | 2 = 0;
  timer = GEYSER_INTERVAL;
  readonly blastH = GEYSER_HEIGHT * TILE_SIZE;

  constructor(x: number, y: number) {
    super(x, y, 24, 12, EntityType.GEYSER);
  }

  update(dt: number) {
    this.timer--;
    if (this.timer <= 0) {
      if (this.phase === 0) { this.phase = 1; this.timer = GEYSER_WARN; }
      else if (this.phase === 1) { this.phase = 2; this.timer = GEYSER_ACTIVE; }
      else { this.phase = 0; this.timer = GEYSER_INTERVAL; }
    }
  }

  get active(): boolean { return this.phase === 2; }
}

/** The blast of a bomb. Hazard for the hero, sweeps up enemies. */
export class BombExplosion extends Entity {
  age = 0;
  maxAge = BOMB_EXPLOSION_FRAMES;

  constructor(x: number, y: number) {
    // Sized so the AABB covers the visual blast radius. Position is
    // centre-anchored — engine passes the bomb's centre.
    const size = 96;
    super(x - size / 2, y - size / 2, size, size, EntityType.BOMB_EXPLOSION);
  }

  update(dt: number) {
    super.update(dt);
    this.age++;
    if (this.age >= this.maxAge) this.alive = false;
  }

  // 0..1 progress for renderer easing.
  get progress(): number {
    return Math.min(1, this.age / this.maxAge);
  }
}

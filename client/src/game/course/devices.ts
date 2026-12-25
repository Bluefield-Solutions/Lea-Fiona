import type { GameEngine } from '../engine';
import type { Player } from '../entities';
import { TILE_SIZE as U, TileType as T } from '../constants';
import { MovingPlatform } from '../entities/fx';
import { Foe } from '../entities/enemies';
import { Boss } from '../entities/champion';
import { audio } from '../audio';

// The machines of the courses. All of them run on the game clock and keep
// their whole state in plain fields, so a run can be repeated exactly.
// Coordinates are pixels in the world.

export abstract class Device {
  /** Range in which the device is awake and drawn. */
  constructor(public left:number,public right:number){}
  /** The hero starts again. Things behind stay as they are. */
  reset(_g:GameEngine){}
  /** Before the hero moves. */
  before(_g:GameEngine,_p:Player){}
  /** After the hero has found its place. */
  after(_g:GameEngine,_p:Player){}
}
const mid=(p:Player)=>p.x+p.width/2, waist=(p:Player)=>p.y+p.height/2, feet=(p:Player)=>p.y+p.height;
const near=(p:Player,x:number,y:number,r:number)=>
  Math.abs(mid(p)-x)<r+p.width*.32 && y>p.y-r && y<feet(p)+r;
/** Moves the hero sideways if there is room. */
function shove(g:GameEngine,p:Player,dx:number){
  if(g.fits(p.x+p.footInset+dx,p.y,p.width-2*p.footInset,p.height))p.x+=dx;
}

/** A machine takes the hero in: standing at full height, holding on to nothing.
 *  Without this whoever came in ducking stayed small for the rest of the way. */
export function takeIn(p:Player){
  if(p.isDucking)p.performUnduck();
  p.wantsUnduck=p.isSliding=p.isGroundPounding=p.isJumping=p.isClimbing=p.isSwinging=p.isVineSwinging=p.grappleActive=false;
  p.vineAim=null;p.vineCarry=p.dashTimer=0;p.flight=null;
}

// ---- Barrels -------------------------------------------------------------
/** Shoots the hero along a straight line to the next one or to a landing. */
export class Barrel extends Device {
  inside=0;pop=0;ready=0;angle:number;
  readonly aim:number;readonly ticks:number;
  constructor(public x:number,public y:number,public tx:number,public ty:number,public swing=0,public wait=34,public speed=12.5){
    super(Math.min(x,tx)-60,Math.max(x,tx)+60);
    this.aim=Math.atan2(ty-y,tx-x);this.angle=this.aim;
    this.ticks=Math.max(6,Math.round(Math.hypot(tx-x,ty-y)/speed)-1);
  }
  reset(){this.inside=this.pop=this.ready=0;}
  /** The lowest barrels hang just above the ground. A tall hero would stand in
   *  it with both feet, and the shot would end before it began. */
  private hold(p:Player){p.x=this.x-p.width/2;p.y=this.y-Math.max(p.height/2,p.height-36);}
  before(g:GameEngine,p:Player){
    if(this.pop>0)this.pop--;
    if(this.ready>0)this.ready--;
    if(this.swing)this.angle=this.aim+this.swing*Math.sin(g.levelFrame*.052);
    if(!this.inside)return;
    this.hold(p);
    p.velX=p.velY=0;p.concealed=true;p.onGround=false;p.hasDoubleJumped=true;p.isGroundPounding=false;
    this.inside++;
    const straight=!this.swing||Math.abs(this.angle-this.aim)<.045;
    const press=g.input.jumpPressed&&this.inside>9;
    if(!press && !(this.inside>this.wait&&straight))return;
    // A near miss is corrected: the swing asks for timing, not for luck.
    const way=Math.abs(this.angle-this.aim)<.2?this.aim:this.angle;
    this.inside=0;this.pop=16;this.ready=26;
    p.concealed=false;p.hasDoubleJumped=false;p.jumpHeld=true;
    p.flight={vx:Math.cos(way)*this.speed,vy:Math.sin(way)*this.speed,t:this.ticks};
    p.direction=p.flight.vx<0?-1:1;
    p.flipSpin=p.flipTotal=30;p.flipDir=p.direction;
    p.velX=p.flight.vx;p.velY=p.flight.vy;
    audio.playSfx('bounceBoost',g.panForWorldX(this.x),.8);
    g.spawnSparks(this.x,this.y);g.shakeCamera(2.2,5);
  }
  after(_g:GameEngine,p:Player){
    if(this.inside||this.ready||p.isClimbing||!near(p,this.x,this.y,17))return;
    this.inside=1;this.pop=10;
    takeIn(p);p.concealed=true;p.velX=p.velY=0;
    this.hold(p);
    audio.playSfx('blockHit',0,.8);
  }
}

// ---- Rides ---------------------------------------------------------------
export type Skin='cart'|'wagon'|'cuddle'|'log'|'comet'|'sled'|'balloon'|'roo'|'dragon'|'leaf'|'cloud'|'shell'|'gondola';
/** Turns the ride over: from and to are points of the way, the rest is the circle of the rail. */
export type Loop={from:number;to:number;x:number;y:number;r:number;drift:number};
/** A way with everything that belongs to it. bare: legs without a rail, flown through the air. */
export type Line={way:[number,number][];bare?:Set<number>;loops?:Loop[];tilt?:number[]};
const legs=(way:[number,number][])=>way.slice(1).map((q,i)=>Math.hypot(q[0]-way[i][0],q[1]-way[i][1]));
/** Waits for a rider and then follows its way. */
export class Ride extends MovingPlatform {
  going=0;at=0;done=0;
  /** Which line the points are set to, and the lamp that sets them. */
  line=0;
  /** Lean of the car on the rail, and whether it hangs in a loop with a rider strapped in. */
  tilt=0;looping=false;strapped=false;
  /** Ticks the car trembles at the end of a broken rail before it plunges, 0 for a car that stays. */
  drop=0;sinking=0;
  lengths:number[];total:number;way:[number,number][];
  readonly home0:[number,number];
  constructor(way:[number,number][],tiles:number,public skin:Skin,public pace:number,public hop=0,public lead=16,
    public lines:Line[]=[{way}],public fork=0,public lamp?:{x:number;y:number}){
    super(way[0][0],way[0][1],tiles,'h',0,0);
    this.way=way;this.home0=[...way[0]];
    this.lengths=legs(way);
    this.total=this.lengths.reduce((a,b)=>a+b,0);
  }
  /** Sets the points. Works only while the car has not passed them. */
  choose(n:number){
    if(!this.lines[n]||this.line===n||this.at>this.fork)return false;
    this.line=n;this.way=this.lines[n].way;this.lengths=legs(this.way);this.total=this.lengths.reduce((a,b)=>a+b,0);
    return true;
  }
  board(){if(!this.going&&!this.done)this.going=1;}
  home(){
    this.going=this.at=this.done=this.tilt=this.sinking=0;this.looping=this.strapped=false;this.choose(0);
    [this.x,this.y]=this.home0;this.prevX=this.x;this.prevY=this.y;
  }
  /** Leg of the way at a distance, and how far along it. */
  leg(at:number){
    let i=0;while(i<this.lengths.length-1&&at>this.lengths[i])at-=this.lengths[i++];
    return [i,Math.min(1,at/Math.max(1,this.lengths[i]))] as const;
  }
  spot(at:number){
    const [i,u]=this.leg(at),[a,b]=[this.way[i],this.way[i+1]];
    return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u] as const;
  }
  /** Faster through a loop and downhill, never faster than a hero can follow. */
  get speedNow(){
    if(this.going<=this.lead)return 0;
    const v=this.pace*Math.min(1,(this.going-this.lead)/40);
    return this.looping?Math.max(4.4,v*1.5):v;
  }
  update(){
    this.prevX=this.x;this.prevY=this.y;
    if(this.done){this.done++;return;}
    if(this.sinking){
      // Trembles, gives a jolt, and is gone. Time enough to leap to the next one.
      const t=++this.sinking-this.drop,[x,y]=this.spot(this.total);
      this.x=x+(t<0?Math.sin(this.sinking*1.9)*(1+1.6*this.sinking/this.drop):0);
      this.y=t<0?y+2.5*this.sinking/this.drop:this.y+Math.min(12,t*.34);
      this.tilt=t<0?0:Math.min(.7,t*.018);
      if(t>95)this.done=1;
      return;
    }
    if(!this.going)return;
    this.going++;
    this.at=Math.min(this.total,this.at+this.speedNow);
    const [x,y]=this.spot(this.at),[i,u]=this.leg(this.at),now=this.lines[this.line];
    this.x=x;this.y=y-(this.hop?this.hop*Math.abs(Math.sin(this.at/this.span*Math.PI)):0);
    this.looping=!!now.loops?.some(q=>i>=q.from&&i<q.to);
    this.tilt=now.tilt?now.tilt[i]+(now.tilt[i+1]-now.tilt[i])*u:0;
    if(this.at>=this.total){if(this.drop)this.sinking=1;else this.done=1;this.going=0;this.tilt=0;this.looping=false;}
  }
  get span(){return this.total/Math.max(1,Math.round(this.total/210));}
}
/** One of a row that comes round again: traffic, logs on a river. */
export class Convoy extends MovingPlatform {
  constructor(x:number,y:number,tiles:number,public skin:Skin,public from:number,public to:number,public pace:number){super(x,y,tiles,'h',0,0);}
  update(){
    this.prevX=this.x;this.prevY=this.y;
    this.x+=this.pace;
    if(this.pace>0&&this.x>this.to){this.x-=this.to-this.from;this.prevX=this.x;}
    if(this.pace<0&&this.x<this.from){this.x+=this.to-this.from;this.prevX=this.x;}
  }
}

// ---- Blocks that come and go ---------------------------------------------
export type Cell={c:number;r:number;g:number;t:number};
/** Two sets of blocks. One stands while the other rests. */
export class Swap extends Device {
  phase=0;clock=0;flash=0;
  constructor(public cells:Cell[],public mode:'beat'|'jump'|'pad',public period=96,public pads:{x:number;y:number;t:number}[]=[]){
    super(Math.min(...cells.map(c=>c.c),...pads.map(q=>q.x/U))*U-U,Math.max(...cells.map(c=>c.c),...pads.map(q=>q.x/U))*U+2*U);
  }
  set(g:GameEngine){for(const c of this.cells)g.physics.setTile(c.c,c.r,c.g===this.phase?T.LEDGE:T.EMPTY);}
  reset(g:GameEngine){this.phase=0;this.clock=0;this.set(g);}
  turn(g:GameEngine){this.phase^=1;this.flash=12;this.set(g);audio.playSfx('select',0,this.phase?1.26:1);}
  /** Ticks until the next change, for the blinking. */
  get left_(){return this.mode==='beat'?this.period-this.clock%this.period:99;}
  before(g:GameEngine,p:Player){
    if(this.flash>0)this.flash--;
    for(const c of this.cells)c.t+=((c.g===this.phase?1:0)-c.t)*.3;
    if(this.mode==='beat'){if(++this.clock%this.period===0)this.turn(g);else if(this.left_===30||this.left_===15)audio.playSfx('blockHit',0,1.5);}
    else if(this.mode==='jump'&&p.jumpedThisFrame&&mid(p)>this.left-U*3&&mid(p)<this.right)this.turn(g);
  }
  after(g:GameEngine,p:Player){
    for(const q of this.pads){
      if(q.t>0)q.t--;
      if(q.t<=0&&p.onGround&&Math.abs(mid(p)-q.x)<30&&Math.abs(feet(p)-q.y)<6){this.turn(g);q.t=40;g.spawnSparks(q.x,q.y);}
      else if(q.t>0&&Math.abs(mid(p)-q.x)<44)q.t=Math.max(q.t,12);
    }
  }
}
/** Gives way under the feet and grows back. */
export class Crumble extends Device {
  constructor(public cells:Cell[],public skin:'ice'|'plank'|'cloud'|'rock',public patience=30,public back=150){
    super(Math.min(...cells.map(c=>c.c))*U-U,Math.max(...cells.map(c=>c.c))*U+2*U);
  }
  reset(g:GameEngine){for(const c of this.cells){c.t=0;g.physics.setTile(c.c,c.r,T.LEDGE);}}
  after(g:GameEngine,p:Player){
    const on=p.onGround&&!p.concealed,row=Math.round(feet(p)/U),l=(p.x+p.footInset)/U,r=(p.x+p.width-p.footInset)/U;
    for(const c of this.cells){
      if(c.t<0){
        // Never grows back into the hero.
        if(++c.t===0){
          if(p.x+p.width>c.c*U&&p.x<c.c*U+U&&feet(p)>c.r*U&&p.y<c.r*U+U)c.t=-6;
          else g.physics.setTile(c.c,c.r,T.LEDGE);
        }
        continue;
      }
      const touch=on&&c.r===row&&c.c+1>l&&c.c<r;
      if(!c.t&&!touch)continue;
      if(!c.t)audio.playSfx('blockHit',g.panForWorldX(c.c*U),1.3);
      if(++c.t>=this.patience){c.t=-this.back;g.physics.setTile(c.c,c.r,T.EMPTY);audio.playSfx('brickBreak',g.panForWorldX(c.c*U),1.1);}
    }
  }
}
/** Steps that appear one after another once their source is touched. */
export class Bloom extends Device {
  on=0;
  constructor(public x:number,public y:number,public cells:Cell[],public skin:'leaf'|'shard'|'ice'|'cloud'|'star',public pace=7,public life=0,public lamp=false){
    super(Math.min(x/U,...cells.map(c=>c.c))*U-U,Math.max(x/U,...cells.map(c=>c.c))*U+2*U);
  }
  reset(g:GameEngine){
    // Steps that wilt start again, the others stay for good.
    if(!this.life&&this.on)return;
    this.on=0;for(const c of this.cells){c.t=0;g.physics.setTile(c.c,c.r,T.EMPTY);}
  }
  before(g:GameEngine,p:Player){
    if(!this.on){
      if(!near(p,this.x,this.y,20))return;
      this.on=1;audio.playSfx('powerup',0,1.2);g.spawnStarParticles(this.x,this.y);
    }
    this.on++;
    let gone=0;
    for(let i=0;i<this.cells.length;i++){
      const c=this.cells[i],age=this.on-6-c.g*this.pace;
      const dying=this.life?age-this.life:-1;
      const want=age>0&&dying<0;
      if(want&&g.physics.getTile(c.c,c.r)===T.EMPTY){g.physics.setTile(c.c,c.r,T.LEDGE);if(i===0||this.cells[i-1].g!==c.g)audio.playSfx('coin',g.panForWorldX(c.c*U),.7+c.g%8*.09);}
      if(!want&&g.physics.getTile(c.c,c.r)===T.LEDGE)g.physics.setTile(c.c,c.r,T.EMPTY);
      c.t+=((want?1:0)-c.t)*.25;
      if(dying>30)gone++;
    }
    if(this.life&&gone===this.cells.length)this.on=0;
  }
}

// ---- Air, water, darkness ------------------------------------------------
/** Pushes sideways. With a period it turns round, with a calm in between. */
export class Stream extends Device {
  clock=0;force=1;
  constructor(left:number,right:number,public top:number,public bottom:number,public push:number,public period=0,public skin:'wind'|'water'|'sand'|'belt'='wind'){super(left,right);}
  reset(){this.clock=0;}
  before(g:GameEngine,p:Player){
    this.clock++;
    if(this.period){const u=this.clock%(2*this.period)/this.period,s=u<1?1:-1,v=u%1;this.force=s*Math.min(1,v*7,(1-v)*7);}
    const x=mid(p);
    if(p.concealed||p.isClimbing||p.isSwinging||p.isVineSwinging||x<this.left||x>this.right||waist(p)<this.top||p.y>this.bottom)return;
    if(this.skin==='belt'){if(p.onGround)shove(g,p,this.push*this.force);return;}
    shove(g,p,this.push*this.force*(p.onGround?.5:1));
  }
}
/** A surface that rises and falls, or climbs once and for all. */
export class Tide extends Device {
  clock=0;y:number;going=0;
  /** Closes behind the hero once the lava starts to rise: column, row. */
  gate:[number,number][]=[];
  constructor(left:number,right:number,public low:number,public high:number,public period:number,public kind:'water'|'lava',public once=0){super(left,right);this.y=low;}
  reset(g:GameEngine){this.clock=0;this.going=0;this.y=this.low;this.shut(g,false);}
  shut(g:GameEngine,on:boolean){for(const [c,r] of this.gate)g.physics.setTile(c,r,on?T.STONE:T.EMPTY);}
  /** Rate of change, for what is drawn. */
  get rising(){return this.once?this.going>0:this.clock%this.period<this.period*.5;}
  before(g:GameEngine,p:Player){
    if(this.once){
      if(!this.going&&mid(p)>this.left+U*2.2&&mid(p)<this.right){this.going=1;this.shut(g,true);audio.playSfx('monsterRoar',0,.6);g.shakeCamera(4,40);g.announce('Schnell nach oben!');}
      if(this.going)this.going++;
      if(this.going>40)this.y=Math.max(this.high,this.y-this.once);
      return;
    }
    this.clock++;
    const u=this.clock%this.period/this.period;
    const s=u<.15?0:u<.5?(u-.15)/.35:u<.68?1:1-(u-.68)/.32;
    this.y=this.low+(this.high-this.low)*s*s*(3-2*s);
  }
  after(g:GameEngine,p:Player){
    if(this.kind!=='lava'||mid(p)<this.left||mid(p)>this.right||feet(p)<this.y+7||p.isDead)return;
    g.playerHit();
    p.velY=-13.5;p.onGround=false;p.isJumping=true;p.noJumpCutTimer=12;
    // The lava backs off a little, so one slip is not the end.
    if(this.once){this.y=Math.min(this.low,this.y+70);g.spawnSparks(mid(p),feet(p));}
  }
}
/** Darkness between two columns. Lamps and the hero carry light. */
export class Dark extends Device {
  level=0;
  constructor(left:number,right:number,public depth=.86,public tint='10,8,34'){super(left,right);}
  after(_g:GameEngine,p:Player){
    const x=mid(p),d=Math.min(x-this.left,this.right-x);
    this.level+=(Math.max(0,Math.min(1,(d+40)/160))-this.level)*.06;
  }
}
/** Down is up. The axis is a line between two rows of tiles. */
export class Flip extends Device {
  constructor(left:number,right:number,public axis:number){super(left,right);}
  after(g:GameEngine,p:Player){
    const inside=mid(p)>this.left&&mid(p)<this.right;
    if(inside===(p.gravityAxis!==0))return;
    p.gravityAxis=inside?this.axis:0;
    p.velY=-p.velY*.4;p.onGround=false;
    p.flipSpin=0;audio.playSfx('doubleJump',0,inside?1.3:.8);g.spawnSparks(mid(p),waist(p));
  }
}

// ---- Things to dodge -----------------------------------------------------
/** A spiked ball on a chain. arc 0 turns all the way round. */
export class Flail extends Device {
  constructor(public x:number,public y:number,public len:number,public arc:number,public speed:number,public phase=0){super(x-len-40,x+len+40);}
  at(t:number){const a=this.arc?Math.PI/2+this.arc*Math.sin(t*this.speed+this.phase):t*this.speed+this.phase;return [this.x+Math.cos(a)*this.len,this.y+Math.sin(a)*this.len] as const;}
  after(g:GameEngine,p:Player){
    const [x,y]=this.at(g.levelFrame);
    if(!p.isDead&&!p.concealed&&Math.abs(mid(p)-x)<13+p.width*.26&&y>p.y-4&&y<feet(p)+9)g.playerHit();
  }
}
/** Hangs, shivers, falls, rests and climbs back. */
export class Stamp extends Device {
  clock:number;y:number;
  constructor(public x:number,public top:number,public floor:number,public period:number,phase=0,public size=64){super(x-size,x+size);this.clock=phase;this.y=top;}
  get act(){const c=this.clock%this.period;return c<this.period-104?'hang':c<this.period-74?'sign':c<this.period-40?'down':'up';}
  before(g:GameEngine){
    this.clock++;
    const rest=this.floor-this.size;
    switch(this.act){
      case 'down':{const was=this.y;this.y=Math.min(rest,this.y+11);
        if(was<rest&&this.y>=rest){g.shakeCamera(3,7);audio.playSfx('stomp',g.panForWorldX(this.x),.6);for(const s of [-1,1])g.spawnDust(this.x+s*24,this.floor,s);}break;}
      case 'up':this.y=Math.max(this.top,this.y-5.2);break;
      default:this.y=this.top;
    }
  }
  after(g:GameEngine,p:Player){
    if(p.isDead||p.concealed||this.act!=='down')return;
    if(Math.abs(mid(p)-this.x)<this.size*.42+p.width*.24&&p.y<this.y+this.size-6&&feet(p)>this.y+10)g.playerHit();
  }
}
/** A round cushion that throws the hero off. */
export class Bumper extends Device {
  hit=0;
  constructor(public x:number,public y:number,public kick=11.5){super(x-60,x+60);}
  after(g:GameEngine,p:Player){
    if(this.hit>0)this.hit--;
    if(this.hit>6||p.isDead||p.concealed)return;
    const dx=mid(p)-this.x,dy=Math.max(p.y,Math.min(feet(p),this.y))-this.y;
    if(Math.abs(dx)>22+p.width*.28||Math.abs(dy)>22)return;
    const above=feet(p)<this.y+18;
    this.hit=14;p.flight=null;
    p.velY=above?-this.kick*1.18:-this.kick*.5;p.velX=above?p.velX:Math.sign(dx||1)*this.kick*.8;
    p.onGround=false;p.isJumping=true;p.noJumpCutTimer=10;p.hasDoubleJumped=false;p.canDoubleJump=true;p.isGroundPounding=false;
    audio.playSfx('bounceBoost',g.panForWorldX(this.x),1.15);g.spawnSparks(this.x,this.y);
  }
}
/** Someone sleeps in the wall. Whoever moves while the eye is open is blown back. */
export class Watcher extends Device {
  clock=0;puff=0;caught=0;
  constructor(left:number,right:number,public y:number,public calm:number,public stare:number){super(left,right);}
  reset(){this.clock=this.puff=0;}
  get act(){const c=this.clock%(this.calm+this.stare+34);return c<this.calm?'sleep':c<this.calm+34?'sign':'stare';}
  before(g:GameEngine,p:Player){
    const x=mid(p);
    if(this.puff>0){this.puff--;p.velX=-6.2;if(this.puff>12&&p.onGround)p.velY=-3;}
    if(x<this.left||x>this.right)return;
    const was=this.act;this.clock++;
    if(was!=='sign'&&this.act==='sign'){audio.playSfx('dinoSnore',0,1.4);g.announce('Pssst! Stehen bleiben!');}
    if(this.act==='stare'&&!this.puff&&this.clock%(this.calm+this.stare+34)>this.calm+44&&Math.abs(p.velX)>1.1){
      this.puff=26;this.caught++;audio.playSfx('monsterRoar',0,1.5);g.shakeCamera(3,10);
      for(let i=0;i<6;i++)g.spawnDust(x+20,p.y+i*14,-1);
    }
  }
}

// ---- The crystal of wonders -------------------------------------------------
export type WonderPlan={text:string;end:string;tint:string;gravity?:number;bounce?:boolean;coins:'rain'|'arcs'|'river'|'fountain'|'land';fast?:boolean;night?:boolean;
  /** Twice as big: enemies tumble away. */ giant?:boolean;/** Holding jump lifts the hero. */ fly?:boolean;/** Everything turns into black shapes before a bright sky. */ shadow?:boolean;/** Enemies dance instead of fighting, friends queue up behind. */ party?:boolean};
/** The wonder that is running right now. */
export function wonderOf(g:GameEngine):Wonder|null{
  for(const d of g.level.journey?.devices??[])if(d instanceof Wonder&&d.state==='on')return d;
  return null;
}
export class Wonder extends Device {
  state:'waiting'|'on'|'over'='waiting';clock=0;drop=0;caught=0;
  bits:{x:number;y:number;vx:number;vy:number;t:number}[]=[];
  constructor(public x:number,public y:number,public end:number,public plan:WonderPlan,public span=780){super(x-80,end+400);}
  get glow(){return this.state==='on'?Math.min(1,this.clock/40,(this.span-this.clock)/60):0;}
  before(g:GameEngine,p:Player){
    if(this.state!=='on')return;
    this.clock++;
    const w=this.plan;
    if(w.fast&&p.onGround&&Math.abs(p.velX)>2&&(g.input.left||g.input.right))p.velX=Math.sign(p.velX)*Math.max(Math.abs(p.velX),8.2);
    if(w.gravity&&!p.onGround&&p.velY>-9)p.velY-=.5*(1-w.gravity);
    if(w.bounce&&p.landedThisFrame&&!g.input.down){p.velY=-10.4;p.onGround=false;p.isJumping=true;p.noJumpCutTimer=8;p.canDoubleJump=true;p.hasDoubleJumped=false;}
    if(w.fly&&!p.isDead){
      if(g.input.jump){p.velY=Math.max(p.velY-1.35,-5.4);p.noJumpCutTimer=4;if(this.clock%16===0){g.wingFlutters.push({x:mid(p),y:feet(p)-8,age:0,max:16,dir:p.direction>=0?1:-1});audio.playSfx('dinoFlutter',0,1.5);}}
      else p.velY=Math.min(p.velY,2.6);
      if(p.y<g.camera.y+26&&p.velY<0)p.velY=0;
    }
    if(w.giant||w.party)for(const e of g.entities){
      if(!(e instanceof Foe)||e instanceof Boss||e.isDead||!e.alive||Math.abs(e.x-p.x)>900)continue;
      e.dizzy=Math.max(e.dizzy,2);e.windupTimer=e.strike=0;
      if(w.giant&&Math.abs(e.x+e.width/2-mid(p))<72+e.width/2&&e.y+e.height>p.y-60&&e.y<feet(p)+8){
        e.isDead=true;e.deadTimer=0;e.velY=-7;p.addScore(100);audio.playSfx('kick',g.panForWorldX(e.x));g.spawnStarParticles(e.x+e.width/2,e.y);
      }
    }
    if(p.landedThisFrame&&(w.giant||w.coins==='land')){
      g.shakeCamera(w.giant?3.4:1.6,9);for(const side of [-1,1])for(let i=0;i<(w.giant?3:1);i++)g.spawnDust(mid(p)+side*(10+i*14),feet(p),side);audio.playSfx('land',0,.6);
      if(w.coins==='land'&&this.clock<this.span-60)for(let i=0;i<5;i++)this.bits.push({x:mid(p)+(i-1.4)*16,y:feet(p)-10,vx:1.1+(i-1)*.9,vy:-8.2-(i*7%5)*.7,t:-14});
    }
    if(this.clock%(w.coins==='land'?30:9)===0&&this.bits.length<46&&this.clock<this.span-80){
      const i=this.drop++,cam=g.camera,floor=g.floorY;
      const a=(i*.618)%1;
      if(w.fly)this.bits.push({x:cam.x+cam.width+20,y:cam.y+cam.height*(.42-.2*Math.sin(i*.3)),vx:-1.6,vy:0,t:0});
      else if(w.coins==='rain')this.bits.push({x:cam.x+cam.width*(.25+.8*a),y:cam.y-20,vx:-.3,vy:2.3+a,t:0});
      else if(w.coins==='fountain')this.bits.push({x:mid(p)+70+150*a,y:floor-6,vx:1.4*(a-.3),vy:-11-2*a,t:0});
      else if(w.coins==='river')this.bits.push({x:cam.x+cam.width+20,y:floor-54-34*Math.sin(i*.45)-20*(i>>3)%60,vx:-2.6,vy:0,t:0});
      else this.bits.push({x:mid(p)+230,y:floor-40-104*Math.abs(Math.sin(i*.33)),vx:0,vy:0,t:0});
    }
    if(this.clock>=this.span||mid(p)>this.end){
      this.state='over';this.bits.length=0;
      g.announce(w.end+' +'+this.caught);
      p.addScore(500+this.caught*50);audio.playSfx('fanfare');g.emitEvent('hud');
    }
  }
  after(g:GameEngine,p:Player){
    if(this.state==='waiting'&&!p.isDead&&near(p,this.x,this.y,24)){
      this.state='on';this.clock=0;g.announce(this.plan.text);
      audio.playSfx('milestoneBig');g.shakeCamera(2,14);
      for(let i=0;i<3;i++)g.spawnStarParticles(this.x,this.y-10*i);
    }
    if(this.state!=='on')return;
    const floor=g.floorY-8;
    this.bits=this.bits.filter(b=>{
      b.t++;b.x+=b.vx;b.y+=b.vy;
      if(this.plan.coins==='fountain')b.vy+=.26;
      if(this.plan.coins==='land'&&(b.vx||b.t<0)){b.vy+=.3;if(b.y>floor&&b.vy>0){b.y=floor;b.vy*=-.55;b.vx*=.6;}}
      if(this.plan.coins==='rain'&&b.y>floor){b.y=floor;b.vy=0;b.vx=0;}
      if(b.t>0&&near(p,b.x,b.y,this.plan.giant?44:16)){this.caught++;g.gainCoin(b.x,b.y);return false;}
      return b.t<340&&b.y<floor+60&&b.x>g.camera.x-60;
    });
  }
}

// ---- Tubes ---------------------------------------------------------------
/** A glass tube: draws the hero in at its mouth and shoots them out at the other end. */
export class Tube extends Device {
  at=-1;ready=0;pulse=0;
  readonly lengths:number[];readonly total:number;
  constructor(public way:[number,number][],public pace=10.5){
    super(Math.min(...way.map(q=>q[0]))-60,Math.max(...way.map(q=>q[0]))+60);
    this.lengths=legs(way);this.total=this.lengths.reduce((a,b)=>a+b,0);
  }
  reset(){this.at=-1;this.ready=0;}
  spot(at:number){
    let i=0;while(i<this.lengths.length-1&&at>this.lengths[i])at-=this.lengths[i++];
    const [a,b]=[this.way[i],this.way[i+1]],u=Math.max(0,Math.min(1,at/Math.max(1,this.lengths[i])));
    return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,Math.atan2(b[1]-a[1],b[0]-a[0])] as const;
  }
  before(_g:GameEngine,p:Player){
    if(this.ready>0)this.ready--;
    if(this.pulse>0)this.pulse--;
    if(this.at<0)return;
    p.velX=p.velY=0;p.onGround=false;p.hasDoubleJumped=true;p.isGroundPounding=p.isClimbing=false;
  }
  after(g:GameEngine,p:Player){
    if(this.at<0){
      if(this.ready||p.flight||p.concealed||p.tilt||!near(p,this.way[0][0],this.way[0][1],14))return;
      this.at=0;this.pulse=12;takeIn(p);
      audio.playSfx('slide',g.panForWorldX(this.way[0][0]),.8);
    }
    this.at+=this.pace*Math.min(1,.45+this.at/160);
    const [x,y,way]=this.spot(this.at),full=this.at>=this.total;
    p.velX=p.velY=0;p.onGround=false;p.direction=Math.cos(way)<-.2?-1:1;
    p.x=x-p.width/2;p.y=y-p.height/2;
    // Tumbles head over heels, upright again at the end.
    const turns=Math.max(1,Math.round(this.total/420));
    p.tilt=full?0:turns*Math.PI*2*Math.min(1,this.at/this.total);
    p.invincibleTimer=Math.max(p.invincibleTimer,2);
    if(!full)return;
    this.at=-1;this.ready=46;this.pulse=12;
    p.hasDoubleJumped=false;p.isJumping=true;p.jumpHeld=true;p.noJumpCutTimer=14;
    p.velX=Math.cos(way)*7;p.velY=Math.min(-3.4,Math.sin(way)*9);
    audio.playSfx('bounceBoost',g.panForWorldX(x),.8);g.spawnSparks(x,y);g.shakeCamera(1.6,5);
  }
}

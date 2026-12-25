import type { GameEngine } from '../engine';
import { TILE_SIZE as U } from '../constants';
import { audio } from '../audio';
import { extraSaves } from '../satchel';
import { helperCatch } from '../helper';
import { Convoy, Ride, takeIn, Tide } from './devices';

// The hooks through which the machines of a course take part in a tick.

const reach=1000;
export const machines=(g:GameEngine)=>g.level.journey?.devices??[];

export function startCourse(g:GameEngine){
  const j=g.level.journey;
  if(!j)return;
  g.entities.push(...j.rides);
  g.safe.x=g.player.x;g.safe.y=g.player.y+g.player.height;
  // The youngest is always carried back, the second youngest twice.
  g.safe.saves=[Infinity,2,0,0][j.rank]+extraSaves();
  resetCourse(g);
}
export function resetCourse(g:GameEngine){
  for(const d of machines(g))d.reset(g);
  for(const r of g.level.journey?.rides??[])if(r instanceof Ride)r.home();
}

/** Enter the mirror image for the time of the move. */
export function turnOver(g:GameEngine){
  const p=g.player;
  if(!p.gravityAxis||p.isDead){g.physics.mirror=0;return;}
  g.physics.mirror=2*p.gravityAxis/U;
  p.y=2*p.gravityAxis-p.y-p.height;
}
export function turnBack(g:GameEngine){
  if(!g.physics.mirror)return false;
  const p=g.player;
  p.y=2*p.gravityAxis-p.y-p.height;g.physics.mirror=0;
  return true;
}

export function beforeMove(g:GameEngine){
  const p=g.player;
  if(p.isDead||g.inBonusRoom)return;
  const x=p.x+p.width/2;
  for(const d of machines(g))if(x>d.left-reach&&x<d.right+reach)d.before(g,p);
  const f=p.flight;
  if(!f)return;
  p.velX=f.vx;p.velY=f.vy;p.onGround=false;p.isJumping=true;
  if(--f.t<=0){
    p.flight=null;
    // The end of the shot turns into an ordinary jump.
    p.velX=Math.max(-7.5,Math.min(7.5,f.vx*.8));p.velY=Math.max(-6,f.vy*.42);p.noJumpCutTimer=16;
  }
}
export function afterMove(g:GameEngine){
  const p=g.player,s=g.safe;
  if(p.isDead||g.inBonusRoom)return;
  const x=p.x+p.width/2,feet=p.y+p.height;
  for(const d of machines(g))if(x>d.left-reach&&x<d.right+reach)d.after(g,p);
  // Remember the last place with room on both sides.
  if(p.onGround&&!p.gravityAxis&&!p.inPool&&g.levelFrame%4===0){
    const c=Math.floor(x/U),r=Math.round(feet/U);
    if(r*U===feet&&[-1,0,1].every(i=>g.physics.isSolid(c+i,r)&&!g.physics.isHazard(c+i,r)&&!g.physics.isHazard(c+i,r-1))){s.x=(c+.5)*U;s.y=feet;}
  }
}
/** A bubble carries the younger heroes back to the last firm ground. */
export function rescue(g:GameEngine){
  const p=g.player,s=g.safe;
  if(!g.level.journey)return false;
  const caught=helperCatch(g);
  if(!caught&&s.saves<=0)return false;
  if(!caught)s.saves--;
  const [x,y]=[s.x,s.y];
  p.resetMovement();
  p.isDucking=false;p.height=p.isPoweredUp?p.poweredHeight:p.normalHeight;
  p.x=x-p.width/2;p.y=y-p.height;
  p.invincibleTimer=Math.max(p.invincibleTimer,100);
  resetCourse(g);
  g.camera.snapTo(x,y-p.height/2);
  g.spawnStarParticles(x,y-40);
  g.announce(caught?'Funkel hat dich gefangen!':s.saves===Infinity?'Hoppla! Noch einmal!':s.saves?'Gerettet! Noch einmal möglich.':'Gerettet! Das war die letzte Blase.');
  audio.playSfx('shieldBlock');
  g.emitEvent('hud');
  return true;
}
/** Height of a moving sea at x, or null. */
export function seaLevel(g:GameEngine,x:number){
  for(const d of machines(g))if(d instanceof Tide&&d.kind==='water'&&x>d.left&&x<d.right)return d.y;
  return null;
}
/** Over a moving ride the hero jumps as if the ride stood still. */
export function shareRide(g:GameEngine,r:Ride,aboard:boolean){
  if(strap(g,r)||aboard)return;
  const p=g.player,x=p.x+p.width/2,feet=p.y+p.height;
  if(r.sinking===2)audio.playSfx('blockHit',g.panForWorldX(r.x),.7);
  if(r.sinking===r.drop&&r.drop){audio.playSfx('brickBreak',g.panForWorldX(r.x),.8);g.shakeCamera(3,10);for(const d of [-1,1])g.spawnDust(r.x+r.width/2,r.y+20,d);}
  if(r.done>70||r.going&&(x<r.x-900||x>r.x+r.width+900)){if(x<r.way[0][0]+U*4||x>r.x+1600)r.home();}
  if(!r.going||p.onGround||p.concealed||p.flight||feet>r.y+2||x<r.x-20||x>r.x+r.width+20)return;
  if(g.fits(p.x+p.footInset+r.deltaX,p.y,p.width-2*p.footInset,p.height))p.x+=r.deltaX;
  // Nobody jumps out of a moving cart by mistake.
  const lo=r.x-p.footInset,hi=r.x+r.width-p.width+p.footInset;
  if(p.x>hi&&p.velX>0){p.x=Math.max(hi,p.x-7.5);p.velX=Math.min(p.velX,1);}
  if(p.x<lo&&p.velX<0){p.x=Math.min(lo,p.x+7.5);p.velX=Math.max(p.velX,-1);}
}
/** In a loop the bar is down: whoever sits in the car or hovers above it goes round with it. */
export function strap(g:GameEngine,r:Ride){
  const p=g.player,x=p.x+p.width/2,feet=p.y+p.height,mid=r.x+r.width/2;
  if(r.lamp&&!r.line&&r.going&&Math.abs(x-r.lamp.x)<30&&p.y<r.lamp.y+16&&feet>r.lamp.y-16&&r.choose(1)){
    audio.playSfx('shieldBlock');g.spawnStarParticles(r.lamp.x,r.lamp.y);g.announce('Weiche gestellt!');
  }
  if(!r.looping){
    if(r.strapped){r.strapped=false;p.tilt=0;p.y=r.y-p.height;p.velX=p.velY=0;p.onGround=true;}
    return false;
  }
  if(!r.strapped){
    if(p.isDead||p.concealed||Math.abs(x-mid)>r.width*.62||feet<r.y-170||feet>r.y+24)return false;
    r.strapped=true;takeIn(p);audio.playSfx('slide');
  }
  // Feet on the floor of the car, the head towards the middle of the loop.
  const n=p.height/2;
  p.tilt=r.tilt;p.x=mid+Math.sin(r.tilt)*n-p.width/2;p.y=r.y-Math.cos(r.tilt)*n-p.height/2;
  p.velX=p.velY=0;p.onGround=true;p.direction=1;p.jumpHeld=true;
  return true;
}
/** Starts the ride and keeps the hero between its rails. */
export function boarding(g:GameEngine,r:Ride,x:number){
  const p=g.player;
  if(r.sinking)return x;
  if(!r.going&&!r.done){
    // Only a hero who really stands on it sets it off.
    if(p.x+p.width/2<r.x+18)return x;
    r.board();audio.playSfx('select');
  }
  if(r.done)return x;
  const lo=r.x+6-p.footInset,hi=r.x+r.width-6-p.width+p.footInset;
  if(x>hi&&p.velX>0){p.velX=0;return hi;}
  if(x<lo&&p.velX<0){p.velX=0;return lo;}
  return x;
}
export const isRide=(e:unknown):e is Ride|Convoy=>e instanceof Ride||e instanceof Convoy;

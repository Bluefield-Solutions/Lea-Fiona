import type { GameEngine } from '../engine';
import { Direction, GRAVITY, TILE_SIZE as U, type ThemeName } from '../constants';
import { Coconut, Snowball, Bat, Goomba, Koopa } from '../entities';
import { course, notice, respite, type Foe, type Habit } from '../entities/enemies';
import { audio, type Sfx } from '../audio';
import { scene } from '../enemyMotion';

// Every enemy lives in the same loop: rest, sign, attack, rest. What it does
// in the attack is its habit. The sign always runs its full time first.
type Plan={
  near:number;reach:number;
  /** Largest difference in height at which it still notices the hero. */
  high?:number;
  span:number;
  sound?:Sfx;
  idle?(g:GameEngine,e:Foe):void;
  ready?(g:GameEngine,e:Foe):void;
  start?(g:GameEngine,e:Foe):void;
  /** u runs from 0 to 1. */
  act(g:GameEngine,e:Foe,u:number):void;
  end?(g:GameEngine,e:Foe):void;
};
const heroX=(g:GameEngine)=>g.player.x+g.player.width/2;
const midX=(e:Foe)=>e.x+e.width/2;
const drive=()=>.86+.09*course.rank;
const clampTo=(v:number,m:number)=>Math.max(-m,Math.min(m,v));

function floorAt(g:GameEngine,x:number,feet:number){
  const col=Math.floor(x/U),row=Math.floor((feet+2)/U);
  for(let r=row-1;r<=row+2;r++)if(g.physics.isSolid(col,r))return r>=row;
  return false;
}
/** A jump over `dist` that is never taken when there is no floor to land on. */
function leap(g:GameEngine,e:Foe,dist:number,high:number,weight=1){
  const feet=e.y+e.height,x=midX(e);
  if(!floorAt(g,x+dist,feet)||!floorAt(g,x+dist+Math.sign(dist)*e.width*.5,feet)||
    e.patrol && (x+dist<e.patrol[0]-U*2||x+dist>e.patrol[1]+U*3))dist=0;
  const pull=GRAVITY*weight;
  e.velY=-Math.sqrt(2*pull*high);
  e.run=dist*pull/(-2*e.velY);
  e.onGround=false;
}
const fly=(e:Foe,weight=1)=>{
  if(e.onGround){e.velX=0;e.strike=Math.min(e.strike,8);return;}
  e.velX=e.run;e.velY-=GRAVITY*(1-weight);
};
const dash=(speed:number)=>(g:GameEngine,e:Foe,u:number)=>{
  e.velX=e.direction*speed*drive()*Math.min(1,u*7+.2)*(u>.8?(1-u)*4+.2:1);
  if(e.onGround && e.strike%7===0)g.spawnRunDust(midX(e)-e.direction*e.width*.4,e.y+e.height-2,-e.direction);
};
const pan=(g:GameEngine,e:Foe)=>g.panForWorldX(midX(e));

export const plans:Record<Habit,Plan>={
  // Scrapes, lowers the head and runs. A wall makes it see stars.
  charge:{near:44,reach:205,span:58,sound:'kick',act:dash(3.3)},
  roll:{near:44,reach:200,span:70,sound:'dinoBoing',act(g,e,u){
    dash(2.9)(g,e,u);if(e.onGround && u<.8)e.velY=-4.4;
  }},
  // Hops to the music of the level.
  beat:{near:36,reach:170,span:80,sound:'dinoBoing',
    idle(_g,e){
      const bar=Math.floor(scene.beat);
      if(e.onGround && !e.still && bar!==e.run && bar%2===0)e.velY=-4.1;
      e.run=bar;
    },
    start(g,e){leap(g,e,clampTo(heroX(g)-midX(e),120),74);},act:(_g,e)=>fly(e)},
  pounce:{near:52,reach:185,span:80,sound:'jump',start(g,e){leap(g,e,clampTo(heroX(g)-midX(e),145),54);},act:(_g,e)=>fly(e)},
  flit:{near:40,reach:185,span:110,sound:'dinoFlutter',
    start(g,e){leap(g,e,clampTo((heroX(g)-midX(e))*1.5,185),94,.5);},act:(_g,e)=>fly(e,.5)},
  // Stamps: the gust pushes, it never hurts and never blows into a gap.
  gust:{near:0,reach:150,span:60,sound:'thunder',start(g,e){leap(g,e,0,38);},
    act(g,e){
      if(!e.onGround)return;
      e.velX=0;e.strike=1;
      const p=g.player,dx=heroX(g)-midX(e),feet=e.y+e.height;
      g.shockwaves.push({x:midX(e),y:feet,age:0,max:24,radius:150});
      for(const d of [-1,1])g.spawnDust(midX(e)+d*18,feet-3,d);
      audio.playSfx('dinoFlutter',pan(g,e));
      const d=Math.sign(dx)||1;
      if(Math.abs(dx)<150 && Math.abs(p.y+p.height-feet)<80 && floorAt(g,heroX(g)+d*80,p.y+p.height)){
        p.velX=d*(4.2+course.rank*.7);p.airControlLockTimer=Math.max(p.airControlLockTimer,7);
      }
    }},
  dig:{near:46,reach:190,span:130,sound:'brickBreak',ready:burrow,act:tunnel,end:surface},
  whistle:{near:46,reach:190,span:130,sound:'flag',ready:burrow,act:tunnel,end:surface},
  // Sleeps on its feet until somebody comes close.
  doze:{near:0,reach:175,span:66,sound:'monsterRoar',
    idle(g,e){
      const far=Math.abs(heroX(g)-midX(e))>(e.asleep?178:300);
      if(e.onGround)e.asleep=far;
    },
    act:dash(2.8)},
  // Heats up: a stomp bounces off until the glow fades.
  armour:{near:0,reach:165,span:105,sound:'plushSplash',
    ready(_g,e){e.glow='#ff7a1c';},
    start(_g,e){e.armour=true;},
    act(g,e){e.velX=0;if(e.strike%9===0)g.spawnSparks(midX(e),e.y+4);},
    end(_g,e){e.armour=false;e.glow=undefined;}},
  hide:{near:0,reach:120,span:85,sound:'shieldBlock',start(_g,e){e.armour=true;},
    act(_g,e,u){e.velX=0;e.sunk=.3*Math.min(1,u*9,(1-u)*9);},end(_g,e){e.armour=false;e.sunk=0;}},
  snow:{near:60,reach:300,high:90,span:20,sound:'snowballRoll',start(g,e){
    g.entities.push(new Snowball(e.x+(e.direction<0?-10:e.width-4),e.y+e.height*.4,e.direction));
  },act(_g,e){e.velX=0;}},
  lob:{near:50,reach:320,high:220,span:20,sound:'monkeyThrow',start(g,e){
    g.entities.push(new Coconut(e.x+(e.direction<0?-8:e.width-4),e.y+4,e.direction));
  },act(_g,e){e.velX=0;}},
  // Fades while the hero looks, comes when nobody does.
  boo:{near:36,reach:180,span:56,sound:'laserShoot',
    idle(g,e){
      const dx=heroX(g)-midX(e);
      e.ghost=Math.abs(dx)<230 && dx*g.player.direction<0 && Math.abs(dx)>50;
      e.faint+=((e.ghost?.72:0)-e.faint)*.12;
      if(e.ghost)e.velX=0;
    },
    ready(_g,e){e.ghost=false;e.faint*=.85;},act:dash(3)},
  puff:{near:0,reach:150,span:120,sound:'plushTransform',
    ready(_g,e){e.swell+=(.35-e.swell)*.08;},
    start(_g,e){e.armour=true;},
    act(_g,e,u){e.velX=0;e.swell=Math.min(1,.35+u*5,(1-u)*7);},
    end(_g,e){e.armour=false;e.swell=0;}},
  moon:{near:40,reach:200,span:130,sound:'jump',start(g,e){leap(g,e,clampTo(heroX(g)-midX(e),175),112,.42);},act:(_g,e)=>fly(e,.42)},
  snap:{near:30,reach:120,span:26,sound:'snakeLunge',start(_g,e){if(e.onGround)e.velY=-2.4;},act:dash(4.3)},
  hop:{near:30,reach:150,span:80,sound:'dinoBoing',start(g,e){leap(g,e,clampTo(heroX(g)-midX(e),90),72);},act:(_g,e)=>fly(e)},
  bounce:{near:24,reach:190,span:110,sound:'bounceBoost',start(g,e){leap(g,e,clampTo(heroX(g)-midX(e),130),145);},act:(_g,e)=>fly(e)},
  // The beam sweeps first, then it races along it.
  scan:{near:44,reach:230,span:34,sound:'laserShoot',act:dash(5)},
  glide:{near:44,reach:210,span:120,sound:'dinoFlutter',start(g,e){leap(g,e,clampTo(heroX(g)-midX(e),170),78,.6);},
    act(_g,e){fly(e,.6);if(!e.onGround && e.velY>1.3)e.velY=1.3;}},
  // One squeals, the whole pack comes, one after the other.
  pack:{near:40,reach:200,span:52,sound:'ratScreech',
    ready(g,e){
      if(e.windupTimer!==notice[course.rank]-1)return;
      let n=0;
      for(const o of g.entities)if(o!==e && o.alive && 'habit' in o && (o as Foe).habit==='pack' && Math.abs(o.x-e.x)<230){
        const f=o as Foe;
        if(f.isDead||f.still||f.strike||!f.onGround)continue;
        f.direction=e.direction;f.rest=0;f.windupTimer=notice[course.rank]+14*++n;
      }
    },act:dash(3.6)},
  // Hangs in the air, then swings down to the hero and up again.
  swoop:{near:20,reach:165,high:240,span:64,sound:'dinoFlutter',ready:hover,start:aim,act:arc},
  dash:{near:46,reach:190,high:90,span:56,sound:'plushSplash',ready:hover,start:aim,act:arc},
};

function burrow(g:GameEngine,e:Foe){
  if(e.windupTimer%9===0)g.spawnDust(midX(e),e.y+e.height-3,e.windupTimer%2?1:-1);
  e.sunk+=(.35-e.sunk)*.07;
}
// Sinks, a heap runs towards the hero, waits and trembles, then pops out.
function tunnel(g:GameEngine,e:Foe,u:number){
  e.velX=0;
  e.sunk=Math.min(.86,.35+u*5);e.ghost=u>.1;
  if(u>.1 && u<.58){
    const dx=heroX(g)-midX(e);
    if(Math.abs(dx)>6){e.direction=dx<0?Direction.LEFT:Direction.RIGHT;e.velX=e.direction*1.9*drive();}
  }
  if(e.strike%8===0)g.spawnDust(midX(e),e.y+e.height-3,e.strike%16?1:-1);
}
function surface(g:GameEngine,e:Foe){
  e.sunk=0;e.ghost=false;e.velY=-6.6;e.onGround=false;
  for(const d of [-1,1])g.spawnDust(midX(e)+d*8,e.y+e.height-3,d);
  audio.playSfx('brickBreak',pan(g,e));
}
function hover(_g:GameEngine,e:Foe){
  e.velX=0;e.velY=0;
  e.x-=e.direction*.22;e.y-=.24;
}
function aim(g:GameEngine,e:Foe){
  const p=g.player,down=p.y+p.height*.45-e.y-e.height/2;
  e.homeY=e.y;
  e.run=e.type==='bat'||e.type==='seagull'?Math.max(18,Math.min(150,down)):clampTo(down,46);
}
function arc(_g:GameEngine,e:Foe,u:number){
  const old=e.y,y=e.homeY;
  e.velX=e.direction*(e.type==='bat'||e.type==='seagull'?3:3.8)*(e.gentle?.62:1)*drive()*Math.sin(Math.PI*Math.min(1,u*1.15+.12));
  e.x+=e.velX;
  e.y=y+Math.sin(Math.PI*u)*e.run;
  e.velY=e.y-old;
}

const natives:Record<ThemeName,Habit>={
  jungle:'charge',plush:'beat',forest:'pounce',cave:'flit',sky:'gust',beach:'dig',australia:'doze',
  volcano:'armour',ice:'snow',castle:'boo',underwater:'puff',space:'moon',school:'snap',gym:'roll',
  trampoline:'bounce',bluefield:'scan',dragon:'glide',city:'pack',vacation:'whistle',alien:'moon',
};
export const nativeHabit=(t:ThemeName)=>natives[t];

/** Runs between the enemy's own step and its physics. */
export function followHabit(g:GameEngine,e:Foe){
  if(!e.habit||e.isDead)return;
  const h=plans[e.habit],p=g.player;
  if(e.dizzy||e.stunTimer||e.stagger>5){
    if(e.strike)stop(g,e,h);
    return;
  }
  if(e.windupTimer>0){
    if(e.grounded)e.velX=0;
    h.ready?.(g,e);
    if(--e.windupTimer>0)return;
    e.strike=e.span=h.span;
    h.start?.(g,e);
  }
  if(e.strike>0){
    h.act(g,e,1-e.strike/e.span);
    const away=e.patrol && e.onGround && (e.x<e.patrol[0]-U && e.direction<0 || e.x>e.patrol[1]+U && e.direction>0);
    if(away)e.velX=0;
    if(--e.strike<=0||away)stop(g,e,h);
    return;
  }
  h.idle?.(g,e);
  if(e.rest||e.pause||e.ghost||!e.awake||e.grounded&&!e.onGround||p.isDead||g.inBonusRoom)return;
  const dx=heroX(g)-midX(e),dy=p.y+p.height/2-e.y-e.height/2;
  const reach=h.reach*(.84+.06*course.rank);
  if(Math.abs(dx)<h.near||Math.abs(dx)>reach||Math.abs(dy)>(h.high??62)||!g.camera.isVisible(e.x,e.y,e.width,e.height))return;
  // Flyers do not turn on the spot for somebody they have passed.
  if(e instanceof Bat && dx*e.direction<0)return;
  e.asleep=false;
  e.direction=dx<0?Direction.LEFT:Direction.RIGHT;
  if(e.patrol && e.habit!=='armour' && (dx<0?e.x<=e.patrol[0]:e.x>=e.patrol[1]))return;
  e.windupTimer=notice[course.rank];
  if(e.grounded)e.velX=0;
  if(h.sound)audio.playSfx(h.sound,pan(g,e),e instanceof Goomba?1.12:1);
}
function stop(g:GameEngine,e:Foe,h:Plan){
  e.strike=0;h.end?.(g,e);
  e.rest=Math.round(respite[course.rank]*(e.habit==='boo'||e.habit==='gust'?.8:1));
}
/** Met a wall or an edge. A runner that hits a wall sees stars. */
export function stopAt(g:GameEngine,e:Foe,wall:boolean){
  if(e.strike && e.habit && e.onGround){
    const hard=wall && ['charge','roll','doze','scan','pack'].includes(e.habit) && e.strike<e.span-6;
    stop(g,e,plans[e.habit]);
    if(hard && e.stompable){
      e.dizzy=90;e.velX=0;
      audio.playSfx('blockHit',pan(g,e));
      g.spawnStarParticles(midX(e)+e.direction*e.width*.5,e.y+4);
      return;
    }
  }
  if(e.strike && !e.onGround){e.run=0;return;}
  if(!e.onGround && !wall)return;
  e.turn();
}

/** Two walkers that meet stop and turn. Neighbours jump when one is beaten. */
export function mingle(g:GameEngine,foes:Foe[]){
  for(let i=0;i<foes.length;i++)for(let k=i+1;k<foes.length;k++){
    const a=foes[i],b=foes[k];
    if(!a.grounded||!b.grounded||!a.onGround||!b.onGround||a.ghost||b.ghost||a.isDead||b.isDead)continue;
    const gap=Math.abs(a.x+a.width/2-b.x-b.width/2)-(a.width+b.width)/2;
    if(gap>5||Math.abs(a.y+a.height-b.y-b.height)>12)continue;
    const left=a.x<b.x?a:b,right=left===a?b:a;
    for(const [e,d] of [[left,1],[right,-1]] as [Foe,number][])
      if(e.direction===d && !e.strike && !e.windupTimer && !(e instanceof Koopa && e.isShell))e.turn();
  }
}
export function scare(g:GameEngine,x:number,y:number,self?:unknown){
  for(const e of g.entities)if(e!==self && e.alive && 'startle' in e && Math.abs(e.x-x)<150 && Math.abs(e.y-y)<90)
    (e as Foe).startle();
}

import type { GameEngine } from '../engine';
import { Direction, TILE_SIZE as U } from '../constants';
import { Missile } from '../entities';
import type { Boss, Move } from '../entities/champion';
import { course, dice } from '../entities/enemies';
import { audio } from '../audio';

// Sign, attack, gap: the same grammar for every finale. The gap after each
// attack is long enough to walk up, jump and land on the head.
const sign=[72,60,50,42],gap=[150,128,106,88],calm=[120,100,82,66];
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));

export function stepBoss(g:GameEngine,b:Boss){
  b.update(1);
  if(b.isDead){
    if(b.deadTimer%9===4 && b.deadTimer<80)g.spawnStarParticles(b.x+b.width*(.2+.6*Math.random()),b.y+b.height*Math.random()*.7);
    return;
  }
  const area=g.level.arena;
  if(!area)return;
  if(b.grow()&&!b.roared){b.roared=true;g.announce('Achtung, jetzt wird es ernst!');audio.playSfx('monsterRoar',0,.75);g.shakeCamera(4,26);}
  const p=g.player,hero=p.x+p.width/2,rank=course.rank,phase=b.phase,who=b.who;
  const left=area.left*U+4,right=area.right*U-b.width-4,down=b.floor-b.height;
  const mid=()=>b.x+b.width/2;
  const pan=g.panForWorldX(mid());
  if(!who.air && b.y>=down)b.onGround=true;
  const inside=hero>area.left*U-20 && hero<(area.right+1)*U && !g.inBonusRoom;
  for(let i=b.marks.length-1;i>=0;i--)if(--b.marks[i].t<=0)b.marks.splice(i,1);
  if(b.act==='sleep'){
    b.velX=0;hoverTo(b,down);
    if(!inside||p.isDead)return;
    b.act='intro';b.clock=74;b.face(hero);
    g.announce(who.name);
    audio.playSfx('monsterRoar',pan);g.shakeCamera(4,16);
    return;
  }
  // The hero fell or walked away: back to the middle. Hits already made count.
  if(!inside&&hero<area.left*U-170||p.isDead){
    b.act='sleep';b.passing=false;b.x=b.homeX;b.ghost=false;b.sunk=b.dizzy=b.windupTimer=b.strike=0;
    b.marks.length=b.twins.length=0;if(!who.air){b.y=down;b.onGround=true;}
    return;
  }
  b.clock--;
  switch(b.act){
    case 'intro':
      b.face(hero);hoverTo(b,down);
      if(b.clock<=0){b.act='pace';b.clock=calm[rank]>>1;}
      break;
    case 'pace': {
      hoverTo(b,down);
      if(!who.air && b.y<down){fallTo(b,down);break;}
      if(b.stagger>0){b.velX=0;break;}
      if(b.hitStun>0){
        // Struck: runs to the far side and collects itself.
        const away=mid()<hero?-1:1,room=away<0?b.x-left:right-b.x;
        b.direction=(room<40?-away:away) as Direction;
        b.velX=b.direction*4.4*Math.min(1,b.hitStun/20);b.x=clamp(b.x+b.velX,left,right);
        b.clock=calm[rank]*(1-.13*(phase-1))|0;
        break;
      }
      const dx=hero-mid();
      if(--b.turnIn<=0&&Math.abs(dx)>30){b.face(hero);b.turnIn=34;}
      const tempo=who.speed*(1+.22*(phase-1))*(.86+.07*rank);
      // Keeps some distance instead of walking into the hero.
      b.velX=Math.abs(dx)<b.width*.5+74?0:b.direction*tempo;
      b.x=clamp(b.x+b.velX,left,right);
      if(b.clock>0||g.duel.active)break;
      const list=who.moves[phase-1];
      b.move=list[b.step++%list.length];
      b.act='ready';b.clock=b.windupTimer=sign[rank]-6*(phase-1);
      b.velX=0;b.face(hero);
      prepare(g,b,hero,left,right);
      audio.playSfx(b.move==='rain'?'thunder':b.move==='burrow'?'brickBreak':b.move==='charge'?'snakeRattle':'monsterRoar',pan);
      break;
    }
    case 'ready':
      b.windupTimer=Math.max(1,b.clock);b.velX=0;hoverTo(b,down);
      if(b.move==='burrow')b.sunk=.35*(1-b.clock/sign[rank]);
      if(b.move==='split')b.faint=1-Math.max(0,b.clock/(sign[rank]));
      if(b.clock>0)break;
      b.windupTimer=0;b.act='strike';b.clock=0;b.shots=0;b.strike=1;
      begin(g,b,hero,left,right);
      break;
    case 'strike':
      if(attack(g,b,hero,left,right,down,-b.clock))rest(g,b,phase,rank);
      break;
    case 'gap':
      b.velX=0;b.dizzy=Math.max(1,b.clock);
      if(b.y<down)fallTo(b,down);
      if(b.clock>0)break;
      b.dizzy=0;b.act='pace';b.clock=calm[rank]*(1-.13*(phase-1));
  }
}

const ease=(u:number)=>u*u*(3-2*u);
const hoverTo=(b:Boss,down:number)=>{
  if(!b.who.air)return;
  b.onGround=false;
  const aim=down-b.who.air+Math.sin(b.frame*.05)*7;
  const old=b.y;b.y+=clamp((aim-b.y)*.06,-3.4,3.4);b.velY=b.y-old;
};
const fallTo=(b:Boss,down:number)=>{
  b.velY=Math.min(11,b.velY+.55);b.y=Math.min(down,b.y+b.velY);
  b.onGround=b.y>=down;if(b.onGround)b.velY=0;
};
const mark=(b:Boss,x:number,t:number,r:number)=>b.marks.push({x,t,span:t,r});

// Everything that will be hit is drawn on the floor before it happens.
function prepare(_g:GameEngine,b:Boss,hero:number,left:number,right:number){
  const wait=b.clock,to=clamp(hero-b.width/2,left,right);
  if(b.move==='leap'||b.move==='dive'){
    b.toX=to;mark(b,to+b.width/2,wait+(b.move==='leap'?52:38),b.width*.55);
  }
  if(b.move==='split')b.toX=to;
}
function begin(g:GameEngine,b:Boss,hero:number,left:number,right:number){
  b.fromX=b.x;b.rise=b.y;
  if(b.move==='leap')audio.playSfx('bounceBoost',g.panForWorldX(b.x));
  if(b.move==='charge')b.toX=b.direction<0?left:right;
  if(b.move==='split'){
    // Three wizards. Only the real one throws a shadow.
    // Never on top of the hero, not even at the edge of the stage.
    let side=dice()<.5?-1:1;
    const at=hero-b.width/2;
    if(at+side*190<left||at+side*190>right)side=-side;
    b.x=clamp(at+side*190,left,right);
    const room=b.x-left>right-b.x?-1:1;
    b.twins=[room*150,room*300].filter(d=>b.x+d>=left-4 && b.x+d<=right+4);
    b.faint=0;b.face(hero);
    g.spawnStarParticles(b.x+b.width/2,b.y+b.height/2);
    for(const d of b.twins)g.spawnStarParticles(b.x+d+b.width/2,b.y+b.height/2);
  }
}

/** One tick of the attack. True when it is over. */
function attack(g:GameEngine,b:Boss,hero:number,left:number,right:number,down:number,t:number):boolean{
  const rank=course.rank,phase=b.phase,look=b.who.look,mid=b.x+b.width/2;
  const pan=g.panForWorldX(mid);
  switch(b.move){
    case 'leap': case 'dive': {
      // Up and across first, a moment above the mark, then straight down.
      // Nobody is ever caught by the way there.
      const n=b.move==='leap'?52:38,u=Math.min(1,t/n),oldX=b.x,old=b.y;
      const top=b.move==='leap'?down-(b.who.name==='Der Sprungmeister'?190:158):b.rise-12;
      const across=ease(clamp(u/.66,0,1)),up=clamp(u/.4,0,1),fall=clamp((u-.74)/.26,0,1);
      b.x=b.fromX+(b.toX-b.fromX)*across;
      b.y=b.rise+(top-b.rise)*(1-(1-up)**2)+(down-top)*fall*fall;
      b.velX=b.x-oldX;b.velY=b.y-old;b.onGround=false;b.passing=u<.74;
      if(u<1)return false;
      b.y=down;land(g,b);return true;
    }
    case 'charge': {
      // A diver first comes down to the height of the hero.
      if(b.who.air && t<26){fallTo(b,down);return false;}
      if(b.y<down)fallTo(b,down);
      const v=(4.1+.35*rank+.4*phase)*Math.min(1,(t+4)/14);
      b.velX=b.direction*v;b.x=clamp(b.x+b.velX,left,right);
      if(t%5===0)g.spawnDust(b.direction<0?b.x+b.width:b.x,b.floor-4,-b.direction);
      if(b.x>left&&b.x<right)return false;
      g.shakeCamera(5,12);audio.playSfx('blockHit',pan);
      g.spawnStompParticles(b.direction<0?b.x:b.x+b.width,b.y+b.height*.4);
      return true;
    }
    case 'throw': case 'shot': {
      const every=b.move==='shot'?56-2*rank:36-2*rank,n=b.move==='shot'?1+Math.floor(phase/2):Math.min(3,phase+(rank>1?1:0));
      if(t%every===4&&b.shots<n){
        b.shots++;b.face(hero);
        const x=mid+b.direction*b.width*.42,y=b.y+b.height*.32;
        if(b.move==='shot'){
          // Low and slow enough to be jumped.
          const m=new Missile(x,b.floor-20,look,b.direction*(3.2+.25*rank),0,0,24);
          if(b.who.air)m.y=b.floor-36;
          g.entities.push(m);
        }else{
          const time=52,dx=clamp(hero-x,-420,420);
          g.entities.push(new Missile(x,y,look,dx/time,(b.floor-12-y)/time-.5*.34*time,.34,24));
          mark(b,x+dx,time,20);
        }
        audio.playSfx('monkeyThrow',pan);b.hitStun=Math.max(b.hitStun,0);
      }
      return t>every*n+16;
    }
    case 'rain': {
      const n=2+phase+(rank>1?1:0),every=20;
      if(t%every===0&&b.shots<n){
        const x=clamp(b.shots%2===0?hero+g.player.velX*8:left+dice()*(right-left+b.width),left+14,right+b.width-14);
        b.shots++;
        // Falls so that it arrives exactly when the mark is full, and from
        // so high that nobody can jump into it by accident.
        const wait=sign[rank],fall=wait-6,w=.08,high=345,vy=high/fall-.5*w*fall;
        g.entities.push(new Missile(x,b.floor-12-high,look,0,vy,w,24));
        mark(b,x,wait,22);
      }
      return t>every*n+sign[rank];
    }
    case 'burrow': {
      const run=64;
      b.ghost=true;b.sunk=Math.min(1,.35+t*.05);
      if(t<run){
        const dx=hero-mid;if(Math.abs(dx)>5){b.x=clamp(b.x+Math.sign(dx)*(2.7+.2*rank),left,right);b.face(hero);}
        if(t%5===0)g.spawnDust(b.x+b.width/2,b.floor-4,t%2?1:-1);
        return false;
      }
      if(t===run){mark(b,b.x+b.width/2,sign[rank]*.7,b.width*.5);b.windupTimer=1;}
      const up=run+Math.round(sign[rank]*.7);
      if(t<up){if(t%4===0)g.spawnDust(b.x+b.width*(.2+.6*Math.random()),b.floor-4,t%2?1:-1);return false;}
      b.windupTimer=0;
      if(t===up){b.ghost=false;b.sunk=0;b.velY=-8.6;audio.playSfx('brickBreak',pan);g.shakeCamera(5,12);}
      b.velY+=.5;b.y=Math.min(down,b.y+b.velY);
      if(b.y<down)return false;
      land(g,b);return true;
    }
    case 'split': {
      if(t===34||t===76&&phase===3){
        for(const d of [0,...b.twins]){
          const x=b.x+d+b.width/2,dir=hero<x?-1:1;
          // Never point-blank: whoever stands inside the group has nothing to dodge.
          if((d===0||phase===3)&&Math.abs(hero-x)>130)g.entities.push(new Missile(x+dir*34,b.floor-22,look,dir*(2.9+.2*rank),0,0,22));
        }
        audio.playSfx('laserShoot',pan);
      }
      b.face(hero);
      if(t<120)return false;
      for(const d of b.twins)g.spawnStarParticles(b.x+d+b.width/2,b.y+b.height/2);
      b.twins.length=0;return true;
    }
  }
}
function land(g:GameEngine,b:Boss){
  b.onGround=true;b.velY=0;
  const x=b.x+b.width/2;
  g.shockwaves.push({x,y:b.floor,age:0,max:22,radius:120});
  g.shakeCamera(6,12);audio.playSfx('stomp',g.panForWorldX(x));
  for(const d of [-1,1])for(let i=0;i<2;i++)g.spawnDust(x+d*(b.width*.35+i*14),b.floor-4,d);
}
function rest(_g:GameEngine,b:Boss,phase:number,rank:number){
  b.passing=false;b.strike=0;b.act='gap';b.velX=0;b.ghost=false;b.sunk=0;
  // Attacks from afar leave less to breathe than a crash into the wall.
  const long=b.move==='shot'||b.move==='throw'||b.move==='rain'||b.move==='split'?.8:1;
  b.clock=b.dizzy=Math.round(gap[rank]*long*(1-.08*(phase-1)));
}

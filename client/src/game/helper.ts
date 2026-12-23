// Funkel, a firefly for the second person. It cannot be hurt and never slows
// the hero down: it fetches coins, makes enemies dizzy, knocks on blocks and
// carries the hero out of a pit. Somebody of any age can join and leave.
import type { GameEngine } from './engine';
import { TILE_SIZE as U, TileType as T } from './constants';
import { Coin } from './entities';
import { Boss } from './entities/champion';
import { Foe } from './entities/enemies';
import { getSettings } from './storage';
import { PadReader, PAD, seats } from './gamepad';
import { audio } from './audio';

const reader=new PadReader();
const speed=8.4;
export const funkel={
  x:0,y:0,px:0,py:0,vx:0,vy:0,dir:1,
  /** Ticks since the second person last did something. */ idle:999,
  /** Where finger or mouse point, in shares of the picture. */ aim:null as {x:number;y:number}|null,
  joy:0,knock:0,carry:0,fetched:0,
  tail:[] as {x:number;y:number;t:number}[],
};
const dazed=new WeakMap<Foe,number>();

export const together=()=>getSettings().duo;

export function wakeHelper(g:GameEngine){
  const p=g.player;
  funkel.x=funkel.px=p.x-40;funkel.y=funkel.py=p.y-30;
  funkel.vx=funkel.vy=funkel.joy=funkel.knock=funkel.carry=funkel.fetched=0;funkel.idle=999;funkel.tail.length=0;
}
/** A finger or the mouse on the playfield. */
export function pointHelper(x:number,y:number,on:boolean){
  funkel.aim=on?{x,y}:null;
  if(on)funkel.idle=0;
}

export function stepHelper(g:GameEngine){
  const f=funkel,p=g.player;
  if(!together()||g.inBonusRoom)return;
  f.px=f.x;f.py=f.y;
  const k=g.input,pad=seats().helper>=0?reader.read(seats().helper):null;
  let x=(k.isDown('l')||k.isDown('L')?1:0)-(k.isDown('j')||k.isDown('J')?1:0);
  let y=(k.isDown('k')||k.isDown('K')?1:0)-(k.isDown('i')||k.isDown('I')?1:0);
  if(pad){x=x||pad.x;y=y||pad.y;if(pad.press[PAD.a])f.joy=1;}
  const cam=g.camera;
  if(x||y){
    const n=Math.max(1,Math.hypot(x,y));
    f.idle=0;f.aim=null;
    f.vx+=(x/n*speed-f.vx)*.2;f.vy+=(y/n*speed-f.vy)*.2;
  }else if(f.aim){
    // Glides under the finger and settles there.
    f.idle=0;
    const dx=cam.x+f.aim.x*cam.width-f.x,dy=cam.y+f.aim.y*cam.height-f.y,d=Math.hypot(dx,dy)||1,v=Math.min(speed*1.5,d*.2);
    f.vx+=(dx/d*v-f.vx)*.35;f.vy+=(dy/d*v-f.vy)*.35;
  }else if(++f.idle>150){
    // Nobody steers: Funkel keeps the hero company.
    const t=g.levelFrame,tx=p.x+p.width/2+p.direction*34,ty=p.y-34-7*Math.sin(t*.05);
    f.vx=(f.vx+(tx-f.x)*.012)*.88;f.vy=(f.vy+(ty-f.y)*.014)*.88;
  }else{f.vx*=.86;f.vy=f.vy*.86+Math.sin(g.levelFrame*.09)*.05;}
  f.x+=f.vx;f.y+=f.vy;
  // Stays in the picture, so the hero sets the pace.
  if(f.idle<150){
    f.x=Math.max(cam.x+18,Math.min(cam.x+cam.width-18,f.x));f.y=Math.max(cam.y+22,Math.min(cam.y+cam.height-20,f.y));
  }else if(Math.hypot(f.x-p.x,f.y-p.y)>700){f.x=f.px=p.x;f.y=f.py=p.y-30;}
  if(Math.abs(f.vx)>.5)f.dir=f.vx<0?-1:1;
  f.joy*=.93;if(f.knock)f.knock--;if(f.carry)f.carry--;
  if(g.levelFrame%3===0&&Math.hypot(f.vx,f.vy)>1.6)f.tail.push({x:f.x,y:f.y,t:26});
  for(const s of f.tail)s.t--;
  while(f.tail.length&&f.tail[0].t<=0)f.tail.shift();
  if(f.idle>=150||p.isDead)return;

  for(const e of g.entities){
    if(!e.alive)continue;
    const dx=e.x+e.width/2-f.x,dy=e.y+e.height/2-f.y;
    if(e instanceof Coin&&!e.collected){
      if(dx*dx+dy*dy<38*38){
        // The coin flies to the hero, who takes it in the same tick.
        for(let i=0;i<3;i++)g.particles.push(g.acquireParticle(f.x+dx,f.y+dy,(p.x-f.x)*.02+i-1,(p.y-f.y)*.02-1,'#ffe27a',3,22));
        e.x=p.x+p.width/2-e.width/2;e.y=p.y+p.height/2-e.height/2;
        f.joy=1;f.fetched++;
      }
    }else if(e instanceof Foe&&!(e instanceof Boss)&&!e.isDead&&!e.ghost){
      if(Math.abs(dx)<e.width/2+15&&Math.abs(dy)<e.height/2+15&&g.levelFrame-(dazed.get(e)??-999)>240){
        dazed.set(e,g.levelFrame);
        e.windupTimer=e.strike=0;e.dizzy=130;e.velX=0;f.joy=1;
        g.spawnStarParticles(e.x+e.width/2,e.y);
        g.particles.push(g.acquireFloatingText(e.x+e.width/2,e.y-14,'Kitzel!'));
        audio.playSfx('blockHit',g.panForWorldX(e.x),1.5);
      }
    }
  }
  if(!f.knock){
    const c=Math.floor(f.x/U),r=Math.floor(f.y/U);
    for(const [dc,dr] of [[0,0],[0,-1],[-1,0],[1,0],[0,1]]){
      if(g.physics.getTile(c+dc,r+dr)!==T.QUESTION_BLOCK)continue;
      if(Math.abs(f.x-(c+dc+.5)*U)>27||Math.abs(f.y-(r+dr+.5)*U)>27)continue;
      f.knock=24;f.joy=1;f.vy+=2.5;g.hitBlock(c+dc,r+dr);break;
    }
  }
}
/** Called when the hero falls: with two people nobody loses a life in a pit. */
export function helperCatch(g:GameEngine){
  if(!together())return false;
  const f=funkel,p=g.player;
  f.x=f.px=p.x+p.width/2;f.y=f.py=p.y-20;f.carry=70;f.joy=1;
  return true;
}

export function drawHelper(g:GameEngine){
  if(!together()||g.inBonusRoom)return;
  const f=funkel,r=g.renderer,c=r.ctx,lag=g.renderLag,t=r.time;
  const x=f.x+(f.px-f.x)*lag-g.camera.x,y=f.y+(f.py-f.y)*lag-g.camera.y;
  c.save();
  c.globalCompositeOperation='lighter';
  for(const s of f.tail){c.globalAlpha=s.t/26*.5;c.fillStyle='#ffe88a';c.beginPath();c.arc(s.x-g.camera.x,s.y-g.camera.y,1.2+s.t*.09,0,7);c.fill();}
  c.globalAlpha=.75+.25*Math.sin(t*.12)*(1-f.joy);
  const glow=c.createRadialGradient(x,y+5,2,x,y+5,34+10*f.joy);
  glow.addColorStop(0,'rgba(255,238,140,.75)');glow.addColorStop(.4,'rgba(255,206,90,.28)');glow.addColorStop(1,'rgba(255,190,80,0)');
  c.fillStyle=glow;c.fillRect(x-46,y-41,92,92);
  c.restore();
  c.save();c.translate(x,y);firefly(c,t,f.dir,f.vx,f.joy);c.restore();
  if(f.carry){
    // The bubble in which the hero is brought back.
    const p=g.player,q=g.camera.projectActor(p,lag,{x:0,y:0});
    c.save();c.globalAlpha=Math.min(1,f.carry/20)*.8;c.strokeStyle='#fff3b0';c.fillStyle='rgba(255,240,160,.18)';c.lineWidth=2.5;
    c.beginPath();c.arc(q.x+p.width/2,q.y+p.height/2,p.height*.75,0,7);c.fill();c.stroke();c.restore();
  }
}
/** The firefly itself, painted around 0,0, about 34 pixels high. */
export function firefly(c:CanvasRenderingContext2D,t:number,dir:number,vx:number,joy:number){
  c.scale(dir,1);c.rotate(Math.min(.35,Math.abs(vx)*.04)+joy*.25*Math.sin(t*.6));
  c.lineJoin=c.lineCap='round';
  const beat=Math.sin(t*.9);
  for(const [a,back] of [[-.5,1],[-.15,0]] as const){
    c.save();c.translate(-2,-3);c.rotate(a+beat*.42);c.scale(1,.55+.12*back);
    const w=c.createLinearGradient(0,0,-4,-24);w.addColorStop(0,'rgba(255,255,255,.95)');w.addColorStop(1,'rgba(170,232,255,.55)');
    c.fillStyle=w;c.strokeStyle='rgba(74,31,12,.55)';c.lineWidth=1.2;
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-15,-6,-18,-27,-6,-29);c.bezierCurveTo(5,-27,5,-9,0,0);c.fill();c.stroke();c.restore();
  }
  // Lamp, then the round body with the face.
  const lamp=c.createRadialGradient(-7,7,1,-7,7,10);lamp.addColorStop(0,'#fffbd8');lamp.addColorStop(.5,'#ffe35c');lamp.addColorStop(1,'#f0a52a');
  c.fillStyle=lamp;c.strokeStyle='#4a1f0c';c.lineWidth=1.8;
  c.beginPath();c.ellipse(-7,7,8.5,7,.7,0,7);c.fill();c.stroke();
  const body=c.createRadialGradient(0,-6,2,2,0,14);body.addColorStop(0,'#ffb0d6');body.addColorStop(.6,'#f0609f');body.addColorStop(1,'#b83674');
  c.fillStyle=body;c.beginPath();c.ellipse(2,0,11,10.4,0,0,7);c.fill();c.stroke();
  c.strokeStyle='#4a1f0c';c.lineWidth=1.6;
  for(const s of [-1,1]){c.beginPath();c.moveTo(2+s*3,-9.5);c.quadraticCurveTo(3+s*6,-17,6+s*6,-17.5+beat);c.stroke();c.fillStyle='#ffe35c';c.beginPath();c.arc(6+s*6,-17.5+beat,2.2,0,7);c.fill();c.stroke();}
  const blink=t%170<6?.12:1;
  for(const s of [0,7.6]){
    c.fillStyle='#fff';c.beginPath();c.ellipse(1+s,-1.5,3.5,4.3*blink,0,0,7);c.fill();
    c.fillStyle='#3a1540';c.beginPath();c.ellipse(2+s,-1.2,2.1,2.9*blink,0,0,7);c.fill();
    if(blink===1){c.fillStyle='#fff';c.beginPath();c.arc(2.7+s,-2.5,.9,0,7);c.fill();}
  }
  c.strokeStyle='#5a1838';c.lineWidth=1.4;c.beginPath();
  if(joy>.3){c.fillStyle='#7a1d44';c.moveTo(3,4);c.quadraticCurveTo(6,9,9,4);c.closePath();c.fill();}else{c.moveTo(3.5,4.4);c.quadraticCurveTo(6,6.8,8.5,4.4);}
  c.stroke();
  c.fillStyle='rgba(255,220,230,.75)';c.beginPath();c.ellipse(-3.6,3.2,2.2,1.4,0,0,7);c.fill();
}

import type { GameEngine } from './engine';
import { GameState } from './constants';
import { SpecialCoin } from './entities/pickups';
import { addLifetimeCoins, getGadget, getOutfit, getPet } from './storage';
import { gradeOf, grades } from './grades';
import { piece } from './renderer/wear';

// What a hero takes along from the shop: clothes, one gadget and a pet.
// A gadget only makes a level easier. No level needs one.
const pet={x:0,y:0,px:0,py:0,vx:0,vy:0,dir:1,joy:0};
type Bag={gadget:string|null;pet:string|null;found:number};
export const bag:Bag={gadget:null,pet:null,found:0};

/** Clothes for the chosen hero. Also after a visit to the shop. */
export function dress(g:GameEngine){g.renderer.heroOutfit=getOutfit(g.selectedCharacter);bag.pet=getPet();}

export function packBag(g:GameEngine){
  const p=g.player;
  dress(g);
  bag.gadget=getGadget();bag.pet=getPet();bag.found=0;
  p.hasParasol=bag.gadget==='schirm';
  pet.x=pet.px=p.x-30;pet.y=pet.py=p.y-10;pet.vx=pet.vy=pet.joy=0;
  if(bag.gadget==='blase')p.shieldCharges=1;
  if(bag.gadget==='herz'&&p.lives<=grades[gradeOf(g.selectedCharacter)].lives){p.lives++;g.carryStats.lives=p.lives;}
}
/** After startCourse: a balloon adds two rescues. */
export const extraSaves=()=>bag.gadget==='ballon'?2:0;

/** One coin for the purse, sometimes two with the lucky clover. */
export function earn(g:GameEngine,x:number,y:number){
  addLifetimeCoins(1);g.earned++;bag.found++;
  if(bag.gadget==='klee'&&bag.found%2===0){
    addLifetimeCoins(1);g.earned++;
    g.particles.push(g.acquireFloatingText(x+8,y-24,'Glück! +1'));
  }
}
export function bonus(g:GameEngine,coins:number){addLifetimeCoins(coins);g.earned+=coins;}

export const magnetic=()=>bag.gadget==='magnet';

export function stepBag(g:GameEngine){
  if(!bag.pet)return;
  const p=g.player,t=g.levelFrame;
  pet.px=pet.x;pet.py=pet.y;
  // It floats behind the shoulder and lags a little.
  const away=p.isDead?70:46, tx=p.x+p.width/2-p.direction*away, ty=p.y+(p.gravityAxis?p.height-14:14)-8*Math.sin(t*.06)-(p.isDead?30:0);
  pet.vx=(pet.vx+(tx-pet.x)*.018)*.86;pet.vy=(pet.vy+(ty-pet.y)*.024)*.84;
  pet.x+=pet.vx;pet.y+=pet.vy;
  if(Math.hypot(tx-pet.x,ty-pet.y)>420){pet.x=pet.px=tx;pet.y=pet.py=ty;pet.vx=pet.vy=0;}
  if(Math.abs(pet.vx)>.35)pet.dir=pet.vx<0?-1:1;else if(Math.abs(p.velX)<.2)pet.dir=p.direction;
  if(g.renderer.time-g.lastCoinFrame<2)pet.joy=1;
  if(g.state===GameState.LEVEL_COMPLETE)pet.joy=1;
  pet.joy*=.94;
}

/** The pet, painted in the middle at 0,0. */
export function drawPet(c:CanvasRenderingContext2D,id:string,time:number,k=1,joy=0){
  c.save();c.scale(k,k);c.rotate(joy*Math.sin(time*.5)*.3);
  if(id==='falter'){
    const beat=Math.abs(Math.sin(time*.24));
    c.save();c.translate(-1,-1);c.scale(.5,.95);c.rotate(-.1);c.scale(1,mixed(beat,.35));piece(c,'falter-fluegel',.72);c.restore();
    piece(c,'tier-falter',.8);
    c.save();c.translate(1,0);c.scale(.95,mixed(beat,.3));piece(c,'falter-fluegel',.86);c.restore();
  }else if(id==='drache'){
    const beat=Math.sin(time*.3);
    c.save();c.translate(-5,3);c.rotate(.25+beat*.45);piece(c,'drache-fluegel',.62);c.restore();
    piece(c,'tier-drache',.86);
    c.save();c.translate(-1,4);c.rotate(-.05+beat*.6);piece(c,'drache-fluegel',.78);c.restore();
  }else if(id==='sternchen'){
    const glow=c.createRadialGradient(0,0,2,0,0,24);
    glow.addColorStop(0,'rgba(255,240,150,.55)');glow.addColorStop(1,'rgba(255,220,110,0)');
    c.fillStyle=glow;c.fillRect(-24,-24,48,48);
    c.rotate(Math.sin(time*.05)*.18);piece(c,'tier-sternchen',.82);
  }else{
    const b=1+.04*Math.sin(time*.08);c.scale(b,2-b);piece(c,'tier-'+id,.86);
  }
  c.restore();
}
const mixed=(v:number,low:number)=>low+(1-low)*v;

export function drawBag(g:GameEngine){
  const r=g.renderer,c=r.ctx,p=g.player,lag=g.renderLag;
  if(bag.pet){
    const x=pet.x+(pet.px-pet.x)*lag-g.camera.x, y=pet.y+(pet.py-pet.y)*lag-g.camera.y;
    c.save();c.translate(x,y);c.scale(pet.dir,1);drawPet(c,bag.pet,r.time,1,pet.joy);c.restore();
  }
  if(p.isDead||g.inBonusRoom)return;
  const hx=p.x+p.width/2-g.camera.x, hy=p.y-g.camera.y;
  if(p.hasParasol&&p.isGliding&&!p.hasCape){
    c.save();c.translate(hx+p.direction*4,hy-2);c.scale(p.direction,1);c.rotate(.1*Math.sin(r.time*.12)+p.velX*p.direction*.02);
    piece(c,'ding-schirm',1.25);c.restore();
  }
  if(bag.gadget==='kompass'&&p.onGround){
    // A small needle over the head points to the nearest big coin.
    let best:SpecialCoin|null=null,near=1e9;
    for(const e of g.entities)if(e instanceof SpecialCoin&&!e.collected){const d=Math.hypot(e.x-p.x,e.y-p.y);if(d<near){near=d;best=e;}}
    if(best&&near>150){
      const a=Math.atan2(best.y-p.y,best.x-p.x), y=hy-26-2*Math.sin(r.time*.1);
      c.save();c.translate(hx,y);c.fillStyle='#fff8e4';c.strokeStyle='#4a1f0c';c.lineWidth=1.6;
      c.beginPath();c.arc(0,0,10,0,Math.PI*2);c.fill();c.stroke();
      c.rotate(a);c.fillStyle='#e23a4c';c.lineWidth=1;c.beginPath();c.moveTo(8,0);c.lineTo(-3,4.4);c.lineTo(-1,0);c.lineTo(-3,-4.4);c.closePath();c.fill();c.stroke();
      c.restore();
    }
  }
}

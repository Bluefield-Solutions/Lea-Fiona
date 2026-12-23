import type { GameEngine } from '../engine';
import type { Renderer } from '../renderer';
import { TILE_SIZE as U, type ThemeName } from '../constants';
import type { Foe, Habit } from '../entities/enemies';
import { Boss } from '../entities/champion';
import type { Look, Missile } from '../entities/projectiles';
import { hoopRadius, needed } from '../routine';
import { drawCreature, star, wearGems } from './creatures';
import { alienPilot } from './cockpit';

type C=CanvasRenderingContext2D;
type P={x:number;y:number};
const tau=Math.PI*2;
const ink='#4a1f3a';
// Heaps of whatever the ground of a world is made of.
const soil:Partial<Record<ThemeName,[string,string,string]>>={
  beach:['#fff0bd','#e8c67e','#a97a3d'],vacation:['#fff0bd','#e8c67e','#a97a3d'],australia:['#f5b377','#cf7440','#7d3a1f'],
};

const directed=new Set<Habit>(['charge','roll','doze','snap','boo','pack','dash','swoop','scan']);
/** An ordinary enemy with everything its sign needs around it. */
export function drawFoe(g:GameEngine,e:Foe,x:number,y:number){
  const r=g.renderer,c=r.ctx,m=r.enemyPose;
  if(e.habit==='scan'&&!e.isDead&&(e.windupTimer>0||e.strike>0))beam(c,e,x,y,m.time);
  drawCreature(r,e,x,y);
  if(e.isDead)return;
  if(e.sunk>.45||e.ghost&&e.strike)heap(g,x+e.width/2,y+e.height,e.width,m.time);
  if(e.windupTimer>0&&e.habit&&directed.has(e.habit))
    arrows(c,x+e.width/2,y+e.height*.5,e.habit==='swoop'?Math.atan2(1,e.direction):e.direction<0?Math.PI:0,e.width*.5,r.stillScenery?0:m.time);
}
function beam(c:C,e:Foe,x:number,y:number,t:number){
  const d=e.direction,ex=x+e.width/2+d*e.width*.3,ey=y+e.height*.42,long=210;
  const sweep=e.windupTimer>0?Math.sin(t*.17)*.16:0;
  c.save();c.translate(ex,ey);c.rotate(d<0?Math.PI-sweep:sweep);
  const g=c.createLinearGradient(0,0,long,0);g.addColorStop(0,'#ff4d5dd0');g.addColorStop(1,'#ff4d5d00');
  c.globalCompositeOperation='lighter';c.fillStyle=g;c.globalAlpha=.55;
  c.beginPath();c.moveTo(0,-2);c.lineTo(long,-17);c.lineTo(long,17);c.lineTo(0,2);c.fill();
  c.globalAlpha=1;c.fillRect(0,-1.2,long,2.4);c.restore();
}
function arrows(c:C,x:number,y:number,angle:number,offset:number,t:number){
  c.save();c.translate(x,y);c.rotate(angle);c.lineCap=c.lineJoin='round';
  for(let i=0;i<3;i++){
    const u=offset+9+i*10+(t*.4)%5;
    c.globalAlpha=.96-i*.19;
    c.beginPath();c.moveTo(u,-4);c.lineTo(u+4,0);c.lineTo(u,4);
    c.strokeStyle='#632139';c.lineWidth=5;c.stroke();c.strokeStyle='#ffdc70';c.lineWidth=2.5;c.stroke();
  }
  c.restore();
}
function heap(g:GameEngine,x:number,y:number,w:number,t:number){
  const c=g.renderer.ctx,s=soil[g.level.theme as ThemeName]??['#d9c3a0','#a98560','#5d4231'];
  const k=1+.05*Math.sin(t*.5);
  c.save();c.translate(x,y+2);c.scale(k,2-k);
  const f=c.createLinearGradient(0,-w*.34,0,2);f.addColorStop(0,s[0]);f.addColorStop(.5,s[1]);f.addColorStop(1,s[2]);
  c.beginPath();c.moveTo(-w*.68,1);
  c.bezierCurveTo(-w*.44,-w*.02,-w*.3,-w*.36,-w*.02,-w*.36);c.bezierCurveTo(w*.3,-w*.36,w*.42,-w*.04,w*.68,1);c.closePath();
  c.fillStyle=f;c.fill();c.strokeStyle=s[2];c.lineWidth=1.3;c.stroke();
  c.fillStyle=s[2]+'99';
  for(let i=0;i<5;i++){c.beginPath();c.ellipse((i-2)*w*.19,-w*(.1+.05*((i*3)%3)),2.2,1.4,.4,0,tau);c.fill();}
  c.restore();
}

export function landingDust(c:C,k:number,p:P,e:Foe){
  const size=1-k;
  c.save();c.globalAlpha=k*.7;c.fillStyle='#ffedcd';
  for(let side=-1;side<=1;side+=2)for(let i=0;i<3;i++){
    const dx=(.38+.08*i)*e.width+size*(14+9*i);
    c.beginPath();c.ellipse(p.x+e.width/2+side*dx,p.y+e.height-size*(8+i*3),5+i,3+i,0,0,tau);c.fill();
  }
  c.restore();
}

/** The boss of a finale, its mirror images and what it wears. */
export function drawChampion(g:GameEngine,b:Boss,x:number,y:number){
  const r=g.renderer,c=r.ctx,m=r.enemyPose,t=r.stillScenery?0:r.poseTime;
  // A flyer throws its shadow on the floor far below.
  if(b.who.air||!b.onGround){
    const high=Math.max(0,b.floor-b.y-b.height);
    if(!b.ghost&&high>3)r.drawGroundShadow(x+b.width/2,y+b.height+high,b.width*(1-.3*Math.min(1,high/200)),.75*(1-high/420));
  }
  for(const d of b.twins){c.save();c.globalAlpha*=.8;drawBody(g,b,x+d,y,t+d);c.restore();}
  if(b.faint){c.save();c.globalAlpha*=1-b.faint;}
  drawBody(g,b,x,y,t);
  if(b.faint)c.restore();
  if(b.sunk>.3)heap(g,x+b.width/2,y+b.height,b.width,m.time);
  if(!b.isDead&&b.act!=='sleep'&&b.sunk<.5)wearGems(c,x+b.width/2,y-(b.crown?34:15)-(b.windupTimer?22:b.dizzy?12:0),b.hp,b.maxHp);
}
function drawBody(g:GameEngine,b:Boss,x:number,y:number,t:number){
  const r=g.renderer,c=r.ctx,m=r.enemyPose;
  if(b.art===undefined){
    if(b.onGround)r.drawGroundShadow(x+b.width/2,y+b.height,b.width,.85);
    c.save();
    c.globalAlpha*=m.alpha*(b.hitStun&&t%8<4?.62:1);
    m.apply(c,x,y,b.width,b.height);
    if(g.level.theme==='alien')alienPilot(c,x,y,b.width,b.height,Math.max(1,b.hp),b.direction,b.hitFlash,b.frame-g.renderLag,b.velY);
    else r.drawDragonBoss(x,y,b.width,b.height,b.direction,b.frame-g.renderLag,b.hp,b.maxHp,false,b.windupTimer,t);
    c.restore();
    drawCreature(r,b,x,y,0,true);
    return;
  }
  drawCreature(r,b,x,y);
  if(b.isDead)return;
  if(b.crown){
    c.save();m.apply(c,x,y,b.width,b.height);
    crown(c,x+b.width*(.5+.17*b.direction),y+b.height*.05,b.width*.36);c.restore();
  }
  if(b.luggage){
    c.save();c.translate(x+b.width/2,y+b.height+13);c.rotate(-b.velX*.05+Math.sin(t*.07)*.07);
    c.strokeStyle='#5a3420';c.lineWidth=2;c.beginPath();c.moveTo(0,-17);c.lineTo(0,-8);c.stroke();
    shot(c,'case',19);c.restore();
  }
}
function crown(c:C,x:number,y:number,w:number){
  const h=w*.62;
  const f=c.createLinearGradient(0,y-h,0,y);f.addColorStop(0,'#fff3ad');f.addColorStop(.5,'#ffc93a');f.addColorStop(1,'#c9790f');
  c.beginPath();c.moveTo(x-w/2,y);c.lineTo(x-w*.56,y-h*.7);c.lineTo(x-w*.24,y-h*.34);c.lineTo(x,y-h);
  c.lineTo(x+w*.24,y-h*.34);c.lineTo(x+w*.56,y-h*.7);c.lineTo(x+w/2,y);c.quadraticCurveTo(x,y+h*.2,x-w/2,y);
  c.fillStyle=f;c.fill();c.strokeStyle='#7a430c';c.lineWidth=1.5;c.lineJoin='round';c.stroke();
  for(const [dx,dy,k] of [[-.56,-.74,'#ff5d7a'],[0,-1.05,'#54b8ff'],[.56,-.74,'#6fdd84']] as [number,number,string][]){
    c.beginPath();c.arc(x+dx*w,y+dy*h,w*.085,0,tau);c.fillStyle=k;c.fill();c.stroke();
  }
}

const shadeOf=(c:C,r:number,a:string,b:string,d:string)=>{
  const f=c.createRadialGradient(-r*.35,-r*.4,r*.1,0,0,r*1.05);f.addColorStop(0,a);f.addColorStop(.55,b);f.addColorStop(1,d);return f;
};
/** One painted thing, r is half its size. */
function shot(c:C,look:Look,r:number){
  c.lineJoin=c.lineCap='round';c.lineWidth=1.5;c.strokeStyle=ink;
  const poly=(n:number,f:(i:number)=>number)=>{
    c.beginPath();for(let i=0;i<n;i++){const a=i/n*tau,q=r*f(i);c.lineTo(Math.cos(a)*q,Math.sin(a)*q);}c.closePath();
  };
  switch(look){
    case 'snow':c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle='#5e86b8';c.fillStyle=shadeOf(c,r,'#ffffff','#e4f2ff','#93b9e0');break;
    case 'rock':poly(9,i=>.84+.16*((i*7)%3));c.fillStyle=shadeOf(c,r,'#b98872','#6f4343','#2e1a24');break;
    case 'crystal':c.beginPath();c.moveTo(0,-r);c.lineTo(r*.62,-r*.25);c.lineTo(r*.4,r);c.lineTo(-r*.4,r);c.lineTo(-r*.62,-r*.25);c.closePath();
      c.strokeStyle='#432a86';c.fillStyle=shadeOf(c,r,'#f1e6ff','#a583f2','#5133ab');break;
    case 'pillow':c.beginPath();c.moveTo(-r,-r*.7);c.quadraticCurveTo(0,-r*1.05,r,-r*.7);c.quadraticCurveTo(r*.84,0,r,r*.7);
      c.quadraticCurveTo(0,r*1.05,-r,r*.7);c.quadraticCurveTo(-r*.84,0,-r,-r*.7);c.fillStyle=shadeOf(c,r,'#fff0f6','#ff9fc4','#c8558a');break;
    case 'bolt':c.beginPath();for(const [x,y] of [[-.2,-1],[.6,-1],[.15,-.2],[.62,-.2],[-.4,1],[-.06,.12],[-.55,.12]])c.lineTo(x*r,y*r);
      c.closePath();c.strokeStyle='#8a5200';c.fillStyle=shadeOf(c,r,'#fffbd2','#ffd840','#f09a12');break;
    case 'spark':poly(12,i=>i%2?.5:1);c.strokeStyle='#5a2796';c.fillStyle=shadeOf(c,r,'#ffffff','#d59bff','#7d3bd6');break;
    case 'gear':poly(16,i=>i%4<2?1:.76);c.fillStyle=shadeOf(c,r,'#e6eef8','#93a5bf','#43536e');break;
    case 'leaf':c.beginPath();c.moveTo(-r,0);c.quadraticCurveTo(0,-r*.95,r,0);c.quadraticCurveTo(0,r*.95,-r,0);
      c.strokeStyle='#7c3d0c';c.fillStyle=shadeOf(c,r,'#ffe48c','#f29c2f','#b2520f');break;
    case 'pearl':c.beginPath();c.arc(0,0,r*.86,0,tau);c.strokeStyle='#2f6b94';c.fillStyle=shadeOf(c,r,'#ffffff','#b9ecff','#4c9fce');break;
    case 'trash':poly(7,i=>.82+.18*((i*5)%2));c.fillStyle=shadeOf(c,r,'#b7c487','#6c7d48','#323c25');break;
    case 'case':c.beginPath();c.roundRect(-r,-r*.66,2*r,r*1.4,3.5);c.fillStyle=shadeOf(c,r,'#ffb27a','#d2603c','#81281f');break;
    default:c.beginPath();c.arc(0,0,r*.9,0,tau);c.fillStyle=shadeOf(c,r,'#c99a68','#7e4f2c','#3a2113');
  }
  c.fill();c.stroke();
  c.lineWidth=1.3;c.beginPath();
  if(look==='gear'){c.arc(0,0,r*.3,0,tau);c.fillStyle='#33415a';c.fill();}
  else if(look==='leaf'){c.moveTo(-r,0);c.lineTo(r,0);}
  else if(look==='crystal'){c.moveTo(-r*.62,-r*.25);c.lineTo(0,-r*.05);c.lineTo(r*.62,-r*.25);c.moveTo(0,-r*.05);c.lineTo(0,r);}
  else if(look==='case'){c.moveTo(-r*.4,-r*.66);c.lineTo(-r*.4,-r);c.lineTo(r*.4,-r);c.lineTo(r*.4,-r*.66);c.moveTo(-r*.5,-r*.66);c.lineTo(-r*.5,r*.74);c.moveTo(r*.5,-r*.66);c.lineTo(r*.5,r*.74);}
  else if(look==='pillow'){c.arc(0,0,r*.12,0,tau);}
  else if(look==='coconut'){for(const [x,y] of [[-.25,-.2],[.2,-.28],[0,.1]]){c.moveTo(x*r+2,y*r);c.arc(x*r,y*r,1.7,0,tau);}}
  c.stroke();
  c.fillStyle='#ffffff8a';c.beginPath();c.ellipse(-r*.32,-r*.42,r*.26,r*.13,-.6,0,tau);c.fill();
}
const upright=new Set<Look>(['bolt','crystal']);
export function drawMissile(r:Renderer,m:Missile,x:number,y:number){
  const c=r.ctx,k=m.width/2;
  c.save();c.translate(x+k,y+k);
  // A light tail shows where it comes from.
  const v=Math.hypot(m.velX,m.velY)||1;
  for(let i=3;i>0;i--){c.globalAlpha=.13*(4-i);c.fillStyle='#fff';c.beginPath();c.arc(-m.velX/v*i*8,-m.velY/v*i*8,k*(1-i*.17),0,tau);c.fill();}
  c.globalAlpha=1;
  if(!upright.has(m.look))c.rotate(m.spin);
  shot(c,m.look,k);c.restore();
}

/** The stage of the finale: marks on the floor and the hoops of the gym. */
export function drawFinale(g:GameEngine){
  const a=g.level.arena;
  if(!a||g.inBonusRoom)return;
  const r=g.renderer,c=r.ctx,cam=g.camera,left=a.left*U-cam.x,right=(a.right+1)*U-cam.x,floor=a.row*U-cam.y;
  if(right<-80||left>cam.width+80)return;
  const t=r.stillScenery?0:r.poseTime;
  for(const e of g.entities)if(e instanceof Boss&&!e.isDead)for(const m of e.marks){
    // Fills up from the middle: full means now.
    const u=1-Math.max(0,m.t-0)/m.span,x=m.x-cam.x;
    c.save();c.translate(x,floor-1);c.scale(1,.26);
    c.globalAlpha=.35+.35*u;c.fillStyle='#ff3b3b';c.beginPath();c.arc(0,0,m.r*u,0,tau);c.fill();
    c.globalAlpha=.95;c.lineWidth=6;c.strokeStyle='#5b0d1c';c.beginPath();c.arc(0,0,m.r,0,tau);c.stroke();
    c.lineWidth=3;c.strokeStyle='#ffd96a';c.setLineDash([12,8]);c.lineDashOffset=-t*.6;c.stroke();
    c.restore();
  }
  if(g.routine.hoops.length)hoops(g,c,cam.x,cam.y,floor,t);
}
function hoops(g:GameEngine,c:C,cx:number,cy:number,floor:number,t:number){
  const q=g.routine;
  for(const h of q.hoops){
    const x=h.x-cx,y=h.y-cy+Math.sin(t*.04+h.x)*3;
    if(x<-80||x>g.camera.width+80)continue;
    const fade=h.points?Math.max(.22,1-h.done/26):1,grow=h.points?1+Math.min(.5,h.done*.03):1;
    c.save();c.globalAlpha=fade;
    c.strokeStyle='#5c4a78';c.lineWidth=1.6;c.beginPath();c.moveTo(x,y-hoopRadius*1.2);c.lineTo(x,y-hoopRadius*1.2-46);c.stroke();
    c.translate(x,y);c.scale(.62*grow,1.16*grow);
    c.lineWidth=11;c.strokeStyle='#4a1f3a';c.beginPath();c.arc(0,0,hoopRadius,0,tau);c.stroke();
    // Ribbon wound around a wooden ring.
    c.lineWidth=7.5;c.strokeStyle=h.points?'#8fe08a':'#ffd23e';c.stroke();
    c.setLineDash([13,13]);c.lineDashOffset=t*.3;c.strokeStyle=h.points?'#fff':'#ff5c9a';c.stroke();
    c.restore();
  }
  // Jury board on two feet at the entrance of the floor.
  const x=(g.level.arena!.left+1.2)*U-cx,y=floor-226;
  if(x>-170&&x<g.camera.width+170){
    c.save();c.translate(x,y);
    c.fillStyle='#3a1f52';c.strokeStyle='#ffd23e';c.lineWidth=2.4;c.beginPath();c.roundRect(-70,-20,140,46,9);c.fill();c.stroke();
    c.textAlign='center';c.fillStyle='#fff';c.font='800 13px system-ui';
    c.fillText(q.opened?'Medaille!':'Kür: durch 3 Reifen',0,-3,128);
    for(let i=0;i<needed;i++){c.globalAlpha=i<q.passed?1:.25;c.drawImage(star(),-32+i*22,2,20,20);}
    c.globalAlpha=1;c.restore();
  }
}
export const finaleRuns=(g:GameEngine)=>g.entities.some(e=>e instanceof Boss&&!e.isDead&&e.act!=='sleep');

/** Names of bosses and the end of a finale. Down on the ground while the hero is up where the text would be. */
const place={text:'',low:false,age:0};
export function drawAnnouncement(g:GameEngine,width:number){
  const n=g.notice;
  if(!n.text){place.text='';return;}
  if(n.text!==place.text||n.age<place.age){place.text=n.text;place.low=g.player.y-g.camera.y<215;}
  place.age=n.age;
  const a=Math.min(1,n.age/12,(n.span-n.age)/24);
  if(a<=0)return;
  const c=g.renderer.ctx,pop=1+.25*Math.max(0,1-n.age/10);
  c.save();c.globalAlpha=a;c.translate(width/2,place.low?g.renderer.viewportH-46:96);c.scale(pop,pop);
  c.font='900 25px system-ui';c.textAlign='center';c.textBaseline='middle';
  const w=Math.min(width-60,c.measureText(n.text).width+64);
  const f=c.createLinearGradient(-w/2,0,w/2,0);f.addColorStop(0,'#3b124600');f.addColorStop(.16,'#3b1246d8');f.addColorStop(.84,'#3b1246d8');f.addColorStop(1,'#3b124600');
  c.fillStyle=f;c.fillRect(-w/2-20,-21,w+40,42);
  c.fillStyle='#ffd23e';c.fillRect(-w*.36,-22,w*.72,1.6);c.fillRect(-w*.36,20.4,w*.72,1.6);
  c.lineJoin='round';c.lineWidth=5;c.strokeStyle='#2a0b36';c.strokeText(n.text,0,1,w);c.fillStyle='#fff6d8';c.fillText(n.text,0,1,w);
  c.restore();
}

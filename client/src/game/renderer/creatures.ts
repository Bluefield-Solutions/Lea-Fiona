import { paintParts } from './creatureParts';
import { worldPortrait } from './worldArt';
import { junglePortrait } from './jungleArt';
import { LOOKS } from './look';
import type { ThemeName } from '../constants';
import { EnemyPose, type Actor as Creature } from '../enemyMotion';
import steps from '@assets/crew-steps10.webp';
import {KANGAROO_JUMP_INTERVAL} from '../constants';
import shells from '@assets/crew-shells8.webp';
import fauna from '@assets/crew-fauna8.webp';
import forest from '@assets/crew-beasts8.webp';
import magic from '@assets/crew-myths8.webp';
import type { Renderer } from '../renderer';
import type { Entity } from '../entities';
import {MOUSE_DIVE_FRAMES,MOUSE_POP_FRAMES} from '../constants';

// Tightly packed, equal cells. Restore each sprite's native aspect ratio.
const ratios=[
  1.03,1.27,3.03,1.02,1.35,2.12,1.13,1.04,1.55,1.53,1.07,1.55,1.17,1.23,.98,1.42,
  .88,.9,.84,1.03,.99,1.16,1.22,1.12,1.25,1.13,1.04,.96,1.01,.79,.99,1.06,
  .93,1.16,1.11,1.03,1.08,1.05,.95,.98,1.1,1.23,1.4,1.13,.79,.97,.96,.98,
  1.15,.97,1.13,.98,1.22,1.1,1.24,1.07,1.13,.92,1.05,.9,1.26,1.04,1.08,1.11,
  .93,.94,.95,.96,1.19,1.12,1.31,1.16,1.41,1.39,1.42,1.41,1.12,1.5,2.09,1.4
];
const sheets=[fauna,forest,magic,shells,steps].map(src=>{
  if(typeof Image==='undefined')return;
  const img=new Image();img.src=src;return img;
});
type Actor=Creature & {
  hitsTaken?:number; hidden?:boolean; teleportAlpha?:number; sunk?:number; swell?:number;
  webLength?:number; isLit?:boolean; fuseFraction?:number; roll?:number; faint?:number;
  burrow?:number; burrowTimer?:number; blockFlash?:number; emergeOffset?:number;
  jumpTimer?:number; blueTongue?:boolean; hitStun?:number; art?:number; glow?:string;
};
const base:Partial<Record<Entity['type'],number>>={
  turtle:8, hornet:10, spider:11, fish:13, jellyfish:14, deer:16, deer_brown:17,
  kangaroo:20, mouse:21, sheep:23, crab:24, seagull:25, ape:26,
  trash_can:29, chargin_chuck:30, yeti:32, lava_slime:33, big_boo:37, knight:38,
  wizard:39, mini_ufo:40, bomb_omb:44, rat:116, baby_dragon:115,
};
const shellStyle:Record<string,number>={
  plush:48,forest:50,sky:52,volcano:54,ice:56,castle:58,trampoline:60,space:60
};
// Every world has its own flyer.
const flyers:Partial<Record<ThemeName,number>>={
  jungle:123,plush:22,forest:19,sky:19,volcano:34,ice:35,space:41,bluefield:41,vacation:25,beach:25
};
const worlds:ThemeName[]=['plush','forest','cave','sky','beach','australia','volcano','ice','castle',
  'underwater','space','school','gym','trampoline','bluefield','dragon','city','vacation'];
function skin(theme:ThemeName,e:Actor,phase:number):number|undefined {
  if(e.art!==undefined)return e.art;
  if(theme==='australia'){
    const footfall=Math.floor(phase*2/Math.PI)%4;
    if(e.type==='kangaroo'){
      if(!e.onGround)return e.velY < -3 ? 69 : e.velY < 3 ? 70 : 71;
      return (e.jumpTimer??0)>KANGAROO_JUMP_INTERVAL-7 ? 68 : 64+footfall;
    }
    if(e.type==='goomba')return 72+footfall;
    if(e.type==='banzai_bill'||e.type==='bat')return 76+[0,1,2,3,2,1][Math.floor(e.frame/4)%6];
  }
  switch(e.type) {
    case 'goomba': return theme==='jungle'?120:theme==='alien'?110:100+worlds.indexOf(theme);
    case 'snake': return e.blueTongue?5:2;
    case 'bat': return flyers[theme]??102;
    case 'koopa':
      if(theme==='jungle')return e.isShell?122:121;
      if(theme==='australia')return e.isShell?62:7;
      if(theme==='bluefield')return e.isShell?61:42;
      return (shellStyle[theme]??8)+(e.isShell?1:0);
    case 'banzai_bill': return theme==='volcano'?34:theme==='ice'?35:
      theme==='beach'?25:theme==='sky'?19:41;
    case 'spike_ball': return theme==='volcano'?47:theme==='space'?46:45;
    case 'ghost':return theme==='space'?40:36;
    case 'piranha':return theme==='jungle'?124:27;
    default:return base[e.type];
  }
}

type Portrait={img:HTMLImageElement;rect:[number,number,number,number];ratio:number};
const portraits=new Map<number,Portrait>();
export function portrait(id:number):Portrait|undefined{
  const known=portraits.get(id);
  if(known)return known;
  let p:Portrait|undefined;
  if(id>=100)p=id>=120?junglePortrait(id-120):worldPortrait(id-100);
  else{
    const img=sheets[id>>4];
    if(img?.naturalWidth)p={img,rect:[(id%4)*256+4,((id>>2)%4)*256+4,248,248],ratio:ratios[id]};
  }
  if(p)portraits.set(id,p);
  return p;
}

const still=new EnemyPose();
const airborne=new Set([6,10,13,14,15,19,22,25,34,35,36,37,40,41,102,108,123]);
/** With onlyMarks the body was painted by somebody else. */
export function drawCreature(r:Renderer,e:Actor,x:number,y:number,launch=0,onlyMarks=false) {
  const m=r.enemyPose,leaving=m.exit>0;
  if(onlyMarks){
    const c=r.ctx,cx=x+e.width/2;
    c.save();
    if(leaving)farewell(c,m,cx,y+e.height,e.width,e.height,true);
    else marks(r,c,e,m,cx,y,e.width,e.height,m.time);
    c.restore();return true;
  }
  const posed=m.active && !launch;
  const id=skin(r.currentTheme as ThemeName,e,posed ? m.phase : e.frame*.26);
  if(id===undefined||id===99)return false;
  const p=portrait(id);
  if(!p)return false;
  if(e.burrow===2&&!launch)return true;
  const c=r.ctx,t=posed?m.time:r.poseTime,w=e.width,h=e.height;
  const air=id>=76&&id<80||airborne.has(id);
  const walking=posed&&!air&&e.onGround&&!e.isShell&&Math.abs(e.velX)>.1;
  const step=posed?m.step:0;
  const roll=e.type==='spike_ball'||!!e.isShell&&!!e.shellMoving;
  const roo=id>=64&&id<72,bird=id>=76&&id<80;
  const swell=1+(e.swell??0)*.34;
  let dh=h*(roo ? [1,.99,1,.96,.83,.94,.82,.86][id-64] :
    bird ? 1.24/ratios[id] : 1.01+(air?.018*Math.sin(t*.25):walking?.008*(1-Math.cos(m.phase*2)):0));
  let dw=bird?w*1.22:Math.min(w*(roo?1.78:1.39),Math.max(w*.93,dh*p.ratio));
  dh*=swell;dw*=swell;
  // Balls and springs bounce as they go.
  const hop=walking&&(id===112||id===113)?(1-Math.cos(m.phase*2))*h*.061:0;
  const sink=e.burrow===1?1-(e.burrowTimer||0)/MOUSE_DIVE_FRAMES:
    e.burrow===3?(e.burrowTimer||0)/MOUSE_POP_FRAMES:e.sunk??0;
  const cx=x+w/2;
  c.save();
  c.imageSmoothingEnabled=true;
  c.imageSmoothingQuality='low';
  if(!launch&&e.onGround&&!air&&sink<.5)r.drawGroundShadow(cx,y+h,w*(leaving?.6+.4*m.sx:1),(leaving?.7*m.alpha:.84));
  if(!launch&&e.webLength){
    c.strokeStyle='#fffb';c.lineWidth=1.3;c.beginPath();c.moveTo(cx,y-e.webLength);c.lineTo(cx,y+6);c.stroke();
  }
  c.save();
  if(sink){c.beginPath();c.rect(x-w,y-h*.6,3*w,h*1.6);c.clip();}
  c.globalAlpha*=(e.hidden ? .3 : e.teleportAlpha??1-(e.faint??0))*(leaving?m.alpha:1);
  if(e.hitStun&&!leaving&&t%8<4)c.globalAlpha*=.62;
  if(!leaving&&(e.isAngry||e.charging||e.isLit||e.blockFlash||e.isShell||e.glow)){
    c.shadowColor=e.glow??(e.isShell?'#5affff':'#ff421c');c.shadowBlur=9;
  }
  c.save();
  if(posed||leaving&&!launch)m.apply(c,x,y,w,h);
  c.translate(cx,bird?y+h/2:y+h-dh/2+h*sink-hop);
  const tumble=e.roll??((posed?m.phase:t*.29)*e.direction);
  if(launch)c.rotate(launch);
  else if(roll)c.rotate(tumble);
  else if(e.animState===2&&!leaving){
    const lean=(e.onGround?.1:-.14)*e.direction;
    c.translate(0,dh/2);c.rotate(lean);c.translate(0,-dh/2);
  }
  else if(!leaving)c.rotate(step*.024);
  if(e.direction>0)c.scale(-1,1);
  const rim=leaving||launch||r.quality==='low'?undefined:LOOKS[r.currentTheme as ThemeName]?.rim;
  paintParts(c,id,p.img,p.rect,dw,dh,posed&&!roll?m:still,rim,launch||leaving?'hurt':m.mood,posed?m.lid:0);
  // A hit lights the painting up from inside. Safari has no canvas filter.
  const flash=leaving?m.exit*(e.deadFor??30)<6:e.hitFlash>0;
  if(flash||e.isLit&&Math.sin(t*.6)>0){
    c.shadowBlur=0;c.globalCompositeOperation='lighter';c.globalAlpha*=flash?.85:.5;
    paintParts(c,id,p.img,p.rect,dw,dh,posed&&!roll?m:still);
  }
  c.restore();
  c.restore();
  if(!launch){
    if(leaving)farewell(c,m,cx,y+h,w,h,!!e.maxHp);
    else marks(r,c,e,m,cx,y,w,h,t);
  }
  c.restore();return true;
}

// --- What floats around a figure --------------------------------------------
const small=new Map<string,HTMLCanvasElement>();
function bake(key:string,size:number,paint:(c:Ctx)=>void){
  let cv=small.get(key);
  if(!cv){
    cv=document.createElement('canvas');cv.width=cv.height=size*3;
    const c=cv.getContext('2d')!;c.scale(3,3);c.translate(size/2,size/2);paint(c);small.set(key,cv);
  }
  return cv;
}
type Ctx=CanvasRenderingContext2D;
export function star(){return bake('star',18,c=>{
  c.beginPath();
  for(let i=0;i<10;i++){const r=i%2?3.4:7.6,a=i*Math.PI/5-Math.PI/2;c.lineTo(r*Math.cos(a),r*Math.sin(a));}
  c.closePath();c.lineJoin='round';
  const g=c.createLinearGradient(-4,-7,4,7);g.addColorStop(0,'#fff6b8');g.addColorStop(.45,'#ffd23e');g.addColorStop(1,'#e38a12');
  c.strokeStyle='#7a3d10';c.lineWidth=2.6;c.stroke();c.fillStyle=g;c.fill();
  c.fillStyle='#fffce0b0';c.beginPath();c.ellipse(-1.6,-2.2,1.7,1.1,-.6,0,7);c.fill();
});}
function puff(){return bake('puff',26,c=>{
  const g=c.createRadialGradient(-3,-4,1,0,0,12);
  g.addColorStop(0,'#ffffff');g.addColorStop(.55,'#f4ecdfe8');g.addColorStop(.85,'#cbbba890');g.addColorStop(1,'#b7a59000');
  c.fillStyle=g;c.beginPath();c.arc(0,0,12,0,7);c.fill();
});}
function badge(){return bake('badge',24,c=>{
  const g=c.createRadialGradient(-2,-3,1,0,0,8.5);g.addColorStop(0,'#ff9a74');g.addColorStop(.5,'#f5402f');g.addColorStop(1,'#b3121f');
  c.beginPath();c.arc(0,0,8,0,7);c.fillStyle=g;c.fill();c.strokeStyle='#5b0d1c';c.lineWidth=1.6;c.stroke();
  c.beginPath();c.ellipse(-2.4,-4.2,3.4,1.8,-.5,0,7);c.fillStyle='#ffffff70';c.fill();
  c.fillStyle='#fff';c.beginPath();c.roundRect(-1.4,-5,2.8,6.2,1.3);c.fill();c.beginPath();c.arc(0,3.8,1.55,0,7);c.fill();
});}
const stamp=(c:Ctx,cv:HTMLCanvasElement,x:number,y:number,size:number)=>c.drawImage(cv,x-size/2,y-size/2,size,size);

// Stars in a ring: those at the back are smaller and pass behind the head.
function daze(c:Ctx,x:number,y:number,w:number,t:number){
  for(let i=0;i<4;i++){
    const a=t*.1+i*Math.PI/2,k=.78+.22*Math.sin(a);
    stamp(c,star(),x+Math.cos(a)*w*.44,y+Math.sin(a)*w*.1,17*k);
  }
}
function marks(r:Renderer,c:Ctx,e:Actor,m:EnemyPose,cx:number,y:number,w:number,h:number,t:number){
  if(e.dizzy||e.stunTimer)return daze(c,cx,y-4,w,t);
  if(e.asleep){
    for(let i=0;i<3;i++){
      const u=(t*.008+i/3)%1;
      c.globalAlpha=Math.sin(u*Math.PI)*.9;c.font=`900 ${9+u*8}px system-ui`;c.textAlign='center';
      c.strokeStyle='#33305e';c.lineWidth=3;c.fillStyle='#fff';
      const px=cx+e.direction*(w*.3+u*12)+Math.sin(u*7)*3,py=y-u*26;
      c.strokeText('z',px,py);c.fillText('z',px,py);
    }
    c.globalAlpha=1;return;
  }
  if(e.isLit){
    c.textAlign='center';c.font='900 16px system-ui';c.fillStyle='#ffde44';c.strokeStyle='#632139';c.lineWidth=3;
    const msg=String(Math.max(1,Math.ceil((1-(e.fuseFraction??0))*3)));
    c.strokeText(msg,cx,y-7);c.fillText(msg,cx,y-7);return;
  }
  if(!((e.windupTimer??0)>0))return;
  // One sign for every attack in the game. The ring runs out: then it comes.
  const top=y-15-(r.stillScenery?0:Math.abs(Math.sin(t*.16))*3),beat=1+.09*Math.sin(t*(m.left>.4?.3:.8));
  stamp(c,badge(),cx,top,24*beat);
  if(m.left>0){
    c.beginPath();c.arc(cx,top,11.5,-Math.PI/2,-Math.PI/2+Math.PI*2*m.left);
    c.lineCap='round';c.strokeStyle='#5b0d1c';c.lineWidth=4.4;c.stroke();c.strokeStyle='#ffe07a';c.lineWidth=2.2;c.stroke();
  }
}
/** Hearts of a boss as cut stones above its head. */
export function wearGems(c:Ctx,x:number,y:number,hp:number,max:number){
  for(let i=0;i<max;i++){
    const full=i<hp;
    const cv=bake(full?'gem':'socket',20,q=>{
      q.beginPath();q.moveTo(0,-7.6);q.lineTo(6.4,-1.6);q.lineTo(0,7.8);q.lineTo(-6.4,-1.6);q.closePath();
      const g=q.createLinearGradient(-4,-7,4,7);
      if(full){g.addColorStop(0,'#ffe1e6');g.addColorStop(.4,'#ff5470');g.addColorStop(1,'#a8123c');}
      else{g.addColorStop(0,'#5b4a66');g.addColorStop(1,'#2c2136');}
      q.fillStyle=g;q.fill();q.strokeStyle='#3d0c26';q.lineWidth=1.8;q.lineJoin='round';q.stroke();
      if(full){q.beginPath();q.moveTo(-6.4,-1.6);q.lineTo(6.4,-1.6);q.moveTo(-2.4,-1.6);q.lineTo(0,7.8);q.lineTo(2.4,-1.6);q.strokeStyle='#ffffff66';q.lineWidth=.8;q.stroke();}
    });
    stamp(c,cv,x+(i-(max-1)/2)*17,y,20);
  }
}
// Dust and stars where a beaten enemy pops away.
function farewell(c:Ctx,m:EnemyPose,cx:number,feet:number,w:number,h:number,big:boolean){
  c.globalAlpha=1;
  if(big&&m.exit<.86)daze(c,cx+Math.sin(m.turn)*h*.75,feet-h*(.42+.55*Math.max(0,Math.cos(m.turn))),w*.8,m.time*3);
  if(big)cx+=Math.sin(m.turn)*h*.45;
  const u=(m.exit-(big?.84:.7))/(big?.16:.3);
  if(u<=0)return;
  for(let i=0;i<7;i++){
    const a=i*.9+.3,d=w*(.18+.62*u);
    c.globalAlpha=(1-u)*.95;
    stamp(c,puff(),cx+Math.cos(a)*d,feet-h*.28-Math.abs(Math.sin(a))*d*.7,(13+i%3*4)*(1+u*.7)*(big?1.7:1));
  }
  c.globalAlpha=1-u*u;
  for(let i=0;i<3;i++)stamp(c,star(),cx+(i-1)*w*(.25+.5*u),feet-h*.45-(14+i%2*12)*u,13*(1-u*.4));
}

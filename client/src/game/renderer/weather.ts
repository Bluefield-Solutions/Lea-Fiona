import type { GameEngine } from '../engine';
import { groundRowOf } from '../level';
import { TILE_SIZE as U } from '../constants';
import { LOOKS, type Weather } from './look';
import { palettes, glint } from './scenery';

type Ctx=CanvasRenderingContext2D;
type Canvas=HTMLCanvasElement;
const wrap=(v:number,n:number)=>v-n*Math.floor(v/n);
const hash=(i:number)=>wrap(Math.sin(i*57.3+1.7)*7431.27,1);

// Every flake, leaf and ember is one small picture, painted once. Drawing them
// costs one stamp each, no gradients and no blend modes while the game runs.
const stamps=new Map<string,Canvas>();
type Shape='soft'|'leaf'|'petal'|'flake'|'ember'|'bubble'|'wisp'|'shaft'|'heart';
function stamp(shape:Shape,color:string){
  const key=shape+color,old=stamps.get(key);
  if(old)return old;
  const wide=shape==='wisp',long=shape==='shaft';
  const cv=document.createElement('canvas');cv.width=wide?256:long?128:32;cv.height=wide?96:long?256:32;
  const c=cv.getContext('2d')!;
  const ball=(x:number,y:number,r:number,stops:[number,string][])=>{
    const g=c.createRadialGradient(x,y,0,x,y,r);
    for(const [o,k] of stops)g.addColorStop(o,k);
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  };
  if(shape==='soft')ball(16,16,15,[[0,color],[.35,color+'b0'],[1,color+'00']]);
  else if(shape==='ember')ball(16,16,15,[[0,'#fffbe0'],[.18,'#ffd66b'],[.4,color+'b0'],[1,color+'00']]);
  else if(shape==='bubble'){
    ball(16,16,14,[[0,color+'08'],[.72,color+'22'],[.9,color+'d0'],[1,color+'00']]);
    ball(11,10,4,[[0,'#ffffff'],[1,'#ffffff00']]);
  }else if(shape==='leaf'){
    const g=c.createLinearGradient(4,8,28,24);g.addColorStop(0,'#fff3a0');g.addColorStop(.35,color);g.addColorStop(1,'#5b3414');
    c.fillStyle=g;c.beginPath();c.moveTo(2,18);c.quadraticCurveTo(11,3,30,12);c.quadraticCurveTo(22,28,2,18);c.fill();
    c.strokeStyle='#5b341488';c.lineWidth=1.1;c.beginPath();c.moveTo(2,18);c.quadraticCurveTo(15,15,29,12);c.stroke();
  }else if(shape==='petal'){
    const g=c.createRadialGradient(11,11,1,16,16,14);g.addColorStop(0,'#ffffff');g.addColorStop(1,color);
    c.fillStyle=g;c.beginPath();c.moveTo(4,22);c.bezierCurveTo(2,6,20,2,28,9);c.bezierCurveTo(26,24,14,29,4,22);c.fill();
  }else if(shape==='heart'){
    const g=c.createRadialGradient(11,10,1,16,17,16);g.addColorStop(0,'#ffffff');g.addColorStop(.3,color);g.addColorStop(1,'#b43a78');
    c.fillStyle=g;c.beginPath();c.moveTo(16,29);c.bezierCurveTo(-4,16,4,2,16,10);c.bezierCurveTo(28,2,36,16,16,29);c.fill();
  }else if(shape==='flake'){
    ball(16,16,15,[[0,'#ffffff90'],[1,'#ffffff00']]);
    c.strokeStyle=color;c.lineWidth=1.5;c.lineCap='round';c.translate(16,16);
    for(let i=0;i<6;i++){c.rotate(Math.PI/3);c.beginPath();c.moveTo(0,0);c.lineTo(0,-12);c.moveTo(-3,-10);c.lineTo(0,-7);c.lineTo(3,-10);c.stroke();}
  }else if(wide){
    for(let i=0;i<22;i++){
      const u=i/21,r=20+22*hash(i),x=30+u*196,y=52-Math.sin(u*Math.PI)*14*hash(i+5)+hash(i+3)*12;
      ball(x,y,r,[[0,color+'2e'],[.5,color+'1a'],[1,color+'00']]);
    }
  }else{
    // A shaft of light: row by row wider and weaker, soft on all sides.
    const g=c.createLinearGradient(-1,0,1,0);
    for(const [at,k] of [[0,'00'],[.26,'30'],[.5,'ff'],[.74,'30'],[1,'00']] as const)g.addColorStop(at,color+k);
    c.fillStyle=g;
    for(let y=0;y<256;y++){
      const u=y/255,half=20+43*u;
      c.save();c.globalAlpha=.62*Math.min(1,u*9)*(1-u)**1.25;c.translate(64,y);c.scale(half,1);c.fillRect(-1,0,2,1);c.restore();
    }
  }
  stamps.set(key,cv);
  return cv;
}

type Kind={shape:Shape;colors:string[];size:[number,number];rise:number;drift:number;sway:number;spin?:number;alpha:number;n:number;flick?:boolean};
const rain=(shape:Shape,colors:string[],n:number,size:[number,number],rise:number,drift:number,sway:number,alpha:number,more:Partial<Kind>={}):Kind=>
  ({shape,colors,n,size,rise,drift,sway,alpha,...more});
const kinds:Record<Weather,Kind[]>={
  motes:[rain('soft',['#fff7b8','#e6ffb0'],16,[3,7],.05,.05,14,.75,{flick:true}),rain('leaf',['#5fae2f','#9ac43a'],5,[9,13],-.5,-.22,34,.9,{spin:.03})],
  petals:[rain('heart',['#ff8fc4','#ffb27a','#c79bff'],8,[7,12],.34,.03,18,.85),rain('soft',['#fff4cf','#ffd9ee'],14,[3,6],.04,.03,12,.8,{flick:true})],
  leaves:[rain('leaf',['#e8862a','#d8a92e','#b9482a'],10,[9,15],-.52,-.3,36,.95,{spin:.03}),rain('soft',['#ffe98a'],12,[3,7],.05,.02,18,.85,{flick:true})],
  crystal:[rain('soft',['#c9b6ff','#8ff2ff'],18,[3,8],.09,.02,12,.8,{flick:true})],
  cloud:[rain('soft',['#ffffff'],10,[4,9],.02,.3,14,.7),rain('petal',['#ffe1f0','#ffffff'],6,[7,10],-.2,-.4,28,.8,{spin:.025})],
  glitter:[rain('soft',['#ffffff','#fff3bc'],14,[2,6],.03,.06,10,.8,{flick:true})],
  heat:[rain('soft',['#ffdf9e','#ffb765'],18,[2,6],.03,.5,8,.7),rain('leaf',['#b98a3a'],3,[8,11],-.12,.8,22,.85,{spin:.05})],
  embers:[rain('ember',['#ff6a1f'],22,[4,11],.75,.12,16,1,{flick:true}),rain('soft',['#3a2230'],10,[3,6],-.24,-.1,14,.7)],
  snow:[rain('soft',['#ffffff'],20,[3,7],-.55,-.16,16,.9),rain('flake',['#ffffff'],7,[9,15],-.42,-.12,22,.95,{spin:.012})],
  dust:[rain('soft',['#fff2cc','#ffffff'],16,[2,5],.02,.03,14,.7,{flick:true})],
  bubbles:[rain('bubble',['#d6ffff'],16,[5,14],.62,.02,10,.95),rain('soft',['#c8fff2'],10,[2,5],.03,.05,12,.6,{flick:true})],
  stars:[rain('soft',['#ffffff','#cdb8ff'],14,[2,6],.02,-.04,8,.9,{flick:true})],
  neon:[rain('soft',['#7ff2ff','#ff8df0','#ffd36e'],16,[3,8],.1,.04,16,.85,{flick:true})],
  pollen:[rain('soft',['#ffffff','#fff3a6','#a8f6ff'],16,[3,7],.08,.1,18,.8,{flick:true}),rain('petal',['#d7b0ff'],4,[7,10],-.24,-.2,26,.85,{spin:.03})],
  mist:[rain('ember',['#ff8a2a'],12,[4,9],.5,.05,14,.95,{flick:true}),rain('soft',['#8dffb8'],12,[3,8],.06,.03,16,.7,{flick:true})],
  city:[rain('soft',['#ffe2ae'],10,[2,6],.03,.05,12,.7,{flick:true})],
};
// Shafts of light: how many, how strong. Smoke and vacuum have none.
const shafts:Partial<Record<Weather,[number,number]>>={motes:[4,.5],leaves:[4,.55],crystal:[3,.42],cloud:[3,.3],glitter:[3,.3],
  dust:[3,.38],bubbles:[5,.5],mist:[3,.36],pollen:[3,.3],petals:[2,.3]};

function swarm(c:Ctx,k:Kind,count:number,w:number,h:number,cx:number,cy:number,t:number,near:boolean,salt:number){
  const depth=near?1.12:.42;
  for(let i=0;i<count;i++){
    const a=hash(i+salt),b=hash(i*2.3+salt+4),d=hash(i*3.7+salt+9);
    const phase=a*40+t*.021*(.7+d*.6);
    const x=wrap(a*w*1.3+t*k.drift*(.7+d*.6)+Math.sin(phase)*k.sway-cx*depth*(.7+.3*b),w+40)-20;
    const y=wrap(b*h*1.2-t*k.rise*(.7+a*.6)-cy*depth*.4,h+40)-20;
    const pulse=k.flick?.35+.65*Math.abs(Math.sin(phase*1.9+i)):1;
    const size=(k.size[0]+(k.size[1]-k.size[0])*d)*(near?1.5:1)*2;
    c.globalAlpha=k.alpha*pulse*(near?.5:1);
    const img=stamp(k.shape,k.colors[i%k.colors.length]);
    if(k.spin){
      c.save();c.translate(x,y);c.rotate(phase*k.spin*40);c.scale(1,.35+.65*Math.abs(Math.cos(phase*1.7)));
      c.drawImage(img,-size/2,-size/2,size,size);c.restore();
    }else c.drawImage(img,x-size/2,y-size/2,size,size);
  }
}

// The slant is baked in, so the beams are plain copies while the game runs.
const beamCache:({cv:Canvas;left:number;key:string}|undefined)[]=[];
function slanted(i:number,slope:number,h:number,color:string,k:number){
  const key=slope+'/'+h+color+k,old=beamCache[i];
  if(old?.key===key)return old;
  const wide=120+hash(i)*110,tall=h*.98,lean=slope*tall,left=Math.min(0,lean);
  const cv=document.createElement('canvas');
  cv.width=Math.ceil((wide+Math.abs(lean))*k);cv.height=Math.ceil(tall*k);
  const c=cv.getContext('2d')!;
  c.setTransform(k,0,slope*k,k,-left*k,0);
  c.drawImage(stamp('shaft',color),0,0,wide,tall);
  return beamCache[i]={cv,left,key};
}

/** Behind the play surface: light, fog and everything that floats in the air. */
export function airBehind(g:GameEngine){
  if(g.inBonusRoom)return;
  const {renderer:r,camera:cam}=g,c=r.ctx,w=r.viewportW,h=r.viewportH,theme=g.level.theme;
  const look=LOOKS[theme],t=r.stillScenery?0:r.poseTime,pal=palettes[theme];
  const floor=groundRowOf(g.level)*U-cam.y;
  c.save();c.imageSmoothingEnabled=true;
  const dusk=theme==='forest'?Math.min(1,Math.max(0,((cam.x+w*.5)/cam.worldWidth-.36)/.14)):0;
  const beams=shafts[look.weather];
  if(beams&&r.quality!=='low'){
    // Texel on pixel: a plain copy, on edges this soft no step can be seen.
    const k=r.baseDeviceScale||1, grid=(v:number)=>Math.round(v*k)/k;
    for(let i=0;i<beams[0];i++){
      const x=wrap(hash(i+20)*w*1.4-cam.x*.07,w+260)-130,{cv,left}=slanted(i,(.5-pal.source)*.7,h,pal.sun,k);
      c.globalAlpha=beams[1]*(1-.6*dusk)*(.62+.38*Math.sin(t*.011+i*2.1));
      c.drawImage(cv,grid(x-70+left),grid(-30),cv.width/k,cv.height/k);
    }
    c.globalAlpha=1;
  }
  if(look.fog&&r.quality!=='low'){
    const wisp=stamp('wisp',look.fog);
    for(let i=0;i<6;i++){
      const speed=.24+.1*(i%3),x=wrap(i*233+t*(.12+.05*(i%2))-cam.x*speed,w+520)-360;
      c.globalAlpha=.85;c.drawImage(wisp,x,floor-92+(i%3)*16+Math.sin(t*.008+i)*5,360,126);
    }
  }
  const share=r.quality==='low'?.35:r.quality==='mid'?.75:1;
  let salt=0;
  for(const k of kinds[look.weather])swarm(c,k,Math.ceil(k.n*share),w,h,cam.x,cam.y,t,false,salt+=61);
  c.restore();
  if(look.weather==='stars'&&!r.stillScenery){
    // A shooting star every few seconds.
    const lap=t%420;
    if(lap<34){
      const n=Math.floor(t/420),x=w*(.25+.6*hash(n))-lap*9,y=h*(.08+.2*hash(n+3))+lap*3.2;
      c.save();c.globalAlpha=Math.sin(lap/34*Math.PI);
      const g2=c.createLinearGradient(x,y,x+72,y-26);g2.addColorStop(0,'#ffffff');g2.addColorStop(1,'#cdb8ff00');
      c.strokeStyle=g2;c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x+72,y-26);c.stroke();glint(c,x,y,7,'#ffffff');c.restore();
    }
  }
}

/** A few large, soft ones pass close to the eye. Never a veil over the figures. */
export function airInFront(g:GameEngine){
  const {renderer:r,camera:cam}=g;
  if(g.inBonusRoom||r.quality==='low'||r.stillScenery)return;
  const k=kinds[LOOKS[g.level.theme].weather][0],c=r.ctx;
  c.save();c.imageSmoothingEnabled=true;
  swarm(c,k,r.quality==='high'?5:3,r.viewportW,r.viewportH,cam.x,cam.y,r.poseTime,true,300);
  c.restore();
}

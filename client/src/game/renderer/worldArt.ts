import { paintParts } from './creatureParts';
import { vista } from './vista';
import { glint } from './scenery';
import { cabinPreview } from './cockpit';
import scene0 from '@assets/world-scene0.webp';
import scene1 from '@assets/world-scene1.webp';
import scene2 from '@assets/world-scene2.webp';
import scene3 from '@assets/world-scene3.webp';
import scene4 from '@assets/world-scene4.webp';
import scene5 from '@assets/world-scene5.webp';
import scene6 from '@assets/world-scene6.webp';
import art0 from '@assets/world-art0.webp';
import art1 from '@assets/world-art1.webp';
import art2 from '@assets/world-art2.webp';
import art3 from '@assets/world-art3.webp';
import art4 from '@assets/world-art4.webp';
import type { Camera } from '../camera';
import type { Renderer } from '../renderer';
import { TileType, type ThemeName } from '../constants';
import { LOOKS } from './look';
import { lip, ribbon, sink } from './ground';

const themes = [
  'plush','forest','cave','sky','beach','australia','volcano','ice','castle',
  'underwater','space','school','gym','trampoline','bluefield','dragon','city','vacation',
];
const scenes = [scene0,scene1,scene2,scene3,scene4,scene5,scene6];
const surfaces = [art0,art1,art2];
const creatures = [art3,art4];
const images = new Map<string,HTMLImageElement>();
function atlas(src:string) {
  if (!src || typeof Image==='undefined') return;
  let img=images.get(src);
  if (!img) {
    img=new Image();
    img.src=src;
    images.set(src,img);
  }
  return img.naturalWidth ? img : undefined;
}

// Decode the two enemy sheets alongside the other character portraits.
// The first encounter should already use its own world costume.
for (const src of creatures)atlas(src);

export function preview(theme:string) {
  if(theme==='alien')return cabinPreview;
  const i=themes.indexOf(theme);
  if (i<0) return;
  return 'url('+scenes[Math.floor(i/3)]+') center '+(i%3)*50+'% / 100% 300%';
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
function smooth(v:number) {
  const t=clamp(v);
  return t*t*(3-2*t);
}

// Reuse a single feathered strip for transitions. Avoid superimposing
// two complete scenes when the player stops on a biome boundary.
let veil: HTMLCanvasElement | undefined;
// Pan slowly across one vista. Keep a small inset so neighbouring rows
// cannot bleed into the shot when browsers downsample the texture.
export function worldBackdrop(r:Renderer,cam:Camera) {
  const id=themes.indexOf(r.currentTheme);
  if (id<0) return false;
  const {ctx:c,viewportW:w,viewportH:h}=r;
  // Decode the next scene before the first cross-fade.
  if(id===1 || id===17)atlas(scenes[6]);
  if(id===17){atlas(surfaces[0]);atlas(surfaces[2]);}
  const progress=clamp(cam.x/Math.max(1,cam.worldWidth-w));
  const stage=cam.worldWidth/3;
  const col=(cam.x+w/2)*90/stage;
  const draw=(index:number,p:number,seam=-Infinity)=>{
    const edge=seam-cam.x, feather=Math.min(100,w*.15);
    if(edge>=w+feather)return false;
    const img=atlas(scenes[Math.floor(index/3)]);
    if (!img) return false;
    const row=img.height/3;
    const paint=(ctx:CanvasRenderingContext2D)=>vista(ctx,r,cam,index,img,index%3*row+6,row-12,p);
    if(edge<=-feather) paint(c);
    else {
      const strip=veil??=document.createElement('canvas');
      const width=Math.ceil(feather*2),height=Math.ceil(h);
      if(strip.width!==width||strip.height!==height){strip.width=width;strip.height=height}
      const mask=strip.getContext('2d')!;
      const left=Math.round(edge-feather);
      mask.clearRect(0,0,width,height);
      mask.save();mask.translate(-left,0);paint(mask);mask.restore();
      const fade=mask.createLinearGradient(0,0,width,0);
      fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000');
      mask.globalCompositeOperation='destination-in';mask.fillStyle=fade;
      mask.fillRect(0,0,width,height);mask.globalCompositeOperation='source-over';
      c.drawImage(strip,left,0);
      if(left+width<w){
        c.save();c.beginPath();c.rect(left+width,0,w-left-width,h);c.clip();paint(c);c.restore();
      }
    }
    return true;
  };
  c.save();
  c.imageSmoothingEnabled=true;
  // Only the scenes that show: painting hidden ones pushes the visible one out
  // of the store of finished pictures, and every frame starts from scratch.
  const hides=(index:number,seam:number)=>seam-cam.x<=-Math.min(100,w*.15) && !!atlas(scenes[Math.floor(index/3)]);
  const last=id===17&&hides(19,2*stage), mid=last||id===17&&hides(18,stage), dusk=id===1&&hides(20,cam.worldWidth*.43);
  const ok=mid||dusk||draw(id,id===17?(col-10)/86:progress);
  if (ok) {
    if (id===1) draw(20,progress,cam.worldWidth*.43);
    if (id===17) {
      if(!last)draw(18,(col-94)/90,stage);
      draw(19,(col-184)/77,2*stage);
    }
    c.globalAlpha=1;
    if (id===16) {
      c.fillStyle='rgba(22,16,87,'+(.45*smooth((progress-.46)/.42))+')';
      c.fillRect(0,0,w,h);
    }
  }
  c.restore();
  return ok;
}

export function worldGround(theme:string) {
  const i=themes.indexOf(theme);
  const ground=i>=0 && atlas(surfaces[Math.floor(i/6)]);
  if(i===17&&!atlas(surfaces[0]))return false;
  return ground;
}
export function bankTile(t:TileType) {
  return t===TileType.GROUND || t===TileType.GROUND_TOP || t===TileType.MOSS_GROUND ||
    t===TileType.ICE || t===TileType.ICE_TOP || t===TileType.SPACE_TOP || t===TileType.SPACE_METAL ||
    t===TileType.CASTLE_TOP || t===TileType.CASTLE_STONE;
}

// In world space, fill a contiguous run down from the physical surface.
// Adjacent repeats meet at the same texel, including over curved hills.
export function paintBank(c:CanvasRenderingContext2D,cam:Camera,theme:string,
  left:number,right:number,bottom:number,surface:(x:number)=>number,viewA=left,viewB=right) {
  const index=themes.indexOf(theme);
  if (index<0 || !worldGround(theme)) return false;
  c.save();
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  const lay=(id:number,from:number,to:number)=>{
    const img=atlas(surfaces[Math.floor(id/6)]);
    if(!img||to<=from||to<viewA||from>viewB)return;
    const row=img.height/6;
    ribbon(c,cam,img,0,id%6*row+6,img.width,row-12,512,104,'#181529',from,to,bottom,surface,Math.max(from,viewA),Math.min(to,viewB));
  };
  if(index!==17)lay(index,left,right);
  else{
    // Alpine turf, shell sand, then sunlit sandstone along the coast.
    const stage=cam.worldWidth/3,stops=[0,stage,2*stage,cam.worldWidth+64],turf=[17,4,5];
    turf.forEach((id,i)=>lay(id,Math.max(left,Math.round(stops[i])),Math.min(right,Math.round(stops[i+1]))));
    for(const [i,at] of [[1,stage],[2,2*stage]] as const)for(let k=0;k<20;k++){
      const x=Math.round(at)-160+k*8;
      if(x<left||x+8>right)continue;
      c.save();c.globalAlpha=smooth(k/19);lay(turf[i],x,x+8);c.restore();
    }
  }
  sink(c,cam,left,right,bottom,'#181529',36);
  c.restore();
  return true;
}

const bounds=[
  [46,57,338,329],[417,50,393,330],[834,81,407,240],
  [27,451,360,349],[411,511,398,252],[847,468,390,317],
  [35,865,329,359],[410,848,392,376],[835,877,402,332],
  [28,48,357,322],[433,34,367,350],[888,15,343,373],
  [51,455,314,352],[471,425,308,384],[878,429,350,378],
  [12,844,382,360],[423,894,398,302],[861,844,379,369],
];
export function worldPortrait(id:number){
  const img=atlas(creatures[Math.floor(id/9)]);
  if(!img)return;
  const [u,v,a,b]=bounds[id],k=img.width/1254;
  return {img,rect:[u*k,v*k,a*k,b*k] as [number,number,number,number],ratio:a/b};
}

const accents=['#d82d79','#11864b','#8642cc','#2997cd','#e65d35','#bf4924',
 '#e33d13','#107eb2','#8538ab','#078e95','#4236ab','#dd323d','#1257af','#ab31d7',
 '#087ddd','#178e56','#a1312b','#08968a','#5a2ec0','#a8591a'];

// Relief designs in a 24-unit circle. Bake once per theme, then only
// animate scale and specular glints on the actual pickups.
const seals=[
 'M12 19 Q1 11 6 6 Q9 4 12 8 Q15 4 18 6 Q23 11 12 19',
 'M6 17 Q3 7 19 5 Q19 21 9 18 L16 9 Z',
 'M4 10 L8 5 H16 L20 10 L12 20 Z',
 'M7 17 C2 17 2 10 7 10 C8 3 17 3 17 10 C23 10 22 17 17 17 Z',
 'M12 3 L14 10 L21 10 L15 14 L18 21 L12 17 L6 21 L9 14 L3 10 L10 10 Z',
 'M4 8 L6 5 L19 11 L17 19 L14 19 L14 13 Z',
 'M12 3 Q21 12 17 17 Q12 22 7 17 Q4 13 8 9 L10 13 Z',
 'M11 4 H13 V10 L19 6 L20 9 L14 12 L20 15 L19 18 L13 14 V20 H11 V14 L5 18 L4 15 L10 12 L4 9 L5 6 L11 10 Z',
 'M5 6 L9 10 L12 5 L15 10 L19 6 L18 17 H6 Z',
 'M4 12 Q9 4 16 10 L20 7 V17 L16 14 Q9 20 4 12',
 'M6 13 Q11 5 19 5 Q19 14 11 17 L6 18 Z',
 'M5 16 L15 5 L19 9 L9 19 L4 20 Z',
 'M6 5 H18 Q19 13 14 14 L13 17 H16 V19 H8 V17 H11 L10 14 Q5 13 6 5',
 'M13 3 L5 14 H11 L9 21 L19 9 H13 L16 3 Z',
 'M9 16 Q1 5 12 4 Q23 5 15 16 L14 19 H10 Z',
 'M5 8 L6 4 L11 9 L18 5 L16 10 Q22 17 12 19 L6 16 L9 13 Z',
 'M5 18 V10 H9 V5 H14 V12 H18 V18 Z',
 'M12 2 L14 6 L18 4 L18 8.5 L22 12 L18 15 L18 20 L14 18 L12 22 L10 18 L6 20 L6 15 L2 12 L6 8.5 L6 4 L10 6 Z',
 'M12 5 Q17 5 18.6 9.6 L22 9 Q22 12 18.8 13.6 Q17 19 12 19 Q7 19 5.4 14.6 L2 15 Q2 12 5.2 10.4 Q7 5 12 5 Z',
 'M12 12 Q18 13 16.6 18 Q12 21 7.4 18 Q6 13 12 12 Z M4 10 A2 2.6 0 1 0 8 10 A2 2.6 0 1 0 4 10 M8.6 6.6 A2 2.6 0 1 0 12 6.6 A2 2.6 0 1 0 8.6 6.6 M12.6 6.6 A2 2.6 0 1 0 16 6.6 A2 2.6 0 1 0 12.6 6.6 M16 10 A2 2.6 0 1 0 20 10 A2 2.6 0 1 0 16 10',
];
const medals=new Map<number,HTMLCanvasElement>();
export const worldId=(theme:string)=>theme==='alien'?18:theme==='jungle'?19:themes.indexOf(theme);
export function medal(id:number) {
  let cv=medals.get(id);
  if(cv) return cv;
  cv=document.createElement('canvas');
  cv.width=cv.height=96;
  const c=cv.getContext('2d')!;
  c.scale(4,4);
  const gold=c.createLinearGradient(4,2,18,22);
  for(const [j,color] of ['#fffcad','#ffad0a','#fff38c','#e47009','#fff355'].entries()) gold.addColorStop(j/4,color);
  c.beginPath();c.arc(12,12,11.4,0,Math.PI*2);
  c.fillStyle=gold;c.fill();c.strokeStyle='#863400';c.lineWidth=.85;c.stroke();
  c.beginPath();c.arc(12,12,8.5,0,Math.PI*2);
  c.fillStyle=accents[id];c.fill();c.strokeStyle='#fffdba';c.stroke();
  c.translate(2.4,2.4);c.scale(.8,.8);
  const relief=new Path2D(seals[id]);
  c.fillStyle='#ffef79';c.strokeStyle='#6b2706';c.lineWidth=1.6;c.stroke(relief);c.fill(relief);
  medals.set(id,cv);
  return cv;
}
export function worldCoin(r:Renderer,x:number,y:number,size:number,t:number) {
  const id=worldId(r.currentTheme);
  if (id<0 || id===19) return false;
  const phase=t*.055+r.jungleCoinPhase, c=r.ctx;
  const w=size*(.35+.76*Math.abs(Math.cos(phase)));
  c.save();
  c.translate(x+size/2,y+size/2+Math.sin(phase)*1.6);
  c.imageSmoothingEnabled=true;
  c.drawImage(medal(id),-w/2,-size*.55,w,size*1.1);
  c.globalAlpha*=Math.max(0,Math.cos(phase*2))**8;
  glint(c,w*.22,-size*.36,size*.37,'#ffffe6');
  c.restore();
  return true;
}

export function ledge(c:CanvasRenderingContext2D,theme:string,x:number,y:number,w:number,h:number,seed:number,breakable=false) {
  const img=worldGround(theme);
  if(!img) return false;
  const id=themes.indexOf(theme), row=img.height/6;
  c.save();
  c.imageSmoothingEnabled=true;
  const trim=Math.min(5,h*.25);
  c.fillStyle='#130d2c49';
  c.beginPath();c.roundRect(x+1.5,y+3,w,h,trim);c.fill();
  c.beginPath();c.roundRect(x,y,w,h,trim);c.clip();
  const sw=Math.min(img.width,w*2.6);
  c.drawImage(img,(seed*91)%Math.max(1,img.width-sw),row*(id%6)+6,sw,Math.min(row-12,h*3),x,y,w,h);
  const g=c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,'#fffbd9b0'); g.addColorStop(.22,'#fffacc00');g.addColorStop(.76,'#10092128');g.addColorStop(1,'#110721cd');
  c.fillStyle=g;c.fillRect(x,y,w,h);
  c.fillStyle='#100c2470';c.fillRect(x,y+h-3.4,w,3.4);
  c.lineWidth=3;c.strokeStyle=LOOKS[theme as ThemeName].line;c.stroke();
  lip(c,theme as ThemeName,x,y,w,trim);
  // No arrow: a few hairline cracks are all that gives it away.
  if (breakable) {
    const at=(u:number,v:number)=>[x+w*u,y+h*v] as const,k=seed%3*.05;
    c.lineWidth=1.4;c.lineCap='round';c.strokeStyle='#12091f9c';c.beginPath();
    c.moveTo(...at(.5+k,.08));c.lineTo(...at(.43+k,.34));c.lineTo(...at(.58,.52));c.lineTo(...at(.49,.82));
    c.moveTo(...at(.43+k,.34));c.lineTo(...at(.24,.44));c.moveTo(...at(.58,.52));c.lineTo(...at(.78-k,.62));
    c.stroke();
  }
  c.restore();
  return true;
}


const BREW={
  lava:['#ff793b','#fff484','#ff9709','#e53a0c','#741724','#ffb62b','#ffd14c','#e87432','#693126'],
  // The rubbish pits of the city glow poisonous green.
  slime:['#a8f03c','#f2ffa0','#a4e02a','#3f9a2c','#153f35','#9cf03a','#e2ff7a','#8fa848','#3c4636'],
};
// One continuous, animated surface per pit. Its crest follows the hazard line.
export function lavaPool(c:CanvasRenderingContext2D,x:number,y:number,w:number,t:number,kind:keyof typeof BREW='lava') {
  const q=BREW[kind];
  c.save();
  c.translate(x,y);
  const heat=c.createLinearGradient(0,-14,0,96);
  heat.addColorStop(0,q[0]+'00');
  heat.addColorStop(.12,q[0]+'a0');
  heat.addColorStop(.14,q[1]);
  heat.addColorStop(.2,q[2]);
  heat.addColorStop(.46,q[3]);
  heat.addColorStop(.8,q[4]);
  heat.addColorStop(1,'#181529');
  const glow=c.createRadialGradient(w/2,4,0,w/2,4,w*.74);
  glow.addColorStop(0,q[5]+'90');glow.addColorStop(1,q[5]+'00');
  c.fillStyle=glow;c.fillRect(-w*.24,-w*.74,w*1.48,w*.82);
  c.fillStyle=heat;c.fillRect(-.5,-14,w+1,110);
  c.beginPath();c.rect(0,-8,w,104);c.clip();
  c.lineWidth=2;c.strokeStyle='#fff9ad';c.beginPath();
  for(let u=0;u<=w;u+=2)c.lineTo(u,1+1.6*Math.sin(u*.21+t*.08)+.7*Math.sin(u*.33-t*.14));
  c.stroke();
  for(let j=0;j<w/5;j++){
    const u=(j*31+Math.sin(j+t*.035)*4)%w;
    const v=((j*19-t*.28)%65+65)%65;
    c.fillStyle=j%3?q[6]+'99':q[4]+'88';
    c.beginPath();c.ellipse(u,v+3,2+j%7,1+j%2,0,0,Math.PI*2);c.fill();
  }
  // Crusted basalt softens the banks below the hazard line.
  for(const side of [0,1]){
    c.save();if(side){c.translate(w,0);c.scale(-1,1)}
    for(let i=0;i<6;i++){
      const v=6+i*16,radius=Math.min(w*.14,5+i*1.3+2*Math.sin(i+side));
      const rock=c.createLinearGradient(0,v,0,v+20);
      rock.addColorStop(0,q[7]);rock.addColorStop(.24,q[8]);rock.addColorStop(1,'#231830');
      c.beginPath();c.moveTo(-1,v-3);c.lineTo(radius,v+2);c.lineTo(radius*.76,v+12);
      c.lineTo(-1,v+20);c.fillStyle=rock;c.fill();
    }
    c.restore();
  }
  c.restore();
}

// Show which pipes can be entered, even when the player is standing on the rim.
export function pipeMarker(r:Renderer,x:number,y:number,depth:number){
  const c=r.ctx;
  c.save();c.translate(x,y);
  const base=c.createLinearGradient(0,depth-7,0,depth+48);
  base.addColorStop(0,'#18152900');base.addColorStop(1,'#181529');
  c.fillStyle=base;c.fillRect(-32,depth-7,64,55);
  c.restore();
}

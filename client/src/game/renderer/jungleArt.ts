import { paintParts } from './creatureParts';
import { drawRig } from './heroRig';
import { canPaint, drawPainted } from './heroPaint';
import monkeyUrl from '@assets/plush-monkey.webp';
import pandaUrl from '@assets/plush-panda.webp';
import elephantUrl from '@assets/plush-elephant.webp';
import gymUrl from '@assets/jungle-gym.webp';
import queenUrl from '@assets/jungle-queen.webp';
import bossUrl from '@assets/jungle-boss.webp';
import papaUrl from '@assets/jungle-papa.webp';
import chefUrl from '@assets/jungle-chef.webp';
import groundUrl from '@assets/jungle-ground.webp';
import type { Renderer } from '../renderer';
import type { Camera } from '../camera';
import { TILE_SIZE } from '../constants';
import valleyUrl from '@assets/jungle-valley.webp';
import plantsUrl from '@assets/jungle-green.webp';
import heroesUrl from '@assets/jungle-heroes.webp';
import objectsUrl from '@assets/jungle-loot.webp';

// Coordinates refer to the unscaled art boards. The shipped atlases are smaller WebPs.
type Rect = [number, number, number, number];
type Ctx = CanvasRenderingContext2D;
function load(src: string) {
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.src = src;
  return img;
}
export const jungleGround = load(groundUrl);
const valley = load(valleyUrl), plants = load(plantsUrl);
const heroes = load(heroesUrl), objects = load(objectsUrl);
const foliage: Rect[] = [[12,80,610,423],[643,34,589,468],[43,549,485,675],[528,583,716,612]];
const props: Rect[] = [
  [6,11,305,271],[321,73,303,191],[649,39,267,250],[934,49,319,209],
  [37,323,257,291],[329,339,272,275],[633,330,299,293],[965,335,261,275],
  [31,678,247,240],[337,638,259,289],[626,680,312,202],[950,645,301,269],
  [13,956,284,285],[320,954,296,281],[650,966,263,263],[948,957,297,283],
];
export const enum Art {
  Boar, Pangolin, Shell, Bat, Flower, Coin, Gem, Heart, Magnet, Shield, Wings, Cape, Fire, Star, Block, Crate
}

function stamp(c: Ctx, img: HTMLImageElement, rect: Rect, x: number, y: number, w: number, h: number) {
  const scale = img.naturalWidth / (img === heroes ? 2304 : 1254);
  const [u,v,a,b] = rect;
  c.drawImage(img, u*scale, v*scale, a*scale, b*scale, x,y,w,h);
}

// Paint the mist into the panorama once. The cache uses a fixed resolution
// independent of zoom, so camera motion only samples the visible rectangle.
let mistyValley: HTMLCanvasElement | undefined;
function prepareValley(img: HTMLImageElement) {
  const cv=document.createElement('canvas');
  cv.width=img.naturalWidth;
  cv.height=img.naturalHeight;
  const c=cv.getContext('2d',{alpha:false});
  if (!c) return img;
  c.drawImage(img,0,0);
  const mist=c.createLinearGradient(0,cv.height*.22,0,cv.height);
  mist.addColorStop(0,'rgba(7,74,85,.055)');
  mist.addColorStop(.64,'rgba(63,154,139,.23)');
  mist.addColorStop(1,'rgba(12,97,96,.37)');
  c.fillStyle=mist;
  c.fillRect(0,0,cv.width,cv.height);
  mistyValley=cv;
  return cv;
}

export function jungleBackdrop(r: Renderer, camera: Camera) {
  if (!valley?.naturalWidth) return false;
  const { ctx:c, viewportW:w, viewportH:h, time:t } = r;
  const progress = camera.x / Math.max(1,camera.worldWidth-w);
  // One continuous panorama. Align both ends even after rotating the phone.
  const bh = Math.max(h * 1.07, w / 3), bw = bh * 3;
  const offset = Math.min(bh-h, Math.max(0, camera.y * .105));
  c.save();
  c.imageSmoothingEnabled = true;
  const panorama = mistyValley ?? prepareValley(valley);
  const scale=panorama.height/bh;
  c.drawImage(panorama,(bw-w)*progress*scale,offset*scale,w*scale,h*scale,0,0,w,h);
  if (plants?.naturalWidth) {
    // Separate depth planes. The occasional guardian is always behind the path.
    const bottom = r.currentGroundRow*TILE_SIZE - camera.y;
    for (let i=0; i<10; i++) {
      const x = 56 + i*491 - camera.x*.43;
      if (x < -180 || x > w+145) continue;
      const s = 97 + (i*37 % 58);
      c.globalAlpha = .72;
      if (i%3!==1) stamp(c,plants,foliage[2],x-s*.36,bottom-s+14,s*.72,s);
      c.globalAlpha = 1;
      stamp(c,plants,foliage[i%2],x-82,bottom-41,99,63);
      stamp(c,plants,foliage[1-i%2],x+6,bottom-30,84,54);
    }
    if (r.quality !== 'low') {
      for (let i=0; i<21; i++) {
        const x = -96+i*366+Math.sin(i*9)*61-camera.x*.7;
        if (x < -200 || x > w) continue;
        const s = 136 + (i*39 % 55);
        const top=-s*.34-camera.y*.09+Math.sin(t*.023+i)*2;
        // The adjacent guardian's leaves extend into the lower-left gutter.
        c.save();
        c.beginPath();
        c.rect(x,top,s,s*.51);
        c.rect(x+s*.15,top+s*.5,s*.85,s*.33);
        c.clip();
        stamp(c,plants,foliage[3],x,top,s,s*.83);
        c.restore();
      }
    }
  }
  c.restore();
  return true;
}

export function jungleForeground(r: Renderer, camera: Camera) {
  if (!plants?.naturalWidth) return;
  const {ctx:c,viewportW:w,viewportH:h,time:t} = r;
  c.save();
  c.imageSmoothingEnabled = true;
  const ground = r.currentGroundRow*TILE_SIZE - camera.y;
  c.globalAlpha = Math.min(1, Math.max(0, (ground + 130 - h)/25));
  const shift = camera.x*1.14;
  for (let i=Math.floor(shift/229)-1; i*229 < shift+w+64; i++) {
    const x = i*229-shift-34+30*Math.sin(i*43);
    const s = 85 + Math.abs((i+2)*37%63);
    // Keep the landing edge of every gap readable, including during jumps.
    const y = Math.max(h-33, ground+46);
    stamp(c,plants,foliage[Math.abs(i%2)],x,y+8*Math.sin(i+1)+Math.sin(t*.035+i)*1.3,s,s*.7);
  }
  c.restore();
}

export function jungleObject(r: Renderer, art: Art, x: number,y: number,w: number,h: number,
  facing = -1, angle = 0, c = r.ctx) {
  if (!objects?.naturalWidth) return false;
  c.save();
  c.imageSmoothingEnabled = true;
  const m=r.enemyPose;
  const puppet=art<=Art.Flower && m.active;
  if(puppet)m.apply(c,x,y,w,h);
  c.translate(x+w/2,y+h/2);
  if(puppet && art===Art.Shell)c.rotate(m.phase*facing);
  if(facing>0)c.scale(-1,1);
  if(puppet){
    const scale=objects.naturalWidth/1254;
    const [u,v,a,b]=props[art];
    paintParts(c,120+art,objects,[u*scale,v*scale,a*scale,b*scale],w,h,m);
  }else{
    if(angle)c.rotate(angle);
    stamp(c,objects,props[art],-w/2,-h/2,w,h);
  }
  c.restore();
  return true;
}

export function junglePrize(r: Renderer, art: Art, x: number,y: number,w: number,h: number, t: number) {
  if (!objects?.naturalWidth) return false;
  // Retain the distinct local currencies, collectibles and gadget variants.
  if (r.currentTheme !== 'jungle' && (art===Art.Coin ||
      r.currentTheme==='bluefield' || (art===Art.Gem && ['vacation','plush'].includes(r.currentTheme)))) return false;
  const coin = art === Art.Coin, rare = art === Art.Gem;
  const phase = t*.065 + (coin ? r.jungleCoinPhase : 0);
  const size = coin ? w*1.08 : rare ? w*1.16 : w*1.12;
  const span = coin ? size*(.32+.68*Math.abs(Math.cos(phase))) : size;
  const high = art===Art.Wings ? size*(.72+.1*Math.sin(t*.14)) : size;
  const cx = x+w/2, cy = y+h/2+Math.sin(phase)*1.65;
  const c = r.ctx;
  c.save();
  c.fillStyle = 'rgba(63,30,16,.22)';
  c.beginPath(); c.ellipse(cx,cy+2,span*.52,high*.51,0,0,Math.PI*2); c.fill();
  jungleObject(r,art,cx-span/2,cy-high/2,span,high,-1,coin?0:Math.sin(phase)*.07);
  const shimmer = Math.max(0,Math.sin(phase*.75))**6;
  if (shimmer>.05) {
    c.translate(cx+span*.28,cy-high*.32);
    c.scale(shimmer,shimmer);
    c.fillStyle = '#fffce1';
    c.beginPath(); c.moveTo(0,-6); c.lineTo(1,-1); c.lineTo(5,0); c.lineTo(1,1);
    c.lineTo(0,6); c.lineTo(-1,1); c.lineTo(-5,0); c.lineTo(-1,-1); c.fill();
  }
  c.restore();
  return true;
}

const dad=load(papaUrl);
const starForms=[load(gymUrl),load(queenUrl),load(bossUrl),load(chefUrl)];
const monkey=load(monkeyUrl),panda=load(pandaUrl),elephant=load(elephantUrl);

// A costume only changes the artwork. Never restart the gait or switch
// to a discrete frame animation on a pickup or during a special move.
export function jungleHero(r:Renderer,row:number,w:number,h:number,powered:boolean,
    star:number,fire:boolean,progress:number,dead=false) {
  if(!r.heroPose)return false;
  const suit=(star>0 || progress>0) && starForms[row]?.naturalWidth;
  const plush=!suit && r.currentTheme==='plush';
  const id=suit ? row+4 : plush ? (fire?10:powered?9:8) : row;
  const portrait=suit ? starForms[row] : plush ? (fire?elephant:powered?panda:monkey)
    : row===2 ? dad : heroes;
  if(!portrait?.naturalWidth)return false;
  const painted=canPaint(id);
  if(dead && !painted){
    r.ctx.translate(w*.5,h);r.ctx.rotate(-.9);r.ctx.translate(-w*.5,-h);
  }
  if(painted)drawPainted(r,row,id,w,h,progress,powered);
  else {
    r.heroMantle?.(r.ctx,w,h);
    drawRig(r,row,id,portrait,w,h,progress,powered,idleFace);
  }
  return true;
}

// Bake one strip along the exact collision surface when the terrain cache is built.
// Alternate the texture direction at the seams. Flat runs share one draw call.
export function paintJungleBank(c: Ctx, cam: Camera, left:number, right:number,
  floor:number, surface:(x:number)=>number) {
  if (!jungleGround?.naturalWidth) return false;
  const period = 416;
  c.save();
  c.imageSmoothingEnabled = true;
  c.fillStyle = '#281409';
  for (let x=left; x<right;) {
    const y = surface(x);
    const u = x%period;
    const mirrored = Math.floor(x/period)%2;
    let span = 1;
    while (span<period-u && x+span<right && surface(x+span)===y) span++;
    const start = mirrored ? period-u-span : u;
    const unit = jungleGround.naturalWidth/period;
    const depth = Math.ceil(floor-y);
    const top = Math.floor(y-cam.y);
    c.save();
    c.translate(x-cam.x+(mirrored ? span : 0),top);
    if (mirrored) c.scale(-1,1);
    if (depth>139) c.fillRect(0,138,span,depth-138);
    const height = Math.min(139,depth);
    c.drawImage(jungleGround,start*unit,0,span*unit,jungleGround.naturalHeight*height/139,0,0,span,height);
    if (height>112) {
      const fade=c.createLinearGradient(0,108,0,139);
      fade.addColorStop(0,'#28140900');
      fade.addColorStop(1,'#281409');
      c.fillStyle=fade;
      c.fillRect(0,108,span,height-108);
    }
    c.restore();
    x+=span;
  }
  // Fade into the deep soil below the cached strip without a horizontal seam.
  const bottom = floor-cam.y;
  const shade=c.createLinearGradient(0,bottom-40,0,bottom);
  shade.addColorStop(0,'#29140c00');
  shade.addColorStop(1,'#29140c');
  c.fillStyle=shade;
  c.fillRect(left-cam.x,bottom-40,right-left,40);
  c.restore();
  return true;
}

export function paintBamboo(c:Ctx, part:string) {
  const lip = part.startsWith('top'), left = part.endsWith('left');
  c.save();
  if (!left) { c.translate(32,0); c.scale(-1,1); }
  const cylinder = (top:number, high:number, colors:string[]) => {
    const g = c.createLinearGradient(0,0,32,0);
    colors.forEach((v,i)=>g.addColorStop([0,.09,.27,.54,1][i],v));
    c.fillStyle=g;
    c.fillRect(0,top,32,high);
  };
  cylinder(0,32,['#15392c','#337130','#a1bd42','#77a12d','#39682e']);
  c.fillStyle = '#18351c55';
  for(const x of [3,12,16,24,28]) c.fillRect(x,0,.7,32);
  const gold = ['#713317','#ab5a1d','#ffec93','#e4a032','#9a4f15'];
  if (lip) {
    cylinder(0,19,gold);
    c.fillStyle='#ffeab1'; c.fillRect(1,1,31,2);
    c.fillStyle='#592f15'; c.fillRect(0,17,32,3);
    c.fillStyle='#15241566'; c.fillRect(0,20,32,4);
    c.fillStyle='#63351b'; c.beginPath(); c.arc(6,10,3,0,Math.PI*2); c.fill();
    c.fillStyle='#ffe491'; c.beginPath(); c.arc(5,9,1.3,0,Math.PI*2); c.fill();
  } else {
    cylinder(26,5,['#243820','#597631','#c8d56b','#91ac42','#37562a']);
    c.fillStyle='#17291b'; c.fillRect(0,31,32,1);
  }
  c.restore();
}
export function jungleBush(c:Ctx) {
  if (!plants?.naturalWidth) return false;
  c.save();
  c.imageSmoothingEnabled=true;
  stamp(c,plants,foliage[0],0,9,32,23);
  c.restore();
  return true;
}

// Eye positions in the unscaled standing artwork, relative to each crop.
// The two eyes have different widths in the three-quarter portraits.
const faces = [
  [186,211,68,10,5,10,'#ffc386'],
  [179,206,73,10,5,10,'#ffc085'],
  [70,107,83,8,7,5,'#da9061'],
  [144,175,63,9,7,6,'#ed9c70'],
  [244,275,100,10,5,10,'#ffc386'],
  [219,249,111,10,5,10,'#ffc085'],
  null, // sunglasses
  [221,251,99,9,6,6,'#ed9c70'],
] as const;
function idleFace(c:Ctx,row:number,t:number,m:NonNullable<Renderer['heroPose']>) {
  const phase=(t+row*49)%219;
  const closed=Math.max(phase<8?Math.sin(phase*Math.PI/8):0,m.hurt,m.impact*.92,
    m.load*.65,m.push*.38,m.brake*.46,m.delight*.52);
  if(closed<.05)return;
  const [a,b,y,rx,rx2,ry,skin]=faces[row]!;
  c.save();
  c.lineCap='round';
  for(let i=0;i<2;i++){
    const x=i?b:a, width=i?rx2:rx;
    if(m.delight>.15){
      c.fillStyle='rgba(248,92,78,'+m.delight*.48+')';
      c.beginPath();c.ellipse(x-3,y+ry+5,width,4,0,0,2*Math.PI);c.fill();
    }
    c.fillStyle=skin;
    c.beginPath();c.ellipse(x,y,width*1.1,ry*1.1,0,Math.PI,2*Math.PI);
    const lid=y-ry+closed*ry*1.4;
    c.lineTo(x+width,lid);c.quadraticCurveTo(x,lid+closed*ry*.55,x-width,lid);c.fill();
    c.strokeStyle='#4b231c';c.lineWidth=row===2?2:3;
    c.beginPath();c.moveTo(x-width,lid);c.quadraticCurveTo(x,lid+closed*ry*.55,x+width,lid);c.stroke();
  }
  c.restore();
}

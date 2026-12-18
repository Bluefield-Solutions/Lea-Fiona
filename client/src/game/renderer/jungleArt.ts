import { drawRig } from './heroRig';
import monkeyUrl from '@assets/plush-monkey.webp';
import pandaUrl from '@assets/plush-panda.webp';
import gymUrl from '@assets/jungle-gym.webp';
import queenUrl from '@assets/jungle-queen.webp';
import bossUrl from '@assets/jungle-boss.webp';
import papaUrl from '@assets/jungle-papa.webp';
import chefUrl from '@assets/jungle-chef.webp';
import slidesUrl from '@assets/jungle-slides.webp';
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
// Eight cells per character, anchored to the soles. Heights in source pixels
// avoid stretching the low crouch or including pixels from adjacent poses.
const poseHeights = [
  [295,286,290,271,280,288,275,211],
  [290,275,283,264,279,289,267,204],
  [302,297,290,296,294,290,286,206],
  [302,292,289,287,294,286,288,207],
];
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
  c.translate(x+w/2,y+h/2);
  if (facing>0) c.scale(-1,1);
  if (angle) c.rotate(angle);
  stamp(c,objects,props[art],-w/2,-h/2,w,h);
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

const chef = load(chefUrl), slides = load(slidesUrl);
const cooking: Rect[] = [
  [129,3,197,402],[472,8,301,383],[946,6,199,397],
  [72,428,320,359],[526,420,220,402],[932,417,218,405],
  [70,836,307,406],[510,883,266,323],[856,862,346,331],
];
const seated: Rect[] = [[31,94,556,441],[656,106,533,433],[45,638,557,555],[641,684,563,509]];
const normalDad = { img: load(papaUrl), poses: [
  [163,11,143,395],[491,21,268,378],[919,10,204,395],
  [64,442,306,357],[518,427,195,402],[926,424,217,378],
  [49,841,338,395],[506,892,262,325],[866,888,334,328],
] as Rect[] };
// Row order matches the character sheet. Pose 8 is the downhill slide.
const starForms: {img: HTMLImageElement | null, poses: Rect[]}[] = [
  {img:load(gymUrl), poses:[
    [87,12,212,397],[476,17,318,380],[913,13,232,393],
    [27,439,373,332],[483,428,248,395],[848,444,395,272],
    [45,837,316,399],[485,916,262,298],[845,915,381,292],
  ]},
  {img:load(queenUrl), poses:[
    [98,6,219,394],[476,13,274,365],[933,7,241,383],
    [55,423,314,351],[513,423,237,387],[920,419,235,362],
    [47,831,289,391],[480,884,274,318],[865,869,341,329],
  ]},
  {img:load(bossUrl), poses:[
    [120,9,184,406],[464,19,300,390],[898,18,248,396],
    [33,437,374,384],[489,427,265,405],[902,422,273,408],
    [28,838,354,399],[449,888,335,333],[852,868,373,356],
  ]},
  {img:chef, poses:cooking},
];
const monkey = { img: load(monkeyUrl), poses: [
  [76,8,262,398],[433,8,345,379],[873,8,284,392],
  [42,427,358,375],[465,422,298,408],[877,415,324,395],
  [39,845,361,396],[430,888,332,332],[855,868,366,359],
] as Rect[] };
const panda = { img: load(pandaUrl), poses: [
  [103,9,238,393],[476,10,307,379],[916,7,249,394],
  [70,430,313,372],[514,425,248,398],[908,416,300,402],
  [65,840,328,398],[471,897,306,308],[865,837,354,388],
] as Rect[] };
const gait = [1,2,3,4];

// Blend only around foot changes. Summing premultiplied colours on an
// isolated layer keeps overlapping parts (face, torso) fully opaque.
let strideLayer: Ctx | undefined;
function blendStride(c: Ctx, img: HTMLImageElement, from: Rect, to: Rect,
    center: number, dw: number, dh: number, mix: number) {
  if (!strideLayer) {
    const canvas = document.createElement('canvas');
    canvas.width = 288;
    canvas.height = 208;
    strideLayer = canvas.getContext('2d')!;
    strideLayer.scale(2, 2);
    strideLayer.translate(72, 102);
    strideLayer.globalCompositeOperation = 'lighter';
  }
  const layer = strideLayer;
  layer.clearRect(-72, -102, 144, 104);
  layer.globalAlpha = 1 - mix;
  stamp(layer, img, from, -dw * center, -dh, dw, dh);
  const nextW = dw * (from[3] / from[2]) * (to[2] / to[3]);
  layer.globalAlpha = mix;
  stamp(layer, img, to, -nextW * center, -dh, nextW, dh);
  c.drawImage(layer.canvas, -72, -102, 144, 104);
}

export function jungleHero(r: Renderer, row: number, w: number,h: number, frame:number,
    vx:number, vy:number, airborne:boolean, duck:boolean, skid:boolean, landing:number,
    slam:boolean, wall:boolean, superProgress:number, powered:boolean, dead=false, sliding=false, star=0, fire=false) {
  if (!heroes?.naturalWidth) return false;
  const toy = r.currentTheme==='plush' && !star ? (powered ? panda : monkey) : null;
  if (toy && (fire || !toy.img?.naturalWidth)) return false;
  const c = r.ctx;
  // One stride follows distance travelled. The gait and torso motion
  // therefore stay in sync during acceleration, braking and changes in slope.
  const swim=dead||duck||slam ? 0 : r.swimDepth;
  const phase = swim ? r.poseTime/8 : r.jungleStride / (powered ? 24 : 21);
  const fraction=phase-Math.floor(phase);
  const moving = !airborne && !duck && !skid && Math.abs(vx)>.45;
  const pose = swim ? gait[Math.floor(phase)%4] : duck ? 7 : dead || skid || slam || wall ? 6 : airborne ? (vy<.8?5:6)
    : moving ? gait[Math.floor(phase)%4] : 0;
  const sit = sliding && !airborne && !dead && !!slides?.naturalWidth;
  const suit = star > 0 && starForms[row].img?.naturalWidth ? starForms[row] : null;
  // Keep the illustrated costumes and special-move sequences.
  if (r.heroPose && !dead && !suit && !toy && !superProgress && (row!==2 || normalDad.img?.naturalWidth)) {
    drawRig(r,row,row===2 ? normalDad.img! : heroes,w,h,idleFace);
    return true;
  }
  const sheet = suit ?? toy ?? (row === 2 && normalDad.img?.naturalWidth ? normalDad : null);
  const img = sheet?.img ?? (sit ? slides! : heroes);
  const body = poseHeights[row][pose];
  const rect: Rect = sheet ? sheet.poses[sit ? 8 : pose] : sit ? seated[row]
    : [pose*288,row*320+315-body,288,body];
  // Pose size is independent of the smaller collision box. Use a constant
  // pixels-per-unit scale for Stephan's head, even during a powered slide.
  const growth=powered ? 1-(r.growthRemaining/16)**2 : 0;
  const standing=80+14*growth;
  const dad = sheet===normalDad || sheet===starForms[2];
  const poseH = sit ? standing*(dad ? .91 : .84)
    : duck ? standing*(dad ? .82 : .77) : Math.min(h,standing);
  const drawH = duck && r.lowCeiling ? Math.min(h,poseH) : poseH;
  const impact = airborne || sit || duck ? 0 : Math.min(1,landing/9);
  const pace = moving ? Math.min(1,Math.abs(vx)/5.5) : 0;
  const stride = pace*Math.sin(phase*Math.PI*.5);
  const lift = pace*(.5+.5*Math.sin(phase*Math.PI));
  const idle = pose===0 && !dead;
  const breath = idle ? Math.sin(r.poseTime*.045+row*.7) : 0;
  const dh = drawH*(1+breath*.017-.065*impact+.016*lift);
  const dw = drawH*rect[2]/rect[3]*(1+.04*impact-breath*.006);
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality='high';
  c.translate(w*.5+stride*.7,h-lift*2.35);
  if(swim){
    c.translate(0,-h*.46);
    c.rotate(swim*(.25+Math.min(.62,Math.abs(vx)*.18)+.05*Math.sin(phase*Math.PI)));
    c.translate(0,h*.46);
  }
  if (sit) {
    c.rotate(Math.atan(r.jungleSlope*Math.sign(vx)));
    // The heels extend below the hip in the seated pose.
    if (dad) c.translate(0,drawH*.06);
  }
  if (superProgress>0) {
    if (powered) {
      c.translate(0,-h/2);
      c.rotate(Math.PI*4*superProgress**2*(3-2*superProgress));
      c.translate(0,h/2);
    } else c.translate(0,-Math.abs(Math.sin(superProgress*Math.PI*3))*h*.23);
  }
  c.rotate(dead ? -.9 : skid ? -.14 : wall ? -.11 : airborne ? Math.min(.1,Math.max(-.09,vy*.009)) : stride*.026 + pace*.04 + breath*.009);
  // Align the torso instead of the bounding box (tail, case and hair).
  const center = sit ? .46 : sheet===monkey ? .60 : sheet===starForms[2] ? .57
    : sheet===starForms[0] && pose!==5 ? .58 : sheet ? .5 : pose===0 ? .56 : .5;
  // Lea's split leap is shorter than a standing pose. Keep her head at the same scale.
  if (suit && row === 0 && pose === 5) {
    c.translate(0,-dh*.13);
    c.scale(.75,.75);
  }
  const natural = !suit && !toy && !dead && !sit && !duck && !slam && !wall && !swim;
  if (natural && !r.stillScenery && r.quality!=='low') {
    c.save();
    c.scale(dh,dh);
    secondaryMotion(c,row,r.poseTime,pace,phase,airborne,vy);
    c.restore();
  }
  // Shorten the blend at walking speed so a slow step stays crisp.
  const blendZone = swim ? .28 : .42 * pace;
  if ((moving || swim) && !sit && !dead && !slam && !wall && fraction > 1 - blendZone) {
    const next = gait[(Math.floor(phase) + 1) % 4];
    const bodyH = poseHeights[row][next];
    const target: Rect = sheet ? sheet.poses[next] : [next*288,row*320+315-bodyH,288,bodyH];
    const t = (fraction - 1 + blendZone) / blendZone;
    blendStride(c, img, rect, target, center, dw, dh, t*t*(3-2*t));
  } else if(!suit&&(moving||swim)&&!sit&&!dead&&!slam&&!wall&&(pose===1||pose===3)){
    // Only articulate separated feet. In passing poses one shoe crosses
    // the centreline and must be drawn as part of the continuous sprite.
    const hip=.80;
    const turn = -Math.sin(fraction * Math.PI * 2 / (1 - blendZone)) * (swim ? .13 : .1);
    const [u,v,a,b]=rect;
    const middle=sheet===monkey ? .57:.5;
    const edge=-dw*center;
    const joint=(hip-1)*dh;
    for(const side of [-1,1]){
      const x0=side<0?0:middle,span=side<0?middle:1-middle;
      const pivot=edge+dw*(middle+side*.055);
      c.save();c.translate(pivot,joint);
      const swing=turn;
      c.rotate(swing*(side<0 ? -.84:1));
      stamp(c,img,[u+a*x0,v+b*(hip-.026),a*span,b*(1.026-hip)],
        edge+x0*dw-pivot,-.026*dh,dw*span,dh*(1.026-hip));
      c.restore();
    }
    stamp(c,img,[u,v,a,b*hip],edge,-dh,dw,dh*hip);
  }else {
    if((moving||swim)&&(pose===2||pose===4)) c.rotate(Math.sin(fraction*Math.PI*2)*.018);
    stamp(c,img,rect,-dw*center,-dh,dw,dh);
    if (natural && idle && !r.stillScenery && (row!==2 || dad)) {
      c.save();
      c.translate(-dw*center,-dh);
      c.scale(dw/rect[2],dh/rect[3]);
      idleFace(c,row,r.poseTime);
      c.restore();
    }
  }
  c.restore();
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
] as const;
function idleFace(c:Ctx,row:number,t:number) {
  const phase=(t+row*49)%219;
  if(phase>8)return;
  const [a,b,y,rx,rx2,ry,skin]=faces[row];
  const closed=Math.sin(phase*Math.PI/8);
  c.save();
  c.lineCap='round';
  for(let i=0;i<2;i++){
    const x=i?b:a, width=i?rx2:rx;
    c.fillStyle=skin;
    c.beginPath();c.ellipse(x,y,width*1.1,ry*1.1,0,Math.PI,2*Math.PI);
    const lid=y-ry+closed*ry*1.4;
    c.lineTo(x+width,lid);c.quadraticCurveTo(x,lid+closed*ry*.55,x-width,lid);c.fill();
    c.strokeStyle='#4b231c';c.lineWidth=row===2?2:3;
    c.beginPath();c.moveTo(x-width,lid);c.quadraticCurveTo(x,lid+closed*ry*.55,x+width,lid);c.stroke();
  }
  c.restore();
}

// Loose locks and trailing fabric pivot behind the shoulder. The wind follows
// the stride, with a delayed tip so the cloth settles after a landing.
function secondaryMotion(c:Ctx,row:number,t:number,pace:number,phase:number,air:boolean,vy:number) {
  const breeze=Math.sin(t*.046+row)*.11;
  const pull=Math.min(1,pace+(air ? .46 : 0));
  const tail=Math.sin(phase*Math.PI*.5-.8)*pull*.18+Math.sin(t*.073)*.14;
  c.save();
  c.translate(-.09,-(row===2 ? .54 : .64));
  c.rotate(breeze+pull*.78+Math.max(-.12,Math.min(.22,vy*.025)));
  if(row!==2){
    c.fillStyle=['#773112','#803817','','#271719'][row];
    c.beginPath();c.moveTo(.04,0);
    c.bezierCurveTo(-.12,-.07,-.19,.06,-.12,.135);
    c.quadraticCurveTo(-.06,.20,-.16+tail*.06,.235);
    c.bezierCurveTo(-.01,.22,-.11,.12,.02,.1);c.fill();
    c.strokeStyle=row===3?'#6a413b':'#db8036';c.lineWidth=.009;
    c.beginPath();c.moveTo(-.06,.01);c.bezierCurveTo(-.20,.06,-.04,.15,-.12,.205);c.stroke();
  }
  c.translate(0,row===2 ? .04 : .15);
  c.rotate(tail);
  c.fillStyle=['#e1ba90','#bd285a','#274c72','#bb4331'][row];
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-.066,.093,-.126,.165);
  c.lineTo(-.036,.19);c.lineTo(.055,.014);c.fill();
  c.strokeStyle=['#fff0c2','#ff7a91','#6e9dbd','#ff8e69'][row];c.lineWidth=.01;
  c.beginPath();c.moveTo(-.116,.156);c.lineTo(-.044,.176);c.stroke();
  c.restore();
}

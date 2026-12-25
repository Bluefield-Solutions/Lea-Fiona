import type { Journey } from '../journey';
import treasureUrl from '@assets/jungle-cave.webp';
import poolSrc from '@assets/jungle-pool.webp';
import src from '@assets/jungle-cliffs.webp';
import { jungleCliffs } from '../levels/jungle';
import { TILE_SIZE as S, TileType } from '../constants';
import type { Renderer } from '../renderer';
import type { roomBounds } from '../levelHelpers';
import type { Camera } from '../camera';

type Ctx = CanvasRenderingContext2D;
const sheet = typeof Image === 'undefined' ? null : new Image();
if (sheet) sheet.src = src;
const water = typeof Image === 'undefined' ? null : new Image();
if (water) water.src = poolSrc;
const rocks = [[0,490],[506,521],[1055,481]];

function draw(c:Ctx,u:number,v:number,w:number,h:number,x:number,y:number,width:number,height:number) {
  if (!sheet?.naturalWidth) return;
  const k = sheet.naturalWidth/1536;
  c.drawImage(sheet,u*k,v*k,w*k,h*k,x,y,width,height);
}

export function jungleTimber(c:Ctx,x:number,y:number,w:number,h:number) {
  if (!sheet?.naturalWidth) return false;
  c.save();
  c.imageSmoothingEnabled = true;
  draw(c,126,835,1284,184,x-2,y-2,w+4,h*1.48);
  c.restore();
  return true;
}

// The cliff bases flare beyond the collision surface. The narrow, flat moss
// crown, just below the flowers, spans the same three tiles as the landing.
export function isCliff(col:number,row:number,base:number) {
  return row < base && sheet?.naturalWidth && jungleCliffs.some(
    a => col>=a.col && col<a.col+3 && row>=base-a.rows);
}

const treasure = typeof Image === 'undefined' ? null : new Image();
if (treasure) treasure.src = treasureUrl;

function detail(c:Ctx, rect:number[], x:number,y:number,w:number,h:number) {
  if (!treasure?.naturalWidth) return false;
  const [u,v,a,b]=rect, k=treasure.naturalWidth/1536;
  c.save();
  c.imageSmoothingEnabled=true;
  c.imageSmoothingQuality='high';
  c.drawImage(treasure,u*k,v*k,a*k,b*k,x,y,w,h);
  c.restore();
  return true;
}

export function jungleBrick(c:Ctx,x:number,y:number) {
  return detail(c,[551,548,435,425],x-1,y-1,S+2,S+2);
}

export function jungleStar(c:Ctx,x:number,y:number,time:number) {
  const pulse=Math.sin(time*.095);
  const w=32+pulse*2;
  return detail(c,[1048,546,450,426],x+12-w/2,y+12-w/2+pulse*2,w,w);
}

// Both the stamp chamber and the vine chamber keep their background
// after the destructible tiles disappear. Draw each surviving cover last.
function chamber(c:Ctx,x:number,y:number,count:number,depth:number,cover:TileType[],first:number) {
  if (!treasure?.naturalWidth) return;
  const w=count*S;
  c.fillStyle='#2e190e';
  c.fillRect(x,y+3,w,depth+1);
  detail(c,[16,20,1503,470],x-19,y-2,w+38,depth+13);
  for(let i=0;i<count;i++) {
    if (cover[first+i]===TileType.BRICK) jungleBrick(c,x+i*S,y);
  }
  if (cover[first]===TileType.WOOD_PLATFORM) jungleTimber(c,x,y,w,16);
}

export function poolSurface(c:Ctx,x:number,y:number,w:number,t:number,rows=2) {
  c.save();
  c.translate(x,y);
  const low=rows*S-3;
  c.beginPath();
  for(let i=0;i<=w;i++) c.lineTo(i,1+Math.sin(i*.22+t*.095)*1.25);
  c.lineTo(w,low); c.lineTo(0,low); c.closePath();
  const g=c.createLinearGradient(0,0,0,low);
  g.addColorStop(0,'#83fff2dc'); g.addColorStop(.14,'#14c5c6a6'); g.addColorStop(.84,'#045e78ad');g.addColorStop(1,'#026e7a00');
  c.fillStyle=g; c.fill();
  c.strokeStyle='#cffff5'; c.lineWidth=1.2;
  c.beginPath();
  for(let i=1;i<w;i++) c.lineTo(i,1+Math.sin(i*.22+t*.095)*1.25);
  c.stroke(); c.restore();
}

export function pool(c:Ctx,x:number,y:number,w:number,t:number,rows=2) {
  const d=rows*S;
  c.save();
  c.translate(x,y);
  if (!water?.naturalWidth) { c.restore(); return; }
  // Bank to bank, the water line runs from 21 to 85 percent down the art.
  const height=d/.64;
  // A long lake keeps its painted banks and repeats the open middle, folded.
  const span=Math.min(w,176), iw=water.naturalWidth, ih=water.naturalHeight;
  if(w<=span)c.drawImage(water,-w*.16,-height*.215,w*1.32,height);
  else {
    const full=span*1.32,half=full*.4;
    c.drawImage(water,0,0,iw*.4,ih,-span*.16,-height*.215,half,height);
    c.drawImage(water,iw*.6,0,iw*.4,ih,w+span*.16-half,-height*.215,half,height);
    const from=half-span*.16,to=w+span*.16-half,unit=full*.2,n=Math.max(1,Math.round((to-from)/unit)|1),u=(to-from)/n;
    for(let i=0;i<n;i++){
      c.save();c.translate(from+i*u,0);if(i%2){c.translate(u,0);c.scale(-1,1);}
      c.drawImage(water,iw*.4,0,iw*.2,ih,-.3,-height*.215,u+.6,height);c.restore();
    }
  }
  for (let i=0;i<10;i++) {
    const z=(i*17+t*.24)%55;
    c.strokeStyle='#adffef99';
    c.lineWidth=.65;
    c.beginPath();
    c.arc(6+i*29%(w-12)+Math.sin(z*.18+i)*2,d-z-7,.68+i%3*.38,0,Math.PI*2);
    c.stroke();
  }
  for(let i=0;i<4;i++){
    const u=9+i*13+2*Math.cos(i+t*.05);
    c.fillStyle='rgba(232,255,255,'+(.45+.42*Math.sin(i*12+t*.07))+')';
    c.beginPath(); c.ellipse(u,2+Math.sin(u+t*.07),3,.6,0,0,Math.PI*2); c.fill();
  }
  c.restore();
}

export function jungleLandmarks(r:Renderer,cam:Camera,tiles:TileType[][],base:number,start:number,end:number,playerY:number,journey?:Journey) {
  if (!sheet?.naturalWidth) return;
  const c=r.ctx, point={x:0,y:0};
  cam.worldToScreenInto(0,base*S,point);
  const y=point.y;
  c.save(); c.imageSmoothingEnabled=true;
  // The cutaway of the hidden room must not show through the surface level.
  // Leave the room unobstructed after traversing its pipe.
  if (y+2*S < r.viewportH && playerY < (base+3)*S) {
    const shade=c.createLinearGradient(0,y+2*S,0,y+3*S);
    shade.addColorStop(0,'#29140c00');
    shade.addColorStop(1,'#29140c');
    c.fillStyle=shade;
    c.fillRect(0,y+2*S,r.viewportW,r.viewportH-y-2*S);
  }
  jungleCliffs.forEach(({col,rows},i)=>{
    if (col>end+1 || col+4<start) return;
    const x=point.x+col*S, h=rows*S;
    const [u,w]=rocks[i];
    draw(c,u,0,w,750,x-12,y-h-12,3*S+24,h+18);
  });
  for (const [col,count,depth] of [[71,3,2],[145,5,3]]) {
    const first=journey && col>=journey.start ? col+journey.length : col;
    if (first<=end+1 && first+count>=start-1) {
      chamber(c,point.x+first*S,y,count,depth*S,tiles[base],first);
    }
  }
  for(let col=Math.max(0,start-6);col<=end;col++) {
    const tile=tiles[base][col];
    const water=tile===TileType.WATER_TOP;
    if (!water) continue;
    if (tiles[base][col-1]===tile) continue;
    let n=1;
    while(tiles[base][col+n]===tile) n++;
    const x=point.x+col*S, w=n*S;
    let rows=1;while(rows<3&&tiles[base+rows]?.[col]===TileType.WATER)rows++;
    pool(c,x,y,w,r.time,rows);
  }
  c.restore();
}

export function bonusGrotto(r:Renderer,cam:Camera,room:ReturnType<typeof roomBounds>) {
  const {left,right,top,bottom,exit}=room;
  const c=r.ctx,w=right-left,h=bottom-top;
  const {x,y}=cam.worldToScreen(left,top);
  const light=r.currentTheme==='bluefield' || r.currentTheme==='ice' ? '#86eeff' : '#ffe489';
  c.save();
  // A soft glow around the whole chamber masks the grid of deep ground
  // tiles and keeps the surface entrance out of the underground view.
  const glow=c.createRadialGradient(x+w/2,y+h/2,h*.33,x+w/2,y+h/2,w*.78);
  glow.addColorStop(0,'#70513c');
  glow.addColorStop(.52,'#211926');
  glow.addColorStop(1,'#0e0a19');
  c.fillStyle=glow;
  c.fillRect(-8,-8,cam.width+16,cam.height+16);
  c.translate(x,y);
  c.beginPath();c.roundRect(0,-5,w,h+6,30);c.fillStyle='#160f23';c.fill();
  // Match the inside faces of the roots and the top of the moss to
  // the collision rectangle. The atlas also contains the rock frame.
  const sx=w/1024, sy=h/310;
  detail(c,[0,0,1536,504],-256*sx,-116*sy,1536*sx,504*sy);
  // The way out is a plain pipe with a faint shimmer. No arrow: finding out is the fun.
  const dx=exit.col*S-left,dy=exit.row*S-top;
  const shine=c.createRadialGradient(dx+S,dy,2,dx+S,dy,54+4*Math.sin(r.time*.05));
  shine.addColorStop(0,light+'50');shine.addColorStop(1,light+'00');
  c.fillStyle=shine;c.fillRect(dx-30,dy-60,2*S+60,64);
  r.drawTile(TileType.PIPE_TOP_LEFT,dx,dy,exit.col,exit.row);
  r.drawTile(TileType.PIPE_TOP_RIGHT,dx+S,dy,exit.col+1,exit.row);
  c.restore();
}

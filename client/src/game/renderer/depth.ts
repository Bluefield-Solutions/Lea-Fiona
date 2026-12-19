import type { GameEngine } from '../engine';
import { groundRowOf } from '../level';
import { TILE_SIZE as U } from '../constants';
import { glint, palettes } from './scenery';

type Palette=typeof palettes.jungle;
type Ctx=CanvasRenderingContext2D;
const tau=Math.PI*2;
const wrap=(x:number,w:number)=>x-w*Math.floor(x/w);
let last:Palette|undefined;
let layer:HTMLCanvasElement,halo:HTMLCanvasElement;
function surface(w:number,h:number){
  const cv=document.createElement('canvas');
  cv.width=w;cv.height=h;
  return cv;
}

// A tileable middle distance in the palette of the painted panorama.
// Cache the scenery at a fixed size, independent of the camera zoom.
function prepare(p:Palette){
  if(last===p)return;
  last=p;
  halo=surface(96,96);
  const a=halo.getContext('2d')!, glow=a.createRadialGradient(48,48,1,48,48,48);
  glow.addColorStop(0,'#fffadaec');glow.addColorStop(.17,p.sun+'9b');
  glow.addColorStop(.55,p.sun+'37');glow.addColorStop(1,p.sun+'00');
  a.fillStyle=glow;a.fillRect(0,0,96,96);
  layer=surface(960,144);
  const c=layer.getContext('2d')!;
  const fade=c.createLinearGradient(0,0,0,144);
  fade.addColorStop(0,p.accent);fade.addColorStop(.58,p.shade);fade.addColorStop(1,p.shade);
  for(let i=0;i<17;i++){
    const x=34+i*55, h=20+Math.sin(7.23*i)**2*57+Math.cos(i*.94)**2*53;
    c.fillStyle=fade;c.strokeStyle=p.rim+'85';c.lineWidth=1.6;
    if(p.material==='leaf'||p.material==='surf'||p.material==='thread'){
      c.fillRect(x-4,144-h,8,h);
      for(let j=0;j<4;j++){
        c.beginPath();c.ellipse(x+Math.cos(j*2.7)*12,157-h+10*j,20,13,j*.7,0,tau);
        c.fill();c.stroke();
      }
    }else if(p.material==='crystal'||p.material==='frost'){
      c.beginPath();c.moveTo(x-31,144);c.lineTo(x,144-h);c.lineTo(x+28,144);
      c.fill();c.stroke();c.fillStyle=p.rim+'67';
      c.beginPath();c.moveTo(x,144-h);c.lineTo(x+2,135);c.lineTo(x+28,144);c.fill();
    }else{
      c.beginPath();c.roundRect(x-23,144-h,46,h+8,6);c.fill();c.stroke();
      c.fillStyle=p.sun;
      for(let j=0;j<h/14;j++)c.fillRect(x-15+10*(j%3),150-h+j*12,6,5);
    }
  }
}

export function middleDistance(g:GameEngine){
  const {camera:cam,renderer:r}=g, p=palettes[g.level.theme], c=r.ctx;
  if(r.quality==='low'||g.level.theme==='alien')return;
  prepare(p);
  const floor=groundRowOf(g.level)*U-cam.y;
  const depth=cam.x*.39, h=Math.min(cam.height*.34,142);
  c.save();c.imageSmoothingEnabled=true;
  const y=Math.min(cam.height+34,floor+31+cam.y*.025);
  c.globalAlpha=.23;
  for(let x=-wrap(depth,960);x<cam.width;x+=960)c.drawImage(layer,x,y-h,960,h);
  c.restore();
}

// Suspended lights with separate near and distant attachment points.
// The same world positions also drive the rim on the moving character.
export function lightScene(g:GameEngine){
  const {renderer:r,camera:cam,player:b}=g;
  r.heroLight=0;
  if(r.quality==='low' || g.inBonusRoom)return;
  const p=palettes[g.level.theme],c=r.ctx;
  prepare(p);
  const t=r.stillScenery?0:r.poseTime;
  const power=r.stillScenery?0:.5+.5*Math.cos(tau*g.melody.beat);
  const floor=groundRowOf(g.level)*U-cam.y;
  const shift=cam.x*.78;
  c.save();c.imageSmoothingEnabled=true;
  const lit=p.material==='glow'||p.material==='crystal'||p.material==='wood';
  for(let i=Math.floor((shift-150)/540);i*540<shift+cam.width+130;i++){
    const x=i*540+74+Math.sin(i*37.6)*52+Math.sin(t*.027+i)*5;
    const sx=x-shift;
    if(sx< -140||sx>cam.width+140)continue;
    const y=floor-186-32*Math.cos(i*17)-6*Math.sin(t*.019+i);
    const energy=.66+.16*power+.1*Math.sin(i+t*.03);
    if(lit){
      c.strokeStyle=p.shade+'ac';c.lineWidth=2;c.beginPath();c.moveTo(sx-8*Math.sin(t*.027+i),-4);c.lineTo(sx,y);c.stroke();
      c.fillStyle=p.shade;c.beginPath();c.roundRect(sx-9,y-14,18,28,5);c.fill();
      c.fillStyle=p.sun;c.fillRect(sx-6,y-9,12,17);
    }
    const size=lit?120:86;
    c.globalAlpha=energy*(lit?.75:.43);
    c.drawImage(halo,sx-size,y-size,size*2,size*2);
    c.globalAlpha=energy;
    glint(c,sx,y,lit?12:6,'#fffbe6');
    c.globalAlpha=.27;
    c.drawImage(halo,sx-143,floor-35,286,64);
    c.globalAlpha=1;
    const dx=b.x+b.width*.5-cam.x-sx,dy=b.y-cam.y-y;
    const strength=Math.max(0,1-(dx*dx+dy*dy*.4)/46000);
    r.heroLight=Math.max(r.heroLight,strength*energy);
  }
  c.restore();
  r.heroLight=Math.min(1,r.heroLight+g.pursuit.cue/16+g.melody.reveal*.18);
}

export function footLight(g:GameEngine,x:number,y:number){
  const {renderer:r,player:p}=g;
  if(r.quality==='low'||!p.onGround||p.inPool||p.isDead||g.inBonusRoom)return;
  const c=r.ctx, palette=palettes[g.level.theme];
  prepare(palette);
  c.save();c.translate(x+p.width/2,y+p.height);c.rotate(Math.atan(p.slope));
  const strength=Math.max(r.heroLight,p.starTimer>0?.88:0,p.shieldCharges?.46:0);
  if(strength>.05){
    c.globalAlpha=strength*.58;c.drawImage(halo,-53,-10,106,22);
  }
  // Tight contact core under the soles, separate from the soft cast shadow.
  c.globalAlpha=.29;c.fillStyle=palette.shade;
  c.beginPath();c.ellipse(0,1,p.width*.29,2.4,0,0,tau);c.fill();
  c.restore();
}

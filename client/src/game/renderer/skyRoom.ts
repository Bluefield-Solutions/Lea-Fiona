import type { GameEngine } from '../engine';
import type { Room } from '../course/hideout';
import { holeW } from '../course/hideout';
import { TILE_SIZE as U, TileType as T, type ThemeName } from '../constants';
import { objectTile, put, size, turn } from './objects';
import { glow } from './vista';
import { glint } from './scenery';

// The rooms above the clouds. The sky of each world decides whether it is
// day, dusk or night up here.
type Hour=[top:string,middle:string,low:string,cloud:string,stars:boolean];
const day:Hour=['#2f7fe0','#7cc4ff','#e6f8ff','#ffffff',false],dusk:Hour=['#4a2470','#d8607a','#ffc890','#ffd9c4',true],
  night:Hour=['#0e1240','#2c3a92','#8a8ee0','#a9b4f4',true],rose:Hour=['#b85ac0','#ff9ec4','#fff0d8','#ffe6f2',false],
  sea:Hour=['#06466e','#12909c','#a8f4e4','#c8fff4',false];
const hours:Partial<Record<ThemeName,Hour>>={australia:dusk,volcano:dusk,dragon:dusk,city:night,castle:night,forest:night,cave:night,space:night,alien:night,ice:night,plush:rose,vacation:rose,gym:rose,underwater:sea};
let tint='',cloud:HTMLCanvasElement|undefined;
/** One soft bank of cloud, tinted once per world. */
function bank(color:string){
  if(cloud&&tint===color)return cloud;
  const [w,h]=size('puff'),cv=document.createElement('canvas');cv.width=w*4;cv.height=h*4;
  const c=cv.getContext('2d')!;c.scale(4,4);put(c,'puff',0,0);
  c.globalCompositeOperation='multiply';c.fillStyle=color;c.fillRect(0,0,w,h);
  c.globalCompositeOperation='destination-in';put(c,'puff',0,0);
  cloud=cv;tint=color;return cv;
}
export function skyRoom(g:GameEngine,room:Room){
  const r=g.renderer,c=r.ctx,cam=g.camera,h=room.sky!,t=r.stillScenery?0:r.poseTime;
  const [top,middle,low,color,stars]=hours[g.level.theme]??day,puff=bank(color),[pw,ph]=size('puff');
  const W=cam.width,H=cam.height,L=room.left-cam.x,R=room.right-cam.x,F=room.bottom-cam.y,C=room.top-cam.y;
  c.save();c.imageSmoothingEnabled=true;
  const q=c.createLinearGradient(0,0,0,H);q.addColorStop(0,top);q.addColorStop(.55,middle);q.addColorStop(1,low);c.fillStyle=q;c.fillRect(-8,-8,W+16,H+16);
  c.globalCompositeOperation='lighter';c.globalAlpha=.6;c.drawImage(glow(stars?'#cfd8ff':'#fff2b0'),W*.62,-H*.25,H*.9,H*.9);c.globalCompositeOperation='source-over';c.globalAlpha=1;
  if(stars)for(let i=0;i<46;i++)glint(c,((i*.618)%1)*W,((i*.381)%1)*H*.7,(1.2+i%3)*(.6+.4*Math.sin(t*.05+i)),'#ffffff');
  const at=(x:number,y:number,s:number,a:number)=>{c.globalAlpha=a;c.drawImage(puff,x-pw*s/2,y-ph*s/2,pw*s,ph*s);};
  // Far banks drift slowly.
  for(let i=0;i<9;i++)at((((i*.29+t*.00012*(1+i%3))%1.3+1.3)%1.3-.15)*W,H*(.2+.62*((i*.381)%1)),2.4+i%3*.8,.2);
  // Walls and ceiling are thick cloud, softer to the outside.
  for(const [s,x] of [[-1,L],[1,R]] as const)for(let y=C-20,i=0;y<F+70;y+=30,i++)for(let k=3;k>=0;k--)at(x+s*(34+k*56)+4*Math.sin(t*.02+i+k),y+(k%2)*14,2.3+k*.35,1-k*.12);
  for(let x=L-30,i=0;x<R+50;x+=46,i++)at(x,C-30+3*Math.sin(t*.02+i),2,.94);
  // The way back: light falls through the hole in the floor.
  const hx=h.hole*U-cam.x+holeW*U/2;
  c.globalCompositeOperation='lighter';c.globalAlpha=.55;c.drawImage(glow('#fff0b0'),hx-70,F-70,140,140);c.globalCompositeOperation='source-over';
  for(let x=L-20,i=0;x<R+40;x+=34,i++){
    if(Math.abs(x-hx)<holeW*U/2+24)continue;
    for(let k=3;k>=0;k--)at(x+(k%2)*16,F+14+k*26+1.4*Math.sin(t*.03+i),1.5+k*.2,1);
  }
  for(const s of [-1,1])at(hx+s*(holeW*U/2+28),F+12,1.25,1);
  c.globalAlpha=1;
  c.save();c.translate(hx,F-22+4*Math.sin(t*.09));c.scale(1,-1);turn(c,'arrow',0,0,0,.95);c.restore();
  // Steps, springs and blocks.
  const {c:c0,r:r0}=h.at,tiles=g.level.tiles;
  for(let y=r0;y*U<room.bottom;y++)for(let x=c0;x*U<room.right;x++){
    const tile=tiles[y][x],sx=x*U-cam.x,sy=y*U-cam.y;
    if(tile===T.WOOD_PLATFORM)at(sx+U/2,sy+11,1.12,1);
    else if(tile!==T.EMPTY){c.globalAlpha=1;if(!objectTile(g,tile,sx,sy,x,y))r.drawTile(tile,sx,sy,x,y);}
  }
  c.globalAlpha=1;c.restore();
}
/** A leaf now and then gives the block away. */
export function hideoutHint(g:GameEngine){
  if(g.inBonusRoom||g.renderer.stillScenery)return;
  const c=g.renderer.ctx,cam=g.camera;
  for(const h of g.level.hideouts??[]){
    if(h.open||!cam.isVisible(h.c*U-60,h.r*U-60,140,240))continue;
    for(let i=0;i<2;i++){
      const u=((g.renderer.poseTime*.0042+i*.5)%1),x=h.c*U+16+Math.sin(u*9+i*3)*12-cam.x,y=h.r*U-18+u*120-cam.y;
      c.save();c.translate(x,y);c.rotate(Math.sin(u*11+i)*.9);c.globalAlpha=Math.sin(u*Math.PI)*.9;
      c.fillStyle='#2c6a2a';c.beginPath();c.ellipse(0,0,6.4,3.2,0,0,7);c.fill();c.fillStyle='#8ada4a';c.beginPath();c.ellipse(-.6,-.6,5,2.1,0,0,7);c.fill();c.restore();
    }
  }
}

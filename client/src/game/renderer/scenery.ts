import type { Camera } from '../camera';
import type { ThemeName } from '../constants';
import type { Renderer } from '../renderer';

type Ctx = CanvasRenderingContext2D;
type Material = 'leaf'|'frost'|'crystal'|'surf'|'glow'|'thread'|'wood';
type Detail = 'butterfly'|'firefly'|'flake'|'bird'|'spark'|'bubble'|'petal'|'orbit'|'dust';
type Palette = {
  sun:string; rim:string; shade:string; accent:string;
  material:Material; detail:Detail; source:number;
};
const scene = (sun:string,rim:string,shade:string,accent:string,material:Material,detail:Detail,source:number):Palette =>
  ({sun,rim,shade,accent,material,detail,source});

// The source is a fraction of the panorama width. Match its painted key light.
export const palettes:Record<ThemeName,Palette> = {
  jungle: scene('#ffe995','#d7fa66','#073e37','#43ecff','leaf','butterfly',.65),
  plush: scene('#ffd7b1','#fff0ad','#733259','#ff80ba','thread','petal',.83),
  forest: scene('#fff4ab','#b4f87c','#0a3440','#ffe884','leaf','firefly',.38),
  cave: scene('#c7a6ff','#c6efff','#21154f','#66eeff','crystal','spark',.62),
  sky: scene('#fff1aa','#ffffff','#5a7ece','#fff1ad','frost','bird',.78),
  beach: scene('#fff4bd','#fff1ac','#126d78','#ff9664','surf','bird',.28),
  australia: scene('#ffb364','#ffdb70','#792e34','#ff8645','leaf','bird',.28),
  volcano: scene('#ff7844','#ff9341','#3d1839','#ffb33f','crystal','spark',.78),
  ice: scene('#8bfff6','#d3ffff','#323684','#86faff','frost','flake',.39),
  castle: scene('#fbb668','#ffdf8d','#2d164b','#ffac43','crystal','dust',.5),
  underwater: scene('#98ffff','#67e3fb','#003869','#68f6fc','surf','bubble',.46),
  space: scene('#ad8aff','#e9c2ff','#241357','#93eaff','crystal','orbit',.25),
  school: scene('#ffedac','#ffe6ab','#693f43','#ffe89c','wood','dust',.29),
  gym: scene('#ffd694','#ffe6ad','#754444','#ffc770','wood','dust',.67),
  trampoline: scene('#cd76ff','#94e9ff','#231553','#ff60eb','glow','orbit',.72),
  bluefield: scene('#a4edff','#b3ffea','#093c71','#54e4ff','glow','butterfly',.31),
  dragon: scene('#79f6a0','#fff597','#122441','#ffc53a','crystal','firefly',.61),
  city: scene('#ff9b83','#ffc580','#2d2046','#ffd578','glow','bird',.32),
  vacation: scene('#ffdd91','#ffefb6','#145564','#ff747b','surf','butterfly',.73),
  alien: scene('#b6a2ff','#95fff9','#33215f','#89fff8','glow','orbit',.43),
};
const wrap = (v:number, n:number) => v - n * Math.floor(v / n);
const noise = (i:number) => wrap(Math.sin(i*37.31+8.41)*417.19,1);

export function glint(c:Ctx,x:number,y:number,r:number,color:string) {
  c.fillStyle=color;
  c.beginPath(); c.moveTo(x,y-r);
  c.quadraticCurveTo(x+r*.08,y-r*.12,x+r*.8,y);
  c.quadraticCurveTo(x+r*.08,y+r*.12,x,y+r);
  c.quadraticCurveTo(x-r*.08,y+r*.12,x-r*.8,y);
  c.quadraticCurveTo(x-r*.08,y-r*.12,x,y-r); c.fill();
}


let light:HTMLCanvasElement | undefined, lightPalette:Palette | undefined;


// Flexible tufts anchored to real ground. Sparse enough to keep ledges visible.
export function wind(r:Renderer,cam:Camera,theme:ThemeName,left:number,right:number,
    floor:number,solid:(col:number)=>boolean,heightAt:(x:number)=>number|null,heroX:number,feet:number,vx:number){
  const p=palettes[theme];
  if(r.quality==='low'||(p.material!=='leaf'&&theme!=='underwater'&&theme!=='beach'&&theme!=='vacation'))return;
  const c=r.ctx, t=r.stillScenery?0:r.poseTime;
  c.save();
  for(let col=left;col<=right;col++){
    if(!solid(col)||noise(col)<.48)continue;
    const wx=col*32+8+noise(col+3)*16, x=wx-cam.x;
    const y=(heightAt(wx)??floor)-cam.y+1;
    // Sweep stems down at contact and follow with a damped rebound.
    const d=heroX-wx, trail=d*Math.sign(vx);
    const bend=r.stillScenery || Math.abs(y+cam.y-feet)>26 ? 0 :
      Math.abs(d)<20 ? (vx===0?-d*.32:Math.sign(vx)*8*(1-Math.max(0,-trail)/20)):
      trail>0 && trail<88 ? Math.sign(vx)*8*Math.cos((trail-20)*.093)*(88-trail)/68:0;
    const lean=bend+3*Math.sin(t*.042+wx*.026)+1.2*Math.sin(t*.077+wx*.056);
    for(let j=-2;j<=2;j++){
      const size=(5+noise(col*13+j)*8)*(theme==='underwater'?1.65:1);
      const root=x+j*1.7, tip=root+j*1.8+lean;
      c.fillStyle=j%2?p.shade:theme==='australia'?'#d69832':theme==='underwater'?'#169f98':'#5c972b';
      c.beginPath();c.moveTo(root-1.6,y);c.quadraticCurveTo(root,y-size*.66,tip,y-size);
      c.quadraticCurveTo(root+2,y-size*.33,root+1.6,y);c.fill();
      c.strokeStyle=p.rim+'b5';c.lineWidth=.68;c.beginPath();c.moveTo(root,y-2);c.lineTo(tip,y-size);c.stroke();
    }
  }
  c.restore();
}

export function aura(r:Renderer,x:number,y:number,width:number,height:number,star:boolean,fire:boolean,charged:boolean){
  if(!(star||fire||charged)||r.quality==='low'||r.stillScenery)return;
  const c=r.ctx,t=r.poseTime;c.save();
  for(let i=0;i<6;i++){
    const f=wrap(t*.014+i/6,1);
    const a=i*2.4+t*.047;
    c.globalAlpha=Math.sin(f*Math.PI);
    glint(c,x+width*(.5+.85*Math.cos(a)),y+height*(1-f),2+3*f,fire?'#ffcd58':star?'#fff5b2':'#a2faff');
  }
  c.restore();
}


let soap:HTMLCanvasElement|undefined;
/** The shield: a soap bubble with a bright rim and two reflections. */
export function bubble(r:Renderer,x:number,y:number,rx:number,ry:number){
  if(!soap){
    soap=document.createElement('canvas');soap.width=soap.height=256;
    const c=soap.getContext('2d')!;c.translate(128,128);
    const g=c.createRadialGradient(0,0,60,0,0,124);
    g.addColorStop(0,'#8ff6ff06');g.addColorStop(.62,'#8ff6ff20');g.addColorStop(.86,'#b6a8ff66');
    g.addColorStop(.945,'#9ffcffe0');g.addColorStop(.975,'#ffffffd8');g.addColorStop(1,'#59d8ff00');
    c.fillStyle=g;c.beginPath();c.arc(0,0,124,0,Math.PI*2);c.fill();
    c.lineCap='round';c.strokeStyle='#ffffffd8';c.lineWidth=9;
    c.beginPath();c.arc(0,0,98,-2.6,-1.95);c.stroke();c.lineWidth=6;
    c.beginPath();c.arc(0,0,98,-1.78,-1.66);c.stroke();
    c.strokeStyle='#ffffff70';c.beginPath();c.arc(0,0,102,.4,.95);c.stroke();
  }
  const c=r.ctx,t=r.stillScenery?0:r.poseTime,a=1+.025*Math.sin(t*.09);
  c.drawImage(soap,x-rx*a,y-ry*(2-a),rx*2*a,ry*2*(2-a));
}

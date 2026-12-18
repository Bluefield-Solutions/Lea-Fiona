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

// A translucent fan of light, painted once per level at reduced resolution.
function shafts(c:Ctx,p:Palette) {
  const falloff=c.createLinearGradient(0,0,0,192);
  falloff.addColorStop(0,p.sun+'90'); falloff.addColorStop(.58,p.sun+'36');
  falloff.addColorStop(1,p.sun+'00'); c.fillStyle=falloff;
  for(let i=0;i<13;i++){
    const x=12+noise(i)*96, w=1+noise(i+30)**3*15;
    c.globalAlpha=.16+noise(i-3)*.52;
    c.beginPath(); c.moveTo(x,0); c.lineTo(x+w,0);
    c.lineTo(1.7*(x+w)-42,192); c.lineTo(1.7*x-42,192); c.fill();
  }
  const halo=c.createRadialGradient(64,0,0,64,0,63);
  halo.addColorStop(0,p.sun+'bc'); halo.addColorStop(.48,p.sun+'4c'); halo.addColorStop(1,p.sun+'00');
  c.globalAlpha=1;c.fillStyle=halo;c.fillRect(0,0,128,64);
}

function lightTexture(p:Palette){
  const cv=document.createElement('canvas');
  cv.width=128;cv.height=192;
  shafts(cv.getContext('2d')!,p);
  return cv;
}
let light:HTMLCanvasElement | undefined, lightPalette:Palette | undefined;

// Distant moving details stay behind platforms and never obscure a hazard.
export function atmosphere(r:Renderer,cam:Camera,theme:ThemeName) {
  const c=r.ctx, w=r.viewportW,h=r.viewportH,p=palettes[theme];
  const t=r.stillScenery ? 0 : r.poseTime;
  const dusk=theme==='forest' ? Math.min(1,Math.max(0,((cam.x+w*.5)/cam.worldWidth-.36)/.14)) : 0;
  const source=p.source*w-cam.x*.012;
  c.save();
  c.imageSmoothingEnabled=true;
  if(r.quality!=='low'){
    if(!light || lightPalette!==p){light=lightTexture(p);lightPalette=p;}
    c.globalAlpha=.60-.38*dusk+.07*Math.sin(t*.013);
    c.translate(source+8*Math.sin(t*.007),0);
    c.transform(1,0,(.5-p.source)*.9+.034*Math.sin(t*.009),1,0,0);
    c.drawImage(light,-h*.64,-6,h*1.28,h*.98);
    c.restore();c.save();
  }
  if(p.detail==='bird'){
    const x=wrap(t*.27-cam.x*.065,w+150)-90;
    c.strokeStyle=p.shade; c.lineWidth=1.35; c.lineCap='round'; c.globalAlpha=.66;
    for(let i=0;i<5;i++){
      const xx=x+i*15, y=h*.23+Math.abs(i-2)*7+Math.sin(t*.018+i)*2;
      const flap=Math.sin(t*.1+i*3)*3;
      c.beginPath();c.moveTo(xx-5,y+flap);c.quadraticCurveTo(xx-2,y-2,xx,y+1);
      c.quadraticCurveTo(xx+2,y-2,xx+5,y+flap);c.stroke();
    }
  }
  if(theme==='beach'||theme==='vacation'||theme==='cave'||theme==='dragon'||theme==='ice'){
    // Reflected strips grow wider towards the viewer.
    const water=theme==='vacation' ? .74 : theme==='beach' ? .59 : .78;
    c.fillStyle=p.rim;
    for(let i=0;i<25;i++){
      const depth=noise(34+i), pulse=Math.sin(i*17+t*.039);
      c.globalAlpha=.13+.33*pulse*pulse;
      const x=wrap(noise(i)*w-cam.x*.06+4*pulse,w);
      c.fillRect(x,h*(water+.14*depth)+Math.sin(t*.027+i),2+depth*10,1);
    }
  }
  const count=r.quality==='low'?6:r.quality==='mid'?15:24;
  for(let i=0;i<count;i++){
    const near=i%3===0, speed=near?1.5:.65, phase=t*.018*speed+i*1.36;
    const rise=p.detail==='flake'||p.detail==='petal' ? -.27 : p.detail==='spark'||p.detail==='bubble'? .34:.084;
    const x=wrap(noise(i+1)*w-cam.x*(near? .48:.16)+Math.sin(phase)*9+t*.05*speed,w+24)-12;
    const y=wrap(noise(i+19)*h-cam.y*.11-t*rise*speed,h+24)-12;
    const pulse=.5+.5*Math.sin(phase*1.72), radius=(near?1.85:1.04)*(.65+.55*pulse);
    c.globalAlpha=.2+pulse*.54;
    if(p.detail==='bubble'){
      c.strokeStyle='#cfffff'; c.lineWidth=.8;
      c.beginPath();c.arc(x,y,radius*2,0,Math.PI*2);c.stroke();
      c.fillStyle='white';c.fillRect(x-radius,y-radius,1.5,1.5);
    }else if(p.detail==='petal'||p.detail==='flake'){
      c.fillStyle=i%2?p.rim:p.accent;
      c.beginPath();c.ellipse(x,y,radius*1.7,radius*(.4+pulse*.6),phase,0,Math.PI*2);c.fill();
    }else if(p.detail==='orbit'||p.detail==='spark'){
      glint(c,x,y,radius*1.9,i%2?p.rim:p.accent);
    }else{
      if(p.detail==='firefly'){
        c.globalAlpha*=.22;c.fillStyle=p.accent;c.beginPath();c.arc(x,y,radius*3,0,Math.PI*2);c.fill();
        c.globalAlpha=pulse;
      }
      c.fillStyle=p.sun;c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill();
    }
  }
  if(p.detail==='butterfly' && r.quality!=='low'){
    for(let i=0;i<2;i++){
      const f=t*.024+7*i;
      c.save();c.globalAlpha=.94;
      c.translate(w*.5+Math.sin(f*.29+i*3)*w*.41,h*(.42+.08*Math.sin(f)+i*.12));
      c.rotate(Math.cos(f)*.32);
      c.scale(.28+.72*Math.abs(Math.sin(t*.22+i)),1);
      c.strokeStyle=p.shade;c.lineWidth=.95;
      for(const side of [-1,1]){
        c.fillStyle=i?p.accent:p.sun;
        c.beginPath();c.ellipse(side*3,-2,2.7,5,side*.73,0,Math.PI*2);c.fill();c.stroke();
        c.beginPath();c.arc(side*2.7,2.6,2.3,0,Math.PI*2);c.fill();c.stroke();
      }
      c.restore();
    }
  }
  c.restore();
}

// Baked into the terrain strip, using its continuous surface, never bridging pits.
export function finishBank(c:Ctx,theme:ThemeName,x0:number,x1:number,yAt:(x:number)=>number) {
  const p=palettes[theme], kind=p.material;
  c.save(); c.lineJoin='round';
  for(const band of [0,1]){
    c.beginPath();
    for(let x=x0;x<=x1;x+=2){
      const y=yAt(x)+(band?1.4:5.5);
      if(x===x0)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.lineWidth=band?1.6:4;
    c.strokeStyle=band?p.rim+'91':p.shade+'39';c.stroke();
  }
  for(let x=x0+5;x<x1-6;x+=7){
    const y=yAt(x), a=noise(x);
    if(kind==='thread'){
      c.strokeStyle='#fff3cfb0';c.lineWidth=1.3;
      c.beginPath();c.moveTo(x-2,y+5);c.lineTo(x+2,y+8);c.stroke();
    }else if(kind==='glow'||kind==='wood'){
      if(a>.57){c.fillStyle=p.rim+'96';c.fillRect(x-2,y+3,5,1.3);}
    }else if(a>.55){
      c.fillStyle=p.rim+'96';
      c.beginPath();c.ellipse(x,y+3+a*8,1.2+a,1,.3,0,Math.PI*2);c.fill();
      if(kind==='crystal'||kind==='frost')glint(c,x,y+3,a*3,p.rim);
    }
  }
  c.restore();
}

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

// Near-field mineral clusters slide past below the play surface. Keep their
// tallest points clear of the player's feet and the edges of platforms.
export function foreground(r:Renderer,cam:Camera,theme:ThemeName,base:number) {
  const p=palettes[theme];
  if (r.quality==='low'||r.stillScenery||!(p.material==='crystal'||theme==='ice'))return;
  const c=r.ctx,h=r.viewportH,depth=h-(base-cam.y);
  if(depth<38)return;
  const scroll=cam.x*1.14, size=Math.min(48,depth-22);
  c.save();
  c.globalAlpha=Math.min(.92,(depth-38)/30);
  for(let n=Math.floor(scroll/248);n*248-scroll<r.viewportW+40;n++){
    const x=n*248-scroll+noise(n)*110;
    for(let i=-2;i<=2;i++){
      const len=(.48+noise(i+n)*.5)*size, width=len*.24;
      c.save();c.translate(x+i*7,h+4);c.rotate(i*.26);
      c.fillStyle=p.shade;
      c.beginPath();c.moveTo(-width,0);c.lineTo(-width,-len*.7);c.lineTo(0,-len);
      c.lineTo(width,-len*.75);c.lineTo(width,0);c.fill();
      c.fillStyle=p.accent+'75';c.beginPath();c.moveTo(0,-len);c.lineTo(width,-len*.75);
      c.lineTo(width,0);c.lineTo(0,0);c.fill();
      c.fillStyle=p.rim+'a6';c.beginPath();c.moveTo(0,-len);c.lineTo(-width,-len*.7);
      c.lineTo(0,-len*.6);c.fill();c.restore();
    }
  }
  c.restore();
}

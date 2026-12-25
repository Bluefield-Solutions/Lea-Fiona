import type { GameEngine } from '../engine';
import type { Camera } from '../camera';
import type { Renderer } from '../renderer';
import { groundRowOf } from '../level';
import { TILE_SIZE as U } from '../constants';
import depthSrc from '@assets/world-depth.webp';
import fillSrc from '@assets/world-fill.webp';
import propSrc from '@assets/world-props.webp';
import { PROPS } from './propTable';
import { HOLIDAY, LOOKS, type Look, type Piece } from './look';

type Ctx=CanvasRenderingContext2D;
type Canvas=HTMLCanvasElement;
const image=(src:string)=>{
  if(typeof Image==='undefined')return null;
  const i=new Image();i.src=src;return i;
};
const depth=image(depthSrc),fill=image(fillSrc),props=image(propSrc);
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
const wrap=(v:number,n:number)=>v-n*Math.floor(v/n);
const hash=(i:number)=>wrap(Math.sin(i*91.7+3.1)*4375.85,1);
function sheet(w:number,h:number){
  const cv=document.createElement('canvas');
  cv.width=Math.max(1,Math.round(w));cv.height=Math.max(1,Math.round(h));
  return [cv,cv.getContext('2d')!] as const;
}

// ---- The panorama in three planes --------------------------------------
type Planes={sky?:Canvas;land:Canvas;near?:Canvas};
const COLS=2,ROWS=11;
// Palm fronds and rigging in front of open sky: a gap behind them would show as
// a grey veil. These two beaches keep the haze of each plane, but move as one.
const WHOLE=new Set([4,18]);
const ready=new Map<number,Planes>();

/** The grey map holds two masks: 0 sky, 128 distance, 255 near. */
function masks(id:number){
  const w=depth!.naturalWidth/COLS,h=depth!.naturalHeight/ROWS;
  const [cv,c]=sheet(w,h);
  c.drawImage(depth!,id%COLS*w,Math.floor(id/COLS)*h,w,h,0,0,w,h);
  const map=c.getImageData(0,0,cv.width,cv.height);
  const cut=(from:number)=>{
    const [out,o]=sheet(w,h),px=o.createImageData(cv.width,cv.height);
    let any=false,all=true;
    for(let i=0;i<px.data.length;i+=4){
      const t=clamp((map.data[i]-from-26)/76),v=t*t*(3-2*t)*255;
      px.data[i+3]=v;
      if(v>10)any=true;
      if(v<245)all=false;
    }
    o.putImageData(px,0,0);
    return any&&!all?out:undefined;
  };
  return {land:cut(0),near:cut(127)};
}

function tone(c:Ctx,w:number,h:number,look:Look,plane:0|1|2){
  c.globalCompositeOperation='saturation';
  c.globalAlpha=look.calm*(plane===2?.6:1);c.fillStyle='#808080';c.fillRect(0,0,w,h);
  c.globalCompositeOperation='multiply';c.globalAlpha=1;
  c.fillStyle=look.dim;c.fillRect(0,0,w,h);
  c.globalCompositeOperation='source-over';
  // Haze gathers in the lower half, behind the path of the figures.
  const g=c.createLinearGradient(0,0,0,h),a=look.air[plane];
  g.addColorStop(0,look.haze+'00');g.addColorStop(.3,look.haze+'90');g.addColorStop(.68,look.haze);g.addColorStop(1,look.haze+'b0');
  c.globalAlpha=a;c.fillStyle=look.haze;c.fillRect(0,0,w,h);
  c.globalAlpha=a*.8;c.fillStyle=g;c.fillRect(0,0,w,h);
  c.globalAlpha=1;
}

function build(id:number,img:HTMLImageElement,top:number,sh:number,look:Look,flat:boolean):Planes{
  const w=img.naturalWidth,h=sh;
  const paint=(c:Ctx)=>c.drawImage(img,0,top,w,h,0,0,w,h);
  const m=masks(id);
  const cw=fill!.naturalWidth/COLS/2,ch=fill!.naturalHeight/ROWS;
  // The area behind a cut plane, wide enough to hide its painted edge.
  const cover=(target:Ctx,mask:Canvas,part:0|1)=>{
    const [cv,c]=sheet(w/2,h/2);
    c.imageSmoothingQuality='high';
    for(const [dx,dy] of [[0,0],[-5,0],[5,0],[0,-5],[0,5],[-4,-4],[4,-4],[-4,4],[4,4]])c.drawImage(mask,dx,dy,cv.width,cv.height);
    c.globalCompositeOperation='source-in';
    c.drawImage(fill!,(id%COLS*2+part)*cw+.5,Math.floor(id/COLS)*ch+.5,cw-1,ch-1,0,0,cv.width,cv.height);
    target.drawImage(cv,0,0,w,h);
  };
  const keep=(c:Ctx,mask:Canvas)=>{
    c.globalCompositeOperation='destination-in';c.imageSmoothingQuality='high';
    c.drawImage(mask,0,0,w,h);c.globalCompositeOperation='source-over';
  };
  const [land,l]=sheet(w,h);
  paint(l);
  if(m.near&&!flat)cover(l,m.near,1);
  tone(l,w,h,look,1);
  const out:Planes={land};
  if(m.land){
    const [sky,s]=sheet(w,h);
    paint(s);
    if(!flat)cover(s,m.land,0);
    tone(s,w,h,look,0);
    if(flat){keep(l,m.land);l.globalCompositeOperation='destination-over';l.drawImage(sky,0,0);}
    else{keep(l,m.land);out.sky=sky;}
  }
  if(m.near){
    const [near,n]=sheet(w,h);
    paint(n);tone(n,w,h,look,2);keep(n,m.near);
    if(flat){l.globalCompositeOperation='source-over';l.drawImage(near,0,0);}
    else out.near=near;
  }
  return out;
}

/** One painted scene. pan: 0 at the start of the level, 1 at the end. */
export function vista(c:Ctx,r:Renderer,cam:Camera,id:number,img:HTMLImageElement,top:number,sh:number,pan:number){
  const {viewportW:w,viewportH:h}=r;
  const look=LOOKS[r.currentTheme as keyof typeof LOOKS],flat=r.quality==='low'||WHOLE.has(id);
  const lift=clamp(cam.y*.002);
  let p:Planes|undefined;
  if(depth?.naturalWidth&&fill?.naturalWidth){
    const key=id*2+(flat?1:0);
    p=ready.get(key);
    if(!p){
      // Two scenes at most: the present one and the next one of a cross-fade.
      while(ready.size>1)ready.delete(ready.keys().next().value!);
      p=build(id,img,top,sh,look,flat);ready.set(key,p);
    }
  }
  const ratio=img.naturalWidth/sh;
  const speeds:[number,number,number][]=[[1,.92,.7],[1.012,1,1],[1.035,1,1.4]];
  const place=([zoom,speed,rise]:readonly [number,number,number])=>{
    const dh=Math.max(h*1.07,w/ratio)*zoom,dw=dh*ratio;
    // Every plane travels its own distance over the level, so they part slowly.
    const spot:[number,number,number,number]=[-(dw-w)*(.5+(clamp(pan)-.5)*speed),-(dh-h)*(.35+.65*clamp(lift*rise)),dw,dh];
    return spot;
  };
  if(!p){const [x,y,a,b]=place([1,1,1]);c.drawImage(img,0,top,img.naturalWidth,sh,x,y,a,b);return;}
  // The planes creep along nearly together. One finished picture, a little
  // wider than the view, glides with the land. When the planes have parted by
  // half a pixel, the next one is painted behind it, one plane per frame, so
  // that no single frame carries the whole work.
  const k=r.baseDeviceScale||1,at=speeds.map(place),planes=[p.sky,p.land,p.near];
  const mx=18,my=8,W=Math.ceil((w+2*mx)*k),H=Math.ceil((h+2*my)*k);
  let shot=shots.find(q=>q.planes===p);
  if(!shot){
    if(shots.length>1)shots.shift();
    shots.push(shot={planes:p,now:page(),next:page(),step:-1});
  }
  const begin=(q:Page)=>{
    if(q.cv.width!==W||q.cv.height!==H){q.cv.width=W;q.cv.height=H;}
    q.k=k;q.at=at;
    q.c.setTransform(k,0,0,k,mx*k,my*k);q.c.imageSmoothingEnabled=true;
  };
  const paint=(q:Page,i:number)=>{
    if(i<3){const cv=planes[i];if(cv)q.c.drawImage(cv,...q.at[i]);return;}
    // A quiet frame: the corners of the panorama fall off, the play surface keeps its colour.
    const g=q.c.createRadialGradient(w/2,h*.5,h*.5,w/2,h*.5,w*.66);
    g.addColorStop(0,look.line+'00');g.addColorStop(.55,look.line+'00');g.addColorStop(1,look.line+'5a');
    q.c.fillStyle=g;q.c.fillRect(-mx,-my,w+2*mx,h+2*my);
  };
  const fits=(q:Page)=>q.k===k&&q.cv.width===W&&q.cv.height===H&&
    Math.abs(at[1][0]-q.at[1][0])<mx-1&&Math.abs(at[1][1]-q.at[1][1])<my-1;
  if(!fits(shot.now)){
    begin(shot.now);
    for(let i=0;i<4;i++)paint(shot.now,i);
    shot.step=-1;
  }else if(shot.step>=0){
    while(shot.step<3&&!planes[shot.step])shot.step++;
    paint(shot.next,shot.step++);
    if(shot.step>3){
      if(fits(shot.next))[shot.now,shot.next]=[shot.next,shot.now];
      shot.step=-1;
    }
  }else{
    const old=shot.now.at,dx=at[1][0]-old[1][0],dy=at[1][1]-old[1][1];
    const far=Math.abs(dx)>mx*.6||Math.abs(dy)>my*.6;
    if(far||at.some((v,i)=>planes[i]&&(Math.abs(v[0]-old[i][0]-dx)*k>.5||Math.abs(v[1]-old[i][1]-dy)*k>.5))){
      begin(shot.next);shot.step=0;
    }
  }
  const q=shot.now;
  c.drawImage(q.cv,at[1][0]-q.at[1][0]-mx,at[1][1]-q.at[1][1]-my,W/k,H/k);
}
type Page={cv:Canvas;c:Ctx;at:[number,number,number,number][];k:number};
type Shot={planes:Planes;now:Page;next:Page;step:number};
// Without an alpha channel the copy to the screen needs no blending.
const page=():Page=>{const cv=document.createElement('canvas');return {cv,c:cv.getContext('2d',{alpha:false})!,at:[],k:0};};
const shots:Shot[]=[];

// ---- Set pieces: middle distance, lamps, foreground ----------------------
type Stage={theme:string;far:Canvas[];mid:Canvas[];front:Canvas[];list:Piece[];ahead:Piece[]};
let stage:Stage|undefined;
const halos=new Map<string,Canvas>();
export function glow(color:string){
  const old=halos.get(color);
  if(old)return old;
  const [cv,c]=sheet(96,96),g=c.createRadialGradient(48,48,1,48,48,48);
  g.addColorStop(0,'#fffdeaf0');g.addColorStop(.16,color+'a6');g.addColorStop(.5,color+'3c');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(0,0,96,96);
  halos.set(color,cv);return cv;
}

/** A patch of ground mist for whatever stands far behind a gap. */
const mists=new Map<string,Canvas>();
function mist(color:string){
  const old=mists.get(color);
  if(old)return old;
  const [cv,c]=sheet(96,96),g=c.createRadialGradient(48,48,4,48,48,48);
  g.addColorStop(0,color);g.addColorStop(.45,color+'c8');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(0,0,96,96);
  mists.set(color,cv);return cv;
}

function cutout(theme:string,p:Piece,look:Look,mode:'far'|'mid'|'front'){
  const [u,v,a,b]=PROPS[theme][p.n],k=props!.naturalWidth/1254;
  const wide=p.twin?Math.round(a*1.56):a, small=mode==='front'?.6:1;
  const [cv,c]=sheet(wide*small,b*small);
  c.imageSmoothingQuality='high';c.scale(small,small);
  const at=p.twin==='l'?wide-a:0;
  c.drawImage(props!,u*k,v*k,a*k,b*k,at,0,a,b);
  // Where the painting was cut off, the piece fades out softly.
  const soft=(x0:number,x1:number)=>{
    const g=c.createLinearGradient(x0,0,x1,0);g.addColorStop(0,'#000');g.addColorStop(1,'#0000');
    c.globalCompositeOperation='destination-out';c.fillStyle=g;c.fillRect(Math.min(x0,x1),0,Math.abs(x1-x0),b);
  };
  const edges=c.getImageData(0,0,cv.width,cv.height).data;
  const full=(x:number)=>{let n=0;for(let y=0;y<cv.height;y++)if(edges[(y*cv.width+x)*4+3]>150)n++;return n/cv.height>.12;};
  const cutL=full(Math.min(cv.width-1,Math.round((at+1)*small))),cutR=full(Math.min(cv.width-1,Math.round((at+a-2)*small)));
  if(cutL)soft(at,at+a*(p.twin==='l'?.2:.14));
  if(cutR)soft(at+a,at+a-a*(p.twin==='r'?.2:.14));
  if(p.twin){
    // A smaller, turned copy grows out behind the cut side.
    const s=.72,x=p.twin==='l'?0:wide-a*s;
    c.save();c.globalCompositeOperation='destination-over';
    c.translate(x+a*s,b*(1-s));c.scale(-s,s);
    c.drawImage(props!,u*k,v*k,a*k,b*k,0,0,a,b);c.restore();
    if(p.twin==='l'&&cutL)soft(x,x+a*.06);
  }
  const w=wide;
  c.globalCompositeOperation='source-atop';
  if(mode==='front'){
    c.globalAlpha=.36;c.fillStyle=look.line;c.fillRect(0,0,w,b);
  }else{
    c.globalAlpha=mode==='far'?.42:.16;c.fillStyle=look.haze;c.fillRect(0,0,w,b);
    c.globalAlpha=mode==='far'?.2:.12;c.fillStyle=look.line;c.fillRect(0,0,w,b);
  }
  c.globalAlpha=1;
  if(!p.fly&&!p.hang){
    c.globalCompositeOperation='destination-out';
    const g=c.createLinearGradient(0,b*.8,0,b);g.addColorStop(0,'#0000');g.addColorStop(1,'#000');
    c.fillStyle=g;c.fillRect(0,b*.8,w,b*.2+1);
  }
  return cv;
}

function setStage(g:GameEngine):Stage|undefined{
  const theme=g.level.theme;
  if(!props?.naturalWidth)return;
  if(stage?.theme===theme)return stage;
  const look=LOOKS[theme];
  const pieces=theme==='vacation'?HOLIDAY.flat():look.pieces;
  if(!pieces.length)return;
  const list=pieces.filter(p=>!p.front),ahead=pieces.filter(p=>p.front);
  return stage={theme,list,ahead,
    far:list.map(p=>cutout(theme,p,look,'far')),mid:list.map(p=>cutout(theme,p,look,'mid')),
    front:ahead.map(p=>cutout(theme,p,look,'front'))};
}

/** Lamps, mushrooms and embers of this world light the figures that pass them. */
export function middleGround(g:GameEngine){
  const {renderer:r,camera:cam,player:b}=g,c=r.ctx,look=LOOKS[g.level.theme];
  r.heroLight=0;
  if(g.inBonusRoom)return;
  const s=setStage(g);
  const floor=groundRowOf(g.level)*U-cam.y,w=cam.width;
  const t=r.stillScenery?0:r.poseTime;
  const beat=r.stillScenery?0:.5+.5*Math.cos(Math.PI*2*g.melody.beat);
  c.save();c.imageSmoothingEnabled=true;
  if(s){
    const holiday=g.level.theme==='vacation';
    for(const far of [true,false]){
      if(far&&r.quality==='low')continue;
      const speed=far?.3:.58,gap=look.gap*(far?.72:1),shift=cam.x*speed,set=far?s.far:s.mid;
      for(let i=Math.floor((shift-320)/gap);i*gap<shift+w+60;i++){
        const jitter=hash(i*3+(far?50:0));
        let k=wrap(i*(s.list.length>2?2:1)+(far?1:0)+(jitter>.7?1:0),s.list.length);
        if(holiday){
          const at=clamp((cam.x+w/2)/cam.worldWidth*3,0,2.99),leg=Math.floor(at);
          k=leg===0?0:leg===1?1:2+wrap(i,2);
        }
        const p=s.list[k],cv=set[k];
        if(far&&(p.hang||p.lamp&&!p.fly))continue;
        const size=p.size*(far?.72:1)*(.9+.2*hash(i+9)),pw=cv.width*size,ph=cv.height*size;
        const x=i*gap+jitter*gap*.34-shift;
        if(x+pw<-150||x>w+150)continue;
        const sway=p.fly?Math.sin(t*.011+i*2)*7:0;
        const y=p.fly?cam.height*p.fly-ph*.5+sway-(cam.y*.05):p.hang?-6-cam.y*.12:floor+ph*.16-ph+(far?-7:0);
        if(p.hang){
          c.strokeStyle=look.line;c.lineWidth=2;c.globalAlpha=.8;
          c.beginPath();c.moveTo(x+pw/2,-8);c.lineTo(x+pw/2,y+4);c.stroke();c.globalAlpha=1;
        }
        const flip=!p.twin&&hash(i+4)>.5;
        c.save();c.translate(x+(flip?pw:0),y);if(flip)c.scale(-1,1);
        c.drawImage(cv,0,0,pw,ph);c.restore();
        if(!p.fly&&!p.hang){
          c.globalAlpha=far?.6:.8;
          c.drawImage(mist(look.haze),x-pw*.25,floor-ph*.05-16,pw*1.5,Math.max(64,ph*.4));c.globalAlpha=1;
        }
        if(!p.lamp||far)continue;
        const [lx,ly,lr]=p.lamp,gx=x+pw*(flip?1-lx:lx),gy=y+ph*ly;
        const energy=.7+.14*beat+.1*Math.sin(i*3+t*.07)+.05*Math.sin(t*.19+i);
        c.globalCompositeOperation='lighter';c.globalAlpha=energy*.62;
        const disc=glow(look.rim);
        c.drawImage(disc,gx-lr,gy-lr,lr*2,lr*2);
        c.globalAlpha=energy*.3;c.drawImage(disc,gx-lr*1.2,floor-22,lr*2.4,40);
        c.globalCompositeOperation='source-over';c.globalAlpha=1;
        const dx=b.x+b.width/2-cam.x-gx,dy=(b.y-cam.y-gy)*.7;
        r.heroLight=Math.max(r.heroLight,clamp(1-(dx*dx+dy*dy)/(lr*lr*5))*energy);
      }
    }
  }
  c.restore();
  r.heroLight=Math.min(1,.3+r.heroLight*.7+g.pursuit.cue/16+g.melody.reveal*.18);
}

/** Closest plane, out of focus, below the landing edge. */
export function closeUp(g:GameEngine){
  const {renderer:r,camera:cam}=g,c=r.ctx,s=stage;
  if(!s||s.theme!==g.level.theme||!s.front.length||r.quality==='low'||g.inBonusRoom)return;
  const h=r.viewportH,ground=groundRowOf(g.level)*U-cam.y,shift=cam.x*1.22;
  const show=clamp((ground+130-h)/25);
  if(!show)return;
  c.save();c.imageSmoothingEnabled=true;c.globalAlpha=show;
  for(let i=Math.floor((shift-420)/520);i*520<shift+r.viewportW+20;i++){
    const k=wrap(i,s.front.length),cv=s.front[k],p=s.ahead[k];
    const pw=cv.width/.6*p.size,ph=cv.height/.6*p.size;
    // Never above the soles: the edge of each gap stays free.
    const y=Math.max(h-ph*.62,ground+44);
    c.drawImage(cv,i*520+hash(i)*170-shift,y,pw,ph);
  }
  c.restore();
}

/** Soft contact of the soles and the light that falls around them. */
export function footLight(g:GameEngine,x:number,y:number){
  const {renderer:r,player:p}=g;
  if(r.quality==='low'||!p.onGround||p.tilt||p.inPool||p.isDead||g.inBonusRoom)return;
  const c=r.ctx,look=LOOKS[g.level.theme];
  c.save();c.translate(x+p.width/2,y+p.height);c.rotate(Math.atan(p.slope));
  const strength=Math.max(r.heroLight-.3,p.starTimer>0?.88:0,p.shieldCharges?.46:0);
  if(strength>.05){c.globalAlpha=strength*.58;c.drawImage(glow(look.rim),-53,-10,106,22);}
  c.globalAlpha=.34;c.fillStyle=look.line;
  c.beginPath();c.ellipse(0,1,p.width*.29,2.4,0,0,Math.PI*2);c.fill();
  c.restore();
}

import type { GameEngine } from '../engine';
import type { Renderer } from '../renderer';
import { TILE_SIZE as U, TileType as T, type ThemeName } from '../constants';
import sheetSrc from '@assets/world-objects.webp';
import { OBJECTS, OBJECT_SCALE as S, type ObjectName } from './objectTable';
import { Art, jungleObject } from './jungleArt';
import { ledge, medal, worldId } from './worldArt';
import { LOOKS } from './look';
import { glow } from './vista';

type Ctx=CanvasRenderingContext2D;
const sheet=typeof Image==='undefined'?null:new Image();
if(sheet)sheet.src=sheetSrc;
const tau=Math.PI*2;
export const size=(n:ObjectName)=>[OBJECTS[n][2]/S,OBJECTS[n][3]/S] as const;

/** One painted object. w and h default to its natural size. */
export function put(c:Ctx,n:ObjectName,x:number,y:number,w=OBJECTS[n][2]/S,h=OBJECTS[n][3]/S){
  if(!sheet?.naturalWidth)return;
  const [u,v,a,b]=OBJECTS[n];
  c.drawImage(sheet,u,v,a,b,x,y,w,h);
}
/** Centred, turned and scaled. */
export function turn(c:Ctx,n:ObjectName,x:number,y:number,angle=0,scale=1){
  const [w,h]=size(n);
  c.save();c.translate(x,y);if(angle)c.rotate(angle);put(c,n,-w*scale/2,-h*scale/2,w*scale,h*scale);c.restore();
}
/** A piece that repeats downwards: poles, ropes, gates, vines. */
export function column(c:Ctx,n:ObjectName,x:number,y:number,high:number,from=0){
  if(!sheet?.naturalWidth)return;
  const [u,v,a,b]=OBJECTS[n],tall=b/S;
  let at=((from%tall)+tall)%tall;
  for(let done=0;done<high-.01;){
    const part=Math.min(tall-at,high-done);
    c.drawImage(sheet,u,v+at*S,a,part*S,x,y+done,a/S,part+.3);
    done+=part;at=0;
  }
}

// ---- Tinted copies, painted once per world --------------------------------
const copies=new Map<string,HTMLCanvasElement>();
function tinted(key:string,n:ObjectName,color:string,more?:(c:Ctx,w:number,h:number)=>void){
  const old=copies.get(key);
  if(old||!sheet?.naturalWidth)return old;
  if(copies.size>14)copies.clear();
  const [u,v,a,b]=OBJECTS[n],cv=document.createElement('canvas');cv.width=a;cv.height=b;
  const c=cv.getContext('2d')!;
  c.drawImage(sheet,u,v,a,b,0,0,a,b);
  c.globalCompositeOperation='multiply';c.fillStyle=color;c.fillRect(0,0,a,b);
  c.globalCompositeOperation='source-over';more?.(c,a,b);
  c.globalCompositeOperation='destination-in';c.drawImage(sheet,u,v,a,b,0,0,a,b);
  copies.set(key,cv);
  return cv;
}
/** Light runs along a round pipe: bright left of the middle, dark at both sides. */
function barrel(c:Ctx,w:number,h:number){
  const g=c.createLinearGradient(w*.06,0,w*.94,0);
  for(const [at,color] of [[0,'#120a3cb8'],[.14,'#120a3c30'],[.27,'#ffffff70'],[.36,'#ffffff1c'],[.6,'#120a3c1e'],[.86,'#120a3c90'],[.94,'#120a3c66'],[1,'#120a3cb0']] as const)g.addColorStop(at,color);
  c.fillStyle=g;c.fillRect(0,0,w,h);
}
const cloths:Record<ThemeName,string>={jungle:'#ff7a2e',plush:'#ff5c9e',forest:'#e8542e',cave:'#35c8e8',sky:'#ff6a5c',beach:'#ff6a3c',
  australia:'#22a8a0',volcano:'#3aa0ff',ice:'#ff4f7a',castle:'#ffb030',underwater:'#ff7048',space:'#ff8a3a',school:'#2f86e0',gym:'#ff5a3c',
  trampoline:'#38d0f0',bluefield:'#ff7a2e',dragon:'#ff4a3a',city:'#2f8ae0',vacation:'#ff5c4a',alien:'#ff7ad0'};
const pipes:Partial<Record<ThemeName,string>>={cave:'#a98cff',sky:'#8cc4ff',beach:'#3cd8c4',australia:'#ee9650',ice:'#84c4ff',
  school:'#7cd470',gym:'#6c9cff',trampoline:'#cc80ff',bluefield:'#5aa8ff'};

/** The cloth hangs from the pole and rolls in the wind, slice by slice. */
function banner(c:Ctx,img:HTMLCanvasElement|undefined,x:number,y:number,w:number,h:number,t:number,swing:number){
  if(!img)return;
  const n=22,step=w/n,su=img.width/n;
  for(let i=0;i<n;i++){
    const u=i/n,lift=Math.sin(t*.085-u*4.4)*swing*u,tall=1+.05*Math.cos(t*.085-u*4.4)*u;
    c.drawImage(img,i*su,0,su,img.height,x+i*step,y+lift+(1-tall)*h/2,step+.5,h*tall);
  }
}
function mast(c:Ctx,x:number,y:number,high:number){
  c.fillStyle='#0d061c40';c.beginPath();c.ellipse(x,y+high,20,4,0,0,tau);c.fill();
  column(c,'pole',x-6,y,high-6);
  put(c,'foot',x-18,y+high-14.6);
}
/** Goal: a tall mast with the banner and the emblem of this world. */
export function goal(r:Renderer,x:number,y:number,high:number){
  const c=r.ctx,theme=r.currentTheme as ThemeName,t=r.stillScenery?0:r.poseTime,cx=x+4;
  c.save();c.imageSmoothingEnabled=true;
  mast(c,cx,y,high);
  const cloth=tinted('goal-'+theme,'cloth',cloths[theme],(q,w,h)=>{
    const seal=medal(worldId(theme));
    q.drawImage(seal,w*.17,h*.13,h*.74,h*.74);
  });
  banner(c,cloth,cx+3,y+7,82,50,t,6);
  c.globalCompositeOperation='lighter';c.globalAlpha=.5+.14*Math.sin(t*.06);
  c.drawImage(glow(LOOKS[theme].rim),cx-42,y-48,84,84);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  turn(c,'star',cx,y-6,Math.sin(t*.04)*.1,1.12);
  c.restore();
}
/** Checkpoint: grey and slack before, golden and waving after. */
export function checkpoint(r:Renderer,x:number,y:number,high:number,active:boolean){
  const c=r.ctx,t=r.stillScenery?0:r.poseTime,cx=x+5;
  c.save();c.imageSmoothingEnabled=true;
  if(active){
    c.globalCompositeOperation='lighter';c.globalAlpha=.42+.1*Math.sin(t*.07);
    c.drawImage(glow('#ffc84a'),cx-44,y-44,88,88);
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
  }
  mast(c,cx,y,high);
  const cloth=active?tinted('flagOn','cloth','#ffb43a',(q,w,h)=>{
    const [u,v,a,b]=OBJECTS.star;q.drawImage(sheet!,u,v,a,b,w*.18,h*.1,h*.8,h*.8);
  }):tinted('flagOff','cloth','#8794c4');
  banner(c,cloth,cx+3,y+5,46,28,active?t:t*.5,active?4.4:1.4);
  put(c,'ball',cx-9,y-11);
  c.restore();
}

export function spring(c:Ctx,x:number,y:number,w:number,h:number,squeeze:number){
  const top=y+(h-7)*squeeze*.62, foot=y+h;
  c.fillStyle='#0d061c3a';c.beginPath();c.ellipse(x+w/2,foot,w*.52,3,0,0,tau);c.fill();
  put(c,'coil',x+w/2-12,top+5,24,Math.max(3,foot-top-9));
  put(c,'base',x-1,foot-7.6);
  put(c,'pad',x-1,top-2.4);
}
export function button(c:Ctx,x:number,y:number,w:number,h:number,down:boolean){put(c,down?'switchDown':'switch',x+w/2-18,y+h-15.4);}
export function gate(c:Ctx,x:number,y:number,w:number,h:number,alpha=1){
  c.save();c.globalAlpha*=alpha;
  c.beginPath();c.rect(x-3,y-4,w+6,h+4);c.clip();
  column(c,'gate',x+w/2-18,y,h);
  put(c,'emitter',x-4,y-4,w+8,10);
  turn(c,'lock',x+w/2,y+h/2,0,.92);
  c.restore();
}
/** Dry thorns block the way until a flame clears them. */
export function thorns(r:Renderer,x:number,y:number,w:number,h:number,burn:number,sway:number){
  const c=r.ctx,t=r.stillScenery?0:r.poseTime,gone=Math.min(1,burn/18);
  c.save();c.globalAlpha*=1-gone;
  c.transform(1,0,-Math.sin(t*.04+sway)*.012,1,0,0);
  const lean=Math.sin(t*.04+sway)*.012*(y+h);
  column(c,'thorns',x+w/2-18+lean,y,h,x*.7);
  c.globalCompositeOperation='lighter';
  for(let i=0;i<3;i++){
    c.globalAlpha=(1-gone)*(.34+.22*Math.sin(t*.12+i*2+sway));
    c.drawImage(glow('#ff7a2a'),x+w/2-13+(i-1)*7+lean,y+h-16-i%2*5,26,26);
  }
  c.restore();
  if(burn)for(let i=0;i<Math.ceil(h/22);i++){
    const u=Math.min(1,Math.max(0,gone*1.6-i*.12));
    c.save();c.globalAlpha*=Math.sin(u*Math.PI);
    jungleObject(r,Art.Fire,x+w/2-15+Math.sin(i*2.4+burn*.4)*4,y+h-26-i*22-u*12,30,30);c.restore();
  }
}
export function note(r:Renderer,x:number,y:number,beat:number){
  const c=r.ctx,k=.92+beat*.07;
  c.save();c.translate(x,y);
  c.globalCompositeOperation='lighter';c.globalAlpha=.2+.16*beat;c.drawImage(glow('#ffd87a'),-30,-30,60,60);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  // Sways like something light hanging in the air, never spins.
  c.rotate((r.stillScenery?0:Math.sin(r.poseTime*.045+x*.01)*.1));
  put(c,'note',-19*k,-23*k,38*k,46*k);
  c.restore();
}
/** The same quaver in the colour of its pitch, for the concerts. */
export function tone(c:Ctx,x:number,y:number,hue:string,k=1){
  const cv=tinted('tone'+hue,'tone',hue);
  if(!cv)return;
  c.imageSmoothingEnabled=true;c.drawImage(cv,x-16*k,y-24*k,32*k,38.7*k);
}
/** Where a jump in a concert begins: gold for a short one, pink and doubled for a long one. */
export function leapMark(c:Ctx,x:number,y:number,long:boolean,hot:number){
  const up=8+7*hot,s=20;
  if(!long){put(c,'arrow',x-s/2,y-up-s,s,s*1.07);return;}
  const pink=tinted('arrowLong','arrowPale','#ff86bc');if(!pink)return;
  for(const i of [1,0])c.drawImage(pink,x-s/2,y-up-s-i*12,s,s*1.07);
}
/** Down here: pipes to enter and lids to stamp through. */
export function down(c:Ctx,x:number,y:number,s=20){c.save();c.translate(x,y);c.scale(1,-1);put(c,'arrow',-s/2,-s*.53,s,s*1.07);c.restore();}
/** A little stick at the brink of deep water, `foot` on the ground. */
export const warnSign=(c:Ctx,x:number,foot:number)=>put(c,'edge',x-9,foot-27,18,28);

/** Where the holiday trip is: Alps, South Sea or coast. */
export const skinAt=(g:GameEngine,col:number):ThemeName=>g.level.theme==='alien'?'space':
  g.level.theme==='vacation'?(['vacation','beach','australia'] as const)[Math.max(0,Math.min(2,Math.floor(col*3/g.level.width)))]:g.level.theme;

export function lift(g:GameEngine,x:number,y:number,w:number,h:number,col:number){
  const r=g.renderer,c=r.ctx;
  if(g.level.theme==='jungle')r.drawMovingPlatform(x,y,w,h);
  else ledge(c,skinAt(g,col),x,y,w,h,0);
  // Golden caps tell a moving ledge from a fixed one.
  for(const s of [0,1])put(c,'ball',x+s*w-7,y+h/2-9.5,14,19);
}

/** Paints a tile of the play layer. false: this tile has its own painter. */
export function objectTile(g:GameEngine,tile:T,x:number,y:number,col:number,row:number):boolean{
  if(!sheet?.naturalWidth)return false;
  const c=g.renderer.ctx,tiles=g.level.tiles,theme=g.level.theme;
  c.imageSmoothingEnabled=true;
  switch(tile){
    case T.LEDGE:return true;
    case T.NOTE_BLOCK:put(c,'bounce',x-2,y-2);return true;
    case T.QUESTION_BLOCK_USED:put(c,'spent',x-2,y-2);return true;
    case T.SPIKE:put(c,'spikes',x-2,y-1);return true;
    case T.DECORATION_VINE:column(c,'vine',x,y,U,row*U);return true;
    case T.SEAWEED:column(c,'weed',x,y,U,row*U);return true;
    case T.ROPE:
      // The vine of a secret room, still growing at its lower end.
      if(g.level.hideouts?.some(h=>h.c+1===col)){
        const kind=theme==='underwater'?'weed':'vine';
        column(c,kind,x+U/2-size(kind)[0]/2,y,U,row*U);return true;
      }
      column(c,'rope',x+U/2-6,y,U,row*U);
      if(tiles[row-1]?.[col]!==T.ROPE)put(c,'ball',x+U/2-8,y-6,16,16);
      if(tiles[row+1]?.[col]!==T.ROPE)put(c,'knot',x+U/2-10,y+U-12);
      return true;
    case T.DECORATION_PROP:case T.DECORATION_FLOWER:
      // The painted middle distance dresses these worlds now.
      return theme!=='jungle';
    case T.PIPE_TOP_LEFT:case T.PIPE_BODY_LEFT:{
      const top=tile===T.PIPE_TOP_LEFT,color=pipes[theme]??'#7cd470';
      const body=tinted('pipe-'+theme,'pipeBody',color,barrel);
      if(!body)return false;
      for(let v=top?12:0;v<U;){
        const part=Math.min(U-v,U);
        c.drawImage(body,0,0,body.width,part*S,x-4,y+v,72,part+.4);v+=part;
      }
      if(top){
        const band=tinted('rim-'+theme,'pipeTop',color,(q,a,b)=>{
          barrel(q,a,b);
          // The two golden rings keep their own colour.
          const [u,v]=OBJECTS.pipeTop;
          for(const [from,high] of [[0,8.4],[19,7]])q.drawImage(sheet!,u,v+from*S,a,high*S,0,from*S,a,high*S);
        });
        if(band)c.drawImage(band,x-4,y-1.4,72,26);
      }
      return true;
    }
    case T.PIPE_TOP_RIGHT:case T.PIPE_BODY_RIGHT:return true;
  }
  return false;
}

/** A rope from its hook to the hand grip. */
export function swingRope(c:Ctx,x0:number,y0:number,x1:number,y1:number,bend:number,strand:'rope'|'vine'='rope'){
  const half=size(strand)[0]/2,n=Math.max(2,Math.round(Math.hypot(x1-x0,y1-y0)/16));
  let px=x0,py=y0;
  for(let i=1;i<=n;i++){
    const u=i/n,b=4*u*(1-u)*bend,x=x0+(x1-x0)*u+b,y=y0+(y1-y0)*u;
    c.save();c.translate(px,py);c.rotate(Math.atan2(px-x,y-py));
    column(c,strand,-half,-.4,Math.hypot(x-px,y-py)+.8,(i-1)*16);c.restore();
    px=x;py=y;
  }
  put(c,'ball',x0-8,y0-8,16,16);
}

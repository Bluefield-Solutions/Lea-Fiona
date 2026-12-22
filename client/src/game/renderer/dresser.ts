import { clamp } from '../heroMotion';
import { HEROES, garmentOf, ownGarment, outfitKey, paintOf, type Dye, type DyeSlot, type Outfit } from '../outfit';
import { forms, type Form } from './heroTurn';
import maskUrl from '@assets/rig-masks.webp';
import leaUrl from '@assets/rig-lea.webp';
import gymUrl from '@assets/rig-lea-gym.webp';
import leaTable from './rig-lea';
import gymTable from './rig-lea-gym';
import fionaUrl from '@assets/rig-fiona.webp';
import fionaTable from './rig-fiona';
import queenUrl from '@assets/rig-fiona-queen.webp';
import queenTable from './rig-fiona-queen';
import stephanUrl from '@assets/rig-stephan.webp';
import stephanTable from './rig-stephan';
import bossUrl from '@assets/rig-stephan-boss.webp';
import bossTable from './rig-stephan-boss';
import vioUrl from '@assets/rig-vio.webp';
import vioTable from './rig-vio';
import chefUrl from '@assets/rig-vio-chef.webp';
import chefTable from './rig-vio-chef';

// The painted sheets, and the tailor who dyes and exchanges their clothes.
// tools/art/hero-masks.py says which pixels are cloth or hair and how light
// they are; from that every garment is painted anew in any colour.
export type Part={at:number[];x:number;y?:number;marks?:number[];turn?:number;spine?:number;waist?:number;root?:number[];flow?:number[];hang?:number[]};
export type Table=Record<string,Part>;
type Sheet=HTMLImageElement|HTMLCanvasElement;
export type Paint={unit:number;crown:number;toe:number;img:Sheet;table:Table;form:Form;
  /** Hair in the shade, for the places where no strand is painted. */
  dark:string[];
  near?:HTMLCanvasElement;far?:HTMLCanvasElement;rim?:HTMLCanvasElement;bare?:HTMLCanvasElement;cap?:HTMLCanvasElement;nape?:HTMLCanvasElement};

function load(id:number,url:string,table:Table,unit:number,crown=117,toe=7.4):Paint|null{
  if(typeof Image==='undefined')return null;
  const img=new Image();img.src=url;
  return {unit,crown,toe,img,table,form:forms[id],dark:id%4===3?['#17110f','#17110f','#1d1513']:['#7a4124','#4c2213','#8a4a26']};
}
// In the order of the masks: 0-3 everyday, 4-7 the costume of the special move.
const sheets:(Paint|null)[]=[load(0,leaUrl,leaTable,.26),load(1,fionaUrl,fionaTable,.265),load(2,stephanUrl,stephanTable,.25,125,10.2),load(3,vioUrl,vioTable,.258,122,10.6),
  load(4,gymUrl,gymTable,.247),load(5,queenUrl,queenTable,.25),load(6,bossUrl,bossTable,.25,124,10.2),load(7,chefUrl,chefTable,.255,117,10.6)];
const maskAt=[0,1,2,3,4,5,6,7].map(i=>({x:i%4*512,y:Math.floor(i/4)*264}));
let masks:HTMLImageElement|null=null;
if(typeof Image!=='undefined'){masks=new Image();masks.src=maskUrl;}

const ready=(p:Paint|null)=>!!p&&(p.img as HTMLImageElement).naturalWidth>0;
export const painted=(id:number)=>ready(sheets[id]??null);
export const wardrobeReady=()=>sheets.every(ready)&&!!masks?.naturalWidth;

type RGB=[number,number,number];
const rgb=(hex:string):RGB=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)) as RGB;
const css=(c:RGB)=>`rgb(${c.map(v=>Math.round(v)).join(',')})`;
/** The colour in light or shade. s: 0 darkest, .5 the colour itself, 1 lightest. */
export function shaded(c:RGB,s:number,out:RGB=[0,0,0]):RGB{
  if(s<.5){
    // Shade is cooler, never grey.
    const k=.22+1.56*s, cool=(1-k)*.5;
    out[0]=c[0]*k+34*cool;out[1]=c[1]*k+14*cool;out[2]=c[2]*k+48*cool;
  }else{
    const k=(s-.5)*1.05;
    out[0]=c[0]+(255-c[0])*k;out[1]=c[1]+(250-c[1])*k;out[2]=c[2]+(232-c[2])*k;
  }
  return out;
}

const soft=(d:number)=>clamp(.5-d*1.1);                // edge of a shape, one pixel wide
const heart=(x:number,y:number)=>{x=Math.abs(x);y=-y+.12;
  return x+y>1?Math.hypot(x-.25,y-.75)-.3535:Math.min(Math.hypot(x,y-1),Math.hypot(x-.5*Math.max(x+y,0),y-.5*Math.max(x+y,0)))*Math.sign(x-y);};
const star=(x:number,y:number)=>{const a=Math.atan2(x,-y), k=Math.PI/5, b=Math.abs(((a%(2*k))+3*k)%(2*k)-k), r=Math.hypot(x,y);
  // Distance to the edge that runs from a tip to the notch beside it.
  const px=r*Math.cos(b),py=r*Math.sin(b), nx=.42*Math.cos(k),ny=.42*Math.sin(k), ex=nx-1,ey=ny, l=Math.hypot(ex,ey);
  return ((px-1)*-ey+(py)*ex)/l*-1;};
const noise=(x:number,y:number)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v);};
const rainbow:RGB[]=['#ef4650','#f8923a','#f9d23c','#53bf5e','#3f8cea','#8b55d6'].map(rgb);

/** Share of the second colour at a pixel of the garment. h: its height. */
export function print(kind:string,x:number,y:number,w:number,h:number):number{
  const grid=(size:number,draw:(u:number,v:number)=>number)=>{
    const row=Math.floor(y/size), u=x/size+(row%2?.5:0);
    return soft(draw((u-Math.floor(u)-.5)*2,(y/size-row-.5)*2)*size/2);
  };
  switch(kind){
    case 'streifen':return soft(Math.abs(y%11-5.5)-2.8);
    case 'punkte':return grid(11,(u,v)=>Math.hypot(u,v)-.5);
    case 'karo':return .5*(+(Math.floor(x/8)%2===0))+.5*(+(Math.floor(y/8)%2===0));
    case 'verlauf':return clamp(y/h*1.25-.12);
    case 'herzen':return grid(15,(u,v)=>heart(u*1.3,v*1.3-.55)/1.3);
    case 'sterne':return grid(15,(u,v)=>star(u*1.45,v*1.45)/1.45);
    case 'blitze':return grid(17,(u,v)=>{
      const t=v*1.15, edge=t<-.05?-.12-t*.32:.34-t*.42, wide=t<-.05?.3:.3*(1-Math.max(0,t));
      return Math.max(Math.abs(u-edge+.18)-wide,Math.abs(t)-.85);
    });
    case 'leo':{
      const size=12,row=Math.floor(y/size),u=x/size+(row%2?.5:0),col=Math.floor(u);
      const a=noise(col,row)*.5, dx=(u-col-.5)*2+a-.25, dy=(y/size-row-.5)*2+a*.6-.15, r=Math.hypot(dx,dy*1.15);
      return soft((Math.abs(r-.5)-.17+.2*Math.max(0,Math.sin(Math.atan2(dy,dx)*2+a*12)-.55))*size/2);
    }
    default:return 0;
  }
}

const slotOf:Record<string,DyeSlot>={hair:'hair',strand:'hair',head:'hair',shirt:'top',arm:'top',leg:'bottom',hips:'bottom',skirt:'bottom',shoe:'shoes',bow:'top'};
const parts:Record<DyeSlot,string[]>={hair:['head','neck','hair','strand','fright','joy','blink','laugh'],top:['shirt','arm'],bottom:['leg','hips','skirt'],shoes:['shoe']};

function dyeSheet(c:CanvasRenderingContext2D,mask:CanvasRenderingContext2D,from:number,src:number[],at:number[],dye:Dye){
  const [w,h]=[at[2],at[3]], m=maskAt[from];
  const pic=c.getImageData(at[0],at[1],w,h), px=pic.data;
  mask.clearRect(0,0,w,h);mask.imageSmoothingQuality='high';
  mask.drawImage(masks!,m.x+src[0],m.y+src[1],src[2],src[3],0,0,w,h);
  const mk=mask.getImageData(0,0,w,h).data;
  const a=rgb(paintOf(dye.a)?.hex??'#ffffff'), plain=!dye.a;
  const b=rgb(paintOf(dye.b)?.hex??(dye.a==='weiss'?'#ec3f90':'#ffffff')), tone:RGB=[0,0,0], mixd:RGB=[0,0,0];
  const kind=dye.print??'';
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
    const k=mk[i]/255;
    if(k<.02||!px[i+3])continue;
    let s=mk[i+1]/255/Math.max(k,.35);if(k>.98)s=mk[i+1]/255;s=clamp(s);
    let share=0,second=b;
    if(kind==='regenbogen'){
      const v=clamp(y/h*.999)*5.999, n=Math.floor(v), f=clamp((v-n-.7)/.3);
      const p=rainbow[n],q=rainbow[Math.min(5,n+1)];
      second=[0,1,2].map(j=>p[j]+(q[j]-p[j])*f) as RGB;share=1;
    }else if(kind==='glitzer'){
      const g=noise(Math.floor(x/1.6),Math.floor(y/1.6));
      s=clamp(s+(g>.93?.5:g>.8?.22:g<.12?-.12:0));share=g>.93?.6:0;
    }else if(kind)share=print(kind,x,y,w,h);
    if(plain&&!share)continue;
    if(plain){
      shaded(second,s,tone);
      for(let j=0;j<3;j++)px[i+j]+=(tone[j]-px[i+j])*share*k;
    }else{
      for(let j=0;j<3;j++)mixd[j]=a[j]+(second[j]-a[j])*share;
      shaded(mixd,s,tone);
      for(let j=0;j<3;j++)px[i+j]+=(tone[j]-px[i+j])*k;
    }
  }
  c.putImageData(pic,at[0],at[1]);
}

const scaled=(p:Part,f:number,at:number[]):Part=>{
  const q:Part={...p,at,x:p.x*f};
  if(p.y!==undefined)q.y=p.y*f;
  if(p.marks)q.marks=p.marks.map(v=>v*f);
  if(p.spine)q.spine=p.spine*f;
  if(p.waist)q.waist=p.waist*f;
  if(p.root)q.root=p.root.map(v=>v*f);
  if(p.hang)q.hang=p.hang.map(v=>v*f);
  return q;
};
const wider=(r:{at:number[];front:number[]}|undefined,f:number)=>r&&{at:r.at.map(v=>v*f),front:r.front.map(v=>v*f)};
const wideOf=(name:string,f:number)=>name==='shoe'||name==='arm'||name==='fist'||name==='fist2'||name==='palm'||name==='hold'?1:f;

/** Sews one sheet from the parts of several and dyes it. */
function sew(row:number,outfit:Outfit,suit:boolean):Paint{
  const hero=HEROES[row], home=suit?row+4:row, base=sheets[home]!;
  const from:Record<string,number>={};
  for(const name of Object.keys(base.table))from[name]=home;
  if(!suit)for(const slot of ['hair','top','bottom','shoes'] as DyeSlot[]){
    const g=garmentOf(outfit[slot]?.piece)??ownGarment(hero,slot);
    if(g.sheet===home)continue;
    for(const name of parts[slot]){
      delete from[name];
      if(sheets[g.sheet]!.table[name])from[name]=g.sheet;
    }
    if(g.sheet===7&&slot==='top'){for(const name of ['skirt','bow'])from[name]=7;}
  }
  // Shelves of parts, tallest first.
  const list=Object.entries(from).map(([name,id])=>{
    const p=sheets[id]!, f=wideOf(name,p.unit/base.unit), part=p.table[name];
    return {name,id,f,part,w:Math.round(part.at[2]*f),h:Math.round(part.at[3]*f)};
  }).sort((a,b)=>b.h-a.h);
  const W=640;let x=1,y=1,high=0;
  const table:Table={}, spots:number[][]=[];
  for(const q of list){
    if(x+q.w+2>W){x=1;y+=high+2;high=0;}
    spots.push([x,y,q.w,q.h]);x+=q.w+2;high=Math.max(high,q.h);
  }
  const cv=document.createElement('canvas');cv.width=W;cv.height=y+high+1;
  const c=cv.getContext('2d',{willReadFrequently:true})!;c.imageSmoothingQuality='high';
  const mv=document.createElement('canvas');mv.width=mv.height=200;
  const mask=mv.getContext('2d',{willReadFrequently:true})!;
  list.forEach((q,i)=>{
    const [sx,sy,sw,sh]=q.part.at, at=spots[i];
    c.drawImage(sheets[q.id]!.img,sx,sy,sw,sh,at[0],at[1],at[2],at[3]);
    table[q.name]=scaled(q.part,q.f,at);
    const slot=q.id===7&&q.name==='skirt'?'top':slotOf[q.name], dye=slot&&outfit[slot];
    // The costume of the special move keeps its cloth, the hair stays dyed.
    if(dye&&(dye.a||dye.print)&&(!suit||slot==='hair'))dyeSheet(c,mask,q.id,q.part.at,at,dye);
  });
  const h=from.head, t=from.shirt, l=from.leg, f=(id:number)=>sheets[id]!.unit/base.unit;
  const head=forms[h], hf=f(h), form:Form={
    back:head.back.map(v=>v*hf),ears:head.ears?.map(v=>v*hf),head:wider(head.head,hf)!,tail:head.tail,hat:head.hat.map((v,i)=>i<3?v*hf:v),eyes:head.eyes.map((v,i)=>i<5?v*hf:v),
    cap:head.cap&&{cut:head.cap.cut.map(v=>v*hf),x:head.cap.x*hf,y:head.cap.y*hf,tilt:head.cap.tilt},
    shirt:wider(forms[t].shirt,f(t))!,hips:wider(forms[l].hips,f(l)),
    skirt:from.skirt===undefined?undefined:wider(forms[from.skirt].skirt,f(from.skirt)),
  };
  const dye=outfit.hair, c0=dye?.print==='regenbogen'?rgb('#8b55d6'):dye?.a?rgb(paintOf(dye.a)!.hex):null;
  return {unit:base.unit,crown:sheets[h]!.crown*hf,toe:sheets[from.shoe]!.toe,img:cv,table,form,
    dark:c0?[.24,.16,.26].map(s=>css(shaded(c0,s))):base.dark};
}

// Sewing takes a few milliseconds: keep the last figures.
const closet=new Map<string,Paint>();
export function figureOf(row:number,suit:boolean,outfit:Outfit|null|undefined):Paint|null{
  const base=sheets[suit?row+4:row];
  const key=outfitKey(outfit);
  if(!key||/^[,|01]*$/.test(key)||suit&&key.startsWith('|')||!wardrobeReady())return base;
  const id=(suit?'s':'n')+row+key;
  let p=closet.get(id);
  if(!p){
    p=sew(row,outfit!,suit);
    if(closet.size>11)closet.delete(closet.keys().next().value!);
    closet.set(id,p);
  }
  return p;
}

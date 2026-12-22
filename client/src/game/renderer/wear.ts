import { clamp, mix } from '../heroMotion';
import type { View } from './heroTurn';
import { quarter } from './heroTurn';
import type { Paint } from './dresser';
import { WARDROBE } from './wardrobeTable';
import wardrobeUrl from '@assets/wardrobe.webp';

// Hats, glasses, necklaces and wings from the shop. They sit on the painted
// figure itself, so they nod, turn and tumble with it.
type Ctx=CanvasRenderingContext2D;
let sheet:HTMLImageElement|null=null;
if(typeof Image!=='undefined'){sheet=new Image();sheet.src=wardrobeUrl;}
export const wardrobeSheet=()=>sheet;

/** Draws a piece with its anchor at 0,0. k: size of one unit. */
export function piece(c:Ctx,name:string,k=1,from=0,to=1){
  const q=WARDROBE[name];
  if(!q||!sheet?.naturalWidth)return;
  const [x,y,w,h,ax,ay]=q, a=h*from, b=h*(to-from);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.drawImage(sheet,x,y+a,w,b,-ax*k,(a/4-ay)*k,w/4*k,b/4*k);
}
/** Middle of a piece at 0,0, fitted into a square: for the shop and the display. */
export function icon(c:Ctx,name:string,size:number){
  const q=WARDROBE[name];
  if(!q||!sheet?.naturalWidth)return false;
  const [x,y,w,h]=q, k=size/Math.max(w,h);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.drawImage(sheet,x,y,w,h,-w*k/2,-h*k/2,w*k,h*k);
  return true;
}

// How far below the crown a hat sits, and its size. Hair slides worn aside.
const seat:Record<string,{down:number;size:number;aside?:number;tilt?:number}>={
  'hut-blume':{down:7,size:.92,aside:.62,tilt:.2},'hut-schleife':{down:4.2,size:.86,aside:-.1},'hut-cap':{down:7.4,size:1.02},
  'hut-muetze':{down:8,size:1.02},'hut-stroh':{down:6,size:1},'hut-party':{down:4,size:.86,tilt:.08},'hut-katze':{down:2,size:1.02},
  'hut-zylinder':{down:4.6,size:.94,tilt:.06},'hut-pirat':{down:6.4,size:1},'hut-hexe':{down:5.4,size:1},'hut-einhorn':{down:3.4,size:1},
  'hut-krone':{down:4.6,size:.86},'hut-stern':{down:4.4,size:1.02},
};
/** In the coordinates of the head: 0,0 is the neck, k its size. */
export function hatOn(c:Ctx,p:Paint,id:string,v:View,k:number){
  const s=seat[id], h=p.form.hat, t=p.table.head;
  if(!s)return;
  const g=v.back?-.35*(1-Math.abs(Math.PI-v.angle)/Math.PI):Math.min(1.3,v.angle/quarter);
  const half=h[2]*k/12*s.size, x=mix(0,h[0]-t.x,v.back?0:g)*k, y=(h[1]-t.y!)*k;
  c.save();c.translate(x,y);c.rotate(h[3]*(v.back?0:g)+(s.tilt??0)*(v.back?-1:1));
  const turned=s.aside===undefined?1:v.back?-1:1;
  c.translate((s.aside??0)*12*half*turned*(v.back?1:mix(1,.8,g)),s.down*half*(k/.26));
  c.scale(half*(v.back?-1:1),half);piece(c,id);c.restore();
}
export function glassesOn(c:Ctx,p:Paint,id:string,v:View,k:number){
  if(v.back)return;
  const t=p.table.head, [nx,ny,fx,fy,wide,tilt]=p.form.eyes, g=Math.min(1.45,v.angle/quarter);
  const {at,front}=p.form.head, look=front[4];
  // The lenses stand apart from the front and overlap in the side view.
  const near=mix(-look,nx-t.x,g)*k, far=mix(look,fx-t.x,g)*k, y1=(ny-t.y!)*k, y2=(fy-t.y!)*k;
  const size=wide*k/6, ear=mix(front[1],at[1]-t.x,g)*k;
  const color:Record<string,string>={'brille-sonne':'#17121f','brille-rund':'#3a221a','brille-herz':'#c02050','brille-stern':'#e0962c'};
  c.save();c.lineCap='round';c.strokeStyle=color[id];c.lineWidth=1.15*size;
  c.beginPath();c.moveTo(near-5*size,y1-.8*size);c.lineTo(Math.min(ear+2*k,near-5*size),y1+.6*size);c.stroke();
  c.beginPath();c.moveTo(near+3*size,y1-.6*size);c.quadraticCurveTo((near+far)/2,(y1+y2)/2-1.8*size,far-2.4*size,y2-.6*size);c.stroke();
  const slim=clamp(mix(1,.72,g),.4,1);
  c.save();c.translate(far,y2);c.rotate(tilt);c.scale(size*slim,size*.96);piece(c,id);c.restore();
  c.translate(near,y1);c.rotate(tilt);c.scale(size*mix(1,.98,g),size);piece(c,id);c.restore();
}
/** 0,0 is the neck, the chest points down. r: how far the body is turned. */
export function neckwear(c:Ctx,id:string,r:number,sway:number,back:boolean){
  if(back&&id!=='hals-schal')return;
  const g=clamp(Math.abs(r));
  c.save();c.translate(mix(0,1.6,g)*(back?0:1),id==='hals-schal'?-1.6:id==='hals-fliege'?1.2:-1.6);
  c.scale(mix(1,.86,g)*(back?-1:1)*.62,.62);
  if(id==='hals-schal'){
    piece(c,id,1,0,.5);
    // The loose end swings behind the run.
    c.translate(5,3);c.rotate(sway*.9);c.translate(-5,-3);piece(c,id,1,.44,1);
  }else{c.rotate(sway*.18);piece(c,id);}
  c.restore();
}
/** Behind the body. side: seen from the side 1, from the front or back 0. */
export function backwear(c:Ctx,id:string,side:number,back:boolean,m:{cloth:number;air:number;gait:number;pace:number;vertical:number},time:number,still:boolean){
  c.save();
  if(id==='ruecken-umhang'){
    const n=12, wave=still?0:1, lift=clamp(m.cloth*.75+m.gait*m.pace*.3+clamp(m.vertical/12,-.2,1)*m.air*1.1,-.25,1.5);
    const w=WARDROBE[id], size=.78, wide=mix(1.05,.62,side), h=w[3]/4*size/n;
    c.translate(-3.6*side,-2);
    let a=.1*side;
    for(let i=0;i<n;i++){
      const u=i/n;
      a=side*(.17+lift*(.35+.75*u))+wave*Math.sin(time*.11-u*4)*(.05+.12*m.gait*m.pace)*u;
      c.save();c.rotate(a);c.scale(size*wide*(1+.1*u*m.air),size);c.translate(0,w[5]-w[3]/4*i/n);
      piece(c,id,1,Math.max(0,i/n-.012),Math.min(1,(i+1)/n+.012));c.restore();
      c.translate(-Math.sin(a)*h,Math.cos(a)*h);
    }
  }else if(id==='ruecken-rucksack'){
    c.translate(-5.5*side,1);
    c.scale(mix(1,.86,side)*.72,.72);
    piece(c,id);
  }else{
    // Wings beat in the air and rest on the ground.
    const beat=still?.1:Math.sin(time*(m.air>.4?.42:.1))*(m.air>.4?.5:.09), fairy=id==='ruecken-fee', k=fairy?.6:.68;
    for(const s of [1,-1]){
      const w=s===1?mix(.85,1,side):.85*(1-side);
      if(w<.06)continue;
      c.save();c.scale(s*w,1);c.translate(-1.5,5);c.rotate(.1+beat*.5+m.cloth*.25);c.scale(k*(1-.28*Math.max(0,beat)),k*(1+.12*beat));piece(c,id);c.restore();
    }
  }
  c.restore();
}

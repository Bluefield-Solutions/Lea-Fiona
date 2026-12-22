import { clamp, mix, styles } from '../heroMotion';
import { hinge, polar, signature, tau, tween, type Point, type Signature } from './heroKinematics';
import { bones, posture, reach, type Arm, type Chain } from './heroPosture';
import type { Renderer } from '../renderer';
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

// Painted heroes. Every visible part is cut from the hand-painted poses by
// tools/hero-parts.py. Arms, legs, hair and shirt are ribbons of that painting:
// they bend along a rounded curve, so there is no joint with a visible seam.
type Ctx=CanvasRenderingContext2D;
type Pose=NonNullable<Renderer['heroPose']>;
type Part={at:number[];x:number;y?:number;marks?:number[];turn?:number;spine?:number;waist?:number;root?:number[];flow?:number[];hang?:number[]};
type Table=Record<string,Part>;
type Paint={unit:number;crown:number;toe:number;img:HTMLImageElement;table:Table;near?:HTMLCanvasElement;far?:HTMLCanvasElement;rim?:HTMLCanvasElement};
function load(url:string,table:Table,unit:number,crown=117,toe=7.4):Paint|null{
  if(typeof Image==='undefined')return null;
  const img=new Image();img.src=url;
  return {unit,crown,toe,img,table};
}
const paints:Record<number,Paint|null>={0:load(leaUrl,leaTable,.26),1:load(fionaUrl,fionaTable,.265),2:load(stephanUrl,stephanTable,.25,125,10.2),3:load(vioUrl,vioTable,.258,122,10.6),4:load(gymUrl,gymTable,.247),
  5:load(queenUrl,queenTable,.25),6:load(bossUrl,bossTable,.25,124,10.2),7:load(chefUrl,chefTable,.255,117,10.6)};
// Size of the painting on the 80-unit figure, set for the hero being drawn.
let K=.26;

function copy(img:CanvasImageSource,w:number,h:number){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const c=cv.getContext('2d')!;c.drawImage(img,0,0);
  return [cv,c] as const;
}
function prepare(p:Paint){
  const w=p.img.naturalWidth,h=p.img.naturalHeight;
  p.near=copy(p.img,w,h)[0];
  // The far side keeps its own colours, only cooler and out of the light.
  const [far,c]=copy(p.img,w,h);
  c.globalCompositeOperation='multiply';c.fillStyle='#c8b6c4';c.fillRect(0,0,w,h);
  c.globalCompositeOperation='destination-in';c.drawImage(p.img,0,0);
  p.far=far;
  // A light edge on the upper left of each part, baked once.
  const rim=document.createElement('canvas');rim.width=w;rim.height=h;
  const r=rim.getContext('2d')!;
  for(const {at:[x,y,a,b]} of Object.values(p.table)){
    const [cut,q]=copy(p.img,1,1);cut.width=a;cut.height=b;
    q.drawImage(p.img,x,y,a,b,0,0,a,b);
    q.globalCompositeOperation='destination-out';q.drawImage(p.img,x,y,a,b,4,5,a,b);
    q.globalCompositeOperation='source-in';q.fillStyle='#ffedb9';q.fillRect(0,0,a,b);
    r.drawImage(cut,x,y);
  }
  p.rim=rim;
}

function flat(c:Ctx,img:HTMLCanvasElement,p:Part,k=K){
  const [x,y,w,h]=p.at;
  c.drawImage(img,x,y,w,h,-p.x*k,-p.y!*k,w*k,h*k);
}

// One strip of a ribbon: rows a..b of the painting, centred on the curve.
function strip(c:Ctx,img:HTMLCanvasElement,p:Part,a:number,b:number,from:Point,angle:number,length:number,width:number,lap:number){
  const [x,y,w,h]=p.at;
  const per=length/(b-a), end=Math.min(h,b+lap/per);
  if(end-a<.01)return;
  c.save();c.translate(from.x,from.y);c.rotate(-angle);
  c.drawImage(img,x,y+a,w,end-a,-p.x*width,0,w*width,(end-a)*per);
  c.restore();
}

const direction=(a:Point,b:Point)=>Math.atan2(b.x-a.x,b.y-a.y);
function shorter(a:number,b:number){const d=(b-a)%tau;return a+(d>Math.PI?d-tau:d<-Math.PI?d+tau:d);}

// Two bones, one skin. The painting runs straight along both bones and turns
// in a short curve around the joint.
function limb(c:Ctx,img:HTMLCanvasElement,p:Part,q:{root:Point;joint:Point;tip:Point},width=K,round=4.4){
  const [m0,m1,m2]=p.marks!, h=p.at[3];
  const l1=Math.hypot(q.joint.x-q.root.x,q.joint.y-q.root.y)||.01, l2=Math.hypot(q.tip.x-q.joint.x,q.tip.y-q.joint.y)||.01;
  const a1=direction(q.root,q.joint), a2=shorter(a1,direction(q.joint,q.tip));
  const s1=(m1-m0)/l1, s2=(m2-m1)/l2;             // painting rows per unit
  const turn=Math.abs(a2-a1), rho=turn<.03?0:Math.min(round,l1*.48,l2*.48);
  const start=polar(q.root,a1,-m0/s1);
  strip(c,img,p,0,m1-rho*s1,start,a1,(m1-rho*s1)/s1,width,.6);
  if(rho){
    const p0=polar(q.joint,a1,-rho), p2=polar(q.joint,a2,rho);
    const n=Math.max(3,Math.ceil(turn/.11)), lap=.4+turn/n*5.5;
    for(let i=0;i<n;i++){
      const t=i/n,u=(i+1)/n;
      const at=(t:number)=>({x:(1-t)**2*p0.x+2*t*(1-t)*q.joint.x+t*t*p2.x,y:(1-t)**2*p0.y+2*t*(1-t)*q.joint.y+t*t*p2.y});
      const a=at(t),b=at(u);
      const row=(t:number)=>t<.5?m1-rho*s1*(1-2*t):m1+rho*s2*(2*t-1);
      strip(c,img,p,row(t),row(u),a,direction(a,b),Math.hypot(b.x-a.x,b.y-a.y),width,lap);
    }
  }
  const s=m1+rho*s2;
  strip(c,img,p,s,h,polar(q.joint,a2,rho),a2,(h-s)/s2,width,0);
  return a2;
}

function shoe(c:Ctx,img:HTMLCanvasElement,t:Table,q:Chain){
  c.save();c.translate(q.tip.x,q.tip.y);c.rotate(q.roll);
  flat(c,img,t.shoe,.268);c.restore();
}
// A held thing hangs in the fist with its own inertia. The candy sweeps a
// circle in a star jump and in the special move.
function held(c:Ctx,img:HTMLCanvasElement,t:Table,m:Pose,s:Signature,q:Arm,angle:number,still:boolean){
  const at=polar(q.tip,angle,2.4), turn=tau*s.progress**2*(3-2*s.progress)+s.apex*.7;
  c.save();c.translate(at.x,at.y);
  c.rotate(.12+(angle-.9)*.3+m.cloth*.25+turn*(s.row===3?2:1));
  if(!still&&s.action>.1){
    c.strokeStyle=s.row===3?'#ffcd67':'#ff88b7';c.lineCap='round';c.lineWidth=1.6;
    c.beginPath();c.arc(0,0,17,-3.45,-1.9);c.stroke();
    c.fillStyle='#fff3c9';c.beginPath();c.arc(-16.2,5,1.35,0,tau);c.fill();
  }
  flat(c,img,t.prop);
  c.restore();
}
// The case hangs level and lags behind the hand. The special move winds it
// back and swings it through.
function briefcase(c:Ctx,img:HTMLCanvasElement,t:Table,m:Pose,s:Signature,q:Arm){
  const angle=direction(q.joint,q.tip), at=polar(q.tip,angle,4.4);
  c.save();c.translate(at.x,at.y);
  c.rotate(.16*m.cloth-angle*.3-.95*s.action*Math.sin(tau*(s.progress-.09))+.2*s.accent);
  flat(c,img,t.prop);c.restore();
}
// Carrying hand: it lets go of the prop for ropes, walls and water.
const carries=(m:Pose)=>Math.max(m.grip,m.climb,m.swim,m.wall,m.push,m.reach)<.35;

// The hem follows the thighs: it rises over a lifted knee and swings behind.
function skirt(c:Ctx,img:HTMLCanvasElement,p:Part,m:Pose,front:number,rear:number,time:number,still:boolean){
  const [x,y,w,h]=p.at, n=14, waist=p.waist!, long=1.2;
  const float=clamp(m.vertical/11,-.25,.8)*m.air+m.dive*.5;
  for(let i=0;i<n;i++){
    const a=w*i/n, b=Math.min(w,w*(i+1)/n+1), u=(a+b)/2-p.x, v=u/(w/2);
    const lift=clamp(v>0?front*v*.62:rear*-v*.5,0,.6);
    const wave=still?0:Math.sin(time*.09+v*2.6)*(.012+.05*m.gait*m.pace);
    const tall=long*(1-lift-Math.abs(v)*.16*float+wave);
    const wide=1+.07*float+.05*m.gait*m.pace;
    c.drawImage(img,x+a,y,b-a,h,(a-p.x)*K*wide,(waist*(1-tall)-p.y!)*K,(b-a)*K*wide,h*K*tall);
  }
}

function drawArm(c:Ctx,img:HTMLCanvasElement,t:Table,q:Arm){
  const angle=limb(c,img,t.arm,q,.262,3.8);
  c.save();c.translate(q.tip.x,q.tip.y);
  const back=q.hand==='palm' && Math.sin(angle)<0;
  c.rotate(-angle);
  if(back)c.scale(-1,1);
  c.rotate(t[q.hand].turn ?? 0);
  flat(c,img,t[q.hand],.27);
  c.restore();
}

export function canPaint(id:number){return !!paints[id]?.img.naturalWidth;}

export function drawPainted(r:Renderer,row:number,id:number,width:number,height:number,progress:number,powered:boolean){
  const p=paints[id]!, t=p.table, c=r.ctx, m=r.heroPose!, style=styles[(['lea','fiona','stephan','vio'] as const)[row]];
  if(!p.near)prepare(p);
  K=p.unit;
  const near=p.near!, far=p.far!;
  const time=r.poseTime, still=r.stillScenery;
  const breath=still?0:Math.sin(time*.053);
  const s=signature(m,row,id>=4,progress,powered);
  const body=posture(m,style,breath,s,p.toe);
  const {hip,tilt}=body;
  const slope=Math.atan(m.slope)*(1-m.air)*(1-m.climb);
  const wheel=row===0 && (powered||id===4) && progress>0;
  const hop=height*.21*s.hop;
  // The spine is a curve: the pelvis lags, the chest leads.
  const pelvis=(tilt-slope*(1-m.slide)*.5)*.45, chest=tilt*1.18-slope*(1-m.slide)*.84;
  const spine=t.shirt.spine!*K-m.load*1.1+breath*.32*(1-m.gait)-Math.max(0,m.spring)*.22+m.air*.5*(1-m.brace);
  const mid=polar(hip,Math.PI-pelvis,spine*.5), neck=polar(mid,Math.PI-chest,spine*.5);
  const nod=.09*m.gait*m.pace*Math.sin((m.cycle*2+.18)*tau);
  const headTilt=tilt*.36-slope*.58-.14*m.idle-.1*m.delight+m.load*.16+m.pitch+m.glance*.16-m.hurt*.2-m.impact*.2
    +nod*.55-m.brake*.06-m.swim*.55+m.dive*.22-m.grip*.18+(still?0:.02*Math.sin(time*.031));
  const crown=polar(neck,Math.PI-headTilt,p.crown*K);
  const worldY=(q:Point)=>Math.cos(slope)*q.y+Math.sin(slope)*q.x;
  const clearance=r.lowCeiling?height:mix(87,64,m.crouch)*m.size;
  const scale=Math.min(m.size,clearance/Math.max(1,-worldY(crown)));
  const anchor=r.heroAnchor, middle=tween(neck,crown,.48);
  anchor.active=!r.playerFlipAngle && !wheel;
  anchor.headX=(middle.x*Math.cos(slope)-middle.y*Math.sin(slope))*scale*r.heroFacing;
  anchor.neckY=height-hop+worldY(neck)*scale;
  anchor.crownY=height-hop+worldY(crown)*scale;
  anchor.eyeY=mix(anchor.crownY,anchor.neckY,.56);
  anchor.tilt=(headTilt+slope)*r.heroFacing;

  c.save();c.translate(width/2,height-hop);
  if(wheel){
    const roll=tau*2*progress**2*(3-2*progress), invert=Math.max(0,-Math.cos(roll));
    c.translate(0,-height*.5-invert*5*scale);c.rotate(roll);c.translate(0,height*.5);
  }
  c.scale(scale,scale);c.rotate(slope);
  c.imageSmoothingEnabled=true;

  // Shoulders sit on the chest and turn against the hips.
  const twist=Math.sin(m.cycle*tau+.06)*m.gait*(.6+1.5*m.pace)-m.twist*.6;
  const across=(x:number,y:number)=>{const b=polar(neck,Math.PI-chest,-y);return {x:b.x+Math.cos(chest)*x,y:b.y+Math.sin(chest)*x};};
  const lift=m.grip*4+s.wheel*3+m.idle*1.6;
  const nearArm=reach(m,across(-5.6+twist,4.1-lift),1,style,s,body.flight);
  const farArm=reach(m,across(5.4-twist,4.6-lift),-1,style,s,body.flight);

  anchor.handX=farArm.tip.x*scale*r.heroFacing;
  anchor.handY=m.reach>.2 ? height+farArm.tip.y*scale : 0;

  if(t.hair)hair(c,near,t,m,neck,headTilt,time,still);
  c.save();c.translate(neck.x,neck.y);c.rotate(headTilt*.7+chest*.3);
  if(t.strand && chest-headTilt<.5)flat(c,near,t.strand);
  c.restore();
  const carry=t.prop && carries(m), bag=row===2;
  if(carry&&!bag){
    farArm.hand='hold';
    held(c,near,t,m,s,farArm,direction(farArm.joint,farArm.tip),still);
  }
  drawArm(c,far,t,farArm);
  if(t.bow){
    const [u,v]=t.bow.hang!;
    c.save();c.translate(hip.x,hip.y);c.rotate(pelvis);c.translate(u*K,v*K);
    c.rotate(m.cloth*.35+(still?0:Math.sin(time*.08)*.05));flat(c,near,t.bow);
    c.restore();
  }
  limb(c,far,t.leg,body.far);shoe(c,far,t,body.far);
  c.save();c.translate(hip.x,hip.y);c.rotate(pelvis);
  if(t.hips)flat(c,near,t.hips);c.restore();
  limb(c,near,t.leg,body.near);shoe(c,near,t,body.near);
  if(t.skirt){
    const swing=[body.near,body.far].map(q=>Math.sin(direction(q.root,q.joint)-pelvis));
    c.save();c.translate(hip.x,hip.y);c.rotate(pelvis*.8+m.cloth*.1);
    skirt(c,near,t.skirt,m,Math.max(...swing),Math.max(...swing.map(v=>-v)),time,still);
    c.restore();
  }
  c.save();c.translate(neck.x,neck.y);c.rotate(headTilt*.5+chest*.5);
  flat(c,near,t.neck);c.restore();
  shirt(c,near,p.rim!,t.shirt,hip,mid,neck,pelvis,chest,r.heroLight);
  c.save();c.translate(neck.x,neck.y);c.rotate(headTilt);
  flat(c,near,t.head);
  if(!still||m.hurt>.3)face(c,near,t,m,time,s.wheel);
  if(r.heroLight>.05){c.globalAlpha*=r.heroLight*.8;flat(c,p.rim!,t.head);}
  c.restore();
  if(carry&&bag){
    // The case stands on the ground, never in it.
    const y=mix(Math.min(nearArm.tip.y,-21.5),nearArm.tip.y,m.air);
    if(y<nearArm.tip.y)Object.assign(nearArm,hinge(nearArm.root,{x:nearArm.tip.x,y},bones.arm,-1));
    nearArm.hand='hold';briefcase(c,near,t,m,s,nearArm);
  }
  drawArm(c,near,t,nearArm);
  c.restore();
}

// The strongest feeling wins and fades over the resting face, so that two
// expressions never mix.
function face(c:Ctx,img:HTMLCanvasElement,t:Table,m:Pose,time:number,stunt:number){
  const quick=(v:number)=>clamp(v*3.2-.6);
  const phase=time%197, second=phase>=14 && time%591<197 ? phase-14 : 99;
  const lids=Math.max(phase<8?Math.sin(phase*Math.PI/8):0, second<8?Math.sin(second*Math.PI/8):0);
  const falling=m.air*(1-m.glide)*(1-m.swim)*(1-m.dive)*clamp((m.vertical-6)/4);
  const feelings:[string,number][]=[
    ['fright',Math.max(quick(m.hurt),quick(m.recoil),quick(m.balance*.8),falling*.95,quick(m.impact*.8))],
    ['laugh',Math.max(quick(m.delight*(1-m.gait)*(1-m.air)),quick(m.idle),m.dive,quick(m.slide*.9))],
    ['blink',Math.max(quick(m.load*.75),lids)],
    ['joy',Math.max(stunt,quick(m.delight),m.leap*m.air,m.glide,m.grip,clamp((m.pace-.6)*4)*m.gait)],
  ];
  const [name,k]=feelings.find(f=>f[1]>.04) ?? ['',0];
  if(!k||!t[name])return;
  const alpha=c.globalAlpha;
  c.globalAlpha=alpha*k;flat(c,img,t[name]);c.globalAlpha=alpha;
}

function shirt(c:Ctx,img:HTMLCanvasElement,rim:HTMLCanvasElement,p:Part,hip:Point,mid:Point,neck:Point,pelvis:number,chest:number,light:number){
  const n=clamp(Math.ceil(Math.abs(chest-pelvis)*11)+2,3,9),h=p.at[3], total=p.y!, low={x:hip.x,y:hip.y};
  const top=polar(neck,Math.PI-chest,(total-p.spine!)*K);
  const at=(u:number)=>({x:(1-u)**2*top.x+2*u*(1-u)*mid.x+u*u*low.x,y:(1-u)**2*top.y+2*u*(1-u)*mid.y+u*u*low.y});
  for(const [pic,alpha] of [[img,1],[rim,light*.83]] as const){
    if(alpha<.05)continue;
    c.save();c.globalAlpha*=alpha;
    for(let i=0;i<n;i++){
      const u=i/n*h/total, v=(i+1)/n*h/total, a=at(u), b=at(v);
      const angle=direction(a,b), fold=Math.abs(shorter(angle,direction(b,at(v+h/total/n)))-angle);
      strip(c,pic,p,h*i/n,h*(i+1)/n,a,angle,Math.hypot(b.x-a.x,b.y-a.y),K,alpha===1?.5+fold*12:0);
    }
    c.restore();
  }
}

// Long hair as one ribbon that hangs from the back of the head. Speed bends it
// back, a fall lifts it, and a slow wave runs through it.
function hair(c:Ctx,img:HTMLCanvasElement,t:Table,m:Pose,neck:Point,tilt:number,time:number,still:boolean){
  const p=t.hair, n=9, h=p.at[3], step=h/n*K;
  const u=p.root![0]*K, v=p.root![1]*K, flow=p.flow!;
  const at={x:neck.x+u*Math.cos(tilt)-v*Math.sin(tilt),y:neck.y+u*Math.sin(tilt)+v*Math.cos(tilt)};
  const fall=clamp(m.vertical/12,-.35,1)*m.air*.75+m.dive*.4;
  const pull=clamp(m.hair*1.15+fall,-.5,1.25);
  for(let i=0;i<n;i++){
    const s=(i+.5)/n, f=s*(flow.length-1), j=Math.floor(f);
    const base=mix(flow[j],flow[j+1],f-j);
    const wave=still?0:Math.sin(time*.07-s*3.4)*(.035+.05*m.gait*m.pace)*s;
    // The head carries the root, gravity takes over towards the tips.
    const angle=base-tilt*(1-s*.75)-pull*s**1.25*1.05-wave;
    strip(c,img,p,h*i/n,h*(i+1)/n,at,angle,step,K,1.4+Math.abs(pull)*1.8);
    const next=polar(at,angle,step);at.x=next.x;at.y=next.y;
  }
}

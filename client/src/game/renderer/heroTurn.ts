import { clamp, mix } from '../heroMotion';
import type { Point } from './heroKinematics';
import type { Arm, Chain, skeleton } from './heroPosture';

// Depth for the painted heroes. Every painting shows the figure turned by
// about forty degrees, so a change of direction leads past the front view.
// Joints circle around the axis of the body. Head, trunk and skirt are round:
// their picture slides over the form instead of being squeezed.
export const quarter=.7;
const sin0=Math.sin(quarter), cos0=Math.cos(quarter);
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);};

// Half the distance between both arms or legs, across the body.
const breadth={arm:[7.9,7.9,7.4],leg:[3,3.3,3.7]};

export type View={
  angle:number;      // 0 front, quarter as painted, PI back; never the far side
  side:1|-1;         // -1: the mirrored picture
  alpha:number;
  back:boolean;
};

export const wrap=(a:number)=>a-Math.PI*2*Math.round(a/(Math.PI*2));
// Seen angle of the body: a turn runs from the mirrored to the painted view.
export const facing=(yaw:number,lead=1)=>1-2*(Math.abs(yaw)/Math.PI)**lead;

// One picture, or two that melt into each other around the front, the profile
// and the back, where the painting changes.
export function views(turned:number):View[]{
  const psi=wrap(turned), side=psi<0?-1:1, a=Math.abs(psi);
  const one=(angle:number,side:1|-1,alpha:number,back:boolean):View=>({angle,side,alpha,back});
  const near=.17*quarter, edge=1.68, band=.09;
  if(a<near)return [one(a,side,1,false),one(-a,-side as 1|-1,.5*smooth(1-a/near)**.8,false)];
  if(Math.abs(a-edge)<band){
    const late=a>edge, w=.5*smooth(1-Math.abs(a-edge)/band);
    return [one(a,side,1,late),one(a,side,w,!late)];
  }
  if(Math.PI-a<near)return [one(a,side,1,true),one(2*Math.PI-a,-side as 1|-1,.5*smooth(1-(Math.PI-a)/near)**.8,true)];
  return [one(a,side,1,a>edge)];
}

type Bones=ReturnType<typeof skeleton>;
export type Depth={size:number;depth:number};

// The skeleton seen from another angle. Its own coordinates belong to the
// painted view. The arm in front becomes the arm behind in a turn, so both
// change their pose for the pose of the other one on the way round.
export function turned(q:Bones,swap:number,view:View,spread=0){
  const a=view.angle, s=Math.sin(a), k=Math.cos(a), r=s/sin0;
  const own=view.side>0?swap:1-swap;             // 1: the near limb has the near pose
  const forward=(x:number,across:number)=>(x-across*cos0)/sin0;
  function limb<T extends Arm|Chain>(near:T,far:T,w:number[],front:boolean):T&Depth{
    const t=front?own:1-own;                     // share of the near pose
    let depth=0;
    const joint=(n:Point,f:Point,i:number)=>{
      const F=mix(forward(f.x,w[i]),forward(n.x,-w[i]),t), across=front?-w[i]:w[i];
      depth=F*k-across*s;
      return {x:F*s+across*k,y:mix(f.y,n.y,t)};
    };
    const root=joint(near.root,far.root,0), mid=joint(near.joint,far.joint,1), tip=joint(near.tip,far.tip,2);
    const like=t>.5?near:far;
    const roll='roll' in near && 'roll' in far ? {roll:mix(far.roll,near.roll,t)} : {};
    const hand='open' in near && 'open' in far ? {open:mix(far.open,near.open,t),over:mix(far.over,near.over,t)} : {};
    return {...like,...roll,...hand,root,joint:mid,tip,depth,size:clamp(1+.0065*depth,.93,1.13)} as unknown as T&Depth;
  }
  const arm=[breadth.arm[0],breadth.arm[1]+spread*.6,breadth.arm[2]+spread];
  const central=(p:Point)=>({x:p.x*r,y:p.y});
  return {
    r, own, hip:central(q.hip), mid:central(q.mid), neck:central(q.neck),
    pelvis:q.pelvis*r, chest:q.chest*r,
    nearArm:limb(q.nearArm,q.farArm,arm,true), farArm:limb(q.nearArm,q.farArm,arm,false),
    near:limb(q.near,q.far,breadth.leg,true), far:limb(q.near,q.far,breadth.leg,false),
  };
}

// Landmarks of a round part from left to right, in columns of the painting,
// and where they stand in the front view, counted from the axis of the body.
export type Round={at:number[];front:number[]};
const head=(left:number,ear:number,eye:number,nose:number,other:number,right:number,wide:number,lobe:number,look:number):Round=>
  ({at:[left,ear,eye,nose,other,right],front:[-wide,-lobe,-look,0,look,wide]});
const trunk=(left:number,middle:number,right:number,wide:number):Round=>({at:[left,middle,right],front:[-wide,0,wide]});
// back: hair at the middle and at the edge of the back of the head, x and lower y.
export type Form={back:number[];ears?:number[];head:Round;shirt:Round;hips?:Round;skirt?:Round;
  cap?:{cut:number[];x:number;y:number;tilt:number};
  tail?:boolean;           // the hair is tied up behind the head
  hat:number[];            // crown of the head: x, y, half the width there, tilt
  eyes:number[]};          // near and far eye: x, y, x, y, half a lens, tilt
export const forms:Record<number,Form>={
  0:{hat:[70,8,46,-.05],eyes:[97,72,119,71,12.5,-.03],
    back:[96,34,8,66],head:head(5,57,97,110,119,133,60,54,23),shirt:trunk(3,43,67,33),hips:trunk(3,36,58,28)},
  1:{hat:[72,9,47,-.05],eyes:[100,74,122,73,12.5,-.03],
    back:[98,36,8,68],head:head(5,60,101,113,122,137,61,55,23),shirt:trunk(3,50,65,32),hips:trunk(3,38,62,29)},
  2:{hat:[50,10,34,.02],eyes:[54,68,79,67,11,-.02],
    back:[26,60,7,74],ears:[10,70,28,106],head:head(4,20,55,71,82,92,47,44,18),shirt:trunk(3,58,79,40),hips:trunk(2,36,50,26)},
  3:{hat:[74,10,48,.04],eyes:[88,64,113,63,12,-.03],
    back:[98,30,137,78],head:head(8,50,87,104,114,140,65,48,20),shirt:trunk(3,53,69,34),hips:trunk(3,34,48,24)},
  4:{tail:true,hat:[58,9,44,.02],eyes:[70,71,95,70,12.5,-.03],
    back:[74,40,5,78],ears:[17,68,41,98],head:head(2,30,72,86,97,111,55,50,22),shirt:trunk(3,52,65,33),hips:trunk(3,43,56,29)},
  5:{hat:[64,36,44,.02],eyes:[82,92,107,91,12.5,-.03],
    back:[86,62,9,84],head:head(5,52,86,101,110,121,57,51,21),shirt:trunk(3,53,73,36),skirt:trunk(3,90,157,74),
    cap:{cut:[12,18,34,0,62,-2,86,12,86,27,62,29,42,35,22,47,12,34],x:51,y:30,tilt:.2}},
  6:{hat:[52,10,34,.02],eyes:[53,68,80,67,11,-.02],
    back:[25,60,7,74],ears:[9,72,28,108],head:head(4,20,53,70,84,95,48,45,20),shirt:trunk(3,61,85,42),hips:trunk(2,34,51,26)},
  7:{hat:[62,38,42,.06],eyes:[77,82,101,80,11.5,-.03],
    back:[84,47,120,90],head:head(8,45,77,93,101,123,58,43,18),shirt:trunk(3,51,66,33),hips:trunk(3,34,48,24),skirt:trunk(3,48,95,42),
    cap:{cut:[0,30,20,6,54,-2,76,12,77,26,60,33,44,40,30,56,16,60,2,48],x:46,y:38,tilt:.42}},
};

// Columns of the seen picture and of the painting that belong together.
export function columns(p:Round,axis:number,g:number){
  const from=[...p.at], to=p.front.map((v,i)=>mix(v,p.at[i]-axis,g));
  for(let i=1;i<to.length;i++)to[i]=Math.max(to[i],to[i-1]+.6);
  return {from,to};
}
export function lookup(x:number,a:number[],b:number[]){
  const n=a.length-1;
  if(x<=a[0])return b[0]+x-a[0];
  if(x>=a[n])return b[n]+x-a[n];
  let i=0;while(x>a[i+1])i++;
  return mix(b[i],b[i+1],(x-a[i])/(a[i+1]-a[i]));
}

const slots:Record<string,HTMLCanvasElement>={};
export function scratch(name:string,w:number,h:number,own?:HTMLCanvasElement){
  const cv=own??(slots[name]??=document.createElement('canvas'));
  // One pixel more on each side: a stretched copy also reads its neighbours.
  if(cv.width<w+2||cv.height<h+2){cv.width=Math.max(w+2,cv.width);cv.height=Math.max(h+2,cv.height);}
  const c=cv.getContext('2d')!;
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';
  c.clearRect(0,0,w+2,h+2);
  return [cv,c] as const;
}

// Slides a painted part around its form. The result is centred on the axis.
export function roundPart(name:string,src:CanvasImageSource,w:number,h:number,p:Round,axis:number,g:number,back:boolean,own?:HTMLCanvasElement){
  const {from,to}=columns(p,axis,g), wide=p.front[p.front.length-1];
  const half=back?wide+2:Math.ceil(Math.max(-to[0]+p.at[0],to[to.length-1]+w-p.at[p.at.length-1]))+1;
  const [cv,c]=scratch(name,half*2,h,own);
  const slice=(a:number,b:number,x:number,end:number)=>{
    a=Math.max(0,a);b=Math.min(w,Math.max(b,a+.35));
    if(b>a && end>x)c.drawImage(src,a,0,b-a,h,x+half,0,end-x,h);
  };
  if(back){
    // The back shows the cloth behind the arm, in both directions.
    const left=p.at[0]+2, middle=p.at[1]*.62;
    const source=(x:number)=>mix(middle,left,clamp(Math.abs(x)/wide)**1.4);
    for(let x=-half;x<half;x+=3){const a=source(x),b=source(x+3);slice(Math.min(a,b),Math.max(a,b),x,x+3);}
  }else{
    // Between two landmarks the picture is stretched evenly: one slice each.
    const n=to.length-1;
    slice(0,from[0],to[0]-from[0],to[0]+.4);
    for(let k=0;k<n;k++)slice(from[k],from[k+1],to[k],to[k+1]+(k<n-1?.4:0));
    slice(from[n],w,to[n],to[n]+w-from[n]);
  }
  return {img:cv,half,w:half*2,h};
}

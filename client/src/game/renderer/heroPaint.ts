import { LOOKS } from './look';
import type { ThemeName } from '../constants';
import { clamp, mix, styles } from '../heroMotion';
import { hinge, polar, signature, tau, tween, type Point, type Signature } from './heroKinematics';
import { bones, skeleton, type Arm, type Chain, type HandShape } from './heroPosture';
import { columns, facing, lookup, quarter, roundPart, scratch, turned, views, wrap, type Depth, type Round, type View } from './heroTurn';
import type { Renderer } from '../renderer';
import { hatOn, glassesOn, neckwear, backwear } from './wear';
import { figureOf, painted, type Paint, type Part, type Table } from './dresser';

// Painted heroes. Every visible part is cut from the hand-painted poses by
// tools/hero-parts.py. Arms, legs, hair and shirt are ribbons of that painting:
// they bend along a rounded curve, so there is no joint with a visible seam.
type Ctx=CanvasRenderingContext2D;
type Pose=NonNullable<Renderer['heroPose']>;
// Size of the painting on the 80-unit figure, set for the hero being drawn.
let K=.26;

function copy(img:CanvasImageSource,w:number,h:number){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const c=cv.getContext('2d')!;c.drawImage(img,0,0);
  return [cv,c] as const;
}
function prepare(p:Paint){
  const w=(p.img as HTMLImageElement).naturalWidth||p.img.width,h=(p.img as HTMLImageElement).naturalHeight||p.img.height;
  const [near,n]=copy(p.img,w,h);
  p.near=near;
  // Every part gets its form: light where it faces the sky, shade where it
  // turns away. Arms and legs are only shaded sideways, so no joint shows.
  for(const name of ['head','neck','shirt','hips','skirt','arm','leg','shoe','fist','hold','palm']){
    const part=p.table[name];
    if(!part)continue;
    const [x,y,a,b]=part.at, long=name==='arm'||name==='leg', far=clamp(a*.2,4,name==='head'?8:11);
    const [cut,q]=copy(p.img,1,1), [soft,z]=copy(p.img,1,1);
    for(const [d,color,mode,alpha] of [[-far,'#8f5a72','multiply',.8],[far*.8,'#fff4d6','soft-light',.75]] as const){
      cut.width=a;cut.height=b;soft.width=Math.ceil(a/4);soft.height=Math.ceil(b/4);
      q.drawImage(p.img,x,y,a,b,0,0,a,b);
      q.globalCompositeOperation='destination-out';
      q.drawImage(p.img,x,y,a,b,d,long?0:d*(d<0?.4:.9),a,b);
      q.globalCompositeOperation='source-in';q.fillStyle=color;q.fillRect(0,0,a,b);
      // Small and large again: that makes the edge of the shade soft.
      z.imageSmoothingQuality='high';z.drawImage(cut,0,0,soft.width,soft.height);
      n.save();n.beginPath();n.rect(x,y,a,b);n.clip();
      n.globalCompositeOperation=mode;n.globalAlpha=alpha;n.imageSmoothingQuality='high';
      n.drawImage(soft,x,y,soft.width*4,soft.height*4);n.restore();
    }
  }
  n.globalCompositeOperation='destination-in';n.drawImage(p.img,0,0);
  // The far side keeps its own colours, only cooler and out of the light.
  const [far,c]=copy(near,w,h);
  c.globalCompositeOperation='multiply';c.fillStyle='#dccfd8';c.fillRect(0,0,w,h);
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
  // Crown and cook's cap stand on the middle of the head, so they turn apart.
  const cap=p.form.cap;
  if(cap){
    const [x,y,a,b]=p.table.head.at, {cut}=cap;
    const [hat,d]=copy(p.img,1,1), [bare,e]=copy(p.img,1,1);
    for(const [cv,q] of [[hat,d],[bare,e]] as const){
      cv.width=a;cv.height=b;q.drawImage(near,x,y,a,b,0,0,a,b);
      q.globalCompositeOperation=q===d?'destination-in':'destination-out';
      q.beginPath();for(let i=0;i<cut.length;i+=2)q.lineTo(cut[i],cut[i+1]);q.fill();
    }
    p.cap=hat;p.bare=bare;
  }
  // The back of the head: painted strands from the parting to the temple,
  // stretched column by column over a ball and mirrored.
  const [hx,hy,hw,hh]=p.table.head.at, {back,head}=p.form;
  const [plain,q]=copy(p.img,1,1);
  plain.width=hw;plain.height=hh;
  if(p.bare)q.drawImage(p.bare,0,0);else q.drawImage(p.img,hx,hy,hw,hh,0,0,hw,hh);
  const alpha=q.getImageData(0,0,hw,hh).data, wide=head.front[head.front.length-1], tall=Math.round(hh*(cap?.72:.9));
  const [ball,e]=copy(p.img,1,1);
  ball.width=wide*2;ball.height=tall;
  for(let i=0;i<wide;i++){
    const u=(i+.5)/wide, x=Math.round(mix(back[0],back[2],u)), low=mix(back[1],back[3],u);
    let top=0;while(top<low-6 && alpha[(top*hw+x)*4+3]<215)top++;
    const half=tall/2*Math.sqrt(1-u*u);
    for(const at of [wide+i,wide-1-i])e.drawImage(plain,x,top+1,1,low-top-1,at,tall/2-half,1.3,half*2);
  }
  e.globalCompositeOperation='source-atop';
  const bowl=e.createRadialGradient(wide*.8,tall*.25,4,wide,tall*.45,wide*1.2);
  bowl.addColorStop(0,'rgba(255,225,170,.16)');bowl.addColorStop(.5,'rgba(40,15,20,0)');bowl.addColorStop(1,'rgba(40,15,20,.42)');
  e.fillStyle=bowl;e.fillRect(0,0,wide*2,tall);
  if(p.table.hair){
    // It melts into the long hair below.
    e.globalCompositeOperation='destination-in';
    const fade=e.createLinearGradient(0,tall*.68,0,tall*.98);
    fade.addColorStop(0,'#000');fade.addColorStop(1,'rgba(0,0,0,0)');
    e.fillStyle=fade;e.fillRect(0,0,wide*2,tall);
  }
  p.nape=ball;
}

function flat(c:Ctx,img:HTMLCanvasElement,p:Part,k=K){
  const [x,y,w,h]=p.at;
  c.drawImage(img,x,y,w,h,-p.x*k,-p.y!*k,w*k,h*k);
}

// One strip of a ribbon: rows a..b of the painting, centred on the curve. The
// matrix is written directly: a figure has about sixty strips per picture.
type Base={a:number;b:number;c:number;d:number;e:number;f:number};
function strip(c:Ctx,m:Base,img:HTMLCanvasElement,p:Part,a:number,b:number,from:Point,angle:number,length:number,width:number,lap:number){
  const [x,y,w,h]=p.at;
  const per=length/(b-a), end=Math.min(h,b+lap/per);
  if(end-a<.01)return;
  const cos=Math.cos(angle), sin=-Math.sin(angle);
  c.setTransform(m.a*cos+m.c*sin,m.b*cos+m.d*sin,m.c*cos-m.a*sin,m.d*cos-m.b*sin,m.a*from.x+m.c*from.y+m.e,m.b*from.x+m.d*from.y+m.f);
  c.drawImage(img,x,y+a,w,end-a,-p.x*width,0,w*width,(end-a)*per);
}
const back2=(c:Ctx,m:Base)=>c.setTransform(m.a,m.b,m.c,m.d,m.e,m.f);

const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);};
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
  const start=polar(q.root,a1,-m0/s1), base=c.getTransform();
  strip(c,base,img,p,0,m1-rho*s1,start,a1,(m1-rho*s1)/s1,width,.6);
  if(rho){
    const p0=polar(q.joint,a1,-rho), p2=polar(q.joint,a2,rho);
    const n=Math.max(3,Math.ceil(turn/.11)), lap=.4+turn/n*5.5;
    for(let i=0;i<n;i++){
      const t=i/n,u=(i+1)/n;
      const at=(t:number)=>({x:(1-t)**2*p0.x+2*t*(1-t)*q.joint.x+t*t*p2.x,y:(1-t)**2*p0.y+2*t*(1-t)*q.joint.y+t*t*p2.y});
      const a=at(t),b=at(u);
      const row=(t:number)=>t<.5?m1-rho*s1*(1-2*t):m1+rho*s2*(2*t-1);
      strip(c,base,img,p,row(t),row(u),a,direction(a,b),Math.hypot(b.x-a.x,b.y-a.y),width,lap);
    }
  }
  const s=m1+rho*s2;
  strip(c,base,img,p,s,h,polar(q.joint,a2,rho),a2,(h-s)/s2,width,0);
  back2(c,base);
  return a2;
}

function shoe(c:Ctx,img:HTMLCanvasElement,t:Table,q:Chain&Depth,g:number){
  const p=t.shoe, k=.268*q.size;
  c.save();c.translate(q.tip.x,q.tip.y);c.rotate(q.roll*g);
  // Seen from the front a shoe is short, and it points at the viewer.
  c.translate(-(p.at[2]/2-p.x)*k*.55*(1-g),0);c.scale(mix(.6,1,g),mix(1.06,1,g));
  flat(c,img,p,k);c.restore();
}
// A held thing hangs in the fist with its own inertia. The candy sweeps a
// circle in a star jump and in the special move.
function held(c:Ctx,img:HTMLCanvasElement,t:Table,m:Pose,s:Signature,q:Arm,angle:number,still:boolean,g:number){
  const at=polar(q.tip,angle,2.4), turn=tau*s.progress**2*(3-2*s.progress)+s.apex*.7;
  c.save();c.translate(at.x,at.y);
  c.rotate(.12+(angle-.9)*.3+m.cloth*.25+turn*(s.row===3?2:1));
  if(!still&&s.action>.1){
    c.strokeStyle=s.row===3?'#ffcd67':'#ff88b7';c.lineCap='round';c.lineWidth=1.6;
    c.beginPath();c.arc(0,0,17,-3.45,-1.9);c.stroke();
    c.fillStyle='#fff3c9';c.beginPath();c.arc(-16.2,5,1.35,0,tau);c.fill();
  }
  c.scale(mix(.72,1,g),1);flat(c,img,t.prop);
  c.restore();
}
// The case hangs level and lags behind the hand. The special move winds it
// back and swings it through.
function briefcase(c:Ctx,img:HTMLCanvasElement,t:Table,m:Pose,s:Signature,q:Arm,g:number){
  const angle=direction(q.joint,q.tip), at=polar(q.tip,angle,4.4);
  c.save();c.translate(at.x,at.y);
  c.rotate(.16*m.cloth-angle*.3-.95*s.action*Math.sin(tau*(s.progress-.09))+.2*s.accent);
  c.scale(mix(.42,1,g),1);flat(c,img,t.prop);c.restore();
}
// Carrying hand: it lets go of the prop for ropes, walls and water.
const carries=(m:Pose)=>Math.max(m.grip,m.climb,m.swim,m.wall,m.push,m.reach)<.35;

// The hem follows the thighs: it rises over a lifted knee and swings behind.
function skirt(c:Ctx,img:HTMLCanvasElement,p:Part,m:Pose,front:number,rear:number,time:number,still:boolean,form:Round,g:number){
  const {from,to}=columns(form,p.x,g), place=(u:number)=>lookup(u,from,to);
  const [x,y,w,h]=p.at, n=18, waist=p.waist!, long=1.2;
  const float=clamp(m.vertical/11,-.25,.8)*m.air+m.dive*.5+m.twirl*.9;
  for(let i=0;i<n;i++){
    const a=w*i/n, b=Math.min(w,w*(i+1)/n+1), u=(a+b)/2-p.x, v=u/(w/2), left=place(a), right=place(b);
    const lift=clamp(v>0?front*v*.62:rear*-v*.5,0,.6);
    const wave=still?0:Math.sin(time*.09+v*2.6)*(.012+.05*m.gait*m.pace);
    const tall=long*(1-lift-Math.abs(v)*.16*float+wave);
    const wide=1+.07*float+.05*m.gait*m.pace;
    c.drawImage(img,x+a,y,b-a,h,left*K*wide,(waist*(1-tall)-p.y!)*K,(right-left)*K*wide,h*K*tall);
  }
}

function drawArm(c:Ctx,img:HTMLCanvasElement,t:Table,q:Arm&Depth,g:number){
  const angle=limb(c,img,t.arm,q,.262*q.size,3.8);
  c.save();c.translate(q.tip.x,q.tip.y);
  c.rotate(-angle);
  const alpha=c.globalAlpha, wrist=Math.sin(angle);
  // One of two pictures is always solid, so the hand never turns glassy.
  const show=(name:HandShape,share:number,grow=1)=>{
    if(share<.02)return;
    const turn=name==='palm'?(wrist<0?-1:1)*clamp(Math.abs(wrist)*3,.6,1):1;
    c.save();c.globalAlpha=alpha*Math.min(1,share*2);
    c.scale(turn*mix(.84,1,g)*grow,grow);c.rotate(t[name].turn ?? 0);
    flat(c,img,t[name],.27*q.size);c.restore();
  };
  if(q.hand)show(q.hand,1);
  else{
    show('fist',(1-q.over)*(1-q.open));show('fist2',q.over*(1-q.open));
    show('palm',q.open,mix(.78,1,q.open));
  }
  c.restore();
}

// Round parts look the same from picture to picture as long as nobody turns:
// the last ones are kept, one canvas each.
type Turned=ReturnType<typeof roundPart>;
const shelf=new WeakMap<Paint,Map<string,Turned>>();
function kept(p:Paint,name:string,g:number,back:boolean,more:string,w:number,h:number,form:Round,axis:number,draw:(d:Ctx)=>void):Turned{
  let store=shelf.get(p);
  if(!store)shelf.set(p,store=new Map());
  const n=Math.round(g*96), id=name+n+(back?'b':'')+more, old=store.get(id);
  if(old){store.delete(id);store.set(id,old);return old;}
  const [cut,d]=scratch(name+'In',w,h);
  draw(d);
  // The canvas of the oldest picture is used again.
  let own:HTMLCanvasElement|undefined;
  if(store.size>63){const first=store.keys().next().value!;own=store.get(first)!.img;store.delete(first);}
  const made=roundPart(name,cut,w,h,form,axis,n/96,back,own??document.createElement('canvas'));
  store.set(id,made);
  return made;
}

export const canPaint=painted;

// The figure is painted on a sheet of its own first. Shadows of the head, the
// arms and the clothes then fall on the body only, and a fading hero fades as
// one picture instead of showing every part through the next.
const shade=(c:Ctx,alpha:number,draw:()=>void)=>{
  c.save();c.globalCompositeOperation='source-atop';c.strokeStyle='#35122c';c.lineCap=c.lineJoin='round';
  c.globalAlpha=alpha;draw();c.restore();
};
function limbShade(c:Ctx,q:{root:Point;joint:Point;tip:Point},dx:number,dy:number,wide:number,from=0){
  const a=tween(q.root,q.joint,from);
  for(const w of [wide+3,wide]){
    c.lineWidth=w;c.beginPath();c.moveTo(a.x+dx,a.y+dy);
    c.quadraticCurveTo(q.joint.x+dx,q.joint.y+dy,q.tip.x+dx,q.tip.y+dy);c.stroke();
  }
}

export function drawPainted(r:Renderer,row:number,id:number,width:number,height:number,progress:number,powered:boolean){
  const p=figureOf(row,id>=4,r.heroOutfit)!, t=p.table, screen=r.ctx, m=r.heroPose!, style=styles[(['lea','fiona','stephan','vio'] as const)[row]];
  if(!p.near)prepare(p);
  K=p.unit;
  const time=r.poseTime, still=r.stillScenery;
  const breath=still?0:Math.sin(time*.053);
  const s=signature(m,row,id>=4,progress,powered);
  const bonesNow=skeleton(m,style,s,breath,time,still,{toe:p.toe,spine:t.shirt.spine!*K});
  const {slope,head:headTilt}=bonesNow;
  // The head goes first in a turn, and at rest it looks around a little.
  const swap=.5+.5*facing(m.yaw), body=quarter*facing(m.yaw)+m.spin, seen=views(body);
  const rest=(1-m.gait)*(1-m.air);
  const look=(still?0:.17*Math.sin(time*.0127)*Math.sin(time*.0071+1)*rest)+.2*Math.sin(m.beat)*(m.dance*.6+m.cheer)
    -.1*Math.sin(m.cycle*tau)*m.gait*m.pace;
  const gaze=quarter*(facing(m.yaw,1.6)+look*(1-Math.min(1,Math.abs(m.yaw)*2))-.5*m.gym)+m.spin;
  const twist=Math.sin(m.cycle*tau+.06)*m.gait*(.09+.15*m.pace);
  const main=turned(bonesNow,swap,seen[0],m.twirl*9);
  const nod=Math.sin(wrap(gaze))/Math.sin(quarter), turn=(nod<0?-1:1)*(.8+.2*Math.min(1,Math.abs(nod)));

  const hop=height*.21*s.hop+m.cheer*13*Math.abs(Math.sin(m.beat))+m.up;
  const at=(v:Point)=>({x:v.x*seen[0].side,y:v.y});
  const neck=at(main.neck), crown=polar(neck,Math.PI-headTilt*nod,p.crown*K);
  const worldY=(q:Point)=>Math.cos(slope)*q.y+Math.sin(slope)*q.x;
  const clearance=r.lowCeiling?height:mix(87,64,m.crouch)*m.size;
  const scale=Math.min(m.size,clearance/Math.max(1,-worldY(crown)));
  const bend=m.stretch*(1-m.gym)*(1-m.tuck)*(1-m.faint), tallness=1+bend, slim=1-bend*.7;
  const anchor=r.heroAnchor, middle=tween(neck,crown,.48);
  // Somersaults turn around the belt. A cartwheel or a handstand rests on
  // whatever is lowest: a shoe, a hand, never the head.
  const turn0=m.flip+m.over, rock=(q:Point)=>{
    const y=q.y+38;
    return {x:q.x*Math.cos(turn0)-y*Math.sin(turn0),y:q.x*Math.sin(turn0)+y*Math.cos(turn0)-38};
  };
  let carry=0;
  if(m.over&&m.support>.01){
    const points:Point[]=[];
    for(const q of [main.near,main.far])for(const [x,y] of [[-5,bones.sole],[p.toe,bones.sole]]){
      const c=Math.cos(q.roll),d=Math.sin(q.roll);
      points.push({x:q.tip.x+x*c-y*d,y:q.tip.y+x*d+y*c});
    }
    for(const q of [main.nearArm,main.farArm])points.push(polar(q.tip,Math.atan2(q.tip.x-q.joint.x,q.tip.y-q.joint.y),5));
    let sum=0;
    for(const q of points)sum+=Math.exp(rock({x:q.x*seen[0].side,y:q.y}).y*1.6);
    carry=-Math.log(sum)/1.6*m.support*Math.min(1,m.gym*1.4);
  }
  const over=(q:Point)=>{const v=rock(q);return {x:v.x,y:v.y+carry};};
  const top=over(middle), half=Math.abs(crown.y-neck.y);
  anchor.active=!r.playerFlipAngle && !m.over;
  anchor.headX=(top.x*Math.cos(slope)-top.y*Math.sin(slope))*scale*slim*r.heroFacing;
  anchor.eyeY=height-hop+worldY(top)*scale*tallness-.08*half*scale;
  anchor.neckY=anchor.eyeY+.56*half*scale;
  anchor.crownY=anchor.eyeY-.44*half*scale;
  anchor.turn=turn;
  anchor.tilt=(headTilt*nod+slope+turn0)*r.heroFacing;
  anchor.handX=main.farArm.tip.x*seen[0].side*scale*r.heroFacing;
  anchor.handY=m.reach>.2 ? height+main.farArm.tip.y*scale : 0;

  // The sheet shares the pixel grid of the screen, so nothing gets blurred.
  // Upright it only spans the figure, in a somersault the full circle.
  const T=screen.getTransform(), round=m.over!==0||m.flip!==0||r.playerFlipAngle!==0;
  const [x0,x1,y0,y1]=round?[-98,98,-140,60]:[-62,62,r.heroOutfit?.hat?-128:-116,15];
  let left=Infinity,right=-Infinity,upper=Infinity,lower=-Infinity;
  for(const u of [x0,x1])for(const v of [y0,y1]){
    const x=width/2+u*scale, y=height-hop+v*scale, px=T.a*x+T.c*y+T.e, py=T.b*x+T.d*y+T.f;
    left=Math.min(left,px);right=Math.max(right,px);upper=Math.min(upper,py);lower=Math.max(lower,py);
  }
  left=Math.floor(left);upper=Math.floor(upper);
  const broad=Math.ceil(right-left)+1, tall=Math.ceil(lower-upper)+1;
  const place=(c:Ctx)=>{
    c.save();c.translate(width/2,height-hop);
    c.scale(scale*slim,scale*tallness);c.rotate(slope);
    if(turn0){c.translate(0,carry-38);c.rotate(turn0);c.translate(0,38);}
  };
  // Wings grow from the back: one is seen from the side, both from the front.
  const mantle=()=>{
    if(!r.heroMantle)return;
    const back=tween(main.hip,main.neck,.62), g=clamp(Math.abs(main.r));
    place(screen);screen.scale(seen[0].side,1);
    screen.translate(back.x-2*main.r,back.y);screen.rotate(main.chest+m.slide*1.9);
    for(const wide of [mix(.85,1,g),-.85*(1-g)]){
      if(Math.abs(wide)<.05)continue;
      screen.save();screen.scale(wide,1);screen.translate(-52*.44,-80*.46);
      r.heroMantle(screen,52,80);screen.restore();
    }
    screen.restore();
  };
  if(!seen[0].back)mantle();
  if(m.swirl>.03){
    // Two ribbons follow the shoes around the belt.
    place(screen);screen.lineCap='round';
    for(const [q,color] of [[main.near,'#ff5fb4'],[main.far,'#ffd34d']] as const){
      const x=q.tip.x*seen[0].side, y=q.tip.y+38, ray=Math.hypot(x,y)+3, at=Math.atan2(y,x), way=m.over<0?-1:1, n=7;
      screen.strokeStyle=color;
      for(let i=0;i<n;i++){
        const a=at-way*(.12+i*.2*m.swirl), b=at-way*(.12+(i+1)*.2*m.swirl);
        screen.globalAlpha=.85*m.swirl*(1-i/n);screen.lineWidth=5.4*(1-i/n)+.8;
        screen.beginPath();screen.arc(0,-38,ray+Math.sin(i*1.1+time*.3)*1.6,a,b,way>0);screen.stroke();
      }
    }
    screen.restore();
  }
  for(const view of seen){
    if(view.alpha<.02)continue;
    const [sheet,c]=scratch('sheet',broad,tall);
    c.setTransform(T.a,T.b,T.c,T.d,T.e-left,T.f-upper);
    c.imageSmoothingEnabled=true;
    place(c);
    c.save();c.scale(view.side,1);
    figure(c,r,{p,id,row,m,s,view,q:view===seen[0]?main:turned(bonesNow,swap,view,m.twirl*9),gaze:gaze*view.side,twist,headTilt,time,still});
    c.restore();
    // Daylight from above: warm on the head, cooler towards the shoes.
    c.globalCompositeOperation='source-atop';
    const light=c.createLinearGradient(-14,-80,10,0);
    light.addColorStop(0,'rgba(255,240,205,.13)');light.addColorStop(.4,'rgba(255,240,205,0)');
    light.addColorStop(.55,'rgba(38,20,66,0)');light.addColorStop(1,'rgba(38,20,66,.2)');
    c.fillStyle=light;c.fillRect(-46,-98,92,102);
    c.restore();
    screen.save();screen.setTransform(1,0,0,1,0,0);screen.globalAlpha*=view.alpha;
    const guard=r.heroGuard, tone=guard||LOOKS[r.currentTheme as ThemeName]?.rim;
    if(tone&&(guard||r.quality!=='low')&&view===seen[0]){
      // Only behind the first picture: over it the light would veil the figure.
      // The lamp of this world draws a fine line of light around the figure.
      const [edge,e]=scratch('edge',broad,tall), wide=(guard?1.35+.3*Math.sin(r.poseTime*.1):.95)*Math.hypot(T.a,T.b), a=screen.globalAlpha;
      e.drawImage(sheet,0,0,broad,tall,0,0,broad,tall);
      e.globalCompositeOperation='source-in';e.fillStyle=tone;e.fillRect(0,0,broad,tall);
      for(let i=0;i<4;i++){
        // It falls from above: bright on head and shoulders, faint at the shoes.
        const u=Math.cos(i*tau/4+.55),v=Math.sin(i*tau/4+.55);
        screen.globalAlpha=a*(guard?.5:.62-.3*v);
        screen.drawImage(edge,0,0,broad,tall,left+u*wide,upper+v*wide-.25*wide,broad,tall);
      }
      screen.globalAlpha=a;
    }
    screen.drawImage(sheet,0,0,broad,tall,left,upper,broad,tall);
    screen.restore();
  }
  if(seen[0].back)mantle();
}

type Scene={p:Paint;id:number;row:number;m:Pose;s:Signature;view:View;q:ReturnType<typeof turned>;
  gaze:number;twist:number;headTilt:number;time:number;still:boolean};

// One picture of the figure. The canvas is mirrored for the other side, so in
// here the hero always looks to the right, to the front or away.
function figure(c:Ctx,r:Renderer,{p,id,row,m,s,view,q,gaze,twist,headTilt,time,still}:Scene){
  const t=p.table, near=p.near!, far=p.far!, form=p.form;
  const {hip,mid,neck,pelvis,chest,nearArm,farArm,back}={...q,back:view.back};
  const g=clamp(Math.abs(q.r)), front=view.angle/quarter;
  const tilt=headTilt*Math.sin(gaze)/Math.sin(quarter);
  // Two faces are never mixed: right at the front the closed eyes and the
  // round head carry the change of the picture.
  const heads=views(gaze).filter((v,i)=>!i||v.back||v.angle>quarter), away=heads[0].back;
  // The side turned away is cooler and out of the light.
  const dark=clamp(q.r)**2*(3-2*clamp(q.r));
  const dim=(draw:(img:HTMLCanvasElement)=>void)=>{
    if(dark<.98)draw(near);
    if(dark>.02){const a=c.globalAlpha;c.globalAlpha=a*dark;draw(far);c.globalAlpha=a;}
  };
  const mane=()=>{
    if(!t.hair)return;
    // From the front the hair is seen on both sides of the neck.
    const lead=heads[0], sway=clamp(Math.sin(lead.angle)/Math.sin(quarter),-.2,1.25);
    if(!away){                                  // behind the ear, under the strands
      c.save();c.translate(neck.x,neck.y);c.rotate(tilt);c.fillStyle=p.dark[0];
      c.beginPath();c.ellipse(-8.5*lead.side*sway,-13,5,6.5,0,0,tau);c.fill();c.restore();
    }
    for(const wide of away?(form.tail?[1]:[-1,1]):[-clamp(1.15-sway*1.5),1]){
      if(Math.abs(wide)<.05)continue;
      c.save();c.translate(neck.x-(away&&!form.tail?wide*6.5:0),0);c.scale(away?wide:lead.side*wide,1);c.translate(-neck.x,0);
      hair(c,near,t,m,neck,headTilt*sway,time,still,away?0:sway,away);
      c.restore();
    }
    if(away)return;
    // Hair fills the gap between ear and neck, however far the ends fly.
    c.save();c.translate(neck.x,neck.y);c.rotate(tilt);c.fillStyle=p.dark[1];
    c.beginPath();c.ellipse(-2.4*lead.side*sway,-5.5,5.6*(1-m.gym*.6),8*(1-m.gym*.6),.15*lead.side*sway,0,tau);c.fill();c.restore();
  };
  if(!away)mane();
  c.save();c.translate(neck.x,neck.y);c.rotate(tilt*.7+chest*.3);
  if(t.strand && g>.75 && !back && (headTilt*1.0>-.5+q.chest))flat(c,near,t.strand);
  c.restore();
  // Whoever carries something keeps it in the same hand. Only in a change of
  // direction it moves over to the other one.
  const carry=t.prop && carries(m), bag=row===2, stays=smooth((q.own-.3)/.4);
  const carried=(arm:Arm&Depth,share:number)=>{
    if(!carry||share<.02)return;
    if(share>.5)arm.hand='hold';
    c.save();c.globalAlpha*=share;
    if(bag){
      // The case stands on the ground, never in it.
      const y=mix(Math.min(arm.tip.y,-21.5),arm.tip.y,m.air);
      if(y<arm.tip.y && g>.95)Object.assign(arm,hinge(arm.root,{x:arm.tip.x,y},bones.arm,-1));
      briefcase(c,near,t,m,s,arm,g);
    }else held(c,near,t,m,s,arm,direction(arm.joint,arm.tip),still,g);
    c.restore();
  };
  // On the run the carried thing is held up, or the other fist would hide it
  // for a moment at every step.
  if(carry&&!bag){
    const up=m.gait*(1-m.air)*stays*g;
    if(up>.01){
      const {root,tip}=farArm, len=Math.hypot(farArm.joint.x-root.x,farArm.joint.y-root.y);
      Object.assign(farArm,hinge(root,{x:tip.x+4.5*up,y:tip.y-8*up},len,-1));
    }
  }
  const worn=r.heroOutfit, behind=()=>{
    if(!worn?.back)return;
    const at=tween(hip,neck,worn.back==='ruecken-umhang'?.97:worn.back==='ruecken-rucksack'?.86:.72);
    c.save();c.translate(at.x-(worn.back==='ruecken-umhang'?1.2:2.6)*q.r,at.y);c.rotate(chest*.8);
    backwear(c,worn.back,g,back,m,time,still);c.restore();
  };
  if(!back)behind();
  const reachFar=()=>{
    carried(farArm,bag?1-stays:stays);
    dim(img=>drawArm(c,img,t,farArm,g));
  };
  const reachNear=()=>{
    carried(nearArm,bag?stays:1-stays);
    if(!back)shade(c,.12,()=>limbShade(c,nearArm,1.2,2.2,6,.2));
    drawArm(c,near,t,nearArm,g);
  };
  // From the front both arms hang before the trunk, from behind neither does.
  const open=!back && front<.34, shut=back && Math.PI-view.angle<.3;
  if(!open)reachFar();
  if(shut)reachNear();
  if(t.bow && !back){
    const [u,v]=t.bow.hang!;
    c.save();c.translate(hip.x,hip.y);c.rotate(pelvis);c.translate(u*K*q.r,v*K);
    c.rotate(m.cloth*.35+(still?0:Math.sin(time*.08)*.05));c.scale(mix(.6,1,g),1);flat(c,near,t.bow);
    c.restore();
  }
  // The leg in front covers the other one.
  const farLeg=()=>{dim(img=>{limb(c,img,t.leg,q.far,K*q.far.size);shoe(c,img,t,q.far,g);});};
  const nearLeg=()=>{
    if(g>.5)shade(c,.1,()=>limbShade(c,q.near,-1.3,1.2,8.4,.35));
    limb(c,near,t.leg,q.near,K*q.near.size);shoe(c,near,t,q.near,g);
  };
  const crossed=front<.34 && q.far.depth>q.near.depth;
  if(crossed)nearLeg();else farLeg();
  if(t.hips){
    const [x,y,w,h]=t.hips.at;
    const b=kept(p,'hips',q.r,back,'',w,h,form.hips!,t.hips.x,d=>d.drawImage(near,x,y,w,h,0,0,w,h));
    c.save();c.translate(hip.x,hip.y);c.rotate(pelvis);
    c.drawImage(b.img,0,0,b.w,h,-b.half*K,-t.hips.y!*K,b.w*K,h*K);c.restore();
  }
  if(crossed)farLeg();else nearLeg();
  if(t.skirt && !(back&&t.bow)){
    const swing=[q.near,q.far].map(v=>Math.sin(direction(v.root,v.joint)-pelvis));
    c.save();c.translate(hip.x,hip.y);c.rotate(pelvis*.8+m.cloth*.1*q.r);
    skirt(c,near,t.skirt,m,Math.max(...swing),Math.max(...swing.map(v=>-v)),time,still,form.skirt!,Math.min(1.1,q.r));
    c.restore();
  }
  c.save();c.translate(neck.x,neck.y);c.rotate(tilt*.5+chest*.5);
  flat(c,near,t.neck);c.restore();
  // The hem of the shirt darkens the waistband below it.
  if(!t.skirt)shade(c,.09,()=>{
    const y=(t.shirt.at[3]-t.shirt.y!)*K, wide=t.shirt.at[2]*K*.4;
    c.translate(hip.x,hip.y);c.rotate(pelvis);
    for(const w of [5,2.6]){c.lineWidth=w;c.beginPath();c.moveTo(-wide,y);c.lineTo(wide,y);c.stroke();}
  });
  {
    const [x,y,w,h]=t.shirt.at, lit=Math.round(r.heroLight*8);
    const b=kept(p,'shirt',Math.min(1.35,q.r)+twist,back,''+lit,w,h,form.shirt,t.shirt.x,d=>{
      d.drawImage(near,x,y,w,h,0,0,w,h);
      if(lit){d.globalAlpha=lit/8*.83;d.drawImage(p.rim!,x,y,w,h,0,0,w,h);}
    });
    shirt(c,b.img,{...t.shirt,at:[0,0,b.w,h],x:b.half},hip,mid,neck,pelvis,chest);
  }
  if(open)reachFar();
  if(worn?.neck){c.save();c.translate(neck.x,neck.y+1.5);c.rotate(chest*.8);neckwear(c,worn.neck,q.r,clamp(-m.cloth*.8,-.9,.9),back);c.restore();}
  // The head throws a soft shadow on neck and chest.
  shade(c,.1,()=>{
    const chin=polar(neck,Math.PI-tilt,9);
    c.fillStyle='#35122c';
    for(const k of [1,.78]){c.beginPath();c.ellipse(chin.x+g,chin.y+4,13*k,11.5*k,tilt,0,tau);c.fill();}
  });
  if(back)behind();
  if(away&&!form.tail)mane();
  for(const v of heads)if(v.alpha>=.02){
    c.save();c.translate(neck.x,neck.y);c.rotate(tilt);c.scale(v.side,1);c.globalAlpha*=v.alpha;
    skull(c,r,p,id,row,m,s,v,time,still);c.restore();
  }
  if(away&&form.tail)mane();                       // the ponytail hangs over the head
  if(t.bow && back){
    c.save();c.translate(hip.x,hip.y+t.bow.hang![1]*K);c.rotate(m.cloth*.35);c.scale(.9,1);flat(c,near,t.bow);c.restore();
  }
  if(!shut)reachNear();
}

// Head with face, turned to the viewer or away.
function skull(c:Ctx,r:Renderer,p:Paint,id:number,row:number,m:Pose,s:Signature,v:View,time:number,still:boolean){
  const t=p.table, {cap,head}=p.form, [x,y,w,h]=t.head.at, ax=t.head.x, ay=t.head.y!;
  const g=Math.min(1.45,v.angle/quarter), plain=p.bare;
  const [mood,much]=!v.back&&(!still||m.hurt>.3||m.faint>.3)?face(t,m,time,Math.max(m.gym,m.salto,m.scale,m.sit),row):['',0];
  const lit=plain?0:Math.round(r.heroLight*8);
  const paint=(d:Ctx)=>{
    if(plain)d.drawImage(plain,0,0);else d.drawImage(p.near!,x,y,w,h,0,0,w,h);
    if(mood){d.save();d.translate(ax,ay);d.globalAlpha=much/8;flat(d,p.near!,t[mood],1);d.restore();}
    if(lit){d.globalAlpha=lit/8*.8;d.drawImage(p.rim!,x,y,w,h,0,0,w,h);}
  };
  const wide=head.front[head.front.length-1];
  if(v.back){
    const ball=p.nape!, crown=-h*(cap?.79:.985)*K, ears=p.form.ears;
    if(ears)for(const side of [-1,1]){
      c.save();c.scale(side,1);
      c.drawImage(p.near!,x+ears[0],y+ears[1],ears[2]-ears[0],ears[3]-ears[1],-(wide+4)*K,(ears[1]-ay)*K,(ears[2]-ears[0])*K,(ears[3]-ears[1])*K);
      c.restore();
    }
    // The parting wanders while the head turns.
    const part=wide*(1-.45*Math.sin(v.angle));
    c.drawImage(ball,0,0,wide,ball.height,-wide*K,crown,part*K+.1,ball.height*K);
    c.drawImage(ball,wide,0,wide,ball.height,(part-wide)*K,crown,(2*wide-part)*K,ball.height*K);
  }else{
    if(cap && g<.9){
      // Hair under the cap, which slides away from its painted place.
      const shift=mix(0,(head.at[0]+head.at[head.at.length-1])/2-ax,g);
      c.fillStyle=p.dark[2];
      c.beginPath();c.ellipse(shift*K,-h*.5*K,wide*.84*K,h*.265*K,0,0,tau);c.fill();
    }
    const b=kept(p,'head',g,false,mood+much+'/'+lit,w,h,head,ax,paint);
    c.save();
    if(g<.7){
      // The hair that lay behind the ear now forms the rim of a round head.
      const loose=1+.9*Math.max(0,g/.7)**3, first=head.at[0], last=head.at[head.at.length-1];
      c.beginPath();c.ellipse(((first+last)/2-ax)*K*g*.5,-h*.5*K,wide*1.02*loose*K,h*.505*loose*K,0,Math.PI,tau);
      c.lineTo(60,20);c.lineTo(-60,20);c.clip();
    }
    c.drawImage(b.img,0,0,b.w,h,-b.half*K,-ay*K,b.w*K,h*K);
    c.restore();
  }
  const worn=r.heroOutfit;
  if(worn?.glasses)glassesOn(c,p,worn.glasses,v,K);
  if(worn?.hat)hatOn(c,p,worn.hat,v,K);
  else if(cap){
    const side=v.back?0:g;
    c.save();c.translate(mix(0,cap.x-ax,side)*K,(cap.y-ay)*K);c.rotate(cap.tilt*(1-side));
    c.drawImage(p.cap!,-cap.x*K,-cap.y*K,w*K,h*K);c.restore();
  }
}

// The strongest feeling wins and fades over the resting face, so that two
// expressions never mix.
function face(t:Table,m:Pose,time:number,stunt:number,row:number):[string,number]{
  const quick=(v:number)=>clamp(v*3.2-.6);
  const phase=time%197, second=phase>=14 && time%591<197 ? phase-14 : 99;
  const lids=Math.max(phase<8?Math.sin(phase*Math.PI/8):0, second<8?Math.sin(second*Math.PI/8):0);
  const falling=m.air*m.plunge*(1-m.glide)*(1-m.swim)*(1-m.dive);
  const feelings:[string,number][]=[
    ['fright',Math.max(quick(m.hurt),quick(m.recoil),quick(m.balance*.8),falling*.95,quick(m.impact*.8),quick(m.faint))],
    ['laugh',Math.max(quick(m.delight*(1-m.gait)*(1-m.air)),quick(m.idle),m.dive,quick(m.slide*.9),quick(m.cheer),quick(m.greet),quick(m.finish),quick(m.bounce*m.air))],
    ['blink',Math.max(quick(m.load*.75),lids)],
    ['joy',Math.max(stunt,quick(m.delight),m.leap*m.air,m.glide,m.twirl,m.tuck,quick(m.dance*(row===2?0:1)),m.grip,clamp((m.pace-.6)*4)*m.gait)],
  ];
  const [name,k]=feelings.find(f=>f[1]>.04) ?? ['',0];
  const step=Math.round(clamp(k)*8);
  return step&&t[name]?[name,step]:['',0];
}

function shirt(c:Ctx,img:HTMLCanvasElement,p:Part,hip:Point,mid:Point,neck:Point,pelvis:number,chest:number){
  const n=clamp(Math.ceil(Math.abs(chest-pelvis)*11)+2,3,9),h=p.at[3], total=p.y!, low={x:hip.x,y:hip.y};
  const top=polar(neck,Math.PI-chest,(total-p.spine!)*K);
  const base=c.getTransform();
  const at=(u:number)=>({x:(1-u)**2*top.x+2*u*(1-u)*mid.x+u*u*low.x,y:(1-u)**2*top.y+2*u*(1-u)*mid.y+u*u*low.y});
  for(let i=0;i<n;i++){
    const u=i/n*h/total, v=(i+1)/n*h/total, a=at(u), b=at(v);
    const angle=direction(a,b), fold=Math.abs(shorter(angle,direction(b,at(v+h/total/n)))-angle);
    strip(c,base,img,p,h*i/n,h*(i+1)/n,a,angle,Math.hypot(b.x-a.x,b.y-a.y),K,.5+fold*12);
  }
  back2(c,base);
}

// Long hair as one ribbon that hangs from the back of the head. Speed bends it
// back, a fall lifts it, and a slow wave runs through it.
function hair(c:Ctx,img:HTMLCanvasElement,t:Table,m:Pose,neck:Point,tilt:number,time:number,still:boolean,g=1,away=false){
  // Turning over, the hair streams away from the body.
  const thrown=1.8*(.5-.5*Math.cos(m.over))*m.gym+.9*(.5-.5*Math.cos(m.flip));
  const p=t.hair, n=thrown>.15?22:9, h=p.at[3], step=h/n*K;
  const u=(away?p.x-p.at[2]/2:p.root![0]*g)*K, v=p.root![1]*K, flow=p.flow!;
  const at={x:neck.x+u*Math.cos(tilt)-v*Math.sin(tilt),y:neck.y+u*Math.sin(tilt)+v*Math.cos(tilt)};
  const fall=clamp(m.vertical/12,-.35,1)*m.air*.75+m.dive*.4;
  const base0=c.getTransform();
  // Root, middle and tips follow one after the other.
  const chain=(u:number)=>clamp((u<.5?mix(m.hair,m.cloth,u*2):mix(m.cloth,m.tress,u*2-1))*1.15+fall,-.7,1.4);
  for(let i=0;i<n;i++){
    const s=(i+.5)/n, f=s*(flow.length-1), j=Math.floor(f);
    const base=mix(flow[j],flow[j+1],f-j);
    const wave=still?0:Math.sin(time*.07-s*3.4)*(.035+.05*m.gait*m.pace)*s;
    const pull=chain(s);
    // The head carries the root, gravity takes over towards the tips.
    const angle=base*g-tilt*(1-s*.75)-pull*s**1.25*1.05*g-wave-thrown*Math.min(1,.45+s*1.2);
    strip(c,base0,img,p,h*i/n,h*(i+1)/n,at,angle,step,K,1.4+Math.abs(pull)*1.8+thrown*2.2);
    const next=polar(at,angle,step);at.x=next.x;at.y=next.y;
  }
  back2(c,base0);
}

import { clamp, mix, styles } from '../heroMotion';
import type { Renderer } from '../renderer';

type Ctx=CanvasRenderingContext2D;
type Point={x:number;y:number};
type Pose=NonNullable<Renderer['heroPose']>;
type Color=[string,string,string];
type Rect=[number,number,number,number];
type Costume={
  name:keyof typeof styles; height:number; spine:number; hip:number; neck:number;
  head:string; shirt:string; shoe:Rect; hand:Rect; sleeve:Rect; pants:Rect; locks?:Rect;
  skin:Color; top:Color; shorts:Color; sole:string;
};

// Traces in the original portrait sheet's coordinate system (Stephan has a
// separate 1254 px atlas). Keep the original features, clothing and footwear.
const costumes:Costume[]=[
  {name:'lea',height:295,spine:164,hip:217,neck:132,
   head:'M40 0H245V120Q201 132 183 126L181 141L155 133Q132 134 119 197H40Z',
   shirt:'M154 128L193 136L197 166L201 207L204 215L134 216L145 174L142 146Z',
   sleeve:[134,141,20,25],pants:[152,213,38,28],locks:[62,88,68,109],
   shoe:[166,277,49,36],hand:[119,207,29,33],skin:['#98411e','#ed924b','#ffd18a'],top:['#b17f53','#f5e1c0','#fffaf0'],
   shorts:['#b98962','#ebcc9d','#fff3d4'],sole:'#24a2be'},
  {name:'fiona',height:290,spine:166,hip:221,neck:141,
   head:'M42 0H248V134L177 140L174 148L148 139Q125 144 116 178H42Z',
   shirt:'M146 137L179 143L195 168L194 198L199 216L130 220L144 175L135 157Z',
   sleeve:[125,148,21,29],pants:[147,214,44,28],locks:[68,92,55,80],
   shoe:[168,278,46,34],hand:[111,209,32,33],skin:['#a24621','#f29a56','#ffd593'],top:['#281d27','#453640','#67515a'],
   shorts:['#a12546','#f25b79','#ff9ba5'],sole:'#1261d6'},
  {name:'stephan',height:395,spine:73,hip:258,neck:151,
   head:'M0 0H143V155L84 158L42 149L0 130Z',
   shirt:'M43 145L97 150L109 180L102 208L104 252L36 268L30 167Z',
   sleeve:[14,175,25,53],pants:[76,260,30,91],
   shoe:[76,350,64,44],hand:[6,255,45,47],skin:['#843619','#d98048','#ffbd87'],top:['#172234','#385275','#8295a6'],
   shorts:['#754029','#bc7e40','#edb774'],sole:'#694438'},
  {name:'vio',height:302,spine:144,hip:222,neck:141,
   head:'M47 0H239V171L172 163L160 139L136 137Q103 140 95 166H47Z',
   shirt:'M128 134L156 138L174 171L165 191L173 218L111 220L122 185L110 161Z',
   sleeve:[101,157,24,39],pants:[143,219,23,61],locks:[74,77,43,86],
   shoe:[139,282,57,31],hand:[88,213,34,32],skin:['#933722','#e98b5a','#ffc391'],top:['#932e2b','#df5f4b','#ff9a6b'],
   shorts:['#1b2436','#344561','#627390'],sole:'#df6453'},
];

function cut(img:HTMLImageElement,row:number,mask:string) {
  const cv=document.createElement('canvas'),dad=row===2;
  cv.width=dad?143:252;cv.height=dad?275:226;
  const c=cv.getContext('2d')!,scale=img.naturalWidth/(dad?1254:2304);
  c.clip(new Path2D(mask));
  c.drawImage(img,(dad?163:0)*scale,(dad?11:row*320)*scale,
    cv.width*scale,cv.height*scale,0,0,cv.width,cv.height);
  return cv;
}

// Small reusable shaded surfaces instead of per-joint gradients per frame.
function segmentTexture(colors:Color, fabric?:HTMLCanvasElement){
  const cv=document.createElement('canvas');cv.width=48;cv.height=100;
  const c=cv.getContext('2d')!,gradient=c.createLinearGradient(0,0,48,0);
  gradient.addColorStop(0,colors[0]);gradient.addColorStop(.4,colors[1]);
  gradient.addColorStop(.73,colors[2]);gradient.addColorStop(1,colors[1]);
  c.fillStyle=gradient;
  c.beginPath();c.moveTo(1,21);c.bezierCurveTo(1,-6,47,-6,47,21);
  c.bezierCurveTo(47,45,40,60,42,83);
  c.bezierCurveTo(42,104,6,104,6,83);c.closePath();c.fill();
  if(fabric){
    c.clip();
    c.globalAlpha=.74;
    c.drawImage(fabric,0,0,48,100);
    const shade=c.createLinearGradient(0,0,0,100);
    shade.addColorStop(0,'#2d120c70'); shade.addColorStop(.38,'#2d120c00');
    shade.addColorStop(.86,'#fff5ce20');shade.addColorStop(1,'#2d120c60');
    c.fillStyle=shade;c.fillRect(0,0,48,100);
  }
  return cv;
}

function assemble(img:HTMLImageElement,row:number) {
  const look=costumes[row];
  const dad=row===2, scale=img.naturalWidth/(dad?1254:2304);
  function crop([x,y,w,h]:Rect, mask?:'hand'|'shoe'|'locks'){
    const piece=document.createElement('canvas');piece.width=w;piece.height=h;
    const c=piece.getContext('2d')!;
    if(mask==='hand') {
      c.beginPath();c.ellipse(w*.5,h*.52,w*.48,h*.47,0,0,tau);c.clip();
    } else if(mask==='shoe'){
      c.beginPath();c.moveTo(w*.08,h*.13);
      c.quadraticCurveTo(w*.21,-h*.08,w*.59,h*.1);c.lineTo(w,h*.32);
      c.lineTo(w,h);c.lineTo(w*.2,h);c.quadraticCurveTo(-w*.03,h,w*.025,h*.6);c.closePath();c.clip();
    } else if(mask==='locks'){
      c.beginPath();c.ellipse(w*.52,h*.5,w*.48,h*.5,.18,0,tau);c.clip();
    }
    c.drawImage(img,((dad?163:0)+x)*scale,((dad?11:row*320)+y)*scale,w*scale,h*scale,0,0,w,h);
    return piece;
  }
  return {head:cut(img,row,look.head),shirt:cut(img,row,look.shirt),shoe:crop(look.shoe,'shoe'),hand:crop(look.hand,'hand'),
    locks:look.locks && crop(look.locks,'locks'),
    flesh:segmentTexture(look.skin),sleeve:segmentTexture(look.top,crop(look.sleeve)),pants:segmentTexture(look.shorts,crop(look.pants))};
}
type Parts=ReturnType<typeof assemble>;
const parts:Parts[]=[];
const tau=Math.PI*2;
const polar=(p:Point,angle:number,len:number)=>({x:p.x+Math.sin(angle)*len,y:p.y+Math.cos(angle)*len});
const tween=(a:Point,b:Point,t:number)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});

// Two-link inverse kinematics. Bend sign distinguishes elbows from knees.
// Project an unreachable goal back onto the reach circle without stretching.
function hinge(root:Point,goal:Point,len:number,bend:number) {
  const dx=goal.x-root.x,dy=goal.y-root.y;
  const dist=Math.max(.001,Math.hypot(dx,dy));
  const reach=Math.min(dist,2*len);
  const tip={x:root.x+dx*reach/dist,y:root.y+dy*reach/dist};
  const arc=Math.sqrt(Math.max(0,len*len-reach*reach*.25))*bend/dist;
  const joint={x:(tip.x+root.x)*.5+dy*arc,y:(tip.y+root.y)*.5-dx*arc};
  return {joint,tip};
}

function bone(c:Ctx,img:HTMLCanvasElement,start:Point,end:Point,width:number){
  const x=end.x-start.x,y=end.y-start.y;
  c.save();c.translate(start.x,start.y);c.rotate(-Math.atan2(x,y));
  c.drawImage(img,-width*.5,-width*.45,width,Math.hypot(x,y)+width*.88);
  c.restore();
}

// The stance portion is linear in travelled distance. The planted shoe moves
// backwards exactly as fast as the body moves forward. A Hermite return
// matches that same velocity at toe-off and at the next heel strike.
function stride(cycle:number,period:number,stance:number) {
  const f=cycle-Math.floor(cycle),s=clamp((f-stance)/(1-stance));
  return {x:period*(stance*.5-f+s*s*(3-2*s)),arc:Math.sin(Math.PI*s)**2,
    roll:Math.sin(tau*s)};
}

function leg(c:Ctx,a:Parts,look:Costume,m:Pose,hip:Point,side:number,t:number) {
  const style=styles[look.name], adult=look.name==='stephan'||look.name==='vio';
  const step=stride(m.cycle+(side<0 ? .5:0),style.period,.42-.12*m.pace);
  const effort=m.gait*(1-m.brake)*(1-m.slide);
  const kneeLift=step.arc*(6+9*m.pace)*effort;
  const start={x:hip.x+side*2.7,y:hip.y};
  let x=mix(side*5.1,step.x,effort);
  x=mix(x,-side*10-3,m.brake);
  let y= -6-kneeLift;
  let roll=.45*step.roll*effort;
  // Front leg tucks on take-off, extends on approach. The rear leg trails.
  const forward=clamp(.5-m.vertical*.052);
  x=mix(x,side>0 ? 8+forward*6 : -9-forward*6,m.air);
  y=mix(y,-7-(side>0 ? 12*forward:6+5*forward),m.air);
  roll=mix(roll,side>0?-.16:.68,m.air);
  const climb=Math.sin(m.climbCycle*tau)*side;
  x=mix(x,side*3-2,m.climb);
  y=mix(y,-16+climb*8,m.climb);
  x=mix(x,-9+side*5,m.grip);
  y=mix(y,-10+side*4,m.grip);
  x=mix(x,side*6,m.dive);
  y=mix(y,-6,m.dive);
  x=mix(x,side*6+5,m.crouch);
  y=mix(y,-6,m.crouch);
  x=mix(x,19+side*3,m.slide);
  roll=mix(roll,-.6,m.slide);
  x=mix(x,-11+Math.sin(t*.2)*side*7,m.swim);
  y=mix(y,-11+side*Math.cos(t*.2)*4,m.swim);
  roll=mix(roll,.67,m.swim);
  const ground=(1-m.air)*(1-m.swim)*(1-m.climb)*(1-m.grip);
  const slope=clamp(m.slope,-.68,.68)*ground;
  const floor=slope*x;
  y+=floor;
  roll+=Math.atan(slope);
  // Ball of the shoe rolls up at toe-off. Keep contact silhouettes grounded.
  const extension=Math.max(effort,m.air,m.climb,m.swim,m.crouch,m.slide,m.brake,m.grip);
  const length=mix(adult?11.8:10.9,adult?15.6:13.6,extension);
  // Lower the hip-side joint slightly on an extended downhill stance.
  if(ground>.96 && kneeLift<.25) {
    const reachY=Math.sqrt(Math.max(0,4*length*length-(x-start.x)**2));
    start.y+=clamp(y-start.y-reachY,0,3.8);
  }
  const {joint,tip}=hinge(start,{x,y},length,1);
  c.save();
  if(side<0)c.globalAlpha*=.94;
  bone(c,adult?a.pants:a.flesh,start,joint,adult?10.6:9.1);
  bone(c,adult?a.pants:a.flesh,joint,tip,adult?8.2:8);
  if(!adult)bone(c,a.pants,start,tween(start,joint,.48),12.9);
  c.translate(tip.x,tip.y);c.rotate(roll);
  c.fillStyle=look.sole;c.beginPath();c.ellipse(1.7,3.8,6.8,1.9,0,0,tau);c.fill();
  c.drawImage(a.shoe,-6.8,-3.3,adult?15:14,9.3);
  c.restore();
}

function arm(c:Ctx,a:Parts,look:Costume,m:Pose,root:Point,side:number,t:number) {
  const style=styles[look.name],dad=look.name==='stephan';
  const legPhase=(m.cycle+(side<0 ? .5:0))*tau;
  const amount=style.arm*m.gait;
  let swing=.06+side*.12+Math.sin(legPhase-.7)*amount*(.63+.55*m.pace);
  swing=mix(swing,side>0?-1.08:1.75,m.air);
  swing=mix(swing,side>0?1.28:-.75,m.brake);
  swing=mix(swing,side>0?1.6:-.6,m.slide);
  swing=mix(swing,1.37+side*.13,m.wall);
  swing=mix(swing,1.3+side*.25,m.dive);
  const bend=.26+amount*(.68+.46*m.pace)+m.air*.76+m.crouch*.48;
  const len=(dad?11.2:10.4)+m.grip*4.1;
  const elbow=polar(root,swing-bend*.42,len);
  let wrist=polar(elbow,swing+bend*.58,len);
  const cycle=m.climbCycle*tau+(side<0?Math.PI:0);
  wrist=tween(wrist,{x:0,y:-55+10*Math.sin(cycle)},m.climb);
  wrist=tween(wrist,{x:side*2,y:-78},m.grip);
  if(side>0)wrist=tween(wrist,{x:13,y:-64},m.reach);
  const paddle=t*.125+side*Math.PI/2;
  wrist=tween(wrist,polar(root,Math.sin(paddle)*1.6+.6,18),m.swim);
  const {joint,tip}=hinge(root,wrist,len,-1);
  bone(c,dad?a.sleeve:a.flesh,root,joint,8.5);
  bone(c,a.flesh,joint,tip,7.2);
  bone(c,a.sleeve,root,tween(root,joint,dad ? .86 : look.name==='vio' ? .68 : .34),10.2);
  c.save();c.translate(tip.x,tip.y);c.rotate(-swing*.5);
  c.drawImage(a.hand,-4.3,-3.8,8.9,9.3);
  c.restore();
}

function trail(c:Ctx,a:Parts,look:Costume,m:Pose,neck:Point,hip:Point,t:number){
  const gust=Math.sin(t*.07)*.045;
  if(a.locks){
    c.save();c.translate(neck.x-9,neck.y-10);c.rotate(m.hair*.72+gust);
    c.drawImage(a.locks,-13,-5,15,look.name==='lea'?31:24);
    c.restore();
  }
  c.save();c.translate(hip.x-5,hip.y-8);c.rotate(m.cloth*.63+gust);
  c.fillStyle=look.top[1]; c.beginPath();c.moveTo(3,-6);
  c.quadraticCurveTo(-2,1,-4,6);c.quadraticCurveTo(0,8,5,8);c.fill();c.restore();
}

// All joints are solved in an 80-unit, right-facing, foot-anchored local frame.
// Global mirroring, power-up size and trampoline spins transform the whole rig.
export function drawRig(r:Renderer,row:number,img:HTMLImageElement,width:number,height:number,
    blink:(c:Ctx,row:number,t:number)=>void) {
  const c=r.ctx,m=r.heroPose!,look=costumes[row],style=styles[look.name];
  const a=parts[row]??=assemble(img,row);
  const t=r.poseTime, k=80/look.height;
  const child=row<2;
  const breathe=r.stillScenery?0:Math.sin(t*.053+row);
  const bounce=Math.cos((m.cycle-.17)*tau*2)*m.gait*style.spring;
  const hipHeight=(child?26.4:28.2)-m.spring+breathe*.52-bounce*(.8+1.15*m.pace)
    -m.crouch*11-m.slide*4-m.brake*3-m.turn*2+m.grip*3;
  const clearance=r.lowCeiling ? height+1 : mix(84*m.size,64*m.size,m.crouch);
  const scale=Math.min(m.size,clearance/Math.max(58,hipHeight+(child?53:52)));
  const hip={x:-m.brake*3-m.slide*4,y:-hipHeight};
  const tilt=m.lean+m.crouch*.46-m.slide*.87+m.dive*.2+m.swim*.84-m.grip*.09;
  const neck=polar(hip,Math.PI-tilt,(look.hip-look.neck)*k);
  const headTilt=m.pitch+m.glance*.15+m.hurt*-.25+tilt*.36;
  const headHeight=(look.neck-(row===2?0:315-look.height))*k;
  const anchor=r.heroAnchor;
  anchor.active=!r.playerFlipAngle;
  anchor.headX=(neck.x+Math.sin(headTilt)*headHeight*.48)*scale*r.heroFacing;
  anchor.neckY=height+neck.y*scale;
  anchor.crownY=anchor.neckY-Math.cos(headTilt)*headHeight*scale;
  anchor.eyeY=mix(anchor.crownY,anchor.neckY,.56);
  c.save(); c.translate(width/2,height); c.scale(scale,scale);
  c.imageSmoothingEnabled=true;
  const far=polar(hip,Math.PI-tilt,(look.hip-look.neck)*k-5);
  far.y-=m.grip*5;
  const near={x:far.x-6.3,y:far.y};
  far.x+=5;
  if(!r.stillScenery)trail(c,a,look,m,neck,hip,t);
  arm(c,a,look,m,far,-1,t);
  leg(c,a,look,m,hip,-1,t);
  leg(c,a,look,m,hip,1,t);
  c.save();c.translate(hip.x,hip.y);c.rotate(tilt);
  c.fillStyle=look.shorts[1];c.beginPath();c.ellipse(0,-.8,8.5,4.2,0,0,tau);c.fill();
  c.scale(k,k);c.drawImage(a.shirt,-look.spine,-look.hip);c.restore();
  c.save();c.translate(neck.x,neck.y);c.rotate(headTilt);
  c.fillStyle=look.skin[1];c.fillRect(-3,-4,7,7);
  c.scale(k,k);c.translate(-look.spine,-look.neck);
  c.drawImage(a.head,0,0);
  if(!r.stillScenery){
    c.translate(0,row===2?0:315-look.height);
    blink(c,row,m.hurt>.48?4-row*49:t);
  }
  c.restore();
  arm(c,a,look,m,near,1,t);
  c.restore();
}

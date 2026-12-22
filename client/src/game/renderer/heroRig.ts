import { clamp, mix, styles } from '../heroMotion';
import { arm, legs, polar, signature, tau, tween, type Point, type Signature } from './heroKinematics';
import type { Renderer } from '../renderer';

type Ctx=CanvasRenderingContext2D;
type Pose=NonNullable<Renderer['heroPose']>;
type Color=[string,string,string];
type Rect=[number,number,number,number];
type Costume={
  name:keyof typeof styles; topY:number; spine:number; hip:number; neck:number;
  head:string; shirt:string; shoe:Rect; hand:Rect; sleeve:Rect; pants:Rect; locks?:Rect;
  prop?:string; handle?:[number,number]; skirt?:string; longSleeve?:boolean; leggings?:boolean;
  skin:Color; top:Color; shorts:Color; sole:string;
};

// Traces in the original portrait sheet's coordinate system (Stephan has a
// separate 1254 px atlas). Keep the original features, clothing and footwear.
const costumes:Costume[]=[
  {name:'lea',topY:20,spine:164,hip:217,neck:132,
   head:'M40 0H245V120Q201 132 183 126L181 141L155 133Q132 134 119 197H40Z',
   shirt:'M154 128L193 136L197 166L201 207L204 215L134 216L145 174L142 146Z',
   sleeve:[134,141,20,25],pants:[152,213,38,28],locks:[62,88,68,109],
   shoe:[166,277,49,36],hand:[119,207,29,33],skin:['#98411e','#ed924b','#ffd18a'],top:['#b17f53','#f5e1c0','#fffaf0'],
   shorts:['#b98962','#ebcc9d','#fff3d4'],sole:'#24a2be'},
  {name:'fiona',topY:25,spine:166,hip:221,neck:141,
   head:'M42 0H248V134L177 140L174 148L148 139Q125 144 116 178H42Z',
   shirt:'M146 137L179 143L195 168L194 198L199 216L130 220L144 175L135 157Z',
   sleeve:[125,148,21,29],pants:[147,214,44,28],locks:[68,92,55,80],
   shoe:[168,278,46,34],hand:[111,209,32,33],skin:['#a24621','#f29a56','#ffd593'],top:['#281d27','#453640','#67515a'],
   shorts:['#a12546','#f25b79','#ff9ba5'],sole:'#1261d6'},
  {name:'stephan',topY:0,spine:73,hip:258,neck:151,
   head:'M0 0H143V155L84 158L42 149L0 130Z',
   shirt:'M43 145L97 150L109 180L102 208L104 252L36 268L30 167Z',
   sleeve:[14,175,25,53],pants:[76,260,30,91],
   shoe:[76,350,64,44],hand:[6,255,45,47],skin:['#843619','#d98048','#ffbd87'],top:['#172234','#385275','#8295a6'],
   shorts:['#754029','#bc7e40','#edb774'],sole:'#694438'},
  {name:'vio',topY:13,spine:144,hip:222,neck:141,
   head:'M47 0H239V171L172 163L160 139L136 137Q103 140 95 166H47Z',
   shirt:'M128 134L156 138L174 171L165 191L173 218L111 220L122 185L110 161Z',
   sleeve:[101,157,24,39],pants:[143,219,23,61],locks:[74,77,43,86],
   shoe:[139,282,57,31],hand:[88,213,34,32],skin:['#933722','#e98b5a','#ffc391'],top:['#932e2b','#df5f4b','#ff9a6b'],
   shorts:['#1b2436','#344561','#627390'],sole:'#df6453'},
  // The four star costumes and plush forms use the same local skeleton.
  // Paths are in the first 350×416 region of their original art boards.
  {name:'lea',topY:12,spine:238,hip:260,neck:159,
   head:'M95 0H305V148L253 157L242 169L207 152L174 143Q144 105 165 51Z',
   shirt:'M209 152L245 163L271 190L266 265L205 261L214 229L192 182Z',
   sleeve:[189,184,18,31],pants:[211,270,24,49],shoe:[230,371,64,35],hand:[170,272,34,38],
   longSleeve:true,leggings:true,skin:['#98411e','#ed924b','#ffd18a'],top:['#084394','#0974c6','#41bdea'],
   shorts:['#11164b','#22378c','#f0f3ff'],sole:'#ddd8db'},
  {name:'fiona',topY:6,spine:213,hip:240,neck:166,
   head:'M86 0H268V162L229 171L213 184L184 169Q150 164 152 197H87Z',
   shirt:'M179 163L231 175L249 213L242 244L174 244L185 202L160 179Z',
   skirt:'M149 222L194 228L247 231Q267 259 287 287Q222 330 118 294L135 265L150 252Z',
   prop:'M272 118H319V167L301 189L278 193L270 212L260 211L268 184L254 178Z',handle:[268,206],
   sleeve:[161,177,28,30],pants:[170,314,22,44],shoe:[151,358,67,41],hand:[147,251,39,39],leggings:true,
   skin:['#a24621','#f29a56','#ffd593'],top:['#ca3769','#fb82ad','#dbffe7'],
   shorts:['#814476','#c480bc','#f9c5ed'],sole:'#1466be'},
  {name:'stephan',topY:9,spine:228,hip:286,neck:160,
   head:'M150 0H280V153L239 170L199 162L163 139Z',
   shirt:'M194 154L248 169L269 196L257 246L266 297L181 295L192 248L168 188Z',
   prop:'M118 314L150 314L150 305L185 308L188 316L201 319L196 387L116 379Z',handle:[167,302],
   sleeve:[156,218,23,54],pants:[225,301,30,74],shoe:[220,384,76,30],hand:[146,277,43,39],longSleeve:true,leggings:true,
   skin:['#843619','#d98048','#ffbd87'],top:['#090d1c','#232237','#505166'],
   shorts:['#070913','#222234','#484a60'],sole:'#3c2422'},
  {name:'vio',topY:3,spine:227,hip:265,neck:169,
   head:'M116 0H287V181L245 174L225 188L191 165L162 186H116Z',
   shirt:'M190 164L232 174L263 195L253 235L270 284L182 279L203 232L171 185Z',
   skirt:'M202 232L252 229L278 282L276 294Q227 322 187 284Z',
   prop:'M278 79H330V163L306 168L301 206L287 212L290 168L275 146Z',handle:[296,183],
   sleeve:[161,193,23,18],pants:[228,311,27,45],shoe:[221,363,80,40],hand:[281,161,31,34],leggings:true,
   skin:['#933722','#e98b5a','#ffc391'],top:['#9f332a','#e4644c','#ffa27d'],
   shorts:['#182136','#354261','#686f90'],sole:'#df6453'},
  {name:'fiona',topY:8,spine:248,hip:288,neck:187,
   head:'M120 0H349V187L265 192L247 200L208 188H120Z',
   shirt:'M209 183L270 189L305 278L298 302L180 293L191 238L176 212Z',
   sleeve:[190,205,30,20],pants:[211,292,69,32],shoe:[240,372,89,32],hand:[154,281,55,49],
   skin:['#723413','#ab5725','#de9050'],top:['#93040d','#df0a11','#ff6854'],
   shorts:['#343b47','#526c82','#a4b9c9'],sole:'#e5a56e'},
  {name:'fiona',topY:9,spine:217,hip:313,neck:201,
   head:'M98 0H346V186Q237 235 136 190H98Z',
   shirt:'M180 190L281 191L301 270L280 331L154 343L168 237Z',
   sleeve:[172,218,27,42],pants:[173,326,50,43],shoe:[153,363,93,39],hand:[129,266,53,35],longSleeve:true,leggings:true,
   skin:['#17141d','#352f3f','#726879'],top:['#17141d','#352f3f','#726879'],
   shorts:['#19181f','#322c38','#635565'],sole:'#302632'},
  {name:'fiona',topY:62,spine:117,hip:199,neck:145,
   head:'M39 54H191V150H135L96 141L51 146Z',shirt:'M94 139L141 146L149 197L132 211H80L91 163Z',
   sleeve:[78,161,18,16],pants:[91,201,23,14],shoe:[76,222,31,18],hand:[59,175,25,20],longSleeve:true,leggings:true,
   skin:['#3b5f96','#7ea5d9','#dce9ff'],top:['#3b5f96','#7ea5d9','#dce9ff'],
   shorts:['#385584','#7396ce','#bbd3fa'],sole:'#92aeda'},
];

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

function assemble(img:HTMLImageElement,id:number) {
  const look=costumes[id];
  const normal=id<4 && id!==2, elephant=id===10;
  const scale=img.naturalWidth/(normal?2304:elephant?197:1254);
  const x0=id===2?163:0, y0=id===2?11:normal?id*320:0;
  const w=id===2?143:normal?252:elephant?197:350;
  const h=id===2?395:normal?320:elephant?240:416;
  function cut(path:string){
    const piece=document.createElement('canvas');piece.width=w;piece.height=h;
    const c=piece.getContext('2d')!;
    c.clip(new Path2D(path));
    c.drawImage(img,x0*scale,y0*scale,w*scale,h*scale,0,0,w,h);
    return piece;
  }
  function crop([x,y,w,h]:Rect,mask?:'hand'|'shoe'|'locks'){
    const piece=document.createElement('canvas');piece.width=w;piece.height=h;
    const c=piece.getContext('2d')!;
    if(mask==='hand'||mask==='locks') {
      c.beginPath();c.ellipse(w*.5,h*.5,w*.49,h*.49,0,0,tau);c.clip();
    } else if(mask==='shoe'){
      c.clip(new Path2D('M0 '+h+'V'+h*.39+' Q0 0 '+w*.35+' 0 L'+w+' '+h*.25+' V'+h+'Z'));
    }
    c.drawImage(img,(x0+x)*scale,(y0+y)*scale,w*scale,h*scale,0,0,w,h);
    return piece;
  }
  const pants=segmentTexture(look.shorts,crop(look.pants));
  if(id===4){
    const c=pants.getContext('2d')!;
    c.globalCompositeOperation='source-atop';
    c.fillStyle='#ceeaffbd';c.fillRect(10,0,5,100);
  }
  const front={pants,flesh:segmentTexture(look.skin),sleeve:segmentTexture(look.top,crop(look.sleeve)),
    shoe:crop(look.shoe,'shoe'),hand:crop(look.hand,'hand')};
  // Bake depth once per costume. Two crossing shins must remain distinct
  // without transparent joints or a live canvas filter on each bone.
  function shade(source:HTMLCanvasElement){
    const cv=document.createElement('canvas');
    cv.width=source.width;cv.height=source.height;
    const c=cv.getContext('2d')!;
    c.drawImage(source,0,0);c.globalCompositeOperation='source-atop';
    c.fillStyle='#24183345';c.fillRect(0,0,cv.width,cv.height);
    return cv;
  }
  const back={pants:shade(pants),flesh:shade(front.flesh),sleeve:shade(front.sleeve),
    hand:shade(front.hand),shoe:shade(front.shoe)};
  // A thin directional highlight follows the real head and shoulder masks.
  // Bake each mask once, then vary its intensity as the actor passes a light.
  function rim(piece:HTMLCanvasElement){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const c=cv.getContext('2d')!;
    c.drawImage(piece,0,0);
    c.globalCompositeOperation='destination-out';c.drawImage(piece,4,6);
    c.globalCompositeOperation='source-in';c.fillStyle='#ffedb9';c.fillRect(0,0,w,h);
    return cv;
  }
  const head=cut(look.head),shirt=cut(look.shirt);
  return {head,shirt,headLight:rim(head),shirtLight:rim(shirt),front,back,
    prop:look.prop && cut(look.prop),skirt:look.skirt && cut(look.skirt),
    tail:id===4 ? cut('M75 0H212L197 39Q147 83 180 140L202 147L166 208L167 245H75Z')
      :id===8 ? cut('M72 209H155L170 223L152 301L187 327L187 346H72Z'):undefined,
    locks:look.locks && crop(look.locks,'locks')};
}
type Parts=ReturnType<typeof assemble>;
const parts:Parts[]=[];
const signatureLean=[-.16,-.12,.18,-.21];

function bone(c:Ctx,img:HTMLCanvasElement,start:Point,end:Point,width:number){
  const x=end.x-start.x,y=end.y-start.y;
  c.save();c.translate(start.x,start.y);c.rotate(-Math.atan2(x,y));
  c.drawImage(img,-width*.5,-width*.44,width,Math.hypot(x,y)+width*.86);
  c.restore();
}

function leg(c:Ctx,a:Parts['front'],look:Costume,chain:ReturnType<typeof legs>['near'],toy:boolean) {
  const {root,joint,tip,roll}=chain;
  const trousers=look.leggings||look.name==='stephan'||look.name==='vio';
  const thigh=trousers?a.pants:a.flesh;
  bone(c,thigh,root,joint,toy?13:trousers?10.6:9.1);
  bone(c,thigh,joint,tip,toy?11:trousers?8.35:7.25);
  if(!trousers)bone(c,a.pants,root,tween(root,joint,.44),12.1);
  c.save();c.translate(tip.x,tip.y);c.rotate(roll);
  const len=toy?16:clamp(look.shoe[2]/look.shoe[3]*8.25,12.6,15.2);
  c.fillStyle=look.sole;c.beginPath();c.ellipse(1.7,3.8,len*.44,1.7,0,0,tau);c.fill();
  c.drawImage(a.shoe,-len*.39,-3.3,len,9);
  c.restore();
}

function drawArm(c:Ctx,a:Parts,look:Costume,m:Pose,chain:ReturnType<typeof arm>,toy:boolean,near:boolean,k:number,s:Signature,still:boolean) {
  const part=near?a.front:a.back;
  const prop=look.name==='stephan'?near:!near;
  const {root,joint,tip}=chain;
  const upper=look.longSleeve||look.name==='stephan';
  bone(c,upper?part.sleeve:part.flesh,root,joint,toy?11:8.6);
  bone(c,look.longSleeve?part.sleeve:part.flesh,joint,tip,toy?10:7.35);
  bone(c,part.sleeve,root,tween(root,joint,upper?.9:look.name==='vio'?.67:.36),toy?12:10.1);
  c.save();c.translate(tip.x,tip.y);
  if(prop && a.prop && look.handle){
    const free=1-Math.max(m.grip,m.climb,m.swim,m.wall,m.push,m.reach);
    // Accessories follow the wrist, with inertia. Keep the case level
    // and angle the spoon/lollipop clear of the face on a backswing.
    c.save();c.globalAlpha*=free;
    const swing=m.gait*Math.sin(m.cycle*tau-.54);
    const base=look.name==='stephan'?.16*m.cloth-.32*swing:.38+m.cloth*.29;
    // The suspended case lags the hand. The candy sweeps a circle
    // and the wooden spoon spins around its handle.
    const twirl=look.name==='vio'?2:1;
    const flourish=look.name==='stephan'
      ? -.95*s.action*Math.sin(tau*(s.progress-.09))+.34*s.accent
      : tau*twirl*s.progress**2*(3-2*s.progress)+s.apex*(look.name==='vio'?-1.03:.7);
    c.rotate(base+flourish);
    if(!still && s.action>.1 && look.name!=='stephan'){
      c.strokeStyle=look.name==='vio'?'#ffcd67':'#ff88b7';
      c.lineCap='round';c.lineWidth=1.6;
      c.beginPath();c.arc(0,0,15,-3.45,-1.7);c.stroke();
      c.fillStyle='#fff3c9';
      c.beginPath();c.arc(-15,3,1.35,0,tau);c.fill();
    }
    c.scale(k,k);c.drawImage(a.prop,-look.handle[0],-look.handle[1]);c.restore();
  }
  c.rotate(-Math.atan2(tip.x-joint.x,tip.y-joint.y)*.53);
  const d=toy?11:8.7;
  c.drawImage(part.hand,-d*.5,-d*.43,d,d);
  c.restore();
}

// One articulated body in an 80-unit frame, including the star costumes.
// Rotate the legs in the terrain plane. Counter-rotate the spine to keep
// the centre of mass above the feet, except during a seated slide.
export function drawRig(r:Renderer,row:number,id:number,img:HTMLImageElement,width:number,height:number,
    progress:number,powered:boolean,blink:(c:Ctx,row:number,t:number,m:Pose)=>void) {
  const c=r.ctx,m=r.heroPose!,look=costumes[id],style=styles[costumes[row].name];
  const a=parts[id]??=assemble(img,id);
  const toy=id>=8,adult=!toy&&row>=2;
  const t=r.poseTime, breath=r.stillScenery?0:Math.sin(t*.053+row);
  const top=look.topY;
  const k=(adult?49:50.5)/(look.hip-top);
  const special=signature(m,row,id>=4&&!toy,progress,powered);
  const {hip,near,far}=legs(m,style,adult,breath,special);
  const hop=height*.21*special.hop;
  const wheel=row===0 && (powered || id===4) && progress>0;
  const angle=Math.atan(m.slope)*(1-m.air)*(1-m.climb);
  const tilt=m.lean+m.crouch*.56-m.slide*1.17+m.dive*.31+m.swim*1.02+m.glide*.31
    -m.grip*.09+m.spring*.026-angle*(1-m.slide)*.84
    +special.accent*signatureLean[row];
  const spine=(look.hip-look.neck)*k+breath*.37;
  const neck=polar(hip,Math.PI-tilt,spine);
  const headTilt=(row===2?.29:-.11)*m.idle-.14*m.delight+m.load*.13+m.pitch+m.glance*.15-m.hurt*.21-m.impact*.2+tilt*.31-angle*.58;
  const headHeight=(look.neck-top)*k;
  const crown=polar(neck,Math.PI-headTilt,headHeight);
  const worldY=(p:Point)=>Math.cos(angle)*p.y+Math.sin(angle)*p.x;
  const clearance=r.lowCeiling?height:mix(87,64,m.crouch)*m.size;
  const scale=Math.min(m.size,clearance/Math.max(1,-worldY(crown)));
  const anchor=r.heroAnchor,center=tween(neck,crown,.48);
  anchor.active=!r.playerFlipAngle && !wheel;
  anchor.tilt=anchor.handY=0;anchor.turn=1;
  anchor.headX=(center.x*Math.cos(angle)-center.y*Math.sin(angle))*scale*r.heroFacing;
  anchor.neckY=height-hop+worldY(neck)*scale;
  anchor.crownY=height-hop+worldY(crown)*scale;
  anchor.eyeY=mix(anchor.crownY,anchor.neckY,.56);
  c.save(); c.translate(width/2,height-hop);
  if(wheel){
    const roll=tau*2*progress**2*(3-2*progress);
    const invert=Math.max(0,-Math.cos(roll));
    c.translate(0,-height*.5-invert*5*scale);c.rotate(roll);c.translate(0,height*.5);
  }
  c.scale(scale,scale);c.rotate(angle);
  c.imageSmoothingEnabled=true;
  const shoulder=polar(hip,Math.PI-tilt,spine-4.1);
  shoulder.y-=m.grip*5+special.wheel*6;
  const twist=Math.sin(m.cycle*tau+.06)*m.gait*1.38-m.twist*1.12+special.action*(special.swing-.5)*3;
  const front=arm(m,{x:shoulder.x-5.8+twist,y:shoulder.y+twist*.31},1,style.arm,special);
  const back=arm(m,{x:shoulder.x+5-twist,y:shoulder.y-twist*.31},-1,style.arm,special);
  if(a.tail){
    const pivot=id===4?neck:hip;
    c.save();c.translate(pivot.x,pivot.y);
    if(id===4){
      c.rotate(headTilt);
      c.translate(-46*k,-120*k);c.rotate(m.hair*.39);c.translate(46*k,120*k);
    }else c.rotate(tilt+m.hair*.35);
    if(id===8){
      // Anchor the curl to the seat instead of the shoulder line.
      c.translate(-3,-1); c.rotate(-tilt*.85);
      c.strokeStyle=look.skin[1];c.lineCap='round';c.lineWidth=6;
      c.beginPath();c.moveTo(1,-1);c.quadraticCurveTo(-3,4,-10,5);c.stroke();
    }
    c.scale(k,k);c.drawImage(a.tail,-look.spine+(id===8?14:0),id===4?-look.neck:-look.hip);c.restore();
  }
  if(a.locks && !r.stillScenery){
    c.save();c.translate(neck.x-9,neck.y-10);c.rotate(m.hair*.69+Math.sin(t*.07)*.045);
    c.drawImage(a.locks,-13,-5,15,row===0?30:23);c.restore();
  }
  drawArm(c,a,look,m,back,toy,false,k,special,r.stillScenery);
  leg(c,a.back,look,far,toy);
  // A continuous waist covers both thigh sockets in profile. Draw it
  // between the legs so the near thigh can overlap on a high knee lift.
  c.save(); c.translate(hip.x,hip.y);
  c.drawImage(a.front.pants,-8.6,-5.7,17.2,12.4); c.restore();
  leg(c,a.front,look,near,toy);
  c.save();c.translate(hip.x,hip.y);c.rotate(tilt);
  c.scale(1-.036*Math.abs(m.twist),1);
  c.scale(k,k);c.drawImage(a.shirt,-look.spine,-look.hip);
  if(r.heroLight>.05){c.save();c.globalAlpha*=r.heroLight*.83;c.drawImage(a.shirtLight,-look.spine,-look.hip);c.restore();}
  if(a.skirt){
    c.rotate(m.cloth*.36-tilt*.66);
    c.drawImage(a.skirt,-look.spine,-look.hip);
  }
  c.restore();
  c.save();c.translate(neck.x,neck.y);c.rotate(headTilt);
  c.fillStyle=look.skin[1];c.fillRect(-3,-4,7,7);
  c.scale(k,k);c.translate(-look.spine,-look.neck);
  c.drawImage(a.head,0,0);
  if(r.heroLight>.05){c.save();c.globalAlpha*=r.heroLight*.8;c.drawImage(a.headLight,0,0);c.restore();}
  if(!r.stillScenery && id<8 && id!==6){
    c.translate(0,top);
    blink(c,id,t,m);
  }
  c.restore();
  drawArm(c,a,look,m,front,toy,true,k,special,r.stillScenery);
  c.restore();
}

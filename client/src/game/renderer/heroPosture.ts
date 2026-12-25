import { clamp, effort, mix, strideDistance, styles } from '../heroMotion';
import { hinge, hold, polar, smooth, stepAt, tau, tween, type Point, type Pose, type Signature } from './heroKinematics';

// Posture of the painted heroes. Feet on the ground are solved from the foot
// upwards, so they never slide. Everything in the air is a key pose in joint
// angles, read off the hand-painted sheet and blended by the state of motion.
const deg=Math.PI/180;
export const bones={thigh:11.3,arm:8.7,sole:7.3};

// Full extension at the end of the push, high heel behind, knee drive, reach.
const sprint={
  thigh:[18,-14,-46,-50,-10,44,82,94,82,50,18],
  shin: [-18,-46,-68,-104,-126,-104,-56,-8,20,14,-18],
  shoe: [0,28,66,88,72,36,8,-12,-26,-16,0],
};

type LegPose=[thigh:number,shin:number,shoe:number];
type Key={front:LegPose;back:LegPose;frontArm:[number,number];backArm:[number,number];tilt:number};
// Arms: swing of the upper arm from hanging (+ forward), then bend at the elbow.
// The front arm is on the side of the rear leg.
const keys:Record<'takeoff'|'rise'|'apex'|'fall'|'drop'|'ready',Key>={
  takeoff:{front:[72,-20,12], back:[-20,-24,46], frontArm:[104,34], backArm:[-48,20],  tilt:.1},
  rise:   {front:[98,-14,16], back:[-34,-58,72], frontArm:[114,30], backArm:[-62,30],  tilt:.09},
  apex:   {front:[92,-8,8],  back:[-30,-88,84], frontArm:[100,30], backArm:[-78,22],  tilt:.12},
  fall:   {front:[72,-12,2],  back:[-2,-72,56],  frontArm:[98,12],  backArm:[-96,10],  tilt:.05},
  drop:   {front:[64,6,-16], back:[-4,-50,38],  frontArm:[126,10], backArm:[-128,8],  tilt:-.02},
  ready:  {front:[42,6,-16],  back:[6,-30,14],   frontArm:[72,14],  backArm:[-70,14],  tilt:.12},
};

// From a stand: straight up with both arms, knees under the body at the top.
const upright:typeof keys={
  takeoff:{front:[6,-14,58],  back:[-12,-20,62], frontArm:[114,18], backArm:[-122,16], tilt:-.06},
  rise:   {front:[22,-26,46], back:[-14,-38,66], frontArm:[122,14], backArm:[-146,10], tilt:-.05},
  apex:   {front:[74,-34,18], back:[44,-62,36],  frontArm:[128,20], backArm:[-118,22], tilt:.06},
  fall:   {front:[46,-14,4],  back:[14,-46,30],  frontArm:[132,8],  backArm:[-126,10], tilt:0},
  drop:   {front:[54,2,-14],  back:[4,-46,34],   frontArm:[138,8],  backArm:[-138,8],  tilt:-.03},
  ready:  keys.ready,
};
// The other running jump: fist to the sky, front knee high, rear leg long.
const fist:typeof keys={
  takeoff:{front:[84,-34,14], back:[-28,-26,56], frontArm:[128,26], backArm:[-40,46],  tilt:.06},
  rise:   {front:[104,-34,14],back:[-40,-48,78], frontArm:[122,8],  backArm:[-34,74],  tilt:.02},
  apex:   {front:[98,-46,10], back:[-46,-66,82], frontArm:[124,8],  backArm:[-30,82],  tilt:.03},
  fall:   {front:[76,-22,2],  back:[-12,-66,56], frontArm:[118,12], backArm:[-74,34],  tilt:.03},
  drop:   keys.drop,ready:keys.ready,
};

// The gymnast. On the run a split leap: the front leg shoots out, the rear one
// follows until both are level, toes pointed.
const leap:typeof keys={
  takeoff:{front:[80,10,26],  back:[-24,-26,58],   frontArm:[84,14],  backArm:[-54,14],  tilt:.05},
  rise:   {front:[94,70,12],  back:[-62,-78,108],  frontArm:[104,8],  backArm:[-88,6],   tilt:0},
  apex:   {front:[96,94,6],   back:[-94,-98,160],  frontArm:[112,4],  backArm:[-108,4],  tilt:-.06},
  fall:   {front:[84,76,2],   back:[-80,-94,138],  frontArm:[122,6],  backArm:[-118,6],  tilt:-.04},
  drop:   {front:[50,30,-6],  back:[-50,-78,92],   frontArm:[128,8],  backArm:[-126,8],  tilt:-.01},
  ready:  {front:[34,10,-14], back:[-12,-36,30],   frontArm:[96,10],  backArm:[-94,10],  tilt:.06},
};
// Ring leap: the rear foot comes up towards the head, both arms high.
const ring:typeof keys={
  takeoff:{front:[80,6,26],   back:[-26,-34,64],   frontArm:[126,14], backArm:[-120,12], tilt:.02},
  rise:   {front:[92,66,12],  back:[-64,-106,120], frontArm:[148,8],  backArm:[-146,8],  tilt:-.08},
  apex:   {front:[92,90,8],   back:[-92,-146,214], frontArm:[158,6],  backArm:[-152,6],  tilt:-.2},
  fall:   {front:[82,72,4],   back:[-78,-116,150], frontArm:[148,6],  backArm:[-142,6],  tilt:-.12},
  drop:   leap.drop,ready:leap.ready,
};
// From a stand the stretched jump: one long line from the fingers to the toes,
// and a small straddle at the top.
const stretched:typeof keys={
  takeoff:{front:[-4,-11,64],  back:[4,-8,60],    frontArm:[134,14], backArm:[-142,12], tilt:-.03},
  rise:   {front:[-3,-7,84],   back:[4,1,80],     frontArm:[158,8],  backArm:[-162,6],  tilt:-.03},
  apex:   {front:[-42,-46,116], back:[44,42,36],  frontArm:[142,6],  backArm:[-142,6],  tilt:-.02},
  fall:   {front:[-12,-20,60], back:[14,8,38],   frontArm:[138,8],  backArm:[-136,8],  tilt:0},
  drop:   {front:[24,6,6],    back:[-6,-28,34],    frontArm:[132,8],  backArm:[-132,8],  tilt:-.01},
  ready:  leap.ready,
};
const jumps=[[leap,ring,stretched],[keys,fist,upright]];

// Weights along the arc of a jump. They always add up to one.
function flight(m:Pose){
  const v=m.vertical, up=smooth((-v-6)/4), down=smooth((v-.5)/7), deep=smooth((v-7)/6);
  const early=(1-smooth((m.air-.4)/.6))*up;
  const top=smooth((v+6)/5)*(1-down);
  const w={takeoff:early,rise:Math.max(0,1-early-top-down),apex:top,fall:down*(1-deep),drop:deep,ready:0};
  const sum=w.takeoff+w.rise+w.apex+w.fall+w.drop;
  for(const k of Object.keys(w) as (keyof typeof w)[])w[k]=w[k]/sum*(1-m.brace);
  w.ready=m.brace;
  return w;
}
function blend(w:ReturnType<typeof flight>,m:Pose,row:number,read:(k:Key)=>number){
  let n=0;
  const [run1,run2,stand]=jumps[row?1:0];
  for(const k of Object.keys(w) as (keyof typeof w)[])if(w[k]){
    const run=mix(read(run1[k]),read(run2[k]),m.fist);
    n+=w[k]*mix(run,read(stand[k]),m.high);
  }
  return n;
}

// A leg that never snaps straight: close to its full length both bones give a
// little, so the knee opens and closes in one soft curve.
function knee(root:Point,goal:Point,len:number){
  const dx=goal.x-root.x, dy=goal.y-root.y, d=Math.max(.24*len,Math.hypot(dx,dy));
  const room=len*len-d*d*.25, arc=Math.sqrt((room+Math.sqrt(room*room+430))*.5);
  const u=dx/d, v=dy/d;
  return {joint:{x:root.x+u*d*.5+v*arc,y:root.y+v*d*.5-u*arc},tip:{x:root.x+u*d,y:root.y+v*d},len:Math.hypot(d*.5,arc)};
}
// Every value of the stride is averaged over a short stretch of it. Planted
// feet keep following the ground, but touchdown and push-off lose their edges.
const taps=[-3,-2,-1,0,1,2,3].map(k=>({at:k*.0125,w:Math.exp(-k*k/4.2)}));
const total=taps.reduce((n,t)=>n+t.w,0);

const wrap=(a:number)=>a-tau*Math.round(a/tau);

export type Chain={root:Point;joint:Point;tip:Point;roll:number};

export function posture(m:Pose,style:typeof styles.lea,breath:number,s:Signature,toe=7.4,shift=0){
  const L=bones.thigh, w=flight(m);
  const period=strideDistance(style.period,m.pace);
  const calm=(1-m.brake)*(1-m.slide)*(1-m.turn*.7), gait=m.gait*calm;
  const run=smooth((m.pace-.1)/.42);
  const crouch=m.crouch*(1-m.slide);
  const beat=Math.cos((m.cycle-.03)*tau*2);
  const bounce=mix(.1,2.6,run)*beat*gait*mix(1,style.spring,.6);
  const idle=(1-m.gait)*(1-m.air)*(1-m.crouch)*(1-m.slide);
  const squash=Math.max(0,m.spring)*.75+Math.min(0,m.spring)*.55;
  const hip:Point={
    x:.9*m.twist+1.5*m.surge+shift-m.drive*1.2-m.recoil*2.4-3*m.balance-3.4*crouch-6*m.slide-5*m.brake-3.6*m.wall-6*m.swim-1.5*m.load,
    y:-(2*L+bones.sole-.6)-breath*.22*idle+bounce+squash+1.6*m.turn+4.6*m.brake+m.load*6.2+m.drive*1.3
      +m.recoil*2+m.coast*2.4+m.balance*1.5+crouch*12.2+m.slide*15+m.dive*9+m.impact*1.6+m.push*2.2+mix(1.25,1.5,run)*gait
      +Math.abs(m.surge)*.9+Math.abs(shift)*.25,
  };
  if(s.row===2){hip.x+=2*s.action*s.swing;hip.y+=3*s.action*s.swing;}
  // At rest the weight is on one leg, and it changes sides in a dance.
  const sway=Math.sin(m.beat), dip=.5-.5*Math.cos(m.beat*2);
  if(s.row<2){hip.x+=2.1*sway*m.dance;hip.y+=(1+1.7*dip)*m.dance;}
  else hip.x-=1.2*m.dance;
  const jump=Math.abs(Math.sin(m.beat)), squat=(1-jump)**3;
  hip.y+=m.cheer*squat*5.5+m.bounce*m.air*-1;
  const phi=wrap(m.over);
  hip.x=mix(hip.x,0,m.gym);hip.y=mix(hip.y,-(2*L+bones.sole-.4),m.gym);
  hip.y=mix(hip.y,-8.6,m.sit);hip.x-=2.5*m.scale;
  // On a rope the body hangs beside it and is pulled up in two strokes a cycle.
  const haul=Math.sin(m.climbCycle*tau*2), side_=Math.sin(m.climbCycle*tau);
  hip.x=mix(hip.x,m.rope-12.5+1.2*side_,m.climb);hip.y-=(2.2+1.5*haul)*m.climb;
  hip.y=Math.min(-8.5,hip.y);
  // The trunk leads. Positive leans towards the running direction.
  const airTilt=blend(w,m,s.row,k=>k.tilt);
  let tilt=m.lean*(1+(s.row>1?1.15:.8)*run*gait)-.045*idle-shift*.022
    +.07*(m.surge+Math.sqrt(m.surge*m.surge+.12)-.35)*.5;
  tilt=mix(tilt,airTilt+m.lean*.35,m.air);
  tilt+=crouch*.72-m.slide*1.12-m.brake*.52+m.swim*1.16+m.push*.2+m.load*.24-m.recoil*.1-m.hurt*.24;
  tilt=mix(tilt,-.16,m.dive);tilt=mix(tilt,.44,m.glide);tilt=mix(tilt,-.2,m.wall);
  tilt=mix(tilt,-.08,m.grip);tilt=mix(tilt,-.07+.07*side_,m.climb);tilt=mix(tilt,-.1,m.idle*.8);
  tilt+=s.accent*-.12*(1-m.air*.5);
  tilt=mix(tilt,.62,m.tuck);tilt=mix(tilt,-.03,m.twirl);
  tilt+=(s.row===0?.09*sway:s.row===1?-.07*sway:s.row===2?.05:-.03)*m.dance+m.cheer*(squat*.2-.06)-m.greet*.05;
  tilt=mix(tilt,-.5,m.faint);
  // The trunk folds towards the floor before the hands and arches after them.
  tilt=mix(tilt,phi>0?1.12*Math.sin(phi):.9*Math.sin(phi),m.gym);
  tilt=mix(tilt,-.12,m.salto);tilt=mix(tilt,1.02,m.scale);tilt=mix(tilt,-.04,m.sit);tilt=mix(tilt,-.17,m.finish);

  const activity=Math.max(m.air,m.climb,m.swim,m.grip,m.slide,m.wall,m.dive,m.glide,s.action,m.brake,m.hurt*.6,m.tuck,m.twirl,m.cheer*jump,m.faint,m.gym,m.salto,m.sit);
  function leg(side:number):Chain{
    // Which knee leads may change in the middle of a move, so it is a blend.
    const lead=.5+.5*clamp(m.lead*side,-1,1), by=(a:number,b:number)=>mix(b,a,lead);
    const stride=(side>0?m.nearStep:m.farStep)*calm*(1-.45*crouch);
    const offset=-side*(2.7-2*gait)+.9*gait*Math.sin((m.cycle-.49)*tau)*side;
    const root={x:hip.x+offset,y:hip.y};
    const lift=(r:number)=>Math.max(0,Math.sin(r)*(r>0?toe:-5)+bones.sole*(Math.cos(r)-1));
    let run_x=0,run_y=0,run_roll=0,off=0;
    for(const t of taps){
      const foot=stepAt(m.cycle+t.at+(side<0?.5:0),period,m.pace,sprint), w=t.w/total;
      const sx=root.x+L*(Math.sin(foot.thigh)+Math.sin(foot.shin)), sy=root.y+L*(Math.cos(foot.thigh)+Math.cos(foot.shin));
      let r=foot.roll;
      if(foot.distance<0)r-=.16*smooth((-foot.distance-2)/5)*(1-foot.free);
      run_x+=w*mix(-foot.distance,sx,foot.free);run_roll+=w*r;off+=w*foot.free;
      run_y+=w*Math.min(mix(-bones.sole,sy,foot.free),-bones.sole-lift(r));
    }
    const free=off*stride, stand=-4.6*side;
    let x=mix(stand,run_x,stride), roll=run_roll*stride;
    // Coming to rest or setting off, a foot is lifted over and never dragged.
    const over=4*stride*(1-stride)*Math.min(4.2,Math.abs(run_x-stand)*.36)*(1-m.air);
    let y=Math.min(mix(-bones.sole,run_y,stride)-over,-bones.sole-lift(roll));
    x=mix(x,-side*8.6,m.coast);
    x=mix(x,-side*8.5,m.load*(1-gait));
    x+=2.6*crouch-m.balance*(side>0?3:6);
    y-=side<0?m.balance*4:0; roll+=side<0?m.balance*.3:0;
    x=mix(x,side>0?-8.5:7,m.push);
    // The soles press the rope from both sides, one knee high, one leg long.
    x=mix(x,m.rope-.5-side*1.6,m.climb);y=mix(y,-17+hold(m.climbCycle+(side>0?.5:0))*.95,m.climb);
    roll=mix(roll,side>0?.62:.4,m.climb);
    x=mix(x,8+side*3,m.wall);y=mix(y,-13-side*6,m.wall);roll=mix(roll,-.75,m.wall);
    x=mix(x,side>0?20:12,m.slide);y=mix(y,side>0?-8.6:-7.3,m.slide);roll=mix(roll,side>0?-.62:-.1,m.slide);
    // Dance: the free foot taps in time.
    const free2=side>0?Math.max(0,-sway):Math.max(0,sway);
    if(s.row<2){y-=free2*4.2*m.dance;roll+=free2*.34*m.dance;x+=side*-.8*m.dance;}
    else if(side<0){roll-=.34*dip*m.dance;x+=3.2*m.dance;y-=dip*1.5*m.dance;}
    // One foot lifts for the hop while the other one carries.
    if(s.hop>0){x=mix(x,side>0?-9:3,s.action);y=mix(y,side>0?-15:-bones.sole,s.action);}

    const chain=knee(root,{x,y},L);
    let upper=Math.atan2(chain.joint.x-root.x,chain.joint.y-root.y);
    let lower=Math.atan2(chain.tip.x-chain.joint.x,chain.tip.y-chain.joint.y);
    const to=(a:number,b:number,r:number,k:number)=>{upper=mix(upper,a*deg,k);lower=mix(lower,b*deg,k);roll=mix(roll,r*deg,k);};
    const other=1-Math.max(m.grip,m.wall,m.climb,m.swim);
    const key=(i:0|1|2)=>blend(w,m,s.row,k=>by(k.front[i],k.back[i]));
    // Nobody hangs still in the air: the legs keep treading a little.
    const tread=Math.sin(m.hang+(side>0?0:2.4))*(s.row?1:.3+.7*m.plunge), fast=1+m.plunge*1.3;
    to(key(0)+7*tread*fast,key(1)+11*Math.sin(m.hang+(side>0?-.8:1.6))*(s.row?1:.3+.7*m.plunge)*fast,key(2),m.air*other);
    to(side>0?56:34,side>0?30:-42,side>0?-26:4,m.brake*(1-m.air));
    to(side>0?96:84,side>0?-6:-18,side>0?-12:-4,m.dive);
    to(side>0?-26:-6,side>0?-54:-34,62,m.glide);
    to(side>0?18:-6,side>0?-52:-38,48,m.grip);
    const kick=Math.sin(m.stroke*2)*side;
    to(-74+kick*13,-84+kick*24,96,m.swim);
    to(side>0?64:22,side>0?18:-28,-12,m.hurt*Math.max(m.air,.35));
    if(s.row)to(by(62,12),by(-52,-84),by(14,62),m.bounce*m.air*(1-m.brace)*(1-m.tuck));
    else to(by(94,-92),by(92,-96),by(8,158),m.bounce*m.air*(1-m.brace)*(1-m.tuck)*(1-m.salto));
    to(side>0?56:8,side>0?-26:-38,side>0?18:44,m.cheer*jump);
    to(side>0?106:90,side>0?-46:-62,24,m.tuck);
    to(side>0?74:-5,side>0?-60:-9,side>0?52:56,m.twirl);
    to(side>0?52:20,side>0?-8:-62,side>0?-24:20,m.faint);
    if(m.salto>0)to(by(86,-84),by(84,-90),by(14,152),m.salto);
    if(m.sit>0)to(by(88,-88),by(90,-90),by(2,166),m.sit);
    if(m.scale>0)to(by(3,-98),by(-1,-104),by(0,160),m.scale);
    if(m.finish>0)to(by(-3,3),by(-6,-2),0,m.finish);
    if(m.gym>0){
      // One leg carries until the hands are down, the other one swings ahead.
      const wide=(4+92*m.open)*deg, turn=phi;
      const pose=(front:number)=>{
        const own=front*turn, stands=smooth((1.85-own)/.6)*smooth((own+.5)/.5);
        const a=mix(wide,clamp(own,.05,1.62),stands)*front;
        const point=front>0?mix(82,6,smooth(m.open*1.6)):mix(82,162,m.open);
        return [a/deg,(a-front*.03)/deg,mix(point,-turn/deg,stands)];
      };
      const f=pose(1),b=pose(-1);
      to(by(f[0],b[0]),by(f[1],b[1]),by(f[2],b[2]),m.gym);
    }
    // Raised knees read longer in the painting than a rigid bone allows.
    const bone=mix(chain.len,L,activity);
    const reachOut=bone*(1+(.17+.17*lead*m.air*(1-m.brace))*smooth((Math.abs(upper)-.5)/.8)*Math.max(free,activity));
    const joint=polar(root,upper,reachOut), tip=polar(joint,lower,bone);
    // Whatever the pose asks for, no shoe goes through the floor.
    const deep=tip.y+bones.sole+lift(roll), push=(deep>.6?deep:Math.max(0,deep+.6)**2/2.4)*(1-activity);
    tip.y-=push;joint.y-=push*.5;
    return {root,joint,tip,roll};
  }
  return {hip,tilt,near:leg(1),far:leg(-1),flight:w};
}

export type HandShape='fist'|'fist2'|'palm'|'hold';
// Fingers open and close and the wrist turns over: both are amounts, so the
// pictures of the hand melt into each other instead of switching.
export type Arm={root:Point;joint:Point;tip:Point;open:number;over:number;hand?:HandShape};

export function reach(m:Pose,root:Point,side:number,style:typeof styles.lea,s:Signature,w:ReturnType<typeof flight>,chest=0):Arm{
  const phase=(m.cycle+(side<0?.5:0))*tau;
  const amount=style.arm*m.gait*(1-m.turn*.6);
  // The elbow follows the shoulder a moment later, like a loose whip.
  const pump=Math.sin(phase+.06), ahead=.5+.5*Math.sin(phase-.5);
  const leads=.5-.5*clamp(side*m.lead,-1,1);
  // Relaxed: shoulders back, the arms hang loose beside the body.
  // They swing on when the body stops, and stay behind when it sets off.
  let swing=(side>0?-.18:.09)+m.fling, bend=(side>0?.34:.26)+Math.abs(m.fling)*.5;
  // At a run the elbows stay bent and the whole arm drives from the shoulder:
  // fist in front of the chest, never over the face, and the elbow high behind.
  const drive=effort(m.pace), wide=.42+.74*drive;
  swing+=amount*(pump*wide*(pump>0?1-.3*drive:1)-(side>0?.36:.2)*drive);
  bend+=amount*(.3+drive*(side>0?.66:.8)+(.12-.42*drive)*ahead*(side>0?1:style.fold*.4+.7));
  const to=(a:number,b:number,k:number)=>{swing=mix(swing,a*deg,k);bend=mix(bend,b*deg,k);};
  to(side>0?-160:122,side>0?-14:34,m.idle);
  // Hello: the far hand waves beside the face, the near one rests on the hip.
  to(side>0?-46:102,side>0?88:46+24*m.wave,m.greet);
  const sway=Math.sin(m.beat);
  if(s.row===0)to(side>0?-46-44*sway:88-44*sway,side>0?52+20*sway:46+22*sway,m.dance);
  if(s.row===1)to(side>0?-62+12*sway:64+12*sway,14-10*sway*side,m.dance);
  // The adults: a look at the watch, or hands on the hips.
  if(s.row===2)to(side>0?-14:-10,side>0?102:16,m.dance);
  if(s.row===3)to(side>0?-46:-6,side>0?88:16,m.dance);
  to(-side*76,16,m.coast);
  to(side>0?-104:96,14+8*Math.sin(m.wave),m.balance);
  to(side>0?-58:64,28,m.load*.85);
  const cheer=m.delight*(1-m.gait)*(1-m.balance)*(1-m.air);
  to(side>0?-146:142,side>0?14:26,cheer);
  const key=(i:0|1)=>blend(w,m,s.row,k=>mix(k.backArm[i],k.frontArm[i]*(side>0&&i===0?.62:1),leads));
  // The near arm swings in front of the chest, never across the face.
  const paddling=Math.sin(m.hang*(1+.6*m.plunge)+(side>0?1.9:0));
  to(key(0)+side*(6+16*m.plunge)*paddling,key(1)+9*Math.sin(m.hang+side),m.loft);
  to(side>0?-62:104,side>0?34:20,m.brake*(1-m.air));
  to(side>0?18:42,side>0?34:26,m.crouch*(1-m.slide));
  to(side>0?-74:118,18,m.slide);
  to(side>0?-152:150,10,m.dive);
  to(side>0?-98:96,8,m.glide);
  to(side>0?-128:138,24,m.hurt);
  to(side>0?-138:120,16+12*Math.sin(m.beat*2),m.cheer);
  to(side>0?-132:118,18,m.bounce*m.air*(1-m.brace));
  to(side>0?34:52,side>0?40:30,m.tuck);
  to(side>0?-150:118,side>0?-26:44,m.twirl);
  to(side>0?-116:142,18,m.faint);
  to(side<0?148:-132,8,(s.row?s.accent*(1-m.air*.7):0));
  // Stephan winds up and swings from the shoulder, the other arm balances.
  if(s.row===2)to(side>0?-72+148*s.swing:81-141*s.swing,side>0?12:50,s.action);
  if(m.salto>0)to(side>0?-104:104,4,m.salto);
  if(m.scale>0)to(side>0?-96:112,6,m.scale);
  if(m.sit>0)to(side>0?-128:128,8,m.sit);
  if(m.finish>0)to(side>0?206:152,-6*side,m.finish);
  if(m.gym>0)to((side>0?190:170)-chest/deg,side>0?-4:2,m.gym);
  const len=bones.arm+m.grip*4.6+m.gym*6.6+m.finish*3+m.sit*2+m.scale*1.5+m.salto*1.5+m.climb*4+m.wall*1.2+(side<0?m.reach*3:0)+m.crouch*(1-m.slide)*2.6+m.cheer*2+m.greet*1.4+leads*m.fist*m.air*(1-m.high)*2.6+m.high*m.air*1.6;
  const elbow=polar(root,swing,len);
  let wrist=polar(elbow,swing+bend,len);
  const brace=Math.max(m.push,m.recoil);
  wrist=tween(wrist,{x:18-m.recoil*5,y:-37+side*5},brace);
  wrist=tween(wrist,{x:16,y:-46+side*8},m.wall);
  // One hand reaches far above the head while the other pulls down to the chin.
  wrist=tween(wrist,{x:m.rope,y:-57+hold(m.climbCycle+(side<0?.5:0))*.95},m.climb);
  wrist=tween(wrist,{x:side*2.4,y:-80},m.grip);
  // The far hand reaches, so the face stays free.
  // Crouched, both hands support on the ground.
  const stoop=m.crouch*(1-m.slide)*(1-m.air);
  wrist=tween(wrist,{x:side>0?6:17,y:s.row>1?-11.5:-8.5},stoop);
  if(side<0)wrist=tween(wrist,{x:24,y:-64},m.reach);
  const paddle=m.stroke+side*Math.PI/2;
  wrist=tween(wrist,{x:root.x+4+Math.sin(paddle)*13,y:root.y+9+Math.cos(paddle)*7},m.swim);
  const lock=Math.max(brace,stoop,m.wall,m.climb,m.grip,side<0?m.reach:0,m.swim);
  const chain=hinge(root,wrist,len,-1);
  const open=Math.max(m.balance,m.glide,m.push,m.recoil,m.wall,m.brake,m.slide,m.hurt,m.coast,m.swim,m.crouch,m.gym,m.finish,m.scale,m.sit,m.salto,
    m.air*(s.row?w.fall+w.drop+w.ready:1),m.load,m.idle,cheer,m.cheer,m.twirl,m.bounce*m.air,m.faint,side<0?m.greet:0,s.row===1?m.dance:0);
  const held=Math.max(m.grip,m.climb,side<0?m.reach:0);
  const joint=tween(elbow,chain.joint,lock);
  const up=Math.atan2(chain.tip.x-joint.x,chain.tip.y-joint.y);
  const grasp=smooth((held-.3)/.4);
  return {root,joint,tip:chain.tip,open:smooth((open-.06)/.88)*(1-grasp),
    over:Math.max(grasp,smooth((up-1.05)/.4),smooth((-up-2)/.4))};
}

// The whole figure as joints: the picture and the checks read the same one.
export function skeleton(m:Pose,style:typeof styles.lea,s:Signature,breath:number,time:number,still:boolean,
    size:{toe:number;spine:number}){
  // Nobody stands like a statue: the weight wanders slowly from leg to leg.
  const ease=(1-m.gait)*(1-m.air)*(1-m.crouch)*(1-m.slide)*(1-m.dance)*(1-m.push)*(1-m.climb)*(1-m.swim)*(1-m.grip);
  const shift=still?0:ease*(.95*Math.sin(time*.031)+.35*Math.sin(time*.0173+1));
  const body=posture(m,style,breath,s,size.toe,shift);
  const {hip,tilt}=body, across=Math.cos(m.yaw+m.spin);
  const slope=Math.atan(m.slope)*(1-m.air)*(1-m.climb), lay=slope*across;
  // The spine is a curve: the pelvis lags, the chest leads.
  const beat=Math.sin((m.cycle*2+.06)*tau)*m.gait*(1-m.air);
  const pelvis=(tilt-lay*(1-m.slide)*.5)*.45, chest=tilt*1.18-lay*(1-m.slide)*.84+.03*beat*m.pace;
  // The back takes up half of the bounce, so the head glides along.
  const damp=.85*m.pace*Math.cos((m.cycle*2-.1)*tau)*m.gait*(1-m.air);
  const spine=size.spine-m.load*1.1+damp+breath*.45*(1-m.gait)-Math.max(0,m.spring)*.22+m.air*.5*(1-m.brace);
  const mid=polar(hip,Math.PI-pelvis,spine*.5), neck=polar(mid,Math.PI-chest,spine*.5);
  const nod=.09*m.gait*m.pace*Math.sin((m.cycle*2+.18)*tau), sway=Math.sin(m.beat);
  const head=tilt*.36-lay*.58-.14*m.idle-.1*m.delight+m.load*.16+m.pitch+m.glance*.16-m.hurt*.2-m.impact*.2
    +m.climb*clamp(m.vertical*.09,-.24,.16)+nod*.55-m.brake*.06-m.swim*.55+m.dive*.22-m.grip*.18+shift*.03
    -clamp(m.lean-m.sway,-.2,.2)*.6-m.greet*.09-m.cheer*.12-m.bounce*.1*m.air+m.tuck*.1-m.faint*.2
    -m.gym*(.31*(1-Math.cos(m.over))+.62*Math.max(0,Math.sin(m.over)))+m.scale*-.62-m.finish*.1-m.salto*.14-(s.row===0?m.fist*.22*body.flight.apex*m.air:0)
    +m.dance*(s.row===0?-.1*sway:s.row===1?.09*sway:s.row===2?.2:-.05+.05*Math.sin(m.beat*2));
  // Shoulders sit at the back of the chest and turn against the hips.
  const twist=Math.sin(m.cycle*tau+.06)*m.gait*(.5+1.1*m.pace)-m.twist*.4;
  const at=(x:number,y:number)=>{const b=polar(neck,Math.PI-chest,-y);return {x:b.x+Math.cos(chest)*x,y:b.y+Math.sin(chest)*x};};
  const lift=m.grip*4+m.gym*4+m.finish*1.5+m.idle*1.6+m.cheer*1.2+breath*.35*(1-m.gait);
  const near=reach(m,at(-7.4+twist,4.3-lift),1,style,s,body.flight,chest);
  const far=reach(m,at(4.7-twist,4.7-lift),-1,style,s,body.flight,chest);
  return {...body,slope,across,pelvis,chest,mid,neck,head,nearArm:near,farArm:far};
}

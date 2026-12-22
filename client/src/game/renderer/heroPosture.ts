import { mix, strideDistance, styles } from '../heroMotion';
import { hinge, hold, polar, smooth, stepAt, tau, tween, type Point, type Pose, type Signature } from './heroKinematics';

// Posture of the painted heroes. Feet on the ground are solved from the foot
// upwards, so they never slide. Everything in the air is a key pose in joint
// angles, read off the hand-painted sheet and blended by the state of motion.
const deg=Math.PI/180;
export const bones={thigh:11.3,arm:8.7,sole:7.3};

// Full extension at the end of the push, high heel behind, knee drive, reach.
const sprint={
  thigh:[20,-8,-36,-42,-10,36,68,80,72,46,20],
  shin: [-20,-46,-64,-92,-108,-84,-44,-6,24,18,-20],
  shoe: [0,24,62,80,60,30,6,-14,-30,-16,0],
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

// Weights along the arc of a jump. They always add up to one.
function flight(m:Pose){
  const v=m.vertical, up=smooth((-v-6)/4), down=smooth((v-2)/4), deep=smooth((v-7)/4);
  const early=(1-smooth((m.air-.4)/.6))*up;
  const top=smooth((v+6)/5)*(1-down);
  const w={takeoff:early,rise:Math.max(0,1-early-top-down),apex:top,fall:down*(1-deep),drop:deep,ready:0};
  const sum=w.takeoff+w.rise+w.apex+w.fall+w.drop;
  for(const k of Object.keys(w) as (keyof typeof w)[])w[k]=w[k]/sum*(1-m.brace);
  w.ready=m.brace;
  return w;
}
function blend(w:ReturnType<typeof flight>,read:(k:Key)=>number){
  let n=0;
  for(const k of Object.keys(w) as (keyof typeof w)[])if(w[k])n+=w[k]*read(keys[k]);
  return n;
}

export type Chain={root:Point;joint:Point;tip:Point;roll:number};

export function posture(m:Pose,style:typeof styles.lea,breath:number,s:Signature,toe=7.4){
  const L=bones.thigh, w=flight(m);
  const period=strideDistance(style.period,m.pace);
  const gait=m.gait*(1-m.brake)*(1-m.slide)*(1-m.turn*.7);
  const run=smooth((m.pace-.16)/.65);
  const crouch=m.crouch*(1-m.slide);
  const beat=Math.cos((m.cycle-.03)*tau*2);
  const bounce=mix(-.5,2.1,run)*beat*gait*style.spring;
  const idle=(1-m.gait)*(1-m.air)*(1-m.crouch)*(1-m.slide);
  const squash=Math.max(0,m.spring)*.75+Math.min(0,m.spring)*.55;
  const hip:Point={
    x:.9*m.twist-m.drive*1.2-m.recoil*2.4-3*m.balance-3.4*crouch-6*m.slide-5*m.brake-3.6*m.wall-6*m.swim-1.5*m.load,
    y:-(2*L+bones.sole-.6)-breath*.22*idle+bounce+squash+1.6*m.turn+4.6*m.brake+m.load*6.2+m.drive*1.3
      +m.recoil*2+m.coast*2.4+m.balance*1.5+crouch*12.2+m.slide*15+m.dive*9+m.impact*1.6+s.wheel*2+m.push*2.2+1.3*run*gait,
  };
  if(s.row===2){hip.x+=2*s.action*s.swing;hip.y+=3*s.action*s.swing;}
  hip.y=Math.min(-8.5,hip.y);
  // The trunk leads. Positive leans towards the running direction.
  const airTilt=blend(w,k=>k.tilt);
  let tilt=m.lean*(1+.35*run*gait);
  tilt=mix(tilt,airTilt+m.lean*.35,m.air);
  tilt+=crouch*.72-m.slide*1.12-m.brake*.52+m.swim*1.16+m.push*.2+m.load*.24-m.recoil*.1-m.hurt*.24;
  tilt=mix(tilt,-.16,m.dive);tilt=mix(tilt,.44,m.glide);tilt=mix(tilt,-.2,m.wall);
  tilt=mix(tilt,-.08,m.grip);tilt=mix(tilt,.05,m.climb);tilt=mix(tilt,-.1,m.idle*.8);
  tilt+=s.accent*-.12*(1-m.air*.5);

  const activity=Math.max(m.air,m.climb,m.swim,m.grip,m.slide,m.wall,m.dive,m.glide,s.action,m.brake,m.hurt*.6);
  function leg(side:number):Chain{
    const foot=stepAt(m.cycle+(side<0?.5:0),period,m.pace,sprint);
    const front=m.lead*side>0;
    const stride=gait*(1-.45*crouch), free=foot.free*stride;
    const offset=-side*(2.7-2*gait)+.9*gait*Math.sin((m.cycle-.49)*tau)*side;
    const root={x:hip.x+offset,y:hip.y};
    const sx=root.x+L*(Math.sin(foot.thigh)+Math.sin(foot.shin));
    const sy=root.y+L*(Math.cos(foot.thigh)+Math.cos(foot.shin));
    let x=mix(-4.6*side,-foot.distance,stride)+free*(sx+foot.distance);
    let roll=foot.roll*stride;
    if(foot.distance<0)roll-=.16*stride*smooth((-foot.distance-2)/5)*(1-foot.free);
    const lift=(r:number)=>Math.max(0,Math.sin(r)*(r>0?toe:-5)+bones.sole*(Math.cos(r)-1));
    let y=Math.min(mix(-bones.sole,sy,free),-bones.sole-lift(roll));
    x=mix(x,-side*8.6,m.coast);
    x=mix(x,-side*8.5,m.load*(1-gait));
    x+=2.6*crouch-m.balance*(side>0?3:6);
    y-=side<0?m.balance*4:0; roll+=side<0?m.balance*.3:0;
    x=mix(x,side>0?-8.5:7,m.push);
    x=mix(x,m.rope-2+side*2,m.climb);y=mix(y,-15+hold(m.climbCycle+(side>0?.5:0))*.6,m.climb);
    roll=mix(roll,.35,m.climb);
    x=mix(x,8+side*3,m.wall);y=mix(y,-13-side*6,m.wall);roll=mix(roll,-.75,m.wall);
    x=mix(x,side>0?20:12,m.slide);y=mix(y,side>0?-8.6:-7.3,m.slide);roll=mix(roll,side>0?-.62:-.1,m.slide);
    // One foot lifts for the hop while the other one carries.
    if(s.hop>0){x=mix(x,side>0?-9:3,s.action);y=mix(y,side>0?-15:-bones.sole,s.action);}

    const chain=hinge(root,{x,y},L,1);
    let upper=mix(Math.atan2(chain.joint.x-root.x,chain.joint.y-root.y),foot.thigh,free*(1-activity)*(1-crouch));
    let lower=mix(Math.atan2(chain.tip.x-chain.joint.x,chain.tip.y-chain.joint.y),foot.shin,free*(1-activity)*(1-crouch));
    const to=(a:number,b:number,r:number,k:number)=>{upper=mix(upper,a*deg,k);lower=mix(lower,b*deg,k);roll=mix(roll,r*deg,k);};
    const n=front?'front':'back', other=1-Math.max(m.grip,m.wall,m.climb,m.swim);
    to(blend(w,k=>k[n][0]),blend(w,k=>k[n][1]),blend(w,k=>k[n][2]),m.air*other);
    to(side>0?56:34,side>0?30:-42,side>0?-26:4,m.brake*(1-m.air));
    to(side>0?96:84,side>0?-6:-18,side>0?-12:-4,m.dive);
    to(side>0?-26:-6,side>0?-54:-34,62,m.glide);
    to(side>0?18:-6,side>0?-52:-38,48,m.grip);
    const kick=Math.sin(m.stroke*2)*side;
    to(-74+kick*13,-84+kick*24,96,m.swim);
    to(side>0?64:22,side>0?18:-28,-12,m.hurt*Math.max(m.air,.35));
    if(s.split>0)to(front?88:-80,front?82:-88,front?16:70,s.split);
    // Raised knees read longer in the painting than a rigid bone allows.
    const reachOut=L*(1+(.17+(front?.17*m.air*(1-m.brace):0))*smooth((Math.abs(upper)-.5)/.8)*Math.max(free,activity));
    const joint=polar(root,upper,reachOut), tip=polar(joint,lower,L);
    const sole=-bones.sole-lift(roll);
    if(tip.y>sole && activity<.01)return {...hinge(root,{x:tip.x,y:sole},L,1),roll};
    return {root,joint,tip,roll};
  }
  // Lower the pelvis when a planted foot is out of reach.
  for(const side of [1,-1]){
    const foot=stepAt(m.cycle+(side<0?.5:0),period,m.pace,sprint);
    const support=(1-foot.free)*gait*(1-activity);
    const reach=Math.sqrt(Math.max(0,(L*1.97)**2-(foot.distance+hip.x)**2));
    hip.y=mix(hip.y,Math.max(hip.y,-bones.sole-reach),support);
  }
  return {hip,tilt,near:leg(1),far:leg(-1),flight:w};
}

export type HandShape='fist'|'fist2'|'palm'|'hold';
export type Arm={root:Point;joint:Point;tip:Point;hand:HandShape};

export function reach(m:Pose,root:Point,side:number,style:typeof styles.lea,s:Signature,w:ReturnType<typeof flight>):Arm{
  const phase=(m.cycle+(side<0?.5:0))*tau;
  const amount=style.arm*m.gait*(1-m.turn*.6);
  const pump=Math.sin(phase+.06), ahead=.5+.5*pump;
  const front=side*m.lead<0;
  // Relaxed: the near arm a little behind, the far one a little ahead.
  let swing=side*-.07+.05-.03*side, bend=.2;
  swing+=amount*(pump*(.5+.58*m.pace)*(side>0&&pump>0?.8:1)-.3*m.pace);
  bend+=amount*(.35+m.pace*(.45+(side>0?.5:1.1*style.fold)*ahead));
  const to=(a:number,b:number,k:number)=>{swing=mix(swing,a*deg,k);bend=mix(bend,b*deg,k);};
  to(side>0?172:158,side>0?14:-10,m.idle);
  to(-side*76,16,m.coast);
  to(side>0?-104:96,14+8*Math.sin(m.wave),m.balance);
  to(side>0?-58:64,28,m.load*.85);
  const cheer=m.delight*(1-m.gait)*(1-m.balance)*(1-m.air);
  to(side>0?-146:142,side>0?14:26,cheer);
  const arm=front?'frontArm':'backArm';
  // The near arm swings in front of the chest, never across the face.
  to(blend(w,k=>k[arm][0])*(front&&side>0?.62:1),blend(w,k=>k[arm][1]),m.air);
  to(side>0?-62:104,side>0?34:20,m.brake*(1-m.air));
  to(side>0?18:42,side>0?34:26,m.crouch*(1-m.slide));
  to(side>0?-74:118,18,m.slide);
  to(side>0?-152:150,10,m.dive);
  to(side>0?-98:96,8,m.glide);
  to(side>0?-128:138,24,m.hurt);
  to(side<0?148:-132,8,Math.max(s.split,s.accent*(1-m.air*.7)*(1-s.wheel)));
  // Stephan winds up and swings from the shoulder, the other arm balances.
  if(s.row===2)to(side>0?-72+148*s.swing:81-141*s.swing,side>0?12:50,s.action);
  to(-side*168,6,s.wheel);
  const len=bones.arm+m.grip*4.6+s.wheel*3+m.climb*1.6+m.wall*1.2+(side<0?m.reach*3:0)+m.crouch*(1-m.slide)*2.6;
  const elbow=polar(root,swing,len);
  let wrist=polar(elbow,swing+bend,len);
  const brace=Math.max(m.push,m.recoil);
  wrist=tween(wrist,{x:18-m.recoil*5,y:-37+side*5},brace);
  wrist=tween(wrist,{x:16,y:-46+side*8},m.wall);
  wrist=tween(wrist,{x:m.rope,y:-50+hold(m.climbCycle+(side<0?.5:0))},m.climb);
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
  const open=Math.max(m.balance,m.glide,m.push,m.recoil,m.wall,m.brake,m.slide,m.hurt,m.coast,m.swim,m.crouch,s.wheel,
    m.air*(w.fall+w.drop+w.ready),m.load,m.idle,cheer);
  const held=Math.max(m.grip,m.climb,side<0?m.reach:0);
  const joint=tween(elbow,chain.joint,lock);
  const up=Math.atan2(chain.tip.x-joint.x,chain.tip.y-joint.y);
  const hand:HandShape=held>.5?'fist2':open>.45?'palm':up>1.25||up<-2.2?'fist2':'fist';
  return {root,joint,tip:chain.tip,hand};
}

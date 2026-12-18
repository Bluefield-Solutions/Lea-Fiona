import { clamp, mix, strideDistance, styles, type HeroMotion } from '../heroMotion';

export type Pose=HeroMotion['current'];
export type Point={x:number;y:number};
export const tau=Math.PI*2;
export const polar=(p:Point,angle:number,len:number)=>({x:p.x+Math.sin(angle)*len,y:p.y+Math.cos(angle)*len});
export const tween=(a:Point,b:Point,t:number)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});

// The two links keep their lengths, even with a fully tucked knee. Keep a
// little flex at extension to avoid an abrupt reversal of joint velocity.
function hinge(root:Point,goal:Point,len:number,bend:number) {
  const dx=goal.x-root.x,dy=goal.y-root.y;
  const dist=Math.hypot(dx,dy);
  const reach=clamp(dist,.12*len,1.995*len);
  const u=dist>.001?dx/dist:0, v=dist>.001?dy/dist:1;
  const tip={x:root.x+u*reach,y:root.y+v*reach};
  const arc=Math.sqrt(len*len-reach*reach*.25)*bend;
  const joint={x:root.x+u*reach*.5+v*arc,y:root.y+v*reach*.5-u*arc};
  return {root,joint,tip};
}

// Hermite interpolation with tangents in units per normalized interval.
function curve(a:number,b:number,u:number,v:number,t:number) {
  return a+t*(u+t*(3*(b-a)-2*u-v+t*(2*(a-b)+u+v)));
}

// Phase zero is mid-stance. The ankle moves backwards at ground speed
// through support. Match that speed on both ends of the swing. The heel
// rises before the knee drives forward, then the lower leg unfolds.
export function stepAt(cycle:number,period:number,pace:number) {
  const phase=cycle-Math.floor(cycle);
  const extent=Math.min(period*.264,8.6+pace*4.4);
  const contact=extent/period;
  if(phase<=contact || phase>=1-contact)
    return {x:(phase>.5?1-phase:-phase)*period,lift:0,roll:0};
  const span=1-2*contact, t=(phase-contact)/span;
  const speed=period*span, back=extent+Math.min(speed*.095,4.5);
  const lift=4+pace*10;
  // Toe-off, recovery, knee drive, heel strike. Asymmetry keeps the
  // swinging shoe clear of the support ankle in side view.
  let x:number,y:number,roll:number;
  if(t<.2) {
    x=curve(-extent,-back,-speed*.2,0,t/.2);
  } else if(t<.82) {
    x=curve(-back,extent+(back-extent)*.86,0,0,(t-.2)/.62);
  } else {
    x=curve(extent+(back-extent)*.86,extent,0,-speed*.18,(t-.82)/.18);
  }
  if(t<.34) y=curve(0,lift,0,0,t/.34);
  else if(t<.8) y=curve(lift,lift*.38,0,-lift*.38,(t-.34)/.46);
  else y=curve(lift*.38,0,-lift*.38*.2/.46,0,(t-.8)/.2);
  const toe=.32+pace*.56;
  if(t<.26) roll=curve(0,toe,0,0,t/.26);
  else if(t<.78) roll=curve(toe,-.22,0,0,(t-.26)/.52);
  else roll=curve(-.22,0,0,0,(t-.78)/.22);
  return {x,lift:y,roll};
}

// A hand holds one point on the rope for half a cycle. Traversing the
// same path in reverse on descent keeps both hands in sync with the rope.
function hold(phase:number) {
  const f=phase-Math.floor(phase);
  return f<.5 ? (f-.25)*44 : curve(11,-11,22,22,(f-.5)*2);
}

export function legs(m:Pose,style:typeof styles.lea,adult:boolean,breath:number,spin:number) {
  const length=adult?13.35:12.45;
  const period=strideDistance(style.period,m.pace);
  const gait=m.gait*(1-m.brake)*(1-m.slide)*(1-m.turn*.68);
  const beat=Math.cos(m.cycle*tau*2);
  const run=clamp((m.pace-.26)/.55);
  const spring=(.8-2.65*run)*beat*gait*style.spring;
  const crouch=m.crouch*(1-m.slide);
  const hip={x:-3.8*crouch-7*m.slide+2*m.brake-4*m.wall-6*m.swim,
    y:-(2*length+4.95)-breath*.18-spring+m.spring+1.6*m.turn+2.6*m.brake
      +crouch*11.7+m.slide*17.4+m.dive*4.7+spin*4+m.impact*1.6};
  hip.y=Math.min(-10,hip.y);
  const drive=clamp(.53-m.vertical*.057);
  function target(side:number) {
    const phase=m.cycle+(side<0?.5:0);
    const foot=stepAt(phase,period,m.pace);
    const front=m.lead*side>0;
    const stride=gait*(1-.48*crouch);
    let x=mix(4.7*side,foot.x,stride);
    // As the heel lifts, pivot on the toe instead of cutting through
    // the floor with the front of the shoe.
    const clearance=8*Math.sin(Math.max(0,foot.roll))+5.6*(Math.cos(foot.roll)-1);
    let y=-5.6-Math.max(foot.lift,clearance)*stride;
    let roll=foot.roll*stride;
    x=mix(x,-3+side*9.5,m.brake);
    x=mix(x,x+3.4,crouch);
    const extend=1-m.brace;
    x=mix(x,front?6+7*drive:-5-(3+5*drive)*extend,m.air);
    y=mix(y,-5.6-(front?1+11*drive:6+4*drive)*extend,m.air);
    roll=mix(roll,front?-.14:.35+.4*drive,m.air);
    x=mix(x,-10+side*4,m.glide);
    y=mix(y,-10+side*3,m.glide);
    x=mix(x,side*3+1,m.dive);
    y=mix(y,-6,m.dive);
    x=mix(x,7+side*4,m.wall);
    y=mix(y,-11-side*5,m.wall);
    roll=mix(roll,-.6,m.wall);
    x=mix(x,m.rope-2+side*2,m.climb);
    y=mix(y,-14+hold(m.climbCycle+(side>0?.5:0))*.64,m.climb);
    x=mix(x,-8+side*5,m.grip);
    y=mix(y,-11+side*4,m.grip);
    x=mix(x,14+side*3.4,m.slide);
    y=mix(y,-6.2,m.slide);
    roll=mix(roll,-.48,m.slide);
    x=mix(x,-23+side*Math.sin(m.stroke*2)*4,m.swim);
    y=mix(y,-22+side*Math.cos(m.stroke*2)*7,m.swim);
    roll=mix(roll,.87,m.swim);
    x=mix(x,side*12,spin);
    y=mix(y,-11+side*3,spin);
    const offset=side*(2.5-1.6*gait)+foot.x*gait*.1;
    // The more extended foot limits pelvis height. Solve *both* ankles
    // before either knee so a late swing cannot move the planted leg.
    const dx=x-hip.x-offset;
    const floor=y-Math.sqrt(Math.max(0,(length*1.991)**2-dx*dx));
    hip.y=Math.max(hip.y,mix(hip.y,floor,clamp(1-(-y-5.6)/5)));
    return {x,y,roll,offset};
  }
  const a=target(1),b=target(-1);
  function solve(foot:typeof a){
    const chain=hinge({x:hip.x+foot.offset,y:hip.y},foot,length,1);
    return {...chain,roll:foot.roll};
  }
  return {hip,near:solve(a),far:solve(b)};
}

export function arm(m:Pose,root:Point,side:number,strength:number,spin:number) {
  const phase=(m.cycle+(side<0?.5:0))*tau;
  const amount=strength*m.gait*(1-m.turn*.6);
  const pump=Math.sin(phase-.22);
  const front=side*m.lead<0;
  const rise=clamp(.5-m.vertical*.052);
  let swing=side*.09-.1+amount*(pump*(.52+.39*m.pace)-.38*m.pace);
  let bend=.21+amount*(.54+.77*m.pace+.14*Math.sin(phase-.82));
  swing=mix(swing,front?.66+rise*.6:-.98-.48*rise,m.air);
  bend=mix(bend,front?.63+.7*rise:.45+.5*rise,m.air);
  swing=mix(swing,side>0?.64:-1.22,m.brake);
  swing=mix(swing,side>0?-.2:.7,m.crouch);
  swing=mix(swing,side>0?-1.27:.85,m.slide);
  swing=mix(swing,side>0?.51:-.55,m.dive);
  swing=mix(swing,side>0?-1.73:1.55,m.glide);
  bend=mix(bend,.72,m.crouch);
  bend=mix(bend,.22,m.glide+spin*(1-m.glide));
  swing=mix(swing,side*2.52,spin);
  const len=10.6+m.grip*3.25;
  const elbow=polar(root,swing,len);
  let wrist=polar(elbow,swing+bend,len);
  wrist=tween(wrist,{x:18,y:-42+side*6},m.push);
  wrist=tween(wrist,{x:17,y:-47+side*7},m.wall);
  wrist=tween(wrist,{x:m.rope,y:-51+hold(m.climbCycle+(side<0?.5:0))},m.climb);
  wrist=tween(wrist,{x:side*2,y:-78},m.grip);
  if(side>0)wrist=tween(wrist,{x:13,y:-64},m.reach);
  const paddle=m.stroke+side*Math.PI/2;
  wrist=tween(wrist,{x:root.x+Math.sin(paddle)*19,y:root.y+Math.cos(paddle)*14},m.swim);
  // Free arm swing uses forward kinematics. Only constrain the elbow when
  // there is a specific grip, so it never flips at the back of a stride.
  const lock=Math.max(m.push,m.wall,m.climb,m.grip,side>0?m.reach:0,m.swim);
  const chain=hinge(root,wrist,len,-1);
  return {root,joint:tween(elbow,chain.joint,lock),tip:chain.tip};
}

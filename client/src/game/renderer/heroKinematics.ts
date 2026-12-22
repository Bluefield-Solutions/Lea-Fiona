import { clamp, mix, strideDistance, styles, type HeroMotion } from '../heroMotion';

export type Pose=HeroMotion['current'];
export type Point={x:number;y:number};
export const tau=Math.PI*2;
export const polar=(p:Point,angle:number,len:number)=>({x:p.x+Math.sin(angle)*len,y:p.y+Math.cos(angle)*len});
export const tween=(a:Point,b:Point,t:number)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});

// The two links keep their lengths, even with a fully tucked knee. Keep a
// little flex at extension to avoid an abrupt reversal of joint velocity.
export function hinge(root:Point,goal:Point,len:number,bend:number) {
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

export const smooth=(t:number)=>clamp(t)**2*(3-2*clamp(t));
const rad=Math.PI/180;

// Sagittal-plane angles, measured from the downward vertical. A free leg
// folds at the knee behind the body before the thigh leads it forward.
// The calf trails the thigh and begins to retract before touchdown.
const jog = {
  thigh:[21,-5,-15,-1,22,43,53,51,43,34,21],
  shin: [-21,-48,-74,-90,-82,-59,-34,-13,1,-1,-21],
  shoe: [0,19,49,60,48,30,12,-2,-10,-6,0],
};
const walk = {
  thigh:[12,-5,-14,-9,6,21,30,32,29,25,12],
  shin: [-12,-22,-32,-46,-48,-32,-15,-2,7,5,-12],
  shoe: [0,4,18,31,26,13,4,-3,-9,-5,0],
};

function sample(track:number[],phase:number){
  const u=phase*10, i=Math.min(9,Math.floor(u));
  const a=track[i],b=track[i+1];
  const before=track[i===0?9:i-1],after=track[i===9?1:i+2];
  return curve(a,b,(b-before)*.5,(after-a)*.5,u-i)*rad;
}

export function stepAt(cycle:number,period:number,pace:number,sprint=jog) {
  const phase=cycle-Math.floor(cycle);
  const distance=(phase>.5?phase-1:phase)*period;
  const run=smooth((pace-.16)/.65);
  // Use world distance only for a planted foot. In flight, driving a
  // distant ankle target used to pull both knees nearly straight.
  const contact=mix(9.1,7,run);
  const free=smooth((Math.abs(distance)-contact*.72)/(contact*.92));
  const thigh=mix(sample(walk.thigh,phase),sample(sprint.thigh,phase),run);
  const shin=mix(sample(walk.shin,phase),sample(sprint.shin,phase),run);
  const roll=mix(sample(walk.shoe,phase),sample(sprint.shoe,phase),run)*free;
  return {thigh,shin,roll,free,distance};
}

// The star costume gives each jump a distinctive apex. Special charges
// also play the gesture on the ground, following the gameplay timer.
export function signature(m:Pose,row:number,suit:boolean,progress:number,powered:boolean) {
  const action=smooth(progress*6)*smooth((1-progress)*6);
  const apex=smooth(1-Math.abs(m.vertical+1)/10)*m.leap*m.air*(1-m.brace);
  const accent=Math.max(suit?apex:.34*apex,action);
  const wheel=row===0 && (powered || suit) ? action : 0;
  const split=row===0 ? Math.max(suit?apex:0,wheel*.72) : 0;
  const beat=progress*3*Math.PI;
  const hop=(row===1 || (!powered && !suit))?Math.sin(beat)**2:0;
  const swing=progress>0 ? Math.sin(progress*tau-Math.PI*.5)*.5+.5 : apex;
  return {row,progress,action,accent,wheel,split,hop,swing,apex};
}
export type Signature=ReturnType<typeof signature>;

// A hand holds one point on the rope for half a cycle. Traversing the
// same path in reverse on descent keeps both hands in sync with the rope.
export function hold(phase:number) {
  const f=phase-Math.floor(phase);
  return f<.5 ? (f-.25)*44 : curve(11,-11,22,22,(f-.5)*2);
}

export function legs(m:Pose,style:typeof styles.lea,adult:boolean,breath:number,s:Signature) {
  const len=adult?13.35:12.45;
  const period=strideDistance(style.period,m.pace);
  const gait=m.gait*(1-m.brake)*(1-m.slide)*(1-m.turn*.7);
  const run=smooth((m.pace-.16)/.65);
  const beat=Math.cos((m.cycle-.012)*tau*2);
  const spring=(.46-1.6*run)*beat*gait*style.spring;
  const crouch=m.crouch*(1-m.slide);
  const lunge=s.row===2?s.action*s.swing:0;
  const transfer=.9*m.twist-m.drive*1.2-m.recoil*1.6;
  const hip={x:transfer-3.2*m.balance-3.8*crouch-6*m.slide+2*m.brake-4*m.wall-6*m.swim+2*lunge,
    y:-(2*len+4.6)-breath*.18-spring+m.spring+1.6*m.turn+2.6*m.brake
      +m.load*2.35+m.drive*1.7+m.recoil*1.8+m.coast*1.5+m.balance*1.35+crouch*11.7+m.slide*17.4+m.dive*4.7+s.wheel*3+m.impact*1.6+3*lunge};
  hip.y=Math.min(-10,hip.y);
  const drive=smooth(.56-m.vertical*.047);
  const activity=Math.max(m.air,m.climb,m.swim,m.grip,m.slide,m.wall,m.dive,m.glide,s.action);
  function target(side:number) {
    const foot=stepAt(m.cycle+(side<0?.5:0),period,m.pace);
    const front=m.lead*side>0;
    // Rotate the pelvis a little, but never move a hip socket beyond
    // the waistband. Both legs always start inside the same pelvis.
    const offset=-side*(2.45-1.96*gait)+.85*gait*Math.sin((m.cycle-.49)*tau)*side;
    const stride=gait*(1-.45*crouch);
    const free=foot.free*stride;
    const sx=hip.x+offset+len*(Math.sin(foot.thigh)+Math.sin(foot.shin));
    const sy=hip.y+len*(Math.cos(foot.thigh)+Math.cos(foot.shin));
    let x=mix(-4.3*side,-foot.distance,stride)+free*(sx+foot.distance);
    // Clear the floor through toe-off. At heel strike the heel touches
    // first, then the whole shoe rolls flat under the load.
    let roll=foot.roll*stride;
    if(foot.distance<0)roll-=.13*stride*smooth((-foot.distance-2)/5)*(1-foot.free);
    const clear=Math.max(0,Math.sin(roll)*(roll>0?8:-5)+5.6*(Math.cos(roll)-1));
    let y=Math.min(mix(-5.6,sy,free),-5.6-clear);
    x=mix(x,-side*7.7,m.coast);
    x=mix(x,-3+side*8.4,m.brake);
    x+=3*crouch-m.balance*(side>0?3:5.5);
    y-=side<0?m.balance*3:0;
    roll-=side<0?m.balance*.32:0;
    const extend=1-m.brace;
    const trailing=front?0:m.brace;
    roll=mix(roll,0,m.load);
    x=mix(x,front?5+3*drive:-4-(3+4*drive)*extend,m.air);
    y=mix(y,-5.6-(front?1+(8+style.spring)*drive:5+5*drive)*extend,m.air);
    roll=mix(roll,front?-.07*extend:.28*extend+.51*drive,m.air);
    // Let the rear heel follow rather than making both shoes stamp down.
    y-=trailing*2.2*m.air;
    roll+=trailing*.18*m.air;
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
    y=mix(y,-6.5,m.slide);
    roll=mix(roll,-.45,m.slide);
    x=mix(x,-23+side*Math.sin(m.stroke*2)*4,m.swim);
    y=mix(y,-22+side*Math.cos(m.stroke*2)*7,m.swim);
    roll=mix(roll,.87,m.swim);
    if(s.row===1 || s.hop>0){
      const lift=side>0?s.accent:0;
      x=mix(x,side>0?-9:3,s.action);
      y=mix(y,side>0?-15:-5.6,s.action);
      roll=mix(roll,1,lift*clamp((-y-5.6)/5));
    } else if(s.row===2){
      x=mix(x,-side*(5+s.swing*5),s.action);
      y=mix(y,-5.6,s.action);
    } else if(s.row===3){
      x=mix(x,side>0?-8:3,s.action);
      y=mix(y,side>0?-6-9*s.swing:-5.6,s.action);
      roll=mix(roll,.8,s.accent*(side>0?1:0)*clamp((-y-5.6)/5));
    }
    return {x,y,roll,offset,foot};
  }
  const a=target(1),b=target(-1);
  // Lower the pelvis only to support actual contact, leaving the
  // recovery foot entirely free. Never pin a swinging ankle to the floor.
  for(const f of [a,b]){
    const support=smooth((f.y+9)/3.4)*(1-m.air)*(1-m.swim)*(1-m.grip)*(1-m.climb);
    const dx=f.x-hip.x-f.offset;
    const minY=f.y-Math.sqrt(Math.max(0,(len*1.975)**2-dx*dx));
    hip.y+=Math.max(0,minY-hip.y)*support;
  }
  function solve(f:typeof a,side:number){
    const root={x:hip.x+f.offset,y:hip.y};
    const chain=hinge(root,f,len,1);
    // Interpolate angles, never the positions of two drawn limbs.
    const free=f.foot.free*gait*(1-activity)*(1-crouch);
    const thigh=Math.atan2(chain.joint.x-root.x,chain.joint.y-root.y);
    const shin=Math.atan2(chain.tip.x-chain.joint.x,chain.tip.y-chain.joint.y);
    let upper=mix(thigh,f.foot.thigh,free);
    let lower=mix(shin,f.foot.shin,free);
    if(s.split>0){
      const sign=side*m.lead;
      upper=mix(upper,sign>0?1.68:-1.27,s.split);
      lower=mix(lower,sign>0?1.42:-1.54,s.split);
      f.roll=mix(f.roll,sign>0?.26:1.04,s.split);
    }
    const joint=polar(root,upper,len);
    const tip=polar(joint,lower,len);
    // Keep the sole tangent to the floor while changing from joint
    // animation to a planted foot. Re-solve both links, preserving length.
    const sole=-5.6-Math.max(0,Math.sin(f.roll)*(f.roll>0?8:-5)+5.6*(Math.cos(f.roll)-1));
    if(tip.y>sole && activity<.01){
      const planted=hinge(root,{x:tip.x,y:sole},len,1);
      return {...planted,roll:f.roll};
    }
    return {root,joint,tip,roll:f.roll};
  }
  return {hip,near:solve(a,1),far:solve(b,-1)};
}

export function arm(m:Pose,root:Point,side:number,strength:number,s:Signature) {
  const phase=(m.cycle+(side<0?.5:0))*tau;
  const amount=strength*m.gait*(1-m.turn*.6);
  const pump=Math.sin(phase+.06);
  const front=side*m.lead<0;
  const rise=clamp(.5-m.vertical*.052);
  let swing=side*.09-.1+amount*(pump*(.52+.39*m.pace)-.38*m.pace);
  let bend=.21+amount*(.54+.77*m.pace+.14*Math.sin(phase-.82));
  // Idle beats: stretch, wave, check watch, hand on hip.
  if(m.idle>.001){
    const gesture=s.row===0?-side*2.55:s.row===1?(side>0?-.44:1.75+.28*m.wave):
      s.row===2?(side>0?.71:-.29):(side>0?-.99:1.23);
    const flex=s.row===0?.12:s.row===1?(side>0?.48:1.12):s.row===2?(side>0?1.86:.33):(side>0?2.23:.44);
    swing=mix(swing,gesture,m.idle);
    bend=mix(bend,flex,m.idle);
  }
  swing=mix(swing,-side*1.05,m.coast);
  bend+=m.drive*.34;
  swing=mix(swing,-side*1.33,m.balance);
  swing=mix(swing,side>0?-1.03:.7,m.load*.8);
  const cheer=m.delight*(1-m.gait)*(1-m.balance);
  swing=mix(swing,side>0?-.54:1.82,cheer);
  bend=mix(bend,.84,cheer);
  swing=mix(swing,front?.66+rise*.6:-.98-.48*rise,m.air);
  bend=mix(bend,front?.63+.7*rise:.45+.5*rise,m.air);
  swing=mix(swing,side>0?.64:-1.22,m.brake);
  swing=mix(swing,side>0?-.2:.7,m.crouch);
  swing=mix(swing,side>0?-1.27:.85,m.slide);
  swing=mix(swing,side>0?.51:-.55,m.dive);
  swing=mix(swing,side>0?-1.73:1.55,m.glide);
  bend=mix(bend,.72,m.crouch);
  bend=mix(bend,.22,m.glide);
  if(s.row===0){
    swing=mix(swing,front?2.26:-2.17,Math.max(s.split,s.accent));
    swing=mix(swing,-side*2.91,s.wheel);
    bend=mix(bend,.12,Math.max(s.wheel,s.split));
  }else if(s.row===1){
    swing=mix(swing,side>0?-1.35:1.4+.54*s.swing,s.accent);
    bend=mix(bend,side>0?.55:.38,s.accent);
  }else if(s.row===2){
    // Wind the case back, then swing from the shoulder. The other
    // hand counterbalances the weight and rises on the jumping salute.
    swing=mix(swing,side>0?-1.26+2.58*s.swing:1.42-2.46*s.swing,s.action);
    bend=mix(bend,side>0?.22:.97,s.action);
    swing=mix(swing,side>0?-.63:2.06,s.accent*(1-s.action));
    bend=mix(bend,side>0?.12:.56,s.accent*(1-s.action));
  }else{
    swing=mix(swing,side>0?-1.64:.73+1.38*s.swing,s.accent);
    bend=mix(bend,side>0?.41:.68,s.accent);
  }
  const len=10.6+m.grip*3.25+s.wheel*4.5;
  const elbow=polar(root,swing,len);
  let wrist=polar(elbow,swing+bend,len);
  const brace=Math.max(m.push,m.recoil);
  wrist=tween(wrist,{x:17-m.recoil*4,y:-42+side*6},brace);
  wrist=tween(wrist,{x:17,y:-47+side*7},m.wall);
  wrist=tween(wrist,{x:m.rope,y:-51+hold(m.climbCycle+(side<0?.5:0))},m.climb);
  wrist=tween(wrist,{x:side*2,y:-78},m.grip);
  if(side>0)wrist=tween(wrist,{x:13,y:-64},m.reach);
  const paddle=m.stroke+side*Math.PI/2;
  wrist=tween(wrist,{x:root.x+Math.sin(paddle)*19,y:root.y+Math.cos(paddle)*14},m.swim);
  // Free arm swing uses forward kinematics. Only constrain the elbow when
  // there is a specific grip, so it never flips at the back of a stride.
  const lock=Math.max(brace,m.wall,m.climb,m.grip,side>0?m.reach:0,m.swim);
  const chain=hinge(root,wrist,len,-1);
  return {root,joint:tween(elbow,chain.joint,lock),tip:chain.tip};
}

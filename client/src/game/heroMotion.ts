import type { Player } from './entities/player';

// Period is the distance between two plants of the same shoe at a sprint.
// Body dynamics are cosmetic. Everyone has exactly the same reach in a level.
export const styles = {
  fiona:   { period: 160, spring: 1.24, drive: .91, arm: 1.08, fold: .55, settle: .34 },
  lea:     { period: 170, spring: .94, drive: 1.15, arm: 1.02, fold: 1,   settle: .39 },
  stephan: { period: 184, spring: .76, drive: 1.04, arm: .95, fold: .7,  settle: .28 },
  vio:     { period: 176, spring: .86, drive: .85, arm: .88, fold: .6,  settle: .32 },
};

export const mix = (a:number,b:number,t:number) => a+(b-a)*t;
export const clamp = (n:number,min=0,max=1) => Math.min(max,Math.max(min,n));

// Short steps at a walk, then lengthen the stride instead of doubling cadence.
export function strideDistance(period:number,pace:number) {
  return period*(.4+.6*pace);
}

class Pose {
  cycle=0; lead=1; gait=0; pace=0; lean=0; pitch=0; slope=0;
  air=0; vertical=0; crouch=0; slide=0; brake=0; wall=0; dive=0;
  swim=0; climb=0; grip=0; reach=0; climbCycle=0; turn=0; hurt=0;
  leap=0; glide=0; brace=0; impact=0; push=0; stroke=0; rope=0;
  recoil=0; drive=0; coast=0; twist=0;
  balance=0; idle=0; wave=0; delight=0; load=0;
  spring=0; hair=0; cloth=0; tress=0; glance=0; size=1;
  // Turning round and tricks. All angles unwind to zero.
  yaw=0; spin=0; flip=0; tuck=0; twirl=0; sway=0;
  // Which take-off: from a stand, or one of the running jumps.
  high=0; fist=0; bounce=0;
  // Time in the air keeps arms and legs moving, a long fall frightens.
  hang=0; plunge=0;
  // Pastimes at rest, the joy at the flag and the fall when a life is lost.
  greet=0; dance=0; beat=0; cheer=0; faint=0;
  // Share of the stride in each foot. At a stop they come to rest in turn.
  nearStep=0; farStep=0; loft=0;
  // Momentum: hips and arms go on when the body stops, and the whole figure
  // stretches in flight and gives way on landing.
  surge=0; fling=0; stretch=0;
}
type Key=keyof Pose;
const trickTime=25;

// Animating on the gameplay clock keeps contacts stable on 60/90/120 Hz
// screens, during hit-stop, slow motion and deterministic frame stepping.
export class HeroMotion {
  readonly previous=new Pose();
  readonly current=new Pose();
  private sampled=new Pose();
  private quiet=0;
  private score=0;
  private velocity=0;
  private wasGrounded=false;
  private lastX=NaN;
  private lastY=NaN;
  private facing=1;
  private lastInvincible=0;
  private lastSpeed=0;
  private lastVertical=0;
  private jumps=0;
  private act=0;
  private falling=0;
  private leading=1;
  private clock=0;
  private trick=0;
  private way=1;
  private halt=0;
  private roll=0;
  private last=true;
  private hit={load:0,hurt:0,impact:0,recoil:0,turn:0,delight:0,bounce:0};
  private rates:Partial<Record<Key,number>>={};
  private aims:Partial<Record<Key,number>>={};
  private static keys = Object.keys(new Pose()) as Key[];

  // A spring towards the goal, and the goal itself moves over softly. So every
  // movement gathers speed instead of starting with a kick.
  private ease(k:Key,goal:number,rate:number,damp=1,soft=.5){
    const s=this.current, r=rate*1.12, w=r*r;
    const aim=this.aims[k]=mix(this.aims[k]??s[k],goal,soft);
    const v=((this.rates[k]??0)+w*(aim-s[k]))/(1+2*damp*r+w);
    this.rates[k]=v;s[k]+=v;
  }
  // The same turn counted from zero again. The picture does not change.
  private unwind(k:'yaw'|'spin'|'flip',by:number){
    this.current[k]+=by;this.previous[k]+=by;
    if(this.aims[k]!==undefined)this.aims[k]!+=by;
  }

  sample(lag:number) {
    for(const k of HeroMotion.keys) this.sampled[k]=mix(this.current[k],this.previous[k],lag);
    return this.sampled;
  }

  // A lost life: the hero tumbles backwards out of the picture.
  collapse(){
    Object.assign(this.previous,this.current);
    this.ease('faint',1,.5);this.ease('air',1,.5);this.ease('flip',-1.25,.16);
    this.ease('spin',0,.4);this.ease('yaw',0,.4);this.ease('gait',0,.5);
    this.ease('hair',-.3,.3,.6);this.ease('cloth',-.5,.25,.6);this.ease('tress',-.7,.2,.6);
  }

  // Joy at the flag while the points are counted.
  celebrate(){
    const s=this.current;
    Object.assign(this.previous,s);
    for(const k of ['gait','nearStep','farStep','loft','surge','fling','stretch','pace','air','brake','slide','crouch','grip','dive','wall','glide','push','lean','load','hurt','pitch','idle','greet','dance'] as Key[])this.ease(k,0,.35);
    for(const k of ['yaw','spin','flip','tuck','twirl'] as Key[])this.ease(k,0,.4);
    this.ease('cheer',1,.22);
    s.beat+=.135;
    const swing=.34*Math.cos(s.beat*2)*s.cheer;
    this.ease('hair',swing,.4,.5);this.ease('cloth',s.hair,.35,.5);this.ease('tress',s.cloth,.3,.5);
  }

  advance(p:Player, travel:number, underwater:boolean, look:number, floorDistance=0, headHit=false, edge=0) {
    const s=this.current, style=styles[p.character], x=p.x+p.width/2, y=p.y+p.height;
    const reset=!(Math.abs(x-this.lastX)<48 && Math.abs(y-this.lastY)<48);
    if(reset){
      Object.assign(s,new Pose());
      this.velocity=this.lastSpeed=0;
      this.wasGrounded=p.onGround;
      this.facing=p.direction;
      this.quiet=0;this.score=p.score;this.trick=0;this.roll=0;this.rates={};this.aims={};this.leading=1;
      this.lastVertical=0;
      for(const k of Object.keys(this.hit) as (keyof typeof this.hit)[])this.hit[k]=0;
    }
    const hit=this.hit;
    Object.assign(this.previous,s);
    const hanging=p.isSwinging||p.isVineSwinging;
    const swim=p.inPool || (underwater && !p.onGround);
    const flight=!p.onGround&&!hanging&&!swim&&!p.isClimbing;
    const coasting=p.onIce && p.onGround && !p.isSliding && !p.isSkidding &&
      Math.abs(p.velX)<Math.abs(this.lastSpeed) && travel>.6 && Math.abs(p.velX-this.lastSpeed)<.32;
    const reverse=p.onGround && p.velX*p.direction<-.04 && !p.isSliding;
    const walking=p.onGround&&!coasting&&!reverse&&!p.isSliding&&!p.isSkidding&&!swim&&travel>.025&&!reset;
    const speed=clamp((walking ? travel : Math.abs(p.velX))/6.8);
    const turning=this.facing!==p.direction;
    if(turning){
      // Half a turn away from the new direction shows the very same picture.
      // From there the body comes round within a few frames.
      this.unwind('yaw',s.yaw>0?-Math.PI:Math.PI);
      s.slope=-s.slope;this.previous.slope=s.slope;
      // A trick goes on in the same direction on the screen.
      for(const k of ['spin','flip'] as const){s[k]=-s[k];this.previous[k]=-this.previous[k];this.rates[k]=-(this.rates[k]??0);delete this.aims[k];}
      this.way=-this.way;
      hit.turn=1;
    }
    this.ease('yaw',0,.4);
    // A real take-off starts a signature jump. A walk off a ledge,
    // a rope release or a wall slide must not trigger the stunt.
    const launched=p.jumpedThisFrame || p.doubleJumpedThisFrame ||
      (this.wasGrounded && flight && p.velY < -4);
    if(launched)s.leap=1;
    else if(!flight || p.velY>3 || headHit || p.isWallSliding || p.isGroundPounding || p.isGliding)s.leap*=.62;
    if(launched && !p.doubleJumpedThisFrame && this.wasGrounded){
      // From a stand straight up, on the run in turn a leap or a raised fist.
      const running=s.gait>.3;
      if(running)this.jumps++;
      s.high=this.previous.high=running?0:1;
      s.fist=this.previous.fist=running&&this.jumps%2===0?1:0;
    }
    // The second jump is a trick: a somersault or a pirouette.
    const spins=p.character==='fiona'||p.character==='vio';
    if(p.doubleJumpedThisFrame && !this.trick){this.trick=1;this.way=1;}
    if(this.trick){
      const k=spins?'spin':'flip';
      this.trick+=flight&&!(floorDistance>0&&floorDistance<34)?1:2.5;
      const t=clamp((this.trick-1)/trickTime);
      // Slow at both ends, so the trick grows out of the jump.
      s[k]=this.way*2*Math.PI*t*t*t*(10-t*(15-6*t));delete this.aims[k];
      if(t===1){this.unwind(k,-this.way*2*Math.PI);this.trick=0;}
    } else if(s.flip){
      // Get up again after a fall.
      if(Math.abs(s.flip)<.004)s.flip=0;else this.ease('flip',0,.35);
    }
    const turningOver=this.trick>0&&this.trick<trickTime*.72 || p.flipSpin>8;
    this.ease('tuck',turningOver&&(!spins||p.flipSpin>8)?1:0,.52);
    this.ease('twirl',turningOver&&spins&&p.flipSpin<=8?1:0,.45);
    this.ease('faint',0,.4);this.ease('cheer',0,.4);
    // Bouncing off an enemy or a spring: knees up, arms up.
    const thrown=flight && !launched && this.lastVertical>.5 && p.velY<-4 && p.invincibleTimer<=this.lastInvincible;
    hit.bounce=thrown?1:hit.bounce*(flight&&p.velY<2?.965:.8);
    this.ease('bounce',hit.bounce,.6,.85);
    hit.impact=headHit ? 1.3 : hit.impact*.8;this.ease('impact',hit.impact,.8);
    this.ease('push',p.wallContactDir===p.direction && p.onGround ? 1:0,.42);
    const close=flight && p.velY>0 && floorDistance>0 ? clamp(1-floorDistance/(p.velY*5+8)):0;
    this.ease('brace',close,.62,.9);
    if(flight)s.hang+=.17;
    this.falling=flight&&p.velY>3&&!p.isGliding&&!p.isGroundPounding?this.falling+1:0;
    this.ease('plunge',this.falling>30?1:0,.4);
    this.ease('glide',p.isGliding?1:0,.34,.8);
    if(swim)s.stroke+=.095+Math.min(.13,Math.hypot(p.velX,p.velY)*.02);
    const accel=(p.velX-this.lastSpeed)*p.direction;
    if(!turning)hit.turn*=.74;
    this.ease('turn',hit.turn,.5);
    hit.hurt=p.invincibleTimer>this.lastInvincible+3&&!reset ? 1.25 : hit.hurt*.9;
    this.ease('hurt',Math.min(1,hit.hurt),.75);
    const hitSide=!reset && p.wallContactDir===p.direction && this.lastSpeed*p.direction>2 &&
      Math.abs(p.velX)<.2 && !p.isClimbing;
    hit.recoil=hitSide?1.3*clamp(Math.abs(this.lastSpeed)/6):hit.recoil*.82;
    this.ease('recoil',hit.recoil,.75);
    this.ease('drive',walking?clamp(accel*1.35):0,.45);
    this.ease('coast',coasting?clamp(speed*1.7):0,.38);
    const landed=!this.wasGrounded && p.onGround && !swim;
    // Load through the hip and shoulders on impact, then release on push-off.
    hit.load=landed?1.5*clamp((this.lastVertical-2)/11)*(p.footing==="sand"?1.14:.96):hit.load*(flight?.4:.8);
    this.ease('load',hit.load,.72,.75);
    const free=!p.isDucking&&!p.isSliding&&!p.superMoveTimer&&!swim&&!hanging&&!p.isClimbing;
    const quiet=free&&p.onGround&&travel<.08&&s.push<.05&&Math.abs(look)<.6;
    if(this.quiet>330||!(quiet&&!edge&&!turning)){
      if(this.quiet>104)this.act++;
      this.quiet=0;
    }else this.quiet++;
    // Pastimes at rest take turns: wave, own dance, stretch.
    const pastime=this.quiet>104&&this.quiet<232?this.act%3:-1;
    this.clock++;
    this.ease('greet',pastime===0?1:0,.24,.9);
    this.ease('dance',pastime===1?1:0,.24,.9);
    this.ease('idle',pastime===2?1:0,.16);
    s.wave=Math.sin(this.clock*.29);
    s.beat+=.115;
    hit.delight=free&&p.score>this.score?1.15:hit.delight*(free?.92:.45);
    this.ease('delight',Math.min(1,hit.delight),.5);
    this.score=p.score;
    this.ease('balance',free&&p.onGround?edge*(1-clamp(travel/2)):0,.32,.8);
    if(!this.wasGrounded&&p.onGround&&!swim&&this.previous.vertical>.8){
      this.velocity=clamp(Math.max(0,this.previous.vertical)*.33,.4,4)*style.spring;
    }
    if(p.jumpedThisFrame||p.doubleJumpedThisFrame)this.velocity=-1.85;
    if(headHit)this.velocity=1.6;
    this.velocity=(this.velocity-s.spring*.24)*.67;
    s.spring=clamp(s.spring+this.velocity,-3,6);
    s.size=mix(s.size,p.isPoweredUp?1.175:1,.24);
    this.ease('pace',speed,speed>s.pace?style.settle:.34,1,.6);
    // The first step from a stand pushes off with the foot that is behind.
    if(walking && s.gait<.03 && s.air<.05 && !landed)
      this.previous.cycle=s.cycle=Math.round(s.cycle)+3.6/(strideDistance(style.period,s.pace)*s.size);
    if(walking){
      const surface=travel*Math.hypot(1,p.slope);
      const oldPeriod=strideDistance(style.period,this.previous.pace)*this.previous.size;
      const period=strideDistance(style.period,s.pace)*s.size;
      // Changing cadence while the foot is down must not move that shoe.
      // Measure from the last half-cycle (one contact per foot), then
      // re-express that distance in the new stride before advancing it.
      const plant=Math.round(s.cycle*2)*.5;
      const offset=(s.cycle-plant)*oldPeriod;
      if(landed && this.previous.air>.6){
        const support=this.leading>0?0:.5;
        s.cycle=Math.round(s.cycle-support)+support-4/period;
        this.previous.cycle=s.cycle;
      }else{
        if(Math.abs(offset)<9 && !turning)s.cycle=plant+offset/period;
        // The leg in the air keeps its swing when the body brakes hard.
        const step=Math.max(surface/period,turning?0:this.roll*.78);
        s.cycle+=step;this.roll=Math.min(step,8/period);
      }
      this.last=Math.abs(s.cycle-Math.round(s.cycle))<.25;
    }else{
      // Legs have momentum: the stride runs out instead of freezing.
      this.roll*=.78;s.cycle+=this.roll;
    }
    // Preserve which knee was leading at take-off. Switching to a fixed
    // "jump leg" half way through a stride made the ankles cross in midair.
    if(this.wasGrounded && flight) {
      this.leading=s.gait<.25 || Math.sin((s.cycle+.02)*Math.PI*2)<0 ? 1 : -1;
      if(s.air<.1)this.previous.lead=s.lead=this.leading;
    }
    this.ease('lead',this.leading,.6);
    if(p.isClimbing&&!reset){
      s.climbCycle+=(this.lastY-y)/(44*s.size);
      s.rope=clamp((p.ropeCenterX-x)*p.direction/s.size,-14,14);
    }
    this.ease('gait',walking?clamp(travel/1.35):0,walking ? .5:.27);
    // The foot in the air lands first, then the other one steps up to it.
    this.halt=walking||flight?0:this.halt+1;
    for(const [k,waits] of [['nearStep',this.last],['farStep',!this.last]] as const){
      const goal=walking?clamp(travel/1.35):waits&&this.halt<7&&this.halt>0?Math.min(1,s[k]):0;
      this.ease(k,goal,walking?.55:.4);
    }
    const turnOfHip=Math.cos((s.cycle+.024)*Math.PI*2)*s.gait*(1-s.air)*(1-s.brake);
    s.twist=mix(s.twist,turnOfHip,.57);
    this.ease('vertical',p.velY,.9);
    this.ease('air',flight?1:0,flight ? .72:1.05,1,flight?.6:.85);
    // The arms join in a moment after the legs.
    this.ease('loft',flight?1:0,flight?.46:.42);
    this.ease('crouch',p.isDucking?1:0,.46,.75);
    this.ease('slide',p.isSliding?1:0,.46,.8);
    this.ease('brake',p.isSkidding?1:reverse?clamp(speed*2.7,.26,1):0,.4,.75);
    this.ease('wall',p.isWallSliding && p.wallContactDir===p.direction && flight?1:0,.6,.85);
    this.ease('dive',p.isGroundPounding?1:0,.6,.8);
    this.ease('climb',p.isClimbing?1:0,.55);
    this.ease('grip',hanging?1:0,.65);
    this.ease('reach',p.grappleActive?1:0,.55,.8);
    this.ease('swim',swim?1:0,.32);
    s.slope=mix(s.slope,p.onGround?p.slope*p.direction:0,p.onGround?.88:.5);
    this.ease('glance',Math.max(look,s.balance),.22);
    const lean=style.drive*(speed*.18+clamp(accel,-1,1)*.063)+s.brake*.16+s.push*.1
      +s.drive*.089-s.recoil*.23-s.balance*.19+s.load*.13-s.wall*.17-s.hurt*.18+(p.dashTimer>0 ? .23:0);
    const push=this.wasGrounded&&p.onGround&&!turning&&!hitSide?clamp(-accel,-1,1.7):0;
    this.ease('surge',push,.3,.5);
    this.ease('fling',clamp(push*.3,-.22,.5)+(flight?clamp(p.velY*-.012,-.1,.1):0),.26,.42);
    this.ease('stretch',flight&&!this.trick?clamp(Math.abs(p.velY)*.006-.012,0,.055):-.05*clamp(hit.load),.42,.5);
    this.ease('lean',lean,style.settle+.04,.75);
    this.ease('pitch',clamp(s.vertical*.016+s.slope*.16-s.drive*.1-s.recoil*.14,-.24,.2),.34,.85);
    // Hair as a chain: every link follows the one above it a little later.
    // The bob of the steps, a stop and a turn run through it to the tips.
    const bob=Math.cos((s.cycle*2+.1)*Math.PI*2)*s.gait*(.05+.1*s.pace);
    const pull=speed*.58+clamp(p.velY*.026,-.3,.42)+s.spring*.04+bob
      +clamp(accel,-1,1)*.42-Math.abs(Math.sin(s.yaw))*.55+s.twirl*.8-s.load*.3
      +.12*Math.sin(s.beat*2)*s.dance;
    this.ease('hair',pull,.52,.5);
    this.ease('cloth',s.hair,.5,.42);
    this.ease('tress',s.cloth,.46,.4);
    // The head arrives after the shoulders.
    this.ease('sway',s.lean,.3,.6);
    this.lastVertical=p.velY;
    this.lastX=x;this.lastY=y;this.lastSpeed=p.velX;this.wasGrounded=p.onGround;
    this.facing=p.direction;this.lastInvincible=p.invincibleTimer;
    if(reset)Object.assign(this.previous,s);
  }
}

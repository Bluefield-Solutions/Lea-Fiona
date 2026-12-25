import type { Player } from './entities/player';
import { BODY } from './constants';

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

const smoothstep=(t:number)=>clamp(t)**2*(3-2*clamp(t));

// Quick steps are what makes somebody look in a hurry: short ones right away,
// longer ones only on the way to a sprint. Three to three and a half strides a second.
export function strideDistance(period:number,pace:number) {
  return period*(.21+.52*pace);
}
/** How hard somebody runs. Half the speed is already a proper run, not a stroll. */
export const effort=(pace:number)=>1-Math.pow(1-clamp(pace),2.2);

export class Pose {
  cycle=0; lead=1; gait=0; pace=0; lean=0; pitch=0; slope=0;
  air=0; vertical=0; crouch=0; slide=0; brake=0; wall=0; dive=0;
  swim=0; climb=0; grip=0; reach=0; climbCycle=0; turn=0; hurt=0;
  leap=0; glide=0; brace=0; impact=0; push=0; stroke=0; rope=0;
  recoil=0; drive=0; coast=0; twist=0;
  balance=0; idle=0; wave=0; delight=0; load=0;
  spring=0; hair=0; cloth=0; tress=0; glance=0; size=BODY;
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
  // Gymnastics. over turns the whole figure, support says that hands or feet
  // carry it on the floor, open is the straddle or split of the legs.
  gym=0; over=0; open=0; support=0;
  salto=0; finish=0; scale=0; sit=0; up=0;
  // The gym suit stays on until she stands again, swirl draws the ribbons.
  kit=0; swirl=0;
}
type Key=keyof Pose;
const trickTime=25;
// A figure on the floor. Its angle follows the way that is covered, so hands
// and feet stay where they are planted.
type Figure={kind:'stand'|'wheel';t:number;hold:number;angle:number;split:number;proud:boolean};
const quintic=(t:number)=>{t=clamp(t);return t*t*t*(10-t*(15-6*t));};
const kickUp=17, comeDown=19;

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
  private figure:Figure|null=null;
  private figures=0;
  private tricks=0;
  private somersault=0;
  private charged=0;
  private pose=0;
  private party=0;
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
  private unwind(k:'yaw'|'spin'|'flip'|'over',by:number){
    this.current[k]+=by;this.previous[k]+=by;
    if(this.aims[k]!==undefined)this.aims[k]!+=by;
  }

  private gymnast=false;

  sample(lag:number) {
    for(const k of HeroMotion.keys) this.sampled[k]=mix(this.current[k],this.previous[k],lag);
    return this.sampled;
  }

  // A lost life: the hero tumbles backwards out of the picture.
  collapse(){
    Object.assign(this.previous,this.current);
    this.ease('faint',1,.5);this.ease('air',1,.5);this.ease('flip',-1.25,.16);
    this.ease('spin',0,.4);this.ease('yaw',0,.4);this.ease('gait',0,.5);
    this.figure=null;this.rest(.4);
    this.ease('hair',-.3,.3,.6);this.ease('cloth',-.5,.25,.6);this.ease('tress',-.7,.2,.6);
  }

  private rest(rate:number,skip=''){
    if(this.current.over)this.settle(rate);
    for(const k of ['gym','open','support','salto','finish','scale','sit','up'] as Key[])if(!skip.includes(k))this.ease(k,0,rate);
  }
  // Back to the feet by the shorter way.
  private settle(rate:number){
    const s=this.current;
    if(Math.abs(s.over)>Math.PI)this.unwind('over',s.over>0?-2*Math.PI:2*Math.PI);
    if(Math.abs(s.over)<.004)s.over=0;else this.ease('over',0,rate);
  }

  // A handstand on the spot, a cartwheel or a walkover on the move.
  private perform(p:Player,travel:number,free:boolean){
    const s=this.current, f=this.figure;
    if(f&&!free){this.figure=null;}
    else if(f){
      f.t++;
      if(f.kind==='stand'){
        const down=kickUp+f.hold;
        if(travel>.8||!p.onGround){f.kind='wheel';f.t=12;}
        else f.angle=Math.PI*(f.t<down?quintic(f.t/kickUp):1-quintic((f.t-down)/comeDown));
        if(f.t>=down+comeDown){this.figure=null;this.pose=f.proud?46:0;}
        // Kick up in a split, close the legs, show the split once more.
        const show=f.hold>50?Math.sin(clamp((f.t-kickUp-14)/(f.hold-28))*Math.PI)**.7:0;
        const closed=smoothstep((f.t-kickUp+3)/9)*smoothstep((down-f.t+3)/9);
        this.ease('open',Math.max(1-closed,show),.5,.9);
      }
      if(f.kind==='wheel'){
        const left=2*Math.PI-f.angle;
        f.angle+=Math.min(left,clamp(travel/(45*s.size),.108,.155)*Math.min(1,.35+f.t/11)*Math.min(1,.4+left*1.3));
        this.ease('open',left>.55?f.split:.25,.42,.9);
        if(left<.012){this.unwind('over',-this.way*2*Math.PI);f.angle=0;this.figure=null;this.pose=f.proud?46:0;}
      }
      if(this.figure||f.kind==='wheel')s.over=this.way*f.angle;
      delete this.aims.over;this.rates.over=0;
    }
    const g=this.figure, near=g?.kind==='wheel'?2*Math.PI-g.angle:9;
    if(!g){if(s.over)this.settle(.42);this.ease('open',0,.4);}
    this.ease('gym',g&&near>.5?1:0,g?.55:.36,.95);
    this.ease('support',p.onGround?1:0,.5);
  }

  // Joy at the flag while the points are counted.
  celebrate(){
    const s=this.current;
    Object.assign(this.previous,s);
    for(const k of ['gait','nearStep','farStep','loft','surge','fling','stretch','pace','air','brake','slide','crouch','grip','dive','wall','glide','push','lean','load','hurt','pitch','idle','greet','dance'] as Key[])this.ease(k,0,.35);
    for(const k of ['yaw','spin','flip','tuck','twirl'] as Key[])if(k!=='flip'||!this.gymnast||this.party>30)this.ease(k,0,.4);
    // The gymnast adds a somersault from the stand and presents her landing.
    const t=this.party++, solo=this.gymnast&&t<72;
    this.figure=null;this.rest(.4,'finish'+(solo?'up':''));
    if(solo&&t>=30)this.ease('up',0,.5);
    if(this.gymnast&&t<30){
      const u=clamp((t-6)/22);
      s.flip=-2*Math.PI*quintic(u);delete this.aims.flip;this.rates.flip=0;
      this.ease('tuck',u>.12&&u<.72?1:0,.6);this.ease('up',u>0&&u<1?34*Math.sin(Math.PI*u):0,.9,1,.9);
      if(t===29)this.unwind('flip',2*Math.PI);
    }
    this.ease('finish',solo&&t>26?1:0,.4,.8);
    this.ease('cheer',solo?0:1,.22);
    s.beat=solo?0:s.beat+.135;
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
      this.quiet=0;this.score=p.score;this.trick=0;this.roll=0;this.figure=null;this.pose=0;this.rates={};this.aims={};this.leading=1;
      this.lastVertical=0;
      for(const k of Object.keys(this.hit) as (keyof typeof this.hit)[])this.hit[k]=0;
    }
    const hit=this.hit, gymnast=this.gymnast=p.character==='lea';
    this.party=0;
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
      for(const k of ['spin','flip','over'] as const){s[k]=-s[k];this.previous[k]=-this.previous[k];this.rates[k]=-(this.rates[k]??0);delete this.aims[k];}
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
      s.fist=this.previous.fist=running&&this.jumps%(gymnast?3:2)===0?1:0;
    }
    // The second jump is a trick: a somersault or a pirouette.
    // The gymnast has three: an open somersault in a split, a tucked one and a
    // pirouette.
    if((p.doubleJumpedThisFrame || p.jumpedThisFrame && p.jumpKind==='hoch') && !this.trick && !this.figure){this.trick=1;this.way=1;this.somersault=this.tricks++%3;}
    const spins=p.character==='fiona'||p.character==='vio'||gymnast&&this.somersault===2;
    if(this.trick){
      const k=spins?'spin':'flip';
      this.trick+=flight&&!(floorDistance>0&&floorDistance<34)?1:2.5;
      const t=clamp((this.trick-1)/trickTime);
      // Slow at both ends, so the trick grows out of the jump.
      s[k]=this.way*2*Math.PI*t*t*t*(10-t*(15-6*t));delete this.aims[k];
      if(t===1){this.unwind(k,-this.way*2*Math.PI);this.trick=0;if(gymnast)this.pose=-1;}
    } else if(s.flip){
      // Get up again after a fall.
      if(Math.abs(s.flip)<.004)s.flip=0;else this.ease('flip',0,.35);
    }
    const turningOver=this.trick>0&&this.trick<trickTime*.72 || p.flipSpin>8;
    const open=gymnast&&this.somersault===0&&this.trick>0;
    this.ease('tuck',turningOver&&!open&&(!spins||p.flipSpin>8)?1:0,.52);
    this.ease('salto',open&&this.trick<trickTime*.84?1:0,.5);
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
    hit.hurt=p.invincibleTimer>this.lastInvincible+3&&!reset&&!p.superMoveTimer ? 1.25 : hit.hurt*.9;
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
    // The gymnast practises in between: arabesque, handstand and floor split.
    const turns=gymnast?['scale','greet','handstand','dance','sit','idle']:['greet','dance','idle'];
    const pastime=this.quiet>104&&this.quiet<232?turns[this.act%turns.length]:'';
    this.clock++;
    this.ease('greet',pastime==='greet'?1:0,.24,.9);
    this.ease('dance',pastime==='dance'?1:0,.24,.9);
    this.ease('idle',pastime==='idle'?1:0,.16);
    this.ease('scale',pastime==='scale'?1:0,.17,.95);
    this.ease('sit',pastime==='sit'?1:0,.17,.95);
    if(pastime==='handstand'&&this.quiet===105)
      this.figure={kind:'stand',t:0,hold:96,angle:0,split:1,proud:true};
    if(gymnast&&p.superMoveTimer>0&&!this.charged){
      // On the spot a handstand, on the move a cartwheel or a walkover.
      this.way=1;this.trick=0;
      this.figure={kind:flight||travel>.8?'wheel':'stand',t:0,hold:20,angle:0,split:this.figures++%2?1:.62,proud:true};
    }
    if(p.superMoveTimer)s.kit=1;
    this.charged=p.superMoveTimer;
    this.perform(p,travel,!swim&&!hanging&&!p.isClimbing&&!p.isDucking&&!p.isSliding&&!p.isGroundPounding&&!p.isWallSliding&&hit.hurt<1.2);
    // A trick that ends in the stand is presented to the audience.
    if(this.pose<0&&p.onGround)this.pose=travel<.3?34:0;
    const still=p.onGround&&travel<.3&&free;
    if(this.pose>0)this.pose=still||p.superMoveTimer&&travel<.3?this.pose-1:0;
    this.ease('finish',this.pose>0?1:0,.42,.78);
    if(s.kit&&!p.superMoveTimer&&!this.figure&&!(this.pose>0))s.kit=0;
    const turned=Math.abs(s.over-this.previous.over);
    this.ease('swirl',s.kit&&turned<1?clamp(turned*8):0,.4);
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
    s.size=mix(s.size,BODY*(p.isPoweredUp?1.175:1),.24);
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
    const lean=style.drive*(effort(speed)*.34+clamp(accel,-1,1)*.063)+s.brake*.16+s.push*.1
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
    const pull=effort(speed)*.78+clamp(p.velY*.026,-.3,.42)+s.spring*.04+bob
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

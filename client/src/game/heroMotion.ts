import type { Player } from './entities/player';

// Period is the distance between two plants of the same shoe at a sprint.
// Body dynamics are cosmetic. Everyone has exactly the same reach in a level.
export const styles = {
  fiona:   { period: 139, spring: 1.24, drive: .91, arm: 1.08, fold: .55, settle: .34 },
  lea:     { period: 149, spring: .94, drive: 1.15, arm: 1.02, fold: 1,   settle: .39 },
  stephan: { period: 162, spring: .76, drive: 1.04, arm: .95, fold: .7,  settle: .28 },
  vio:     { period: 154, spring: .86, drive: .85, arm: .88, fold: .6,  settle: .32 },
};

export const mix = (a:number,b:number,t:number) => a+(b-a)*t;
export const clamp = (n:number,min=0,max=1) => Math.min(max,Math.max(min,n));

// Short steps at a walk, then lengthen the stride instead of doubling cadence.
export function strideDistance(period:number,pace:number) {
  return period*(.32+.68*pace);
}

class Pose {
  cycle=0; lead=1; gait=0; pace=0; lean=0; pitch=0; slope=0;
  air=0; vertical=0; crouch=0; slide=0; brake=0; wall=0; dive=0;
  swim=0; climb=0; grip=0; reach=0; climbCycle=0; turn=0; hurt=0;
  leap=0; glide=0; brace=0; impact=0; push=0; stroke=0; rope=0;
  recoil=0; drive=0; coast=0; twist=0;
  balance=0; idle=0; wave=0; delight=0; load=0;
  spring=0; hair=0; cloth=0; glance=0; size=1;
}

// Animating on the gameplay clock keeps contacts stable on 60/90/120 Hz
// screens, during hit-stop, slow motion and deterministic frame stepping.
export class HeroMotion {
  readonly previous=new Pose();
  readonly current=new Pose();
  private sampled=new Pose();
  private quiet=0;
  private score=0;
  private velocity=0;
  private hairSpeed=0;
  private clothSpeed=0;
  private wasGrounded=false;
  private lastX=NaN;
  private lastY=NaN;
  private facing=1;
  private lastInvincible=0;
  private lastSpeed=0;
  private static keys = Object.keys(new Pose()) as (keyof Pose)[];

  sample(lag:number) {
    for(const k of HeroMotion.keys) this.sampled[k]=mix(this.current[k],this.previous[k],lag);
    return this.sampled;
  }

  advance(p:Player, travel:number, underwater:boolean, look:number, floorDistance=0, headHit=false, edge=0) {
    const s=this.current, style=styles[p.character], x=p.x+p.width/2, y=p.y+p.height;
    const reset=!(Math.abs(x-this.lastX)<48 && Math.abs(y-this.lastY)<48);
    if(reset){
      Object.assign(s,new Pose());
      this.velocity=this.hairSpeed=this.clothSpeed=this.lastSpeed=0;
      this.wasGrounded=p.onGround;
      this.facing=p.direction;
      this.quiet=0;this.score=p.score;
    }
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
      // Swap the supporting leg on a pivot so the same shoe stays planted.
      s.cycle+=.5;
      this.previous.cycle=s.cycle;
      s.lean=-s.lean;
      s.slope=-s.slope;
      this.previous.lean=s.lean;
      this.previous.slope=s.slope;
    }
    // A real take-off starts a signature jump. A walk off a ledge,
    // a rope release or a wall slide must not trigger the stunt.
    const launched=p.jumpedThisFrame || p.doubleJumpedThisFrame ||
      (this.wasGrounded && flight && p.velY < -4);
    if(launched)s.leap=1;
    else if(!flight || p.velY>3 || headHit || p.isWallSliding || p.isGroundPounding || p.isGliding)s.leap*=.62;
    s.impact=headHit ? 1 : s.impact*.72;
    s.push=mix(s.push,p.wallContactDir===p.direction && p.onGround ? 1:0,.35);
    const close=flight && p.velY>0 && floorDistance>0 ? clamp(1-floorDistance/(p.velY*5+8)):0;
    s.brace=mix(s.brace,close,.63);
    s.glide=mix(s.glide,p.isGliding?1:0,.26);
    if(swim)s.stroke+=.095+Math.min(.13,Math.hypot(p.velX,p.velY)*.02);
    const accel=(p.velX-this.lastSpeed)*p.direction;
    if(turning)s.turn=1;
    else s.turn*=.66;
    if(p.invincibleTimer>this.lastInvincible+3&&!reset)s.hurt=1;
    else s.hurt*=.78;
    const hitSide=!reset && p.wallContactDir===p.direction && this.lastSpeed*p.direction>2 &&
      Math.abs(p.velX)<.2 && !p.isClimbing;
    s.recoil=hitSide?clamp(Math.abs(this.lastSpeed)/6):s.recoil*.73;
    s.drive=mix(s.drive,walking?clamp(accel*1.35):0,.36);
    s.coast=mix(s.coast,coasting?clamp(speed*1.7):0,.32);
    const landed=!this.wasGrounded && p.onGround && !swim;
    // Load through the hip and shoulders on impact, then release on push-off.
    s.load=landed?clamp((this.previous.vertical-2)/11)*(p.footing==="sand"?1.14:.96):s.load*(flight?.4:.79);
    const free=!p.isDucking&&!p.isSliding&&!p.superMoveTimer&&!swim&&!hanging&&!p.isClimbing;
    const quiet=free&&p.onGround&&travel<.08&&s.push<.05&&Math.abs(look)<.6;
    this.quiet=quiet&&!edge&&!turning ? this.quiet+1:0;
    const phase=clamp((this.quiet%336-105)/104);
    s.idle=mix(s.idle,Math.sin(Math.PI*phase)**2,.32);
    s.wave=Math.sin(phase*Math.PI*7);
    s.delight=free&&p.score>this.score?1:s.delight*(free?.914:.45);
    this.score=p.score;
    s.balance=mix(s.balance,free&&p.onGround?edge*(1-clamp(travel/2)):0,edge?.21:.35);
    if(!this.wasGrounded&&p.onGround&&!swim&&this.previous.vertical>.8){
      this.velocity=clamp(Math.max(0,this.previous.vertical)*.33,.4,4)*style.spring;
    }
    if(p.jumpedThisFrame||p.doubleJumpedThisFrame)this.velocity=-1.85;
    if(headHit)this.velocity=1.6;
    this.velocity=(this.velocity-s.spring*.24)*.67;
    s.spring=clamp(s.spring+this.velocity,-3,6);
    s.size=mix(s.size,p.isPoweredUp?1.175:1,.24);
    s.pace=mix(s.pace,speed,style.settle);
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
        const support=s.lead>0?0:.5;
        s.cycle=Math.round(s.cycle-support)+support-4/period;
        this.previous.cycle=s.cycle;
      }else{
        if(Math.abs(offset)<9 && !turning)s.cycle=plant+offset/period;
        s.cycle+=surface/period;
      }
    }
    // Preserve which knee was leading at take-off. Switching to a fixed
    // "jump leg" half way through a stride made the ankles cross in midair.
    if(this.wasGrounded && flight) {
      s.lead=s.gait<.25 || Math.sin((s.cycle+.02)*Math.PI*2)<0 ? 1 : -1;
      this.previous.lead=s.lead;
    }
    if(p.isClimbing&&!reset){
      s.climbCycle+=(this.lastY-y)/(44*s.size);
      s.rope=clamp((p.ropeCenterX-x)*p.direction/s.size,-14,14);
    }
    s.gait=mix(s.gait,walking?clamp(travel/1.35):0,walking ? .43:.3);
    const turnOfHip=Math.cos((s.cycle+.024)*Math.PI*2)*s.gait*(1-s.air)*(1-s.brake);
    s.twist=mix(s.twist,turnOfHip,.57);
    s.vertical=mix(s.vertical,p.velY,.54);
    s.air=mix(s.air,flight?1:0,flight ? .52:.64);
    s.crouch=mix(s.crouch,p.isDucking?1:0,.51);
    s.slide=mix(s.slide,p.isSliding?1:0,.55);
    s.brake=mix(s.brake,p.isSkidding?1:reverse?clamp(speed*2.7,.26,1):0,.45);
    s.wall=mix(s.wall,p.isWallSliding && p.wallContactDir===p.direction && flight?1:0,turning?1:.48);
    s.dive=mix(s.dive,p.isGroundPounding?1:0,.51);
    s.climb=mix(s.climb,p.isClimbing?1:0,.55);
    s.grip=mix(s.grip,hanging?1:0,.63);
    s.reach=mix(s.reach,p.grappleActive?1:0,.42);
    s.swim=mix(s.swim,swim?1:0,.24);
    s.slope=mix(s.slope,p.onGround?p.slope*p.direction:0,p.onGround?.88:.5);
    s.glance=mix(s.glance,Math.max(look,s.balance),.16);
    const lean=style.drive*(speed*.18+clamp(accel,-1,1)*.063)+s.brake*.16+s.push*.1
      +s.drive*.089-s.recoil*.23-s.balance*.19+s.load*.13-s.wall*.17-s.hurt*.18+(p.dashTimer>0 ? .23:0);
    s.lean=mix(s.lean,lean,style.settle);
    s.pitch=mix(s.pitch,clamp(s.vertical*.016+s.slope*.16-s.drive*.1-s.recoil*.14,-.24,.2),.27);
    const pull=speed*.58+clamp(p.velY*.022,-.24,.32)+s.spring*.038;
    this.hairSpeed=(this.hairSpeed+(pull-s.hair)*.23)*.69;
    this.clothSpeed=(this.clothSpeed+(s.hair-s.cloth)*.35)*.58;
    s.hair+=this.hairSpeed;
    s.cloth+=this.clothSpeed;
    this.lastX=x;this.lastY=y;this.lastSpeed=p.velX;this.wasGrounded=p.onGround;
    this.facing=p.direction;this.lastInvincible=p.invincibleTimer;
    if(reset)Object.assign(this.previous,s);
  }
}

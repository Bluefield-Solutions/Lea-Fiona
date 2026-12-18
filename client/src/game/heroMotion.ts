import type { Player } from './entities/player';

// Period is the distance between two plants of the same shoe at a sprint.
// Body dynamics are cosmetic. Everyone has exactly the same reach in a level.
export const styles = {
  fiona:   { period: 133, spring: 1.24, drive: .91, arm: 1.08, settle: .34 },
  lea:     { period: 143, spring: .94, drive: 1.15, arm: 1.02, settle: .39 },
  stephan: { period: 155, spring: .76, drive: 1.04, arm: .95, settle: .28 },
  vio:     { period: 148, spring: .86, drive: .85, arm: .88, settle: .32 },
};

export const mix = (a:number,b:number,t:number) => a+(b-a)*t;
export const clamp = (n:number,min=0,max=1) => Math.min(max,Math.max(min,n));

// Short steps at a walk, then lengthen the stride instead of doubling cadence.
export function strideDistance(period:number,pace:number) {
  return period*(.49+.51*pace);
}

class Pose {
  cycle=0; lead=1; gait=0; pace=0; lean=0; pitch=0; slope=0;
  air=0; vertical=0; crouch=0; slide=0; brake=0; wall=0; dive=0;
  swim=0; climb=0; grip=0; reach=0; climbCycle=0; turn=0; hurt=0;
  spring=0; hair=0; cloth=0; glance=0; size=1;
}

// Animating on the gameplay clock keeps contacts stable on 60/90/120 Hz
// screens, during hit-stop, slow motion and deterministic frame stepping.
export class HeroMotion {
  readonly previous=new Pose();
  readonly current=new Pose();
  private sampled=new Pose();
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

  advance(p:Player, travel:number, underwater:boolean, look:number) {
    const s=this.current, style=styles[p.character], x=p.x+p.width/2, y=p.y+p.height;
    const reset=!(Math.abs(x-this.lastX)<48 && Math.abs(y-this.lastY)<48);
    if(reset){
      Object.assign(s,new Pose());
      this.velocity=this.hairSpeed=this.clothSpeed=this.lastSpeed=0;
      this.wasGrounded=p.onGround;
      this.facing=p.direction;
    }
    Object.assign(this.previous,s);
    const hanging=p.isSwinging||p.isVineSwinging;
    const swim=p.inPool || (underwater && !p.onGround);
    const flight=!p.onGround&&!hanging&&!swim&&!p.isClimbing;
    const walking=p.onGround&&!p.isSliding&&!p.isSkidding&&!swim&&travel>.025&&!reset;
    const speed=clamp(Math.abs(p.velX)/6.8);
    const accel=(p.velX-this.lastSpeed)*p.direction;
    if(this.facing!==p.direction)s.turn=1;
    else s.turn*=.66;
    if(p.invincibleTimer>this.lastInvincible+3&&!reset)s.hurt=1;
    else s.hurt*=.78;
    if(!this.wasGrounded&&p.onGround&&!swim){
      this.velocity=clamp(Math.max(0,this.previous.vertical)*.37,1.15,4.6)*style.spring;
    }
    if(p.jumpedThisFrame||p.doubleJumpedThisFrame)this.velocity=-1.85;
    this.velocity=(this.velocity-s.spring*.24)*.67;
    s.spring=clamp(s.spring+this.velocity,-3,6);
    s.size=mix(s.size,p.isPoweredUp?1.175:1,.24);
    s.pace=mix(s.pace,speed,style.settle);
    if(walking){
      s.cycle+=travel/(strideDistance(style.period,s.pace)*s.size);
    }
    // Preserve which knee was leading at take-off. Switching to a fixed
    // "jump leg" half way through a stride made the ankles cross in midair.
    if(this.wasGrounded && flight) {
      s.lead=s.gait<.25 || Math.sin(s.cycle*Math.PI*2)<0 ? 1 : -1;
      this.previous.lead=s.lead;
    }
    if(p.isClimbing&&!reset)s.climbCycle+=(this.lastY-y)/56;
    s.gait=mix(s.gait,walking?1:0,walking ? .34:.28);
    s.vertical=mix(s.vertical,p.velY,.54);
    s.air=mix(s.air,flight?1:0,flight ? .52:.64);
    s.crouch=mix(s.crouch,p.isDucking?1:0,.51);
    s.slide=mix(s.slide,p.isSliding?1:0,.55);
    s.brake=mix(s.brake,p.isSkidding?1:0,.38);
    s.wall=mix(s.wall,p.isWallSliding?1:0,.44);
    s.dive=mix(s.dive,p.isGroundPounding?1:0,.51);
    s.climb=mix(s.climb,p.isClimbing?1:0,.55);
    s.grip=mix(s.grip,hanging?1:0,.63);
    s.reach=mix(s.reach,p.grappleActive?1:0,.42);
    s.swim=mix(s.swim,swim?1:0,.24);
    s.slope=mix(s.slope,p.onGround?p.slope*p.direction:0,.57);
    s.glance=mix(s.glance,look,.16);
    const lean=style.drive*(speed*.145+clamp(accel,-2,2)*.05)-s.brake*.21
      -s.wall*.17-s.hurt*.18+(p.dashTimer>0 ? .23:0);
    s.lean=mix(s.lean,lean,style.settle);
    s.pitch=mix(s.pitch,clamp(s.vertical*.009+s.slope*.12,-.14,.16),.23);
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

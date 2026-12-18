import type { Entity } from './entities/base';
import { clamp, mix } from './heroMotion';

type Actor=Entity & {
  isShell?:boolean; shellMoving?:boolean; isDead?:boolean; charging?:boolean;
  jumpIn?:number; maxHp?:number; hp?:number;
  diving?:boolean; rearing?:boolean; animState?:number; windupTimer?:number;
  stunTimer?:number; castTimer?:number; isAngry?:boolean; cracking?:boolean;
};
type Kind='walk'|'fly'|'hop'|'heavy'|'swim'|'hover'|'crawl'|'spring'|'roll';
const kinds:Partial<Record<Entity['type'],Kind>>={
  goomba:'walk',koopa:'walk',boss:'heavy',bat:'fly',piranha:'spring',
  spider:'crawl',crab:'crawl',jellyfish:'swim',kangaroo:'hop',snake:'crawl',
  ghost:'hover',fish:'swim',wizard:'hover',bomb_omb:'walk',spike_ball:'roll',
  hornet:'fly',banzai_bill:'fly',chargin_chuck:'heavy',big_boo:'hover',
  ape:'heavy',seagull:'fly',lava_slime:'spring',yeti:'heavy',dragon_egg:'spring',
  baby_dragon:'hop',knight:'heavy',deer:'hop',deer_brown:'hop',deer_boss:'heavy',
  sheep:'walk',turtle:'walk',mouse:'walk',snake_boss:'crawl',rat:'walk',
  trash_can:'walk',geyser:'spring',rat_boss:'heavy',mini_ufo:'hover',
};
const tau=2*Math.PI;
class Motion {
  time=0;distance=0;delta=0;gait=0;brace=0;attack=0;land=0;turn=0;recoil=0;
  grounded=false;face=0;fall=0;
  constructor(readonly kind:Kind,e:Actor){
    this.time=(Math.abs(e.x*.71+e.y*.43)%89);
    this.distance=this.time*.162;
    this.grounded=e.onGround;this.face=e.direction;
  }
}
const states=new WeakMap<Entity,Motion>();

// Update only when AI actually ran, so the clock pickup freezes attacks,
// feet and wingbeats. Resolution and display refresh rate have no effect.
export function advanceEnemy(e:Actor,oldX:number){
  const kind=kinds[e.type];
  if(!kind || !e.alive)return;
  let m=states.get(e);
  if(!m){m=new Motion(kind,e);states.set(e,m);}
  const dx=Math.abs(e.x-oldX),moving=dx<32 && dx>.01;
  const walking=e.onGround && moving && !e.stunTimer && !e.isShell && !e.isDead;
  const period=Math.max(16,e.width*(kind==='heavy'?1.09:kind==='crawl'?.68:1.26));
  const ready=(e.onGround && (e.jumpIn??Infinity)<=16) || e.animState===1 || e.rearing || !!e.windupTimer || e.cracking ||
    (e.castTimer!==undefined && e.castTimer>0 && e.castTimer<30);
  const strike=e.charging || e.diving || e.animState===2 || e.isAngry;
  m.time++;
  m.delta=e.shellMoving && moving?dx*2/e.width:walking?dx*tau/period:0;
  m.distance+=m.delta;
  m.gait=mix(m.gait,walking?1:0,.38);
  m.brace=mix(m.brace,ready?1:0,ready?.24:.4);
  m.attack=mix(m.attack,strike?1:0,.27);
  m.land=!m.grounded && e.onGround?clamp(m.fall/8):m.land*.69;
  m.turn=m.face!==e.direction?1:m.turn*.7;
  m.recoil=Math.max(m.recoil*.73,clamp(e.hitFlash/6));
  m.face=e.direction;m.grounded=e.onGround;m.fall=e.velY;
}

// One reusable sample per renderer. Shadow, body and articulated parts all
// read the same phase. Health indicators are drawn outside the body pose.
export class EnemyPose {
  active=false;landing=0;time=0;phase=0;step=0;gait=0;bank=0;dip=0;lift=0;drive=0;flap=0;offset=0;
  sample(e:Actor,lag:number,still:boolean){
    const m=states.get(e);
    this.active=!!m && !e.isDead && e.alive;
    if(!m || !this.active)return;
    const flying=m.kind==='fly',heavy=m.kind==='heavy', swimmer=m.kind==='swim';
    this.time=m.time-lag;
    this.phase=m.distance-m.delta*lag;
    this.gait=m.gait;
    this.step=Math.sin(this.phase)*m.gait;
    this.flap=Math.sin(this.time*(e.type==='hornet'?.69:swimmer?.18:.36));
    this.landing=m.land;
    const intensity=e.maxHp ? 1-(e.hp??e.maxHp)/e.maxHp : 0;
    this.drive=m.attack-m.brace;
    const breath=still?0:Math.sin(this.time*(heavy?.085:.124));
    const support=m.gait*Math.cos(this.phase*2);
    const hover=m.kind==='hover';
    const direction=e.direction;
    const lean=m.turn*.12+m.brace*(.11+.045*intensity)-m.attack*.15+m.recoil*.16;
    this.bank=direction*(flying||swimmer||hover
      ?clamp(e.velY*.043,-.27,.28)+.033*breath-m.brace*.14
      :lean+.026*this.step);
    this.dip=m.land*(heavy?.18:.13)+m.recoil*.08+m.brace*(heavy?.145:.08)-m.attack*.025
      +support*(heavy?.023:.014)+breath*(m.kind==='spring'?.045:.012);
    this.lift=hover?breath*1.35:flying?-this.flap*.9:0;
    this.offset=direction*e.width*(this.drive*.047-m.recoil*.067);
    if(e.isShell || m.kind==='roll')this.offset=this.lift=this.bank=this.dip=0;
  }
  apply(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
    if(!this.active)return;
    c.translate(x+w/2+this.offset,y+h+this.lift);
    c.rotate(this.bank);
    c.scale(1+this.dip*.47,1-this.dip);
    c.translate(-x-w/2,-y-h);
  }
}

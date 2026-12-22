import type { Entity } from './entities/base';
import type { Mood } from './renderer/creatureFaces';
import { clamp, mix } from './heroMotion';

export type Actor=Entity & {
  isShell?:boolean; shellMoving?:boolean; isDead?:boolean; charging?:boolean;
  jumpIn?:number; maxHp?:number; hp?:number; deadTimer?:number; deadFor?:number;
  rearing?:boolean; animState?:number; windupTimer?:number;
  stunTimer?:number; isAngry?:boolean; cracking?:boolean;
  dizzy?:number; asleep?:boolean; stagger?:number; gentle?:boolean;
};
type Kind='walk'|'fly'|'hop'|'heavy'|'swim'|'hover'|'crawl'|'spring'|'roll';
const kinds:Partial<Record<Entity['type'],Kind>>={
  goomba:'walk',koopa:'walk',boss:'heavy',bat:'fly',piranha:'spring',
  spider:'crawl',crab:'crawl',jellyfish:'swim',kangaroo:'hop',snake:'crawl',
  ghost:'hover',fish:'swim',wizard:'hover',bomb_omb:'walk',spike_ball:'roll',
  hornet:'fly',banzai_bill:'fly',chargin_chuck:'heavy',big_boo:'hover',
  ape:'heavy',seagull:'fly',lava_slime:'spring',yeti:'heavy',dragon_egg:'spring',
  baby_dragon:'hop',knight:'heavy',deer:'hop',deer_brown:'hop',
  sheep:'walk',turtle:'walk',mouse:'walk',rat:'walk',
  trash_can:'walk',geyser:'spring',mini_ufo:'hover',
};
const tau=2*Math.PI;

// What every enemy can see: the hero and the beat of the music.
export const scene={x:0,y:0,beat:0};

class Motion {
  time=0;distance=0;delta=0;gait=0;brace=0;attack=0;land=0;turn=0;recoil=0;
  grounded=false;face=0;fall=0;look=0;lid=0;sway=0;swing=0;speed=0;warned=0;left=0;
  constructor(readonly kind:Kind,e:Actor){
    this.time=(Math.abs(e.x*.71+e.y*.43)%89);
    this.distance=this.time*.162;
    this.grounded=e.onGround;this.face=e.direction;
  }
}
const states=new WeakMap<Entity,Motion>();
export const isCreature=(e:Entity)=>!!kinds[e.type]&&e.type!=='geyser';

// The five states every enemy shows. Read from what its behaviour does, so
// drawing, checks and behaviour can never disagree.
export type State='rest'|'ready'|'strike'|'hit'|'beaten';
export function stateOf(e:Actor):State{
  if(e.isDead || !e.alive)return 'beaten';
  if(e.stunTimer || e.dizzy || e.hitFlash>0 || (e.stagger??0)>0)return 'hit';
  if(e.charging || e.animState===2)return 'strike';
  if(e.animState===1 || e.rearing || !!e.windupTimer || e.cracking)return 'ready';
  return 'rest';
}

// Update only when AI actually ran, so the clock pickup freezes attacks,
// feet and wingbeats. Resolution and display refresh rate have no effect.
export function advanceEnemy(e:Actor,oldX:number){
  const kind=kinds[e.type];
  if(!kind || !e.alive)return;
  let m=states.get(e);
  if(!m){m=new Motion(kind,e);states.set(e,m);}
  const step=e.x-oldX,dx=Math.abs(step),moving=dx<32 && dx>.01;
  const walking=e.onGround && moving && !e.stunTimer && !e.isShell && !e.isDead;
  const period=Math.max(16,e.width*(kind==='heavy'?1.09:kind==='crawl'?.68:1.26));
  const state=stateOf(e);
  const ready=state==='ready' || (e.onGround && (e.jumpIn??Infinity)<=16);
  const strike=state==='strike' || !!e.isAngry;
  m.time++;
  m.delta=e.shellMoving && moving?dx*2/e.width:walking?dx*tau/period:0;
  m.distance+=m.delta;
  m.gait=mix(m.gait,walking?1:0,.38);
  m.brace=mix(m.brace,ready?1:0,ready?.24:.4);
  m.attack=mix(m.attack,strike?1:0,.27);
  m.land=!m.grounded && e.onGround?clamp(m.fall/8):m.land*.69;
  m.turn=m.face!==e.direction?1:m.turn*.7;
  m.recoil=Math.max(m.recoil*.73,clamp(e.hitFlash/6),clamp((e.stagger??0)/14)*.7);
  // How much of the warning is left, whatever its length.
  const wait=e.windupTimer||0;
  if(wait>0){m.warned=Math.max(m.warned,wait);m.left=wait/m.warned;}else m.warned=m.left=0;
  // Head up to a jumping hero, down to one below.
  const away=scene.x-e.x-e.width/2;
  const seen=Math.abs(away)<230 && away*e.direction>-20 && !e.asleep;
  m.look=mix(m.look,seen?clamp((scene.y-e.y-e.height*.35)/150,-1,1):0,.09);
  // Ears, tails and leaves lag behind and swing out.
  const push=clamp((m.speed-step*e.direction)*.4+e.velY*.045,-.8,.8);
  m.swing+=(push-m.sway)*.13-m.swing*.17;
  m.sway+=m.swing;m.speed=mix(m.speed,step*e.direction,.2);
  const blink=(m.time+Math.floor(e.x*.37))%173<7;
  m.lid=mix(m.lid,e.asleep?1:blink?1:ready?.34:0,blink||e.asleep?.55:.4);
  m.face=e.direction;m.grounded=e.onGround;m.fall=e.velY;
}

// One reusable sample per renderer. Shadow, body and articulated parts all
// read the same phase. Health indicators are drawn outside the body pose.
export class EnemyPose {
  active=false;landing=0;time=0;phase=0;step=0;gait=0;bank=0;dip=0;lift=0;drive=0;flap=0;offset=0;
  sway=0;lid=0;left=0;mood:Mood='calm';
  // The way out: 0 to 1 while a beaten enemy leaves the stage.
  exit=0;alpha=1;turn=0;sx=1;sy=1;lies=false;whole=false;
  sample(e:Actor,lag:number,still:boolean){
    const m=states.get(e);
    this.exit=0;this.alpha=1;this.turn=0;this.sx=this.sy=1;
    this.active=!!m && !e.isDead && e.alive;
    this.mood=e.isDead?'hurt':e.dizzy||e.stunTimer?'dizzy':e.hitFlash>0||(e.stagger??0)>0?'hurt':'calm';
    if(!m)return;
    if(e.isDead)return this.leave(m.kind,((e.deadTimer??0)-lag)/(e.deadFor??30),e);
    if(!this.active)return;
    const flying=m.kind==='fly',heavy=m.kind==='heavy', swimmer=m.kind==='swim';
    this.time=m.time-lag;
    this.phase=m.distance-m.delta*lag;
    this.gait=m.gait;
    this.step=Math.sin(this.phase)*m.gait;
    this.flap=Math.sin(this.time*(e.type==='hornet'?.69:swimmer?.18:.36));
    this.landing=m.land;this.sway=m.sway;this.lid=m.lid;this.left=m.left;
    const intensity=e.maxHp ? 1-(e.hp??e.maxHp)/e.maxHp : 0;
    this.drive=m.attack-m.brace;
    // Whoever stands still nods along with the music.
    const nod=1-m.gait;
    const breath=still?0:mix(Math.sin(this.time*(heavy?.085:.124)),Math.sin(scene.beat*Math.PI),nod*.6);
    const support=m.gait*Math.cos(this.phase*2);
    const hover=m.kind==='hover';
    const direction=e.direction;
    // The last third of a warning trembles: now it comes.
    const shiver=!still && m.brace>.5 && m.left>0 && m.left<.4?Math.sin(this.time*2.3)*.022:0;
    const lean=m.turn*.12+m.brace*(.11+.045*intensity)-m.attack*.15+m.recoil*.16;
    this.bank=direction*(flying||swimmer||hover
      ?clamp(e.velY*.043,-.27,.28)+.033*breath-m.brace*.14
      :lean+.026*this.step)+direction*m.look*(heavy?.06:.09)+shiver;
    this.dip=m.land*(heavy?.18:.13)+m.recoil*.08+m.brace*(heavy?.145:.12)-m.attack*.025
      +support*(heavy?.023:.014)+breath*(m.kind==='spring'?.045:.012+.016*nod);
    this.lift=hover?breath*1.35:flying?-this.flap*.9:0;
    this.offset=direction*e.width*(this.drive*.047-m.recoil*.067);
    if(e.dizzy||e.stunTimer){
      this.bank+=Math.sin(this.time*.11)*.12;this.dip+=.05;
    }
    if(e.isShell || m.kind==='roll')this.offset=this.lift=this.bank=this.dip=0;
  }
  /** Every kind of body leaves in its own way. */
  leave(kind:Kind,u:number,e:Actor){
    // Tails and feelers of the dragon and the alien point up when they fall.
    const t=clamp(u),d=e.maxHp&&(e as {art?:number}).art===undefined?e.direction:-e.direction;
    this.exit=t;this.time=t*30;this.lies=!!e.maxHp;
    this.whole=!e.maxHp&&['fly','swim','hover','heavy','roll'].includes(kind);
    if(e.maxHp){
      // Rears up, topples over the heels, bounces once and lies.
      const f=clamp((t-.12)/.3),b=clamp((t-.42)/.16);
      this.turn=d*(-.22*Math.sin(clamp(t/.12)*Math.PI)+1.5*f*f-.16*Math.sin(b*Math.PI));
      this.sy=1-.12*Math.sin(b*Math.PI);this.alpha=1-clamp((t-.86)/.14);
      this.mood='dizzy';
    }else if(kind==='fly'||kind==='swim'){
      this.turn=d*t*7.5;this.sx=this.sy=1-.5*t*t;this.alpha=1-clamp((t-.7)/.3);
    }else if(kind==='hover'){
      this.sy=1+t*.7;this.sx=1-t*.55;this.turn=Math.sin(t*9)*.13;this.alpha=1-t*t;
    }else if(kind==='heavy'||kind==='roll'){
      this.turn=d*t*4.2;this.alpha=1-clamp((t-.75)/.25);
    }else{
      // Flat as a pancake, springs back halfway, then pops away.
      const flat=t<.12?1-.74*t/.12:t<.34?.26+.3*Math.sin((t-.12)/.22*Math.PI*.5):.56-.05*Math.sin((t-.34)*26);
      const pop=clamp((t-.72)/.28),grow=pop?1+.25*Math.sin(pop*Math.PI)-pop*pop:1;
      this.sy=flat*Math.max(0,grow);this.sx=(1+(1-flat)*.42)*Math.max(0,grow);
      this.alpha=1-pop*pop;
    }
  }
  apply(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
    if(this.exit){
      const whole=this.whole;
      // Whoever lies down lies on the floor, not in it.
      const lie=this.lies?Math.abs(Math.sin(this.turn))*w*.46:0;
      c.translate(x+w/2,y+h*(whole?.5:1)-lie);c.rotate(this.turn);c.scale(this.sx,this.sy);
      c.translate(-x-w/2,-y-h*(whole?.5:1));
      return;
    }
    if(!this.active)return;
    c.translate(x+w/2+this.offset,y+h+this.lift);
    c.rotate(this.bank);
    c.scale(1+this.dip*.47,1-this.dip);
    c.translate(-x-w/2,-y-h);
  }
}

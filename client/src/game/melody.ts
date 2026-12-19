import type { GameEngine } from './engine';
import { audio } from './audio';
import { Coin, SpecialCoin, PowerUp } from './entities/pickups';
import { TILE_SIZE as U, type ThemeName } from './constants';
import { SPAN } from './journey';
import { groundRowOf } from './level';
import { smoothGroundY } from './terrain';

export type Festival='flight'|'tide'|'aurora'|'lanterns'|'parade';
const events:Record<ThemeName,Festival>={
  jungle:'flight',forest:'flight',sky:'flight',australia:'flight',
  beach:'tide',underwater:'tide',vacation:'tide',
  ice:'aurora',space:'aurora',alien:'aurora',bluefield:'aurora',
  cave:'lanterns',volcano:'lanterns',castle:'lanterns',dragon:'lanterns',city:'lanterns',
  plush:'parade',school:'parade',trampoline:'parade',gym:'parade',
};
type Note={x:number;y:number;taken:boolean};
type Phrase={notes:Note[];count:number};
const duration=330;
export class Melody {
  readonly phrases:Phrase[]=[];
  readonly impressions=Array.from({length:12},()=>({x:0,y:0,t:-100,speed:0,weight:0,wet:false}));
  private next=0;
  private wet=false;
  private lastAccent=-1;
  festival:Festival='flight';
  remaining=0;
  beat=0;

  get reveal(){return Math.min(1,this.remaining/70,(duration-this.remaining)/36);}
  get elapsed(){return duration-this.remaining;}

  clearEffects(){
    this.remaining=0;this.wet=false;this.lastAccent=-1;
    for(const f of this.impressions)f.t=-100;
  }

  reset(g:GameEngine){
    this.clearEffects();
    this.phrases.length=0;
    this.beat=0;
    const {level:l,physics:q}=g;
    this.festival=events[l.theme];
    const row=groundRowOf(l), j=l.journey;
    // A phrase always has a walkable approach and a shallow jump over
    // the centre note. Never move a tile or put a reward over a pit.
    const pickups=g.entities.filter(e=>e instanceof Coin || e instanceof SpecialCoin || e instanceof PowerUp);
    const outer=[56,82,42,70],middle=[122,102,134];
    const place=(start:number,end:number)=>{
      scan:for(let col=start;col<=end && col+5<l.width;col++){
        const last=this.phrases.at(-1);
        if(last && col*U<last.notes[2].x+15*U)continue;
        const notes:Note[]=[];
        for(let i=0;i<5;i++){
          const x=(col+i+.5)*U, ground=smoothGroundY(q.terrainHills,x)??row*U;
          if(!q.isSolid(col+i,row)||q.isHazard(col+i,row))continue scan;
          for(let r=Math.floor((ground-1)/U);r>=Math.floor((ground-138)/U);r--){
            if(q.isHazard(col+i,r)||q.isSolid(col+i,r)||q.isOneWay(col+i,r))continue scan;
          }
          if(i%2===0){
            // Keep the entire badge, including progress dots, clear of the
            // existing trail of stars and coins. Preserve the walking line.
            const h=(i===2?middle:outer).find(h=>!pickups.some(e=>
              Math.abs(e.x+e.width/2-x)<e.width/2+19 && e.y+e.height>ground-h-20 && e.y<ground-h+26));
            if(h===undefined)continue scan;
            notes.push({x,y:ground-h,taken:false});
          }
        }
        this.phrases.push({notes,count:0});
        return;
      }
    };
    const first=Math.floor(l.playerStart.x/U)+7;
    place(first,Math.min(first+26,(j?.start??l.width)-6));
    if(j){
      for(let end=j.start+2*SPAN;end<=j.start+j.length;end+=SPAN*2)place(end-7,end-5);
      if(!this.phrases.length)place(j.start,j.start+j.length-5);
    }
  }

  update(g:GameEngine){
    const {player:p,level:l}=g;
    this.beat=audio.beat(l.theme,g.levelFrame);
    if(this.remaining>0)this.remaining--;
    if(g.inBonusRoom || p.isDead)return;
    const cx=p.x+p.width/2;
    if(this.remaining && (p.jumpedThisFrame||p.doubleJumpedThisFrame))
      audio.playMelody(l.theme,2,true);
    for(const phrase of this.phrases){
      if(phrase.count===3 || cx<phrase.notes[0].x-36 || cx>phrase.notes[2].x+36)continue;
      for(const n of phrase.notes){
        if(n.taken || Math.abs(n.x-cx)>p.width*.5+7 || p.y>n.y+9 || p.y+p.height<n.y-9)continue;
        n.taken=true;
        audio.playMelody(l.theme,phrase.count++);
        const complete=phrase.count===3;
        p.addScore(complete?500:100);
        g.spawnStarParticles(n.x,n.y);
        const label=complete?this.reward(g):'♫  '+phrase.count+'/3';
        g.particles.push(g.acquireFloatingText(n.x,n.y-16,label));
        g.emitEvent('hud');
      }
    }
  }

  private reward(g:GameEngine){
    this.remaining=duration;
    const p=g.player;
    switch(this.festival){
      case 'flight':p.applyMagnet();return '♫  Vogelflug · Magnet';
      case 'tide':p.applyShield();return '♫  Perlenwelle · Schild';
      case 'aurora':p.applyClock();return '♫  Polarlicht · Zeitlupe';
      case 'lanterns':g.time+=15;return '♫  Lichterfest · +15 s';
      case 'parade':p.applySuper();return '♫  Parade · Superkraft';
    }
  }

  contact(g:GameEngine){
    const p=g.player,{previous:a,current:b}=p.motion;
    const wet=p.inPool||g.level.theme==='underwater';
    const landing=b.load>.2 && b.load>a.load;
    const step=p.onGround && b.gait>.45 && b.turn<.05 && Math.floor(a.cycle*2)!==Math.floor(b.cycle*2);
    const stroke=wet && (!this.wet || ((g.levelFrame%10)===0 && Math.hypot(p.velX,p.velY)>1));
    this.wet=wet;
    if(g.inBonusRoom || !(step||landing||stroke||p.skidStartedThisFrame))return;
    const beat=Math.round(this.beat);
    if(this.remaining && beat!==this.lastAccent && Math.abs(beat-this.beat)<.2){
      audio.playMelody(g.level.theme,beat%3,true);
      this.lastAccent=beat;
    }
    if(g.lowFx||g.motionReduced())return;
    const f=this.impressions[this.next++%this.impressions.length];
    f.x=p.x+p.width/2;f.y=p.inPool?groundRowOf(g.level)*U:p.y+p.height-1;
    f.speed=p.velX;f.weight=landing?1+b.load:stroke?1.4:.72;f.wet=wet;f.t=g.levelFrame;
  }
}

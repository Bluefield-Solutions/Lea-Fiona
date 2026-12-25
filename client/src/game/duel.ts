import { audio } from './audio';
import type { GameEngine } from './engine';
import type { Boss } from './entities/champion';

// On a phase change the arena answers a stomp. Telegraph first, then
// sweep the floor. A successful dodge plays the next note of the chord.
export class Duel {
  rival:Boss|null=null;
  phase=1; wait=0; span=0; x=0; y=0;
  readonly waves=[{radius:-1,hit:false},{radius:-1,hit:false}];
  private pending=false;
  private countdown=0;
  get active(){return this.wait>0 || this.waves.some(w=>w.radius>=0);}
  reset(){
    this.rival=null;this.phase=1;this.wait=this.countdown=0;this.pending=false;
    for(const w of this.waves)w.radius=-1;
  }
  /** The hero is down or away: the waves end, but what was announced stays announced. */
  private hush(){
    this.wait=this.countdown=0;
    for(const w of this.waves)w.radius=-1;
  }
  observe(g:GameEngine,e:Boss){
    if(e.isDead || !e.alive){
      if(this.rival===e)this.reset();
      return;
    }
    if(Math.abs(e.x-g.player.x)>g.camera.width*.77 || g.inBonusRoom || g.player.isDead)return;
    if(this.rival!==e){this.reset();this.rival=e;}
    const next=e.hp===e.maxHp?1:e.hp===1 && e.maxHp>=3?3:2;
    if(next>this.phase){
      this.phase=next;this.pending=true;
      this.wait=this.countdown=0;
      for(const w of this.waves)w.radius=-1;
      audio.playMelody(g.level.theme,next-1);
    }
    if(this.pending && e.onGround){
      this.pending=false;
      this.x=e.x+e.width/2;this.y=e.y+e.height;
      this.wait=this.span=this.phase===3?38:54;
      g.particles.push(g.acquireFloatingText(this.x,e.y-24,this.phase===3?'Doppelwelle!':'Bodenwelle!'));
    }
  }
  update(g:GameEngine){
    const e=this.rival,p=g.player;
    if(!e)return;
    if(e.isDead||!e.alive){this.reset();return;}
    if(p.isDead||g.inBonusRoom||Math.abs(e.x-p.x)>g.camera.width+160){this.hush();return;}
    if(g.clockFrozen && g.isFreezableEnemy(e))return;
    if(this.wait>0 && --this.wait===0){
      this.countdown=this.phase===3?47:0;
      this.fire(g,0);
    }else if(this.countdown && --this.countdown===0)this.fire(g,1);
    if(!this.active)return;
    const dx=p.x+p.width/2-this.x, dy=this.y-p.y-p.height;
    const speed=4.7;
    for(const w of this.waves){
      if(w.radius<0)continue;
      w.radius+=speed;
      if(w.radius>302){w.radius=-1;continue;}
      if(w.hit||Math.abs(Math.abs(dx)-w.radius)>14||Math.abs(dy)>195)continue;
      w.hit=true;
      if(dy>12&&!p.onGround){
        audio.playMelody(g.level.theme,1);
        g.spawnStarParticles(p.x+p.width/2,p.y+p.height);
        p.addScore(150);g.emitEvent('hud');
      }else if(p.onGround && Math.abs(dy)<=12 && !p.invincibleTimer && !p.starTimer && !p.superMoveTimer){
        // A stumble, never a second damage source. No knockback into a pit.
        p.velX*=.34;
        p.velY=-4.5;
        p.onGround=false;
        p.coyoteTimer=Math.max(p.coyoteTimer,6);
        g.spawnDust(p.x+p.width/2,p.y+p.height,Math.sign(dx)||1);
      }
    }
  }
  private fire(g:GameEngine,i:number){
    const w=this.waves[i];w.hit=false;w.radius=0;
    audio.playSfx('stomp',g.panForWorldX(this.x),i?1.14:.82);
    g.shakeCamera(2.4,6);
  }
}

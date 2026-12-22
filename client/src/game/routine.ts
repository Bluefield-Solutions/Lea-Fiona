import { audio } from './audio';
import { TILE_SIZE as U } from './constants';
import type { GameEngine } from './engine';

// The finale of the gym is no fight. Five hoops hang over the floor, the
// jury counts how they are passed. Three are enough for the medal, and
// figures in the air score higher than a plain jump.
export type Hoop={x:number;y:number;done:number;points:number};
export const hoopRadius=46,needed=3;
export class Routine {
  hoops:Hoop[]=[];clock=0;score=0;opened=false;
  get passed(){let n=0;for(const h of this.hoops)if(h.points)n++;return n;}
  get running(){return this.hoops.length>0&&!this.opened;}
  reset(g:GameEngine){
    this.hoops=[];this.clock=this.score=0;this.opened=false;
    const a=g.level.arena;
    if(g.level.theme!=='gym'||!a)return;
    for(const [col,high] of [[3.5,150],[8,226],[11.5,150],[16,226],[19.5,150]])
      this.hoops.push({x:(a.left+col)*U,y:a.row*U-high,done:0,points:0});
  }
  update(g:GameEngine){
    if(!this.hoops.length)return;
    this.clock++;
    const p=g.player,x=p.x+p.width/2,y=p.y+p.height/2;
    for(const h of this.hoops){
      if(h.points){h.done++;continue;}
      if(p.isDead||p.onGround||Math.hypot(x-h.x,(y-h.y)*.8)>hoopRadius)continue;
      const m=p.motion.current;
      const figure=(Math.abs(m.over)>.25||Math.abs(m.salto)>.25?1:0)+(m.gym>.3||m.open>.3?.5:0);
      h.points=8.5+figure;h.done=1;this.score+=h.points;
      p.addScore(Math.round(h.points*50));
      g.particles.push(g.acquireFloatingText(h.x-16,h.y-54,h.points.toFixed(1).replace('.',','),1.3));
      g.spawnStarParticles(h.x,h.y);g.crowdExcite=1;
      audio.playSfx('stickerGet',g.panForWorldX(h.x),1+.08*this.passed);
      g.emitEvent('hud');
      const n=this.passed;
      if(n===needed&&!this.opened){
        this.opened=true;
        g.announce('Medaille! Das Tor ist offen');
        audio.playSfx('fanfare');
      }
      if(n===this.hoops.length){
        p.addScore(1000);g.particles.push(g.acquireFloatingText(h.x-30,h.y-84,'Goldkür! +1000',1.3));
        for(const o of this.hoops)g.spawnStarParticles(o.x,o.y);
      }
    }
  }
}

import { audio } from './audio';
import { TILE_SIZE as U, TileType as Tile } from './constants';
import type { GameEngine } from './engine';
import { bridge } from './journey';
import { groundRowOf } from './level';

// A rolling rival chases the runner along two lanes. The upper one gives
// rhythm bonuses and falls away. Missing the finish only costs the bonus.
export class Pursuit {
  state:'waiting'|'racing'|'caught'|'won'='waiting';
  readonly panels=new Int16Array(bridge.width);
  readonly bells=[false,false,false];
  start=0;finish=0;left=0;row=0;ground=0;front=0;speed=0;delay=0;
  brake=0;previous=0;clock=0;fade=0;cue=0;enabled=false;
  get running(){return this.state==='racing';}
  get wide(){return Math.min(1,this.fade/24);}
  reset(g:GameEngine,retry=false){
    const j=g.level.journey;
    this.enabled=!!j?.chase;
    if(!j||!this.enabled){this.state='waiting';this.fade=0;return;}
    this.ground=groundRowOf(g.level);
    this.row=this.ground-bridge.height;
    this.left=j.start+bridge.start;
    this.start=(j.start+bridge.trigger)*U;
    this.finish=(j.start+bridge.finish)*U;
    this.speed=[2.45,3.05,3.7,4.42][j.rank];
    this.delay=[58,41,31,23][j.rank];
    this.previous=this.front=this.start-208;
    this.cueBeat=-1;this.brake=0;
    this.clock=this.fade=this.cue=0;
    if(retry){
      for(let i=0;i<bridge.width;i++)if(this.panels[i]<0)g.physics.setTile(this.left+i,this.row,Tile.WOOD_PLATFORM);
    }else this.bells.fill(false);
    this.panels.fill(0);
    // No repeated score from crossing a finished race after respawn.
    if(!retry || this.state!=='won')this.state='waiting';
  }
  bellX(i:number){return (this.left+3.5+i*7.5)*U;}
  update(g:GameEngine){
    const p=g.player;
    if(!this.enabled||g.inBonusRoom||p.isDead)return;
    const x=p.x+p.width/2,y=p.y+p.height;
    if(this.state==='waiting'){
      if(x<this.start || x>=this.finish)return;
      this.state='racing';
      audio.playSfx('select');
      g.particles.push(g.acquireFloatingText(p.x+60,p.y-36,'Los! Lauf zur Fahne!'));
    }
    const race=this.running;
    this.fade=race?Math.min(32,this.fade+1):Math.max(0,this.fade-1);
    if(this.cue>0)this.cue--;
    if(!race && !this.fade && Math.abs(x-this.start)>1750 && !this.panels.some(Boolean))return;
    this.previous=this.front;
    if(race){
      this.clock++;
      const pace=this.speed*(.6+.4*Math.min(1,this.clock/70));
      const lag=Math.max(0,x-this.front-Math.min(151,g.camera.width*.22));
      this.front+=(pace+Math.min(5.5,lag*.12))*(this.brake>0 ? .57 : 1);
      if(this.brake)this.brake--;
      const beat=g.melody.beat;
      if(Math.floor(beat)!==this.cueBeat){
        this.cueBeat=Math.floor(beat);
        audio.playMelody(g.level.theme,this.cueBeat%2,true);
      }
      for(let i=0;i<3;i++){
        const bx=this.bellX(i),by=(this.row-1.6)*U;
        if(this.bells[i] || Math.abs(bx-x)>27 || by<p.y-10 || by>y+10)continue;
        this.bells[i]=true;
        this.cue=12;
        this.brake=18;
        audio.playMelody(g.level.theme,i);
        g.spawnStarParticles(bx,by);
      }
      if(x>=this.finish || x<=this.front){
        const won=x>=this.finish;
        this.state=won?'won':'caught';
        const prize=800+this.bells.filter(Boolean).length*300;
        if(won){
          p.addScore(prize);
          g.spawnStarParticles(x,p.y);
          g.emitEvent('hud');
          audio.playSfx('powerup');
        }else audio.playSfx('blockHit');
        g.particles.push(g.acquireFloatingText(x,p.y-12,won?'Entwischt! +'+prize:'Eingeholt!'));
      }
    }
    for(let i=0;i<bridge.width;i++){
      const left=(this.left+i)*U,t=this.panels[i];
      if(t<0){
        if(++this.panels[i]===0)g.physics.setTile(this.left+i,this.row,Tile.WOOD_PLATFORM);
        continue;
      }
      const touch=p.onGround && Math.abs(y-this.row*U)<1 && Math.abs(x-left-U/2)<U/2+9;
      const reached=race && left<this.front && this.front<=left+U;
      if(!t&&!touch&&!reached)continue;
      if(!t&&touch&&i%3===0)audio.playSfx('land',g.panForWorldX(left),1+i*.014);
      if(reached)this.panels[i]=Math.max(t,this.delay-9);
      if(++this.panels[i]>=this.delay){
        this.panels[i]=-148;
        g.physics.setTile(this.left+i,this.row,Tile.EMPTY);
        if(touch || i%4===0 && g.camera.isVisible(left,this.row*U,U,U))
          audio.playSfx('blockHit',g.panForWorldX(left),.78);
      }
    }
  }
  private cueBeat=-1;
}

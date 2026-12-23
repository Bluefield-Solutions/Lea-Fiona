// In every world one friend is stuck in a bubble. Whoever frees it is followed
// to the goal, and from then on it lives in the tree house.
import type { GameEngine } from './engine';
import { TILE_SIZE as U } from './constants';
import { critter, critters } from './critters';
import { addFriend, getFriends } from './storage';
import { audio } from './audio';
import { machines } from './course/run';
import { wonderOf } from './course/devices';
import { scene } from './enemyMotion';
import { bonus, stepBag } from './satchel';

const span=128, behind=24;
/** Middle of the bubble above the floor, in tiles. */
export const high=4.3;
export const friend={
  /** Index of the world, -1: nobody here. */ n:-1, mode:'none' as 'none'|'bubble'|'follow', isNew:false,
  x:0,y:0,px:0,py:0,up:0,vy:0,floor:0,dir:1,walk:0,joy:0,called:false,
  trailX:new Float32Array(span),trailY:new Float32Array(span),head:0,
};

/** Room for a bubble that a small hero reaches with one jump: near a flag in
 *  the middle of the way, over firm ground, nothing in between. */
export function bubbleSpot(g:GameEngine){
  const flags=g.level.journey?.checkpoints??[],p=g.physics;
  const middle=flags.map((_,i)=>i).sort((a,b)=>Math.abs(a-(flags.length-1)/2)-Math.abs(b-(flags.length-1)/2));
  const free=(c:number,r:number)=>{
    for(let i=-2;i<=2;i++){
      if(!p.isSolid(c+i,r)||p.isHazard(c+i,r))return false;
      for(let k=1;k<=7;k++)if(p.isSolid(c+i,r-k)||p.isHazard(c+i,r-k)||p.isOneWay(c+i,r-k)||p.isSlope(c+i,r-k)||p.getTile(c+i,r-k)!==0)return false;
    }
    const x=(c+.5)*U,y=(r-high)*U;
    if(machines(g).some(d=>x>d.left-80&&x<d.right+80))return false;
    return !g.entities.some(e=>Math.abs(e.x+e.width/2-x)<70&&Math.abs(e.y+e.height/2-y)<100&&!('collected' in e));
  };
  for(const i of middle)for(let d=4;d<34;d++)for(const s of [1,-1]){
    const {col,row}=flags[i],c=col+s*d;
    for(const r of [row,row-1,row+1,row-2,row+2,row-3,row+3])if(c>4&&c<g.level.width-20&&free(c,r))return{x:(c+.5)*U,y:(r-high)*U};
  }
  return null;
}
export function meetFriend(g:GameEngine){
  guests.t=0;
  const f=friend;f.mode='none';f.n=-1;f.isNew=false;f.called=false;f.joy=f.up=f.vy=0;
  if(g.gig)return;
  f.n=g.currentLevelIndex;
  if(getFriends().includes(f.n)){f.mode='follow';home(g);return;}
  f.trailX.fill(0);
  const s=bubbleSpot(g);
  if(!s)return;
  f.mode='bubble';f.x=f.px=s.x;f.y=f.py=s.y;
}
function home(g:GameEngine){
  const p=g.player,f=friend,x=p.x+p.width/2-p.direction*42,y=p.y+p.height;
  f.x=f.px=x;f.y=f.py=y;f.up=f.vy=0;f.trailX.fill(x);f.trailY.fill(y);
}
export function stepFriend(g:GameEngine){
  const f=friend,p=g.player;
  f.px=f.x;f.py=f.y;
  if(f.mode==='none'||p.isDead||g.inBonusRoom)return;
  const x=p.x+p.width/2,y=p.y+p.height;
  f.joy*=.985;
  const last=(f.head+span-1)%span;
  if(Math.hypot(x-f.trailX[last],y-f.trailY[last])>.35){f.trailX[f.head]=x;f.trailY[f.head]=y;f.head=(f.head+1)%span;}
  if(f.mode==='bubble'){
    const dx=x-f.x,dy=p.y+p.height/2-f.y;
    f.dir=dx<0?-1:1;
    if(!f.called&&Math.abs(dx)<300&&Math.abs(dy)<220){f.called=true;g.particles.push(g.acquireFloatingText(f.x,f.y-44,'Hilfe!',1.2));audio.playSfx('mousePiep',g.panForWorldX(f.x),1.2);}
    if(Math.abs(dx)>p.width/2+26||Math.abs(dy)>p.height/2+27)return;
    // Plop.
    f.mode='follow';f.isNew=addFriend(f.n);f.joy=1;f.floor=y;
    f.trailX.fill(f.x);f.trailY.fill(f.y+20);f.y+=20;
    if(f.isNew)bonus(g,15);
    for(let i=0;i<16;i++){const a=i/16*Math.PI*2;g.particles.push(g.acquireParticle(f.x,f.y-20,Math.cos(a)*3.2,Math.sin(a)*3.2,i%2?'#dff8ff':'#ffd9f0',4,30));}
    g.spawnStarParticles(f.x,f.y-30);audio.playSfx('stickerGet');
    g.announce(critters[f.n].name+' ist frei!');g.emitEvent('hud');
    return;
  }
  // It walks exactly the hero's way, a moment later, and jumps where the hero
  // jumped. When the hero stands, it closes up and waits beside.
  const aim=(f.head+span*2-behind-1)%span,tx=f.trailX[aim],ty=f.trailY[aim];
  if(Math.hypot(x-f.x,y-f.y)>620){home(g);f.joy=1;return;}
  const mx=(tx-f.x)*.34,my=(ty-f.y)*.34;
  f.x+=Math.max(-18,Math.min(18,mx));f.y+=Math.max(-22,Math.min(22,my));
  if(Math.abs(mx)>.25){f.walk+=.22+Math.min(.3,Math.abs(mx)*.05);f.dir=mx<0?-1:1;}
  else if(Math.abs(x-f.x)>4)f.dir=x<f.x?-1:1;
  // Little hops of joy.
  if(g.renderer.time-g.lastCoinFrame<2&&f.joy<.3&&p.coins%10===0)f.joy=1;
  f.vy-=.5;f.up+=f.vy;
  if(f.up<=0){f.up=0;f.vy=f.joy>.35&&Math.abs(my)<.6?4.6:0;}
}
/** The queue of the wonder with the dance: everybody hops along behind. */
function polonaise(g:GameEngine,k:number){
  const f=friend,c=g.renderer.ctx,free=getFriends(),t=g.renderer.time;
  for(let i=5;i>=0;i--){
    const at=(f.head+span*2-1-behind-(f.mode==='follow'?16:2)-i*13)%span,n=(f.n+3+i*7)%20,x=f.trailX[at],y=f.trailY[at];
    if(!x)continue;
    c.save();c.globalAlpha=k;
    critter(c,n,x-g.camera.x,y-g.camera.y,38,{t,up:g.motionReduced()?0:13*Math.abs(Math.sin(scene.beat*Math.PI/2+i*.5)),joy:1,walk:t*.3,dir:g.player.direction,shade:free.includes(n)?undefined:'#3a2263'});c.restore();
  }
}
/** At the flag everybody who is free drops in, one after another. */
const guests={t:0,list:[] as number[],x:0,y:0};
export function cheerFriends(g:GameEngine){
  const q=guests,p=g.player;
  if(!q.t++){
    const f=friend.n,all=getFriends().filter(n=>n!==f);
    q.list=all.map(n=>[(n*7+f*3)%20,n]).sort((a,b)=>a[0]-b[0]).slice(0,6).map(v=>v[1]);
    q.x=p.x+p.width/2;
  }
  q.y=p.y+p.height;
  stepBag(g);
  if(q.t%16===4&&q.t/16<q.list.length+1&&q.t>16){audio.playSfx('coin',0,.9+q.t/16*.09);}
  if(q.t%12===0&&q.t<190&&!g.motionReduced())for(let i=0;i<4;i++)g.particles.push(g.acquireParticle(q.x+(Math.random()-.5)*430,q.y-240,(Math.random()-.5)*2,1.4+Math.random(),['#ff6f91','#ffd34d','#57c8f0','#76d275','#b388eb'][i+q.t/12&3],4,90));
}
function party(g:GameEngine){
  const q=guests,c=g.renderer.ctx,t=g.renderer.time,still=g.motionReduced();
  q.list.forEach((n,i)=>{
    const k=Math.min(1,(q.t-16*(i+1))/13);if(k<=0)return;
    const side=i%2?1:-1,x=q.x+side*(78+(i>>1)*46)-g.camera.x,drop=(1-k)*(1-k)*210;
    critter(c,n,x,q.y-g.camera.y,42,{t,up:drop||(still?0:18*Math.abs(Math.sin(t*.105+i*.8))),joy:1,dir:-side});
  });
}
export function drawFriend(g:GameEngine,cheering=false){
  if(cheering)party(g);
  const magic=wonderOf(g);if(magic?.plan.party)polonaise(g,magic.glow);
  const f=friend;if(f.mode==='none'||g.inBonusRoom)return;
  const r=g.renderer,c=r.ctx,t=r.time,lag=g.renderLag,x=f.x+(f.px-f.x)*lag-g.camera.x,y=f.y+(f.py-f.y)*lag-g.camera.y;
  if(x<-80||x>g.camera.width+80)return;
  if(f.mode==='follow'){
    const up=cheering?22*Math.abs(Math.sin(t*.11)):f.up;
    critter(c,f.n,x,y,40,{t,up,joy:cheering?1:f.joy,walk:f.walk,dir:cheering&&Math.floor(t*.11/Math.PI)%2?-f.dir:f.dir});
    return;
  }
  const sway=r.stillScenery?0:Math.sin(t*.045)*5,beat=r.stillScenery?0:Math.sin(t*.09)*.02;
  c.save();c.translate(x,y+sway);
  const halo=c.createRadialGradient(0,0,20,0,0,58);halo.addColorStop(0,'rgba(255,240,170,.55)');halo.addColorStop(1,'rgba(255,240,170,0)');
  c.fillStyle=halo;c.fillRect(-58,-58,116,116);
  critter(c,f.n,0,17,36,{t,joy:.5+.5*Math.sin(t*.06),dir:f.dir,up:1});
  c.scale(1+beat,1-beat);
  const skin=c.createRadialGradient(-9,-11,4,0,0,31);skin.addColorStop(0,'rgba(255,255,255,.12)');skin.addColorStop(.72,'rgba(170,230,255,.16)');skin.addColorStop(1,'rgba(226,170,255,.55)');
  c.fillStyle=skin;c.beginPath();c.arc(0,0,30,0,7);c.fill();c.strokeStyle='rgba(245,253,255,.95)';c.lineWidth=2.4;c.stroke();
  c.strokeStyle='#ffffffd0';c.lineWidth=4;c.lineCap='round';c.beginPath();c.arc(0,0,23,3.5,4.4);c.stroke();c.beginPath();c.arc(0,0,23,.6,.8);c.stroke();
  c.restore();
}

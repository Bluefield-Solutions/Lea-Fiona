// One counter over the hero that runs up with every coin, instead of a
// little text for each of them.
import type { GameEngine } from './engine';
import { wonderOf } from './course/devices';

const tally={n:0,age:99,x:0,y:0};
const hold=46;
export function count(g:GameEngine,n=1){
  if(tally.age>hold)tally.n=0;
  tally.n+=n;tally.age=0;
  tally.x=g.player.x+g.player.width/2;tally.y=g.player.y;
}
export const clearTally=()=>{tally.age=99;};
export function stepTally(g:GameEngine){
  const p=g.player;tally.age++;
  tally.x+=(p.x+p.width/2-tally.x)*.35;tally.y+=(p.y-tally.y)*.35;
}
export function drawTally(g:GameEngine){
  if(tally.age>hold||g.player.isDead)return;
  // Over the head, also over that of a giant.
  const magic=wonderOf(g),lift=24+(magic?.plan.giant?g.player.height*.85*magic.glow:0);
  const c=g.renderer.ctx,a=Math.min(1,(hold-tally.age)/14),pop=1+.35*Math.max(0,1-tally.age/7),big=Math.min(1.35,1+tally.n*.014);
  c.save();c.globalAlpha=a;c.translate(tally.x-g.camera.x,tally.y-g.camera.y-lift);c.scale(pop*big,pop*big);
  g.renderer.drawCoin(-25,-9,18,g.renderer.time);
  c.font='900 18px system-ui';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=4.5;c.strokeStyle='#4a1f0c';
  c.strokeText('+'+tally.n,-3,1);c.fillStyle='#fff3bd';c.fillText('+'+tally.n,-3,1);
  c.restore();
}

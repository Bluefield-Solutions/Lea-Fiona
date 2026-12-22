import { TILE_SIZE as U } from '../constants';
import type { GameEngine } from '../engine';
import { bridge } from '../journey';
import { glint, palettes } from './scenery';
import { column, put, turn } from './objects';

type Ctx=CanvasRenderingContext2D;
const tau=Math.PI*2;
function dot(c:Ctx,x:number,y:number,r:number,color:string){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
const split=new Path2D('M-3 -1 L2 5 L-3 8 L3 15 M1 5 L10 3');

function wheel(g:GameEngine,x:number,y:number,t:number){
  const c=g.renderer.ctx,q=g.pursuit,p=palettes[g.level.theme];
  const pulse=g.renderer.stillScenery?0:Math.sin(g.melody.beat*Math.PI)**2;
  const tone=q.brake?'#77eeff':'#ffb647';
  c.save();c.translate(x-71,y-71);
  c.globalAlpha=Math.min(1,q.fade/14);
  if(!g.renderer.stillScenery){
    for(let i=0;i<8;i++){
      const d=(i*17+t*2)%104;
      dot(c,-44-d,59-12*Math.sin(i+d*.032),4+d*.07,p.rim+'88');
    }
  }
  turn(c,'wheel',0,0,g.renderer.stillScenery?0:(x+g.camera.x)/70);
  turn(c,'grin',0,pulse*2,.03*Math.sin(t*.2),.98+pulse*.03);
  if(q.brake){c.globalAlpha*=.4;dot(c,0,0,51,'#77eeff');}
  c.restore();
}

function flag(c:Ctx,x:number,y:number,won:boolean,t:number){
  c.save();c.translate(x,y);
  column(c,'pole',-6,-181,176);put(c,'foot',-18,-14.6);put(c,'ball',-9,-192);
  for(let i=0;i<8;i++)for(let j=0;j<4;j++){
    const lift=Math.sin(t*.09-i*.6)*i*.6;
    c.fillStyle=(i+j)%2?'#fff9e4':won?'#12a070':'#33203f';
    c.fillRect(3+i*8,-174+j*8+lift,8.4,8.4);
    c.fillStyle=Math.cos(t*.09-i*.6)>0?'#ffffff24':'#1a082826';c.fillRect(3+i*8,-174+j*8+lift,8.4,8.4);
  }
  c.strokeStyle='#2a1230';c.lineWidth=1.4;c.beginPath();
  for(const v of [-174,-142])for(let i=0;i<=8;i++){const lift=Math.sin(t*.09-i*.6)*i*.6;if(i)c.lineTo(3+i*8,v+lift);else c.moveTo(3,v);}
  c.stroke();c.restore();
}

// The deck is rendered separately from continuous wood ledges. Its tiles
// are removed by physics on the same tick the corresponding boards fall.
export function race(g:GameEngine){
  const {pursuit:q,camera:cam,renderer:r}=g;
  if(!q.enabled||g.inBonusRoom||cam.x>q.finish+100||cam.x+cam.width<q.start-340)return;
  const c=r.ctx,p=palettes[g.level.theme],floor=q.ground*U-cam.y,y=q.row*U-cam.y;
  const t=r.stillScenery?0:r.poseTime, x0=q.left*U-cam.x;
  c.save();c.lineJoin='round';c.lineCap='round';
  flag(c,q.finish-cam.x,floor,q.state==='won',t);
  for(let i=0;i<bridge.width+4;i++){
    const x=x0+(i+.5)*U;
    if(x<-36||x>cam.width+36)continue;
    const age=q.panels[i]??0, fall=age+148-g.renderLag;
    const warning=age>0?age/q.delay:0;
    if(age<0 && (r.stillScenery||fall>27)){
      if(age>-22){c.fillStyle=p.rim+'99';c.fillRect(x-13,y,26,2);}
      continue;
    }
    const drop=age<0?Math.max(fall,0):0;
    c.save();c.translate(x,y+.27*drop*drop);
    if(drop){c.rotate((i%2?-1:1)*drop*.086);c.globalAlpha=Math.max(0,1-drop/27);}
    if(warning && !r.stillScenery)c.translate(warning*1.6*Math.sin(t*1.7),0);
    put(c,'plank',-17,-1.6);
    if(i>=bridge.width){c.fillStyle=p.accent;c.globalAlpha*=.7;c.fillRect(-13,.6,26,2.4);}
    if(warning){c.fillStyle='#ff3b2f';c.globalAlpha*=.3+.3*warning;c.beginPath();c.roundRect(-15.5,0,31,16,3);c.fill();c.globalAlpha=1;}
    if(i<bridge.width){
      c.strokeStyle=warning?'#3e2131':'#693b348c';c.lineWidth=1+2*warning;c.stroke(split);
      if(warning){c.fillStyle='#ff493e';c.fillRect(-14,14,28*warning,3);}
    }
    c.restore();
  }
  for(let i=0;i<3;i++){
    const x=q.bellX(i)-cam.x,by=y-1.6*U;
    if(q.bells[i] || (q.state!=='waiting'&&!q.running)||x<-24||x>cam.width+24)continue;
    const pulse=r.stillScenery?0:Math.cos(g.melody.beat*tau);
    c.save();c.translate(x,by);c.rotate(.14*pulse);
    turn(c,'bell',0,0,0,1.05+pulse*.05);glint(c,-6,-6,4+pulse*2,'#fffbe0');c.restore();
  }
  if(q.fade)wheel(g,q.front+(q.previous-q.front)*g.renderLag-cam.x,floor,t);
  c.restore();
}

export function wave(g:GameEngine){
  const {duel:d,renderer:r,camera:cam}=g;
  if(!d.active || g.inBonusRoom)return;
  const c=r.ctx,x=d.x-cam.x,y=d.y-cam.y;
  c.save();c.lineCap='round';
  const color=d.phase===3?'#ff795b':'#ffd35b';
  if(d.wait){
    const u=d.wait/d.span;
    c.strokeStyle='#331f39';c.lineWidth=6;
    c.beginPath();c.moveTo(x-40,y-2);c.lineTo(x+40,y-2);c.stroke();
    c.strokeStyle=color;c.lineWidth=4;c.beginPath();c.moveTo(x-40*u,y-2);c.lineTo(x+40*u,y-2);c.stroke();
    for(const s of [-1,1])glint(c,x+s*(40*u+3),y-6,9,color);
  }
  for(const a of d.waves)if(a.radius>=0){
    c.globalAlpha=Math.min(1,(302-a.radius)/40);
    for(const s of [-1,1]){
      c.save();c.translate(x+s*a.radius,y);c.scale(s,1);
      c.fillStyle=color;c.lineWidth=2;c.strokeStyle='#582e54';
      c.beginPath();c.moveTo(-26,0);c.lineTo(-14,-4);c.lineTo(-6,-3);c.lineTo(1,-15);
      c.lineTo(6,-6);c.lineTo(12,0);c.closePath();c.stroke();c.fill();
      glint(c,1,-7,7,'#fff');c.restore();
    }
  }
  c.restore();
}

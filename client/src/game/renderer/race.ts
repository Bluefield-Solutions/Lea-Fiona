import { TILE_SIZE as U } from '../constants';
import type { GameEngine } from '../engine';
import { bridge } from '../journey';
import { glint, palettes } from './scenery';

type Ctx=CanvasRenderingContext2D;
const tau=Math.PI*2;
function dot(c:Ctx,x:number,y:number,r:number,color:string){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function bar(c:Ctx,x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient){
  c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
const split=new Path2D('M-3 -1 L2 5 L-3 8 L3 15 M1 5 L10 3');
const bell=new Path2D('M-13 8 Q-9 5 -9 -3 A9 9 0 0 1 9 -3 Q9 5 13 8 Q0 11 -13 8Z');
const tooth=new Path2D('M-10 -59 L-7 -70 L6 -70 L11 -59 Z');
const fang=new Path2D('M-7 0 Q4 7 11 2 L4 14 Z');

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
  c.save();c.rotate(g.renderer.stillScenery?0:(x+g.camera.x)/70);
  c.lineWidth=3.5;c.strokeStyle='#352341';c.fillStyle=tone;
  for(let i=0;i<18;i++){
    c.rotate(tau/18);c.stroke(tooth);c.fill(tooth);
    c.fillStyle='#ffefb5';c.fillRect(-6,-69,11,2);c.fillStyle=tone;
  }
  dot(c,0,0,63,'#30203e');dot(c,0,0,60,'#ee8746');dot(c,0,0,55,'#763e48');
  for(let i=0;i<12;i++){
    c.rotate(tau/12);dot(c,0,-55,4,'#402639');dot(c,-.5,-56,2.4,'#fff0b0');
  }
  c.restore();
  const metal=c.createRadialGradient(-23,-28,3,0,0,51);
  metal.addColorStop(0,p.rim);metal.addColorStop(.28,p.accent);metal.addColorStop(.84,p.shade);metal.addColorStop(1,'#291838');
  c.fillStyle=metal;c.beginPath();c.arc(0,0,50,0,tau);c.fill();
  c.save();c.translate(7,pulse*2);
  bar(c,-33,-19,71,38,18,'#251f39');
  for(const s of [-1,1]){
    dot(c,s*17,-1,12,tone);
    dot(c,s*17+3,-2,7,'#301536');dot(c,s*17+6,-6,3,'#fff9e3');
    c.save();c.translate(s*17,-16);c.rotate(-s*(.25+pulse*.12));
    bar(c,-15,-5,30,7,3,'#fff1c6');c.restore();
    c.save();c.translate(s*12,23);c.scale(s,1);c.fillStyle='#fff7d1';c.fill(fang);c.restore();
  }
  c.restore();glint(c,-36,-33,6+pulse*4,'#fff9cb');
  c.restore();
}

function flag(c:Ctx,x:number,y:number,won:boolean,t:number){
  c.save();c.translate(x,y);
  bar(c,-4,-181,8,181,4,'#3b2b47');bar(c,-2,-180,3,180,1,'#ffcb71');
  dot(c,0,-184,7,'#583945');dot(c,0,-185,5,'#ffdf76');
  for(let i=0;i<6;i++)for(let j=0;j<4;j++){
    c.fillStyle=(i+j)%2?'#fff9dc':won?'#14856a':'#362745';
    c.fillRect(3+i*8,-175+j*8+Math.sin(t*.07-i*.7)*i*.6,8.5,8.4);
  }
  c.restore();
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
  const wood=c.createLinearGradient(0,-2,0,16);
  wood.addColorStop(0,'#ffeda1');wood.addColorStop(.24,'#df9648');wood.addColorStop(.5,'#a85b34');wood.addColorStop(1,'#653039');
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
    bar(c,-16,-1,32,18,3,'#41283a');bar(c,-14.5,0,29,14,2,wood);
    c.fillStyle=i>=bridge.width?p.accent:warning?'#ff7857':'#ffe99b';c.fillRect(-13,0,26,3);
    c.fillStyle='#51273077';c.fillRect(-9,9,13,1.3);c.fillRect(-4,6,9,1);
    for(const s of [-1,1]){
      dot(c,s*11,7,2.6,'#54323c');dot(c,s*11,6,1.4,'#f3d37e');
    }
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
    dot(c,0,0,18+pulse*2,'#11305e99');
    dot(c,0,10,5,'#ffae46');dot(c,0,-12,3,'#ffe27c');
    c.strokeStyle='#5e3846';c.lineWidth=3;c.stroke(bell);c.fillStyle='#ffc744';c.fill(bell);
    c.fillStyle='#fff8a5';c.fillRect(-10,6,21,2);glint(c,-4,-5,4,'white');c.restore();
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

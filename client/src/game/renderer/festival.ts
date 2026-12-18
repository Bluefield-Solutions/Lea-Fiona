import type { GameEngine } from '../engine';
import { palettes, glint } from './scenery';

type Ctx=CanvasRenderingContext2D;
const tau=Math.PI*2;
const wrap=(n:number,d:number)=>n-Math.floor(n/d)*d;
const note=new Path2D('M4 -11 Q6 -8 10 -7 Q14 -5 11 1 Q10 -4 5 -3 L5 5 C5 12 -7 14 -9 8 Q-10 2 2 2 L2 -10 Z');
const crest=new Path2D('M-16 0 Q-4 -1 4 -5 Q9 -10 12 -5 L16 -3 L11 -2 Q8 5 -4 3 L-17 6 L-11 2 Z');
const fish=new Path2D('M-14 0 L-21 -7 Q-18 0 -21 7 L-14 1 Q-2 10 12 1 Q15 -1 10 -3 Q-3 -10 -14 0 Z');
const lantern=new Path2D('M-6 -11 Q-12 -7 -7 8 Q0 11 7 8 Q12 -7 6 -11 Z');
const balloon=new Path2D('M0 10 C-22 -8 -9 -19 0 -19 C10 -19 20 -7 0 10 L3 13 H-3 Z');

function oval(c:Ctx,x:number,y:number,w:number,h:number,fill:string,rotation=0){
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,rotation,0,tau);c.fill();
}

function stamp(c:Ctx,p:Path2D,color:string,rim:string,width:number){
  c.lineWidth=width;c.strokeStyle=rim;c.stroke(p);c.fillStyle=color;c.fill(p);
}

// Distant and near flocks travel independently of the camera. All silhouettes
// live behind solid terrain, so scenery can never hide a jump or an enemy.
export function festival(g:GameEngine){
  const {melody:m,camera:cam,renderer:r}=g;
  if(!m.remaining || r.stillScenery || r.quality==='low')return;
  const c=r.ctx,w=cam.width,h=cam.height,p=palettes[g.level.theme];
  const t=m.elapsed-g.renderLag, pulse=.5+.5*Math.cos(tau*m.beat);
  c.save();
  c.lineJoin='round';
  if(m.festival==='aurora'){
    for(let i=0;i<3;i++){
      const y=h*(.18+i*.068), offset=cam.x*.06+t*.64;
      const grad=c.createLinearGradient(0,y-h*.15,0,y+h*.14);
      grad.addColorStop(0,'#99ffe500');grad.addColorStop(.64,i===1?'#70fff8':'#baa1ff');grad.addColorStop(1,'#dafff800');
      c.globalAlpha=m.reveal*(.32+.09*pulse);
      c.fillStyle=grad;c.beginPath();
      for(let x=0;x<w+28;x+=24)c.lineTo(x,y+Math.sin((x+offset)*.012+i)*h*.082);
      c.lineTo(w,0);c.lineTo(0,0);c.fill();
    }
    const start=wrap(w*.79-t*1.08-cam.x*.08,w+380)-300;
    c.globalAlpha=m.reveal*.79;
    c.beginPath();
    for(let i=0;i<8;i++)c.lineTo(start+42*i,h*(.22+.075*Math.sin(i*1.67)));
    c.strokeStyle='#cfffffa8';c.lineWidth=1.6;c.stroke();
    for(let i=0;i<8;i++)glint(c,start+42*i,h*(.22+.075*Math.sin(i*1.67)),5+3*pulse,'#ffffe8');
    c.restore();return;
  }
  const count=r.quality==='high'?14:8;
  for(let i=0;i<count;i++){
    const far=i%2===0, depth=far?.55:1, phase=t*.052+i*2.17;
    const parade=m.festival==='parade',flock=m.festival==='flight',tide=m.festival==='tide';
    const drift=flock?2.45:tide?1.77:.34;
    const x=wrap(i*157+(t*drift-cam.x*.21)*depth,w+90)-45;
    const y=flock?h*(.145+.034*(i%7))+Math.sin(phase*.5)*18:
      tide?h*(.49-.23*Math.sin(phase*.38))+i%3*21:
      wrap(h*.68+i*131-depth*t*1.41,h+96)-46;
    c.save();c.translate(x,y);
    c.globalAlpha=m.reveal*(far?.58:.93);
    c.scale(depth*(1+pulse*.052),depth*(1+pulse*.052));
    if(flock){
      const flap=Math.sin(phase*3.1)*12;
      c.rotate(.09*Math.cos(phase));
      stamp(c,crest,i%3?'#18d4bd':'#ffb139',p.shade,1.9);
      c.fillStyle=i%3?'#148ab1':'#ee6541';
      c.beginPath();c.moveTo(4,-2);c.quadraticCurveTo(-3,flap*1.3,-17,flap);
      c.quadraticCurveTo(-10,1,1,2);c.fill();
      oval(c,9,-5,1.3,1.3,p.shade);
    }else if(tide){
      c.rotate(-.64*Math.cos(phase*.38));
      oval(c,-24,-3,3,3,'#ecffff99');oval(c,-34,3,1.6,1.6,'#efffff');
      stamp(c,fish,i%3?'#ff8b57':'#35dedc',p.shade,1.7);
      oval(c,-3,1,4,2,'#fff6b8',Math.sin(phase*2)*.5);
      oval(c,7,-1,1.5,1.5,p.shade);
    }else{
      c.rotate(.17*Math.sin(phase));
      if(parade){
        c.beginPath();c.moveTo(0,10);c.quadraticCurveTo(8,21,Math.sin(phase)*5,32);
        c.strokeStyle='#fef6e3';c.lineWidth=1.3;c.stroke();
        stamp(c,balloon,i%3===0?'#59eadc':i%3===1?'#ff738c':'#ffcd49',p.rim,1.6);
        oval(c,-4,-12,2,4,'#fff9',.48);
        c.rotate(phase);c.fillStyle=p.accent;c.fillRect(22,4,4,9);
      }else{
        oval(c,0,0,19,21,'#ffd44a20');
        stamp(c,lantern,'#ff9348','#fff4ba',1.8);
        oval(c,0,-1,4,8,'#fff2a1');
        c.fillStyle='#9e363b';c.fillRect(-6,8,12,3);c.fillRect(-6,-12,12,3);
        glint(c,0,15,4+pulse*2,p.sun);
      }
    }
    c.restore();
  }
  c.restore();
}

export function drawMelody(g:GameEngine){
  if(g.inBonusRoom)return;
  const {renderer:r,melody:m,camera:cam}=g,c=r.ctx,p=palettes[g.level.theme];
  const pulse=r.stillScenery?0:(1+Math.cos(m.beat*tau))*.5;
  c.save();c.lineJoin='round';
  for(const a of m.phrases){
    if(a.count===3 || a.notes[2].x<cam.x-30 || a.notes[0].x>cam.x+cam.width+30)continue;
    for(const n of a.notes){
      if(n.taken)continue;
      c.save();c.translate(n.x-cam.x,n.y-cam.y-pulse*2);
      c.scale(1+pulse*.09,1+pulse*.09);
      oval(c,0,0,16,16,'#28205be6');c.lineWidth=2;c.strokeStyle='#75fff1';c.stroke();
      oval(c,-2,-4,12,9,'#7463ef89');
      stamp(c,note,'#ffea76','#361647',2);
      glint(c,11,-11,3+pulse*3,'#fffce7');
      for(let i=0;i<3;i++)oval(c,7*(i-1),20,2.7,2.7,i<a.count?'#ffde5c':'#342354');
      c.restore();
    }
  }
  if(!r.stillScenery)for(const f of m.impressions){
    const t=g.levelFrame-f.t-g.renderLag;
    if(t<0||t>=29)continue;
    const x=f.x-cam.x,y=f.y-cam.y,water=f.wet;
    c.globalAlpha=(1-t/29)*.83;
    if(water){
      c.lineWidth=1.8;c.strokeStyle='#e2ffff';c.beginPath();
      c.ellipse(x,y,5+t*1.28,1+t*.23,0,0,tau);c.stroke();
    }else if(p.material==='surf'||p.material==='frost'){
      oval(c,x,y,6,2,p.shade+'92');
    }
    for(let i=-1;i<=1;i++){
      const dx=t*(.84*i-f.speed*.12),dy=t*(t*.073-(1.4-i*.38)*f.weight);
      if(dy>=0)continue;
      const color=water?'#beffff':i?p.rim:p.accent;
      if(p.material==='crystal'||p.material==='glow')glint(c,x+dx,y+dy,3,color);
      else oval(c,x+dx,y+dy,1.9,water?2.5:3.6,color,t*.26+i);
    }
  }
  c.restore();
}

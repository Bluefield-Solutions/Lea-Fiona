import pilotPhoto from '@assets/lea-alien.png';
import cabin from '@assets/crew-ship8.webp';
import {deck, redKey, fingers, fingerHeight, shieldKey, arena} from '../levels/alien';
import type { GameEngine } from '../engine';
import { TILE_SIZE as T, TileType } from '../constants';

export const cabinPreview='url('+cabin+') center / cover';
type C=CanvasRenderingContext2D;
let windowView:HTMLImageElement|undefined;
let pilot:HTMLImageElement|undefined;
function paint(c:C,y:number,h:number,...colors:string[]) {
  const gradient=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>gradient.addColorStop(i/(colors.length-1),v));
  return gradient;
}
function box(c:C,x:number,y:number,w:number,h:number,r:number,color:string|CanvasGradient) {
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
}
function oval(c:C,x:number,y:number,w:number,h:number,color:string|CanvasGradient) {
  c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill();
}

export function cockpit(g:GameEngine) {
  const {ctx:c,viewportW:w,viewportH:h,time:t}=g.renderer;
  if(!windowView){
    windowView=new Image();windowView.src=cabin;
    pilot=new Image();pilot.src=pilotPhoto;
  }
  c.save();c.imageSmoothingEnabled=true;
  c.fillStyle='#071133';c.fillRect(0,0,w,h);
  const height=Math.min(h,deck*T-g.camera.y+42);
  if(windowView.naturalWidth)c.drawImage(windowView,0,0,w,height);
  for(let i=0;i<42;i++){
    c.globalAlpha=.46+.4*Math.sin(i+t*.05);
    const x=(i*167.3+t*.09)%(.80*w)+w*.10;
    oval(c,x,height*(.14+(i*7%25)*.022),.7,.7,'#e1fdff');
  }
  c.restore();
}

function key(c:C,x:number,y:number,w:number,symbol:string,face:string,edge:string,pressed=false) {
  box(c,x,y,w,42,6,'#070d26');
  box(c,x+1,y,w-2,39,6,paint(c,y,39,'#9ccfff','#283e74','#101635'));
  box(c,x+1.5,y+(pressed?3:0),w-3,33,5,paint(c,y,33,'#fff',face,face,edge));
  box(c,x+4,y+1,w-8,2,1,'#ffffffaa');
  box(c,x+6,y+34,w-12,2,1,edge);
  c.fillStyle='#112144';c.font='900 16px system-ui';c.textAlign='center';
  c.fillText(symbol,x+w/2,y+(pressed?25:22));
}
export function questionKey(c:C,x:number,y:number,col:number,tile:TileType) {
  const used=tile===TileType.QUESTION_BLOCK_USED, shield=col===shieldKey&&!used;
  c.save();c.translate(x,y);c.scale(1,T/42);
  if(shield){c.shadowColor='#36fafd';c.shadowBlur=15}
  key(c,0,0,T,used?'·':'?',used?'#757eaa':shield?'#57fdff':'#ffce46',used?'#465581':shield?'#00aacb':'#f56c16');
  c.restore();
}

function label(c:C,x:number,y:number,text:string,color:string) {
  c.save();c.font='bold 12px system-ui';c.textAlign='center';
  const w=c.measureText(text).width+24;
  box(c,x-w/2,y-14,w,23,11,'#081331eb');
  c.strokeStyle=color;c.lineWidth=1;c.stroke();c.fillStyle=color;c.fillText(text,x,y+2);
  c.restore();
}

export function keyboard(g:GameEngine,start:number,end:number) {
  const {ctx:c,time:t,viewportW:w,viewportH:h}=g.renderer,cam=g.camera,p=g.player;
  const y=deck*T-cam.y,center=p.x+p.width/2;
  c.save();c.translate(0,y);
  c.fillStyle=paint(c,0,118,'#182949','#080e30','#5c73ae','#162344');
  c.fillRect(0,0,w,Math.max(120,h-y));
  const keys='QWERTZUIOPASDFGHJKLYXCVBNM0123456789';
  for(let i=start-1;i<=end+1;i++){
    const x=i*T-cam.x;
    const active=p.onGround&&Math.abs(center-(i+.5)*T)<16&&Math.abs(p.y+p.height-deck*T)<1;
    key(c,x,0,T,keys[(i+keys.length)%keys.length],active?'#51ffee':'#c6defc',active?'#08ffba':'#6493dc',active);
    const hue=['#3cdeef','#a875ff','#ffad37','#60f5c2'][Math.abs(i)%4];
    box(c,x+2,46,28,12,4,'#050d23');
    box(c,x+5,48,22,6,3,hue);
    box(c,x+6,48,19,2,1,'#ffffff9c');
    if(i%3===0)box(c,x+3,64,90,4,2,'#80eaff');
  }
  const red=redKey-cam.x;
  if(red>-100&&red<w+100){
    box(c,red-36,-6,72,13,6,'#1a1736');
    box(c,red-33,-10,66,12,5,paint(c,-10,12,'#fff3c1','#b1501a','#ffc857'));
    c.save();c.shadowColor='#ff2828';c.shadowBlur=9+4*Math.sin(t*.1);
    box(c,red-28,-19,56,16,7,paint(c,-19,16,'#ffb390','#ff2a25','#a40022'));c.restore();
    oval(c,red,-17,24,3,'#ff6246');oval(c,red-6,-18,14,1,'#ffe7c0');
    label(c,red,-44,'−1 Leben','#ff9689');
  }
  if(g.level.tiles[deck-5][shieldKey]===TileType.QUESTION_BLOCK)
    label(c,(shieldKey+.5)*T-cam.x,-5*T-18,'UFO-Schild','#68fff5');
  for(const [i,x] of (g.level.keyboardKeys??fingers).entries()){
    const a=x-cam.x,d=x-center;
    if(a < -55 || a>w+55)continue;
    const high=fingerHeight(d),warn=Math.abs(d)<278;
    c.save();c.translate(a,0);
    oval(c,0,0,21,4,warn?'#ff8b38':'#513cc8');
    // The foreshortened finger swings in from the back of the console,
    // straightens at the knuckle, then presses the cap with its suction cup.
    if(high>0){
      // A curling knuckle behind a broad, luminous suction pad.
      c.save();c.beginPath();c.rect(-46,-64,92,68);c.clip();
      const f=high/49;
      c.translate(0,-29*(1-f));c.rotate((1-f)*.94);
      c.scale(.56+.44*f,.56+.44*f);
      c.globalAlpha*=Math.min(1,f*3);
      const skin=c.createLinearGradient(-18,0,19,0);
      ['#352571','#794cca','#c498ff','#8550d2','#39276d'].forEach((v,j)=>skin.addColorStop(j/4,v));

      c.beginPath();c.moveTo(6,-47);c.quadraticCurveTo(28,-49,37,-17);
      c.lineCap='round';c.lineWidth=20;c.strokeStyle=paint(c,-48,32,'#d7adff','#7539bd','#3b267e');c.stroke();
      oval(c,36,-17,11,11,'#4e3196');
      box(c,-15,-49,30,44,15,skin);
      c.beginPath();c.moveTo(11,-38);c.lineTo(17,-40);c.moveTo(13,-34);c.lineTo(20,-36);
      c.strokeStyle='#572287';c.lineWidth=1.5;c.stroke();
      oval(c,-4,-38,5,4,'#f3d9ff93');
      oval(c,8,-30,3,3,'#6933af');oval(c,5,-25,2,2,'#6732b0');
      oval(c,0,-12,20,13,paint(c,-25,26,'#c186ff','#974fc6','#3d227b'));
      oval(c,0,-12,15,9,'#30105f');oval(c,0,-12,13,7,'#60fff3');oval(c,0,-11,9,5,'#207bb6');
      c.restore();
    }
    label(c,0,-(high>0?68:16),(warn?'!  ':'')+(i%4+1)+'/4',warn?'#ffbf57':'#b3cbff');
    c.restore();
  }
  const boss=g.entities.find(e=>e.type==='boss'&&e.alive);
  if(boss && 'maxHp' in boss && g.renderer.bossGateActive){
    const x=(arena+4+(g.level.journey?.length??0))*T;
    label(c,x-cam.x,-153,boss.maxHp+' Kopfsprünge öffnen das Tor','#76fcfd');
  }
  c.restore();
}

export function saucer(c:C,x:number,y:number,r:number,t:number) {
  c.save();c.translate(x,y);
  const dome=c.createRadialGradient(-r*.2,-r*.36,0,0,0,r);
  dome.addColorStop(0,'#e9ffff26');dome.addColorStop(.79,'#35d9ff19');dome.addColorStop(1,'#52eaff87');
  oval(c,0,0,r,r,dome);c.strokeStyle='#a1ffff';c.lineWidth=1.5;c.stroke();
  c.beginPath();c.arc(0,0,r*.88,3.8,4.46);c.strokeStyle='#fff9';c.lineWidth=r*.06;c.stroke();
  c.rotate(.05*Math.sin(t*.06));
  const ring=paint(c,r*.39,r*.42,'#d7faff','#7883dc','#31307c','#58edff');
  c.beginPath();c.ellipse(0,r*.37,1.08*r,r*.29,0,0,Math.PI);
  c.lineWidth=r*.16;c.strokeStyle=ring;c.stroke();
  for(let i=0;i<7;i++){
    const a=(i+t*.032)%7*Math.PI/7;
    oval(c,r*1.08*Math.cos(a),r*(.37+.29*Math.sin(a)),r*.045,r*.045,i%2?'#ffea76':'#64ffff');
  }
  c.restore();
}

export function alienPilot(c:C,x:number,y:number,w:number,h:number,hp:number,maxHp:number,direction:number,flash:number,frame:number,vy:number) {
  if(!pilot?.naturalWidth)return;
  // Original photo: crown y=171, foot y=783. Feelers and tail are decorative.
  const scale=h/(783-171);
  c.save();
  c.translate(x+w/2,y+h);
  c.globalAlpha*=hp<=0 ? .2 : 1;
  c.imageSmoothingEnabled=true;
  c.imageSmoothingQuality='high';
  const aura=c.createRadialGradient(0,-h*.6,0,0,-h*.6,h*.92);
  aura.addColorStop(0,flash?'#fff5b4':'#48ffca70');
  aura.addColorStop(1,'#00edff00');
  oval(c,0,-h*.6,h*.92,h*.92,aura);
  if(direction>0)c.scale(-1,1);
  // Rigid pieces hinge inside opaque roots. The original photograph stays
  // at one scale, including the three eyes and the outline of the head.
  c.save();
  c.scale(scale,scale);c.translate(-221,-783);
  const piece=(x:number,y:number,width:number,height:number,px:number,py:number,angle:number)=>{
    c.save();c.translate(px,py);c.rotate(angle);
    c.drawImage(pilot!,x,y,width,height,x-px,y-py,width,height);c.restore();
  };
  const bounce=Math.max(-1,Math.min(1,vy/8));
  const sway=hp>0 ? Math.sin(frame*.17)*.08+bounce*.055 : 0;
  piece(395,460,405,250,395,563,hp>0 ? .104*Math.sin(frame*.13-.8)+bounce*.104 : 0);
  piece(190,0,305,168,278,166,sway);
  piece(395,166,110,80,278,166,sway);
  piece(0,164,397,636,0,0,0);
  c.restore();
  if(hp>0)for(let i=0;i<maxHp;i++){
    const dx=(i-(maxHp-1)/2)*15,dy=-783*scale-8;
    oval(c,dx,dy,5.6,5.6,'#160d3b');
    oval(c,dx,dy,4.4,4.4,i<hp?'#ff4884':'#494563');
    oval(c,dx-1,dy-1.6,1.8,1.1,i<hp?'#ffc9df':'#8c8aae');
  }
  c.restore();
}

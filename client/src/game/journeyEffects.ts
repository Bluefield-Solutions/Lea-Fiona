import type { GameEngine } from './engine';
import { TILE_SIZE as U } from './constants';
import { audio } from './audio';
import type { Field } from './journey';

export function applyFields(engine:GameEngine,vyBefore:number) {
  const {level,player:p}=engine;
  if(!level.journey || p.isDead || p.isClimbing || p.isSwinging || p.isVineSwinging ||
    p.isGroundPounding || p.inPool || engine.inBonusRoom)return;
  const x=p.x+p.width/2,feet=p.y+p.height;
  for(const a of level.journey.fields){
    if(x<a.x || x>a.x+a.width || feet<a.y || feet>a.y+a.height+1)continue;
    if(a.kind==='lift'){
      // The plume tapers at the top. Down lets the player leave it.
      if(engine.input.down)continue;
      const speed=Math.min(9,Math.max(1,(feet-a.y)/9));
      p.velY=Math.min(p.velY,-speed);
      p.noJumpCutTimer=4;
      p.onGround=false;
    } else if(a.kind==='float'){
      if(p.isJumping || !p.onGround)p.velY=vyBefore+(p.velY-vyBefore)*.52;
    } else if(p.onGround && Math.abs(p.velX)>1 && (engine.input.left||engine.input.right)){
      const sign=Math.sign(p.velX);
      if(sign===(engine.input.right?1:-1))p.velX=sign*Math.max(Math.abs(p.velX),8.35);
    }
    break;
  }
}

export function collectCrystals(engine:GameEngine) {
  const {level,player:p}=engine, j=level.journey;
  if(!j || p.isDead || engine.inBonusRoom || j.collected===j.gems.length)return;
  for(const gem of j.gems){
    if(gem.taken || Math.abs(gem.x-p.x-p.width/2)>p.width*.5+7 ||
       gem.y<p.y-8 || gem.y>p.y+p.height+8)continue;
    gem.taken=true;
    const complete=++j.collected===j.gems.length;
    p.addScore(complete?2500:250);
    if(complete)p.lives++;
    engine.spawnStarParticles(gem.x,gem.y);
    engine.particles.push(engine.acquireFloatingText(gem.x,gem.y-18,
      complete?'Kristallschatz · +1 Leben':j.collected+'/'+j.gems.length+' Kristalle'));
    audio.playSfx(complete?'powerup':'coin');
    engine.emitEvent('hud');
  }
}

type Ctx=CanvasRenderingContext2D;
const hues={lift:'#6dfff5',rush:'#ffca50',float:'#caabff'};

function drawField(c:Ctx,a:Field,t:number) {
  const color=hues[a.kind],w=a.width,h=a.height;
  c.fillStyle=color+'16';c.fillRect(0,-h,w,h);
  c.fillStyle='#192751bb';c.beginPath();c.roundRect(0,-8,w,9,4);c.fill();
  c.fillStyle=color;c.fillRect(3,-7,w-6,3);
  c.lineWidth=2.6;c.lineCap='round';c.lineJoin='round';
  for(let i=0;i<Math.floor(w/25);i++){
    const f=(t*.013+i*.382)%1,x=14+i*25;
    c.strokeStyle=color;
    c.globalAlpha=.32+.68*Math.sin(f*Math.PI);
    c.beginPath();
    if(a.kind==='float'){
      c.arc(x+Math.sin(f*9+i)*6,-h*f,3+i%6,0,Math.PI*2);
    }else if(a.kind==='lift'){
      for(let k=0;k<3;k++){
        const y=-14-(h-24)*((f+k/3)%1);
        c.moveTo(x-6,y+5);c.lineTo(x,y-2);c.lineTo(x+6,y+5);
      }
    }else{
      const px=x+(t*.9%25);
      c.moveTo(px-9,-34);c.lineTo(px,-26);c.lineTo(px-9,-18);
    }
    c.stroke();
  }
}

function crystal(c:Ctx,x:number,y:number,t:number) {
  c.save();c.translate(x,y+Math.sin(t*.09)*2.6);
  c.rotate(Math.sin(t*.067)*.12);
  c.fillStyle='#34e9ff35';c.beginPath();c.arc(0,0,19,0,Math.PI*2);c.fill();
  c.beginPath();c.moveTo(-12,-5);c.lineTo(-5,-13);c.lineTo(5,-13);
  c.lineTo(12,-5);c.lineTo(0,14);c.closePath();
  c.fillStyle='#2050b5';c.fill();c.strokeStyle='#e3fffc';c.lineWidth=2;c.stroke();
  c.fillStyle='#65fff9';c.beginPath();c.moveTo(-11,-5);c.lineTo(0,-12);
  c.lineTo(10,-5);c.lineTo(0,-2);c.closePath();c.fill();
  c.fillStyle='#1cbced';c.beginPath();c.moveTo(-11,-5);c.lineTo(0,-2);c.lineTo(0,12);c.fill();
  c.fillStyle='white';c.fillRect(-6,-9,3,6);c.fillRect(-8,-7,7,2);
  c.restore();
}

// World-space markers stay clear of the mobile controls and cost nothing
// off camera. No extra canvases, shadow blurs or per-frame textures.
export function drawJourney(engine:GameEngine) {
  const {camera:cam,renderer:r,level}=engine,j=level.journey;
  if(!j || engine.inBonusRoom || cam.x+cam.width<(j.start-3)*U || cam.x>(j.start+j.length+3)*U)return;
  const c=r.ctx,t=r.stillScenery?0:r.poseTime;
  for(const a of j.fields){
    if(!cam.isVisible(a.x,a.y,a.width,a.height))continue;
    const p=cam.worldToScreen(a.x,a.y+a.height);
    c.save();c.translate(p.x,p.y);drawField(c,a,t);c.restore();
  }
  for(const gem of j.gems){
    if(gem.taken || !cam.isVisible(gem.x-24,gem.y-24,48,48))continue;
    const p=cam.worldToScreen(gem.x,gem.y);
    crystal(c,p.x,p.y,t+gem.x);
  }
  const floor=(level.groundRow??level.height-2)*U;
  for(const col of [j.start+1,j.start+j.length-1]){
    if(Math.abs(col*U-cam.x-cam.width/2)>cam.width/2+122)continue;
    const p=cam.worldToScreen(col*U,floor);
    c.save();c.translate(p.x,p.y-105);
    if(!j.checkpoints.some(cp=>cp.col===col)){
      c.fillStyle='#673e2f';c.fillRect(-4,8,8,97);c.fillStyle='#dca660';c.fillRect(-3,8,3,97);
    }
    c.beginPath();c.roundRect(-95,-24,190,49,12);c.fillStyle='#132944';c.fill();
    c.strokeStyle='#ffdc87';c.lineWidth=2.4;c.stroke();
    crystal(c,-74,1,t);
    c.textAlign='center';c.fillStyle='#fff3c4';c.font='bold 14px system-ui';c.fillText(j.name,11,-4,150);
    c.fillStyle='#87fff9';c.font='bold 12px system-ui';c.fillText(j.collected+'/'+j.gems.length+' Kristalle  ·  +1 Leben',11,14,147);
    c.restore();
  }
}

import type { GameEngine } from './engine';
import { TILE_SIZE as U } from './constants';
import { audio } from './audio';
import type { Field } from './journey';
import { put, turn } from './renderer/objects';
import { glow } from './renderer/vista';
import { glint } from './renderer/scenery';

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

const beams=new Map<string,HTMLCanvasElement>();
function softBeam(color:string){
  let cv=beams.get(color);
  if(cv)return cv;
  cv=document.createElement('canvas');cv.width=64;cv.height=128;
  const c=cv.getContext('2d')!,g=c.createLinearGradient(0,128,0,0),s=c.createLinearGradient(0,0,64,0);
  g.addColorStop(0,color+'b0');g.addColorStop(.4,color+'50');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(0,0,64,128);
  for(const [at,a] of [[0,'00'],[.3,'a0'],[.5,'ff'],[.7,'a0'],[1,'00']] as const)s.addColorStop(at,'#000000'+a);
  c.globalCompositeOperation='destination-in';c.fillStyle=s;c.fillRect(0,0,64,128);
  beams.set(color,cv);return cv;
}
// A column of light over a painted grate. The arrows climb or run inside it.
function drawField(c:Ctx,a:Field,t:number) {
  const color=hues[a.kind],w=a.width,h=a.height;
  // Soft on all sides: three beams that overlap.
  const beam=softBeam(color);
  for(let i=0,n=Math.max(1,Math.round(w/70));i<n;i++){
    const u=w/n,wide=u*1.9;
    c.globalAlpha=(a.kind==='float'?.3:.52)+.1*Math.sin(t*.05+i*2);
    c.drawImage(beam,(i+.5)*u-wide/2,-h*1.04,wide,h*1.04);
  }
  c.globalAlpha=1;
  for(let x=0;x<w-1;x+=40)put(c,'emitter',x,-9,Math.min(40,w-x),12);
  c.lineCap='round';c.lineJoin='round';
  for(let i=0;i<Math.floor(w/25);i++){
    const f=(t*.013+i*.382)%1,x=14+i*25;
    if(a.kind==='float'){
      c.globalAlpha=.9*Math.sin(f*Math.PI);const s=9+i%6*2;
      c.drawImage(glow(color),x+Math.sin(f*9+i)*6-s,-h*f-s,s*2,s*2);continue;
    }
    const mark=(px:number,py:number,side:boolean)=>{
      const path=()=>{c.beginPath();if(side){c.moveTo(px-5,py-8);c.lineTo(px+4,py);c.lineTo(px-5,py+8);}else{c.moveTo(px-7,py+4);c.lineTo(px,py-4);c.lineTo(px+7,py+4);}c.stroke();};
      c.lineWidth=6;c.strokeStyle=color+'50';path();c.lineWidth=2.8;c.strokeStyle='#ffffff';path();
    };
    if(a.kind==='lift')for(let k=0;k<3;k++){
      const u=(f+k/3)%1;c.globalAlpha=.85*Math.sin(u*Math.PI);mark(x,-14-(h-24)*u,false);
    }else{
      const u=t*.9%25/25;c.globalAlpha=.4+.5*Math.sin(u*Math.PI);mark(x+u*25-6,-26,true);
    }
  }
  c.globalAlpha=1;
}

function crystal(c:Ctx,x:number,y:number,t:number,s=1) {
  c.save();c.translate(x,y+Math.sin(t*.09)*2.6);
  c.globalCompositeOperation='lighter';c.globalAlpha=.4;c.drawImage(glow('#5ad8ff'),-26*s,-26*s,52*s,52*s);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  turn(c,'gem',0,0,Math.sin(t*.067)*.12,.72*s);
  glint(c,-6*s,-7*s,Math.max(0,Math.sin(t*.05))**6*7,'#ffffff');
  c.restore();
}

// The columns of light stand behind finds and figures, so nothing turns milky.
export function drawFields({camera:cam,renderer:r,level,inBonusRoom}:GameEngine) {
  if(inBonusRoom)return;
  for(const a of level.journey?.fields??[]){
    if(!cam.isVisible(a.x,a.y,a.width,a.height))continue;
    const p=cam.worldToScreen(a.x,a.y+a.height);
    r.ctx.save();r.ctx.translate(p.x,p.y);drawField(r.ctx,a,r.stillScenery?0:r.poseTime);r.ctx.restore();
  }
}

// World-space markers stay clear of the mobile controls and cost nothing
// off camera. No extra canvases, shadow blurs or per-frame textures.
export function drawJourney(engine:GameEngine) {
  const {camera:cam,renderer:r,level}=engine,j=level.journey;
  if(!j || engine.inBonusRoom || cam.x+cam.width<(j.start-3)*U || cam.x>(j.start+j.length+3)*U)return;
  const c=r.ctx,t=r.stillScenery?0:r.poseTime;
  for(const gem of j.gems){
    if(gem.taken || !cam.isVisible(gem.x-24,gem.y-24,48,48))continue;
    const p=cam.worldToScreen(gem.x,gem.y);
    crystal(c,p.x,p.y,t+gem.x);
  }
  const floor=(level.groundRow??level.height-2)*U;
  // Two small waymarks: the name of the course before it, the crystals after it.
  for(const [col,end] of [[j.start+1,false],[j.start+j.length-1,true]] as const){
    if(Math.abs(col*U-cam.x-cam.width/2)>cam.width/2+70)continue;
    const p=cam.worldToScreen(col*U+(j.checkpoints.some(cp=>cp.col===col)?-46:0),floor);
    c.save();c.translate(p.x,p.y);
    for(const [x,w,color] of [[-7.4,6.8,'#2a1230'],[-6.2,4.4,'#8a5632'],[-6.2,1.6,'#bd8653']] as const){c.fillStyle=color;c.fillRect(x,-44,w,44);}
    const wide=end?62:104;
    put(c,end?'post':'sign',-wide*.46,-62);
    c.translate(-4,-48);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#3b1f12';
    if(end){turn(c,'gem',-12,0,0,.42);c.font='800 12px system-ui';c.fillText(j.collected+'/'+j.gems.length,9,.6);}
    else{c.font='800 11px system-ui';c.fillText(j.name,0,.6,82);}
    c.restore();
  }
}

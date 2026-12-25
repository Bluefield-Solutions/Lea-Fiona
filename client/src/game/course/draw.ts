import type { GameEngine } from '../engine';
import { TILE_SIZE as U, type ThemeName } from '../constants';
import type { MovingPlatform } from '../entities/fx';
import { Kangaroo } from '../entities/enemies';
import { put, turn, size, skinAt } from '../renderer/objects';
import { worldGround, worldId } from '../renderer/worldArt';
import { jungleGround } from '../renderer/jungleArt';
import { LOOKS } from '../renderer/look';
import type { ObjectName } from '../renderer/objectTable';
import { depth } from './kit';
import { glow } from '../renderer/vista';
import { drawCreature } from '../renderer/creatures';
import { Barrel, Bloom, Bumper, Convoy, Crumble, Dark, Device, Flail, Flip, Ride, Stamp, Stream, Swap, Tide, Tube, Watcher, Wonder, wonderOf, type Line } from './devices';

type Ctx=CanvasRenderingContext2D;
const tau=Math.PI*2;
const live=(g:GameEngine)=>g.inBonusRoom?[]:(g.level.journey?.devices??[]) as Device[];
const seen=(g:GameEngine,d:Device)=>d.right>g.camera.x-80&&d.left<g.camera.x+g.camera.width+80;
const light=(c:Ctx,color:string,x:number,y:number,r:number,a:number)=>{
  c.globalCompositeOperation='lighter';c.globalAlpha=a;c.drawImage(glow(color),x-r,y-r,r*2,r*2);c.globalCompositeOperation='source-over';c.globalAlpha=1;
};
/** Everything the hero passes in front of. */
export function machinesBehind(g:GameEngine){
  const {camera:cam,renderer:r}=g,c=r.ctx,t=r.stillScenery?0:r.poseTime,clock=g.levelFrame-g.renderLag;
  c.save();c.imageSmoothingEnabled=true;
  for(const d of live(g)){
    if(!seen(g,d))continue;
    c.save();c.translate(-cam.x,-cam.y);
    if(d instanceof Swap)swap(c,d,t);
    else if(d instanceof Crumble)crumble(c,d,t);
    else if(d instanceof Bloom)bloom(c,d,t);
    else if(d instanceof Stream)stream(c,d,g,t);
    else if(d instanceof Flip)flip(c,d,g,t);
    else if(d instanceof Watcher)watcher(c,d,g,t);
    else if(d instanceof Wonder&&d.state==='waiting'){
      light(c,d.plan.tint,d.x,d.y,46,.55);
      turn(c,'relic',d.x,d.y+Math.sin(t*.06)*2.5);
    }
    else if(d instanceof Bumper){
      const k=d.hit?1+.28*Math.sin(d.hit/14*Math.PI):1+.02*Math.sin(t*.1+d.x);
      light(c,'#ff6ab8',d.x,d.y,40,.3+(d.hit?.4:0));turn(c,'bumper',d.x,d.y,0,k);
    }
    else if(d instanceof Flail){
      const [x,y]=d.at(clock),dx=x-d.x,dy=y-d.y,n=Math.max(2,Math.round(d.len/13));
      for(let i=1;i<n;i++)turn(c,'link',d.x+dx*i/n,d.y+dy*i/n);
      put(c,'ball',d.x-13,d.y-13,26,26);turn(c,'flail',x,y,clock*.03,1.02);
    }
    else if(d instanceof Stamp)stamp(c,d);
    else if(d instanceof Tube)tubeBack(c,d);
    c.restore();
  }
  c.restore();
}
function swap(c:Ctx,d:Swap,t:number){
  const warn=d.mode==='beat'&&d.left_<30&&d.left_%10<5;
  for(const q of d.cells){
    const x=q.c*U,y=q.r*U,on=q.g===d.phase,name:ObjectName=q.g?'moon':'sun';
    if(q.t<.98){
      c.globalAlpha=.5;c.lineWidth=2;c.setLineDash([5,4]);c.lineDashOffset=-t*.2;c.strokeStyle=q.g?'#a8c8ff':'#ffc0a0';
      c.beginPath();c.roundRect(x+3,y+3,26,26,6);c.stroke();c.setLineDash([]);
    }
    if(q.t>.03){
      const s=.55+.45*q.t;c.globalAlpha=Math.min(1,q.t*1.2);
      put(c,name,x+U/2-U/2*s,y+U/2-U/2*s,U*s,U*s);
    }
    if(on&&warn){c.globalAlpha=.55;c.fillStyle='#ffffff';c.beginPath();c.roundRect(x+1,y+1,30,30,6);c.fill();}
    c.globalAlpha=1;
  }
  for(const q of d.pads){
    const down=q.t>0?4:0;
    light(c,d.phase?'#6aa8ff':'#ff8a5a',q.x,q.y-8,36,.5);
    put(c,'base',q.x-size('base')[0]*.6,q.y-8,size('base')[0]*1.2,9);put(c,d.phase?'moon':'sun',q.x-19,q.y-13+down,38,13-down);
  }
}
const pieces:Record<Crumble['skin'],ObjectName>={ice:'floe',plank:'plank',cloud:'puff',rock:'slab'};
function crumble(c:Ctx,d:Crumble,t:number){
  const n=pieces[d.skin],[w,h]=size(n);
  for(const q of d.cells){
    let x=q.c*U+U/2,y=q.r*U,a=1,turned=0;
    if(q.t>0){const k=q.t/d.patience;x+=Math.sin(q.t*1.7)*2.4*k;y+=1.5*k;}
    else if(q.t<0){
      const fall=q.t+d.back;
      if(fall<34){y+=.34*fall*fall;turned=fall*.03*(q.c%2?1:-1);a=1-fall/34;}
      else if(q.t>-24)a=.5*(1+q.t/24);else continue;
    }
    c.globalAlpha=a;c.save();c.translate(x,y-2+h/2+(d.skin==='cloud'?Math.sin(t*.05+q.c)*1.2:0));if(turned)c.rotate(turned);put(c,n,-w/2,-h/2);c.restore();
  }
  c.globalAlpha=1;
}
const petals:Record<Bloom['skin'],[ObjectName,string]>={leaf:['bigleaf','#9aff5a'],shard:['shard','#c88aff'],star:['shard','#c88aff'],ice:['floe','#8ae8ff'],cloud:['puff','#ffffff']};
function bloom(c:Ctx,d:Bloom,t:number){
  const [n,color]=petals[d.skin],[w,h]=size(n);
  light(c,d.on?'#ffd86a':color,d.x,d.y,d.on?54:38+5*Math.sin(t*.08),d.on?.75:.55);
  put(c,d.on?'lanternOn':'lantern',d.x-15,d.y-21+Math.sin(t*.05)*2);
  for(let i=0;i<d.cells.length;){
    const q=d.cells[i];let k=1;
    while(d.cells[i+k]&&d.cells[i+k].g===q.g&&d.cells[i+k].r===q.r)k++;
    if(q.t>.02){
      const wide=k*U+14,s=q.t*(1+.35*Math.sin(Math.min(1,q.t)*Math.PI)),cx=q.c*U+k*U/2,y=q.r*U;
      // About to wilt: it trembles.
      const age=d.life?d.on-6-q.g*d.pace-d.life+46:0,shake=age>0?Math.sin(d.on*1.4)*1.8:0;
      if(d.lamp||d.skin==='star')light(c,color,cx,y+6,46,.34*q.t);
      c.globalAlpha=Math.min(1,q.t*1.4);
      if(d.skin==='ice'||d.skin==='cloud')for(let m=0;m<k;m++)put(c,n,q.c*U+m*U-2+shake,y-2+(1-s)*8,w,h*s);
      else put(c,n,cx-wide/2*s+shake,y-3+(1-s)*8,wide*s,h*1.15*s);
      c.globalAlpha=1;
    }
    i+=k;
  }
}
const airs={wind:'#ffffff',water:'#b8fff4',sand:'#ffe0a0',belt:'#ffffff'};
function stream(c:Ctx,d:Stream,g:GameEngine,t:number){
  const cam=g.camera,dir=Math.sign(d.push*d.force)||1,power=Math.abs(d.force);
  if(d.skin==='belt'){
    const y=g.floorY,x0=Math.max(d.left,cam.x-40),x1=Math.min(d.right,cam.x+cam.width+40);
    if(x1<=x0)return;
    c.fillStyle='#2a2440';c.beginPath();c.roundRect(d.left-4,y-1,d.right-d.left+8,13,6);c.fill();
    c.fillStyle='#4d4870';c.fillRect(d.left,y,d.right-d.left,3);
    c.strokeStyle='#ffd24a';c.lineWidth=2.6;c.lineCap='round';
    const run=((t*d.push)%26+26)%26;
    for(let x=d.left+run;x<d.right-6;x+=26){if(x<x0||x>x1)continue;c.beginPath();c.moveTo(x-3*dir,y+3.4);c.lineTo(x+3*dir,y+6.4);c.lineTo(x-3*dir,y+9.4);c.stroke();}
    for(const x of [d.left+3,d.right-3]){c.fillStyle='#d9a532';c.strokeStyle='#5a3410';c.lineWidth=1.6;c.beginPath();c.arc(x,y+6,5,0,7);c.fill();c.stroke();}
    return;
  }
  const x0=Math.max(d.left,cam.x-20),x1=Math.min(d.right,cam.x+cam.width+20),y0=Math.max(d.top,cam.y),y1=Math.min(d.bottom,cam.y+cam.height);
  if(x1<=x0||y1<=y0)return;
  c.lineCap='round';c.strokeStyle=airs[d.skin];
  const n=g.lowFx?10:20,wide=d.right-d.left;
  for(let i=0;i<n;i++){
    const u=((i*.381+dir*t*(.0045+.002*(i%3)))%1+1)%1,x=d.left+u*wide,y=d.top+((i*.618)%1)*(d.bottom-d.top)+Math.sin(t*.03+i)*7;
    if(x<x0||x>x1||y<y0||y>y1)continue;
    c.globalAlpha=(.16+.5*power)*Math.sin(u*Math.PI)**.5;
    if(d.skin==='water'){c.lineWidth=1.6;c.beginPath();c.arc(x,y,3+i%4,0,tau);c.stroke();c.beginPath();c.moveTo(x-dir*10,y);c.lineTo(x-dir*(22+26*power),y+2);c.stroke();continue;}
    c.lineWidth=d.skin==='sand'?1.6:2.6;
    const len=(26+34*(i%3)/2)*(.4+power);
    c.beginPath();c.moveTo(x-dir*len,y);c.quadraticCurveTo(x-dir*len*.4,y-5,x,y);
    if(i%4===0&&power>.5)c.arc(x,y-7,7,Math.PI/2,Math.PI/2-dir*4.2,dir>0);
    c.stroke();
  }
  c.globalAlpha=1;
}
function flip(c:Ctx,d:Flip,g:GameEngine,t:number){
  const top=2*d.axis-g.floorY,bottom=g.floorY;
  for(const [x,up] of [[d.left+6,true],[d.right-6,false]] as const){
    const w=30;
    const q=c.createLinearGradient(x-w,0,x+w,0);q.addColorStop(0,'#8a6aff00');q.addColorStop(.5,'#b8a4ff90');q.addColorStop(1,'#8a6aff00');
    c.fillStyle=q;c.fillRect(x-w,top,w*2,bottom-top);
    for(let i=0;i<4;i++){
      const u=((i/4+t*.006)%1),y=up?bottom-u*(bottom-top):top+u*(bottom-top);
      c.globalAlpha=Math.sin(u*Math.PI);c.save();c.translate(x,y);if(!up)c.scale(1,-1);put(c,'arrow',-12,-13,24,25.7);c.restore();
    }
    c.globalAlpha=1;
  }
  const n=g.lowFx?8:18;
  for(let i=0;i<n;i++){
    const u=(i*.618+t*.0028)%1,x=d.left+((i*.381)%1)*(d.right-d.left);
    if(!g.camera.isVisible(x-8,top,16,bottom-top))continue;
    light(c,'#b8a4ff',x,bottom-u*(bottom-top),7+i%4*2,.75*Math.sin(u*Math.PI));
  }
}
function watcher(c:Ctx,d:Watcher,g:GameEngine,t:number){
  const cam=g.camera,x=Math.max(d.left+70,Math.min(d.right-70,cam.x+cam.width*.62)),act=d.act,awake=act==='stare';
  const half=act==='sign'&&d.clock%10<5,s=1.5;
  light(c,awake?'#ff8a2a':'#5affa0',x,d.y,awake?150:90,awake?.8:.28);
  c.save();c.translate(x,d.y+(act==='sleep'?Math.sin(t*.04)*3:Math.sin(t*1.3)*1.4));c.scale(s,s);
  put(c,awake||half?'eye':'lid',-60,-38);c.restore();
  if(act==='sleep'){
    c.font='900 20px system-ui';c.textAlign='center';
    for(let i=0;i<3;i++){const u=(t*.007+i/3)%1;c.globalAlpha=Math.sin(u*Math.PI);c.fillStyle='#eafff0';c.strokeStyle='#143a34';c.lineWidth=4;
      c.save();c.translate(x+66+u*30,d.y-26-u*54);c.scale(.7+u*.7,.7+u*.7);c.strokeText('Z',0,0);c.fillText('Z',0,0);c.restore();}
    c.globalAlpha=1;
  }else if(act==='sign')put(c,'warn',x-20,d.y-92,40,38);
}
function stamp(c:Ctx,d:Stamp){
  const shake=d.act==='sign'?Math.sin(d.clock*1.9)*2.2:0,x=d.x+shake;
  for(let y=d.top-78;y<d.y;y+=13)turn(c,'link',d.x,y);
  // Where it will land.
  c.globalAlpha=d.act==='sign'?.5:.24;c.fillStyle='#12061c';c.beginPath();c.ellipse(d.x,d.floor-2,34,5,0,0,tau);c.fill();c.globalAlpha=1;
  put(c,'stamp',x-37,d.y-5,74,74);
}

/** Barrels swallow the hero, so they stand before the figure. */
export function machinesBefore(g:GameEngine){
  const {camera:cam,renderer:r,player:p}=g,c=r.ctx,t=r.stillScenery?0:r.poseTime;
  c.save();c.imageSmoothingEnabled=true;c.translate(-cam.x,-cam.y);
  for(const d of live(g)){
    if(!seen(g,d))continue;
    if(d instanceof Barrel){
      const kick=d.pop/16,k=1.3+(d.inside?.05*Math.sin(d.inside*.7):0)+.2*Math.sin(kick*Math.PI);
      if(d.inside)light(c,'#ffc84a',d.x,d.y,64,.6);
      turn(c,'barrel',d.x-Math.cos(d.angle)*kick*9,d.y-Math.sin(d.angle)*kick*9,d.angle+Math.PI/2,k);
    }else if(d instanceof Tide)tide(c,d,g,t);
    else if(d instanceof Tube)tubeFront(c,d,g,t);
    else if(d instanceof Wonder&&d.state==='on'){
      for(const b of d.bits)r.drawCoin(b.x-11,b.y-11,22,t+b.t);
    }
  }
  c.restore();
}
function tide(c:Ctx,d:Tide,g:GameEngine,t:number){
  const cam=g.camera,x0=Math.max(d.left,cam.x-8),x1=Math.min(d.right,cam.x+cam.width+8),y=d.y,low=g.floorY+(d.kind==='lava'?0:3*U);
  if(x1<=x0||y>low-2)return;
  const wave=(x:number)=>y+2.6*Math.sin(x*.035+t*.07)+1.4*Math.sin(x*.083-t*.11),hot=d.kind==='lava';
  c.beginPath();for(let x=x0;x<=x1;x+=8)c.lineTo(x,wave(x));c.lineTo(x1,wave(x1));c.lineTo(x1,low);c.lineTo(x0,low);c.closePath();
  const q=c.createLinearGradient(0,y,0,Math.min(low,y+260));
  for(const [at,color] of hot?[[0,'#fff08a'],[.05,'#ffb02a'],[.25,'#f2561c'],[1,'#8a1420']] as const:[[0,'#b8fff4d0'],[.06,'#4ad8e8a0'],[.5,'#1a90c8a8'],[1,'#0c4a90c0']] as const)q.addColorStop(at,color);
  c.fillStyle=q;c.fill();
  c.strokeStyle=hot?'#fffbd0':'#ffffff';c.lineWidth=2.6;c.beginPath();for(let x=x0;x<=x1;x+=8)c.lineTo(x,wave(x));c.stroke();
  for(let i=0;i<14;i++){
    const u=(i*.618+t*.006)%1,x=d.left+((i*.381)%1)*(d.right-d.left),v=low-u*(low-y);
    if(x<x0||x>x1||v<y+8)continue;
    c.globalAlpha=.5*Math.sin(u*Math.PI);c.strokeStyle=hot?'#fff0a0':'#eaffff';c.lineWidth=1.4;c.beginPath();c.arc(x,v,2+i%4*1.4,0,tau);c.stroke();
  }
  c.globalAlpha=1;
  if(hot)for(let x=Math.floor(x0/90)*90;x<x1;x+=90)if(x>x0-40)light(c,'#ff7a2a',x,y,70,.42+.1*Math.sin(t*.06+x));
}

/** Shadow play, first half: a white screen with a sun, behind everything. */
export function shadowSky(g:GameEngine){
  const d=wonderOf(g);if(!d?.plan.shadow)return;
  const c=g.renderer.ctx;c.save();c.globalAlpha=d.glow;c.fillStyle='#fff';c.fillRect(0,0,g.renderer.viewportW,g.renderer.viewportH);c.restore();
}
/** Second half: what is not white turns black, then the sunset is laid over. */
function shadowPlay(g:GameEngine,d:Wonder){
  const r=g.renderer,c=r.ctx,w=r.viewportW,h=r.viewportH,k=d.glow,v=Math.round(255*(1-.86*k)),t=r.poseTime;
  c.save();
  // Without colours first, otherwise red rock would keep glowing.
  c.globalCompositeOperation='saturation';c.globalAlpha=k;c.fillStyle='#808080';c.fillRect(0,0,w,h);c.globalAlpha=1;
  c.globalCompositeOperation='color-burn';c.fillStyle=`rgb(${v},${v},${v})`;c.fillRect(0,0,w,h);
  c.globalCompositeOperation='multiply';c.globalAlpha=k;
  const f=c.createLinearGradient(0,0,0,h);f.addColorStop(0,'#6a2f9c');f.addColorStop(.42,d.plan.tint);f.addColorStop(.74,'#ffe08a');f.addColorStop(1,'#ff9a5a');c.fillStyle=f;c.fillRect(0,0,w,h);
  c.globalCompositeOperation='lighter';c.globalAlpha=k*.5;
  const sun=c.createRadialGradient(w*.62,h*.5,h*.1,w*.62,h*.5,h*.52);sun.addColorStop(0,'#fff0b0');sun.addColorStop(.32,'#ffc86a99');sun.addColorStop(1,'#ff8a4a00');c.fillStyle=sun;
  // The sun stays behind the shapes.
  c.globalCompositeOperation='color-dodge';c.fillRect(0,0,w,h);
  c.restore();
  c.save();c.globalAlpha=k;c.translate(-g.camera.x,-g.camera.y);
  for(const b of d.bits)r.drawCoin(b.x-11,b.y-11,22,t+b.t);
  c.restore();
}
/** Darkness and the colour of the wonder lie over the whole picture. */
export function machinesOver(g:GameEngine){
  const {camera:cam,renderer:r,player:p}=g,c=r.ctx;
  let night=0,tint='10,8,34';
  const lights=[{x:p.x+p.width/2-cam.x,y:p.y+p.height*.45-cam.y,r:190}];
  for(const d of live(g)){
    if(!seen(g,d))continue;
    if(d instanceof Dark&&d.level>.02){night=Math.max(night,d.level*d.depth);tint=d.tint;}
    if(d instanceof Bloom&&(d.lamp||d.skin==='star')){
      lights.push({x:d.x-cam.x,y:d.y-cam.y,r:d.on?170:80});
      for(const q of d.cells)if(q.t>.3)lights.push({x:q.c*U+16-cam.x,y:q.r*U-cam.y,r:74*q.t});
    }
    if(d instanceof Wonder){
      const w=d.glow;
      if(!w)continue;
      if(d.plan.shadow){shadowPlay(g,d);continue;}
      if(d.plan.night){night=Math.max(night,.5*w);for(const b of d.bits.slice(-16))lights.push({x:b.x-cam.x,y:b.y-cam.y,r:58});}
      c.save();c.globalCompositeOperation='screen';c.globalAlpha=.17*w;c.fillStyle=d.plan.tint;c.fillRect(0,0,r.viewportW,r.viewportH);
      for(let i=0;i<(g.lowFx?8:20);i++){
        const u=(i*.618+r.poseTime*.004)%1;
        light(c,d.plan.tint,((i*.381+Math.sin(r.poseTime*.01+i)*.03)%1)*r.viewportW,r.viewportH*(1.05-u*1.1),9+i%5*4,w*.8*Math.sin(u*Math.PI));
      }
      c.restore();
    }
  }
  if(night>.02){
    for(const gem of g.level.journey!.gems)if(!gem.taken&&cam.isVisible(gem.x-40,gem.y-40,80,80))lights.push({x:gem.x-cam.x,y:gem.y-cam.y,r:60});
    r.drawDynamicLighting(lights,night,tint);
  }
  return night>.02;
}

/** Is this column part of a basin with its own sea? */
export const basin=(g:GameEngine,col:number)=>live(g).some(d=>d instanceof Tide&&d.kind==='water'&&col*U>=d.left&&col*U<d.right);

// ---- Rock -----------------------------------------------------------------
const rocks=new Map<string,HTMLCanvasElement>();
function rock(theme:ThemeName,w:number,h:number,hang:boolean,seed:number){
  const key=[theme,w,h,hang,seed].join();
  const old=rocks.get(key);
  if(old)return old;
  const jungle=theme==='jungle',img=jungle?jungleGround:worldGround(theme);
  if(!img||!img.width)return;
  const iw=img.width,ih=img.height;
  const row=jungle?ih:ih/6,top=jungle?0:worldId(theme)%6*row+6,rowH=jungle?Math.min(ih,iw/13*3.25):row-12;
  const S=2,pad=6,W=w*U+2*pad,H=h*U+pad,cv=document.createElement('canvas');
  cv.width=W*S;cv.height=H*S;
  const c=cv.getContext('2d')!;c.scale(S,S);
  if(hang){c.translate(0,H);c.scale(1,-1);}
  // Uneven edges, a little wider at the foot.
  const edge=(y:number,s:number)=>1.6*Math.sin(y*.11+s*2+seed)+1.1*Math.sin(y*.27+s+seed*3);
  const outline=()=>{c.beginPath();c.moveTo(pad+7,pad-4);c.lineTo(W-pad-7,pad-4);
    c.quadraticCurveTo(W-pad+1,pad-4,W-pad+1,pad+5);
    for(let y=pad+10;y<=H;y+=6)c.lineTo(W-pad-1+edge(y,1),y);c.lineTo(W-pad,H);c.lineTo(pad,H);
    for(let y=H;y>=pad+10;y-=6)c.lineTo(pad+1+edge(y,2),y);c.quadraticCurveTo(pad-1,pad-4,pad+7,pad-4);c.closePath();};
  c.save();outline();c.clip();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  // The painted bank of this world: its crown once, its rock again and again.
  const k=(jungle?416:512)/iw,tall=104,n=Math.ceil(W/300),part=W/n,sw=part/k,sx=(seed*137)%Math.max(1,iw-sw);
  // Wide pieces repeat the picture, every second time as its mirror image.
  const across=(v:number,from:number,y:number,high:number,rows:number)=>{
    for(let i=0;i<n;i++){
      c.save();c.translate(i*part+(i%2?part:0),0);if(i%2)c.scale(-1,1);
      c.drawImage(img,(sx+from)%Math.max(1,iw-sw),v,sw,rows,0,y,part+(n>1?.6:0),high);c.restore();
    }
  };
  const crown=46,body=34;
  for(let y=pad-4+crown,i=0;y<H;y+=body,i++){
    c.save();c.translate(0,y+(i%2?body:0));if(i%2)c.scale(1,-1);
    across(top+rowH*crown/tall,(i>>1)*61,-.4,body+.8,rowH*body/tall);c.restore();
  }
  across(top,0,pad-5,crown+1,rowH*crown/tall);
  // Rounded: light from the upper left, deep shade on the far side.
  const round=c.createLinearGradient(0,0,W,0);
  for(const [at,color] of [[0,'#10082480'],[.09,'#ffffff30'],[.3,'#ffffff10'],[.62,'#10082418'],[1,'#100824a8']] as const)round.addColorStop(at,color);
  c.globalCompositeOperation='source-atop';c.fillStyle=round;c.fillRect(0,pad+12,W,H);
  const deep=c.createLinearGradient(0,0,0,H);deep.addColorStop(0,'#10082400');deep.addColorStop(1,hang?'#10082400':'#10082458');c.fillStyle=deep;c.fillRect(0,0,W,H);
  c.restore();
  outline();c.lineWidth=2.4;c.strokeStyle=LOOKS[theme].line;c.stroke();
  if(rocks.size>60)rocks.clear();
  rocks.set(key,cv);return cv;
}
export function walls(g:GameEngine){
  const cam=g.camera,c=g.renderer.ctx;
  if(g.inBonusRoom)return;
  for(const q of g.level.journey?.walls??[]){
    const x=q.c*U,y=q.r*U;
    if(!cam.isVisible(x-8,y-8,q.w*U+16,q.h*U+16))continue;
    const cv=rock(skinAt(g,q.c),q.w,q.h,!!q.hang,q.c%5);
    if(!cv)continue;
    c.imageSmoothingEnabled=true;c.drawImage(cv,x-6-cam.x,y-(q.hang?0:6)-cam.y,cv.width/2,cv.height/2);
  }
}

// ---- Rides ----------------------------------------------------------------
let roo:Kangaroo|undefined;
export function machineRide(g:GameEngine,e:MovingPlatform,x:number,y:number):boolean{
  if(!(e instanceof Ride||e instanceof Convoy))return false;
  const c=g.renderer.ctx,t=g.renderer.poseTime,w=e.width;
  c.save();c.imageSmoothingEnabled=true;
  if(e instanceof Convoy){
    // Comes out of the haze and leaves into it.
    const span=e.to-e.from,u=(e.x-e.from)/span;
    c.globalAlpha=Math.min(1,u*7,(1-u)*7)*.94+.06;
  }else{
    const wait=!e.going&&!e.done;
    if(wait)light(c,'#ffd86a',x+w/2,y-10,60+4*Math.sin(t*.08),.4);
    if(e.lines[0].bare)rails(g,e);else if(e.skin==='cart')track(g,e);
  }
  const lean=e instanceof Ride&&(e.looping||e.sinking)?e.tilt:e instanceof Ride&&e.going?Math.max(-.14,Math.min(.14,e.deltaY*.045)):0;
  c.translate(x+w/2,y);if(lean)c.rotate(lean);
  const wide=(n:ObjectName,k:number,up:number)=>{const [a,b]=size(n),s=w*k/a;put(c,n,-w*k/2,-up*s,w*k,b*s);};
  switch(e.skin){
    case 'cart':wide('cart',1.06,3);break;
    case 'wagon':wide('wagon',1.05,3);break;
    case 'cuddle':cuddleCar(c,w,e instanceof Ride?e.at:0,t);break;
    case 'log':wide('log',1.04,3.4);break;
    case 'comet':light(c,'#8ad0ff',0,14,84,.6);wide('comet',1.16,4);break;
    case 'sled':wide('sled',1.1,3);break;
    case 'balloon':{const [a,b]=size('balloon');put(c,'balloon',-w*1.04/2,-98*w*1.04/a,w*1.04,b*w*1.04/a);break;}
    case 'gondola':gondola(c,e as Ride,w);break;
    case 'shell':wide('surf',1.08,4);break;
    case 'roo':{
      roo??=new Kangaroo(0,0);
      const air=e instanceof Ride&&e.going&&e.y<e.way[0][1]-6;
      roo.onGround=!air;roo.velX=1;roo.velY=e.deltaY;roo.direction=1;roo.frame=air?3:0;
      const m=g.renderer.enemyPose,active=m.active;m.active=false;
      c.save();c.scale(1.9,1.9);drawCreature(g.renderer,roo,-roo.width/2,4);c.restore();m.active=active;
      const [,h]=size('pad');put(c,'pad',-w/2,-h*.4,w,h*1.3);break;
    }
    default:put(c,'puff',-w/2,-4,w,34);
  }
  c.restore();
  return true;
}
function track(g:GameEngine,e:Ride){
  const c=g.renderer.ctx,cam=g.camera;
  c.save();c.translate(-cam.x+e.width/2,-cam.y+e.width*.45);
  for(const [dy,color,w] of [[0,'#2a1230',7],[-1,'#b8c2e0',3.4]] as const){
    c.strokeStyle=color;c.lineWidth=w;c.lineJoin='round';c.beginPath();for(const [x,y] of e.way)c.lineTo(x,y+dy);c.stroke();
  }
  c.strokeStyle='#8a4f28';c.lineWidth=5;
  for(let s=0;s<e.total;s+=34){const [x,y]=e.spot(s);if(cam.isVisible(x+e.width/2-20,y-40,60,160)){c.beginPath();c.moveTo(x,y+4);c.lineTo(x,y+15);c.stroke();}}
  c.restore();
}

// Rails of a line in pieces: points of the rail with the direction away from it.
type Post=[x:number,y:number,nx:number,ny:number];
const laid=new WeakMap<Line,Post[][]>();
function pieces_(e:Ride,q:Line){
  const old=laid.get(q);if(old)return old;
  const out:Post[][]=[],H=e.width*(depth[e.skin]??.4);let run:Post[]=[];
  const stop=()=>{if(run.length>1)out.push(run);run=[];};
  for(let i=0;i<q.way.length;i++){
    const loop=q.loops!.find(l=>i>l.from&&i<=l.to),[x,y]=q.way[i];
    if(loop){
      const f=(i-loop.from)/(loop.to-loop.from),a=f*tau;
      run.push([loop.x+loop.drift*f+loop.r*Math.sin(a),loop.y+loop.r*Math.cos(a),-Math.sin(a),-Math.cos(a)]);
    }else run.push([x+e.width/2,y+H,0,-1]);
    if(q.bare!.has(i))stop();
  }
  stop();laid.set(q,out);return out;
}
/** Posts and sleepers of a line: outline, wood, sleeper. */
const timber:Partial<Record<Ride['skin'],[string,string,string]>>={cuddle:['#8d5c93','#f6d3ea','#b79be6']};
const metal:Partial<Record<Ride['skin'],[string,string,string]>>={cuddle:['#7b4a80','#ff9fcb','#fff0f8'],log:['#2a1230','#8a5632','#c98f58'],gondola:['#1d1430','#1d1430','#8f9cc4'],comet:['#1a1050','#5a78ff','#c8f0ff']};
function rails(g:GameEngine,e:Ride){
  const c=g.renderer.ctx,cam=g.camera,cable=e.skin==='gondola',[ink,dark,light_]=metal[e.skin]??['#2a1230','#7f8ab4','#dfe6ff'],[rim,wood,sleeper]=timber[e.skin]??['#24122c','#74482e','#8a4f28'];
  const x0=cam.x-90,x1=cam.x+cam.width+90;
  c.save();c.translate(-cam.x,-cam.y);c.lineJoin='round';c.lineCap='round';
  e.lines.forEach((q,n)=>{
    const parts=pieces_(e,q);
    // Trestles stand in the depth, behind the rails.
    if(!cable)for(const run of parts)for(let i=1;i<run.length;i+=4){
      const [x,y,,ny]=run[i];
      if(x<x0||x>x1||ny>-.98)continue;
      const foot=g.floorY+70;if(foot<y+14)continue;
      c.globalAlpha=n?.5:.8;
      for(const [w,color] of [[7,rim],[3.6,wood]] as const){
        c.lineWidth=w;c.strokeStyle=color;c.beginPath();c.moveTo(x-5,y+6);c.lineTo(x-15,foot);c.moveTo(x+5,y+6);c.lineTo(x+15,foot);
        for(let v=y+34;v<foot-20;v+=48){const s=5+10*(v-y)/(foot-y);c.moveTo(x-s,v);c.lineTo(x+s,v+13);}
        c.stroke();
      }
      c.globalAlpha=1;
    }
    for(const run of parts){
      if(run[run.length-1][0]<x0||run[0][0]>x1)continue;
      const trace=(off:number)=>{c.beginPath();run.forEach(([x,y,nx,ny],i)=>i?c.lineTo(x+nx*off,y+ny*off):c.moveTo(x+nx*off,y+ny*off));};
      if(cable){for(const [w,color] of [[5,ink],[2,light_]] as const){c.lineWidth=w;c.strokeStyle=color;trace(0);c.stroke();}continue;}
      // Sleepers at even distances, whatever the shape.
      let left=8;
      for(const [w,color] of [[8,ink],[5,sleeper]] as const){
        c.lineWidth=w;c.strokeStyle=color;c.beginPath();left=8;
        for(let i=1;i<run.length;i++){
          const [ax,ay,anx,any]=run[i-1],[bx,by,bnx,bny]=run[i],d=Math.hypot(bx-ax,by-ay);
          for(;left<d;left+=26){const u=left/d,x=ax+(bx-ax)*u,y=ay+(by-ay)*u,nx=anx+(bnx-anx)*u,ny=any+(bny-any)*u;
            if(x<x0||x>x1)continue;c.moveTo(x-nx*3,y-ny*3);c.lineTo(x-nx*11,y-ny*11);}
          left-=d;
        }
        c.stroke();
      }
      for(const [off,w,color] of [[0,7.4,ink],[0,4.4,dark],[1,1.6,light_]] as const){c.lineWidth=w;c.strokeStyle=color;trace(off);c.stroke();}
      // Bent ends show where the rail is broken.
      for(const [end,dir] of [[run[0],-1],[run[run.length-1],1]] as const){
        if(run===parts[0]&&dir<0||run===parts[parts.length-1]&&dir>0&&!e.drop)continue;
        c.strokeStyle=ink;c.lineWidth=7;c.beginPath();c.moveTo(end[0],end[1]);c.quadraticCurveTo(end[0]+dir*9,end[1]+1,end[0]+dir*14,end[1]+10);c.stroke();
        c.strokeStyle=dark;c.lineWidth=3.6;c.stroke();
      }
    }
    for(const l of q.loops!){
      if(l.x+l.r<x0||l.x-l.r>x1)continue;
      // Struts hold the ring.
      for(const s of [-1,1])for(const [w,color] of [[9,rim],[5,wood]] as const){
        const x=l.x+l.drift*(.5-s*.25)+s*(l.r+4);
        c.globalAlpha=.85;c.lineWidth=w;c.strokeStyle=color;c.beginPath();c.moveTo(x,l.y);c.lineTo(x+s*30,g.floorY+70);c.stroke();c.globalAlpha=1;
      }
    }
  });
  if(cable)for(const i of [0,e.way.length-1]){
    // Stations: a post with a wheel over which the rope runs.
    const [x,y]=pieces_(e,e.lines[0])[0][i];
    for(const [w,color] of [[10,'#24122c'],[6,'#8794c4']] as const){c.lineWidth=w;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(x,g.floorY);c.stroke();}
    turn(c,'wheel',x,y,e.at*.02,24/Math.max(...size('wheel'))*1.2);
  }
  if(e.lamp&&e.at<=e.fork+200){
    const {x,y}=e.lamp,on=e.line===1,t=g.renderer.stillScenery?0:g.renderer.poseTime;
    for(const [w,color] of [[6,'#24122c'],[3,'#8794c4']] as const){c.lineWidth=w;c.strokeStyle=color;c.beginPath();c.moveTo(x,y-96);c.lineTo(x,y-14);c.stroke();}
    light(c,on?'#7dff8a':'#ffd86a',x,y,on?46:34+5*Math.sin(t*.1),.7);
    put(c,on?'lanternOn':'lantern',x-15,y-17);
  }
  c.restore();
}
/** The car of the plush world: a stuffed cushion with a bear in front, seams and button wheels. */
function cuddleCar(c:Ctx,w:number,at:number,t:number){
  const L=-w/2-5,R=w/2+5,ink='#7b4a80',H=30;
  c.lineJoin=c.lineCap='round';
  const soft=(x:number,y:number,r:number,a:string,b:string)=>{const q=c.createRadialGradient(x-r*.35,y-r*.45,r*.1,x,y,r*1.1);q.addColorStop(0,a);q.addColorStop(1,b);return q;};
  const ball=(x:number,y:number,r:number,a:string,b:string)=>{c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=soft(x,y,r,a,b);c.fill();c.lineWidth=2;c.strokeStyle=ink;c.stroke();};
  // Buttons for wheels, sewn on with a cross.
  for(const x of [-w*.32,0,w*.32]){
    ball(x,H+7,9.5,'#fff6c9','#f3b84c');
    c.save();c.translate(x,H+7);c.rotate(at/9.5);c.lineWidth=1.6;c.strokeStyle='#b9782a';c.beginPath();c.arc(0,0,6.4,0,tau);c.stroke();
    c.strokeStyle='#d8579a';c.lineWidth=2;c.beginPath();c.moveTo(-2.6,-2.6);c.lineTo(2.6,2.6);c.moveTo(2.6,-2.6);c.lineTo(-2.6,2.6);c.stroke();c.restore();
  }
  // The body: plump patches side by side, each of another cloth.
  const hull=()=>{c.beginPath();c.moveTo(L+6,-1);c.lineTo(R-6,-1);c.bezierCurveTo(R+5,2,R+4,H-2,R-14,H+3);c.quadraticCurveTo(0,H+8,L+14,H+3);c.bezierCurveTo(L-4,H-2,L-5,2,L+6,-1);c.closePath();};
  c.save();hull();c.clip();
  const cloth:[string,string][]=[['#ffc3dd','#f47fb2'],['#cfe4ff','#8fb4f2'],['#fff0c2','#f7c765'],['#dccbff','#a98be8']],n=4,s=(R-L)/n;
  cloth.forEach(([a,b],i)=>{
    const x=L+i*s,q=c.createLinearGradient(0,-2,0,H+6);q.addColorStop(0,a);q.addColorStop(1,b);c.fillStyle=q;c.fillRect(x,-3,s+1,H+14);
    c.fillStyle='#ffffff5e';
    if(i%2)for(let v=0;v<3;v++)c.fillRect(x+4+v*s/3,-3,s/7,H+14);
    else for(let v=0;v<7;v++){c.beginPath();c.arc(x+6+v*17%(s-6),6+v*11%H,2.5,0,tau);c.fill();}
  });
  // Light from above, shade below: stuffed, not flat.
  const q=c.createLinearGradient(0,-2,0,H+8);q.addColorStop(0,'#ffffff9c');q.addColorStop(.3,'#ffffff00');q.addColorStop(.7,'#6b2f7000');q.addColorStop(1,'#6b2f7070');c.fillStyle=q;c.fillRect(L-8,-3,R-L+16,H+14);
  c.setLineDash([5,4]);c.lineWidth=1.8;c.strokeStyle='#ffffffe0';
  for(let i=1;i<n;i++){c.beginPath();c.moveTo(L+i*s-3,0);c.lineTo(L+i*s-3,H+6);c.moveTo(L+i*s+3,0);c.lineTo(L+i*s+3,H+6);c.stroke();}
  c.setLineDash([]);c.restore();
  hull();c.lineWidth=2.6;c.strokeStyle=ink;c.stroke();
  // A furry rim to stand on.
  c.beginPath();c.moveTo(L,3);
  for(let x=L,i=0;x<R;x+=8,i++)c.quadraticCurveTo(x+4,-9-(i%2)*1.5,x+8,-2);
  c.lineTo(R,5);for(let x=R,i=0;x>L;x-=8,i++)c.quadraticCurveTo(x-4,11+(i%2)*1.5,x-8,4);
  c.closePath();const f=c.createLinearGradient(0,-8,0,10);f.addColorStop(0,'#ffffff');f.addColorStop(1,'#f8c9e2');c.fillStyle=f;c.fill();c.lineWidth=2;c.strokeStyle=ink;c.stroke();
  // The bear looks out in front and nods with the ride.
  c.save();c.translate(R+6,13);c.rotate(.06*Math.sin(at*.06+t*.03));
  for(const x of [-11,9]){ball(x,-15,6.5,'#ffd9b0','#cf8b54');ball(x,-15,3,'#ffd3e4','#f39abf');}
  ball(0,0,17,'#ffe0bb','#d6935c');ball(5,6,8,'#fff6e6','#f3d3a8');
  c.fillStyle='#3b1b3c';for(const x of [-3,11]){c.beginPath();c.ellipse(x,-4,2.2,2.9,0,0,tau);c.fill();}
  c.fillStyle='#fff';for(const x of [-2.3,11.7]){c.beginPath();c.arc(x,-5.1,.9,0,tau);c.fill();}
  c.fillStyle='#7a3b4e';c.beginPath();c.ellipse(6,3,3.2,2.2,0,0,tau);c.fill();
  c.lineWidth=1.6;c.strokeStyle='#7a3b4e';c.beginPath();c.moveTo(6,5);c.lineTo(6,8);c.moveTo(2,8);c.quadraticCurveTo(6,12,10,8);c.stroke();
  c.restore();
}
function gondola(c:Ctx,e:Ride,w:number){
  const up=w*.62,sway=e.going?Math.sin(e.going*.05)*.02:0;
  c.save();c.translate(0,-up);c.rotate(sway);c.translate(0,up);c.lineJoin='round';c.lineCap='round';
  for(const [lw,color] of [[7,'#2a1230'],[3.4,'#aab4d8']] as const){
    c.lineWidth=lw;c.strokeStyle=color;c.beginPath();c.moveTo(-w*.47,4);c.lineTo(-w*.4,-up+20);c.lineTo(0,-up);c.lineTo(w*.4,-up+20);c.lineTo(w*.47,4);c.stroke();
  }
  // The tub with a rail to hold on to.
  const q=c.createLinearGradient(0,-2,0,30);q.addColorStop(0,'#ff7a5e');q.addColorStop(.55,'#d8394a');q.addColorStop(1,'#8c1c3a');
  c.fillStyle=q;c.strokeStyle='#2a1230';c.lineWidth=2.6;c.beginPath();c.moveTo(-w/2-3,-3);c.lineTo(w/2+3,-3);c.quadraticCurveTo(w/2,26,w*.36,30);c.lineTo(-w*.36,30);c.quadraticCurveTo(-w/2,26,-w/2-3,-3);c.closePath();c.fill();c.stroke();
  c.strokeStyle='#ffd34a';c.lineWidth=3;c.beginPath();c.moveTo(-w*.45,9);c.lineTo(w*.45,9);c.stroke();
  c.strokeStyle='#ffffff66';c.lineWidth=2;c.beginPath();c.moveTo(-w*.44,2.4);c.lineTo(w*.4,2.4);c.stroke();
  c.fillStyle='#2a1230';c.beginPath();c.arc(-8,-up-1,6,0,tau);c.arc(8,-up-1,6,0,tau);c.fill();
  c.fillStyle='#ffd34a';c.beginPath();c.arc(-8,-up-1,3.4,0,tau);c.arc(8,-up-1,3.4,0,tau);c.fill();
  c.restore();
}
// ---- Tubes ------------------------------------------------------------------
const wide_=66;
function glass(c:Ctx,d:Tube){c.beginPath();d.way.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));}
function tubeBack(c:Ctx,d:Tube){
  c.lineJoin='round';c.lineCap='butt';
  // Clear glass: the world shines through, the far wall is a little darker.
  glass(c,d);c.strokeStyle='#0f1d42';c.lineWidth=wide_+5;c.globalAlpha=.62;c.stroke();
  c.strokeStyle='#9fe4ff';c.lineWidth=wide_;c.globalAlpha=.5;c.stroke();
  c.strokeStyle='#1c4f8c';c.lineWidth=wide_-7;c.globalAlpha=.42;c.stroke();
  c.strokeStyle='#d8f8ff';c.lineWidth=wide_*.4;c.globalAlpha=.16;c.stroke();c.globalAlpha=1;
}
function tubeFront(c:Ctx,d:Tube,g:GameEngine,t:number){
  c.save();c.lineJoin='round';
  // Light lies along the upper side of the glass, shade along the lower one.
  const side=(off:number)=>{c.beginPath();d.way.forEach(([x,y],i)=>{const [a,b]=[d.way[Math.max(0,i-1)],d.way[Math.min(d.way.length-1,i+1)]],n=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    const px=x+(b[1]-a[1])/n*off,py=y-(b[0]-a[0])/n*off;if(i)c.lineTo(px,py);else c.moveTo(px,py);});};
  c.lineCap='round';
  for(const [off,w,color] of [[-25,9,'#0d1c4450'],[-29,3,'#e6fbff70'],[20,9,'#ffffff38'],[22,3.4,'#ffffffc8'],[30,2,'#ffffff90']] as const){side(off);c.lineWidth=w;c.strokeStyle=color;c.stroke();}
  // Golden sleeves every few steps, bigger at both ends.
  const n=Math.max(2,Math.round(d.total/170));
  for(let i=0;i<=n;i++){
    const [x,y,a]=d.spot(d.total*i/n),end=i===0||i===n;
    if(!g.camera.isVisible(x-50,y-50,100,100))continue;
    c.save();c.translate(x,y);c.rotate(a);const w=end?13:8,h=wide_+(end?14:8),k=end&&d.pulse?1+.12*Math.sin(d.pulse/12*Math.PI):1;c.scale(k,k);
    const q=c.createLinearGradient(0,-h/2,0,h/2);q.addColorStop(0,'#fff0a0');q.addColorStop(.3,'#ffcf3f');q.addColorStop(.75,'#d9831a');q.addColorStop(1,'#8c4a10');
    c.fillStyle=q;c.strokeStyle='#4a1f0c';c.lineWidth=2;
    // Only the front half of a ring lies over the hero at the mouth.
    c.beginPath();c.roundRect(-w/2,-h/2,w,h,4);c.fill();c.stroke();c.restore();
  }
  // Chevrons show the way in.
  const [x,y,a]=d.spot(0);
  c.translate(x,y);c.rotate(a);c.strokeStyle='#fff6d0';c.lineWidth=4;
  for(let i=0;i<2;i++){const u=(t*.02+i*.5)%1;c.globalAlpha=Math.sin(u*Math.PI)*.8;c.beginPath();c.moveTo(-46+u*22,-9);c.lineTo(-37+u*22,0);c.lineTo(-46+u*22,9);c.stroke();}
  c.restore();
}

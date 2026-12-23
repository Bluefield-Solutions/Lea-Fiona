// The stage of a concert: spotlights, bars of light, the friends as audience,
// drums, grumblers and the notes. Everything moves on the beat of the song.
import type { GameEngine } from '../engine';
import { TILE_SIZE as U } from '../constants';
import { critter, critters } from '../critters';
import { getFriends } from '../storage';
import { ground, hueOf, perBeat, lead, type Gig, type Thing } from '../concert';

type C=CanvasRenderingContext2D;
const tau=Math.PI*2, stand=46;
const lights=['#ff5fa2','#ffd23e','#58d7ff','#9b7bff','#7dea7a'];
/** 1 exactly on the beat, then fading. */
const pulse=(b:number)=>(1-(b-Math.floor(b)))**2.4;
const oval=(c:C,x:number,y:number,w:number,h:number,f:string)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill();};

/** The beat that is shown, smooth between two ticks. */
export const shownBeat=(g:GameEngine,q:Gig)=>q.show.b-(q.show.mode==='run'||q.show.mode==='bubble'?g.renderLag*(q.show.song.bpm*q.speed)/3600:0);

/** Behind the ground. */
export function stageBack(g:GameEngine){
  const q=g.gig;if(!q)return;
  const c=g.renderer.ctx,w=g.camera.width,h=g.camera.height,b=shownBeat(g,q),still=g.renderer.stillScenery;
  const p=still?.35:pulse(b),drive=b>=q.show.end*.6?1:.6,floor=ground*U-g.camera.y;
  c.save();
  const dusk=c.createLinearGradient(0,0,0,h);dusk.addColorStop(0,'#12062ac0');dusk.addColorStop(.75,'#2a0b4a78');c.fillStyle=dusk;c.fillRect(0,0,w,h);
  // Bars of light: every bar follows its own rhythm.
  const wide=46,off=((g.camera.x*.12)%wide+wide)%wide,first=Math.floor(g.camera.x*.12/wide);
  for(let i=0;i*wide-off<w;i++){
    const n=first+i,k=still?.5:.32+.68*pulse(b*(n%3===0?1:n%3===1?.5:2)+(n*.37)%1);
    const tall=stand+(26+((n*n*13)%7)*15)*(.55+.75*k)*drive,x=i*wide-off;
    c.globalAlpha=.36+.3*k;c.fillStyle=lights[((n%5)+5)%5];
    for(let y=stand;y<tall;y+=13)c.fillRect(x+5,floor-8-y,wide-14,9);
  }
  c.globalCompositeOperation='lighter';
  for(let i=0;i<5;i++){
    const x=w*(i+.5)/5,a=(still?0:Math.sin(b*tau/8+i*1.7)*.34)+(i-2)*-.1,len=floor+30;
    c.save();c.translate(x,-14);c.rotate(a);
    const f=c.createLinearGradient(0,0,0,len);f.addColorStop(0,lights[i]);f.addColorStop(1,lights[i]+'00');
    c.fillStyle=f;c.globalAlpha=(.26+.26*(i%2===Math.floor(b)%2?p:.2))*drive;
    c.beginPath();c.moveTo(-7,0);c.lineTo(7,0);c.lineTo(66,len);c.lineTo(-66,len);c.fill();c.restore();
  }
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  // String of lamps along the top.
  const gap=54,run=((g.camera.x*.35)%gap+gap)%gap,k0=Math.floor(g.camera.x*.35/gap);
  c.strokeStyle='#1b0c33';c.lineWidth=2;c.beginPath();
  for(let i=-1;i*gap-run<w+gap;i++){const x=i*gap-run;c.moveTo(x,20);c.quadraticCurveTo(x+gap/2,36,x+gap,20);}
  c.stroke();
  for(let i=-1;i*gap-run<w+gap;i++){
    const x=(i+.5)*gap-run,n=k0+i,on=still||((n%2)+2)%2===((Math.floor(b)%2)+2)%2;
    if(on){c.globalAlpha=.35*(still?.6:p+.25);oval(c,x,33,15,15,lights[((n%5)+5)%5]);c.globalAlpha=1;}
    oval(c,x,33,5.5,7,on?lights[((n%5)+5)%5]:'#6a5a86');oval(c,x-1.6,30.5,1.6,2.2,'#ffffffcc');
  }
  audience(c,g,b,floor,w,still);
  c.restore();
}
/** The friends dance behind the way. Those who are free wear their colours,
 *  the others are only guessed at. */
function audience(c:C,g:GameEngine,b:number,floor:number,w:number,still:boolean){
  // A stand with a ribbon of light, always higher than the way in front.
  const top=floor-stand;
  c.fillStyle='#24103f';c.fillRect(0,top,w,stand);c.fillStyle='#4b2a78';c.fillRect(0,top,w,7);
  const s=((g.camera.x*.7)%40+40)%40;
  for(let x=-s,i=Math.floor(g.camera.x*.7/40);x<w;x+=40,i++){c.fillStyle='#1a0a30';c.fillRect(x,top+7,3,stand);oval(c,x+20,top+15,3.6,3.6,still||(i+Math.floor(b))%2===0?'#ffd97a':'#6d4a86');}
  const free=getFriends(),gap=84,slide=g.camera.x*.7,first=Math.floor(slide/gap)-1,happy=g.gig!.show.mode==='end';
  for(let i=first;(i-1)*gap-slide<w;i++){
    if(((i*7)%5+5)%5===3)continue;
    const n=((i*11)%20+20)%20,x=i*gap-slide,phase=b+(i%2)*.5,up=still?0:Math.abs(Math.sin(phase*Math.PI))**.7;
    c.save();c.translate(x,top+4);
    oval(c,0,2,17,3.5,'#0b041c66');
    critter(c,n,0,-(happy?24:12)*up,50,{t:g.renderer.time,up:up*.8,joy:happy||up>.72?1:.4,dir:Math.floor(phase)%2?1:-1,shade:free.includes(n)?undefined:'#2b1650'});
    c.restore();
  }
}

/** In front of the ground, behind the hero. */
export function stageFront(g:GameEngine){
  const q=g.gig;if(!q)return;
  const s=q.show,c=g.renderer.ctx,cx=g.camera.x,cy=g.camera.y,w=g.camera.width,b=shownBeat(g,q),still=g.renderer.stillScenery;
  const from=s.b-w/perBeat,to=s.b+w/perBeat;
  c.save();c.lineJoin='round';c.lineCap='round';
  // Marks of light on the floor: here comes a jump.
  const a=Math.floor(from*2),z=Math.ceil(to*2);
  for(let n=Math.max(-lead*2,a);n<z;n++)if(!(n%2)){
    const x=s.xOf(n/2)-cx,f=s.floorAt(s.xOf(n/2));if(f===null)continue;
    const bar=((n/2)%(s.per/2)+s.per/2)%(s.per/2)===0,glowing=Math.floor(b)===n/2?pulse(b):0;
    c.globalAlpha=.4+.6*glowing;oval(c,x,f-cy+6,bar?9:5,bar?3.4:2.4,bar?'#ffe27a':'#ffffff');
  }
  c.globalAlpha=1;
  for(const l of s.leaps){
    const x=s.xOf(l.cell/2),y=s.floorAt(x);if(x-cx<-60||x-cx>w+60||y===null)continue;
    const near=l.cell/2-b,hot=still?.5:near>0&&near<2?1-near/2:0;
    arrow(c,x-cx,y-cy,l.long,hot);
  }
  for(const t of s.things){const x=t.x-cx;if(x>-70&&x<w+70)thing(c,t,x,t.y-cy,b,still);}
  for(const n of s.notes){
    const x=n.x-cx;if(x<-40||x>w+40)continue;
    if(n.got>-9){const k=(b-n.got)*2.6;if(k<1&&k>=0){c.globalAlpha=1-k;head(c,x,n.y-cy-34*k,hueOf(n.step),1+.5*k);c.globalAlpha=1;}continue;}
    if(n.lost)c.globalAlpha=.28;
    const beatNear=still?0:Math.max(0,1-Math.abs(n.beat-b));
    head(c,x,n.y-cy+(still?0:Math.sin(b*Math.PI+n.beat)*2),n.lost?'#a99bc0':hueOf(n.step),1+.12*beatNear);
    c.globalAlpha=1;
  }
  goal(c,s.xOf(s.end)-cx,ground*U-cy,b,still);
  if(s.mode==='bubble'){
    const p=g.player,x=p.x+p.width/2-cx,y=p.y+p.height*.55-cy;
    c.globalAlpha=.9;c.lineWidth=2.6;c.strokeStyle='#dff8ff';c.fillStyle='#9fe6ff3a';c.beginPath();c.arc(x,y,44+(still?0:1.6*Math.sin(b*9)),0,tau);c.fill();c.stroke();
    c.lineWidth=5;c.strokeStyle='#ffffffaa';c.beginPath();c.arc(x,y,35,3.6,4.5);c.stroke();
  }
  c.restore();
}
function arrow(c:C,x:number,y:number,long:boolean,hot:number){
  c.save();c.translate(x,y);
  c.globalAlpha=.88+.12*hot;c.fillStyle=long?'#ff7ab8':'#ffd84a';c.strokeStyle='#3a1746';c.lineWidth=2;
  c.beginPath();c.roundRect(-17,1,34,8,4);c.fill();c.stroke();
  // One chevron for a short jump, two for a long one.
  c.translate(0,-9-6*hot);c.lineWidth=6;
  for(const [w,col] of [[7,'#3a1746'],[3.6,long?'#ff9ccb':'#ffe680']] as const){
    c.lineWidth=w;c.strokeStyle=col;c.beginPath();
    for(let i=0;i<(long?2:1);i++){c.moveTo(-8,-i*9);c.lineTo(0,-7-i*9);c.lineTo(8,-i*9);}
    c.stroke();
  }
  c.restore();
}
function head(c:C,x:number,y:number,hue:string,k:number){
  c.save();c.translate(x,y);c.scale(k,k);
  c.strokeStyle='#2b0f3a';c.lineWidth=5;c.beginPath();c.moveTo(5.4,3);c.lineTo(5.4,-15);c.quadraticCurveTo(9,-9,13,-9);c.stroke();
  c.strokeStyle=hue;c.lineWidth=2.4;c.stroke();
  c.save();c.rotate(-.35);oval(c,0,4,9.6,7.6,'#2b0f3a');oval(c,0,4,7.6,5.7,hue);oval(c,-2.4,2.2,2.8,1.6,'#ffffffcc');c.restore();
  c.restore();
}
const skins=[['#ff8a4d','#b8391e'],['#4dc2ff','#1c63b8'],['#a77bff','#5a2bb0'],['#6fdc74','#1f8a47']];
function thing(c:C,t:Thing,x:number,y:number,b:number,still:boolean){
  const age=t.hit>-9?(b-t.hit)*2.2:9, dip=age>=0&&age<1?Math.sin(age*Math.PI*2)*(1-age):0;
  c.save();c.translate(x,y);
  if(t.kind==='drum'){
    const [a,d]=skins[t.hue],p=still?0:pulse(b)*.05;
    c.scale(1+p+.13*dip,1-p);
    c.fillStyle='#1c0a2a55';c.beginPath();c.ellipse(0,46,36,6,0,0,tau);c.fill();
    const f=c.createLinearGradient(-32,0,32,0);f.addColorStop(0,d);f.addColorStop(.35,a);f.addColorStop(1,d);
    c.fillStyle=f;c.strokeStyle='#2c1030';c.lineWidth=2.4;
    c.beginPath();c.moveTo(-32,6);c.quadraticCurveTo(-34,26,-25,45);c.quadraticCurveTo(0,53,25,45);c.quadraticCurveTo(34,26,32,6);c.fill();c.stroke();
    c.strokeStyle='#ffe9b0';c.lineWidth=2;c.beginPath();for(let i=0;i<5;i++){const u=-29+i*11.6;c.moveTo(u,13);c.lineTo((u+5.8)*.82,43);c.lineTo(u+11.6,13);}c.stroke();
    c.fillStyle='#fff4dc';c.strokeStyle='#2c1030';c.lineWidth=2.4;c.beginPath();c.ellipse(0,5+7*dip,33,9,0,0,tau);c.fill();c.stroke();
    c.strokeStyle='#e8b458';c.lineWidth=2;c.beginPath();c.ellipse(0,5+7*dip,22,5.4,0,0,tau);c.stroke();
  }else if(t.kind==='foe'){
    // A grumbler with a pot on its head, it hums along out of tune.
    const flat=age<9?Math.max(.42,1-Math.min(1,age*4)*.58):1,bob=still?0:3*Math.abs(Math.sin(b*Math.PI));
    c.translate(0,24);c.scale(2-flat,flat);c.translate(0,-24-bob*flat);
    c.fillStyle='#1c0a2a55';c.beginPath();c.ellipse(0,25+bob,20,4,0,0,tau);c.fill();
    c.strokeStyle='#2c1030';c.lineWidth=2.2;
    oval(c,-8,23,7,4.4,'#5a2b1c');oval(c,8,23,7,4.4,'#5a2b1c');
    const f=c.createRadialGradient(-5,2,3,0,8,22);f.addColorStop(0,['#ffb2a0','#c9f29a','#c8baff'][t.hue]);f.addColorStop(1,['#d2503e','#5a9c2f','#6a4bc4'][t.hue]);
    c.fillStyle=f;c.beginPath();c.ellipse(0,9,18,15.5,0,0,tau);c.fill();c.stroke();
    c.fillStyle='#8a93a6';c.beginPath();c.moveTo(-15,0);c.quadraticCurveTo(-14,-11,0,-11);c.quadraticCurveTo(14,-11,15,0);c.closePath();c.fill();c.stroke();oval(c,0,-12,3,2.4,'#dfe6f0');
    oval(c,-6,7,4,4.6,'#fff');oval(c,6,7,4,4.6,'#fff');oval(c,-7,8,1.9,2.4,'#1d1024');oval(c,5,8,1.9,2.4,'#1d1024');
    c.lineWidth=2.4;c.beginPath();c.moveTo(-10,2);c.lineTo(-3,4.6);c.moveTo(10,2);c.lineTo(3,4.6);c.stroke();
    c.beginPath();c.ellipse(0,17,3.4,still?2:1.4+2*pulse(b),0,0,tau);c.fillStyle='#5a1420';c.fill();
  }else{
    // Loudspeakers, tambourines and crates in the way.
    const col=['#e85a8a','#4a8fe0','#e8a23a'][t.hue],p=still?0:pulse(b);
    c.fillStyle='#1c0a2a55';c.beginPath();c.ellipse(0,26,20,4,0,0,tau);c.fill();
    c.fillStyle='#33204e';c.strokeStyle='#180a28';c.lineWidth=2.2;c.beginPath();c.roundRect(-15,-6,30,32,5);c.fill();c.stroke();
    c.strokeStyle=col;c.lineWidth=2;c.beginPath();c.roundRect(-12.5,-3.5,25,27,3);c.stroke();
    oval(c,0,13,9.5+p,9.5+p,'#0f0718');oval(c,0,13,6.6+p,6.6+p,col);oval(c,0,13,2.6,2.6,'#180a28');oval(c,0,0,3.2,3.2,col);
  }
  c.restore();
}
/** The arch at the end of the song. */
function goal(c:C,x:number,y:number,b:number,still:boolean){
  if(x<-260||x>2600)return;
  c.save();c.translate(x+90,y);
  for(const s of [-1,1]){c.fillStyle='#4a2a78';c.strokeStyle='#1c0b30';c.lineWidth=3;c.beginPath();c.roundRect(s*104-9,-206,18,206,6);c.fill();c.stroke();}
  c.fillStyle='#e2447e';c.strokeStyle='#1c0b30';c.beginPath();c.moveTo(-122,-196);c.quadraticCurveTo(0,-262,122,-196);c.lineTo(118,-160);c.quadraticCurveTo(0,-222,-118,-160);c.closePath();c.fill();c.stroke();
  for(let i=0;i<9;i++){const u=-1+i/4,on=still||(i+Math.floor(b*2))%2===0;oval(c,u*108,-181-32*(1-u*u),5.4,5.4,on?'#fff2a0':'#a03a62');}
  c.fillStyle='#fff6d8';c.strokeStyle='#5a1238';c.lineWidth=6;c.lineJoin='round';c.font='900 24px system-ui';c.textAlign='center';
  c.strokeText('BRAVO!',0,-174);c.fillText('BRAVO!',0,-174);
  c.restore();
}
/** Count-in and messages. */
export function stageCall(g:GameEngine,width:number){
  const q=g.gig;if(!q)return;
  const c=g.renderer.ctx,s=q.show,m=q.big;
  c.save();c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  if(m.text&&m.age<34){
    const k=Math.max(0,m.age),grow=1+.5*Math.max(0,1-k/9);
    c.globalAlpha=Math.min(1,(34-m.age)/14);c.translate(width/2,g.camera.height*.3);c.scale(grow,grow);
    c.font=`900 ${m.text.length>4?38:66}px system-ui`;c.lineWidth=12;c.strokeStyle='#3a0f4a';c.strokeText(m.text,0,0);c.fillStyle='#ffe27a';c.fillText(m.text,0,0);
  }else if(s.b<-4.2){
    c.translate(width/2,g.camera.height*.28);
    c.font='900 25px system-ui';c.lineWidth=7;c.strokeStyle='#3a0f4a';
    const t=q.clock<70||s.mode!=='wait'?'Spring im Takt der Pfeile!':'Die Band stimmt noch …';
    c.strokeText(t,0,0,width-40);c.fillStyle='#fff6d8';c.fillText(t,0,0,width-40);
  }
  c.restore();
}

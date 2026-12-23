import React, { useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../../game/audio';
import { critter, critters } from '../../game/critters';
import { LEVELS } from '../../game/level';
import { getFriends, getOutfit, getPet } from '../../game/storage';
import type { Hero } from '../../game/outfit';
import { AdventureIcon } from './AdventureIcon';
import { worldPicture } from './Badge';
import { HeroStage } from './HeroStage';

type C=CanvasRenderingContext2D;
const W=1000,H=440, decks=[{y:166,a:262,b:738},{y:276,a:150,b:850},{y:384,a:40,b:960}];
/** Where everybody lives: six on top, seven in the middle, seven below. */
const homes=critters.map((_,i)=>{
  const d=i<6?0:i<13?1:2,k=d?((i-6)%7):i,n=d?7:6,{a,b,y}=decks[d];
  let u=(k+.5)/n;if(d===2)u=u<.5?u*.86:1-(1-u)*.86;
  return{x:a+(b-a)*u,y};
});
/** One friend as a small picture. */
export function FriendIcon({n,size=44,free=true}:{n:number;size?:number;free?:boolean}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{const c=ref.current?.getContext('2d');if(!c)return;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,120,120);c.scale(2.05,2.05);critter(c,n,29,53,40,{t:20,joy:free?.6:0,shade:free?undefined:'#4b3a6e'});},[n,free]);
  return <canvas ref={ref} width={120} height={120} style={{width:size,height:size}} aria-hidden="true"/>;
}
function house(c:C,t:number,still:boolean){
  c.lineJoin=c.lineCap='round';
  const wood=(x:number,y:number,w:number,h:number)=>{
    const f=c.createLinearGradient(0,y,0,y+h);f.addColorStop(0,'#d99a55');f.addColorStop(1,'#8a4f24');c.fillStyle=f;c.strokeStyle='#4a2410';c.lineWidth=3;
    c.beginPath();c.roundRect(x,y,w,h,6);c.fill();c.stroke();c.strokeStyle='#6a371888';c.lineWidth=2;c.beginPath();for(let i=x+58;i<x+w-10;i+=58){c.moveTo(i,y+3);c.lineTo(i,y+h-3);}c.stroke();
  };
  // Trunk with roots, then branches under the decks.
  const bark=c.createLinearGradient(420,0,590,0);bark.addColorStop(0,'#5d3519');bark.addColorStop(.4,'#a9683a');bark.addColorStop(1,'#4c2a14');
  c.fillStyle=bark;c.strokeStyle='#3a1c0c';c.lineWidth=4;
  c.beginPath();c.moveTo(446,-10);c.bezierCurveTo(452,150,440,300,372,440);c.lineTo(640,440);c.bezierCurveTo(566,300,556,150,560,-10);c.closePath();c.fill();c.stroke();
  c.strokeStyle='#3a1c0c';for(const [x,y,u,v] of [[462,232,240,284],[548,232,760,284],[470,126,330,174],[542,126,670,174]]){c.lineWidth=20;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+u)/2,y+10,u,v);c.stroke();c.strokeStyle='#8d5730';c.lineWidth=13;c.stroke();c.strokeStyle='#3a1c0c';}
  c.translate(0,-6);
  // The house itself, with a warm window, a door and a red roof.
  c.fillStyle='#c98348';c.strokeStyle='#4a2410';c.lineWidth=4;c.beginPath();c.roundRect(404,50,196,124,8);c.fill();c.stroke();
  c.strokeStyle='#8a502688';c.lineWidth=2;c.beginPath();for(let y=72;y<170;y+=20){c.moveTo(406,y);c.lineTo(598,y);}c.stroke();
  c.fillStyle='#7a3f1c';c.strokeStyle='#4a2410';c.lineWidth=3;c.beginPath();c.moveTo(480,173);c.lineTo(480,112);c.quadraticCurveTo(502,86,524,112);c.lineTo(524,173);c.fill();c.stroke();
  for(const x of [440,564]){const g=c.createRadialGradient(x,112,2,x,112,46);g.addColorStop(0,'#fff3a8');g.addColorStop(1,'#fff3a800');c.fillStyle=g;c.fillRect(x-46,66,92,92);c.fillStyle='#ffe58a';c.beginPath();c.arc(x,112,17,0,7);c.fill();c.stroke();c.beginPath();c.moveTo(x-17,112);c.lineTo(x+17,112);c.moveTo(x,95);c.lineTo(x,129);c.stroke();}
  c.fillStyle='#d8433e';c.strokeStyle='#5a1518';c.lineWidth=4;c.beginPath();c.moveTo(376,60);c.quadraticCurveTo(450,20,502,-26);c.quadraticCurveTo(554,20,628,60);c.quadraticCurveTo(502,38,376,60);c.fill();c.stroke();
  c.translate(0,6);
  for(const d of decks){if(d.y<400){wood(d.a-22,d.y-2,d.b-d.a+44,18);c.strokeStyle='#4a2410';}}
  // Rope ladder and lanterns.
  c.strokeStyle='#e6cf9c';c.lineWidth=3;for(const [x,a,b] of [[290,182,276],[806,292,384]]){c.beginPath();c.moveTo(x-11,a);c.lineTo(x-11,b);c.moveTo(x+11,a);c.lineTo(x+11,b);for(let y=a+12;y<b;y+=17){c.moveTo(x-11,y);c.lineTo(x+11,y);}c.stroke();}
  for(const [x,y,i] of [[180,292,0],[700,292,1],[640,182,2],[350,182,3]]){
    const s=still?0:Math.sin(t*.03+i)*.12;c.save();c.translate(x,y);c.rotate(s);c.strokeStyle='#4a2410';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(0,17);c.stroke();
    const g=c.createRadialGradient(0,27,2,0,27,36);g.addColorStop(0,'#ffe99add');g.addColorStop(1,'#ffe99a00');c.fillStyle=g;c.fillRect(-36,-9,72,72);
    c.fillStyle=['#ff8a5c','#7fd4ff','#ffd34c','#a4e36a'][i];c.beginPath();c.ellipse(0,27,9,11,0,0,7);c.fill();c.stroke();c.restore();}
}
export function TreeHouse({hero,still,onClose}:{hero:Hero;still:boolean;onClose:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null),[pick,setPick]=useState<number|null>(null),[party,setParty]=useState(false),free=useMemo(()=>getFriends(),[]);
  const now=useRef({pick,party,still}),leap=useRef(new Float32Array(20));now.current={pick,party,still};
  useEffect(()=>{
    const cv=canvas.current;if(!cv)return;const c=cv.getContext('2d')!;let id=0,t=0,last=0;
    const loop=(ms:number)=>{
      id=requestAnimationFrame(loop);if(ms-last<30)return;
      const step=Math.min(4,last?(ms-last)/16.67:1);last=ms;
      const dpr=Math.min(2,devicePixelRatio||1),w=Math.round(cv.clientWidth*dpr),h=Math.round(cv.clientHeight*dpr);if(!w)return;
      if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
      const s=now.current;if(!s.still)t+=step;
      c.setTransform(w/W,0,0,h/H,0,0);c.clearRect(0,0,W,H);house(c,t,s.still);
      homes.forEach((p,n)=>{
        const got=free.includes(n),j=leap.current;j[n]=Math.max(0,j[n]-step);
        // 112 beats a minute, like the song of the title.
        const beat=t*112/3600+(n%2)*.5,hop=s.still?0:j[n]?26*Math.abs(Math.sin(j[n]*Math.PI/30)):s.party?17*Math.abs(Math.sin(beat*Math.PI)):0;
        critter(c,n,p.x,p.y-1,62,{t:t+n*31,up:got?hop:0,joy:got&&(j[n]||s.party)?1:.15+.15*Math.sin(t*.02+n),dir:s.party?Math.floor(beat)%2?1:-1:p.x<500?1:-1,shade:got?undefined:'#241640c8'});
        if(!got){c.fillStyle='#fff6d8';c.font='900 26px system-ui';c.textAlign='center';c.fillText('?',p.x,p.y-20);}
      });
    };
    id=requestAnimationFrame(loop);return()=>cancelAnimationFrame(id);
  },[free]);
  const tap=(n:number)=>{setPick(n);if(free.includes(n)){leap.current[n]=60;audio.playSfx('stickerGet',0,.8+n*.035);}else audio.playSfx('select');};
  const f=pick===null?null:critters[pick],known=pick!==null&&free.includes(pick);
  return <div className="lb-back lt-back" role="dialog" aria-modal="true" aria-label="Baumhaus" data-testid="treehouse">
    <div className="lt-room" style={{background:worldPicture('forest')}}>
      <canvas ref={canvas} aria-hidden="true"/>
      {homes.map((p,n)=><button key={n} type="button" className="lt-home" data-testid={`friend-${n}`} style={{left:p.x/W*100+'%',top:p.y/H*100+'%'}} onClick={()=>tap(n)}
        aria-label={free.includes(n)?`${critters[n].name}, ${critters[n].kind}`:`Noch in der Blase, Welt ${n+1}`}/>)}
      <div className="lt-hero"><HeroStage hero={hero} outfit={getOutfit(hero)} pet={getPet()} mood={party?'dance':'rest'} still={still} fps={40}/></div>
      <header><h2>Baumhaus</h2><b data-testid="friends-count">{free.length} von 20 Freunden</b>
        <button type="button" data-testid="button-party" aria-pressed={party} disabled={!free.length} onClick={()=>{setParty(!party);audio.playSfx('milestone');}}><AdventureIcon name="note"/>{party?'Pause':'Tanzen'}</button>
        <button type="button" data-testid="button-treehouse-close" onClick={onClose} aria-label="Zurück zur Karte"><AdventureIcon name="left"/>Karte</button></header>
      <p className="lt-card" role="status">{f?known?<><b>{f.name}</b> · {f.kind} · {f.likes}</>:<><b>Wer ist das?</b> Wartet in Welt {pick!+1}: {LEVELS[pick!].name.split(' — ')[0]}</>
        :free.length?'Tippe einen Freund an.':'Hier wird es noch voll: In jeder Welt sitzt ein Freund in einer Blase.'}</p>
    </div>
  </div>;
}

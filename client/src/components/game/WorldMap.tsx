import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LEVELS } from '../../game/level';
import { getBestScore, getBestTime, getConcert, getLevelStars, getOutfit, getPet, getSpecialCoinsCollected } from '../../game/storage';
import { CONCERTS, concertOpen } from '../../game/concert';
import type { Hero } from '../../game/outfit';
import { AdventureIcon } from './AdventureIcon';
import { HeroStage } from './HeroStage';
import { worldThumb } from './Badge';
import { formatTime } from './ui-helpers';

// One long road through all worlds. The hero waits at the next unfinished one.
const step=172, lead=96, heights=[.2,.62,.34,.78,.46,.12,.56];
const at=(i:number)=>({x:lead+i*step,y:heights[i%heights.length]});
export function StarRow({n}:{n:number}){
  return <span className="lm-stars" aria-hidden="true">{[0,1,2].map(i=><i key={i} data-on={i<n}><AdventureIcon name="score"/></i>)}</span>;
}
export function WorldMap({hero,unlocked,still,onStart,onConcert,onKey}:{hero:Hero;unlocked:number;still:boolean;onStart:(i:number)=>void;onConcert:(n:number)=>void;
  onKey:(e:React.KeyboardEvent,i:number)=>void}){
  const road=useRef<HTMLDivElement>(null), [tall,setTall]=useState(250);
  const next=useMemo(()=>{for(let i=0;i<unlocked;i++)if(!getLevelStars(i)&&!getBestScore(i))return i;return Math.min(unlocked,LEVELS.length)-1;},[unlocked]);
  const outfit=useMemo(()=>getOutfit(hero),[hero]);
  useEffect(()=>{
    const el=road.current;if(!el)return;
    const fit=()=>setTall(el.clientHeight);
    fit();el.scrollLeft=at(next).x-el.clientWidth/2;
    const watch=new ResizeObserver(fit);watch.observe(el);
    // A mouse wheel moves along the road as well.
    const wheel=(e:WheelEvent)=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){el.scrollLeft+=e.deltaY;e.preventDefault();}};
    el.addEventListener('wheel',wheel,{passive:false});
    return()=>{watch.disconnect();el.removeEventListener('wheel',wheel);};
  },[next]);
  const size=Math.max(84,Math.min(138,tall*.38)), room=Math.max(0,tall-size-84), wide=lead*2+(LEVELS.length-1)*step;
  const spot=(i:number)=>{const p=at(i);return {x:p.x,y:26+p.y*room+size/2};};
  let line='';
  for(let i=0;i<LEVELS.length;i++){
    const p=spot(i), q=spot(Math.max(0,i-1));
    line+=i?`C${q.x+step*.5} ${q.y} ${p.x-step*.5} ${p.y} ${p.x} ${p.y}`:`M${p.x} ${p.y}`;
  }
  const h=spot(next);
  return <div className="lm-road" ref={road} role="group" aria-label="Weltkarte">
    <div className="lm-land" style={{width:wide}}>
      {LEVELS.map((l,i)=><span key={i} className="lm-view" aria-hidden="true" style={{left:at(i).x-step*.95,width:step*1.9,background:worldThumb(l.theme)}}/>)}
      <svg width={wide} height={tall} aria-hidden="true"><path d={line} className="lm-bed"/><path d={line} className="lm-way"/></svg>
      {LEVELS.map((l,i)=>{
        const open=i<unlocked, stars=getLevelStars(i), coins=getSpecialCoinsCollected(i).filter(Boolean).length, best=getBestScore(i), time=getBestTime(i), p=spot(i);
        return <button key={i} type="button" className="lm-world" data-testid={`button-level-${i}`} aria-disabled={!open} data-next={i===next}
          aria-label={open?`Welt ${i+1}: ${l.name}, ${stars} von 3 Sternen, ${coins} von 3 großen Münzen${best?`, Bestpunkte ${best}`:''}${time?`, Bestzeit ${formatTime(Math.round(time))}`:''}`:`Welt ${i+1}: ${l.name}, noch gesperrt`}
          style={{left:p.x-step/2,top:p.y-size/2,width:step,'--size':size+'px'} as React.CSSProperties}
          onClick={()=>open&&onStart(i)} onKeyDown={e=>onKey(e,i)}>
          <span className="lm-disc" style={{background:worldThumb(l.theme)}}>{!open&&<AdventureIcon name="lock"/>}</span>
          <b className="lm-number">{i+1}</b>
          <span className="lm-name">{l.name.split(" — ")[0]}</span>
          {open&&<span className="lm-marks"><StarRow n={stars}/><i className="lm-gems" aria-hidden="true">{[0,1,2].map(k=><u key={k} data-on={k<coins}/>)}</i></span>}
        </button>;
      })}
      {CONCERTS.map((k,n)=>{
        const a=spot(k.after),b=spot(k.after+1),middle=(a.y+b.y)/2,up=middle>tall/2,open=concertOpen(n,unlocked,i=>!!getBestScore(i)),won=getConcert(n);
        return <button key={'k'+n} type="button" className="lm-gig" data-testid={`button-concert-${n}`} aria-disabled={!open} style={{left:(a.x+b.x)/2-60,[up?'top':'bottom']:12}} onClick={()=>open&&onConcert(n)}
          aria-label={open?`Konzert: ${k.name}, ${won.stars} von 3 Sternen, ${Math.round(won.best*100)} Prozent der Töne`:`Konzert: ${k.name}, öffnet nach Welt ${k.after+1}`}>
          <i><AdventureIcon name={open?'note':'lock'}/></i><span>{k.name}</span>{open&&<StarRow n={won.stars}/>}</button>;
      })}
      <div className="lm-hero" style={{left:h.x-size*.78,top:h.y-size*.66,width:size*.9,height:size*1.02}}>
        <HeroStage hero={hero} outfit={outfit} pet={getPet()} still={still} fps={40}/>
      </div>
    </div>
  </div>;
}

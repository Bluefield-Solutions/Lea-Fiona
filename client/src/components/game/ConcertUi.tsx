import React, { useMemo } from 'react';
import type { GameEngine } from '../../game/engine';
import { getOutfit, getPet, getSettings } from '../../game/storage';
import type { Hero } from '../../game/outfit';
import { AdventureIcon } from './AdventureIcon';
import { Confetti } from './Badge';
import { Coin } from './HeroShop';
import { HeroStage } from './HeroStage';
import type { HudStats } from './types';
import { useHeldPointer } from './useHeldPointer';

type Show=NonNullable<HudStats['concert']>;
/** One button is enough: the whole picture jumps. With a second player the
 *  right side jumps, the rest leads the firefly. */
export function JumpAnywhere({engine,onTap}:{engine:GameEngine;onTap:()=>void}){
  const hold=useHeldPointer(()=>{engine.input.setJumpButton(true,false);onTap();return{release:()=>engine.input.setJumpButton(false,false)};});
  return <div data-testid="concert-tap" onPointerDown={hold} style={{position:'absolute',inset:0,left:getSettings().duo?'58%':0,zIndex:23,touchAction:'none',cursor:'pointer'}}/>;
}
export function ConcertBar({show}:{show:Show}){
  const share=show.all?show.got/show.all:0;
  return <span className="lc-bar" data-testid="concert-bar" role="img" aria-label={`${show.got} von ${show.all} Tönen`}>
    <AdventureIcon name="note"/><i><b style={{width:share*100+'%'}}/>{[.75,.95].map(v=><u key={v} style={{left:v*100+'%'}} data-on={share>=v}><AdventureIcon name="score"/></u>)}</i></span>;
}
export function ConcertEnd({show,hero,still,next,onNext,onAgain,onMap}:{show:Show;hero:Hero;still:boolean;next?:string|null;onNext:()=>void;onAgain:()=>void;onMap:()=>void}){
  const outfit=useMemo(()=>getOutfit(hero),[hero]);
  return <div className="le-back" role="dialog" aria-modal="true" aria-label="Konzert geschafft!" data-testid="concert-overlay">
    {!still&&<Confetti n={26}/>}
    <div className="le-card">
      <div className="le-hero"><HeroStage hero={hero} outfit={outfit} pet={getPet()} mood="dance" still={still}/></div>
      <div className="le-main">
        <h2>{show.share>=.995?'Jeder Ton!':show.stars===3?'Bravo, bravo!':show.stars===2?'Bravo!':'Geschafft!'}<small>{show.name}</small></h2>
        <div className="le-stars" aria-label={`Sterne: ${show.stars} von 3`}>
          {['Bis zum Ende','75 % der Töne','95 % der Töne'].map((t,i)=><span key={t} data-on={i<show.stars} style={{'--wait':i*.2+.15+'s'} as React.CSSProperties}><AdventureIcon name="score"/><small>{t}</small></span>)}
        </div>
        <p className="le-sum"><span className="le-coins"><Coin/>+{show.coins}</span><span data-testid="concert-share">{show.got} von {show.all} Tönen</span>{show.fresh&&<span>Neue Bestleistung!</span>}{show.helped&&<span>Mit etwas Hilfe</span>}</p>
        <div className="le-go">
          {next&&<button type="button" className="lf-primary" data-testid="button-concert-next" onClick={onNext}>Weiter<small>{next}</small></button>}
          <button type="button" className={next?'is-quiet':'lf-primary'} data-testid="button-concert-again" onClick={onAgain}>Noch einmal</button>
          <button type="button" className="is-quiet" data-testid="button-concert-map" onClick={onMap}>Karte</button>
        </div>
      </div>
    </div>
  </div>;
}

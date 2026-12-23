import React, { useEffect, useMemo, useState } from 'react';
import { getOutfit, getPet, getTotalCoins } from '../../game/storage';
import { GADGETS, GARMENTS, PETS, WEARS, type Hero } from '../../game/outfit';
import { isOwned } from '../../game/storage';
import { AdventureIcon } from './AdventureIcon';
import { Confetti } from './Badge';
import { HeroStage } from './HeroStage';
import { critters } from '../../game/critters';
import { FriendIcon } from './TreeHouse';
import { Coin } from './HeroShop';

type Goal={text:string;done:boolean};
/** The card after a level: what was won, and the way to the shop. */
export function LevelEnd({hero,world,earned,score,stars,goals,special,still,visited,friend,onShop,children}:{hero:Hero;world:string;earned:number;score:number;stars:number;
  goals:Goal[];special:number;still:boolean;visited:boolean;friend?:{n:number;free:boolean;isNew:boolean};onShop:()=>void;children:React.ReactNode}){
  const outfit=useMemo(()=>getOutfit(hero),[hero,visited]), [shown,setShown]=useState(still?earned:0), purse=getTotalCoins();
  useEffect(()=>{
    if(still)return;
    // The coins roll in one after the other, never longer than a second.
    let n=0;const timer=setInterval(()=>{n++;setShown(Math.min(earned,Math.round(earned*n/24)));if(n>=24)clearInterval(timer);},42);
    return()=>clearInterval(timer);
  },[earned,still]);
  const near=useMemo(()=>[...WEARS.map(w=>({id:w.id,w})),...GADGETS.map(w=>({id:'ding-'+w.id,w})),...PETS.map(w=>({id:'tier-'+w.id,w})),
    ...GARMENTS.filter(g=>g.for.includes(hero)&&g.own!==hero&&g.price).map(w=>({id:w.id,w}))].filter(x=>!isOwned(x.id)&&!x.w.stars&&x.w.price<=purse).length,[hero,purse]);
  return <div className="le-back" role="dialog" aria-modal="true" aria-label="Geschafft!" data-testid="levelcomplete-overlay">
    {!still&&<Confetti n={26}/>}
    <div className="le-card">
      <div className="le-hero"><HeroStage hero={hero} outfit={outfit} pet={getPet()} mood="cheer" still={still}/></div>
      <div className="le-main">
        <h2>Geschafft!<small>{world}</small></h2>
        <div className="le-stars" data-testid="row-level-stars" aria-label={`Sterne: ${stars} von 3`}>
          {goals.map((g,i)=><span key={i} data-on={g.done} data-testid={`star-slot-${i}`} style={{'--wait':i*.2+.15+'s'} as React.CSSProperties}>
            <AdventureIcon name="score"/><small>{g.text}</small></span>)}
        </div>
        <p className="le-sum" data-testid="text-level-stats">
          <span className="le-coins"><Coin/>+{shown}</span>
          <span>{special}/3 große Münzen</span><span>{score.toLocaleString('de-DE')} Punkte</span>
          {friend&&(friend.isNew||!friend.free)&&<span className="le-friend" data-testid="level-friend"><FriendIcon n={friend.n} size={34} free={friend.free}/>{friend.free?`${critters[friend.n].name} zieht ins Baumhaus!`:'Ein Freund wartet noch in seiner Blase'}</span>}
        </p>
        <div className="le-go">
          <button type="button" className="le-shop" data-testid="button-level-shop" onClick={onShop}>
            <AdventureIcon name="bag"/>Laden<span><Coin/>{purse}</span>{near>0&&!visited&&<em>Neues da!</em>}</button>
          {children}
        </div>
      </div>
    </div>
  </div>;
}

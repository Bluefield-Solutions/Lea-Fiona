import React, { useMemo, useState } from 'react';
import { getOutfit } from '../../game/storage';
import { gradeOf, grades } from '../../game/grades';
import type { Hero } from '../../game/outfit';
import { HeroStage } from './HeroStage';

// The four heroes as they look in the game, in their own clothes.
export const heroList:{id:Hero;label:string;color:string}[]=[
  {id:'fiona',label:'Fiona',color:'#ff8cc9'},{id:'lea',label:'Lea',color:'#ffcf4a'},{id:'vio',label:'Vio',color:'#58dcc0'},{id:'stephan',label:'Stephan',color:'#6bb8ff'},
];
export function HeroPick({onPick,still}:{onPick:(h:Hero)=>void;still:boolean}){
  const outfits=useMemo(()=>heroList.map(h=>getOutfit(h.id)),[]), [near,setNear]=useState<Hero|null>(null);
  return <div className="lp-pick">
    <h2>Mit wem willst du spielen?</h2>
    <div className="lp-row">{heroList.map((h,i)=><button key={h.id} type="button" className="lp-hero" data-testid={`hero-${h.id}`}
      aria-label={`${h.label}, ${grades[gradeOf(h.id)].label}`} style={{'--accent':h.color} as React.CSSProperties}
      onClick={()=>onPick(h.id)} onPointerEnter={()=>setNear(h.id)} onPointerLeave={()=>setNear(null)} onFocus={()=>setNear(h.id)} onBlur={()=>setNear(null)}>
      <HeroStage hero={h.id} outfit={outfits[i]} still={still} fps={30} mood={near===h.id?'dance':'rest'}/>
      <span>{h.label}<small>{grades[gradeOf(h.id)].label}</small></span>
    </button>)}</div>
  </div>;
}
export function HeroSwitch({value,onChange}:{value:Hero;onChange:(h:Hero)=>void}){
  return <div className="lp-switch" role="group" aria-label="Figur">{heroList.map(h=><button key={h.id} type="button" aria-pressed={value===h.id}
    onClick={()=>onChange(h.id)}>{h.label}<small>{grades[gradeOf(h.id)].label}</small></button>)}</div>;
}

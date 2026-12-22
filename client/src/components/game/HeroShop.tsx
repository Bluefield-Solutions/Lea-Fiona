import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GADGETS, HEROES, PAINTS, PETS, PRINTS, WEARS, garmentsFor, ownGarment, paintOf, wanted, wareOf,
  type Dye, type DyeSlot, type Hero, type Outfit, type Ware, type WearSlot } from '../../game/outfit';
import { buyWares, getGadget, getLooks, getOutfit, getPet, getTotalCoins, getTotalStars, isOwned, saveLook, setGadget, setPet, wearOutfit } from '../../game/storage';
import { print } from '../../game/renderer/dresser';
import { icon } from '../../game/renderer/wear';
import { drawPet } from '../../game/satchel';
import { audio } from '../../game/audio';
import { AdventureIcon } from './AdventureIcon';
import { HeroCut, HeroStage, type Mood } from './HeroStage';
import './shop.css';

// The shop: dress the hero, take a gadget and a pet along. Trying things on is
// always free. Whatever is paid for is worn and saved at once.
type Tab=DyeSlot|WearSlot|'gadget'|'pet';
const tabs:{id:Tab;name:string;icon:string}[]=[
  {id:'hair',name:'Haare',icon:'hair'},{id:'top',name:'Oberteil',icon:'top'},{id:'bottom',name:'Hose',icon:'bottom'},
  {id:'shoes',name:'Schuhe',icon:'shoes'},{id:'hat',name:'Hut',icon:'hut-zylinder'},{id:'glasses',name:'Brille',icon:'brille-herz'},
  {id:'neck',name:'Hals',icon:'hals-schal'},{id:'back',name:'Rücken',icon:'ruecken-rucksack'},
  {id:'gadget',name:'Gadget',icon:'ding-magnet'},{id:'pet',name:'Freund',icon:'tier-drache'},
];
export const heroNames:Record<Hero,string>={lea:'Lea',fiona:'Fiona',stephan:'Stephan',vio:'Vio'};
const dyes=['hair','top','bottom','shoes'];
type Basket={outfit:Outfit;gadget:string|null;pet:string|null};
const clone=<T,>(v:T)=>JSON.parse(JSON.stringify(v)) as T;
const saved=(hero:Hero):Basket=>({outfit:getOutfit(hero),gadget:getGadget(),pet:getPet()});

export function Picture({name,size}:{name:string;size:number}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    let timer=0;
    const paint=()=>{
      const cv=ref.current;if(!cv)return;
      const c=cv.getContext('2d')!;cv.width=cv.height=size*2;c.translate(size,size);c.scale(2,2);
      if(name.startsWith('tier-')){
        const id=name.slice(5);
        c.scale(size/40,size/40);drawPet(c,id,14,1);
        if(!icon(document.createElement('canvas').getContext('2d')!,name,8))timer=window.setTimeout(paint,120);
      }else if(!icon(c,name,size*.94))timer=window.setTimeout(paint,120);
    };
    paint();
    return()=>window.clearTimeout(timer);
  },[name,size]);
  return <canvas ref={ref} aria-hidden="true" style={{width:size,height:size,display:'block'}}/>;
}
function Swatch({kind,a,b}:{kind:string;a:string;b:string}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const cv=ref.current!, n=72, c=cv.getContext('2d')!, pic=c.createImageData(n,n);
    const hex=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)), A=hex(a), B=hex(b);
    const bow=['#ef4650','#f8923a','#f9d23c','#53bf5e','#3f8cea','#8b55d6'].map(hex);
    for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
      let s=print(kind,x*.62,y*.62,n*.62,n*.62), q=B, p=A;
      if(kind==='regenbogen'){q=bow[Math.floor(y/12)];s=1;}
      if(kind==='glitzer'){const v=Math.sin((x>>1)*127.1+(y>>1)*311.7)*43758.5, g=v-Math.floor(v);q=[255,252,226];s=g>.9?.9:g>.75?.3:0;}
      for(let j=0;j<3;j++)pic.data[i+j]=p[j]+(q[j]-p[j])*s;
      pic.data[i+3]=255;
    }
    cv.width=cv.height=n;c.putImageData(pic,0,0);
  },[kind,a,b]);
  return <canvas ref={ref} aria-hidden="true"/>;
}
export const Coin=()=><i className="ls-coin" aria-hidden="true"/>;

type TileProps={ware:Ware;own:boolean;on:boolean;stars:number;onPick:()=>void;children:React.ReactNode;id:string};
function Tile({ware,own,on,stars,onPick,children,id}:TileProps){
  const locked=!own&&(ware.stars??0)>stars;
  return <button type="button" className="ls-tile" aria-pressed={on} data-testid={`shop-${id}`} data-own={own} onClick={onPick}
    aria-label={`${ware.name}, ${own?'gehört dir':locked?`ab ${ware.stars} Sternen`:`${ware.price} Münzen`}`}>
    <span className="ls-pic">{children}</span>
    <b>{ware.name}</b>
    <em>{own?<><AdventureIcon name="check"/>{on?'Dabei':'Deins'}</>:locked?<><AdventureIcon name="score"/>ab {ware.stars}</>:<><Coin/>{ware.price}</>}</em>
  </button>;
}

export function HeroShop({hero:start,onClose,onChange,onHero,done='Fertig',still=false}:{hero:Hero;onClose:()=>void;onChange?:()=>void;
  onHero?:(h:Hero)=>void;done?:string;still?:boolean}){
  const [hero,setHero]=useState<Hero>(start), [tab,setTab]=useState<Tab>('top');
  const [bag,setBag]=useState<Basket>(()=>saved(start)), [coins,setCoins]=useState(getTotalCoins), [stars]=useState(getTotalStars);
  const [turn,setTurn]=useState(0), [joy,setJoy]=useState(0), [mood,setMood]=useState<Mood>('rest');
  const [note,setNote]=useState(''), [looks,setLooks]=useState(()=>getLooks(start)), [zone,setZone]=useState<'a'|'b'>('a');
  const [second,redraw]=useState(0), body=useRef<HTMLDivElement>(null), root=useRef<HTMLDivElement>(null);
  const need=useMemo(()=>{
    const list=wanted(bag.outfit,hero,isOwned);
    if(bag.gadget&&!isOwned('ding-'+bag.gadget))list.push('ding-'+bag.gadget);
    if(bag.pet&&!isOwned('tier-'+bag.pet))list.push('tier-'+bag.pet);
    return list;
  },[bag,hero,second]);
  const price=need.reduce((n,id)=>n+wareOf(id)!.price,0), short=price-coins;
  const missing=Math.max(0,...need.map(id=>(wareOf(id)!.stars??0)));

  const keep=useCallback((next:Basket,who:Hero)=>{
    wearOutfit(who,next.outfit);setGadget(next.gadget);setPet(next.pet);onChange?.();
  },[onChange]);
  // What belongs to the child is worn at once, everything else is tried on.
  const pick=(next:Basket,spin=true)=>{
    setBag(next);setNote('');setMood('rest');
    if(spin)setTurn(n=>n+1);
    audio.playSfx('select');
    const open=wanted(next.outfit,hero,isOwned).length||(next.gadget&&!isOwned('ding-'+next.gadget))||(next.pet&&!isOwned('tier-'+next.pet));
    if(!open)keep(next,hero);
  };
  const buy=()=>{
    const result=buyWares(need);
    if(result!=='ok'){audio.playSfx('hurt');setNote(result==='stars'?`Dafür brauchst du ${missing} Sterne.`:`Dir fehlen noch ${short} Münzen.`);return;}
    keep(bag,hero);setCoins(getTotalCoins());setJoy(n=>n+1);redraw(n=>n+1);audio.playSfx('fanfare');
    setNote(need.length===1?`${wareOf(need[0])!.name} gehört jetzt dir!`:'Alles gehört jetzt dir!');
  };
  const change=(h:Hero)=>{setHero(h);setBag(saved(h));setLooks(getLooks(h));setNote('');setTurn(n=>n+1);onHero?.(h);audio.playSfx('select');};
  const slot=tab as DyeSlot, isDye=dyes.includes(tab), dye:Dye=(isDye&&bag.outfit[slot])||{};
  const paint=(patch:Dye)=>{
    const d:Dye={...dye,...patch}, outfit={...bag.outfit};
    for(const k of Object.keys(d) as (keyof Dye)[])if(!d[k])delete d[k];
    if(Object.keys(d).length)outfit[slot]=d;else delete outfit[slot];
    pick({...bag,outfit},false);
  };
  const surprise=()=>{
    const any=<T,>(list:T[])=>list[Math.floor(Math.random()*list.length)], outfit:Outfit={};
    const mine=PAINTS.filter(p=>!p.price||isOwned('farbe-'+p.id)), patterns=PRINTS.filter(p=>isOwned('muster-'+p.id));
    for(const s of ['hair','top','bottom','shoes'] as DyeSlot[]){
      const g=any(garmentsFor(hero,s).filter(x=>x.own===hero||!x.price||isOwned(x.id))), d:Dye={};
      if(g&&g.own!==hero)d.piece=g.id;
      if(Math.random()<(s==='hair'?.3:.75))d.a=any(mine).id;
      if(patterns.length&&s!=='hair'&&Math.random()<.45){d.print=any(patterns).id;d.b=any(mine).id;}
      if(Object.keys(d).length)outfit[s]=d;
    }
    for(const s of ['hat','glasses','neck','back'] as WearSlot[]){
      const own=WEARS.filter(w=>w.slot===s&&isOwned(w.id));
      if(own.length&&Math.random()<.6)outfit[s]=any(own).id;
    }
    pick({...bag,outfit});setMood('dance');
  };
  const back=()=>{setBag(saved(hero));setNote('');audio.playSfx('select');};
  useEffect(()=>{body.current?.scrollTo({top:0});setZone('a');},[tab,hero]);
  useEffect(()=>{root.current?.focus({preventScroll:true});},[]);
  const preview=(p:Partial<Record<DyeSlot,Dye>>):Outfit=>p;
  const base=paintOf(dye.a)?.hex??'#8fa5b5', over=paintOf(dye.b)?.hex??'#fff6e4';
  const info=tab==='gadget'?GADGETS.find(g=>g.id===bag.gadget):tab==='pet'?PETS.find(g=>g.id===bag.pet):undefined;

  return <div className="ls-shop" role="dialog" aria-modal="true" aria-label="Laden" data-testid="shop-overlay" tabIndex={-1} ref={root}
      onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose();}}}>
    <aside className="ls-stage">
      <div className="ls-heroes" role="group" aria-label="Figur">
        {(['fiona','lea','vio','stephan'] as Hero[]).map(h=><button key={h} type="button" aria-pressed={h===hero} data-testid={`shop-hero-${h}`}
          onClick={()=>h!==hero&&change(h)}>{heroNames[h]}</button>)}
      </div>
      <HeroStage hero={hero} outfit={bag.outfit} pet={bag.pet} turn={turn} joy={joy} mood={mood} grab still={still} className="ls-figure"
        label={`${heroNames[hero]} mit der gewählten Kleidung. Ziehen dreht die Figur.`}/>
      <div className="ls-moves">
        <button type="button" aria-pressed={mood==='walk'} onClick={()=>setMood(m=>m==='walk'?'rest':'walk')}><AdventureIcon name="walk"/>Laufen</button>
        <button type="button" aria-pressed={mood==='dance'} onClick={()=>setMood(m=>m==='dance'?'rest':'dance')}><AdventureIcon name="note"/>Tanzen</button>
        <button type="button" data-testid="shop-surprise" onClick={surprise}><AdventureIcon name="dice"/>Zufall</button>
      </div>
      <div className="ls-looks" role="group" aria-label="Lieblings-Outfits">
        {looks.map((l,i)=><span key={i}>
          <button type="button" data-testid={`shop-look-${i}`} aria-label={l?`Outfit ${i+1} anziehen`:`Outfit auf Platz ${i+1} merken`}
            onClick={()=>{
              if(l){pick({...bag,outfit:clone(l)});return;}
              if(wanted(bag.outfit,hero,isOwned).length){setNote('Erst kaufen, dann merken.');return;}
              saveLook(hero,i,bag.outfit);setLooks(getLooks(hero));setNote(`Gemerkt auf Platz ${i+1}.`);audio.playSfx('coin');
            }}>{l?<HeroCut hero={hero} outfit={l} cut="all" size={46}/>:<b>+</b>}</button>
          {l&&<button type="button" className="ls-drop" aria-label={`Outfit ${i+1} vergessen`}
            onClick={()=>{saveLook(hero,i,null);setLooks(getLooks(hero));}}>×</button>}
        </span>)}
      </div>
    </aside>

    <section className="ls-goods">
      <header>
        <h2>Laden</h2>
        <span className="ls-purse" data-testid="shop-coins" aria-label={`${coins} Münzen`}><Coin/>{coins}</span>
        <span className="ls-purse" aria-label={`${stars} Sterne`}><AdventureIcon name="score"/>{stars}</span>
        <button type="button" className="ls-done" data-testid="button-shop-close" onClick={onClose}>{done}</button>
      </header>
      <nav role="tablist" aria-label="Abteilungen">
        {tabs.map(t=><button key={t.id} type="button" role="tab" aria-selected={t.id===tab} data-testid={`shop-tab-${t.id}`} aria-label={t.name}
          onClick={()=>{setTab(t.id);audio.playSfx('select');}}>
          {dyes.includes(t.icon)?<HeroCut hero={hero} outfit={{}} cut={t.icon as DyeSlot} size={34}/>:<Picture name={t.icon} size={30}/>}
          <span>{t.name}</span>
        </button>)}
      </nav>
      <div className="ls-body" ref={body} role="tabpanel">
        {isDye?<>
          {garmentsFor(hero,slot).length>1&&<div className="ls-tiles">
            {garmentsFor(hero,slot).map(g=>{
              const own=g.own===hero||!g.price||isOwned(g.id), on=(dye.piece??ownGarment(hero,slot).id)===g.id;
              return <Tile key={g.id} id={g.id} ware={g} own={own} on={on} stars={stars} onPick={()=>{
                const piece=g.own===hero?undefined:g.id, d:Dye={...dye,piece}, outfit={...bag.outfit};
                if(!piece)delete d.piece;
                if(Object.keys(d).length)outfit[slot]=d;else delete outfit[slot];
                pick({...bag,outfit});
              }}><HeroCut hero={hero} outfit={preview(g.own===hero?{}:{[slot]:{piece:g.id}})} cut={slot} size={74}/></Tile>;
            })}
          </div>}
          <div className="ls-row"><h3>{dye.print&&dye.print!=='regenbogen'&&dye.print!=='glitzer'
            ?<><button type="button" aria-pressed={zone==='a'} onClick={()=>setZone('a')} style={{'--dot':dye.a?base:'transparent'} as React.CSSProperties}>Farbe</button>
              <button type="button" aria-pressed={zone==='b'} data-testid="shop-second" onClick={()=>setZone('b')} style={{'--dot':over} as React.CSSProperties}>Musterfarbe</button></>
            :'Farbe'}</h3>
            <div className="ls-paints">
              <button type="button" className="ls-none" aria-label="Wie gemalt" aria-pressed={!dye[zone]} data-testid="shop-farbe-none" onClick={()=>paint({[zone]:undefined})}/>
              {PAINTS.map(p=>{const own=!p.price||isOwned('farbe-'+p.id);
                return <button key={p.id} type="button" aria-pressed={dye[zone]===p.id} data-testid={`shop-farbe-${p.id}`} data-own={own}
                  aria-label={`${p.name}${own?'':`, ${p.price} Münzen`}`} style={{'--paint':p.hex} as React.CSSProperties}
                  onClick={()=>paint({[zone]:dye[zone]===p.id?undefined:p.id})}>{!own&&<em>{p.price}</em>}</button>;})}
            </div>
          </div>
          <div className="ls-row"><h3>Muster</h3>
            <div className="ls-prints">
              <button type="button" className="ls-none" aria-label="Ohne Muster" aria-pressed={!dye.print} onClick={()=>{setZone('a');paint({print:undefined,b:undefined});}}/>
              {PRINTS.map(p=>{const own=isOwned('muster-'+p.id);
                return <button key={p.id} type="button" aria-pressed={dye.print===p.id} data-testid={`shop-muster-${p.id}`} data-own={own}
                  aria-label={`${p.name}${own?'':`, ${p.price} Münzen`}`} onClick={()=>{if(dye.print===p.id){setZone('a');paint({print:undefined,b:undefined});}else{
                    if(p.id==='regenbogen'||p.id==='glitzer')setZone('a');paint({print:p.id});}}}>
                  <Swatch kind={p.id} a={base} b={over}/>{!own&&<em>{(p.stars??0)>stars?`ab ${p.stars} ★`:p.price}</em>}</button>;})}
            </div>
          </div>
        </>:tab==='gadget'||tab==='pet'?<div className="ls-tiles">
          {(tab==='gadget'?GADGETS:PETS).map(g=>{
            const id=(tab==='gadget'?'ding-':'tier-')+g.id, on=bag[tab]===g.id;
            return <Tile key={g.id} id={id} ware={g} own={isOwned(id)} on={on} stars={stars} onPick={()=>pick({...bag,[tab]:on?null:g.id},false)}>
              <Picture name={id} size={66}/></Tile>;
          })}
        </div>:<div className="ls-tiles">
          {WEARS.filter(w=>w.slot===tab).map(w=>{
            const on=bag.outfit[tab as WearSlot]===w.id;
            return <Tile key={w.id} id={w.id} ware={w} own={isOwned(w.id)} on={on} stars={stars} onPick={()=>{
              const outfit={...bag.outfit};
              if(on)delete outfit[tab as WearSlot];else outfit[tab as WearSlot]=w.id;
              pick({...bag,outfit});
            }}><Picture name={w.id} size={66}/></Tile>;
          })}
        </div>}
      </div>
      <footer data-open={need.length>0}>
        <p role="status" data-testid="shop-note">{note||info?.hint||(need.length?need.map(id=>wareOf(id)!.name).join(' + '):'Anprobieren kostet nichts.')}</p>
        {need.length>0&&<>
          <button type="button" className="ls-back" data-testid="shop-back" onClick={back}>Zurücklegen</button>
          <button type="button" className="ls-buy" data-testid="shop-buy" data-short={short>0||missing>stars} onClick={buy}>
            {missing>stars?<>Ab {missing} Sternen</>:short>0?<>Noch {short}<Coin/></>:<>Kaufen<Coin/>{price}</>}
          </button>
        </>}
      </footer>
    </section>
  </div>;
}

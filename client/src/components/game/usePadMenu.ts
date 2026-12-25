import { useEffect, useState } from 'react';
import { learning, PAD, padButtons, padPlan, PadReader, pads, usedPads } from '../../game/gamepad';

// Every menu works with a controller: the stick moves from button to button,
// A presses, B goes back. Nothing in the menus has to know about it.
const want='button:not(:disabled),input:not(:disabled),select,textarea,summary,a[href]';

function stage():HTMLElement|null{
  const open=[...document.querySelectorAll<HTMLElement>('[role=dialog],[data-testid=quick-settings-panel]')].filter(e=>e.offsetParent!==null||e.getClientRects().length);
  return open.pop()??document.querySelector<HTMLElement>('[data-testid=title-overlay]');
}
const spots=(root:HTMLElement)=>[...root.querySelectorAll<HTMLElement>(want)].filter(e=>{const r=e.getBoundingClientRect();return r.width>4&&r.height>4;});

function go(root:HTMLElement,dx:number,dy:number){
  const all=spots(root),now=document.activeElement as HTMLElement|null;
  if(!all.length)return;
  if(!now||!all.includes(now)){(root.querySelector<HTMLElement>('[data-next=true]')??all[0]).focus();return;}
  if(dx&&now instanceof HTMLInputElement&&now.type==='range'){
    // Through the native setter, otherwise React does not see the new value.
    const v=Math.min(+now.max,Math.max(+now.min,+now.value+dx*(+now.step||.05)));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(now,String(v));
    now.dispatchEvent(new Event('input',{bubbles:true}));return;
  }
  const a=now.getBoundingClientRect(),ax=a.left+a.width/2,ay=a.top+a.height/2;
  let best:HTMLElement|null=null,least=1/0;
  for(const e of all){
    if(e===now)continue;
    const b=e.getBoundingClientRect(),x=b.left+b.width/2-ax,y=b.top+b.height/2-ay;
    const along=x*dx+y*dy;
    if(along<6)continue;
    // Rows and columns that overlap count as straight ahead.
    const aside=dx?Math.max(0,Math.max(a.top,b.top)-Math.min(a.bottom,b.bottom)):Math.max(0,Math.max(a.left,b.left)-Math.min(a.right,b.right));
    const cost=along+aside*3+Math.abs(x*dy)*.25+Math.abs(y*dx)*.25;
    if(cost<least){least=cost;best=e;}
  }
  best?.focus();
  best?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function back(root:HTMLElement){
  const title=root.dataset.testid==='title-overlay';
  if(title){root.querySelector<HTMLElement>('[data-testid=button-change-hero]')?.click();return;}
  const target=root.contains(document.activeElement)?document.activeElement!:root;
  for(const type of ['keydown','keyup'])target.dispatchEvent(new KeyboardEvent(type,{key:'Escape',bubbles:true}));
}

/** Returns a short note after a controller was found or lost. */
export function usePadMenu(){
  const [note,setNote]=useState('');
  useEffect(()=>{
    const reader=new PadReader();
    let raf=0,wait=0,last='',timer=0,scene:HTMLElement|null=null;
    const tick=()=>{
      raf=pads().length?requestAnimationFrame(tick):0;
      const root=stage();
      // A and B are printed on a pad with a known layout, and in menus they stay
      // what they are. Any other pad uses the buttons chosen for it.
      const mine=padButtons(),all=pads().map(p=>[p,reader.read(p,p.mapping==='standard'?padPlan:mine)!] as const);
      // All are read, so that the very first press counts; only pads in use are heard.
      const used=usedPads(),state=used.map(p=>all.find(([q])=>q.index===p.index)![1]);
      const hit=(known:number,chosen:number)=>state.some((s,i)=>s.press[used[i].mapping==='standard'?known:chosen]);
      if(!root||learning.on){scene=null;return;}
      if(root!==scene){scene=root;last='wait';}
      const x=state.find(s=>Math.abs(s.x)>.5)?.x??0,y=state.find(s=>Math.abs(s.y)>.5)?.y??0;
      const way=Math.abs(x)>Math.abs(y)?x>0?'r':'l':y>0?'d':y<0?'u':'';
      if(way!==last&&last!=='wait'){last=way;wait=24;if(way)move(root,way);}
      else if(way&&last!=='wait'&&--wait<0){wait=8;move(root,way);}
      if(!way)last='';
      if(hit(PAD.a,mine.jump)){
        const now=document.activeElement as HTMLElement|null;
        if(now&&root.contains(now)&&now.matches(want))now.click();else go(root,0,1);
      }else if(hit(PAD.b,mine.power))back(root);
    };
    const move=(root:HTMLElement,w:string)=>{document.documentElement.classList.add('has-pad');go(root,w==='r'?1:w==='l'?-1:0,w==='d'?1:w==='u'?-1:0);};
    const say=(t:string)=>{setNote(t);window.clearTimeout(timer);timer=window.setTimeout(()=>setNote(''),4200);};
    const on=()=>{say(usedPads().length>1?'Zweiter Controller ist da':'Controller ist da');if(!raf)raf=requestAnimationFrame(tick);};
    const off=()=>{say('Controller getrennt');reader.forget();};
    const silent=()=>say('Für den Ton einmal mit der Maus klicken');
    const mouse=()=>document.documentElement.classList.remove('has-pad');
    window.addEventListener('lf-silent',silent);window.addEventListener('gamepadconnected',on);window.addEventListener('gamepaddisconnected',off);window.addEventListener('pointerdown',mouse,true);
    if(pads().length)raf=requestAnimationFrame(tick);
    return()=>{cancelAnimationFrame(raf);window.clearTimeout(timer);window.removeEventListener('lf-silent',silent);window.removeEventListener('gamepadconnected',on);window.removeEventListener('gamepaddisconnected',off);window.removeEventListener('pointerdown',mouse,true);};
  },[]);
  return note;
}

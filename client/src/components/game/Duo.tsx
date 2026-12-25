import { useEffect, useRef } from 'react';
import type { Settings } from '../../game/storage';
import { usedPads } from '../../game/gamepad';
import { firefly, pointHelper } from '../../game/helper';
import { ToggleRow } from './SettingsPanel';

/** Funkel flutters on a small stage. */
export function FunkelStage({still,size=110}:{still:boolean;size?:number}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c=ref.current!.getContext('2d')!,k=Math.min(3,devicePixelRatio||1);
    c.canvas.width=c.canvas.height=size*k;
    let raf=0;
    const paint=(ms:number)=>{
      const t=ms*.06;
      c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,size,size);c.translate(size/2,size/2+4*Math.sin(t*.05));c.scale(size/54,size/54);
      const g=c.createRadialGradient(0,4,2,0,4,26);g.addColorStop(0,'rgba(255,238,140,.7)');g.addColorStop(1,'rgba(255,200,80,0)');
      c.fillStyle=g;c.fillRect(-27,-27,54,54);firefly(c,t,1,0,.35+.35*Math.sin(t*.04));
      if(!still)raf=requestAnimationFrame(paint);
    };
    paint(700);
    return()=>cancelAnimationFrame(raf);
  },[still,size]);
  return <canvas ref={ref} aria-hidden="true" style={{width:size,height:size}}/>;
}

export function DuoPanel({settings,onChange,touch}:{settings:Settings;onChange:(p:Partial<Settings>)=>void;touch:boolean}){
  const count=usedPads().length;
  const ways=[touch&&'Finger auf das Spielfeld legen und ziehen',!touch&&'Mit der Maus zeigen',!touch&&'Tasten I, J, K und L',
    count>1?'Zweiter Controller: Stick':'Mit zwei Controllern: der zweite'].filter(Boolean) as string[];
  return <div className="ld-duo">
    <div className="ld-top"><FunkelStage still={settings.reducedMotion}/>
      <p>Das ist <b>Funkel</b>. Die zweite Person fliegt damit voraus, holt Münzen, kitzelt Gegner und klopft an Blöcke. Fällt die Figur in ein Loch, trägt Funkel sie zurück.</p></div>
    <ToggleRow testId="toggle-duo" label="Zu zweit spielen" checked={settings.duo} onChange={duo=>onChange({duo})}/>
    <ul>{ways.map(w=><li key={w}>{w}</li>)}</ul>
    {(count>0||settings.duoSwap)&&settings.duo&&<ToggleRow testId="toggle-duo-swap" label="Erster Controller steuert Funkel" checked={settings.duoSwap} onChange={duoSwap=>onChange({duoSwap})}/>}
  </div>;
}

/** The whole picture is Funkel's touch pad. Stick and buttons lie above it. */
export function FunkelLayer({canvas}:{canvas:React.RefObject<HTMLCanvasElement|null>}){
  const finger=useRef<number|null>(null),rest=useRef(0);
  const at=(e:React.PointerEvent)=>{
    const r=canvas.current!.getBoundingClientRect();
    pointHelper((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,true);
    window.clearTimeout(rest.current);
    if(e.pointerType==='mouse')rest.current=window.setTimeout(()=>pointHelper(0,0,false),2500);
  };
  useEffect(()=>()=>{window.clearTimeout(rest.current);pointHelper(0,0,false);},[]);
  const free=(e:React.PointerEvent)=>{if(finger.current===e.pointerId){finger.current=null;pointHelper(0,0,false);}};
  return <div data-testid="funkel-layer" style={{position:'absolute',inset:0,zIndex:22,touchAction:'none'}}
    onPointerDown={e=>{if(e.pointerType==='mouse'||finger.current===null){finger.current=e.pointerId;try{e.currentTarget.setPointerCapture(e.pointerId);}catch{/* window fallback */}at(e);}}}
    onPointerMove={e=>{if(e.pointerType==='mouse'||finger.current===e.pointerId)at(e);}}
    onPointerUp={e=>{if(e.pointerType!=='mouse')free(e);else finger.current=null;}} onPointerCancel={free}/>;
}

import React, { useEffect, useRef } from 'react';
import { Pose } from '../../game/heroMotion';
import { HEROES, outfitKey, type Hero, type Outfit } from '../../game/outfit';
import { canPaint, drawPainted } from '../../game/renderer/heroPaint';
import { wardrobeReady } from '../../game/renderer/dresser';
import { wardrobeSheet } from '../../game/renderer/wear';
import { drawPet } from '../../game/satchel';
import type { Renderer } from '../../game/renderer';

// The painted hero from the game on a small stage of its own: in the shop, at
// the choice of the hero and on the card at the end of a level.
export type Mood='rest'|'walk'|'dance'|'cheer';
type Props={hero:Hero;outfit:Outfit;mood?:Mood;pet?:string|null;
  /** Counts up: the hero turns round once. */ turn?:number;
  /** Counts up: a jump for joy. */ joy?:number;
  /** Dragging turns the figure. */ grab?:boolean;
  still?:boolean;fps?:number;className?:string;label?:string};

const row=(hero:Hero)=>HEROES.indexOf(hero);
export const stage=(ctx:CanvasRenderingContext2D,pose:Pose,outfit:Outfit,time:number,still:boolean)=>({
  ctx,heroPose:pose,poseTime:time,time,stillScenery:still,lowCeiling:false,heroAnchor:{},heroFacing:1,playerFlipAngle:0,
  heroMantle:null,heroLight:0,currentTheme:'jungle',quality:'low',heroOutfit:outfit,
}) as unknown as Renderer;

const ready=()=>wardrobeReady()&&!!wardrobeSheet()?.naturalWidth;

export function HeroStage(props:Props){
  const canvas=useRef<HTMLCanvasElement>(null), now=useRef(props);
  now.current=props;
  const drag=useRef({on:false,x:0,angle:0,speed:0});
  useEffect(()=>{
    const cv=canvas.current;
    if(!cv)return;
    const c=cv.getContext('2d')!, pose=new Pose();
    let frame=0, last=0, time=Math.random()*400, dance=0, cheer=0, walk=0, spin=0, leap=0;
    let turned=now.current.turn??0, joyed=now.current.joy??0;
    const loop=(t:number)=>{
      frame=requestAnimationFrame(loop);
      const p=now.current;
      if(t-last<1000/(p.fps??60)-3||!ready()||!canPaint(row(p.hero)))return;
      const step=Math.min(4,last?(t-last)/16.67:1);last=t;
      const box=cv.clientWidth, tall=cv.clientHeight, dpr=Math.min(2,window.devicePixelRatio||1);
      if(!box||!tall)return;
      if(cv.width!==Math.round(box*dpr)||cv.height!==Math.round(tall*dpr)){cv.width=Math.round(box*dpr);cv.height=Math.round(tall*dpr);}
      time+=p.still?0:step;
      const near=(v:number,to:number)=>v+(to-v)*(1-.88**step);
      if((p.turn??0)!==turned){turned=p.turn??0;spin=-Math.PI*2;}
      if((p.joy??0)!==joyed){joyed=p.joy??0;leap=95;}
      spin=p.still?0:near(spin,0);leap=Math.max(0,leap-step);
      dance=near(dance,p.mood==='dance'&&!leap?1:0);walk=near(walk,p.mood==='walk'&&!leap?1:0);
      cheer=near(cheer,leap||p.mood==='cheer'?1:0);
      const d=drag.current;
      if(!d.on){d.angle+=d.speed*step;d.speed*=.94**step;if(Math.abs(d.speed)<.004&&!p.still)d.angle=near(d.angle,Math.round(d.angle/(Math.PI*2))*Math.PI*2);}
      Object.assign(pose,{dance,cheer,gait:walk,pace:walk*.45,lean:walk*.06,spin:spin+d.angle,
        beat:pose.beat+(dance||cheer?.13*step:0),cycle:(pose.cycle+.0165*step*walk)%1});
      const k=Math.min(tall/122,box/92);
      c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);
      c.setTransform(dpr*k,0,0,dpr*k,dpr*box/2,dpr*(tall-9*k));
      c.fillStyle='rgba(20,12,34,.26)';c.beginPath();c.ellipse(0,1,24-cheer*5*Math.abs(Math.sin(pose.beat)),4,0,0,Math.PI*2);c.fill();
      c.save();c.translate(-26,-80);
      drawPainted(stage(c,pose,p.outfit,time,!!p.still),row(p.hero),row(p.hero),52,80,0,false);
      c.restore();
      if(p.pet){c.save();c.translate(-32+2*Math.sin(time*.03),-76+4*Math.sin(time*.06));drawPet(c,p.pet,time,.95,cheer);c.restore();}
    };
    frame=requestAnimationFrame(loop);
    return()=>cancelAnimationFrame(frame);
  },[]);
  const grab=props.grab?{
    onPointerDown:(e:React.PointerEvent)=>{(e.target as Element).setPointerCapture?.(e.pointerId);Object.assign(drag.current,{on:true,x:e.clientX,speed:0});},
    onPointerMove:(e:React.PointerEvent)=>{const d=drag.current;if(!d.on)return;d.speed=(e.clientX-d.x)*.024;d.angle+=d.speed;d.x=e.clientX;},
    onPointerUp:()=>{drag.current.on=false;},onPointerCancel:()=>{drag.current.on=false;},
  }:{};
  return <canvas ref={canvas} className={props.className} role="img" aria-label={props.label} {...grab}
    style={{width:'100%',height:'100%',display:'block',...(props.grab?{touchAction:'none',cursor:'grab'}:{})}}/>;
}

/** One still picture, cut to the part that is for sale. */
const cuts={all:[0,-50,106],hair:[1,-72,50],top:[0,-40,48],bottom:[0,-22,46],shoes:[2,-8,40]} as const;
export function HeroCut({hero,outfit,cut,size}:{hero:Hero;outfit:Outfit;cut:keyof typeof cuts;size:number}){
  const canvas=useRef<HTMLCanvasElement>(null), key=outfitKey(outfit);
  useEffect(()=>{
    let timer=0;
    const paint=()=>{
      const cv=canvas.current;
      if(!cv)return;
      if(!ready()||!canPaint(row(hero))){timer=window.setTimeout(paint,120);return;}
      const c=cv.getContext('2d')!, [x,y,span]=cuts[cut], dpr=2, k=size/span*dpr;
      cv.width=cv.height=size*dpr;
      c.setTransform(k,0,0,k,cv.width/2-x*k,cv.height/2-y*k);
      c.translate(-26,-80);
      drawPainted(stage(c,new Pose(),outfit,60,true),row(hero),row(hero),52,80,0,false);
    };
    timer=window.setTimeout(paint,10);
    return()=>window.clearTimeout(timer);
  },[hero,key,outfit.hat,outfit.glasses,outfit.neck,outfit.back,cut,size]);
  return <canvas ref={canvas} style={{width:size,height:size,display:'block'}} aria-hidden="true"/>;
}

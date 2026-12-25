// Controllers. The browser names a pad only after its first button press, so
// there is nothing to set up: press a button and play.
import { getSettings } from './storage';

/** Numbers of the standard layout. */
export const PAD={a:0,b:1,x:2,y:3,lb:4,rb:5,lt:6,rt:7,back:8,start:9,up:12,down:13,left:14,right:15} as const;

// Everything a pad can report has one number: a button is itself, an axis is
// 100 + twice its number (one more towards plus), and the cross of old pads,
// a single value on the tenth axis, is 200 to 203 (up, right, down, left).
export const axisCode=(axis:number,plus:boolean)=>100+axis*2+(plus?1:0);
export const HAT=200;

/** What can be chosen in the settings. The numbers are the pad as delivered. */
export type PadAction='left'|'right'|'up'|'down'|'jump'|'power'|'run'|'super'|'dash'|'hook';
type Way='left'|'right'|'up'|'down';
export type PadPlan=Record<PadAction,number>;
export const padPlan:PadPlan={left:PAD.left,right:PAD.right,up:PAD.up,down:PAD.down,jump:PAD.a,power:PAD.b,run:PAD.x,super:PAD.y,dash:PAD.rb,hook:PAD.lb};
export const padActions=Object.keys(padPlan) as PadAction[];
/** Cross, old cross and stick steer without being chosen, until one of them gets another job. */
const usual:Record<Way,number[]>={left:[PAD.left,HAT+3,axisCode(0,false)],right:[PAD.right,HAT+1,axisCode(0,true)],up:[PAD.up,HAT,axisCode(1,false)],down:[PAD.down,HAT+2,axisCode(1,true)]};
/** The buttons in force: as delivered, or as chosen in the settings. */
export const padButtons=():PadPlan=>({...padPlan,...getSettings().padButtons});
/** While the settings wait for a button, no menu may react to it. */
export const learning={
  on:false,timer:0,
  start(){clearTimeout(this.timer);this.on=true;},
  /** A moment later, so that the button just learned does not press anything. */
  stop(){clearTimeout(this.timer);this.timer=window.setTimeout(()=>{this.on=false;},150);},
};

export interface PadState{
  x:number;y:number;
  /** Sideways without a half way, as on the cross. */ cross:number;
  /** Stick pushed to the rim. */ far:boolean;
  hold:Record<number,boolean>;press:Record<number,boolean>;
}

/** The old cross as directions, null when at rest or when there is none. */
function hat(pad:Gamepad):[number,number]|null{
  const v=pad.mapping==='standard'?undefined:pad.axes[9];
  if(v===undefined||v<-1.02||v>1.02)return null;
  const step=(v+1)*3.5,n=Math.round(step);
  if(Math.abs(step-n)>.1)return null;
  return[n>0&&n<4?1:n>4?-1:0,n===7||n<2?-1:n>2&&n<6?1:0];
}
/** Every number that is pressed or pushed right now. */
export function heldCodes(pad:Gamepad):Record<number,boolean>{
  const out:Record<number,boolean>={},h=hat(pad);
  pad.buttons.forEach((b,i)=>{if(b.pressed||b.value>.5)out[i]=true;});
  pad.axes.forEach((v,i)=>{if(Math.abs(v)>.5&&!(i===9&&pad.mapping!=='standard'))out[axisCode(i,v>0)]=true;});
  if(h){if(h[1]<0)out[HAT]=true;if(h[0]>0)out[HAT+1]=true;if(h[1]>0)out[HAT+2]=true;if(h[0]<0)out[HAT+3]=true;}
  return out;
}
const rest=(v:number)=>v<.24?0:Math.min(1,(v-.24)/.7);

/** Reads pads and remembers what was held before. */
export class PadReader{
  private before=new Map<number,Record<number,boolean>>();
  read(pad:Gamepad|undefined,plan:PadPlan=padButtons()):PadState|null{
    if(!pad)return null;
    const hold=heldCodes(pad),old=this.before.get(pad.index)??hold,press:Record<number,boolean>={};
    for(const k in hold)if(!old[k])press[k]=true;
    this.before.set(pad.index,hold);
    const taken=(code:number,way:Way)=>padActions.some(a=>a!==way&&plan[a]===code);
    let far=false;
    // One direction from all that steers it: [button or cross, stick].
    const way=(w:Way):[number,number]=>{
      let full=0,part=0;
      for(const code of new Set([plan[w],...usual[w]])){
        if(code!==plan[w]&&taken(code,w))continue;
        if(code>=100&&code<HAT){
          const v=(pad.axes[(code-100)>>1]??0)*(code&1?1:-1);
          part=Math.max(part,rest(v));
          if(v>.86&&(w==='left'||w==='right'))far=true;
        }else if(hold[code])full=1;
      }
      return[full,part];
    };
    const l=way('left'),r=way('right'),u=way('up'),d=way('down'),cross=r[0]-l[0];
    return{x:cross||r[1]-l[1],y:d[0]-u[0]||d[1]-u[1],cross,far,hold,press};
  }
  forget(){this.before.clear();}
}

// Windows often names more devices than there are controllers: a headset, a
// receiver, or the same pad twice. Whoever sits at a pad presses something, so
// a pad counts from its first press on, whatever its place in the list.
const seen=new Map<number,{id:string;hold:Record<number,boolean>;axes:number[];first:number;last:number;moved:number}>();
let clock=0;
function watch(all:Gamepad[]){
  let fresh=false;
  for(const pad of all){
    const hold:Record<number,boolean>={};
    pad.buttons.forEach((b,i)=>{if(b.pressed||b.value>.5)hold[i]=true;});
    let s=seen.get(pad.index);
    if(!s||s.id!==pad.id)seen.set(pad.index,s={id:pad.id,hold:{},axes:[...pad.axes],first:0,last:0,moved:0});
    for(const k in hold)if(!s.hold[k]){s.last=++clock;s.first||=clock;fresh=true;break;}
    s.hold=hold;
    if(!s.moved&&[0,1,9].some(i=>Math.abs((pad.axes[i]??0)-(s.axes[i]??0))>.5))s.moved=++clock;
  }
  for(const index of seen.keys())if(!all.some(p=>p.index===index))seen.delete(index);
  // The sound waits for a gesture, see audio_bootstrap.ts.
  if(fresh)window.dispatchEvent(new Event('lf-pad'));
}
export function pads():Gamepad[]{
  let all:Gamepad[]=[];
  try{all=[...(navigator.getGamepads?.()??[])].filter((p):p is Gamepad=>!!p&&p.connected);}catch{/* not allowed here */}
  watch(all);
  return all;
}
/** The pads somebody has touched, in the order of their first button press. */
export function usedPads():Gamepad[]{
  const late=1e9,rank=(p:Gamepad)=>{const s=seen.get(p.index);return s?.first||(s?.moved?late+s.moved:0);};
  return pads().filter(p=>rank(p)>0).sort((a,b)=>rank(a)-rank(b));
}
/** Which pad belongs to the hero, which to the helper. A single pad stays with
 *  the hero unless the two have swapped. Alone, the pad pressed last plays. */
export function seats():{hero?:Gamepad;helper?:Gamepad}{
  const s=getSettings(),used=usedPads();
  if(!s.duo){
    const last=(p:Gamepad)=>seen.get(p.index)?.last??0;
    return{hero:used.length?used.reduce((a,b)=>last(b)>last(a)?b:a):undefined};
  }
  return s.duoSwap?{hero:used[1],helper:used[0]}:{hero:used[0],helper:used[1]};
}
export function rumble(strength:number,ms:number){
  const pad=seats().hero as (Gamepad&{vibrationActuator?:{playEffect?(k:string,o:object):Promise<unknown>}})|undefined;
  try{pad?.vibrationActuator?.playEffect?.('dual-rumble',{duration:ms,strongMagnitude:Math.min(1,strength),weakMagnitude:Math.min(1,strength*.7)})?.catch(()=>{});}catch{/* not every pad can */}
}

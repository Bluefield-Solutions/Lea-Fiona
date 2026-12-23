// Controllers. The browser names a pad only after its first button press, so
// there is nothing to set up: press a button and play.
import { getSettings } from './storage';

export interface PadState{x:number;y:number;/** Stick pushed to the rim. */ far:boolean;hold:boolean[];press:boolean[]}
/** Numbers of the standard layout. */
export const PAD={a:0,b:1,x:2,y:3,lb:4,rb:5,lt:6,rt:7,back:8,start:9,up:12,down:13,left:14,right:15} as const;

const rest=(v:number)=>Math.abs(v)<.24?0:Math.sign(v)*Math.min(1,(Math.abs(v)-.24)/.7);

/** Reads one pad after the other and remembers what was held before. */
export class PadReader{
  private before=new Map<number,boolean[]>();
  read(slot:number):PadState|null{
    const all=pads(),pad=all[slot];
    if(!pad)return null;
    const hold=pad.buttons.map(b=>b.pressed||b.value>.5),old=this.before.get(pad.index)??hold;
    this.before.set(pad.index,hold);
    const cross=(a:number,b:number)=>(hold[b]?1:0)-(hold[a]?1:0);
    return{x:cross(PAD.left,PAD.right)||rest(pad.axes[0]??0),y:cross(PAD.up,PAD.down)||rest(pad.axes[1]??0),far:Math.abs(pad.axes[0]??0)>.86,hold,press:hold.map((h,i)=>h&&!old[i])};
  }
  forget(){this.before.clear();}
}
export function pads():Gamepad[]{
  try{return[...(navigator.getGamepads?.()??[])].filter((p):p is Gamepad=>!!p&&p.connected);}catch{return[];}
}
/** Which pad belongs to the hero, which to the helper. A single pad stays with
 *  the hero unless the two have swapped. */
export function seats():{hero:number;helper:number}{
  const s=getSettings();
  if(!s.duo)return{hero:0,helper:-1};
  return s.duoSwap?{hero:1,helper:0}:{hero:0,helper:1};
}
export function rumble(strength:number,ms:number){
  const pad=pads()[seats().hero] as (Gamepad&{vibrationActuator?:{playEffect?(k:string,o:object):Promise<unknown>}})|undefined;
  try{pad?.vibrationActuator?.playEffect?.('dual-rumble',{duration:ms,strongMagnitude:Math.min(1,strength),weakMagnitude:Math.min(1,strength*.7)})?.catch(()=>{});}catch{/* not every pad can */}
}

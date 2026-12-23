import { preview } from '../../game/renderer/worldArt';
import { LEVELS } from '../../game/level';
import jungleValley from '@assets/jungle-valley.webp';
import { AdventureIcon } from './AdventureIcon';
import { Picture } from './HeroShop';

/** The painted view of a world as a CSS background. */
export const worldPicture=(theme:string)=>(preview(theme)??`url(${jungleValley}) center / cover`).replace(' / 100% 300%',' / auto 300%');

/** A small cut-out of it for the map and the stickers. The big paintings would
 *  all have to be decoded at once there, and the picture stood still for it. */
const small=import.meta.glob('@assets/map-*.webp',{eager:true,import:'default'}) as Record<string,string>;
const thumbs=new Map(Object.entries(small).map(([k,v])=>[k.match(/map-(.+)\.webp/)![1],v]));
export const worldThumb=(theme:string)=>`url(${thumbs.get(theme)??thumbs.get('jungle')}) center / cover`;

// A sticker is a round picture of its world or a painted piece from the shop.
const worlds:Record<string,string>={world_clear:'jungle',meadow_clear:'bluefield',school_cleared:'school',turnen_clear:'gym',wiese_clear:'bluefield'};
const pictures:Record<string,string>={
  first_steps:'schuh',coin_hoard:'ding-magnet',combo:'brille-stern',no_hit_clear:'ding-blase',speedrun_clear:'ding-kompass',wall_jump:'ruecken-rucksack',
  first_special:'ding-klee',half_worlds:'hals-medaille',plush_all_forms:'hut-party',double_jump:'ruecken-fee',super_collector:'hut-krone',
  milestone_5:'ding-ballon',milestone_10:'hut-party',plush_teddy:'hals-schal',plush_hase:'hut-schleife',plush_stern:'tier-sternchen',plush_kuschelband:'hals-fliege',
};
const pool=['brille-stern','hut-krone','ding-herz','ding-klee','hut-zylinder','ruecken-umhang','ding-schirm','hut-einhorn','hals-kette'];
export function Badge({id,size=64,on=true}:{id:string;size?:number;on?:boolean}){
  const theme=worlds[id]??LEVELS.find(l=>id===l.theme+'_clear'||id==='coins_'+l.theme)?.theme, coin=id.startsWith('coins_');
  let sum=0;for(const c of id)sum+=c.charCodeAt(0);
  return <span className="lb-badge" data-on={on} aria-hidden="true" style={{width:size,height:size}}>
    {theme?<i style={{background:worldThumb(theme)}}/>:<Picture name={pictures[id]&&pictures[id]!=='schuh'?pictures[id]:pool[sum%pool.length]} size={size*.74}/>}
    {theme&&on&&<em style={{fontSize:size*.3}}>{coin?<u className="ls-coin"/>:<AdventureIcon name="score"/>}</em>}
    {!on&&<em style={{fontSize:size*.34}}><AdventureIcon name="lock"/></em>}
  </span>;
}
/** Paper that rains down at a feast. */
export function Confetti({n}:{n:number}){
  const paint=['#ffd34d','#ff6f91','#57c8f0','#76d275','#b388eb','#ff9f45'];
  return <>{Array.from({length:n},(_,i)=><span key={i} className="lf-confetti lb-paper" aria-hidden="true" style={{
    left:(i*37+7)%100+'%',width:8+i%4*3,height:12+i%3*5,background:paint[i%6],borderRadius:i%3?2:'50%',
    animationDuration:2.4+i%5*.5+'s',animationDelay:i%8*.13+'s',['--lf-cspin' as string]:(i%2?1:-1)*(420+i%3*180)+'deg'}}/>)}</>;
}

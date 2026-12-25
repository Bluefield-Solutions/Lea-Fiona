import { EntityType as E, TileType as T, TILE_SIZE as U } from '../constants';
import type { Act, Stop } from './kit';
import type { Bloom, Crumble, Skin, Stream, WonderPlan } from './devices';

// The acts of the courses. Each begins with four and ends with seven columns
// of calm floor. Whoever falls into a gap has made a mistake that could be
// seen coming; the crystal always asks for a little more than the way itself.

type Liquid='water'|'lava'|'air';
type Way=[x:number,h:number,w:number][];

/** Rolling rival on the lower road, see pursuit.ts. Fixed layout. */
export const bridge={start:9,width:21,height:3,trigger:5,finish:34} as const;
export const chase=():Act=>[42,k=>{
  k.shelf(5,1,3);k.shelf(bridge.start,bridge.height,bridge.width);k.shelf(30,bridge.height,4);
  k.coins(5,1,3);k.coins(9,3,3);k.coins(28,3,2);k.coins(14,3,5,1.4);k.coins(22,3,4,1.4);
  k.gem(31,3);
  if(k.r>=1)k.pillar(16,1);
  if(k.r>=2)k.pillar(24,1);
  k.quiet(0,42);
}];

// ---- Swinging and flying -------------------------------------------------
export const vines=(liquid:Liquid='air',second=false):Act=>[second?50:44,k=>{
  k.shelf(6,2,4);k.coins(6,2,4);
  const xs=second?[13,20,27,34]:[13,20.5,28];
  k.gap(12,k.by(8,12,xs.length*7-6,xs.length*7-6),liquid);
  for(const x of xs)k.rope(x);
  for(let i=1;i<xs.length;i++)k.coins(xs[i]-5.5,4,4,1.5);
  const land=xs[xs.length-1]+5;
  k.shelf(land,4,5);k.gem(land+3,4);
  if(k.r===0)k.shelf(16,1,2);
}];
export const hoops=():Act=>[46,k=>{
  k.shelf(5,2,4);k.gap(11,k.by(7,10,12,13));
  for(const x of [12,18.5,25])k.ring(x);
  k.coins(13,4,4,1.6);k.coins(19.5,4,4,1.6);k.coins(26,4,3,1.4);k.shelf(32,4,5);k.gem(34,4);
}];
export const cannons=(liquid:Liquid='air',form:0|1|2=0):Act=>[form===1?56:48,k=>{
  k.shelf(4,2,3);k.coins(4,2,3);
  if(form===0){k.gap(12,20,liquid);k.barrels([[10,1.3],[17,6.5,.5],[24,2.8,.6],[29,8.5],[37,1.4]]);k.shelf(22,8,4);k.gem(23,8);}
  // Up into the tree tops and all the way down again.
  else if(form===1){k.gap(12,29,liquid);k.barrels([[10,1.3],[13,8.2],[20,11.6,.6],[27,7.2,.7],[33,12,.5],[45,1.4]]);k.shelf(22,13,3);k.gem(23,13);}
  else{k.gap(12,21,liquid);k.barrels([[10,1.3],[20,1.8,.5],[20,8.6,.7],[30,8.6],[37,1.4]]);k.shelf(23,11,4);k.gem(25,11);}
}];
export const bouncers=(liquid:Liquid='air'):Act=>[44,k=>{
  const n=k.by(0,16,20,22);
  if(n)k.gap(10,n,liquid);
  k.shelf(5,2,4);
  for(const [x,h] of [[12.5,1.2],[17.5,2],[22.5,1.4],[27.5,2.2]])k.bumper(x,h);
  k.coins(13,5,4,1.6);k.coins(19,5,4,1.6);k.coins(24,5,4,1.6);
  k.shelf(18,9,4);k.gem(20,9);k.shelf(32,2,4);
}];

// ---- Rides ----------------------------------------------------------------
const lines:[number,number][][]=[
  [[9,0],[17,4],[26,1],[35,6],[42,3],[48,1]],
  [[9,0],[20,0],[26,5],[34,5],[40,1],[48,1]],
  [[9,0],[15,7],[25,9],[33,4],[41,8],[48,1]],
];
export const ride=(skin:Skin,form=0,liquid:Liquid='air',hop=0):Act=>[62,k=>{
  const way=hop?[[9,0],[48,0]] as [number,number][]:lines[form],wide=4;
  k.gap(9,43,liquid);k.ride(way,wide,skin,undefined,hop);
  // Coins run along the track, now and then one jump above it.
  for(let i=1;i<way.length;i++){
    const [a,b]=[way[i-1],way[i]],n=Math.max(3,Math.round((b[0]-a[0])*.45)*(hop?1:1));
    for(let q=0;q<n;q++){
      const u=(q+.5)/n,x=a[0]+(b[0]-a[0])*u,h=a[1]+(b[1]-a[1])*u;
      k.item(E.COIN,x+wide/2,h+1.5+(hop?2.4*Math.abs(Math.sin((x-9)/39*Math.PI*6)):i%2?0:2.1*Math.sin(u*Math.PI)));
    }
  }
  const at=way[Math.min(way.length-1,2)];
  k.gem(hop?28:at[0]+wide/2-1,at[1]+(hop?5:3.4));
  if(k.r>0&&!hop){
    k.flail(way[1][0]+5,way[1][1]-3,2.4);
    if(k.r>1)k.flail(way[3][0]+4,way[3][1]-3,2.4,0,undefined,2);
  }
  k.quiet(4,58);
}];
// ---- On rails ---------------------------------------------------------------
/** Broken rails: the car leaps over the holes by itself, the hero jumps for more. */
export const leaps=(skin:Skin='cart',liquid:Liquid='air',form=0):Act=>[64,k=>{
  k.gap(9,46,liquid);
  const r=k.rails(form?[[9,0],[17,5],[22,3],[29,5,'leap',2.4],[34,1],[40,3],[46,1,'leap',2.6],[51,1]]:
    [[9,0],[15,3],[19,2],[25,2,'leap',2],[31,6],[36,4],[43,4,'leap',2.6],[51,1]],4,skin);
  k.overRails(r,0,10,15,4);k.overRails(r,0,19,25,5,.6);k.overRails(r,0,form?30:26,form?34:31,4);k.overRails(r,0,form?40:36,form?46:43,6,.6);
  // The crystal hangs over a crest: one jump out of the car and back into it.
  k.gem(form?18:32,form?9:10);
  if(k.r>0)k.flail(form?36:22,form?-3:-2,2.4);
  if(k.r>1)k.flail(form?25:34,form?0:1,2.4,0,undefined,2);
  k.quiet(4,60);
}];
/** Once or twice head over heels. The last world is short, so its run-out is too. */
export const loops=(skin:Skin='cart',liquid:Liquid='air',form=0):Act=>[form?70:skin==='comet'?60:62,k=>{
  k.gap(9,form?53:45,liquid);
  const r=form?k.rails([[9,0],[14,3],[18,1],['loop',4.2],[25,1],['loop',3.6],[33,2],[40,6],[45,2],[51,2,'leap',2.2],[58,1]],4,skin):
    k.rails([[9,0],[15,4],[21,1],['loop',4.6],[28,1],[35,5],[42,2],[50,1]],4,skin);
  k.overRails(r,0,10,form?14:15,4);k.overRails(r,0,form?34:29,form?40:35,5,.5);k.overRails(r,0,form?45:36,form?51:42,5);
  k.gem(form?41:36,form?10:9);
  if(k.r>1)k.flail(form?47:43,form?-3:-2,2.4,0,undefined,2);
  k.quiet(4,form?66:58);
}];
/** The rail is broken twice: the car trembles, then it plunges. Leap to the next one in time. */
export const relay=(skin:Skin='cart',liquid:Liquid='air'):Act=>[70,k=>{
  k.gap(9,53,liquid);
  const a=k.rails([[9,0],[14,3],[18,1],['loop',4.2],[25,1],[28,2]],4,skin,undefined,true),
    b=k.rails([[34.4,2],[39,5],[43,3.4]],4,skin,undefined,true),c=k.rails([[49.4,3.4],[53,4.4],[58,1]],4,skin);
  k.overRails(a,0,10,14,4);k.overRails(b,0,35.4,42,5,.4);k.overRails(c,0,50,57,5);
  // Coins show the arc of the two leaps.
  for(const [x,h] of [[32.2,5.2],[33.6,5.6],[35,5.2],[47.2,6.6],[48.6,7],[50,6.6]])k.item(E.COIN,x,h);
  k.gem(40,9.4);k.quiet(4,66);
}];
/** Jump at the lamp and the points send the car along the upper line. */
export const points=(skin:Skin='cart',liquid:Liquid='air',form=0):Act=>[66,k=>{
  k.gap(9,48,liquid);
  if(form)k.dark(6,54,.7);
  const start:Stop[]=[[9,0],[14,2],[21,2]],r=k.rails([...start,[27,0],[33,1],[39,0],[46,2],[53,1]],4,skin,
    {stops:[...start,[28,7],[34,7],...(form?[[40,7,'leap',2]] as Stop[]:[[40,9]] as Stop[]),[47,4],[53,1]],fork:21,lamp:[19.5,6.4]});
  k.overRails(r,0,10,14,3);k.overRails(r,0,27,39,6);k.overRails(r,1,27,41,11,.4);k.overRails(r,0,46,51,4);
  k.gem(36,form?10:11);k.quiet(4,62);
}];
/** A cable car over the abyss, change of car on the pylon. */
export const cableway=(liquid:Liquid='air',form=0):Act=>[62,k=>{
  const top=form?5:7;
  k.gap(9,19,liquid);k.gap(33,19,liquid);
  // A pylon of rock in the middle of the way. No ledge at its foot: nobody would get away from there.
  k.pillar(28,top,5);
  const a=k.rails([[9,0],[13,1],[24,top]],4,'gondola'),b=k.rails([[33,top],[38,form?7:9],[48,1]],4,'gondola');
  k.overRails(a,0,10,22,7,.5);k.overRails(b,0,34,46,8,.5);
  k.gem(30,top+3.4);k.coins(28,top+.4,4);k.quiet(4,58);
}];
/** Glass tubes. At the fork the upper mouth asks for a jump and pays for it. */
export const tubes=(liquid:Liquid='air',form=0):Act=>[60,k=>{
  k.gap(12,16,liquid);k.gap(34,16,liquid);
  if(form){
    // Down below the floor and out again like a cork.
    k.tube([[9.5,1.05],[12,1.2],[14.4,4.2],[16.6,8],[20.4,9.2],[22.6,6],[24.6,3.6],[26.4,2.6],[28.3,2]]);
    k.pillar(29,1,2);k.shelf(29,4,4);k.tube([[32,1.05],[35,1.4],[38,4],[42,1],[46,1.6],[49.4,2.4]]);
    k.tube([[34,5.1],[36.6,5.5],[39.4,9.4],[42.6,11.6],[46,10],[46.6,6.6],[48.4,4],[51.6,2.8]],1.4);
    k.gem(30,7);
  }else{
    k.tube([[9.5,1.05],[12,1.2],[16,4],[19,1.6],[22,4],[26,3],[28.3,2]]);
    k.pillar(29,1,2);k.tube([[32,1.05],[35,1.2],[39,3.6],[43,.6],[46,1.6],[49.4,2.2]]);
    k.shelf(29,4,4);k.tube([[34,5.1],[36.6,5.5],[38.6,8.6],[41.6,10.8],[45,9.2],[46.2,5.8],[48.2,3.6],[51.4,2.8]],1.4);
    k.gem(30,7);
  }
  k.quiet(6,54);
}];
export const traffic=(skin:Skin,liquid:Liquid,form=0):Act=>[form?52:46,k=>{
  const v=k.by(1.1,1.5,1.9,2.3),w=k.by(9,11,12,12);
  k.gap(9,w,liquid);k.convoy(9,w,1,2,k.r<2?4:3,skin,v);k.coins(11,3,5,1);
  const b=9+w+5;
  k.gap(b,w,liquid);k.convoy(b,w,form?3:1,2,k.r<2?4:3,skin,form?v*.8:-v*.8);k.coins(b+2,form?5:3,5,1);
  if(form)k.shelf(b-3,2,3);
  k.shelf(b+4,6,4);k.gem(b+6,6);
}];
export const ferry=(liquid:Liquid='air',form=0):Act=>[46,k=>{
  k.gap(9,24,liquid);
  if(form){k.deck(10,3,true,2);k.shelf(16,5,4);k.deck(22,5,true,2.4);k.deck(28,2,false,1.5);k.shelf(19,9,4);k.gem(20,9);k.coins(16,5,4);}
  else{k.deck(11,1,false,1.5);k.deck(18,3,true,1.6);k.deck(25,3,false,2);k.shelf(24,7,5);k.gem(27,7);k.coins(17,6,4,1);}
  if(k.r===0)k.shelf(form?13:15,1,2);
}];

// ---- Blocks that change ----------------------------------------------------
export const beat=(mode:'beat'|'jump',liquid:Liquid='air',form=0):Act=>[46,k=>{
  const n=k.by(3,4,5,5),w=k.by(4,3,3,2),step=5;
  k.gap(8,n*step+1,liquid);
  const first=mode==='jump'?1:0;
  k.swap(Array.from({length:n},(_,i)=>[8+i*step+(form&&i%2?1:0),form?[1,3,4,3,1][i]:1+i%2,w,(i+first)%2] as [number,number,number,number]),mode,k.by(110,96,84,74));
  for(let i=0;i<n;i++)k.coins(8.4+i*step,(form?[1,3,4,3,1][i]:1+i%2)+1.2,2);
  k.shelf(17,form?8:6,3);k.gem(18,form?8:6);
}];
export const circuits=(form=0):Act=>[54,k=>{
  const w=k.by(8,9,11,12);
  k.gap(9,w);k.gap(15+w,w);
  const b=9+w,c=15+w;
  if(form)k.swap([[9,1,3,1],[13,3,w-5,1],[c,2,4,0],[c+5,4,w-5,0]],'pad',0,[[6.5,0],[b+3,0]]);
  else k.swap([[9,0,w,1],[c,0,w,0]],'pad',0,[[6.5,0],[b+3,0]]);
  k.coins(10,form?4:1.4,5,1);k.coins(c+1,form?4:1.4,5,1);
  k.shelf(b+1,5,4);k.gem(b+3,5);
  if(k.r>1)k.stamp(b+3,8,0,60);
}];
export const crumbling=(skin:Crumble['skin'],liquid:Liquid='air',form=0):Act=>[46,k=>{
  k.gap(8,27,liquid);
  const way:Way=form?[[8,1,3],[13,3,3],[18,5,4],[24,3,3],[29,1,4]]:[[8,1,6],[16,1,5],[23,2,4],[29,1,5]];
  k.crumble(way,skin);
  for(const [x,h,w] of way)k.coins(x,h+.2,w-1);
  k.shelf(form?19:24,form?9:6,3);k.gem(form?20:25,form?9:6);
}];
/** The first step lies flush with the brink: whoever just walks on is carried.
 *  One tile higher the hero walked underneath it and fell. */
export const growing=(skin:Bloom['skin'],form=0,liquid:Liquid='air'):Act=>[50,k=>{
  k.gap(9,27,liquid);
  const w=k.by(4,3,3,2),way:Way=form?[[9,0,w],[14,3,w],[19,6,w],[24,9,w+1],[31,5,w]]:[[9,0,w],[14,3,w],[20,2,w],[25,4,w],[31,2,w]];
  k.bloom(6,1.6,way,skin,k.by(9,8,7,6),k.r>1?230:0);
  for(const [x,h] of way)k.coins(x,h+.3,2);
  k.shelf(form?24:20,form?13:6,3);k.gem(form?25:21,form?13:6);
}];

// ---- Up -------------------------------------------------------------------
export type Climb='shelf'|'leaf'|'ice'|'star'|'crumble'|'swap'|'beat'|'wind'|'lifts'|'bounce'|'ropes';
/** A wall that can only be crossed over its top. */
export const tower=(kind:Climb,form=0):Act=>{
  return [54,k=>{
    const timed=kind==='beat'||kind==='swap',rise=timed?3:k.by(3,3,4,4),n=timed?k.by(3,4,4,5):k.by(3,4,3,4),w=k.by(4,4,3,3),gapX=form===1?5:4;
    const way:Way=Array.from({length:n},(_,i)=>[6+i*gapX+(form===2&&i%2?1:0),(i+1)*rise-(form===2&&i%2?1:0),w]);
    const top=n*rise,wall=kind==='bounce'?26:6+n*gapX+1;
    k.pillar(wall,top,4);
    switch(kind){
      case 'leaf':case 'ice':case 'star':k.bloom(5,1.6,way,kind==='star'?'star':kind,8);break;
      case 'crumble':k.crumble(way,'rock');break;
      case 'swap':k.swap(way.map(([a,b,c],i)=>[a,b,c,(i+1)%2]),'jump');break;
      case 'beat':k.swap(way.map(([a,b,c],i)=>[a,b,c,i%2]),'beat',k.by(120,104,92,84));break;
      case 'lifts':k.deck(7,Math.ceil(top/3),true,Math.floor(top/3)-1);k.shelf(12,Math.ceil(top*.55),4);k.deck(17,Math.ceil(top*.72),true,Math.floor(top/3)-1);break;
      case 'bounce':{
        // From spring to spring, each landing within reach of a plain bounce.
        const m=Math.ceil((top-1)/6),each=(top-1)/m,far=(wall-10)/m;
        for(let i=0;i<m;i++){
          const x=Math.round(10+i*far),low=Math.round(i*each),high=Math.round((i+1)*each);
          k.pad(x-2,low);k.coins(x-2,high+1,1);k.shelf(x,high,i<m-1?Math.round(far)+1:wall-x);
        }
        break;}
      case 'ropes':k.shelf(6,2,3);k.quiet(8,10);for(let h=1;h<top+4;h++){k.tile(11,h,T.ROPE);k.step(11,h);}k.shelf(12,top,wall-12);break;
      default:for(const [a,b,c] of way)k.shelf(a,b,c);
        if(kind==='wind')k.stream(5,wall-3,1,top+5,k.by(.7,1,1.4,1.7),120);
    }
    if(kind!=='bounce'&&kind!=='lifts'&&kind!=='ropes')for(const [a,b] of way)k.coins(a+.5,b+.3,2);
    k.gem(wall+2,top+2);
    // The way down is a rain of coins.
    k.trail(wall+4,top+1,wall+13,2,7);
    k.shelf(wall+7,Math.round(top/2),3);
  }];
};
export const flood=(form=0):Act=>[52,k=>{
  const h=12,way:Way=form?[[11,3,4],[17,5,3],[21,8,3],[26,10,4]]:[[10,3,5],[15,6,4],[20,9,4],[25,11,4]];
  k.block(5,4,2,10);k.pillar(30,h,3);
  k.lava(7,23,h-1.2,k.by(.34,.5,.66,.84),[[5,1,3],[6,1,3]]);
  for(const [x,y,w] of way){k.shelf(x,y,w);k.coins(x+.5,y+.3,2);}
  k.gem(31,h+1);k.trail(33,h,42,2,7);k.quiet(4,46);
}];
export const canopy=():Act=>[46,k=>{
  k.ladder(7,6);k.pillar(18,k.r<2?1:2);k.shelf(8,3,6);k.shelf(15,6,6);k.coins(15,6,5);
  k.deck(23,6,false);k.shelf(29,6,k.by(7,6,5,4));k.shelf(30,10,4);k.coins(24,8,4,1);k.gem(32,10);k.ladder(36,6);
}];
export const mountain=(form=0):Act=>[54,k=>{
  // Over the top or through the middle.
  const roof=form?5:4;
  k.block(14,roof,20,form?2:3);k.shelf(8,2,3);k.shelf(11,roof+(form?0:1),3);
  if(form){k.shelf(18,roof+4,4);k.coins(18,roof+4,4);}
  k.coins(20,roof+(form?2:3),5,1);k.gem(form?20:30,roof+(form?5:3));
  k.coins(17,1,4);k.secret(26,1);k.gift(23,roof-(form?0:0),'magnetBlocks');
  k.shelf(34,roof,3);k.shelf(38,2,3);
}];

// ---- Air and water ---------------------------------------------------------
export const winds=(skin:Stream['skin'],liquid:Liquid='air',form=0):Act=>[48,k=>{
  const w=k.by(5,4,4,3),way:Way=form?[[9,2,w],[15,4,w],[21,6,w],[27,8,w],[33,4,w]]:[[9,2,w],[16,3,w],[23,2,w],[30,4,w]];
  k.gap(8,30,liquid);for(const [x,h,n] of way){k.shelf(x,h,n);k.coins(x+.4,h+.2,n-1);}
  k.stream(7,32,-1,14,k.by(.6,1,1.5,1.9),k.by(150,130,115,105),skin);
  k.shelf(form?21:23,form?11:6,3);k.gem(form?22:24,form?11:6);
}];
export const floats=(liquid:Liquid='air',form=0):Act=>[48,k=>{
  k.field('float',5,34,14);
  if(form===2){
    // A slalom without weight: over the towers, under what hangs down.
    const wide=k.by(6,5,4,4),posts=k.by(3,3,4,4);
    for(let i=0;i<posts;i++){
      const x=9+i*k.by(9,8,6,6);
      if(i%2){k.block(x,wide,2,13-wide,true);k.coins(x-1,1,3);}
      else{k.pillar(x,k.by(3,4,4,5));k.coins(x-1,k.by(5,6,6,7),3,1);}
    }
    k.shelf(33,8,4);k.gem(34,8);
    return;
  }
  k.gap(10,k.by(16,20,24,25),liquid);
  const w=k.by(4,4,3,3);
  for(const [x,h] of form?[[13,3],[21,7],[29,4]]:[[14,4],[23,3],[31,6]]){k.shelf(x,h,w);k.coins(x,h,w-1);}
  if(form)k.deck(25,10,false,2);else k.deck(18,8,true,1.5);
  k.shelf(form?31:24,form?10:9,4);k.gem(form?32:25,form?10:9);
}];
export const ebb=(form=0):Act=>[52,k=>{
  // The way along the bottom opens at low tide, the posts stand all the time.
  k.dig(8,30,1);k.dig(10,26,2);k.dig(12,22,3);
  k.tide(8,30,-2.7,form?2.2:1.3,k.by(620,540,470,420));
  for(const [x,h] of form?[[13,2],[19,4],[26,3],[32,2]]:[[13,1],[19,2],[25,2],[31,1]]){k.shelf(x,h,k.by(4,3,3,2));k.coins(x+.2,h+.2,2);}
  k.coins(14,-3,9);k.coins(26,-3,4);k.secret(24,-3);k.shelf(19,form?8:6,4);k.gem(20,form?8:6);
}];
export const flipped=(form=0):Act=>[50,k=>{
  const w=form?31:28,high=form?10:9;
  k.gap(9,w-2);k.flip(8,w,high);
  k.coins(12,high-2,4);k.coins(20,high-3,5,-1);k.coins(28,high-2,4);
  // What hangs from the ceiling has to be jumped, head down.
  for(const [x,h,n] of form?[[14,1,2],[19,2,2],[25,1,3],[31,2,2]]:[[16,1,2],[24,2,2],[30,1,2]])
    if(k.r||h<2)k.block(x,high-h,n,h,true);
  if(k.r>1)k.shelf(form?28:20,high-1,1,T.SPIKE);
  k.gem(form?22:20,high-4.6);k.quiet(4,w+8);
}];
export const lamps=():Act=>[58,k=>{
  k.dark(2,52);k.gap(9,16);k.gap(30,16);
  const w=k.by(4,3,3,2);
  k.bloom(6,1.8,[[9,0,w],[14,3,w],[19,2,w]],'star',14,0,true);
  k.bloom(27,1.8,[[30,0,w],[35,3,w],[40,6,w]],'star',14,0,true);
  k.coins(14,3.3,2);k.coins(35,4.3,2);k.shelf(33,8,4);k.gem(34,8);k.coins(41,6.4,2);
}];

// ---- Things to dodge -------------------------------------------------------
export const balls=(form=0):Act=>[50,k=>{
  const xs=k.by([14,28],[12,22,32],[11,20,29,37],[10,18,26,34]);
  for(let i=0;i<xs.length;i++){k.flail(xs[i],form?6:4,form?4.4:2.7,form?1.15:0,undefined,i*1.4);k.coins(xs[i]+3.5,1,3);}
  k.shelf(16,3,3);k.shelf(20,7,6);k.gem(22,7);k.gift(6,5,'shieldBlocks');k.quiet(8,32);
}];
export const stamps=(belt:0|1|-1=0,form=0):Act=>[50,k=>{
  if(form){
    // The hammers fall on a flight of steps, one beat after the other.
    const n=k.by(3,3,4,4),rise=k.by(1,2,2,2),w=k.by(8,7,6,6);
    for(let i=0;i<n;i++){
      const x=8+i*w,h=(i+1)*rise;
      k.pillar(x,h,w);k.stamp(x+w-4,h+8,h,i*40);k.coins(x,h+1,2);
    }
    const end=8+n*w;
    k.gem(end-1,n*rise);k.trail(end,n*rise+1,end+7,2,5);k.quiet(6,n*w+4);
    return;
  }
  const xs=k.by([14,28],[13,22,31],[12,20,28,36],[12,19,26,33]);
  xs.forEach((x,i)=>k.stamp(x,8,0,i*47));
  for(const x of xs)k.coins(x+3,1,2);
  if(belt){k.stream(8,33,-.2,.6,belt*k.by(.8,1.3,1.8,2.2),0,'belt');}
  k.shelf(16,4,2);k.shelf(23,4,2);k.shelf(24,10,4);k.pad(xs[1]+4);k.gem(26,10);k.quiet(8,34);
}];
export const sleeper=(form=0):Act=>[form?60:52,k=>{
  const w=form?46:38;
  k.watcher(7,w,6.4);
  for(const [x,h] of form?[[13,1],[20,2],[28,1],[36,2],[43,1]]:[[14,1],[23,2],[33,1]])k.pillar(x,h,2);
  k.coins(9,1,4);k.coins(17,1,4);k.coins(27,1,4);
  if(form){k.gap(24,k.by(2,2,3,3),'lava');k.gap(39,k.by(2,2,3,3),'lava');}
  k.shelf(form?29:24,6,4);k.gem(form?31:26,6);k.quiet(6,w+3);
}];

// ---- Rhythm of the feet -----------------------------------------------------
export const hills=(form=0):Act=>[46,k=>{
  const list=form?[[5,15,3],[22,13,2]]:[[5,13,2],[20,17,3]];
  for(const [x,w,h] of list)k.hill(x,w,h);
  k.coins(form?9:8,form?4:3,7,1);k.coins(26,form?3:4,6,1);k.shelf(form?14:26,7,5);k.gem(form?16:28,7);
}];
export const vaults=():Act=>[46,k=>{
  for(const [x,h] of [[7,1],[13,2],[19,3],[33,2]])k.pillar(x,h);
  k.coins(12,3,4,1);k.shelf(24,5,4);k.shelf(29,7,4);k.gem(31,7);k.coins(24,5,3);
}];
export const stairs=():Act=>[50,k=>{
  for(let i=0;i<4;i++)k.pillar(6+i*3,i+1,3);
  k.shelf(19,6,5);k.shelf(26,8,5);k.gem(28,8);k.coins(19,6,4);
  for(let i=0;i<3;i++)k.pillar(33+i*3,3-i,3);
  k.coins(19,1,6);
}];
export const dash=(liquid:Liquid='air'):Act=>[48,k=>{
  k.field('rush',5,8,2);k.coins(5,1,7);k.gap(15,k.by(3,4,5,6),liquid);k.coins(15,3,5,1.6);
  k.field('rush',24,6,2);k.gap(32,k.by(3,4,6,7),liquid);k.coins(32,3,5,1.6);
  k.shelf(21,4,4);k.shelf(27,6,4);k.gem(29,6);
}];
export const springs=(form=0):Act=>[48,k=>{
  if(form){
    // Islands over nothing, each with a spring. The coins show the arc.
    const w=k.by(5,4,4,3),step=k.by(6,7,7,8);
    k.gap(8,step*4-2);
    for(let i=0;i<4;i++){
      const x=9+i*step;
      k.shelf(x,1,w);k.pad(x+Math.floor(w/2),1);
      if(i<3)k.trail(x+w/2+1.4,7,x+step+w/2-1.4,7.6,3);
    }
    k.shelf(10+step*2,9,3);k.gem(11+step*2,9);k.coins(10+step*4,3,4,1.5);
    return;
  }
  k.pad(7);k.shelf(9,5,5);k.coins(9,5,4);k.pad(12,5);k.shelf(15,11,5);k.gem(17,11);k.coins(15,11,2);
  k.pillar(22,k.by(3,4,6,7),3);k.pad(19);k.trail(25,8,33,2,6);k.pad(33);k.coins(34,7,4,1.5);
}];
export const gates=():Act=>[44,k=>{
  const group=1000+k.index;
  k.shelf(5,2,5);k.shelf(12,4,6);k.pillar(15,1);k.coins(11,5,5,1.5);
  k.item(E.P_SWITCH,15,4,{group});k.item(E.DOOR,25,4,{group,hTiles:5});
  k.shelf(20,4,14);k.gem(29,4);k.coins(28,5,5,1.2);
}];
export const keys=(form=0):Act=>[44,k=>{
  for(const x of form?[9,14,26,31]:[7,15,23,31]){k.shelf(x,4,2,T.QUESTION_BLOCK);k.coins(x,4,2);}
  for(const x of form?[12,20,29]:[11,27])k.l.keyboardKeys!.push((k.base+x)*U);
  k.shelf(16,8,7);k.gem(19,8);
}];
export const belts=():Act=>[50,k=>{
  const v=k.by(.9,1.4,1.9,2.3);
  k.stream(6,8,-.2,.6,v,0,'belt');k.gap(15,k.by(3,4,5,6));k.coins(15,3,5,1.6);
  k.stream(23,9,-.2,.6,-v,0,'belt');k.pillar(27,k.r<2?1:2,1);k.gap(33,k.by(2,3,4,4));
  k.shelf(22,4,4);k.shelf(27,6,4);k.gem(29,6);k.coins(24,1,3);
}];

/** The flower and the stretch on which its wonder runs. */
export const wonder=(plan:WonderPlan,form=0):Act=>[62,k=>{
  k.wonder(7,1.7,58,plan);
  if(form===0){k.hill(16,13,2);k.shelf(34,3,4);k.shelf(41,5,4);k.gem(43,5);k.shelf(48,3,3);}
  else if(form===1){k.pillar(18,1,3);k.shelf(24,3,5);k.shelf(32,5,5);k.pillar(41,2,3);k.gem(34,7);k.shelf(48,3,4);}
  else{k.shelf(16,2,4);k.shelf(23,4,4);k.shelf(30,6,4);k.shelf(37,4,4);k.shelf(44,2,4);k.gem(32,6);}
}];

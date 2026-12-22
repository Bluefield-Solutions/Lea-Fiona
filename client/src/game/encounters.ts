import { EntityType as E, TileType as T, TILE_SIZE as U, type ThemeName } from './constants';
import type { LevelData } from './level';
import type { Journey } from './journey';

// Who lives on the inserted stretch of a world, and the stage at its end.

type Guest=[type:E,height:number,rank:number];
const goomba:Guest=[E.GOOMBA,28,0],koopa:Guest=[E.KOOPA,36,0];
// The natives come first and most often. Tougher guests appear on the
// harder courses only (last number).
const guests:Record<ThemeName,Guest[]>={
  jungle:[goomba,koopa],
  plush:[goomba,koopa,[E.KANGAROO,50,1]],
  forest:[goomba,[E.DEER,34,0],[E.DEER_BROWN,34,1]],
  cave:[goomba,koopa,[E.SPIKE_BALL,32,2]],
  sky:[goomba,[E.SHEEP,32,0],koopa],
  beach:[goomba,[E.CRAB,22,0],[E.TURTLE,30,0]],
  australia:[goomba,[E.SNAKE,16,1],[E.KANGAROO,50,0]],
  volcano:[goomba,koopa,[E.LAVA_SLIME,22,2]],
  ice:[goomba,koopa,[E.YETI,44,2]],
  castle:[goomba,[E.KNIGHT,40,1],[E.WIZARD,40,2]],
  underwater:[goomba,[E.TURTLE,30,0],[E.CRAB,22,1]],
  space:[goomba,koopa,[E.SPIKE_BALL,32,2]],
  school:[goomba,[E.TRASH_CAN,32,0],[E.BOMB_OMB,30,1]],
  gym:[goomba,[E.CHARGIN_CHUCK,44,2]],
  trampoline:[goomba,koopa],
  bluefield:[goomba,koopa,[E.CHARGIN_CHUCK,44,2]],
  dragon:[goomba,[E.BABY_DRAGON,24,1],[E.SPIKE_BALL,32,2]],
  city:[goomba,[E.RAT,22,0],[E.TRASH_CAN,32,0]],
  vacation:[goomba,koopa,[E.CRAB,22,1]],
  alien:[goomba,koopa],
};
const natives=new Set<E>([...Object.values(guests).flat().map(g=>g[0]),E.BAT,E.FISH,E.SEAGULL,E.GHOST,E.PIRANHA,E.SPIDER,E.BIG_BOO,E.APE,E.MOUSE,E.BANZAI_BILL]);
const order=Object.keys(guests) as ThemeName[];
const floors=new Set([T.GROUND,T.GROUND_TOP,T.ICE_TOP,T.ICE,T.SPACE_TOP,T.CASTLE_TOP,T.STONE,T.SPACE_METAL,T.MOSS_GROUND]);
const air=new Set([T.EMPTY,T.DECORATION_PROP,T.DECORATION_FLOWER,T.DECORATION_VINE,T.SEAWEED]);

// A rising line: every world starts calmer than it ends, later worlds are
// busier than early ones, and the stretch around a checkpoint stays quiet.
export function populate(l:LevelData,j:Journey,span:number,ground:number){
  const world=order.indexOf(l.theme)/19,sections=j.length/span;
  const list=guests[l.theme].filter(g=>g[2]<=j.rank);
  const taken=l.entities.filter(e=>[E.SPRING_STONE,E.CRATE,E.P_SWITCH,E.DOOR,E.GEYSER,E.FIRE_BARRIER].includes(e.type)&&Math.abs(e.y-ground*U)<U*3)
    .map(e=>Math.floor(e.x/U));
  for(const k of l.keyboardKeys??[])taken.push(Math.floor(k/U));
  const free=(c:number)=>{
    if(!floors.has(l.tiles[ground][c]))return false;
    for(let h=1;h<=3;h++)if(!air.has(l.tiles[ground-h]?.[c]))return false;
    return !l.terrainHills?.some(h=>c>=h.startCol-1&&c<=h.endCol+1) && !taken.some(t=>Math.abs(t-c)<3) &&
      !j.fields.some(f=>c*U>=f.x-U&&c*U<=f.x+f.width+U&&f.kind==='rush');
  };
  let turn=0;
  // Late worlds that bring few enemies of their own get more guests.
  const foes=l.entities.filter(e=>natives.has(e.type)).length;
  const goal=([1.9,2.6,3.5,4.6][j.rank]+[1.5,2.4,2.7,2.9][j.rank]*world)*(l.width+30)/100;
  const lift=l.theme==='gym'?0:Math.max(0,goal-foes)/Math.max(1,sections-1);
  // The chase on the first section keeps its road clear.
  for(let s=1;s<sections;s++){
    const base=j.start+s*span,calm=j.checkpoints.some(c=>c.col>=base&&c.col<base+span);
    const wish=[.9,1.5,2.3,3.2][j.rank]*(.75+.35*s/sections+.45*world)-(calm?.9:0);
    let left=Math.max(j.rank?1:s%2,Math.round(Math.max(wish,lift*(.8+.4*s/sections)-(calm?.9:0))));
    // Runs of clear floor, the widest first.
    const runs:[number,number][]=[];
    for(let c=base+(calm?9:3);c<base+span-1;c++){
      let e=c;while(e<base+span-1&&free(e))e++;
      if(e-c>=4)runs.push([c,e-1]);
      c=e;
    }
    // Long runs hold two parties.
    for(let i=runs.length-1;i>=0;i--){
      const [a,b]=runs[i];
      if(b-a>=15){const m=(a+b)>>1;runs.splice(i,1,[a,m-1],[m+1,b]);}
    }
    runs.sort((a,b)=>Math.min(10,b[1]-b[0])-Math.min(10,a[1]-a[0])||a[0]-b[0]);
    for(const [a,b] of runs){
      if(left<=0)break;
      left--;
      const guest=turn%2===0?list[0]:list[1+(turn>>1)%Math.max(1,list.length-1)]??list[0];turn++;
      const from=Math.max(a+1,b-9),mid=(from+b)>>1,[type,high]=guest;
      l.entities.push({type,x:mid*U+2,y:ground*U-high,...type===E.GOOMBA?{patrol:[from*U,(b-1)*U] as [number,number]}:{}});
    }
  }
}

/** Two columns to breathe, the stage, the gate and the flag. */
export const stage=22;
export function addFinale(l:LevelData,j:Journey,ground:number,insert:(at:number,n:number)=>void){
  const T0=l.entities;
  let a:NonNullable<LevelData['arena']>;
  if(l.bossGate){
    // The dragon and the alien keep the halls that were built for them.
    a={left:l.bossGate.col-20,right:l.bossGate.col-1,row:ground};
  }else{
    const flag=Math.round(l.flagPosition.x/U);
    // Never cuts through a hill: the stage starts behind it.
    const at=Math.max(flag,...(l.terrainHills??[]).filter(h=>h.endCol>=flag-1).map(h=>h.endCol+2));
    insert(at,stage+8);
    a={left:at+3,right:at+2+stage,row:ground};
    const gate=a.right+1;
    for(let r=0;r<ground;r++)l.tiles[r][gate]=T.GROUND;
    l.bossGate={col:gate,rowTop:0,rowBottom:ground-1};
    l.flagPosition.x=(gate+3)*U;
    j.checkpoints=j.checkpoints.filter(c=>Math.abs(c.col-at-1)>18);
    j.checkpoints.push({col:at+1,row:ground});
  }
  l.arena=a;
  // The stage belongs to the finale alone.
  l.entities=T0.filter(e=>e.type===E.COIN||e.x<a.left*U-40||e.x>(a.right+1)*U);
  const mid=(a.left+a.right+1)/2*U;
  if(l.theme==='gym')for(const c of [8,16])l.entities.push({type:E.SPRING_STONE,x:(a.left+c-.5)*U,y:ground*U});
  else l.entities.push({type:E.BOSS,x:mid+U*4,y:ground*U});
}

import { EntityType as E, TileType as T, TILE_SIZE as U } from '../constants';
import { isOneWayPlatform, isSolidForCollision, type LevelData } from '../level';

// Nobody shall bump their head where they have to jump. Every step of up to
// four tiles needs three free tiles above its top, right where one takes off,
// and every spring needs its flight clear. A block that hangs too low there
// moves up or aside, together with the coins on it.

const lists=['starBlocks','heartBlocks','shieldBlocks','magnetBlocks','clockBlocks','superBlocks','fireBlocks','capeBlocks'] as const;
const loose=(t:T)=>t===T.QUESTION_BLOCK||t===T.BRICK;
/** Free rows above the floor that a take-off beside a step needs. */
export const room=(step:number)=>step+3;
export const flight=6;

export type LowBlock={c:number;r:number;floor:number;step:number;free:number;spring:boolean};
/** Every place where something hangs too low above a take-off. */
export function lowBlocks(l:LevelData,springs:[number,number][]=padsOf(l)):LowBlock[]{
  const out:LowBlock[]=[],ground=l.groundRow??l.height-2;
  const hard=(c:number,r:number)=>{const t=l.tiles[r]?.[c]??T.EMPTY;return isSolidForCollision(t)&&!isOneWayPlatform(t);};
  for(const d of [1,-1])for(let c=3;c<l.width-3;c++)for(let f=6;f<=ground;f++){
    if(!hard(c,f)||hard(c,f-1)||!hard(c+d,f-1))continue;
    let n=1;while(n<6&&hard(c+d,f-1-n))n++;
    if(n>4)continue;
    for(const q of [c,c-d])for(let y=3;y<=room(n);y++)if(hard(q,f-y)){out.push({c:q,r:f-y,floor:f,step:n,free:y-1,spring:false});break;}
  }
  for(const [c,r] of springs)for(const q of [c,c-1,c+1])for(let y=2;y<=flight;y++)
    if(hard(q,r-y)){out.push({c:q,r:r-y,floor:r,step:0,free:y-1,spring:true});break;}
  return out;
}
/** Springs as column and row. */
export function padsOf(l:LevelData){
  const out:[number,number][]=l.entities.filter(e=>e.type===E.SPRING_STONE).map(e=>[Math.round(e.x/U),Math.round(e.y/U)]);
  l.tiles.forEach((row,r)=>row.forEach((t,c)=>{if(t===T.NOTE_BLOCK)out.push([c,r+1]);}));
  return out;
}

export function clearTakeOffs(l:LevelData){
  const pads=padsOf(l),solid=(c:number,r:number)=>isSolidForCollision(l.tiles[r]?.[c]??T.EMPTY);
  const move=(a:number,b:number,r:number,dc:number,dr:number)=>{
    const row=l.tiles[r].slice(a,b+1);
    for(let c=a;c<=b;c++)l.tiles[r][c]=T.EMPTY;
    row.forEach((t,i)=>{l.tiles[r+dr][a+i+dc]=t;});
    for(const key of lists)l[key]=l[key]?.map(k=>{const [c,y]=k.split(',').map(Number);return y===r&&c>=a&&c<=b?(c+dc)+','+(y+dr):k;});
    for(const h of l.hideouts??[])if(h.r===r&&h.c>=a&&h.c<=b){h.c+=dc;h.r+=dr;}
    for(const e of l.entities)if(e.type===E.COIN){
      const c=Math.floor((e.x+8)/U),y=Math.floor((e.y+8)/U);
      if(c>=a&&c<=b&&y<r&&y>=r-3){e.x+=dc*U;e.y+=dr*U;}
    }
  };
  for(let pass=0;pass<6;pass++){
    let moved=false;
    for(const q of lowBlocks(l,pads)){
      if(!loose(l.tiles[q.r]?.[q.c]))continue;
      let a=q.c,b=q.c;
      while(loose(l.tiles[q.r][a-1]))a--;
      while(loose(l.tiles[q.r][b+1]))b++;
      // The roof of a chamber stays.
      let roof=false;
      for(let c=a;c<=b;c++)if(solid(c,q.r+1)||solid(c,q.r-1))roof=true;
      if(roof||solid(a-1,q.r)||solid(b+1,q.r))continue;
      const empty=(dc:number,dr:number)=>{for(let c=a;c<=b;c++)for(const y of [-1,0,1])if(solid(c+dc,q.r+dr+y)&&!(c+dc>=a&&c+dc<=b&&dr+y===0))return false;return true;};
      if(!q.spring){
        const up=room(q.step)-q.free;
        // Still within reach of a jump from the floor.
        if(q.r-up<=1||q.floor-(q.r-up)>7||!empty(0,-up))continue;
        move(a,b,q.r,0,-up);moved=true;break;
      }
      const clear=(dc:number)=>empty(dc,0)&&pads.every(p=>p[0]<a+dc-1||p[0]>b+dc+1)&&solid(a+dc,q.floor)&&solid(b+dc,q.floor);
      const dc=[2,-2,3,-3,4,-4,5,-5].find(clear);
      if(dc===undefined)continue;
      move(a,b,q.r,dc,0);moved=true;break;
    }
    if(!moved)break;
  }
}

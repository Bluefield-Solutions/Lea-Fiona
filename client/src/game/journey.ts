import { EntityType as E, TileType as T, TILE_SIZE as U } from './constants';
import type { LevelData } from './level';
import { addFinale, populate } from './encounters';
import type { MovingPlatform } from './entities/fx';
import type { Device } from './course/devices';
import { Kit } from './course/kit';
import { plans } from './course/plans';

export { bridge } from './course/acts';

export const difficulties = {
  fiona:   { label:'Leicht',      rank:0, lives:6, bossHits:3 },
  lea:     { label:'Mittel',      rank:1, lives:5, bossHits:3 },
  vio:     { label:'Schwer',      rank:2, lives:4, bossHits:4 },
  stephan: { label:'Profi',       rank:3, lives:3, bossHits:5 },
};
export type Hero = keyof typeof difficulties;
export type Field = { kind:'lift'|'rush'|'float'; x:number; width:number; y:number; height:number };
/** A painted block: column, row, size in tiles. hang: it grows from above. */
export type Wall = { c:number; r:number; w:number; h:number; hang?:boolean };
export type Journey = {
  start:number; length:number; rank:number; name:string;
  checkpoints:{col:number;row:number}[];
  fields:Field[]; gems:{x:number;y:number;taken:boolean}[]; collected:number;
  /** The rolling rival waits on the first act. */
  chase:boolean;
  devices:Device[]; rides:MovingPlatform[];
  /** Places to stand on that are no tiles at the start: column, row. */
  steps:[number,number][];
  /** Columns without enemies, and the acts as column ranges. */
  walls:Wall[];
  quiet:[number,number][]; acts:[number,number][];
};

const blockLists = ['specialCoins','starBlocks','heartBlocks','shieldBlocks','magnetBlocks',
  'clockBlocks','superBlocks','fireBlocks','capeBlocks'] as const;

// Pick a flat join, preserving both the entrance and the original finale.
// Never split a hill, a pipe room, or a mechanism whose endpoints move.
function joinColumn(l:LevelData,ground:number) {
  if(l.theme==='jungle')return 125; // beyond the cliffs, before the next hill
  if(l.theme==='alien')return 132; // after the eight original moving keys
  const flag=l.flagPosition.x/U;
  let best=-1, cost=Infinity;
  for(let c=Math.ceil(flag*.29);c<flag*.74;c++){
    if(l.terrainHills?.some(h=>c>=h.startCol && c<=h.endCol+1)
      || l.warpPipes?.some(p=>Math.abs(p.from.col-c)<15)
      || l.movingPlatforms?.some(p=>Math.abs(p.centerCol-c)<p.amplitudeTiles+p.widthTiles)
      || l.swingRopes?.some(p=>Math.abs(p.col-c)<4)
      || l.swingRings?.some(p=>Math.abs(p.col-c)<4)
      || l.entities.some(e=>e.patrol && e.patrol[0]<c*U && e.patrol[1]>=c*U)) continue;
    let score=Math.abs(c-flag*.53);
    for(let i=c-2;i<=c+1;i++){
      if(![T.GROUND,T.GROUND_TOP,T.ICE_TOP,T.SPACE_TOP,T.CASTLE_TOP,T.STONE,T.MOSS_GROUND,T.SPACE_METAL].includes(l.tiles[ground][i]))score+=150;
      for(let j=1;j<=6;j++){
        const tile=l.tiles[ground-j]?.[i];
        if(tile===T.PIPE_TOP_LEFT||tile===T.PIPE_TOP_RIGHT||tile===T.PIPE_BODY_LEFT||tile===T.PIPE_BODY_RIGHT)score+=500;
        else if(tile && tile!==T.DECORATION_PROP && tile!==T.DECORATION_FLOWER)score+=9;
      }
    }
    if(score<cost){best=c;cost=score;}
  }
  if(best<0)throw new Error('No safe join in '+l.theme);
  return best;
}

function insert(l:LevelData,at:number,n:number,g:number) {
  const col=(x:number)=>x>=at ? x+n : x;
  const px=(x:number)=>x>=at*U ? x+n*U : x;
  const [surface,fill]=l.theme==='ice'?[T.ICE_TOP,T.ICE]:
    l.theme==='castle'?[T.CASTLE_TOP,T.CASTLE_STONE]:
    l.theme==='space'?[T.SPACE_TOP,T.SPACE_METAL]:
    l.theme==='alien'?[T.SPACE_METAL,T.SPACE_METAL]:[T.GROUND_TOP,T.GROUND];
  l.width+=n;
  l.tiles.forEach((r,y)=>r.splice(at,0,...Array(n).fill(y<g?T.EMPTY:y===g?surface:fill)));
  l.flagPosition.x=px(l.flagPosition.x);
  for(const a of l.entities){
    a.x=px(a.x);
    if(a.patrol)a.patrol=[px(a.patrol[0]),px(a.patrol[1])];
  }
  for(const key of blockLists)if(l[key]) l[key]=l[key]!.map(k=>{
    const [x,y]=k.split(',');return col(Number(x))+','+y;
  });
  for(const item of [l.checkpoint,l.bossGate,...l.signs??[],...l.swingRopes??[],...l.swingRings??[]])
    if(item)item.col=col(item.col);
  for(const p of l.warpPipes??[]){p.from.col=col(p.from.col);p.to.x=px(p.to.x);}
  for(const p of l.movingPlatforms??[])p.centerCol=col(p.centerCol);
  for(const h of l.terrainHills??[]){h.startCol=col(h.startCol);h.endCol=col(h.endCol);}
  for(const z of l.cameraZones??[]){z.colStart=col(z.colStart);z.colEnd=col(z.colEnd);}
}

/** More sky: n empty rows on top. Everything with a height moves down. */
function raise(l:LevelData,n:number){
  const y=n*U;
  l.tiles.unshift(...Array.from({length:n},()=>Array<T>(l.width).fill(T.EMPTY)));
  l.height+=n;l.groundRow!+=n;
  l.playerStart.y+=y;l.flagPosition.y+=y;
  for(const a of l.entities)a.y+=y;
  for(const key of blockLists)if(l[key]) l[key]=l[key]!.map(k=>{const [c,r]=k.split(',');return c+','+(Number(r)+n);});
  for(const item of [l.checkpoint,...l.signs??[],...l.swingRopes??[],...l.swingRings??[]])if(item)item.row+=n;
  if(l.bossGate)l.bossGate.rowBottom+=n;
  for(const p of l.warpPipes??[]){p.from.row+=n;p.to.y+=y;}
  for(const p of l.movingPlatforms??[])p.centerRow+=n;
  for(const h of l.terrainHills??[])h.baseRow+=n;
  // The gate stays closed up to the sky.
  if(l.bossGate)for(let r=0;r<n;r++)l.tiles[r][l.bossGate.col]=T.GROUND;
}

export function extendWorld(l:LevelData,hero:Hero):LevelData {
  const {name,acts,raise:sky=0,chase=false}=plans[l.theme];
  l.groundRow??=l.height-2;
  if(sky)raise(l,sky);
  // Room for basins below the floor.
  while(l.height<l.groundRow+6){l.tiles.push(l.tiles[l.height-1].slice());l.height++;}
  const ground=l.groundRow;
  const start=joinColumn(l,ground), length=acts.reduce((n,a)=>n+a[0],0);
  const rank=difficulties[hero].rank;
  insert(l,start,length,ground);
  const journey:Journey={start,length,rank,name,chase,checkpoints:[],fields:[],gems:[],collected:0,
    devices:[],rides:[],steps:[],walls:[],quiet:[],acts:[]};
  l.journey=journey;
  let at=start;
  acts.forEach(([long,build],i)=>{
    const k=new Kit(l,journey,at,ground,long,i);
    build(k);
    journey.acts.push([at,at+long]);
    // A flag before every second act and before the wonder.
    if(i>0 && (i%2===0 || rank===0))k.checkpoint(1);
    if(i%2===1){
      const gifts=['shieldBlocks','magnetBlocks','clockBlocks','fireBlocks'] as const;
      if(!l.tiles[ground-5].slice(at+long-6,at+long-2).some(Boolean))k.gift(long-4,5,gifts[(i>>1)%4]);
    }
    if(l.theme!=='alien'){
      k.tile(long-2,1,T.DECORATION_PROP);
      if(rank>=1 && (rank>=3 || i%2===1) && i<acts.length-1 && !journey.quiet.some(([a,b])=>at+long-7>=a-2&&at+long-7<b+2))
        k.item(l.theme==='underwater'?E.FISH:l.theme==='beach'||l.theme==='vacation'?E.SEAGULL:l.theme==='castle'?E.GHOST:E.BAT,long-7,5);
    }
    at+=long;
  });
  if(l.checkpoint)journey.checkpoints.push(l.checkpoint);
  const spacing=rank===0?40:62;
  for(const col of [start+1,start+length-1]){
    if(journey.checkpoints.every(p=>Math.abs(p.col-col)>=spacing))
      journey.checkpoints.push({col,row:ground});
  }
  addFinale(l,journey,ground,(at,n)=>{
    insert(l,at,n,ground);
    for(const c of journey.checkpoints)if(c.col>=at)c.col+=n;
  });
  journey.checkpoints.sort((a,b)=>a.col-b.col);
  populate(l,journey,ground);
  return l;
}

import { EntityType as E, TileType as T, TILE_SIZE as U, type ThemeName } from './constants';
import type { LevelData } from './level';
import { addFinale, populate } from './encounters';

export const difficulties = {
  fiona:   { label:'Leicht',      rank:0, lives:6, bossHits:3 },
  lea:     { label:'Mittel',      rank:1, lives:5, bossHits:3 },
  vio:     { label:'Schwer',      rank:2, lives:4, bossHits:4 },
  stephan: { label:'Profi',       rank:3, lives:3, bossHits:5 },
};
export type Hero = keyof typeof difficulties;
export type Field = { kind:'lift'|'rush'|'float'; x:number; width:number; y:number; height:number };
export type Journey = {
  start:number; length:number; rank:number; name:string;
  checkpoints:{col:number;row:number}[];
  fields:Field[]; gems:{x:number;y:number;taken:boolean}[]; collected:number;
};

type Section = 'chase'|'vine'|'canopy'|'ferry'|'wind'|'switch'|'springs'|'speed'|'vault'
  |'peaks'|'bubbles'|'embers'|'steps'|'rings'|'ice'|'moon'|'piano'|'tide'|'towers'
  |'train'|'ruins'|'prisms'|'hurdles'|'orbit'|'loom';
type Plan = [string, ...Section[]];

// Each course has a designed route. Low lanes work without any unlocks.
// A harder upper line holds one optional crystal per section.
const routes:Record<ThemeName,Plan> = {
  jungle: ['Tal der Lianen','canopy','vine','tide','ruins','ferry','peaks','speed'],
  plush: ['Kissenparade','springs','steps','bubbles','loom','moon'],
  forest: ['Wipfelpfad','peaks','canopy','wind','vine','towers','prisms'],
  cave: ['Kristallstollen','ruins','towers','ferry','prisms','switch','train'],
  sky: ['Wolkenregatta','wind','orbit','ferry','bubbles','rings','moon'],
  beach: ['Muschelbucht','tide','ferry','speed','bubbles','canopy','wind'],
  australia: ['Roter Canyon','speed','peaks','vault','ruins','steps','hurdles'],
  volcano: ['Lavakessel','embers','wind','ruins','towers','prisms','ferry','speed'],
  ice: ['Polarlichtpass','ice','train','prisms','bubbles','ferry','orbit'],
  castle: ['Spiegelgalerie','switch','ruins','loom','vault','towers','moon','prisms'],
  underwater: ['Perlenriff','bubbles','ruins','orbit','towers','loom','wind'],
  space: ['Kometengürtel','moon','orbit','prisms','speed','ferry','wind','towers'],
  school: ['Pausenhof','hurdles','steps','switch','vault','train','springs'],
  gym: ['Ringstaffel','hurdles','rings','vault','vine','steps','loom','springs'],
  trampoline: ['Sprungfestival','springs','wind','vault','rings','moon','speed'],
  bluefield: ['Schaltzentrale','train','switch','towers','orbit','loom','speed','vault','prisms'],
  dragon: ['Drachenhort','embers','ruins','wind','prisms','vault'],
  city: ['Nachtlinie','train','steps','towers','switch','speed','loom'],
  vacation: ['Inselhüpfen','tide','speed','canopy','ferry','peaks','train','bubbles','wind'],
  alien: ['Sternenklavier','piano','orbit','moon','switch','prisms','speed'],
};
export const SPAN=42;
export const bridge={start:9,width:21,height:3,trigger:5,finish:34} as const;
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

// Tile coordinates within a section, measured up from its floor.
function buildSection(l:LevelData,j:Journey,section:Section,index:number,g:number) {
  // Keep the original route indices for obstacle and difficulty patterns.
  const base=section==='chase'?j.start:j.start+SPAN*(index+1), rank=j.rank, theme=l.theme;
  const tile=(x:number,h:number,t:T)=>{l.tiles[g-h][base+x]=t;};
  const item=(type:E,x:number,h:number)=>l.entities.push({type,x:(base+x)*U,y:(g-h)*U});
  const coins=(x:number,h:number,count:number,arc=0)=>{
    for(let k=0;k<count;k++)item(E.COIN,x+k+.18,h+.8+arc*Math.sin(Math.PI*k/Math.max(1,count-1)));
  };
  const shelf=(x:number,h:number,w:number,t=T.WOOD_PLATFORM)=>{
    for(let k=0;k<w;k++)tile(x+k,h,t);
  };
  const pillar=(x:number,h:number,w=2,t=T.STONE)=>{
    for(let k=1;k<=h;k++)shelf(x,k,w,t);
  };
  const gem=(x:number,h:number)=>j.gems.push({x:(base+x+.5)*U,y:(g-h-1.25)*U,taken:false});
  const field=(kind:Field['kind'],x:number,w:number,h:number)=>{
    j.fields.push({kind,x:(base+x)*U,width:w*U,y:(g-h)*U,height:h*U});
  };
  const deck=(x:number,h:number,vertical:boolean,amp=2)=>{
    (l.movingPlatforms??=[]).push({centerCol:base+x,centerRow:g-h,widthTiles:rank<2?4:3,
      amplitudeTiles:amp,path:vertical?'vertical':'horizontal',speed:.8+rank*.28});
  };
  const gap=(x:number,liquid:'water'|'lava'|'air')=>{
    const w=2+rank;
    for(let k=0;k<w;k++){
      for(let y=g;y<l.height;y++){
        l.tiles[y][base+x+k]=liquid==='water'?(y===g?T.WATER_TOP:T.WATER)
          :liquid==='lava'?(y===g?T.LAVA_TOP:T.LAVA):T.EMPTY;
      }
    }
    if(rank===0 && liquid!=='water')shelf(x,1,w);
    coins(x-1,2,w+2,1.65);
  };
  const ladder=(x:number,h:number)=>{for(let k=1;k<=h;k++)tile(x,k,T.ROPE);};
  const pad=(x:number)=>item(E.SPRING_STONE,x,0);
  // Give the low road its own obstacles. The upper course is always
  // optional, including on the hardest route.
  const passage=[6,5,4,3][rank];
  const hurdle=rank<2 ? 1:2;
  switch(section){
    case 'chase': {
      // The lower path is continuous, even if every plank has fallen.
      shelf(5,1,3);
      shelf(bridge.start,bridge.height,bridge.width);
      shelf(30,bridge.height,4);
      coins(5,1,3);coins(9,3,3);coins(28,3,2);
      coins(14,3,5,1.4);coins(22,3,4,1.4);
      gem(31,3);
      if(rank>=1)pillar(16,1);
      if(rank>=2)pillar(24,1);
      return;
    }
    case 'canopy':
      ladder(7,6);pillar(18,hurdle);shelf(8,3,6);shelf(15,6,6);coins(15,6,5);
      deck(23,6,false);shelf(29,5,passage+2);gem(31,5);ladder(35,5);break;
    case 'vine':
      shelf(5,2,5);coins(9,3,6,2);
      for(const x of [13,25])(l.swingRopes??=[]).push({col:base+x,row:g-11,len:184,phase:index+x*.37});
      shelf(17,4,passage);shelf(28,5,6);gem(30,5);gap(23,'air');break;
    case 'ferry':
      gap(9,theme==='volcano'?'lava':'air');deck(10,2,false);
      shelf(16,3,4);deck(23,4,true);shelf(29,6,5);gem(31,6);coins(16,3,4);break;
    case 'wind':
      pillar(16,hurdle);field('lift',7,4,7);shelf(12,6,6);coins(13,6,4);deck(20,5,false,1.5);
      field('lift',25,4,8);shelf(29,7,5);gem(31,7);break;
    case 'switch': {
      const group=1000+index;
      shelf(5,2,5);shelf(12,4,6);pillar(15,1);coins(11,5,5,1.5);
      l.entities.push({type:E.P_SWITCH,x:(base+15)*U,y:(g-4)*U,group},
        {type:E.DOOR,x:(base+25)*U,y:(g-4)*U,group,hTiles:5});
      shelf(20,4,14);gem(29,4);coins(28,5,5,1.2);break;
    }
    case 'springs':
      pad(7);shelf(9,5,6);coins(10,5,4);pad(18);shelf(21,5,passage);
      pad(27);shelf(28,5,6);gem(31,5);break;
    case 'speed':
      field('rush',5,9,2);coins(5,1,7);shelf(14,2,4);shelf(20,4,passage);
      shelf(26,3,7);gem(29,3);coins(30,3,3);break;
    case 'vault':
      pillar(6,1);pillar(11,2);coins(10,3,4,1);pillar(17,3);shelf(22,5,4);
      shelf(28,6,passage);gem(29,6);pillar(32,2);break;
    case 'peaks':
      for(const [x,w,h] of [[5,13,2],[21,15,3]]){
        (l.terrainHills??=[]).push({startCol:base+x,endCol:base+x+w-1,peakTiles:h,baseRow:g,skew:.12});
        shelf(x,0,w,T.GROUND);
      }
      coins(8,3,7,1);shelf(25,6,6);gem(28,6);break;
    case 'bubbles':
      field('float',5,29,10);pillar(16,hurdle);shelf(7,3,5);shelf(14,6,passage);deck(20,6,true,1.5);
      shelf(26,7,7);gem(28,7);coins(14,6,3);break;
    case 'embers':
      gap(8,'lava');shelf(14,3,5);coins(14,3,4);deck(21,4,false,1.5);
      gap(22,'lava');shelf(27,5,6);gem(29,5);break;
    case 'steps':
      for(let k=0;k<4;k++){pillar(6+k*3,k+1,3);coins(7+k*3,k+1,1);}
      shelf(20,6,6);gem(22,6);shelf(28,4,passage);pillar(32,1);break;
    case 'rings':
      shelf(5,2,5);shelf(16,3,passage);coins(10,4,5,1.5);
      for(const x of [12,24])(l.swingRings??=[]).push({col:base+x,row:g-11,len:166});
      shelf(28,4,6);gem(29,4);gap(22,'air');break;
    case 'ice':
      field('rush',5,7,2);gap(13,'air');shelf(19,2,6,T.ICE_TOP);
      shelf(26,4,passage,T.ICE_TOP);gem(27,4);coins(19,2,5,1);break;
    case 'moon':
      field('float',5,29,10);pillar(20,hurdle+1);coins(6,2,7,3);shelf(12,4,passage);
      shelf(19,7,6);gem(22,7);deck(29,5,true);break;
    case 'piano':
      for(const x of [7,15,23,31]){shelf(x,4,2,T.QUESTION_BLOCK);coins(x,4,2);}
      for(const x of [11,27])l.keyboardKeys!.push((base+x)*U);
      shelf(16,7,7);gem(19,7);break;
    case 'tide':
      gap(7,'water');deck(9,1,false);gap(18,'water');shelf(16,3,passage);
      deck(25,3,false);shelf(31,5,4);gem(32,5);break;
    case 'towers':
      deck(7,3,true);shelf(12,5,4);coins(12,5,4);
      deck(19,5,true);shelf(24,7,5);gem(26,7);deck(31,4,true);break;
    case 'train':
      gap(14,'air');for(const x of [8,17,26])deck(x,2+(x-8)/9,false,2);
      coins(8,3,4);coins(17,4,3);shelf(31,5,4);gem(32,5);break;
    case 'ruins':
      pillar(6,2);pillar(12,3,3);shelf(16,5,5,T.BRICK);coins(17,5,4);
      ladder(25,6);shelf(26,6,7);gem(30,6);item(E.CRATE,28,0);break;
    case 'prisms':
      pillar(18,hurdle);shelf(5,2,4);shelf(11,4,passage);shelf(17,6,4);
      for(const x of [8,15,22,29])coins(x,2,3,1.6);
      shelf(23,6,passage);shelf(30,5,4);gem(31,5);break;
    case 'hurdles':
      for(let k=0;k<4;k++){const x=7+k*8;pillar(x,1+(k%2));coins(x-1,3,4,1);}
      shelf(21,5,5);gem(23,5);break;
    case 'orbit':
      field('float',7,25,10);pillar(17,hurdle);deck(9,3,true);deck(17,5,false);deck(25,6,true);
      coins(15,6,5,1);shelf(30,6,5);gem(32,6);break;
    case 'loom':
      pillar(27,hurdle);ladder(6,5);shelf(7,4,7);shelf(15,2,6);ladder(23,7);
      shelf(17,7,6);gem(19,7);shelf(25,5,7);coins(26,5,5);break;
  }
  // Alternate a safe supply stop with an enemy approach. The checkpoint
  // columns at the beginning of each pair always have clear headroom.
  if(index%2===0){
    tile(4,5,T.QUESTION_BLOCK);
    const rewards=['shieldBlocks','magnetBlocks','clockBlocks','fireBlocks'] as const;
    const key=rewards[(index/2)%rewards.length];
    (l[key]??=[]).push((base+4)+','+(g-5));
  }
  if(theme!=='alien'){
    tile(1,1,theme==='underwater'?T.SEAWEED:T.DECORATION_PROP);
    tile(40,1,T.DECORATION_PROP);
  }
  if(index%3===0)coins(36,1,3,1);
  if(rank>=1 && (rank>=3 || index%(4-rank)===0)) {
    if(theme==='alien')l.keyboardKeys!.push((base+37)*U);
    else item(theme==='underwater'?E.FISH:theme==='beach'||theme==='vacation'?E.SEAGULL:
      theme==='castle'?E.GHOST:E.BAT,13+index%4,5);
  }
}

export function extendWorld(l:LevelData,hero:Hero):LevelData {
  const [name,...parts]=routes[l.theme];
  const ground=l.groundRow??l.height-2;
  const start=joinColumn(l,ground), length=(parts.length+1)*SPAN;
  const rank=difficulties[hero].rank;
  insert(l,start,length,ground);
  const journey:Journey={start,length,rank,name,checkpoints:[],fields:[],gems:[],collected:0};
  l.journey=journey;
  buildSection(l,journey,'chase',0,ground);
  for(let i=0;i<parts.length;i++){
    buildSection(l,journey,parts[i],i,ground);
    if(i>0 && i%2===0)journey.checkpoints.push({col:start+SPAN*(i+1),row:ground});
  }
  if(l.checkpoint)journey.checkpoints.push(l.checkpoint);
  const spacing=rank===0?48:70;
  for(const col of [start+1,start+length-1]){
    if(journey.checkpoints.every(p=>Math.abs(p.col-col)>=spacing))
      journey.checkpoints.push({col,row:ground});
  }
  addFinale(l,journey,ground,(at,n)=>{
    insert(l,at,n,ground);
    for(const c of journey.checkpoints)if(c.col>=at)c.col+=n;
  });
  journey.checkpoints.sort((a,b)=>a.col-b.col);
  populate(l,journey,SPAN,ground);
  return l;
}

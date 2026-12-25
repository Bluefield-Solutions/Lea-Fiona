import type { GameEngine } from '../engine';
import { isSolidForCollision, type LevelData } from '../level';
import type { Journey } from '../journey';
import { EntityType as E, TileType as T, TILE_SIZE as U, type ThemeName } from '../constants';
import { buildUndergroundRoom } from '../levelHelpers';
import { audio } from '../audio';

// Secret rooms. In every world one plain looking block lets a vine fall from
// the sky: climb it, out through the top of the picture, into a room in the
// clouds. Worlds that had no cellar get one behind a pipe. The rooms lie in
// rows of their own far below the world; only the camera knows.

/** c,r: the block. The vine hangs one column to its right. at: room, column and row of its upper left corner. */
export type Hideout={c:number;r:number;open:boolean;low:number;found:boolean;at:{c:number;r:number};hole:number};
export const roomW=18,roomH=9,holeW=2;

const flat=new Set([T.GROUND,T.GROUND_TOP,T.ICE_TOP,T.SPACE_TOP,T.CASTLE_TOP,T.STONE,T.SPACE_METAL,T.MOSS_GROUND]);
const air=new Set([T.EMPTY,T.DECORATION_PROP,T.DECORATION_FLOWER,T.DECORATION_VINE,T.SEAWEED]);
const things=new Set([E.COIN]);

/** Columns a..b with plain floor and nothing above it for `high` rows. */
function clear(l:LevelData,g:number,a:number,b:number,high:number){
  for(let c=a;c<=b;c++){
    if(!flat.has(l.tiles[g][c])||!isSolidForCollision(l.tiles[g+1]?.[c]??T.EMPTY))return false;
    for(let r=Math.max(0,g-high);r<g;r++)if(!air.has(l.tiles[r][c]))return false;
  }
  const near=(x:number,m=1)=>x>=a-m&&x<=b+m;
  return !l.terrainHills?.some(h=>h.endCol>=a-1&&h.startCol<=b+1)
    &&!l.warpPipes?.some(p=>near(p.from.col,3))
    &&!l.journey!.checkpoints.some(p=>near(p.col,2))
    &&!l.movingPlatforms?.some(p=>near(p.centerCol,p.widthTiles+p.amplitudeTiles))
    &&!l.swingRopes?.some(p=>near(p.col,5))&&!l.swingRings?.some(p=>near(p.col,5))
    &&!l.keyboardKeys?.some(x=>near(Math.floor(x/U),2))
    &&!l.entities.some(e=>!things.has(e.type)&&near(Math.floor(e.x/U),1)&&![E.GOOMBA,E.KOOPA].includes(e.type));
}
/** The best free place, as near as can be to a wish. */
function find(l:LevelData,j:Journey,g:number,wide:number,high:number,wish:number,shun:number[]){
  const end=Math.min(l.arena?.left??l.width,l.flagPosition.x/U)-12;
  let best=-1,cost=1e9;
  for(let c=Math.ceil(l.playerStart.x/U)+14;c<end-wide;c++){
    if(shun.some(q=>Math.abs(q-c)<24))continue;
    // The courses are full already; the calm ends of their acts still count.
    const inside=c+wide>j.start&&c<j.start+j.length,price=Math.abs(c-wish)+(inside?500:0);
    if(price<cost&&clear(l,g,c,c+wide-1,high)){best=c;cost=price;}
  }
  return best;
}

type Look=(put:(x:number,h:number,t:T)=>void,coin:(x:number,h:number)=>void,gift:(x:number,h:number,kind:'heartBlocks'|'superBlocks'|'starBlocks')=>void)=>void;
/** What waits up there. x from the left, h upwards from the floor. */
const looks:Look[]=[
  // Steps of cloud to the prize.
  (put,coin,gift)=>{
    for(const [x,h,w] of [[3,2,3],[7,4,4],[12,2,2]])for(let i=0;i<w;i++){put(x+i,h,T.WOOD_PLATFORM);coin(x+i,h+1);coin(x+i,h+2);}
    gift(8,8,'heartBlocks');for(let i=0;i<6;i++)coin(3+i*2,1);
  },
  // Springs under a rainbow of coins.
  (put,coin,gift)=>{
    for(const x of [4,8,12])put(x,1,T.NOTE_BLOCK);
    for(const r of [3.4,4.8,6.2])for(let i=0;i<=8+r;i++){const f=Math.PI*(1-i/(8+r));coin(8+r*1.25*Math.cos(f),1.4+r*Math.sin(f));}
    gift(1,5,'superBlocks');
  },
  // A heart to be collected.
  (put,coin,gift)=>{
    [' ## ## ','#######','#######',' ##### ','  ###  ','   #   '].forEach((row,y)=>[...row].forEach((q,x)=>{if(q==='#')coin(4.5+x*1.15,8-y);}));
    for(const [x,h] of [[2,3],[13,3]])for(let i=0;i<2;i++)put(x+i,h,T.WOOD_PLATFORM);
    put(7,1,T.NOTE_BLOCK);gift(13,7,'heartBlocks');
  },
  // One wide star, a cloud on either side.
  (put,coin,gift)=>{
    for(let i=0;i<10;i++){const a=i*Math.PI/5,r=i%2?1.7:3.9;const b=(i+1)*Math.PI/5,q=i%2?3.9:1.7;
      for(const u of [0,.5])coin(8+(r*Math.sin(a)*(1-u)+q*Math.sin(b)*u)*1.1,4.6+r*Math.cos(a)*(1-u)+q*Math.cos(b)*u);}
    for(const [x,h] of [[2,2],[4,4],[11,4],[13,2]])for(let i=0;i<2;i++)put(x+i,h,T.WOOD_PLATFORM);
    gift(1,6,'starBlocks');
  },
];
const order:ThemeName[]=['jungle','plush','forest','cave','sky','beach','australia','volcano','ice','castle','underwater','space','school','gym','trampoline','bluefield','dragon','city','vacation','alien'];

export function addHideouts(l:LevelData,j:Journey,g:number){
  const id=order.indexOf(l.theme),used:number[]=[];
  // A cellar for the worlds that had none.
  if(!l.warpPipes?.length){
    const c=find(l,j,g,8,6,id%2?j.start*.6:j.start+j.length+30,used);
    if(c>=0){
      while(l.height<g+11){l.tiles.push(l.tiles[l.height-1].slice().fill(T.GROUND));l.height++;}
      const col=c+3;used.push(col);
      let row=0;
      l.warpPipes=buildUndergroundRoom({ground:g,entryCol:col,roomL:Math.max(2,col-4),
        set:(x,y,t)=>{if(l.tiles[y])l.tiles[y][x]=t;},
        // A pyramid of coins instead of two plain rows.
        addCoinRow:(x,n,y)=>{for(let k=0;k<2;k++,row++)for(let i=row*2;i<n-row*2;i++)l.entities.push({type:E.COIN,x:(x+i)*U+6,y:(y+2-row)*U+6});},
      });
      l.entities=l.entities.filter(e=>!(e.x>(col-1)*U&&e.x<(col+3)*U&&e.y<g*U&&e.y>(g-5)*U));
    }
  }
  // The way up. It starts beyond the first third, so that it stays a find.
  const c=find(l,j,g,7,g,id%3===0?j.start*.75:id%3===1?j.start+j.length+24:j.start*.5,used);
  if(c<0)return;
  const block=c+1,r=g-4,top=l.height+1,left=Math.min(l.width-roomW-3,Math.max(3,block-6));
  l.entities=l.entities.filter(e=>!(e.type===E.COIN&&Math.abs(e.x/U-block-.5)<1.6&&e.y<g*U));
  l.tiles[r][block]=T.QUESTION_BLOCK;
  for(let i=0;i<roomH+5;i++)l.tiles.push(Array<T>(l.width).fill(T.GROUND));
  l.height+=roomH+5;
  const hole=left+roomW-holeW;
  for(let y=top;y<top+roomH;y++)for(let x=0;x<roomW;x++)l.tiles[y][left+x]=T.EMPTY;
  for(let y=0;y<2;y++)for(let x=0;x<holeW;x++)l.tiles[top+roomH+y][hole+x]=T.EMPTY;
  const floor=top+roomH;
  looks[id%4](
    (x,h,t)=>{l.tiles[floor-h][left+x]=t;},
    (x,h)=>l.entities.push({type:E.COIN,x:(left+x)*U+6,y:(floor-h)*U+6}),
    (x,h,kind)=>{l.tiles[floor-h][left+x]=T.QUESTION_BLOCK;(l[kind]??=[]).push((left+x)+','+(floor-h));});
  l.hideouts=[{c:block,r,open:false,low:0,found:false,at:{c:left,r:top},hole}];
}

/** The block has been hit: down comes the vine. */
export function openHideout(g:GameEngine,col:number,row:number){
  const h=g.level.hideouts?.find(q=>q.c===col&&q.r===row&&!q.open);
  if(!h)return false;
  h.open=true;audio.playSfx('milestone');g.announce('Eine Ranke! Klettere hinauf!');
  g.spawnStarParticles((col+1.5)*U,row*U);
  return true;
}
export type Room={left:number;right:number;top:number;bottom:number;exit:{col:number;row:number};sky?:Hideout};
export function hideouts(g:GameEngine){
  const p=g.player,ground=g.level.groundRow??g.level.height-2;
  for(const h of g.level.hideouts??[]){
    if(h.open&&h.low<ground-1&&!g.inBonusRoom){
      g.physics.setTile(h.c+1,h.low,T.ROPE);
      if(h.low%4===0)audio.playSfx('land',g.panForWorldX(h.c*U),.5);
      h.low++;
    }
    if(!p.isDead&&!g.inBonusRoom&&p.isClimbing&&p.y<8&&Math.floor((p.x+p.width/2)/U)===h.c+1){
      const {c,r}=h.at;
      g.travelTo((c+1.5)*U,(r+roomH)*U-p.height,{left:c*U,right:(c+roomW)*U,top:r*U,bottom:(r+roomH)*U,exit:{col:h.hole,row:r+roomH},sky:h});
      p.velY=-9;p.isJumping=true;p.noJumpCutTimer=16;
      if(!h.found){h.found=true;g.announce('Geheimraum über den Wolken!');}
      return;
    }
  }
  const room=g.bonusRoom;
  if(room?.sky&&p.y+p.height>room.bottom+18&&!p.isDead){
    const h=room.sky;
    // Falls out of the sky beside the vine.
    g.travelTo((h.c+3)*U+(U-p.width)/2,8,null);
    p.canDoubleJump=true;
  }
}

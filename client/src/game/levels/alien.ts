import { TileType, TILE_SIZE as T, EntityType } from '../constants';
import { bindCoinHelpers } from '../levelHelpers';
import type { LevelData, EntitySpawn } from '../level';
import type { GameEngine } from '../engine';
import { audio } from '../audio';

export const deck = 13;
export const redKey = 20 * T;
export const shieldKey = 28;
export const fingers = [38,50,62,74,92,104,116,128].map(c=>c*T);
export const arena = 140;

export function createAlienLevel(): LevelData {
  const width=170,height=22;
  const tiles=Array.from({length:height},(_,row)=>Array<TileType>(width).fill(
    row<deck ? TileType.EMPTY : TileType.SPACE_METAL));
  const entities: EntitySpawn[]=[];
  const {addCoinRow,addCoinArc}=bindCoinHelpers(entities);
  const gate=160;
  for(let row=0;row<deck;row++) tiles[row][gate]=TileType.GROUND;
  // Coin keys in two registers. Only the single cyan key awards a power.
  for(const col of [8,9,10,14,shieldKey,81,82,86,134,135]) tiles[deck-5][col]=TileType.QUESTION_BLOCK;
  for(const col of [12,84]) tiles[deck-8][col]=TileType.QUESTION_BLOCK;
  for(const col of [8,81,134]) addCoinRow(col,2,deck-7);
  for(const x of [redKey,...fingers]) addCoinArc(x/T-2,5,deck-3,2);
  entities.push({type:EntityType.BOSS,x:150*T,y:(deck-3)*T});
  return {name:'Leas Alien-Raumschiff',theme:'alien',keyboardKeys:[...fingers],width,height,groundRow:deck,tiles,entities,
    shieldBlocks:[shieldKey+','+(deck-5)],playerStart:{x:3*T,y:(deck-2)*T},
    flagPosition:{x:164*T,y:(deck-9)*T},checkpoint:{col:85,row:deck},
    bossGate:{col:gate,rowTop:0,rowBottom:deck-1},
    specialCoins:['12,3','84,3','135,4']};
}

// Fold down from behind the keyboard. Use the same height for contact and
// rendering. The light on each key warns even a sprinting player in advance.
export function fingerHeight(distance:number) {
  const t=Math.max(0,Math.min(1,(172-Math.abs(distance))/64));
  return 49*t*t*(3-2*t);
}

export function keyboardContact(g:GameEngine) {
  const p=g.player, cx=p.x+p.width/2, bottom=p.y+p.height;
  // The cellar lies right below the keys.
  if(p.isDead || g.inBonusRoom) return;
  // The emergency key costs one life even through the UFO shield.
  // Normal death/respawn handles the actual deduction exactly once.
  if(Math.abs(cx-redKey)<29 && bottom>=deck*T-16 && p.velY>=0) {
    p.invincibleTimer=p.shieldCharges=0;
    g.playerHit();
    return;
  }
  for(const x of g.level.keyboardKeys??fingers) {
    const d=cx-x;
    if(Math.abs(d)<17+p.width*.25 && bottom>deck*T-fingerHeight(d)+4) {
      g.playerHit();
      break;
    }
  }
}

export function pressKeyboard(g:GameEngine,previousFeet:number) {
  const p=g.player;
  if(!p.onGround || p.isDead || previousFeet>=p.y+p.height-.1) return;
  const col=Math.floor((p.x+p.width/2)/T),row=Math.round((p.y+p.height)/T);
  if(g.level.tiles[row]?.[col]===TileType.QUESTION_BLOCK) g.hitBlock(col,row);
  else if(row===deck) audio.playSfx('blockHit',0,.35);
}

import { TileType as T, TILE_SIZE as U } from '../constants';
import { groundRowOf, isSolidForCollision, type LevelData } from '../level';

// No puddles: water one can get into is wide enough to swim and deep enough to
// dive. A puddle grows where there is room for it, otherwise it is filled.
const wide = 8, apart = 34, least = 6;

export function clearPuddles(l: LevelData) {
  const top = groundRowOf(l), row = l.tiles[top], last = l.tiles.length;
  const inCourse = (a: number, b: number) => !!l.journey && b > l.journey.start - 3 && a < l.journey.start + l.journey.length + 3;
  const solid = (c: number, r: number) => isSolidForCollision(l.tiles[r]?.[c] ?? T.EMPTY);
  // Somebody or something stands or hangs low over this stretch.
  const taken = (a: number, b: number) => {
    const on = (c?: number) => c !== undefined && c >= a - 1 && c <= b + 1;
    if (a < 6 || b > l.width - 12 || inCourse(a, b)) return true;
    for (let c = a - 1; c <= b + 1; c++) {
      if (!solid(c, top) && row[c] !== T.WATER_TOP) return true;
      for (let r = top - 3; r < top; r++) if (solid(c, r) || l.tiles[r][c] === T.SIGN || l.tiles[r][c] === T.NOTE_BLOCK) return true;
      for (let r = top + 1; r < top + 3; r++) if (!solid(c, r) && l.tiles[r][c] !== T.WATER) return true;
    }
    return !!l.terrainHills?.some(h => h.endCol >= a - 1 && h.startCol <= b + 1)
      || l.entities.some(e => !['coin', 'star'].includes(String(e.type)) && e.y > (top - 5) * U && on(Math.floor((e.x + 14) / U)))
      || !!l.warpPipes?.some(w => on(w.from.col)) || on(l.checkpoint?.col) || on(l.bossGate?.col)
      || !!l.movingPlatforms?.some(m => on(m.centerCol));
  };
  let before = -apart;
  for (let c = 1; c < l.width; c++) {
    if (row[c] !== T.WATER_TOP) continue;
    const a = c; while (row[c + 1] === T.WATER_TOP) c++;
    const b = c, n = b - a + 1;
    if (n >= least) { before = b; continue; }
    if (l.journey && a >= l.journey.start && b < l.journey.start + l.journey.length) continue;
    const start = a - before < apart ? undefined
      : [2, 3, 1, 4, 0, 5, 6].map(d => a - d).find(s => s <= a && s + wide - 1 >= b && !taken(s, s + wide - 1));
    if (start === undefined) {
      for (let x = a; x <= b; x++) for (let r = top; r < last; r++) if ([T.WATER_TOP, T.WATER].includes(l.tiles[r][x])) l.tiles[r][x] = l.tiles[r][a - 1];
      continue;
    }
    for (let x = start; x < start + wide; x++) {
      for (let r = 0; r < 3; r++) l.tiles[top + r][x] = r ? T.WATER : T.WATER_TOP;
      // Flowers and bushes do not float.
      if ([T.DECORATION_FLOWER, T.DECORATION_PROP].includes(l.tiles[top - 1][x])) l.tiles[top - 1][x] = T.EMPTY;
    }
    before = start + wide; c = start + wide;
  }
}

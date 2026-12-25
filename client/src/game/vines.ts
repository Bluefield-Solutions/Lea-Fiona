// Swinging vines. One press of jump lets go in the direction of the swing. If
// another vine hangs there, the flight ends exactly at its loose end, wherever
// that will be by then; otherwise it is a long leap to the bank.
import type { GameEngine } from './engine';
import type { InputManager } from './input';
import { ROPE_SWING_AMP, ROPE_SWING_DRIVE, TILE_SIZE as U } from './constants';

type Rope = { col: number; row: number; len: number; phase?: number };
const angle = (v: Rope, i: number, clock: number) => ROPE_SWING_AMP * Math.sin(clock * ROPE_SWING_DRIVE + (v.phase ?? i * 1.1));
const pivot = (v: Rope) => v.col * U + U / 2;
/** Where the loose end of a vine is at a tick of the level. */
export function vineEnd(v: Rope, i: number, clock: number) {
  const a = angle(v, i, clock);
  return { x: pivot(v) + v.len * Math.sin(a), y: v.row * U + v.len * Math.cos(a) };
}

/** Before the hero moves: where the held vine is, or which one is in reach. */
export function stepVines(g: GameEngine) {
  const ropes = g.level.swingRopes, p = g.player, clock = g.levelFrame;
  if (!ropes?.length) return;
  p.nearVine = false; p.vineGrabIndex = -1;
  if (p.onGround) { p.vineAim = null; p.vineCarry = 0; p.vineLock = 0; }
  if (p.vineLock > 0) p.vineLock--;
  if (p.isVineSwinging && p.vineIndex >= 0) {
    const i = p.vineIndex, v = ropes[i], end = vineEnd(v, i, clock), later = vineEnd(v, i, clock + 1);
    p.vineX = end.x; p.vineY = end.y;
    // Where the swing turns round, the side it has just reached counts.
    const speed = later.x - end.x;
    p.vineWay = Math.abs(speed) < 1.6 ? Math.sign(end.x - pivot(v)) || 1 : Math.sign(speed);
    return;
  }
  if (p.onGround || p.isClimbing) return;
  const px = p.x + p.width / 2, aim = p.vineAim;
  if (aim) {
    if (aim.left > 0) return;
    p.vineAim = null;
    const end = vineEnd(ropes[aim.index], aim.index, clock);
    if (Math.abs(px - end.x) < 30 && Math.abs(p.y - end.y) < 40) { p.nearVine = true; p.vineGrabIndex = aim.index; p.vineGrabCooldown = 0; return; }
  }
  // A generous handle along the lower part of the vine, also while rising.
  const py = p.y + 8;
  for (let i = 0; i < ropes.length; i++) {
    if (p.vineLock > 0 && i === p.vineReleasedIndex) continue;
    const end = vineEnd(ropes[i], i, clock);
    if (Math.abs(px - end.x) < 55 && py > end.y - 105 && py < end.y + 48) { p.nearVine = true; p.vineGrabIndex = i; return; }
  }
}

const FALL = .5;
/** The vine to fly to in this direction and the best time to arrive there. The
 *  nearest one goes first, unless it is just swinging past behind the hero. */
function choose(g: GameEngine, from: number, way: number) {
  const ropes = g.level.swingRopes!, p = g.player, me = pivot(ropes[from]);
  let best: { index: number; left: number; way: number } | null = null, least = 1 / 0;
  ropes.forEach((v, index) => {
    const far = (pivot(v) - me) * way / U;
    if (index === from || far <= 0 || far > 13 || Math.abs(v.row * U + v.len - p.y) > 7 * U) return;
    for (let left = 22; left <= 60; left++) {
      const end = vineEnd(v, index, g.levelFrame - 1 + left), vx = (end.x - p.x - p.width / 2) / left * way;
      if (vx < 1 || vx > 13) continue;
      const cost = far + Math.abs(left - 34) * .12 + Math.max(0, vx - 9) * 3 + Math.max(0, 2.5 - vx) * 6;
      if (cost < least) { least = cost; best = { index, left, way }; }
    }
  });
  return best;
}

/** After gravity, right before the move: steers the flight after letting go. */
export function guideVine(g: GameEngine, input: InputManager) {
  const p = g.player, against = p.vineReleaseDir > 0 ? input.left : input.right;
  if (p.vineReleasedThisFrame && p.vineReleasedIndex >= 0) {
    p.vineAim = choose(g, p.vineReleasedIndex, p.vineReleaseDir);
    p.vineCarry = p.velX; p.vineLock = 45; p.vineAgainst = against;
  }
  if (!p.vineCarry) return;
  if (p.isDead || p.isVineSwinging || p.isSwinging || p.isClimbing || p.grappleActive || p.isGroundPounding || p.dashTimer > 0 || p.wallContactDir === p.vineReleaseDir) {
    p.vineAim = null; p.vineCarry = 0; return;
  }
  // Whoever newly steers back, or presses down, takes over. A direction that
  // was already held while letting go does not count: the swing decides.
  if (!against) p.vineAgainst = false;
  if (against && !p.vineAgainst || input.down) { p.vineAim = null; p.vineCarry = 0; return; }
  const aim = p.vineAim;
  if (aim && aim.left > 0) {
    const end = vineEnd(g.level.swingRopes![aim.index], aim.index, g.levelFrame - 1 + aim.left);
    p.velX = (end.x - p.x - p.width / 2) / aim.left;
    p.velY = (end.y - p.y) / aim.left - FALL * (aim.left - 1) / 2;
    aim.left--;
  } else if (Math.abs(p.velX) < Math.abs(p.vineCarry)) p.velX = p.vineCarry;
  p.direction = p.vineReleaseDir;
}

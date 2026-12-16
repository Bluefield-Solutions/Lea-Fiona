import { TILE_SIZE } from '../constants';
import type { Renderer } from '../renderer.ts';

/** Trampolin-Sprungtuch als Boden — dunkle Matte, Gitter-Maschen, Neon-Rand oben. */
function drawTrampolineGroundTile(this: Renderer, ctx: CanvasRenderingContext2D, top: boolean) {
  const S = TILE_SIZE;
  const fillTone = '#343954';
  if (top) {
    const grad = ctx.createLinearGradient(0, 0, 0, S);
    grad.addColorStop(0, '#2c3048');
    grad.addColorStop(0.5, '#313650');
    grad.addColorStop(1, fillTone);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);
  } else {
    ctx.fillStyle = fillTone;
    ctx.fillRect(0, 0, S, S);
  }
  ctx.strokeStyle = 'rgba(74,82,116,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let g = 5; g < S; g += 6) { ctx.moveTo(g + 0.5, 0); ctx.lineTo(g + 0.5, S); ctx.moveTo(0, g + 0.5); ctx.lineTo(S, g + 0.5); }
  ctx.stroke();
  if (top) {
    ctx.fillStyle = '#ff3caa'; ctx.fillRect(0, 0, S, 3);
    ctx.fillStyle = '#3cdce6'; ctx.fillRect(0, 3, S, 2);
  }
}

/** Gepolsterter Steg als Plattform — Neon-Oberkante, Polster-Segmente. */
function drawTrampolinePlatformTile(this: Renderer, ctx: CanvasRenderingContext2D) {
  const S = TILE_SIZE;
  ctx.fillStyle = '#2e3248';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#3c4260';
  ctx.fillRect(0, 0, S, 10);
  ctx.fillStyle = '#50c878';
  ctx.fillRect(0, 0, S, 3);
  ctx.fillStyle = '#363a54';
  ctx.strokeStyle = 'rgba(70,76,104,0.7)';
  ctx.lineWidth = 1;
  for (let i = 2; i < S - 2; i += 8) {
    ctx.fillRect(i, 12, 6, S - 16);
    ctx.strokeRect(i + 0.5, 12.5, 6, S - 16);
  }
}

/** Trampolin (NOTE_BLOCK) — Sprungtuch-Oval, Federn, Neon-Rand, Polster-Abdeckung. */
function drawTrampolineNote(this: Renderer, ctx: CanvasRenderingContext2D) {
  // The illuminated rim meets the top of the bounce collider.
  const metal=ctx.createLinearGradient(0,8,0,31);
  metal.addColorStop(0,'#1c1940');metal.addColorStop(.52,'#8294c0');metal.addColorStop(1,'#202543');
  ctx.fillStyle=metal;
  ctx.beginPath();ctx.roundRect(1,24,30,8,3);ctx.fill();
  for (const x of [6,16,26]) {
    ctx.beginPath();ctx.moveTo(x,7);
    for(let i=0;i<7;i++)ctx.lineTo(x+(i%2?3:-3),9+i*2.7);
    ctx.strokeStyle='#151732';ctx.lineWidth=3.5;ctx.stroke();
    ctx.strokeStyle='#9ae8ff';ctx.lineWidth=1.5;ctx.stroke();
  }
  const rim=ctx.createLinearGradient(0,0,0,11);
  rim.addColorStop(0,'#fff797');rim.addColorStop(.4,'#ffb620');rim.addColorStop(1,'#fa256b');
  ctx.fillStyle=rim;ctx.beginPath();ctx.roundRect(0,0,32,11,5);ctx.fill();
  ctx.fillStyle='#2c194a';ctx.beginPath();ctx.ellipse(16,4,13,3,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ffae37';ctx.fillRect(6,26,20,2);
}

/** Trampolinpark-Deko — vier Varianten je nach Spalte (col % 4). */
function drawTrampolineProp(this: Renderer, ctx: CanvasRenderingContext2D, x: number, y: number, col: number) {
  const v = ((col % 4) + 4) % 4;
  ctx.save();
  ctx.translate(x, y);
  if (v === 0) {
    // Foam-Pit-Würfelhaufen.
    const cols = ['#e6505a', '#508cdc', '#f0be46', '#5ac878'];
    const cubes: [number, number][] = [[6, 20], [16, 12], [26, 20], [11, 4], [21, 4]];
    cubes.forEach(([cx, cy], k) => {
      ctx.fillStyle = cols[k % 4]; ctx.fillRect(cx, cy, 9, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(cx, cy, 9, 2);
    });
  } else if (v === 1) {
    // Dodgeball-Korb.
    ctx.fillStyle = '#5a6078'; ctx.fillRect(8, 18, 18, 12);
    ctx.strokeStyle = '#3c4258'; ctx.lineWidth = 1;
    for (let gx = 10; gx < 26; gx += 3) { ctx.beginPath(); ctx.moveTo(gx, 18); ctx.lineTo(gx, 30); ctx.stroke(); }
    const balls: [number, number, string][] = [[13, 16, '#e6505a'], [20, 15, '#508cdc'], [17, 20, '#f0be46']];
    for (const [bx, by, bc] of balls) { ctx.fillStyle = bc; ctx.beginPath(); ctx.arc(bx, by, 3.5, 0, Math.PI * 2); ctx.fill(); }
  } else if (v === 2) {
    // Markierungs-Pylon.
    ctx.fillStyle = '#f07828';
    ctx.beginPath(); ctx.moveTo(16, 8); ctx.lineTo(22, 28); ctx.lineTo(10, 28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dc6420'; ctx.fillRect(7, 27, 18, 3);
    ctx.fillStyle = '#fafafa'; ctx.fillRect(13, 15, 6, 5);
  } else {
    // Wasserspender.
    ctx.fillStyle = '#5a96c8'; ctx.fillRect(11, 12, 12, 18);
    ctx.fillStyle = '#a0d2f0'; ctx.fillRect(13, 6, 8, 7);
    ctx.fillStyle = '#28465e'; ctx.fillRect(15, 20, 4, 3);
  }
  ctx.restore();
}

export const tilesTrampolineMethods = {
  drawTrampolineGroundTile,
  drawTrampolinePlatformTile,
  drawTrampolineNote,
  drawTrampolineProp,
};

import { TILE_SIZE } from '../constants';
import type { Renderer } from '../renderer.ts';

/**
 * Wald-Bodendeko (DECORATION_PROP im Theme 'forest'). Vier Varianten nach
 * Spalte (col % 4): Farn, Pilzgruppe, Beerenbusch, Gras-/Blütenbüschel.
 * Alles im 32×32-Tile, am Boden verwurzelt (wächst nach oben). Bewusst kräftige,
 * natürliche Farben — der globale Wald-Grade ist neutral, also kommen sie durch.
 */
function drawForestProp(this: Renderer, ctx: CanvasRenderingContext2D, x: number, y: number, col: number) {
  const S = TILE_SIZE;
  const v = ((col % 4) + 4) % 4;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (v === 0) {
    // ── Farn: mehrere geschwungene Wedel aus einem Wurzelpunkt ──
    const bx = S / 2, by = S - 2;
    const fronds = [-0.9, -0.45, 0, 0.45, 0.9];
    for (const a of fronds) {
      const tipX = bx + Math.sin(a) * 13;
      const tipY = by - 22 + Math.abs(a) * 5;
      ctx.strokeStyle = a === 0 ? '#3f7a3a' : '#4c8a42';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + Math.sin(a) * 7, by - 13, tipX, tipY);
      ctx.stroke();
      // kleine Fiederblättchen
      ctx.strokeStyle = '#5aa04e';
      ctx.lineWidth = 1.2;
      for (let s = 0.35; s < 1; s += 0.3) {
        const px = bx + (tipX - bx) * s;
        const py = by + (tipY - by) * s;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 3, py - 3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 3, py - 3); ctx.stroke();
      }
    }
  } else if (v === 1) {
    // ── Pilzgruppe: drei rotkappige Pilze mit hellem Stiel & weißen Punkten ──
    const caps: [number, number, number][] = [[12, S - 6, 6], [21, S - 4, 5], [16, S - 12, 4.5]];
    for (const [cx, cy, r] of caps) {
      // Stiel
      ctx.fillStyle = '#efe7d2';
      ctx.fillRect(cx - r * 0.32, cy - r, r * 0.64, r + 3);
      // Kappe
      ctx.fillStyle = '#c8402f';
      ctx.beginPath(); ctx.ellipse(cx, cy - r, r, r * 0.8, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#e0583f';
      ctx.beginPath(); ctx.ellipse(cx - r * 0.3, cy - r * 1.15, r * 0.4, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      // weiße Tupfen
      ctx.fillStyle = '#fdf4e6';
      ctx.beginPath(); ctx.arc(cx + r * 0.3, cy - r * 1.1, 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx - r * 0.45, cy - r * 0.75, 0.9, 0, Math.PI * 2); ctx.fill();
    }
  } else if (v === 2) {
    // ── Beerenbusch: dichtes dunkelgrünes Laub mit roten Beeren ──
    ctx.fillStyle = '#2f6b34';
    const blobs: [number, number, number][] = [[13, S - 8, 8], [21, S - 9, 7], [17, S - 14, 7]];
    for (const [cx, cy, r] of blobs) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#3c8442';
    for (const [cx, cy, r] of blobs) { ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.35, r * 0.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#d83a4a';
    const berries: [number, number][] = [[11, S - 8], [17, S - 6], [22, S - 10], [15, S - 13], [20, S - 14]];
    for (const [bx, by] of berries) {
      ctx.beginPath(); ctx.arc(bx, by, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f27a86'; ctx.beginPath(); ctx.arc(bx - 0.5, by - 0.5, 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d83a4a';
    }
  } else {
    // ── Gras-/Blütenbüschel: hohe Halme mit einer kleinen Blüte ──
    const bx = S / 2, by = S - 2;
    ctx.strokeStyle = '#4f9a48';
    ctx.lineWidth = 1.8;
    for (const a of [-0.5, -0.2, 0.15, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(bx + a * 6, by);
      ctx.quadraticCurveTo(bx + a * 12, by - 14, bx + a * 20, by - 20 - Math.abs(a) * 4);
      ctx.stroke();
    }
    // Blüte auf mittlerem Halm
    const fx = bx + 2, fy = by - 20;
    ctx.fillStyle = '#f2b53a';
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(fx + Math.cos(ang) * 3, fy + Math.sin(ang) * 3, 2.2, 1.4, ang, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#e26a9a';
    ctx.beginPath(); ctx.arc(fx, fy, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}


export const tilesForestMethods = {
  drawForestProp,
};

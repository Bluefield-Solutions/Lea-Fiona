import type { Renderer } from '../renderer.ts';
import { Camera } from '../camera.ts';






function drawTitleScreen(this: Renderer, _unlockedLevels: number) {
  // Moderner, ruhiger Startbildschirm-Hintergrund. Der klickbare Inhalt
  // (Titel, Levelraster, laufende Figuren, Hinweis) liegt im DOM-Overlay
  // (pages/game.tsx) — der Canvas liefert nur noch die Atmosphäre:
  // ein dunkler Mesh-Verlauf mit weich driftenden Farb-Orbs, Sternen und
  // einer sanften Vignette.
  const ctx = this.ctx;
  const W = this.viewportW;
  const H = this.viewportH;
  const t = this.time;

  // Magischer Abenteuerland-Dämmerungshimmel: Nachtblau oben → violett →
  // warmes Magenta → goldene Horizontglut unten (v466: aus „Weltraum" wird eine
  // weite Landschaft bei Zauber-Dämmerung).
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0c1038');
  grad.addColorStop(0.38, '#241452');
  grad.addColorStop(0.62, '#4a1e5e');
  grad.addColorStop(0.8, '#8a3a5e');
  grad.addColorStop(1, '#d87a4e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Warme Sonnen-/Horizontglut hinter den Hügeln (Dämmerung über dem Land).
  const horizonY = H * 0.86;
  const sun = ctx.createRadialGradient(W * 0.5, horizonY, 0, W * 0.5, horizonY, Math.max(W, H) * 0.55);
  sun.addColorStop(0, 'rgba(255,214,130,0.45)');
  sun.addColorStop(0.4, 'rgba(255,150,90,0.18)');
  sun.addColorStop(1, 'rgba(255,150,90,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);

  // Weiche, driftende Farb-Orbs (Welten-Farben) im oberen Himmel.
  const orbs = [
    { hue: 265, x: 0.22, y: 0.20, r: 0.50, a: 0.34, sx: 0.6, sy: 0.4 },
    { hue: 190, x: 0.82, y: 0.16, r: 0.46, a: 0.28, sx: -0.5, sy: 0.5 },
    { hue: 330, x: 0.70, y: 0.40, r: 0.42, a: 0.24, sx: 0.4, sy: -0.3 },
    { hue: 45, x: 0.16, y: 0.44, r: 0.38, a: 0.20, sx: 0.5, sy: -0.4 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const o of orbs) {
    const cx = (o.x + Math.sin(t * 0.005 * o.sx) * 0.045) * W;
    const cy = (o.y + Math.cos(t * 0.005 * o.sy) * 0.045) * H;
    const rad = o.r * Math.max(W, H);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, `hsla(${o.hue}, 85%, 62%, ${o.a})`);
    g.addColorStop(1, `hsla(${o.hue}, 85%, 62%, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();

  // Sterne (nur im oberen, dunklen Himmel).
  this.drawStars({ x: 0 } as Camera);

  // Gestaffelte Abenteuerland-Hügel am unteren Rand → macht aus dem Himmel eine
  // WELT (Landschaft), auf der die Lauf-Figuren des Overlays stehen.
  const hills: { y: number; amp: number; col: string; freq: number; ph: number; rim?: string }[] = [
    { y: 0.74, amp: 0.045, col: 'rgba(74,48,104,0.6)', freq: 0.5, ph: 0.4 },
    { y: 0.82, amp: 0.055, col: 'rgba(48,28,74,0.82)', freq: 0.8, ph: 2.1 },
    { y: 0.9, amp: 0.05, col: 'rgba(26,14,44,0.96)', freq: 1.15, ph: 4.0, rim: 'rgba(255,170,110,0.4)' },
  ];
  for (const hl of hills) {
    const baseY = H * hl.y;
    const a = H * hl.amp;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, baseY);
    for (let x = 0; x <= W; x += 8) {
      const u = x / W * Math.PI * 2;
      const y = baseY - Math.sin(u * hl.freq + hl.ph) * a - Math.sin(u * hl.freq * 2.3 + hl.ph * 1.6) * a * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = hl.col;
    ctx.fill();
    if (hl.rim) {
      ctx.strokeStyle = hl.rim;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 8) {
        const u = x / W * Math.PI * 2;
        const y = baseY - Math.sin(u * hl.freq + hl.ph) * a - Math.sin(u * hl.freq * 2.3 + hl.ph * 1.6) * a * 0.3;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  // Sanfte Vignette für Fokus und Tiefe (oben stärker, unten offen für die Glut).
  const vig = ctx.createRadialGradient(W / 2, H * 0.4, Math.min(W, H) * 0.2, W / 2, H * 0.46, Math.max(W, H) * 0.8);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}





export const hudMethods = {
  drawTitleScreen,
};

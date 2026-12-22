import type { Renderer } from '../renderer.ts';

// Everything dangerous that is no walking enemy, and the dragon.
export function softShadowEllipse(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, col: string,
) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, Math.max(1, ry), 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.62, Math.max(1, ry * 0.62), 0, 0, Math.PI * 2); ctx.fill();
}

function rrPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawDragonBoss(this: Renderer, x: number, y: number, w: number, h: number, direction: number, frame: number, hp: number, maxHp: number, isDead: boolean, windupTimer: number, t: number) {
  const ctx = this.ctx;
  const cx = x + w / 2, cyBase = y + h;
  const phase = maxHp - hp;
  const frames = this.dracheFrames;
  const roaring = !isDead && windupTimer > 0;
  // Posen-Index: 4 = Brüllen (Telegraph, kein Feuer), sonst Laufzyklus 0-3.
  let idx = 0;
  if (isDead) idx = 4;
  else if (roaring) idx = 4;
  else idx = Math.floor(t * 0.16) % 4;
  const img = frames[idx] || frames[0];

  ctx.save();
  // Wut-Aura ab dem ersten Treffer — grüner Puls, verstärkt beim Brüllen.
  if (!isDead && (phase >= 1 || roaring)) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.2);
    const boost = roaring ? 0.10 : 0;
    const ar = w * (0.62 + phase * 0.12);
    const aura = ctx.createRadialGradient(cx, y + h * 0.4, w * 0.25, cx, y + h * 0.4, ar);
    aura.addColorStop(0, `rgba(140,255,150,${(0.08 + phase * 0.05 + boost) * pulse})`);
    aura.addColorStop(1, 'rgba(140,255,150,0)');
    ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(cx, y + h * 0.4, ar, 0, Math.PI * 2); ctx.fill();
  }

  if (img && img.width) {
    // Das Sprite füllt (leicht überragend) die HOHE Drachen-Trefferbox: der Kopf
    // sitzt nahe der Box-Oberkante, damit der Kopfsprung sauber zählt.
    // Beim Brüllen ein kurzes „Aufbäumen", sonst leichtes Atem-Wippen.
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    ctx.shadowColor='#9efe7488';ctx.shadowBlur=6;
    const SCALE = 1.08;
    const rearUp = roaring ? 0.05 * (0.5 + 0.5 * Math.sin(t * 0.5)) : 0;
    const breathe = isDead ? 0 : Math.sin(t * 0.08) * 0.012;
    const drawH = h * SCALE * (1 + rearUp + breathe);
    const drawW = drawH * (img.width / img.height);
    ctx.translate(cx, cyBase);
    const dir = direction === 1 ? -1 : 1;   // Sprite blickt nach links; spiegeln je Richtung
    ctx.scale(dir, 1);
    ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  } else {
    ctx.restore();
  }
}

function drawGeyser(this: Renderer, x: number, y: number, w: number, h: number, phase: number, blastH: number, time: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(blastH)) return;
  const ctx = this.ctx;
  // P4 · Kontaktschatten unter dem Gully
  softShadowEllipse(ctx, x + w / 2, y + h + 1, w * 0.5, 2.5, this.getThemeAccent().shadow);
  ctx.save();
  const cx = x + w / 2, base = y + h;
  // Gully-Basis (immer)
  ctx.fillStyle = '#4a4f57';
  rrPath(ctx, x, y, w, h, 3); ctx.fill();
  ctx.strokeStyle = '#2c3036'; ctx.lineWidth = 1;
  for (const gx of [0.3, 0.5, 0.7]) { ctx.beginPath(); ctx.moveTo(x + w * gx, y + 2); ctx.lineTo(x + w * gx, base - 2); ctx.stroke(); }
  if (phase === 1) {
    // Vorwarnung: kleine Blubber-Wölkchen am Gully
    ctx.fillStyle = 'rgba(200,225,240,0.7)';
    for (let i = 0; i < 3; i++) {
      const px = cx + Math.sin(time * 0.5 + i) * 4;
      ctx.beginPath(); ctx.arc(px, y - 2 - (i * 3), 1.6 + i * 0.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (phase === 2) {
    // Aktiver Strahl: heller Dampf-/Wasserstoß nach oben
    const top = base - blastH;
    // P8 · additiver Glow um den Strahl (leuchtet in die Nacht).
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const jg = ctx.createRadialGradient(cx, base - blastH * 0.5, 2, cx, base - blastH * 0.5, w * 1.3);
    jg.addColorStop(0, 'rgba(180,226,246,0.26)');
    jg.addColorStop(1, 'rgba(180,226,246,0)');
    ctx.fillStyle = jg;
    ctx.fillRect(cx - w * 1.3, top - 6, w * 2.6, blastH + 12);
    ctx.restore();
    const g = ctx.createLinearGradient(0, base, 0, top);
    g.addColorStop(0, 'rgba(210,235,248,0.9)');
    g.addColorStop(1, 'rgba(210,235,248,0.15)');
    ctx.fillStyle = g;
    const wob = Math.sin(time * 0.8) * 2;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.32, base);
    ctx.quadraticCurveTo(cx - w * 0.5 + wob, base - blastH * 0.5, cx - w * 0.16, top);
    ctx.lineTo(cx + w * 0.16, top);
    ctx.quadraticCurveTo(cx + w * 0.5 + wob, base - blastH * 0.5, cx + w * 0.32, base);
    ctx.closePath(); ctx.fill();
    // Tröpfchen an der Spitze
    ctx.fillStyle = 'rgba(230,244,252,0.85)';
    for (let i = 0; i < 4; i++) {
      const dx = Math.sin(time * 0.9 + i * 1.7) * w * 0.4;
      ctx.beginPath(); ctx.arc(cx + dx, top + Math.abs(Math.cos(time + i)) * 6, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawMagicBolt(this: Renderer, x: number, y: number, w: number, h: number, frame: number) {
  const ctx = this.ctx;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) / 2;
  // Welt 13: das Boss-Projektil ist ein „Fehler"/Glitch (kein Magie-Orb).
  if (this.currentTheme === 'bluefield') {
    const t = this.time;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = 'rgba(255,60,50,0.8)'; ctx.shadowBlur = 8;
    ctx.fillStyle = '#e5342c';
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(80,220,255,0.6)';
    ctx.fillRect(-r - 2 + Math.sin(t * 0.5) * 2, -r * 0.4, r * 2, 2);
    ctx.fillStyle = 'rgba(255,80,200,0.6)';
    ctx.fillRect(-r + 2, r * 0.25, r * 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(r * 1.5)}px monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 1);
    ctx.restore();
    return;
  }
  // Welt 16: Boss-Projektil ist ein Feuerball (Drachen-Atem).
  if (this.currentTheme === 'dragon') {
    const t = this.time;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = 'rgba(255,140,30,0.9)'; ctx.shadowBlur = 12;
    // Flacker-Schweif hinter dem Ball.
    const flick = 1 + Math.sin(t * 0.8) * 0.15;
    const tail = ctx.createLinearGradient(r * 1.4, 0, -r * 0.6, 0);
    tail.addColorStop(0, 'rgba(255,220,120,0)');
    tail.addColorStop(0.5, 'rgba(255,150,40,0.55)');
    tail.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = tail;
    ctx.beginPath(); ctx.ellipse(r * 0.2, 0, r * 1.5, r * 0.7 * flick, 0, 0, Math.PI * 2); ctx.fill();
    // Kern (heiß nach außen).
    const core = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
    core.addColorStop(0, '#fff6d0'); core.addColorStop(0.4, '#ffd23a'); core.addColorStop(0.75, '#ff7a1e'); core.addColorStop(1, '#e0400f');
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(0, 0, r * flick, 0, Math.PI * 2); ctx.fill();
    // Kleine Flammenzacken oben.
    ctx.fillStyle = 'rgba(255,180,60,0.8)';
    for (let k = -1; k <= 1; k++) {
      const fx = k * r * 0.5;
      ctx.beginPath();
      ctx.moveTo(fx - 1.6, -r * 0.4);
      ctx.quadraticCurveTo(fx, -r * (1.0 + Math.sin(t * 0.6 + k) * 0.2), fx + 1.6, -r * 0.4);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    return;
  }
  const hue = (frame * 8) % 360;
  ctx.save();
  // Glow halo
  ctx.shadowColor = `hsla(${hue}, 100%, 70%, 0.9)`;
  ctx.shadowBlur = 10;
  // Outer orb
  const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 1.4);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.4, `hsl(${hue}, 100%, 70%)`);
  grad.addColorStop(1, `hsl(${(hue + 60) % 360}, 80%, 35%)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // Inner spark cross
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1;
  const spike = r * 0.9;
  ctx.beginPath();
  ctx.moveTo(cx - spike, cy);
  ctx.lineTo(cx + spike, cy);
  ctx.moveTo(cx, cy - spike);
  ctx.lineTo(cx, cy + spike);
  ctx.stroke();
  ctx.restore();
}

function drawBombExplosion(this: Renderer, x: number, y: number, w: number, h: number, progress: number) {
  const ctx = this.ctx;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const maxR = Math.min(w, h) / 2;
  const eased = 1 - Math.pow(1 - progress, 2);
  const r = maxR * (0.4 + eased * 0.6);
  const alpha = 1 - progress;
  ctx.save();
  ctx.globalAlpha = alpha;
  // Outer shockwave ring.
  ctx.strokeStyle = 'rgba(255, 220, 120, 0.8)';
  ctx.lineWidth = 3 - progress * 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.1, 0, Math.PI * 2);
  ctx.stroke();
  // Hot core.
  const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
  grad.addColorStop(0, '#fff7d0');
  grad.addColorStop(0.4, '#ffb13a');
  grad.addColorStop(0.85, '#c12d10');
  grad.addColorStop(1, 'rgba(80, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // Embers radiating outward.
  ctx.fillStyle = 'rgba(255, 200, 80, 0.9)';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const er = r * (0.6 + eased * 0.5);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * er, cy + Math.sin(a) * er, 2 * (1 - progress), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDragonEgg(this: Renderer, x: number, y: number, w: number, h: number, cracking: boolean, crackTimer: number, t: number) {
  const ctx = this.ctx;
  const cx = x + w / 2;
  const wob = cracking ? Math.sin(t * 0.6) * 2.2 : Math.sin(t * 0.06) * 0.8;
  ctx.save();
  ctx.translate(cx + wob, 0);
  // Bodenschatten.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, y + h, w * 0.4, 3, 0, 0, Math.PI * 2); ctx.fill();
  // Ei-Körper (Verlauf grün-creme).
  const g = ctx.createRadialGradient(-w * 0.15, y + h * 0.35, 2, 0, y + h * 0.55, w * 0.6);
  g.addColorStop(0, '#eaf7e0'); g.addColorStop(0.6, '#b9e0a0'); g.addColorStop(1, '#7bb85e');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, y + h * 0.55, w * 0.42, h * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  // Sprenkel.
  ctx.fillStyle = 'rgba(60,110,40,0.55)';
  for (const [sx, sy, r] of [[-4,0.4,2],[3,0.55,2.4],[-2,0.72,1.6],[5,0.32,1.4]] as [number,number,number][]) {
    ctx.beginPath(); ctx.arc(sx, y + h * sy, r, 0, Math.PI * 2); ctx.fill();
  }
  // Glanz.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-w * 0.16, y + h * 0.34, 2.4, 4, -0.4, 0, Math.PI * 2); ctx.fill();
  if (cracking) {
    // Risse + warm-grünes Glühen, das mit dem Timer wächst.
    const p = Math.min(1, crackTimer / 26);
    ctx.strokeStyle = 'rgba(40,30,10,0.75)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.2, y + h * 0.35);
    ctx.lineTo(-2, y + h * 0.5); ctx.lineTo(-w * 0.12, y + h * 0.62);
    ctx.lineTo(3, y + h * 0.72);
    ctx.stroke();
    ctx.fillStyle = `rgba(150,255,150,${0.25 * p})`;
    ctx.beginPath(); ctx.ellipse(0, y + h * 0.55, w * 0.5, h * 0.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCoconut(this: Renderer, x: number, y: number, w: number, h: number, spin: number) {
  const ctx = this.ctx;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(spin);
  // Kokosnuss: braun mit Faserstruktur.
  ctx.fillStyle = '#5a3a18';
  ctx.beginPath();
  ctx.arc(0, 0, w / 2 - 1, 0, Math.PI * 2);
  ctx.fill();
  // Faserdetails.
  ctx.strokeStyle = '#3a2010';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 2, Math.sin(a) * 2);
    ctx.lineTo(Math.cos(a) * (w / 2 - 2), Math.sin(a) * (w / 2 - 2));
    ctx.stroke();
  }
  // 3 Augen — typische Kokos-Punkte.
  ctx.fillStyle = '#1a0500';
  ctx.fillRect(-3, -3, 2, 2);
  ctx.fillRect(2, -3, 2, 2);
  ctx.fillRect(-1, 2, 2, 2);
  ctx.restore();
}

function drawSnowball(this: Renderer, x: number, y: number, w: number, h: number, spin: number) {
  const ctx = this.ctx;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(spin);
  // Schneeball weiß mit hellblauem Schatten.
  const grad = ctx.createRadialGradient(-w * 0.15, -h * 0.15, 1, 0, 0, w / 2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.7, '#e8f0ff');
  grad.addColorStop(1, '#a8c0e0');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, w / 2 - 1, 0, Math.PI * 2);
  ctx.fill();
  // Eis-Funkeln.
  ctx.fillStyle = '#fff';
  ctx.fillRect(-w * 0.20, -w * 0.10, 2, 2);
  ctx.fillRect(w * 0.10, w * 0.05, 1, 1);
  ctx.restore();
}

export const hazardMethods = {
  drawDragonBoss, drawGeyser, drawMagicBolt, drawBombExplosion, drawDragonEgg, drawCoconut, drawSnowball,
};

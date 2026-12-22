import { jungleHero } from './jungleArt';
import type { Renderer } from '../renderer.ts';

function drawPlayer(
  this: Renderer,
  x: number, y: number, width: number, height: number,
  direction: number, frame: number,
  isJumping: boolean, isRunning: boolean, velY: number,
  isDead: boolean, invincibleTimer: number,
  isDucking = false, velX = 0,
  // Mario-feel pose flags. Each is rendered as an additive transform on
  // top of the existing walk/run/duck logic — none of them swap sprites,
  // they just modify squash/tilt + an optional shimmer overlay.
  isSkidding = false, isSliding = false, isWallSliding = false,
  isPCharged = false,
  // New ability/power-up flags.
  starTimer = 0, starTotal = 1, isGroundPounding = false,
  // Landing-squash window — non-zero just after touching down. Engine sets
  // 12 for hard falls, 6 for normal hops. Renderer interprets >6 as hard.
  landingFrame = 0,
  // Power-Größe: false → klein (Grundform), true → groß (Power-Up).
  isPoweredUp = false,
  // Superkraft-Move: aktiver Countdown + Gesamtdauer (0 = inaktiv).
  superMoveTimer = 0, superMoveTotal = 1,
  // Charakterwahl: true → Lea-Sprite, false → Fiona-Sprite. Unabhängig von der
  // Power-Größe (isPoweredUp) — die gewählte Figur bleibt klein wie groß dieselbe.
  useLeaSprite = false,
  // Feuerblume-Zustand (Plüsch-Welt: entscheidet Elefant-Form + Wasserspritzer).
  hasFire = false,
  // Charakterwahl: true → Stephan (echte Sprite-Frames) global. Überschreibt
  // die Lea/Fiona-Prozedur-Grafik, wird aber selbst von den erzwungenen
  // Theme-Figuren (Plüsch-Tier, Welt-19-Stephan) übersteuert.
  useStephanSprite = false,
  useVioSprite = false,
  cape = false, gliding = false,
) {
  const ctx = this.ctx;

  // Star aura — drawn UNDER the sprite so it reads as a halo.
  // Last STAR_FADE_FRAMES (90) it flickers fast to telegraph wear-off.
  if (starTimer > 0 && !isDead) {
    const fading = starTimer < 90;
    const alpha = fading ? (Math.floor(this.time / 3) % 2 === 0 ? 0.85 : 0.35) : 0.85;
    this.drawStarAura(x, y, width, height, this.time, alpha);
  }

  // Salto-„Wusch": goldene Funken-Spur, die der Drehung nachläuft (rein visuell,
  // in Screen-Koordinaten, damit sie nicht mitrotiert). Nur während des Saltos.
  if (this.playerFlipAngle && !isDead) {
    const cx0 = x + width / 2, cy0 = y + height / 2;
    const r = height * 0.74;
    const a = this.playerFlipAngle;
    const dir = a >= 0 ? 1 : -1;
    ctx.save();
    // Weicher goldener Schweif-Bogen hinter der Drehung.
    ctx.strokeStyle = 'rgba(255,232,150,0.4)';
    ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx0, cy0, r, dir > 0 ? a - 1.5 : a - 0.1, dir > 0 ? a - 0.1 : a + 1.5, dir < 0);
    ctx.stroke();
    // Funken-Sternchen entlang des Schweifs, nach hinten ausblendend.
    for (let k = 1; k <= 5; k++) {
      const ta = a - dir * k * 0.3;
      const px = cx0 + Math.cos(ta) * r, py = cy0 + Math.sin(ta) * r;
      const al = 0.8 * (1 - k / 6);
      const rr = 3.8 - k * 0.5;
      ctx.fillStyle = `rgba(255,236,150,${al})`;
      ctx.beginPath(); ctx.arc(px, py, rr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${al * 0.85})`;
      ctx.beginPath(); ctx.arc(px, py, rr * 0.45, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Tarzan-Absprung-„Wusch": goldene Bewegungs-Spur hinter der Figur, die kurz
  // nach dem Loslassen eines Schwingseils aufblitzt und ausklingt (Screen-Koord).
  if (this.playerVineFling > 0 && !isDead) {
    const f = this.playerVineFling;               // 1 → 0
    const dir = this.playerVineFlingDir < 0 ? -1 : 1;
    const cx0 = x + width / 2, cy0 = y + height / 2;
    ctx.save();
    ctx.lineCap = 'round';
    // Drei nachlaufende Speed-Bögen, nach hinten schwächer.
    for (let k = 1; k <= 3; k++) {
      const back = -dir * (10 + k * 9);
      const al = 0.42 * f * (1 - (k - 1) / 3);
      ctx.strokeStyle = `rgba(255,228,138,${al})`;
      ctx.lineWidth = 4.5 - k;
      ctx.beginPath();
      ctx.moveTo(cx0 + back, cy0 - height * 0.28);
      ctx.quadraticCurveTo(cx0 + back - dir * 6, cy0, cx0 + back, cy0 + height * 0.28);
      ctx.stroke();
    }
    // Ein paar goldene Funken im Schweif.
    for (let k = 1; k <= 4; k++) {
      const sx = cx0 - dir * (8 + k * 7);
      const sy = cy0 + (k % 2 === 0 ? -1 : 1) * (height * 0.12);
      const al = 0.7 * f * (1 - k / 5);
      ctx.fillStyle = `rgba(255,240,170,${al})`;
      ctx.beginPath(); ctx.arc(sx, sy, 2.6 - k * 0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  ctx.save();

  // The aura above already indicates star power. Keep the articulated
  // silhouette sharp and avoid a separate blur pass per limb on mobile.
  if (invincibleTimer > 0 && superMoveTimer<=0 && Math.floor(this.time / 3) % 2 === 0) {
    ctx.globalAlpha = 0.5;
  }

  const jungleRow = useVioSprite ? 3 : useStephanSprite ? 2 : useLeaSprite ? 0 : 1;
  if (isDead) {
    ctx.translate(x, y);
    jungleHero(this, jungleRow, width, height, isPoweredUp, 0, hasFire, 0, true);
    ctx.restore();
    return;
  }

  ctx.translate(x + width / 2, y + height / 2);
  // Salto (Trampolin): volle Drehung um den Mittelpunkt, VOR der Spiegelung,
  // damit die Drehrichtung der Bewegung folgt (rein visuell, keine Kollision).
  if (this.playerFlipAngle) ctx.rotate(this.playerFlipAngle);
  if (direction < 0) ctx.scale(-1, 1);
  ctx.translate(-width / 2, -height / 2);

  this.heroMantle = cape ? (c,w,h) => drawButterflyMantle(c,w,h,this.time,gliding,velX) : null;
  if (hasFire && this.currentTheme!=='plush') drawFireSpark(ctx,width,height,this.time);
  jungleHero(this, jungleRow, width, height, isPoweredUp, starTimer, hasFire,
    superMoveTimer > 0 ? Math.max(0, 1 - (superMoveTimer + this.time - this.poseTime) / Math.max(1, superMoveTotal)) : 0);
  this.heroMantle = null;

  ctx.restore();

  // P-meter shimmer: drawn AFTER the sprite, in world coords, so it isn't
  // affected by the local mirror/tilt of the body. A soft yellow ring
  // pulse around the feet that hints "next jump is boosted!".
  if (isPCharged && !isDead) {
    drawPMeterShimmer(ctx, x + width / 2, y + height, width, this.time);
  }
  // Ground-pound trail: thin streaky lines above the player while diving.
  if (isGroundPounding && !isDead) {
    drawPoundTrail(ctx, x + width / 2, y, width, this.time);
  }
  // Suppress unused-var noise (starTotal reserved for future fade ramping).
  void starTotal;
}

// Draw behind the hero in the same mirrored coordinate system as the pose.
function drawButterflyMantle(c:CanvasRenderingContext2D,w:number,h:number,t:number,gliding:boolean,vx:number){
  c.save();
  c.shadowBlur=0;
  c.translate(w*.44,h*.46);
  const k=h/94;
  c.scale(k,k);
  c.rotate((gliding ? .47 : -.52+Math.min(.5,Math.abs(vx)*.09))+.08*Math.sin(t*.2));
  c.scale(gliding ? 1.25+.1*Math.sin(t*.34) : .93,1);
  const silk=c.createLinearGradient(-40,0,-6,16);
  silk.addColorStop(0,'#83fff4');silk.addColorStop(.32,'#0ebeca');
  silk.addColorStop(.72,'#8350d6');silk.addColorStop(1,'#381970');
  c.beginPath();c.moveTo(2,0);
  c.bezierCurveTo(-11,-9,-56,-35,-42,-5);
  c.quadraticCurveTo(-38,6,-29,7);
  c.bezierCurveTo(-46,23,-22,35,2,0);
  c.fillStyle=silk;c.fill();c.strokeStyle='#352762';c.lineWidth=1.6;c.stroke();
  c.beginPath();c.moveTo(-2,1);c.quadraticCurveTo(-17,5,-29,7);
  c.moveTo(-5,1);c.lineTo(-34,-8);c.strokeStyle='#f9edf7aa';c.lineWidth=1;c.stroke();
  c.fillStyle='#ffef94';
  for(const [x,y,r] of [[-37,-8,3],[-34,-1,1.8],[-29,15,2.4]]){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  c.restore();
}

function drawFireSpark(c:CanvasRenderingContext2D,w:number,h:number,t:number){
  c.save();
  c.translate(w*.97,h*.50+Math.sin(t*.13)*2);
  c.shadowColor='#ff7827';c.shadowBlur=7;
  c.beginPath();c.moveTo(0,-10);
  c.bezierCurveTo(0,-4,-12,1,-4,7);c.bezierCurveTo(3,12,11,3,0,-10);
  c.fillStyle='#ff5117';c.fill();c.strokeStyle='#ffde69';c.lineWidth=1;c.stroke();
  c.beginPath();c.ellipse(0,3,3,4,0,0,Math.PI*2);c.fillStyle='#fff694';c.fill();
  c.restore();
}

function drawPoundTrail(ctx: CanvasRenderingContext2D, cx: number, topY: number, w: number, time: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(180, 220, 255, 0.85)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 4; i++) {
    const off = ((time + i * 4) % 16) - 4;
    const ax = cx - w * 0.4 + (i % 2 === 0 ? 0 : w * 0.8);
    ctx.beginPath();
    ctx.moveTo(ax, topY - 22 - off);
    ctx.lineTo(ax + (i % 2 === 0 ? -2 : 2), topY - 4 - off);
    ctx.stroke();
  }
  // Center burst arrow
  ctx.fillStyle = 'rgba(255, 240, 140, 0.95)';
  ctx.beginPath();
  ctx.moveTo(cx - 4, topY - 8);
  ctx.lineTo(cx + 4, topY - 8);
  ctx.lineTo(cx, topY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPMeterShimmer(ctx: CanvasRenderingContext2D, cx: number, footY: number, w: number, time: number) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 0.25);
  const rx = (w / 2) * (0.95 + pulse * 0.25);
  const ry = Math.max(2, rx * 0.32);
  ctx.save();
  ctx.translate(cx, footY - 1);
  ctx.scale(1, ry / rx);
  const grad = ctx.createRadialGradient(0, 0, rx * 0.3, 0, 0, rx);
  const a = (0.30 + 0.30 * pulse).toFixed(3);
  grad.addColorStop(0, `rgba(255, 220, 70, ${a})`);
  grad.addColorStop(0.6, `rgba(255, 200, 40, ${(parseFloat(a) * 0.4).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(255, 200, 40, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export const playerMethods = {
  drawPlayer,
};

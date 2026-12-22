import { worldEnemy, worldCoin } from './worldArt';
import { checkpoint, goal, turn } from './objects';
import { glow } from './vista';
import { Art, junglePrize } from './jungleArt';
import type { Renderer } from '../renderer.ts';

// A glowing ball with a short tail, painted once per kind and turn of the flame.
const orbs = new Map<string, HTMLCanvasElement>();
const ORB = {
  fire: ['#fffbe0', '#ffd65a', '#ff8a1f', '#d63310', '#6b1206'],
  ice: ['#ffffff', '#d9f6ff', '#7ccdf5', '#2f7fc4', '#143a72'],
  plasma: ['#fff2ff', '#f3b8ff', '#c25cff', '#7a22c9', '#34105f'],
  water: ['#ffffff', '#e2f6ff', '#93d5f7', '#3f9ddd', '#1c5a96'],
} as const;
function orb(kind: keyof typeof ORB, step: number) {
  const key = kind + step, old = orbs.get(key);
  if (old) return old;
  const cv = document.createElement('canvas'); cv.width = 144; cv.height = 96;
  const c = cv.getContext('2d')!, [hot, light, mid, deep, line] = ORB[kind];
  // The ball sits at 96/48 with radius 32, its tail points left.
  const body = (r: number, tail: number, fill: string | CanvasGradient) => {
    c.beginPath(); c.arc(96, 48, r, -Math.PI / 2, Math.PI / 2);
    const u = step / 4 * Math.PI * 2, y = Math.sin(u) * 5;
    c.bezierCurveTo(96 - r * .9, 48 + r, 96 - r * 1.1, 48 + r * .5, 96 - r - tail * .55, 48 + r * .62 + y * .5);
    c.quadraticCurveTo(96 - r * 1.05, 48 + r * .2, 96 - r - tail, 48 + y);
    c.quadraticCurveTo(96 - r * 1.05, 48 - r * .2, 96 - r - tail * .5, 48 - r * .66 - y * .5);
    c.bezierCurveTo(96 - r * 1.1, 48 - r * .5, 96 - r * .9, 48 - r, 96, 48 - r);
    c.fillStyle = fill; c.fill();
  };
  body(34, 50, line);
  const g = c.createRadialGradient(100, 42, 2, 92, 48, 46);
  g.addColorStop(0, light); g.addColorStop(.42, mid); g.addColorStop(1, deep);
  body(31, 44, g);
  const core = c.createRadialGradient(98, 48, 1, 96, 48, 24);
  core.addColorStop(0, hot); core.addColorStop(.45, light); core.addColorStop(1, mid + '00');
  body(22, 22, core);
  c.fillStyle = '#ffffffd8'; c.beginPath(); c.ellipse(104, 31, 8, 4.4, .5, 0, Math.PI * 2); c.fill();
  orbs.set(key, cv);
  return cv;
}
function throwOrb(ctx: CanvasRenderingContext2D, kind: keyof typeof ORB, x: number, y: number, w: number, h: number, angle: number, t: number) {
  const s = Math.min(w, h) / 2 / 32;
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(angle); ctx.imageSmoothingEnabled = true;
  ctx.drawImage(orb(kind, Math.floor(t / 4) & 3), -96 * s, -48 * s, 144 * s, 96 * s);
  ctx.restore();
}

function drawFireball(this: Renderer, x: number, y: number, w: number, h: number, variant: 'fire' | 'ice' | 'plasma', t: number, angle = 0) {
  throwOrb(this.ctx, variant, x, y, w, h, angle, t);
}

function drawGhost(this: Renderer, x: number, y: number, w: number, h: number, direction: number, variant: 'castle' | 'space', t: number) {
  const ctx = this.ctx;
  const wobble = Math.sin(t * 0.08) * 1.5;
  const body = variant === 'space' ? 'rgba(180, 220, 255, 0.85)' : 'rgba(245, 245, 250, 0.85)';
  const eye = '#1a1a2a';
  ctx.save();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h * 0.35, w / 2, Math.PI, 0);
  ctx.lineTo(x + w, y + h - 2 + wobble);
  // Wavy bottom.
  const segs = 4;
  for (let i = 0; i < segs; i++) {
    const sx = x + w - (i + 1) * (w / segs);
    const sy = y + h - 2 + (i % 2 === 0 ? -3 : 3) + wobble;
    ctx.lineTo(sx, sy);
  }
  ctx.lineTo(x, y + h * 0.35);
  ctx.closePath();
  ctx.fill();
  // Eyes — face the direction of travel.
  const eyeOffset = direction === -1 ? -2 : 2;
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(x + w / 2 - 5 + eyeOffset, y + h * 0.4, 2.5, 0, Math.PI * 2);
  ctx.arc(x + w / 2 + 5 + eyeOffset, y + h * 0.4, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFish(this: Renderer, x: number, y: number, w: number, h: number, direction: number, t: number) {
  if (this.currentTheme==='underwater' && worldEnemy(this,x,y,w,h,direction,t)) return;
  const ctx = this.ctx;
  const flap = Math.sin(t * 0.25) * 2;
  const flip = direction === -1 ? -1 : 1;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(flip, 1);
  // Body.
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, '#ffb84d');
  grad.addColorStop(1, '#cc6a00');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, w / 2 - 3, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.fillStyle = '#cc6a00';
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 2, 0);
  ctx.lineTo(-w / 2 - 4, -h / 2 + flap);
  ctx.lineTo(-w / 2 - 4, h / 2 - flap);
  ctx.closePath();
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(w / 2 - 8, -2, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(w / 2 - 7, -2, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStar(this: Renderer, x: number, y: number, w: number, h: number, frame: number) {
  if (junglePrize(this,Art.Star,x,y,w,h,frame)) return;
  const ctx = this.ctx;
  ctx.save();
  const cx = x + w / 2;
  const cy = y + h / 2;
  const pulse = 1 + Math.sin(frame * 0.18) * 0.08;
  const r = Math.min(w, h) * 0.45 * pulse;
  const inner = r * 0.45;
  const rot = frame * 0.04;
  // Rainbow shimmer: hue cycles, two layered gradients for sparkle.
  const hue = (frame * 4) % 360;
  // Outer rainbow halo (cheap radial gradient, blends behind the star).
  const halo = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 2.1);
  halo.addColorStop(0, `hsla(${hue}, 100%, 70%, 0.55)`);
  halo.addColorStop(0.5, `hsla(${(hue + 60) % 360}, 100%, 65%, 0.22)`);
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.shadowColor = `hsla(${hue}, 100%, 65%, 0.85)`;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffe24a';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI * 2 * i) / 10 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : inner;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  // Rainbow sheen overlay
  const sheen = ctx.createLinearGradient(-r, -r, r, r);
  sheen.addColorStop(0, `hsla(${hue}, 100%, 70%, 0.55)`);
  sheen.addColorStop(0.5, `hsla(${(hue + 120) % 360}, 100%, 70%, 0.35)`);
  sheen.addColorStop(1, `hsla(${(hue + 240) % 360}, 100%, 70%, 0.55)`);
  ctx.fillStyle = sheen;
  ctx.fill();
  // Center highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(-r * 0.18, -r * 0.18, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  // Eyes (Mario-star style — gives it a face)
  ctx.fillStyle = '#1a1a2a';
  ctx.beginPath();
  ctx.arc(-r * 0.2, -r * 0.05, r * 0.08, 0, Math.PI * 2);
  ctx.arc(r * 0.2, -r * 0.05, r * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}


// Eingewickeltes Bonbon — die "Süßigkeit", die Fiona zu Lea macht
// (ersetzt optisch das frühere Herz; Funktion bleibt das Power-up).
function drawCandy(this: Renderer, x: number, y: number, w: number, h: number, frame: number, _emerging: boolean) {
  if (junglePrize(this,Art.Heart,x,y,w,h,frame)) return;
  const ctx = this.ctx;
  ctx.save();

  const pulse = 1 + Math.sin(frame * 0.1) * 0.08;
  const glow = Math.sin(frame * 0.08) * 0.3 + 0.7;

  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(pulse, pulse);
  ctx.rotate(Math.sin(frame * 0.05) * 0.12); // sanftes Wackeln

  ctx.shadowColor = 'rgba(255, 120, 180, 0.6)';
  ctx.shadowBlur = 6 + glow * 4;

  const s = Math.min(w, h) * 0.40;   // Körperradius
  const wrap = s * 0.9;              // Wrapper-Länge seitlich

  // Wrapper-Enden links & rechts (gezackt)
  ctx.fillStyle = '#ff8ec2';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.5, -s * 0.15);
    ctx.lineTo(dir * (s * 0.5 + wrap), -s * 0.55);
    ctx.lineTo(dir * (s * 0.5 + wrap * 0.65), 0);
    ctx.lineTo(dir * (s * 0.5 + wrap), s * 0.55);
    ctx.lineTo(dir * s * 0.5, s * 0.15);
    ctx.closePath();
    ctx.fill();
  }

  // Bonbon-Körper mit Verlauf
  const grad = ctx.createRadialGradient(-s * 0.3, -s * 0.3, s * 0.1, 0, 0, s);
  grad.addColorStop(0, '#ffd6ec');
  grad.addColorStop(0.55, '#ff5fa2');
  grad.addColorStop(1, '#dd2f7c');
  ctx.beginPath();
  ctx.arc(0, 0, s, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Diagonale Streifen (klassischer Bonbon-Look)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, s, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = s * 0.16;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-s + i * s * 0.55, -s);
    ctx.lineTo(s + i * s * 0.55, s);
    ctx.stroke();
  }
  ctx.restore();

  // Glanz-Highlight
  ctx.beginPath();
  ctx.ellipse(-s * 0.32, -s * 0.34, s * 0.26, s * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.restore();
}

// Welt 19: Münze als Jakobsmuschel (Fächer mit Rippen), dreht sich wie eine Münze.
function drawVacationShell(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, frame: number) {
  const sx = Math.max(0.14, Math.abs(Math.cos(frame * 0.08)));
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.scale(sx, 1);
  const R = size * 0.46;
  const hy = R * 0.62;                                   // Scharnier unten
  const a0 = Math.PI * 1.15, a1 = Math.PI * 1.85;        // oberer Fächerbogen
  const fan = () => { ctx.beginPath(); ctx.moveTo(0, hy); ctx.arc(0, hy, R, a0, a1, false); ctx.closePath(); };
  ctx.fillStyle = '#f4d9b0'; fan(); ctx.fill();
  ctx.strokeStyle = 'rgba(200,150,110,0.6)'; ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    const a = -Math.PI / 2 + i * 0.27;
    ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(Math.cos(a) * R * 0.92, hy + Math.sin(a) * R * 0.92); ctx.stroke();
  }
  ctx.fillStyle = '#e8c090'; ctx.beginPath(); ctx.arc(0, hy, R * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c99a68'; ctx.lineWidth = 1.2; fan(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(-R * 0.22, hy - R * 0.5, R * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Welt 19: die drei Sonder-Sammelobjekte (Slot 0 Postkarte · 1 Sonnenhut · 2 Cocktail),
// sanft schwebend mit Glanz-Halo.
function drawVacationSpecial(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, slot: number) {
  const gy = cy + Math.sin(t * 0.08 + slot) * 2;
  ctx.save();
  const glow = ctx.createRadialGradient(cx, gy, 1, cx, gy, r * 2.1);
  glow.addColorStop(0, 'rgba(255,236,170,0.5)'); glow.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, gy, r * 2.1, 0, Math.PI * 2); ctx.fill();
  const round = (rx: number, ry: number, rw: number, rh: number, rr: number) => {
    const q = Math.max(0, Math.min(rr, rw / 2, rh / 2));
    ctx.beginPath(); ctx.moveTo(rx + q, ry);
    ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, q); ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, q);
    ctx.arcTo(rx, ry + rh, rx, ry, q); ctx.arcTo(rx, ry, rx + rw, ry, q); ctx.closePath();
  };
  if (slot === 0) {
    // Postkarte: cremeweiße Karte mit Briefmarke + Palme + Sonne.
    ctx.save(); ctx.translate(cx, gy); ctx.rotate(-0.08);
    ctx.fillStyle = '#fff8ec'; round(-r * 0.95, -r * 0.68, r * 1.9, r * 1.36, 2); ctx.fill();
    ctx.strokeStyle = '#cab488'; ctx.lineWidth = 1; round(-r * 0.95, -r * 0.68, r * 1.9, r * 1.36, 2); ctx.stroke();
    ctx.fillStyle = '#e85a86'; ctx.fillRect(r * 0.42, -r * 0.58, r * 0.42, r * 0.42);         // Briefmarke
    ctx.fillStyle = '#ffcf4a'; ctx.beginPath(); ctx.arc(-r * 0.5, -r * 0.28, r * 0.2, 0, Math.PI * 2); ctx.fill(); // Sonne
    ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-r * 0.05, r * 0.5); ctx.lineTo(r * 0.05, -r * 0.1); ctx.stroke(); // Palmstamm
    ctx.fillStyle = '#3f9a4a';
    for (const dx of [-1, 0, 1]) { ctx.beginPath(); ctx.ellipse(r * 0.05 + dx * r * 0.28, -r * 0.18, r * 0.28, r * 0.12, dx * 0.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  } else if (slot === 1) {
    // Sonnenhut: Strohhut mit Band.
    ctx.fillStyle = '#e7c98a'; ctx.beginPath(); ctx.ellipse(cx, gy + r * 0.45, r * 1.15, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0d79a'; ctx.beginPath(); ctx.ellipse(cx, gy + r * 0.25, r * 0.66, r * 0.62, 0, Math.PI, 0, true); ctx.fill();
    ctx.fillStyle = '#e06a86'; ctx.beginPath(); ctx.ellipse(cx, gy + r * 0.3, r * 0.66, r * 0.16, 0, 0, Math.PI * 2); ctx.fill(); // Band
    ctx.strokeStyle = 'rgba(150,110,50,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, gy + r * 0.45, r * 1.15, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
  } else {
    // Cocktail: Glas mit Getränk, Strohhalm & Kirsche.
    ctx.strokeStyle = '#dfeaf0'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx - r * 0.7, gy - r * 0.55); ctx.lineTo(cx + r * 0.7, gy - r * 0.55); ctx.lineTo(cx, gy + r * 0.35); ctx.closePath();
    ctx.fillStyle = 'rgba(220,240,250,0.35)'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff9a3c'; ctx.beginPath(); ctx.moveTo(cx - r * 0.56, gy - r * 0.42); ctx.lineTo(cx + r * 0.56, gy - r * 0.42); ctx.lineTo(cx, gy + r * 0.18); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#dfeaf0'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx, gy + r * 0.35); ctx.lineTo(cx, gy + r * 0.85); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, gy + r * 0.9, r * 0.45, r * 0.14, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#e85a86'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx + r * 0.2, gy - r * 0.55); ctx.lineTo(cx + r * 0.5, gy - r * 1.0); ctx.stroke(); // Strohhalm
    ctx.fillStyle = '#e23b4a'; ctx.beginPath(); ctx.arc(cx - r * 0.3, gy - r * 0.5, r * 0.16, 0, Math.PI * 2); ctx.fill(); // Kirsche
  }
  ctx.restore();
}

function drawCoin(this: Renderer, x: number, y: number, size: number, frame: number) {
  if (worldCoin(this,x,y,size,frame)) return;
  if (junglePrize(this,Art.Coin,x,y,size,size,frame)) return;
  const ctx = this.ctx;
  // Welt 19: Münzen sind Muscheln (drehen sich wie eine Münze).
  if (this.currentTheme === 'vacation') { drawVacationShell(ctx, x, y, size, frame); return; }
  const scaleX = Math.cos(frame * 0.08);
  const absScale = Math.abs(scaleX);

  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.scale(absScale, 1);

  // Perf (W2.1): shadowBlur UND Live-Halo-Gradient entfernt — den Schein
  // liefert jetzt die gebackene Glow-Disc (safari-sicher, kein Per-Münze-
  // shadowBlur/createRadialGradient mehr).
  const r = size * 0.42;
  ctx.fillStyle = '#ffd700';
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.38, r, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#8a6600';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.38, r, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(180,140,0,0.4)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.28, r * 0.75, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (absScale > 0.3) {
    ctx.fillStyle = '#aa7700';
    ctx.font = `bold ${size * 0.5}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 1, 1);
    ctx.fillStyle = '#fff8a0';
    ctx.fillText('$', 0, 0);
  }

  ctx.globalAlpha = 0.3;
  const shine = ctx.createLinearGradient(-size * 0.3, -r, size * 0.3, 0);
  shine.addColorStop(0, 'rgba(255,255,255,0.5)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.1, size * 0.3, r * 0.5, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Bluefield-Theme: Münzen werden zu „Ideen" — eine leuchtende Glühbirne.
// Rein visuell (gleiche Coin-Entity, kein neues Collectible-System).
function drawSpinningCoin(this: Renderer, x: number, y: number, size: number, frame: number) {
  this.drawCoin(x, y, size, frame * 3);
}

function drawFlag(this: Renderer, x: number, y: number, poleHeight: number, _frame: number) {
  goal(this, x, y, poleHeight);
}

// ===========================================================================
// Fire-Flower power-up: red petals around a yellow centre with a green
// stem. Pulses with the renderer time so it reads as "alive" on the block.
// ===========================================================================
function drawFireFlower(this: Renderer, x: number, y: number, w: number, h: number, t: number) {
  if (junglePrize(this,Art.Fire,x,y,w,h,t)) return;
  const ctx = this.ctx;
  if (this.currentTheme === 'bluefield') {
    // Prototyp: Laborkolben (Erlenmeyer) mit blau blubbernder Kultur —
    // "Probe unter Glas", klar unterscheidbar von den Glühbirnen-Coins.
    const cx = x + w / 2, cy = y + h / 2;
    const pulse = 1 + Math.sin(t * 0.12) * 0.05;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(pulse, pulse); ctx.translate(-cx, -cy);
    const fh = h * 0.78;
    const topY = cy - fh / 2, botY = cy + fh / 2;
    const neckW = w * 0.22, baseW = w * 0.60;
    const bodyTop = topY + fh * 0.34;
    ctx.beginPath();
    ctx.moveTo(cx - neckW / 2, topY);
    ctx.lineTo(cx - neckW / 2, bodyTop);
    ctx.lineTo(cx - baseW / 2, botY - 3);
    ctx.quadraticCurveTo(cx - baseW / 2, botY, cx - baseW / 2 + 3, botY);
    ctx.lineTo(cx + baseW / 2 - 3, botY);
    ctx.quadraticCurveTo(cx + baseW / 2, botY, cx + baseW / 2, botY - 3);
    ctx.lineTo(cx + neckW / 2, bodyTop);
    ctx.lineTo(cx + neckW / 2, topY);
    ctx.closePath();
    ctx.shadowColor = 'rgba(70,130,255,0.7)'; ctx.shadowBlur = 9;
    ctx.fillStyle = 'rgba(220,235,255,0.16)'; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(210,230,255,0.9)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.save(); ctx.clip();
    const liqTop = bodyTop + (botY - bodyTop) * 0.34;
    const lg = ctx.createLinearGradient(0, liqTop, 0, botY);
    lg.addColorStop(0, '#4a7be0'); lg.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = lg; ctx.fillRect(cx - baseW / 2, liqTop, baseW, botY - liqTop);
    ctx.fillStyle = 'rgba(205,228,255,0.85)';
    for (let i = 0; i < 3; i++) {
      const ph = ((t * 0.04) + i * 0.4) % 1;
      const bx = cx + Math.sin(t * 0.05 + i * 2) * baseW * 0.17;
      const by = botY - ph * (botY - liqTop);
      ctx.beginPath(); ctx.arc(bx, by, 1.6 - ph * 0.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#c9d6ee';
    ctx.fillRect(cx - neckW / 2 - 1, topY - 2, neckW + 2, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(cx - baseW * 0.20, bodyTop + 2); ctx.lineTo(cx - baseW * 0.28, botY - 4); ctx.stroke();
    ctx.restore();
    return;
  }
  const cx = x + w / 2;
  const cy = y + h / 2;
  const pulse = 1 + Math.sin(t * 0.12) * 0.06;
  const petalR = (Math.min(w, h) / 2) * 0.55 * pulse;
  ctx.save();
  // Stem.
  ctx.fillStyle = '#2a8a2c';
  ctx.fillRect(cx - 2, cy + petalR * 0.4, 4, h / 2 - petalR * 0.4 - 1);
  // Two leaves on the stem.
  ctx.beginPath();
  ctx.ellipse(cx - 5, cy + petalR + 3, 4, 2, -0.5, 0, Math.PI * 2);
  ctx.ellipse(cx + 5, cy + petalR + 5, 4, 2, 0.5, 0, Math.PI * 2);
  ctx.fill();
  // Six red petals.
  ctx.fillStyle = '#e23e2e';
  ctx.strokeStyle = '#7a1810';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.sin(t * 0.05) * 0.05;
    const px = cx + Math.cos(a) * petalR * 0.6;
    const py = cy - 2 + Math.sin(a) * petalR * 0.6;
    ctx.beginPath();
    ctx.arc(px, py, petalR * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Yellow centre with white pip — Mario's classic look.
  ctx.fillStyle = '#ffd24c';
  ctx.beginPath();
  ctx.arc(cx, cy - 2, petalR * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx - petalR * 0.18, cy - 4, petalR * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ===========================================================================
// Coin-Magnet gadget: a U-shaped horseshoe magnet (red body + silver tips)
// with a faint orbital sparkle ring so it reads as "active gadget".
// ===========================================================================
function drawCoinMagnet(this: Renderer, x: number, y: number, w: number, h: number, t: number) {
  if (junglePrize(this,Art.Magnet,x,y,w,h,t)) return;
  const ctx = this.ctx;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) / 2;
  ctx.save();
  // Sparkle halo so the gadget feels electric.
  ctx.strokeStyle = 'rgba(255, 220, 80, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.05 + Math.sin(t * 0.18) * 1.5, 0, Math.PI * 2);
  ctx.stroke();
  // Magnet body: thick red horseshoe drawn as an arc with stroke width.
  ctx.strokeStyle = '#d22f2f';
  ctx.lineWidth = r * 0.55;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  // Open at the bottom (poles point down).
  ctx.arc(cx, cy + 2, r * 0.55, Math.PI, 0, false);
  ctx.stroke();
  // Silver pole tips.
  ctx.strokeStyle = '#dcdcdc';
  ctx.lineWidth = r * 0.55;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy + 2);
  ctx.lineTo(cx - r * 0.55, cy + r * 0.55);
  ctx.moveTo(cx + r * 0.55, cy + 2);
  ctx.lineTo(cx + r * 0.55, cy + r * 0.55);
  ctx.stroke();
  // N / S labels.
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.round(r * 0.4)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', cx - r * 0.55, cy + r * 0.32);
  ctx.fillText('S', cx + r * 0.55, cy + r * 0.32);
  ctx.restore();
}

// ===========================================================================
// Player fireball: bright orange/yellow ball with a flickering tail. Uses
// the renderer time to swirl the highlight so it reads as in-motion.
// ===========================================================================
function drawPlayerFireball(this: Renderer, x: number, y: number, w: number, h: number, direction: number, t: number) {
  // The plush elephant squirts friendly water instead of fire.
  throwOrb(this.ctx, this.currentTheme === 'plush' ? 'water' : 'fire', x, y, w, h, direction === 1 ? 0 : Math.PI, t);
}

// ===========================================================================
// Schmetterlingsumhang (Cape / Glider): a stylised butterfly on a small
// shoulder-clasp. Two large pulsing wings + a slim body. Soft hue cycle
// so the icon reads as "magical".
// ===========================================================================
function drawCape(this: Renderer, x: number, y: number, w: number, h: number, t: number) {
  if (junglePrize(this,Art.Cape,x,y,w,h,t)) return;
  const ctx = this.ctx;
  if (this.currentTheme === 'bluefield') {
    // Skalierung: aufsteigendes Wachstums-Chart (Balken + Aufwärts-Trend).
    const cx = x + w / 2, cy = y + h / 2;
    const pulse = 1 + Math.sin(t * 0.12) * 0.05;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(pulse, pulse); ctx.translate(-cx, -cy);
    const bw = w * 0.72, bh = h * 0.62;
    const left = cx - bw / 2, base = cy + bh / 2;
    const heights = [0.35, 0.6, 0.92];
    const slot = bw / heights.length;
    const colW = slot * 0.52;
    ctx.shadowColor = 'rgba(70,130,255,0.7)'; ctx.shadowBlur = 8;
    for (let i = 0; i < heights.length; i++) {
      const bx = left + i * slot + (slot - colW) / 2;
      const hgt = bh * heights[i];
      const g = ctx.createLinearGradient(0, base - hgt, 0, base);
      g.addColorStop(0, '#6aa0ff'); g.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(bx, base - hgt, colW, hgt, 1.5); ctx.fill();
    }
    ctx.shadowBlur = 0;
    // Aufwärts-Trendlinie mit Pfeilspitze oben rechts
    ctx.strokeStyle = '#eaf1ff'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const ax = cx + bw * 0.40, ay = cy - bh * 0.40;
    ctx.beginPath();
    ctx.moveTo(left + slot * 0.3, base - bh * 0.18);
    ctx.lineTo(cx - bw * 0.04, cy - bh * 0.02);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax, ay); ctx.lineTo(ax - w * 0.15, ay + h * 0.02);
    ctx.moveTo(ax, ay); ctx.lineTo(ax - w * 0.02, ay + h * 0.15);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) / 2;
  const flap = Math.sin(t * 0.2);
  const wingW = r * (0.95 + flap * 0.15);
  const wingH = r * 0.95;
  const hue = (t * 1.5) % 360;
  ctx.save();
  // Subtle halo so the gadget pops on dark themes.
  ctx.shadowColor = `hsla(${hue}, 90%, 70%, 0.7)`;
  ctx.shadowBlur = 10;
  // Left wing.
  const grad1 = ctx.createRadialGradient(cx - wingW * 0.4, cy, 1, cx - wingW * 0.4, cy, wingW);
  grad1.addColorStop(0, `hsla(${hue}, 95%, 75%, 0.95)`);
  grad1.addColorStop(0.6, `hsla(${(hue + 40) % 360}, 90%, 60%, 0.85)`);
  grad1.addColorStop(1, `hsla(${(hue + 80) % 360}, 80%, 45%, 0.8)`);
  ctx.fillStyle = grad1;
  ctx.beginPath();
  ctx.ellipse(cx - wingW * 0.45, cy - 2, wingW * 0.7, wingH * 0.6, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx - wingW * 0.4, cy + wingH * 0.35, wingW * 0.5, wingH * 0.45, 0.15, 0, Math.PI * 2);
  ctx.fill();
  // Right wing (mirror).
  const grad2 = ctx.createRadialGradient(cx + wingW * 0.4, cy, 1, cx + wingW * 0.4, cy, wingW);
  grad2.addColorStop(0, `hsla(${hue}, 95%, 75%, 0.95)`);
  grad2.addColorStop(0.6, `hsla(${(hue + 40) % 360}, 90%, 60%, 0.85)`);
  grad2.addColorStop(1, `hsla(${(hue + 80) % 360}, 80%, 45%, 0.8)`);
  ctx.fillStyle = grad2;
  ctx.beginPath();
  ctx.ellipse(cx + wingW * 0.45, cy - 2, wingW * 0.7, wingH * 0.6, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + wingW * 0.4, cy + wingH * 0.35, wingW * 0.5, wingH * 0.45, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Wing eye-spots — make it read as a butterfly cape.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(cx - wingW * 0.5, cy - 4, 2.2, 0, Math.PI * 2);
  ctx.arc(cx + wingW * 0.5, cy - 4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a2a';
  ctx.beginPath();
  ctx.arc(cx - wingW * 0.5, cy - 4, 1, 0, Math.PI * 2);
  ctx.arc(cx + wingW * 0.5, cy - 4, 1, 0, Math.PI * 2);
  ctx.fill();
  // Body + antennae.
  ctx.fillStyle = '#2a1a3a';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 2.2, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a1a3a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 1.5, cy - r * 0.5);
  ctx.quadraticCurveTo(cx - 6, cy - r * 0.85, cx - 8, cy - r * 0.95);
  ctx.moveTo(cx + 1.5, cy - r * 0.5);
  ctx.quadraticCurveTo(cx + 6, cy - r * 0.85, cx + 8, cy - r * 0.95);
  ctx.stroke();
  ctx.restore();
}

// ===========================================================================
// Flügel (Paket 2): freispielbare Doppelsprung-Fähigkeit. Ein Paar weiß-
// goldene Feder-Flügel mit sanftem Flügelschlag und Glanz — klar als
// „Flug"-Symbol lesbar, deutlich anders als der bunte Schmetterlings-Umhang.
// ===========================================================================
function drawWings(this: Renderer, x: number, y: number, w: number, h: number, t: number) {
  if (junglePrize(this,Art.Wings,x,y,w,h,t)) return;
  const ctx = this.ctx;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) / 2;
  const flap = Math.sin(t * 0.18);
  const spread = 1 + flap * 0.12;
  const lift = flap * 2;
  ctx.save();
  // Weicher goldener Schimmer.
  ctx.shadowColor = 'rgba(255, 240, 190, 0.85)';
  ctx.shadowBlur = 10;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + side * r * 0.14, cy - lift);
    ctx.scale(side * spread, 1);
    // Drei gefiederte Segmente (unten am längsten) als Feder-Fächer.
    const feathers = [
      { len: r * 1.05, wid: r * 0.34, ang: -0.15, y: r * 0.30 },
      { len: r * 0.95, wid: r * 0.30, ang: -0.05, y: r * 0.02 },
      { len: r * 0.72, wid: r * 0.26, ang: 0.10, y: -r * 0.24 },
    ];
    for (let i = 0; i < feathers.length; i++) {
      const f = feathers[i];
      const g = ctx.createLinearGradient(0, f.y, f.len, f.y);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.7, '#fff3d0');
      g.addColorStop(1, '#f2cf7a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(f.len * 0.5, f.y, f.len * 0.5, f.wid, f.ang, 0, Math.PI * 2);
      ctx.fill();
      // Feder-Mittelrippe.
      ctx.strokeStyle = 'rgba(210,170,90,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(2, f.y);
      ctx.lineTo(f.len - 2, f.y - Math.sin(f.ang) * f.len * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  // Kleiner goldener Kern zwischen den Flügeln.
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.32);
  core.addColorStop(0, '#fffef2');
  core.addColorStop(1, '#f2c14a');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  // Aufsteigende Glitzer-Punkte (leichtes „Auftrieb"-Gefühl).
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.05 + i * 0.4) % 1;
    ctx.fillStyle = `rgba(255,245,200,${(1 - ph) * 0.8})`;
    ctx.beginPath();
    ctx.arc(cx + (i - 1) * r * 0.3, cy - r * 0.6 - ph * r * 0.8, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ===========================================================================
// Schutzschild-Blase (Shield Bubble): translucent sphere with a moving
// rim highlight + tiny bubbles drifting around it.
// ===========================================================================
function drawShield(this: Renderer, x: number, y: number, w: number, h: number, t: number) {
  if (junglePrize(this,Art.Shield,x,y,w,h,t)) return;
  const ctx = this.ctx;
  if (this.currentTheme === 'bluefield') {
    // DSGVO-Schild: heraldisches Schild mit Vorhängeschloss (Datenschutz).
    const cx = x + w / 2, cy = y + h / 2;
    const sw = w * 0.72, sh = h * 0.82;
    const pulse = 1 + Math.sin(t * 0.12) * 0.05;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(pulse, pulse); ctx.translate(-cx, -cy);
    const top = cy - sh / 2, bot = cy + sh / 2, left = cx - sw / 2, right = cx + sw / 2;
    ctx.shadowColor = 'rgba(70,130,255,0.7)'; ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.lineTo(right, top + sh * 0.18);
    ctx.lineTo(right, cy + sh * 0.08);
    ctx.quadraticCurveTo(right, bot - sh * 0.1, cx, bot);
    ctx.quadraticCurveTo(left, bot - sh * 0.1, left, cy + sh * 0.08);
    ctx.lineTo(left, top + sh * 0.18);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, '#4a7be0'); g.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(200,225,255,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    // Vorhängeschloss
    const lw = sw * 0.36, lh = sh * 0.26, lx = cx - lw / 2, ly = cy - lh * 0.05;
    ctx.strokeStyle = '#eaf1ff'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(cx, ly, lw * 0.32, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#eaf1ff';
    ctx.beginPath(); ctx.roundRect(lx, ly, lw, lh, 2); ctx.fill();
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath(); ctx.arc(cx, ly + lh * 0.42, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - 0.8, ly + lh * 0.42, 1.6, lh * 0.4);
    ctx.restore();
    return;
  }
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) / 2 - 1;
  const pulse = 1 + Math.sin(t * 0.12) * 0.06;
  ctx.save();
  // Outer halo.
  ctx.shadowColor = 'rgba(120, 200, 255, 0.7)';
  ctx.shadowBlur = 12;
  // Bubble fill.
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r * pulse);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.5, 'rgba(140, 220, 255, 0.45)');
  grad.addColorStop(1, 'rgba(40, 120, 220, 0.55)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Rim shimmer that rotates.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.4;
  const a0 = (t * 0.05) % (Math.PI * 2);
  ctx.beginPath();
  ctx.arc(cx, cy, r * pulse, a0, a0 + Math.PI * 0.6);
  ctx.stroke();
  // Top-left highlight pip.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.35, cy - r * 0.4, r * 0.18, r * 0.1, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // Drifting micro-bubbles around the rim.
  for (let i = 0; i < 3; i++) {
    const a = (t * 0.04 + i * 2.1) % (Math.PI * 2);
    const br = r + 2;
    ctx.fillStyle = 'rgba(200, 240, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * br, cy + Math.sin(a) * br, 1.2 + (i % 2) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawClock(this: Renderer, x: number, y: number, w: number, h: number, t: number) {
  const c = this.ctx;
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5;
  c.drawImage(glow('#b48cff'), x + w / 2 - 28, y + h / 2 - 28, 56, 56); c.restore();
  turn(c, 'clock', x + w / 2, y + h / 2 + Math.sin(t * .08) * 1.6, Math.sin(t * .14) * .08, Math.min(w, h) / 28);
}

/**
 * Mid-Level-Checkpoint-Flagge (Task #29). Schmalere Säule + Wimpel
 * statt der grossen Ziel-Flagge, damit Spielerinnen sofort sehen, dass
 * dies KEINE Levelende-Flagge ist. `active` flippt das Wimpel von
 * Stahlblau (noch nicht passiert) auf leuchtend Goldgelb mit Glow.
 */
function drawCheckpoint(this: Renderer, x: number, y: number, poleHeight: number, active: boolean, _frame: number) {
  checkpoint(this, x, y, poleHeight, active);
}

// Sonder-Münze (Task #30): glitzernder, größerer Stern auf rotierender
// Goldscheibe. Optisch deutlich wertvoller als die normale Coin, damit
// die Spielerin sofort erkennt: das ist ein Sammlerstück.
function drawSpecialCoin(this: Renderer, x: number, y: number, w: number, h: number, t: number, slot = 0) {
  if (junglePrize(this,Art.Gem,x,y,w,h,t)) return;
  const ctx = this.ctx;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) / 2 - 1;

  // Welt 19: drei Urlaubs-Andenken — Postkarte / Sonnenhut / Cocktail.
  if (this.currentTheme === 'vacation') { drawVacationSpecial(ctx, cx, cy, r, t, slot); return; }

  if (this.currentTheme === 'plush') {
    // Lieblings-Kuscheltier zum Sammeln: goldener Teddy / rosa Hase / Plüsch-Stern
    // (je Slot), sanft schwebend mit funkelndem Glanz-Halo.
    const bob = Math.sin(t * 0.08 + slot) * 2;
    const gy = cy + bob;
    ctx.save();
    // Glanz-Halo.
    const glow = ctx.createRadialGradient(cx, gy, 1, cx, gy, r * 2.1);
    glow.addColorStop(0, 'rgba(255,236,170,0.55)');
    glow.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, gy, r * 2.1, 0, Math.PI * 2); ctx.fill();
    // funkelnde Sternchen rundum.
    for (let k = 0; k < 4; k++) {
      const a = t * 0.06 + k * (Math.PI / 2);
      const sx = cx + Math.cos(a) * r * 1.6, sy = gy + Math.sin(a) * r * 1.6;
      ctx.fillStyle = `rgba(255,248,210,${0.4 + 0.4 * Math.abs(Math.sin(t * 0.1 + k))})`;
      ctx.beginPath(); ctx.arc(sx, sy, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    if (slot === 1) {
      // rosa Hase.
      ctx.fillStyle = '#f6d9e6';
      ctx.beginPath(); ctx.ellipse(cx, gy + r * 0.4, r * 0.8, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, gy - r * 0.2, r * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx - r * 0.35, gy - r * 1.1, r * 0.24, r * 0.7, -0.2, 0, Math.PI * 2); ctx.ellipse(cx + r * 0.35, gy - r * 1.1, r * 0.24, r * 0.7, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2a30'; ctx.beginPath(); ctx.arc(cx - r * 0.24, gy - r * 0.24, r * 0.12, 0, Math.PI * 2); ctx.arc(cx + r * 0.24, gy - r * 0.24, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f28ba6'; ctx.beginPath(); ctx.arc(cx, gy, r * 0.12, 0, Math.PI * 2); ctx.fill();
    } else if (slot === 2) {
      // Plüsch-Stern.
      ctx.fillStyle = '#f6d36a';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * (Math.PI * 2 / 5);
        ctx.lineTo(cx + Math.cos(a) * r * 1.2, gy + Math.sin(a) * r * 1.2);
        const a2 = a + Math.PI / 5;
        ctx.lineTo(cx + Math.cos(a2) * r * 0.55, gy + Math.sin(a2) * r * 0.55);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4a3a1a'; ctx.beginPath(); ctx.arc(cx - r * 0.3, gy - r * 0.1, r * 0.12, 0, Math.PI * 2); ctx.arc(cx + r * 0.3, gy - r * 0.1, r * 0.12, 0, Math.PI * 2); ctx.fill();
    } else {
      // goldener Teddy.
      ctx.fillStyle = '#eccb7a';
      ctx.beginPath(); ctx.ellipse(cx, gy + r * 0.45, r * 0.85, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, gy - r * 0.25, r * 0.66, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx - r * 0.5, gy - r * 0.75, r * 0.28, 0, Math.PI * 2); ctx.arc(cx + r * 0.5, gy - r * 0.75, r * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4e2b4'; ctx.beginPath(); ctx.ellipse(cx, gy - r * 0.05, r * 0.3, r * 0.24, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.arc(cx - r * 0.26, gy - r * 0.34, r * 0.12, 0, Math.PI * 2); ctx.arc(cx + r * 0.26, gy - r * 0.34, r * 0.12, 0, Math.PI * 2); ctx.arc(cx, gy - r * 0.05, r * 0.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (this.currentTheme === 'bluefield') {
    // Produkt-Chips statt Stern: U1 (live/grün), MatchSuite (build/amber),
    // GKV (geplant/hellblau). Slot 0..2 = Reihenfolge im specialCoins-Array.
    const products = [
      { label: 'U1', dot: '#3fe08a' },
      { label: 'MS', dot: '#ffc24a' },
      { label: 'GKV', dot: '#7fd0ff' },
    ];
    const p = products[slot] ?? products[0];
    const pulse = 0.7 + 0.3 * Math.sin(t * 0.1);
    const pw = w * 0.98, ph = h * 0.74;
    ctx.save();
    ctx.shadowColor = `rgba(30,72,214,${pulse})`;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#0e1c44';
    ctx.fillRect(cx - pw / 2, cy - ph / 2, pw, ph);
    ctx.shadowBlur = 6;
    ctx.strokeStyle = `rgba(70,130,255,${0.7 + pulse * 0.3})`; ctx.lineWidth = 1.6;
    ctx.strokeRect(cx - pw / 2, cy - ph / 2, pw, ph);
    // Status-Punkt (Ecke)
    ctx.shadowColor = p.dot; ctx.shadowBlur = 6;
    ctx.fillStyle = p.dot;
    ctx.beginPath(); ctx.arc(cx + pw / 2 - 4, cy - ph / 2 + 4, 2.2, 0, Math.PI * 2); ctx.fill();
    // Label
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eaf1ff';
    ctx.font = `bold ${Math.round(h * 0.4)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p.label, cx, cy + 0.5);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.restore();
    return;
  }

  const spin = Math.sin(t * 0.06);
  const rx = Math.max(2, Math.abs(spin) * r);
  ctx.save();
  // Glanz-Aura.
  ctx.shadowColor = 'rgba(255, 220, 80, 0.9)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Inneres Highlight.
  ctx.fillStyle = '#fff3a8';
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(1, rx * 0.55), r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stern in der Mitte (5-zackig). Nur zeichnen wenn die Münze grob
  // frontal steht — sonst sieht der Stern durch das schmale Oval verzerrt aus.
  if (Math.abs(spin) > 0.55) {
    const sr = r * 0.7;
    const sr2 = sr * 0.45;
    ctx.fillStyle = '#c98a08';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 === 0 ? sr : sr2;
      const px = cx + Math.cos(ang) * rr;
      const py = cy + Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  // Funken / Sparkles um die Münze.
  const sparkleAlpha = 0.5 + Math.sin(t * 0.15) * 0.3;
  ctx.fillStyle = `rgba(255, 255, 200, ${sparkleAlpha.toFixed(2)})`;
  for (let i = 0; i < 4; i++) {
    const ang = t * 0.04 + i * Math.PI / 2;
    const dx = Math.cos(ang) * (r + 4);
    const dy = Math.sin(ang) * (r + 4);
    ctx.fillRect(cx + dx - 1, cy + dy - 1, 2, 2);
  }
  ctx.restore();
}

function drawSuperStar(this: Renderer, x: number, y: number, w: number, h: number, t: number) {
  if (junglePrize(this,Art.Star,x,y,w,h,t)) return;
  const ctx = this.ctx;
  if (this.currentTheme === 'bluefield') {
    // GO-LIVE: strahlender Deploy-Kern (Play-Symbol) mit pulsierenden
    // Live-Broadcast-Ringen und rotierenden Funkeln — der Triumph-Moment.
    const cx = x + w / 2, cy = y + h / 2;
    const r = Math.min(w, h) / 2 - 1;
    const spin = t * 0.06;
    ctx.save();
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.8);
    halo.addColorStop(0, 'rgba(120,255,180,0.75)');
    halo.addColorStop(0.5, 'rgba(70,130,255,0.35)');
    halo.addColorStop(1, 'rgba(70,130,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const ph = ((t * 0.03) + i / 3) % 1;
      const rr = r * (0.5 + ph * 1.1);
      ctx.strokeStyle = `rgba(120,255,180,${(1 - ph) * 0.7})`;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(230,245,255,0.85)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = spin + (i / 8) * Math.PI * 2;
      const inner = r * 0.55, outer = r * (i % 2 === 0 ? 1.05 : 0.8);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      ctx.stroke();
    }
    const coreR = r * 0.5;
    const cg = ctx.createRadialGradient(cx - coreR * 0.3, cy - coreR * 0.3, 1, cx, cy, coreR);
    cg.addColorStop(0, '#eafff2'); cg.addColorStop(0.6, '#34d17a'); cg.addColorStop(1, '#1e7d48');
    ctx.fillStyle = cg;
    ctx.shadowColor = 'rgba(80,255,160,0.8)'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(cx, cy, coreR, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - coreR * 0.26, cy - coreR * 0.42);
    ctx.lineTo(cx - coreR * 0.26, cy + coreR * 0.42);
    ctx.lineTo(cx + coreR * 0.44, cy);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    return;
  }
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) / 2 - 1;
  const spin = t * 0.06;
  ctx.save();
  // Rainbow glow halo.
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.7);
  halo.addColorStop(0, 'rgba(255,240,150,0.8)');
  halo.addColorStop(0.5, 'rgba(255,140,220,0.4)');
  halo.addColorStop(1, 'rgba(120,180,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  // Spinning pinwheel of colored blades.
  ctx.translate(cx, cy);
  ctx.rotate(spin);
  const colors = ['#ff5e7e', '#ffd24a', '#5ed8a0', '#5ea8ff', '#c77dff', '#ff9a4a'];
  const blades = 6;
  for (let i = 0; i < blades; i++) {
    ctx.rotate((Math.PI * 2) / blades);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r * 0.95, -r * 0.28);
    ctx.lineTo(r * 0.55, 0);
    ctx.lineTo(r * 0.95, r * 0.28);
    ctx.closePath();
    ctx.fill();
  }
  // White centre hub.
  ctx.rotate(-spin);
  ctx.fillStyle = '#fffefb';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export const itemsMethods = {
  drawFireball,
  drawGhost,
  drawFish,
  drawCandy,
  drawStar,
  drawCoin,
  drawSpinningCoin,
  drawSpecialCoin,
  drawFlag,
  drawCheckpoint,
  drawFireFlower,
  drawCoinMagnet,
  drawPlayerFireball,
  drawCape,
  drawWings,
  drawShield,
  drawClock,
  drawSuperStar,
};

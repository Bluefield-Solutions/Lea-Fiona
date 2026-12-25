import { glint } from './scenery';
import type { Renderer } from '../renderer.ts';
import { TILE_SIZE, TileType } from '../constants';









function drawParticle(this: Renderer, x: number, y: number, size: number, color: string, alpha: number) {
  const ctx = this.ctx;
  const cx = x + size / 2, cy = y + size / 2;
  ctx.save();
  // Perf: `shadowBlur` war der teuerste Teil (erzwingt einen Blur-Pass PRO
  // Partikel, bricht das Batching) — bei Bursts summieren sich hunderte davon.
  // Ersatz: ein weicher Halo aus zwei blassen, größeren Scheiben derselben Farbe
  // hinter dem Kern → glühender Eindruck zum Nulltarif, gleiches Batching.
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha * 0.18;
  ctx.beginPath();
  ctx.arc(cx, cy, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha * 0.30;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.72, 0, Math.PI * 2);
  ctx.fill();
  // Kern
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.fill();
  // Glanzpunkt
  ctx.globalAlpha = alpha * 0.6;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + size * 0.35, y + size * 0.35, size * 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFloatingText(this: Renderer, x: number, y: number, text: string, alpha: number, scale = 1) {
  const ctx = this.ctx;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha * 1.25) * .85;
  ctx.font = `800 ${Math.round(13 * scale)}px "Baloo 2", system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  ctx.lineWidth = 4.5; ctx.strokeStyle = '#2a1238'; ctx.strokeText(text, x, y + .8);
  ctx.fillStyle = '#ffb62e'; ctx.fillText(text, x, y + 1);
  ctx.fillStyle = '#fff6cc'; ctx.fillText(text, x, y);
  ctx.restore();
}









function drawShockwave(this: Renderer, x: number, y: number, age: number, maxAge: number, radius: number) {
  // No ring around anybody: a low wall of dust runs along the floor to both sides.
  const c=this.ctx, t=Math.min(1,age/maxAge), out=radius*(1-(1-t)*(1-t)), tall=(9+radius*.09)*Math.sin(Math.PI*Math.min(1,.15+t*.85));
  c.save();
  for(const side of [-1,1]){
    const front=x+side*(8+out), long=Math.min(out,24+radius*.3);
    for(let i=0;i<5;i++){
      const u=i/4, px=front-side*long*u, size=tall*(1-.62*u)*(.86+.14*Math.sin(i*2.4+age*.5));
      c.globalAlpha=(1-t)*(.62-.42*u);c.fillStyle=i%2?'#ffe9b8':'#fff8e4';
      c.beginPath();c.moveTo(px-side*size*1.7,y);
      c.quadraticCurveTo(px-side*size*.5,y-size*.3,px+side*size*.45,y-size);
      c.quadraticCurveTo(px+side*size*.95,y-size*.25,px+side*size*.7,y);c.closePath();c.fill();
    }
  }
  c.restore();
}

// Feinschliff: Coin-Pop — ein kleiner, symmetrischer goldener Ring, der beim
// Einsammeln kurz aufploppt (skaliert nach außen + blendet schnell aus), plus
// ein winziger Kern-Blitz am Anfang. Additiv ('lighter'), damit er auf jedem
// Untergrund glänzt. Bewusst klein/kurz, ergänzt die vorhandenen Funken.
function drawCoinPop(this: Renderer, x: number, y: number, age: number, maxAge: number, combo = 0) {
  // A coin flies apart into glints. A longer row of coins makes them bigger and whiter.
  const c=this.ctx, t=Math.min(1,age/maxAge), row=Math.min(1,combo/8), out=(6+17*(1-(1-t)*(1-t)))*(1+row*.5);
  c.save();c.globalCompositeOperation='lighter';
  c.globalAlpha=(1-t)*(1-t);glint(c,x,y,(9+5*row)*(1-t*.6),'#fffdf2');
  if(!this.stillScenery&&this.quality!=='low')for(let i=0;i<5;i++){
    const a=i*2.513+t*.6;
    c.globalAlpha=1-t;glint(c,x+Math.cos(a)*out,y+Math.sin(a)*out+8*t*t,(4.4+2*row)*(1-t),row>.6?'#fffbe6':'#ffe99a');
  }
  c.restore();
}

// Flügelschlag-Puff beim Doppelsprung (Paket 2): ein Paar weiß-goldene
// Flügel-Bögen, die seitlich nach oben ausschlagen und ausblenden, plus ein
// weicher Auftriebs-Ring — signalisiert die Flügel-Fähigkeit im Moment des
// zweiten Sprungs.
function drawWingFlutter(this: Renderer, x: number, y: number, age: number, maxAge: number, dir: number) {
  const ctx = this.ctx;
  const t = Math.min(1, age / maxAge);
  const alpha = (1 - t);
  // Größer + klarer als zuvor, damit die zwei Flügel trotz Bloom als Flügel
  // lesbar bleiben: gedämpfte Füllung (kein reines Blendweiß) + klare Kontur +
  // sichtbare Feder-Trennungen.
  const spread = 12 + t * 26;     // Flügel schlagen weiter auf
  const rise = t * 12;            // leichter Auftrieb
  ctx.save();
  ctx.translate(x, y - rise);
  // Zwei klar geformte Flügel (links/rechts) mit drei Federspitzen.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    // Füllung: warmes Creme→Gold (nicht reinweiß) → hält die Form gegen Bloom.
    const g = ctx.createLinearGradient(0, 0, spread, -spread * 0.7);
    g.addColorStop(0, 'rgba(255,250,232,0.92)');
    g.addColorStop(0.6, 'rgba(255,231,170,0.8)');
    g.addColorStop(1, 'rgba(240,196,110,0.35)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    // Gefiederte Flügel-Silhouette: Wurzel → drei Federspitzen → zurück.
    ctx.beginPath();
    ctx.moveTo(1, 3);
    ctx.quadraticCurveTo(spread * 0.35, -spread * 0.30, spread * 0.52, -spread * 0.72);   // Spitze 1 (oben)
    ctx.quadraticCurveTo(spread * 0.52, -spread * 0.34, spread * 0.72, -spread * 0.46);   // Kerbe
    ctx.quadraticCurveTo(spread * 0.80, -spread * 0.12, spread * 0.98, -spread * 0.18);   // Spitze 2 (mitte)
    ctx.quadraticCurveTo(spread * 0.78, spread * 0.06, spread * 0.88, spread * 0.22);     // Kerbe
    ctx.quadraticCurveTo(spread * 0.55, spread * 0.20, spread * 0.42, spread * 0.40);     // Spitze 3 (unten)
    ctx.quadraticCurveTo(spread * 0.22, spread * 0.30, 1, 4);
    ctx.closePath();
    ctx.fill();
    // Klare Kontur, damit die Form auch im Glühen erkennbar bleibt.
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = 'rgba(214,158,70,0.9)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Zwei Feder-Trennlinien.
    ctx.globalAlpha = alpha * 0.6;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(3, 3); ctx.quadraticCurveTo(spread * 0.42, -spread * 0.20, spread * 0.52, -spread * 0.60);
    ctx.moveTo(3, 4); ctx.quadraticCurveTo(spread * 0.55, -spread * 0.02, spread * 0.9, -spread * 0.14);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  void dir;
}



// Element-Tint (Grafik-Audit P1): geteilte Elemente (Ziegel, bewegliche
// Plattform, Kiste, Feuer-Ranke) sind fest braun/rot/grün und knallen in kühlen/
// dunklen Welten als Fremdkörper heraus. Ein 'color'-Blend legt den Welt-Farbton
// darüber und BEHÄLT die Luminanz (Textur/Schattierung bleibt) → aus braunem
// Ziegel wird ein eis-blauer/höhlen-violetter Ziegel, nicht ein flacher Klotz.
// Warme/bereits stimmige Welten (jungle/beach/australia/volcano/school) = kein Tint.
const ELEMENT_TINT: Record<string, { c: string; a: number }> = {
  sky:        { c: '#8fbcec', a: 0.82 },
  cave:       { c: '#5566a0', a: 0.72 },
  dragon:     { c: '#4c9e5e', a: 0.68 },
  ice:        { c: '#a9d6f2', a: 0.78 },
  castle:     { c: '#7a6bb0', a: 0.66 },
  underwater: { c: '#4aa6c8', a: 0.55 },
  space:      { c: '#5a6ad0', a: 0.70 },
  trampoline: { c: '#a05ad8', a: 0.60 },
  bluefield:  { c: '#3f6fe0', a: 0.78 },
};

// Aufhell-Pass (Grafik-Audit P5): Der 'color'-Blend verschiebt nur Farbton +
// Sättigung, die (mittelgraue) Luminanz der Stein-Ziegel bleibt — in der
// Wolken-Welt lasen sie dadurch als graue Steinquader statt als helle Wolken-
// blöcke. Ein dezenter 'lighten'-Wash hebt sie Richtung Wolkenweiß, ohne die
// Struktur/Schattierung zu verlieren.
const ELEMENT_LIFT: Record<string, { c: string; a: number }> = {
  sky: { c: '#eef5ff', a: 0.34 },
};

/**
 * Legt den Welt-Farbton auf ein geteiltes Element (Bounds x,y,w,h). 'color'-Blend
 * überträgt Farbton+Sättigung des Tints, lässt die Helligkeit des Elements intakt
 * → Ziegel/Plattform/Kiste behalten ihre Struktur, nehmen aber die Welt-Farbe an.
 * Optionaler 'lighten'-Pass (ELEMENT_LIFT) hellt zusätzlich auf (z.B. sky).
 * No-op in Welten ohne Tint/Lift. Bounds sollten das Element eng umschließen.
 */
function tintThemeRect(this: Renderer, x: number, y: number, w: number, h: number) {
  const t = ELEMENT_TINT[this.currentTheme];
  const lift = ELEMENT_LIFT[this.currentTheme];
  if (!t && !lift) return;
  const ctx = this.ctx;
  ctx.save();
  if (t) {
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = t.a;
    ctx.fillStyle = t.c;
    ctx.fillRect(x, y, w, h);
  }
  if (lift) {
    ctx.globalCompositeOperation = 'lighten';
    ctx.globalAlpha = lift.a;
    ctx.fillStyle = lift.c;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

// Soft elliptical contact shadow under a character so it reads as standing in
// the world instead of being pasted on top of it.
function drawGroundShadow(this: Renderer, cx: number, feetY: number, width: number, strength = 1) {
  const ctx = this.ctx;
  const rx = Math.max(8, width * 0.62);
  const ry = Math.max(3, width * 0.16);
  ctx.save();
  ctx.translate(cx, feetY - 1);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(0,0,0,${0.32 * strength})`);
  g.addColorStop(0.6, `rgba(0,0,0,${0.16 * strength})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Soft shadow cast below a platform/overhang edge onto whatever is behind it.
// Only drawn where a solid tile has empty space beneath (the tile loop checks).
function drawTileUndershadow(this: Renderer, screenX: number, screenY: number, tile: number) {
  void tile;
  const ctx = this.ctx;
  const S = 32;
  const g = ctx.createLinearGradient(0, screenY + S, 0, screenY + S + 14);
  g.addColorStop(0, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(screenX - 1, screenY + S, S + 2, 14);
}

// Erd-/Stein-Kacheln, die eine plastische Kanten-Schattierung erhalten (Boden,
// Stein, Moos, Schloss-, Space-, Eis-Tiles). Blöcke/Röhren/Wasser bleiben außen vor.
const EDGE_TERRAIN = new Set<number>([
  TileType.GROUND, TileType.GROUND_TOP, TileType.GROUND_LEFT, TileType.GROUND_RIGHT,
  TileType.GROUND_TOP_LEFT, TileType.GROUND_TOP_RIGHT, TileType.STONE, TileType.MOSS_GROUND,
  TileType.CASTLE_STONE, TileType.CASTLE_TOP, TileType.SPACE_METAL, TileType.SPACE_TOP,
  TileType.ICE, TileType.ICE_TOP,
]);

/**
 * Kanten-bewusste Plastik-Schattierung für freiliegende Erd-/Stein-Kanten.
 * Aus den Nachbarn (im Tile-Pass) wird bestimmt, welche Seite frei liegt:
 *  - Seitenwände (l/r): dunkler Verlauf nach innen + klare Kantenlinie + feine
 *    senkrechte Riefen → die Wand liest sich als senkrechte Fläche, nicht als
 *    „von-oben"-Textur.
 *  - Unterseite (b): kräftiger dunkler Verlauf + harte Schattenlinie → der Klotz
 *    „schwebt" nicht mehr, sondern hat eine definierte, im Schatten liegende Unterkante.
 * Wirkt automatisch in ALLEN Welten (rein renderer-seitig, keine Level-Daten nötig).
 */
// Gras-Überhang je Gras-Welt (Grafik-Audit: erhöhte Blöcke wirkten als harte
// Erd-Türme mit flachem Gras oben). Ein weicher Grasrand, der über die
// freiliegenden Oberkanten hängt, lässt sie als organische Erd-Reiter lesen —
// so wie die geschwungenen Hügel, statt als rechteckige Klötze.
const GRASS_OVERHANG: Record<string, { mid: string; hi: string }> = {
  jungle:    { mid: '#4a9e3a', hi: '#6cc850' },
  beach:     { mid: '#d4b06e', hi: '#ecd7a2' },
  australia: { mid: '#7a9a34', hi: '#aac850' },
  bluefield: { mid: '#2d52c4', hi: '#4a7be0' },
};

// Perf: die fuenf fixen Kanten-Verlaeufe EINMAL im lokalen (0,0)-Raum backen und
// pro Tile nur per translate positionieren — statt je Rand-Tile bis zu fuenf
// createLinearGradient-Allokationen (GC-Druck skaliert sonst mit Bildinhalt).
let EDGE_G: { L: CanvasGradient; hlL: CanvasGradient; R: CanvasGradient; hlR: CanvasGradient; B: CanvasGradient } | null = null;
function edgeGrads(ctx: CanvasRenderingContext2D) {
  if (EDGE_G) return EDGE_G;
  const S = 32;
  const mk = (x0: number, y0: number, x1: number, y1: number, a0: string, a1: string) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, a0); g.addColorStop(1, a1); return g;
  };
  EDGE_G = {
    L: mk(0, 0, 13, 0, 'rgba(0,0,0,0.36)', 'rgba(0,0,0,0)'),
    hlL: mk(0, 0, 0, 7, 'rgba(255,246,214,0.34)', 'rgba(255,246,214,0)'),
    R: mk(S, 0, S - 13, 0, 'rgba(0,0,0,0.32)', 'rgba(0,0,0,0)'),
    hlR: mk(0, 0, 0, 7, 'rgba(255,246,214,0.26)', 'rgba(255,246,214,0)'),
    B: mk(0, S, 0, S - 17, 'rgba(0,0,0,0.52)', 'rgba(0,0,0,0)'),
  };
  return EDGE_G;
}

function drawTileEdgeShading(
  this: Renderer, screenX: number, screenY: number, tile: number,
  exL: boolean, exR: boolean, exB: boolean, grassOverhang = false,
) {
  if (!EDGE_TERRAIN.has(tile)) return;
  const ctx = this.ctx;
  const S = 32;
  const G = edgeGrads(ctx);
  ctx.save();
  ctx.translate(screenX, screenY);
  if (exL) {
    ctx.fillStyle = G.L;
    ctx.fillRect(0, 0, 13, S);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.fillRect(0, 0, 1.5, S);
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(3.5, 3, 1, S - 6);
    ctx.fillRect(7, 6, 1, S - 10);
    ctx.fillStyle = G.hlL;
    ctx.fillRect(1.5, 0, 2.5, 7);
  }
  if (exR) {
    ctx.fillStyle = G.R;
    ctx.fillRect(S - 13, 0, 13, S);
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(S - 1.5, 0, 1.5, S);
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    ctx.fillRect(S - 4.5, 4, 1, S - 7);
    ctx.fillRect(S - 8, 7, 1, S - 11);
    ctx.fillStyle = G.hlR;
    ctx.fillRect(S - 4, 0, 2.5, 7);
  }
  if (exB) {
    ctx.fillStyle = G.B;
    ctx.fillRect(0, S - 17, S, 17);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(0, S - 2, S, 2);
  }
  const go = grassOverhang ? GRASS_OVERHANG[this.currentTheme] : undefined;
  if (go) {
    const droop = (dir: number) => {
      const ex = dir > 0 ? 0 : S;
      const s = dir;
      ctx.fillStyle = go.mid;
      ctx.beginPath();
      ctx.moveTo(ex, -1);
      ctx.lineTo(ex + s * 11, -1);
      ctx.lineTo(ex + s * 10, 4);
      ctx.quadraticCurveTo(ex + s * 6, 9, ex + s * 3, 5.5);
      ctx.quadraticCurveTo(ex + s * 1.5, 3, ex, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = go.hi;
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(ex + s * 3.5, 2); ctx.lineTo(ex + s * 2.5, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex + s * 7, 0.5); ctx.lineTo(ex + s * 6.5, 5); ctx.stroke();
    };
    if (exL) droop(1);
    if (exR) droop(-1);
  }
  ctx.restore();
}



// P1-3: Der Lava-Glow-Verlauf ist formkonstant (transparent oben → warm unten
// über 22px); nur die End-Alpha pulsiert. Statt pro Lava-Tile pro Frame einen
// createLinearGradient zu allokieren (messbarer GC-Druck in volcano/cave),
// backen wir den Verlauf EINMAL bei voller Alpha in ein Offscreen-Sprite und
// blitten ihn mit globalAlpha = 0.5*pulse. Ergebnis pixelgleich (screen-Composite
// skaliert linear mit Alpha), aber ohne Per-Tile-Allokation.
let _lavaGlowSprite: HTMLCanvasElement | null = null;
const LAVA_GLOW_H = 22;
function getLavaGlowSprite(): HTMLCanvasElement | null {
  if (_lavaGlowSprite) return _lavaGlowSprite;
  const c = document.createElement('canvas');
  c.width = TILE_SIZE + 4;
  c.height = LAVA_GLOW_H;
  const g2 = c.getContext('2d');
  if (!g2) return null;
  const grad = g2.createLinearGradient(0, 0, 0, LAVA_GLOW_H);
  grad.addColorStop(0, 'rgba(255,90,20,0)');
  grad.addColorStop(1, 'rgba(255,140,40,1)');
  g2.fillStyle = grad;
  g2.fillRect(0, 0, c.width, LAVA_GLOW_H);
  _lavaGlowSprite = c;
  return c;
}

function drawLavaGlow(this: Renderer, screenX: number, screenY: number) {
  // Punkt 3: emissives, pulsierendes Glühen über der Lava-Oberkante. Additiv
  // (screen). Verbindet Optik mit Gefahren-Lesbarkeit. Nur ab 'mid'.
  const ctx = this.ctx;
  const t = this.time;
  const pulse = 0.6 + Math.sin(t * 0.06 + screenX * 0.1) * 0.4;
  const sprite = getLavaGlowSprite();
  if (!sprite) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.5 * pulse;
  ctx.drawImage(sprite, screenX - 2, screenY - 14);
  ctx.restore();
}

function drawSuperBlockHighlight(this: Renderer, screenX: number, screenY: number) {
  // Hebt Super-Blöcke (verleihen die Super-Kraft) deutlich von normalen
  // Frage-Blöcken ab: goldener Glow + pulsierender Rahmen + kreisende Funken.
  // Rein additiv (screen), überlagert das gecachte ?-Tile, ohne es zu ersetzen.
  const ctx = this.ctx;
  const t = this.time;
  const cx = screenX + TILE_SIZE / 2;
  const cy = screenY + TILE_SIZE / 2;
  const pulse = 0.5 + Math.sin(t * 0.1) * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Goldener Glow-Halo
  const glow = ctx.createRadialGradient(cx, cy, TILE_SIZE * 0.15, cx, cy, TILE_SIZE * 0.95);
  glow.addColorStop(0, `rgba(255,225,110,${0.22 + 0.2 * pulse})`);
  glow.addColorStop(0.55, `rgba(255,180,50,${0.14 * pulse})`);
  glow.addColorStop(1, 'rgba(255,160,30,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(screenX - TILE_SIZE * 0.5, screenY - TILE_SIZE * 0.5, TILE_SIZE * 2, TILE_SIZE * 2);

  // Pulsierender Leuchtrahmen
  ctx.strokeStyle = `rgba(255,235,150,${0.3 + 0.4 * pulse})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(screenX + 1.5, screenY + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
  ctx.restore();

  // Kreisende Funken (Glitzer) — ab 'mid'.
  if (this.quality !== 'low') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 4; i++) {
      const ang = t * 0.03 + (i / 4) * Math.PI * 2;
      const sx = cx + Math.cos(ang) * TILE_SIZE * 0.52;
      const sy = cy + Math.sin(ang) * TILE_SIZE * 0.52;
      const sp = 0.3 + Math.sin(t * 0.12 + i * 1.7) * 0.7;
      if (sp < 0.12) continue;
      const r = 3 * sp;
      ctx.strokeStyle = `rgba(255,245,200,${sp})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy);
      ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,245,${sp})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

let _lightCanvas: HTMLCanvasElement | null = null;
function drawDynamicLighting(
  this: Renderer,
  lights: Array<{ x: number; y: number; r: number }>,
  darkness: number,
  tint = '6,8,26',
) {
  // Phase 3: dynamisches 2D-Licht. Eine Dunkelheits-Ebene über die Szene, in
  // die an jeder Lichtquelle ein weicher Kreis „gestanzt" wird (destination-out)
  // — die Originalszene scheint dort durch. Kein Normal-Map-Asset nötig.
  // `tint` erlaubt eine wärmere/dunklere Färbung (z. B. Drachenhöhle).
  const W = this.viewportW, H = this.viewportH;
  if (!_lightCanvas) _lightCanvas = document.createElement('canvas');
  const lc = _lightCanvas;
  // Low-frequency light masks need no per-pixel detail. Bucket the
  // offscreen size to avoid reallocating on each camera zoom tick.
  const scale=this.cachedGrade?.35:.65;
  const w=Math.ceil(W*scale/64)*64,h=Math.ceil(H*scale/64)*64;
  if(lc.width!==w)lc.width=w;
  if(lc.height!==h)lc.height=h;
  const lctx=lc.getContext('2d');
  if(!lctx)return;
  lctx.setTransform(w/W,0,0,h/H,0,0);
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, W, H);
  lctx.fillStyle = `rgba(${tint},${darkness})`;
  lctx.fillRect(0, 0, W, H);
  lctx.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const g = lctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  lctx.globalCompositeOperation = 'source-over';
  this.ctx.save();
  this.ctx.imageSmoothingEnabled=true;
  this.ctx.drawImage(lc,0,0,W,H);
  this.ctx.restore();
}





export const effectsMethods = {
  tintThemeRect,
  drawParticle,
  drawFloatingText,
  drawShockwave,
  drawCoinPop,
  drawWingFlutter,
  drawGroundShadow,
  drawTileUndershadow,
  drawTileEdgeShading,
  drawLavaGlow,
  drawSuperBlockHighlight,
  drawDynamicLighting,
};

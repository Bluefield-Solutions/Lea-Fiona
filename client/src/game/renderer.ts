import { EnemyPose } from './enemyMotion';
import { TILE_SIZE, TileType, CANVAS_WIDTH, CANVAS_HEIGHT } from './constants.ts';
import { Camera } from './camera.ts';
import { DRACHE_FRAME_URLS } from './assets/dracheSprites.ts';

import { backgroundsMethods } from './renderer/backgrounds.ts';
import { bgLayersMethods } from './renderer/bg-layers.ts';
import { tilesMethods } from './renderer/tiles.ts';
import { tilesJungleMethods } from './renderer/tiles-jungle.ts';
import { tilesCaveMethods } from './renderer/tiles-cave.ts';
import { tilesSkyMethods } from './renderer/tiles-sky.ts';
import { tilesBeachMethods } from './renderer/tiles-beach.ts';
import { tilesAustraliaMethods } from './renderer/tiles-australia.ts';
import { tilesSchoolMethods } from './renderer/tiles-school.ts';
import { tilesGymMethods } from './renderer/tiles-gym.ts';
import { tilesPlushMethods } from './renderer/tiles-plush.ts';
import { tilesTrampolineMethods } from './renderer/tiles-trampoline.ts';
import { tilesForestMethods } from './renderer/tiles-forest.ts';
import { playerMethods } from './renderer/player.ts';
import { hazardMethods } from './renderer/hazards.ts';
import { itemsMethods } from './renderer/items.ts';
import { effectsMethods } from './renderer/effects.ts';
import { hudMethods } from './renderer/hud.ts';
import { signsMethods } from './renderer/signs.ts';

export class Renderer {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  // Logical viewport size — never read canvas.width/height directly here, the
  // engine applies a DPR-aware base transform per frame so the actual backing
  // store may be larger than these logical dimensions. All draw code uses
  // CANVAS_WIDTH × CANVAS_HEIGHT logical coords.
  // Logical viewport size. HEIGHT is fixed (CANVAS_HEIGHT); WIDTH adapts to
  // the container's aspect ratio so wide screens (e.g. iPhone landscape)
  // fill edge-to-edge by showing MORE world horizontally instead of
  // letterboxing. Set by engine.resize(); clamped there to a sane range.
  viewportW = CANVAS_WIDTH;
  // HEIGHT is also dynamic now: the engine shrinks the logical view height
  // below CANVAS_HEIGHT to zoom the camera IN (everything appears larger).
  viewportH = CANVAS_HEIGHT;
  // Stabiler Geräte-Skalierungsfaktor (Backing-Pixel je BASIS-Logikpixel), von
  // engine.applyBackingStore() gesetzt. Bewusst NICHT der Live-Zoom-abhängige
  // Wert (viewportW ändert sich pro Frame durch Speed-/Impact-Zoom) — Sprite-
  // Caches (Vulkan-Kegel, God-Rays) schlüsseln hierauf, damit sie unter Bewegung
  // nicht jeden Frame neu backen. Ändert sich nur bei echtem Resize/Quality-Wechsel.
  baseDeviceScale = 1;
  tileCache: Map<number, HTMLCanvasElement> = new Map();
  // Per-theme background-gradient caches. Built lazily by
  // getBgGradCache; cleared by resetBackground on level start.
  bgGradCaches: Map<string, HTMLCanvasElement> = new Map();
  spriteCache: Map<string, HTMLCanvasElement> = new Map();
  bgLayers: HTMLCanvasElement[] = [];
  bgGenerated = false;
  // Per-theme signature parallax silhouette baked into an offscreen layer
  // (one entry per world). Generated lazily on first draw and reused
  // for the lifetime of the renderer — no per-frame allocations.
  signatureLayers: Map<string, HTMLCanvasElement> = new Map();
  skyCache: HTMLCanvasElement | null = null;
  skyCacheH = 0;
  skyCacheW = 0;
  time = 0;
  poseTime = 0;
  readonly enemyPose=new EnemyPose();
  heroPose: ReturnType<import('./heroMotion').HeroMotion['sample']> | null = null;
  /** Wings on the hero's back, drawn behind the figure and moved by it. */
  heroMantle: ((c: CanvasRenderingContext2D, w: number, h: number) => void) | null = null;
  heroOutfit: import('./outfit').Outfit|null = null;
  heroAnchor = { active:false, headX:0, crownY:0, eyeY:0, neckY:0, tilt:0, turn:1, handX:0, handY:0 };
  heroFacing=1;
  stillScenery = false;
  cachedGrade = true;
  heroLight=0;
  /** Shield and star show as a line of light right on the figure: its colour, or nothing. */
  heroGuard='';
  /** Called once the scenery is painted, before the play surface. For measurements. */
  afterBackdrop?: () => void;
  lowCeiling = false;
  jungleCoinPhase = 0;
  playerLean = 0; // geglätteter Bewegungs-Tilt der Spielfigur
  playerFlipAngle = 0; // Salto-Drehwinkel beim Trampolin-Absprung (0 = keiner)
  playerVineFling = 0;     // Tarzan-Absprung-Spur (1 → 0, klingt aus)
  playerVineFlingDir = 1;  // Richtung der Spur (−1 links, +1 rechts)
  crowdExcite = 0;         // Publikums-Erregung der Schlucht-Tribüne (0..1)
  currentTheme = 'jungle';
  /** Klickbares CTA-Panel des Welt-13-Siegscreens (Viewport-Koordinaten) oder null. */
  bluefieldCtaRect: { x: number; y: number; w: number; h: number } | null = null;
  /** Welt-13-Terminal-Boot-Intro: Frame des Levelstarts (-1 = inaktiv). */
  bluefieldBootStart = -1;
  /** Verdiente Sterne (0–3) für den Level-Abschluss-Screen. */
  levelStars = 0;
  /** Welche Sterne-Kriterien erfüllt: [alle Spezial-Ideen, ohne Treffer, Tempo]. */
  levelStarFlags: [boolean, boolean, boolean] = [false, false, false];
  /** Bestwert des Levels + ob gerade ein neuer Rekord aufgestellt wurde. */
  levelBestScore = 0;
  levelNewRecord = false;
  levelTime = 0;
  levelBestTime = 0;
  levelNewTimeRecord = false;
  bossGateActive = false;
  bossGateCol = 0;
  bossGateTop = 0;
  /** Boden-Bezugsreihe des aktuellen Levels; tiefer liegende Erde wird gedämpft. */
  currentGroundRow = 13;
  // Grafikstufe (AP 0.5). Wird von engine.resize() aus den Settings gesetzt.
  // Effekt-Helfer (Faux-Licht, interaktives Gras) drosseln/deaktivieren sich
  // bei 'low'. Default 'high' bis die Engine den echten Wert pusht.
  quality: 'low' | 'mid' | 'high' = 'high';
  // Welt 16: Drachen-Boss-Sprites. 0-3 Laufzyklus · 4 Brüllen.
  dracheFrames: (HTMLImageElement | null)[] = new Array(5).fill(null);
  // Welche Urlaubs-Kulisse (0 Alpen · 1 Tropen · 2 Küste) — pro Abschnitt/Level setzbar.
  vacationBgIndex = 0;
  // Stadt: „Näherkommen"-Puls des schwarzen Monsters (0..1, klingt weich ab).
  cityMonsterLunge = 0;
  // Stadt: Blitz-Helligkeit (0..1, von der Engine gesetzt, klingt ab).
  cityFlash = 0;
  // Stadt: Regenschirm-Öffnungsgrad der Figur (0=zu, 1=ganz offen). Wird im
  // Render weich zum Ziel geführt, damit der Schirm sanft auf-/zugeht.
  cityUmbrella = 0;
  // Stadt (P1): gecachte Skyline-Parallax-Streifen (pro Ebene ein normaler +
  // ein Silhouetten-Strip, gekachelt). Einmal pro Viewport-Höhe gebaut, dann
  // nur noch geblittet — spart pro Frame die Häuser-/Fenster-Schleifen und
  // erlaubt reichere Detaildichte. Key = gerundete viewportH.
  citySkyCache: {
    h: number;
    layers: Array<{
      normal: HTMLCanvasElement; silh: HTMLCanvasElement; periodPx: number; speed: number;
      // Geometrie für den Live-Fenster-Overlay (P2: Twinkle + Bloom-Höfe)
      step: number; bw: number; baseY: number; hMin: number; hVar: number; N: number;
    }>;
  } | null = null;
  // Sun rendering cache (originally near drawSun)
  sunCache: HTMLCanvasElement | null = null;
  sunCacheX = 0;
  // Cloud rendering caches (originally near buildCloudCache)
  cloudCaches: HTMLCanvasElement[] = [];
  cloudData = [
    { x: 80, y: 55, w: 140, h: 48 },
    { x: 260, y: 35, w: 100, h: 30 },
    { x: 400, y: 65, w: 170, h: 55 },
    { x: 580, y: 42, w: 80, h: 25 },
    { x: 720, y: 70, w: 130, h: 42 },
    { x: 900, y: 50, w: 160, h: 50 },
    { x: 1050, y: 38, w: 90, h: 28 },
    { x: 1200, y: 60, w: 145, h: 45 },
    { x: 1400, y: 45, w: 110, h: 35 },
    { x: 1600, y: 72, w: 75, h: 22 },
  ];
  // HUD rendering cache (originally near drawHUD)
  hudBgCache: HTMLCanvasElement | null = null;
  hudBgWidth = 0;
  vignetteCache: HTMLCanvasElement | null = null;
  vignetteW = 0;
  vignetteH = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    // Pixel-perfect: disable smoothing globally on the main context.
    this.ctx.imageSmoothingEnabled = false;
    DRACHE_FRAME_URLS.forEach((p, i) => this.loadFrame(p, this.dracheFrames, i));
  }

  loadFrame(path: string, arr: (HTMLImageElement | null)[], idx: number) {
    const img = new Image();
    img.onload = () => { arr[idx] = img; };
    img.src = path;
  }

  clear() {
    // Bewusst KEIN this.time++ mehr: clear() läuft pro Render-Frame (mit der
    // Bildwiederholrate, z.B. 120 Hz). Die Animations-Zeit wird ausschließlich
    // im Fixed-Step getaktet (updatePlaying / Menü-States, 60 Hz), damit
    // zeit-basierte Animationen (Wolken, Effekte) auf jedem Display gleich
    // schnell laufen — unabhängig von der FPS.
  }

  setTheme(theme: string) {
    this.currentTheme = theme;
    this.tileCache.clear();
    this.spriteCache.clear();
    this.skyCache = null;
  }

  /**
   * Lazily build & cache a per-theme background-gradient layer (just the
   * static linear-gradient sky/ground fill, no animated parts). Caller
   * blits with a single drawImage instead of re-creating the gradient
   * every frame. Cleared by resetBackground() on level start.
   */
  getBgGradCache(
    theme: string,
    builder: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
    hires = false,
  ): HTMLCanvasElement {
    const cached = this.bgGradCaches.get(theme);
    if (cached) return cached;
    const c = document.createElement('canvas');
    if (hires) {
      // Retina-Schärfe: den (glatten) Vollbild-Verlauf in GERÄTE-Auflösung backen
      // statt in logischer — sonst bläst der Haupt-ctx (imageSmoothing=false +
      // DPR-Transform) den Cache nearest-neighbor auf → verdoppeltes Banding und
      // weiche/klobige Kanten. Größe = Backing-Store (bereits budget-gedeckelt),
      // also KEIN Supersample-Overhead; der Verlauf wird beim Blitten 1:1 gemappt.
      const dw = this.ctx.canvas.width || this.viewportW;
      const dh = this.ctx.canvas.height || this.viewportH;
      c.width = Math.max(1, dw);
      c.height = Math.max(1, dh);
      const cx = c.getContext('2d')!;
      cx.scale(dw / this.viewportW, dh / this.viewportH);
      builder(cx, this.viewportW, this.viewportH);
    } else {
      c.width = this.viewportW;
      c.height = this.viewportH;
      builder(c.getContext('2d')!, this.viewportW, this.viewportH);
    }
    this.bgGradCaches.set(theme, c);
    return c;
  }

  /** Blittet einen (ggf. in Geräte-Auflösung gebauten) Vollbild-BG-Cache scharf:
   *  explizite Ziel-Größe = logischer Viewport, Smoothing an → 1:1 auf Retina,
   *  hochwertiger Downsample sonst. Für `hires`-Caches aus getBgGradCache. */
  blitBgCache(cache: HTMLCanvasElement): void {
    const ctx = this.ctx;
    const prev = ctx.imageSmoothingEnabled;
    const prevQ = ctx.imageSmoothingQuality;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cache, 0, 0, cache.width, cache.height, 0, 0, this.viewportW, this.viewportH);
    ctx.imageSmoothingEnabled = prev;
    ctx.imageSmoothingQuality = prevQ;
  }

  /**
   * Per-world enemy accent palette used by enemy sprites for soft rim
   * lighting, ground-shadow tinting and eye glint highlights so that the
   * same goomba reads as belonging to its world without changing its
   * silhouette.
   */
  getThemeAccent(): { rim: string; shadow: string; glint: string } {
    switch (this.currentTheme) {
      case 'jungle':     return { rim: 'rgba(140,230,140,0.35)', shadow: 'rgba(20,55,20,0.32)',  glint: 'rgba(225,255,210,0.95)' };
      case 'forest':     return { rim: 'rgba(150,220,150,0.36)', shadow: 'rgba(16,40,18,0.36)',  glint: 'rgba(220,250,205,0.95)' };
      case 'cave':       return { rim: 'rgba(170,150,210,0.35)', shadow: 'rgba(15,10,35,0.40)',  glint: 'rgba(220,210,255,0.95)' };
      case 'dragon':     return { rim: 'rgba(120,235,150,0.40)', shadow: 'rgba(8,26,14,0.44)',   glint: 'rgba(210,255,220,0.95)' };
      case 'sky':        return { rim: 'rgba(190,225,255,0.40)', shadow: 'rgba(60,90,140,0.28)', glint: 'rgba(255,255,255,1)'    };
      case 'beach':      return { rim: 'rgba(255,225,160,0.40)', shadow: 'rgba(125,90,40,0.32)', glint: 'rgba(255,250,215,1)'    };
      case 'australia':  return { rim: 'rgba(245,175,95,0.40)',  shadow: 'rgba(120,55,20,0.32)', glint: 'rgba(255,235,180,1)'    };
      case 'volcano':    return { rim: 'rgba(255,130,70,0.45)',  shadow: 'rgba(80,15,5,0.40)',   glint: 'rgba(255,225,180,1)'    };
      case 'ice':        return { rim: 'rgba(190,235,255,0.45)', shadow: 'rgba(40,80,120,0.32)', glint: 'rgba(240,250,255,1)'    };
      case 'castle':     return { rim: 'rgba(190,130,225,0.35)', shadow: 'rgba(25,10,40,0.45)',  glint: 'rgba(225,200,255,1)'    };
      case 'underwater': return { rim: 'rgba(130,205,235,0.40)', shadow: 'rgba(10,40,80,0.38)',  glint: 'rgba(220,250,255,1)'    };
      case 'alien': case 'space':      return { rim: 'rgba(195,150,255,0.50)', shadow: 'rgba(20,5,40,0.48)',   glint: 'rgba(255,240,255,1)'    };
      case 'school':     return { rim: 'rgba(255,215,150,0.36)', shadow: 'rgba(90,65,35,0.30)', glint: 'rgba(255,248,225,1)'    };
      case 'gym':        return { rim: 'rgba(255,200,120,0.40)', shadow: 'rgba(90,55,25,0.30)', glint: 'rgba(255,240,205,1)'    };
      case 'trampoline': return { rim: 'rgba(180,255,220,0.42)', shadow: 'rgba(25,70,60,0.30)', glint: 'rgba(235,255,245,1)'    };
      case 'plush':      return { rim: 'rgba(255,200,230,0.42)', shadow: 'rgba(120,80,110,0.28)', glint: 'rgba(255,250,255,1)'   };
      case 'bluefield':  return { rim: 'rgba(180,235,255,0.38)', shadow: 'rgba(40,80,110,0.28)', glint: 'rgba(245,252,255,1)'    };
      // Stadt-Nacht (P3): kühles Mondlicht-Rim + tiefer, blaustichiger Schatten,
      // damit Spielerin & Gegner in die Nacht gehören statt „taghell" zu wirken.
      case 'city':       return { rim: 'rgba(152,186,240,0.45)', shadow: 'rgba(12,18,42,0.44)',  glint: 'rgba(226,238,255,1)'    };
      // Urlaub: warmes Sonnenlicht-Rim + weicher, warmer Bodenschatten.
      case 'vacation':   return { rim: 'rgba(255,236,180,0.42)', shadow: 'rgba(60,44,24,0.30)',  glint: 'rgba(255,250,230,1)'    };
      default:           return { rim: 'rgba(255,255,255,0.25)', shadow: 'rgba(0,0,0,0.30)',     glint: 'rgba(255,255,255,0.95)' };
    }
  }

  clearTileCache() {
    this.tileCache.clear();
    this.skyCache = null;
  }

  /** Invalidate cached canvas for a single tile type (used when blocks change). */
  clearTile(tileType: TileType) {
    this.tileCache.delete(tileType);
  }

  resetBackground() {
    this.bgGenerated = false;
    this.bgLayers = [];
    this.signatureLayers.clear();
    this.skyCache = null;
    this.bgGradCaches.clear();
    this.clearBgSpriteCaches();
  }
}

type Methods<T> = {
  [K in keyof T]: T[K] extends (this: Renderer, ...args: infer A) => infer R
    ? (...args: A) => R
    : never;
};

export interface Renderer
  extends Methods<typeof backgroundsMethods>,
    Methods<typeof bgLayersMethods>,
    Methods<typeof tilesMethods>,
    Methods<typeof tilesJungleMethods>,
    Methods<typeof tilesCaveMethods>,
    Methods<typeof tilesSkyMethods>,
    Methods<typeof tilesBeachMethods>,
    Methods<typeof tilesAustraliaMethods>,
    Methods<typeof tilesSchoolMethods>,
    Methods<typeof tilesGymMethods>,
    Methods<typeof tilesPlushMethods>,
    Methods<typeof tilesTrampolineMethods>,
    Methods<typeof tilesForestMethods>,
    Methods<typeof playerMethods>,
    Methods<typeof hazardMethods>,
    Methods<typeof itemsMethods>,
    Methods<typeof effectsMethods>,
    Methods<typeof hudMethods>,
    Methods<typeof signsMethods> {}

Object.assign(
  Renderer.prototype,
  backgroundsMethods,
  bgLayersMethods,
  tilesMethods,
  tilesJungleMethods,
  tilesCaveMethods,
  tilesSkyMethods,
  tilesBeachMethods,
  tilesAustraliaMethods,
  tilesSchoolMethods,
  tilesGymMethods,
  tilesPlushMethods,
  tilesTrampolineMethods,
  tilesForestMethods,
  playerMethods,
  hazardMethods,
  itemsMethods,
  effectsMethods,
  hudMethods,
  signsMethods,
);

import type { PadAction } from './gamepad';
import { HEROES, WEARS, cleanOutfit, wanted, wareOf, type Hero, type Outfit } from './outfit';
const KEY_V1 = 'lea_fiona_v1';
const KEY_V2 = 'lea_fiona_v2';
const KEY_LAST = 'lea_fiona_v2_last';
const KEY_BEFORE = 'lea_fiona_v2_before';

/**
 * Sandbox-sicherer localStorage-Zugriff.
 *
 * WICHTIG: In abgeschotteten iframes (z. B. der In-App-Vorschau der Claude-App,
 * `sandbox="allow-scripts"` ohne `allow-same-origin`) wirft bereits der ZUGRIFF
 * auf die `localStorage`-Property eine SecurityError — nicht erst getItem/setItem.
 * Deshalb ist `typeof localStorage !== 'undefined'` KEIN sicherer Schutz (auch
 * der typeof-Zugriff wirft). Nur ein vollständiges try/catch um den echten
 * Zugriff ist sicher. Ohne das stürzt die App beim Start ab → weißer Bildschirm.
 */
export function safeLocalGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function safeLocalSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Speicher nicht verfügbar (Sandbox / Private Mode / Quota) */
  }
}

export interface Settings {
  musicVolume: number;
  sfxVolume: number;
  screenShake: boolean;
  /** Barrierefreiheit (Audit E3): „Bewegung reduzieren". An = kein Screenshake,
   *  kein Impact-Zoom, keine kosmetischen Partikel/Konfetti. Default folgt der
   *  OS-Einstellung `prefers-reduced-motion` (siehe engine.motionReduced()). */
  reducedMotion: boolean;
  /** Stadt-Welt: Blitze & Donner (Gewitter-Effekte). Aus = nur ruhiger Regen. */
  stadtGewitter: boolean;
  vibration: boolean;
  muted: boolean;
  /** Blendet ein Debug-Overlay mit FPS/Frame-Zeit/Entity-Zählern ein (AP 0.3). */
  showDebug: boolean;
  /** Grafikstufe (AP 0.5). 'auto' passt die effektive Stufe dynamisch an die
   *  gemessene Framerate an (AP 0.3-Erweiterung); die festen Stufen erzwingen
   *  einen devicePixelRatio-Cap (high≤2, mid≤1.5, low=1) + Effekt-Drosselung. */
  quality: 'auto' | 'low' | 'mid' | 'high';
  /** Touch-Steuerung (AP 1.8): 'stick' = Floating Virtual Stick links,
   *  'buttons' = klassische Pfeiltasten. */
  touchControl: 'stick' | 'buttons';
  /** Experimentell (Gate G2): WebGL-Bloom-Post-Pass. Default aus. */
  webglPost: boolean;
  /** Assist-Modus (AP 1.7): Hilfen für jüngere/ungeübtere Spieler. */
  assistInvincible: boolean;
  /** Spieltempo 0.5–1.0 (1.0 = normal). Verlangsamt die Spielwelt, das
   *  Rendering bleibt flüssig. */
  assistGameSpeed: number;
  /** Phase 3 (experimentell): dynamisches Licht/Dunkelheit in dunklen Welten,
   *  Spielerin & Gefahren als Lichtquellen. Default aus. */
  dynamicLight: boolean;
  /** Test/Debug: alle Welten in der Welt-Auswahl freischalten. Überschreibt
   *  nur die Anzeige, nicht die gespeicherte Progression (unlockedLevels
   *  bleibt erhalten). Default an, damit man frei testen kann. */
  unlockAllWorlds: boolean;
  /** Time-Attack-Geist der Bestzeit während des Spiels anzeigen (Default an). */
  showGhost: boolean;
  /** Grillen-/Nacht-Ambient-Dichte im Waldlevel, 0..1 (0 = still, 1 = dichter
   *  Chor). Wird zusätzlich zur automatischen Geräteklasse angewandt, sodass man
   *  die Dichte von Hand feinregeln kann. Default 0.6. */
  grillenDichte: number;
  /** Stadt-Welt: Regen-Dichte 0..1 (0 = nur Nieseln, 1 = dichter Wolkenbruch).
   *  Skaliert die automatische Intensitätskurve zusätzlich von Hand. Default 0.6. */
  regenDichte: number;
  /** Stadt-Welt: Stärke der dekorativen Zusatz-Effekte 0..1 (Fenster-Twinkle &
   *  Bloom, Neon-Pfützen, Nebel, Boss-Scheinwerfer, Vordergrund-Kabel). 0 = ruhig,
   *  1 = voll. Betrifft NUR Deko — Regen, Blitz und die Müllgruben-Warnung bleiben
   *  unberührt. Default 1.0. */
  stadtEffekte: number;
  /** Mathe-Modus (Lern-Modus): Nach jedem Level öffnen Rechenaufgaben das nächste.
   *  Fehler kosten nie Fortschritt, es gibt Tipps und leichtere Aufgaben. Eigener,
   *  von der normalen Kampagne unabhängiger Fortschritt (`mathUnlocked`). Default an. */
  mathMode: boolean;
  /** Höchstes im Mathe-Modus freigespieltes Level (1..N). Startet bei 1, steigt je
   *  bestandenem Quiz und sinkt nie. */
  mathUnlocked: number;
  /** Selbst gewählte Schwierigkeit je Figur (0 leicht bis 3 Profi), siehe grades.ts. */
  grades: Partial<Record<Hero, number>>;
  /** Zu zweit: die zweite Person steuert Funkel, das Glühwürmchen. */
  duo: boolean;
  /** Zu zweit: der erste Controller gehört Funkel statt der Figur. */
  duoSwap: boolean;
  /** Controller: selbst gewählte Knöpfe, siehe gamepad.ts. Leer = wie ausgeliefert. */
  padButtons: Partial<Record<PadAction, number>>;
}

/**
 * Garderobe (Shop & Ankleide, E1): Kleidungs-/Kosmetik-Slots. Ein getragenes
 * Teil je Slot. Die im Spiel sichtbaren Slots (Overlay am Kopf/Gesicht/Rücken)
 * sind kopf/brille/accessoire; oberteil/jacke/hose/schuhe erscheinen (v1) nur
 * auf der Ankleide-Vorschau. IDs sind stabil & append-only.
 */
export type WardrobeSlot = 'kopf' | 'brille' | 'accessoire' | 'outfit' | 'oberteil' | 'jacke' | 'hose' | 'schuhe';
export const WARDROBE_SLOTS: WardrobeSlot[] = ['kopf', 'brille', 'accessoire', 'outfit', 'oberteil', 'jacke', 'hose', 'schuhe'];

export interface Profile {
  id: string;
  name: string;
  unlockedLevels: number;
  bestScores: number[];
  /** Bestzeit pro Level in Sekunden (kleiner = besser; 0 = noch keine). */
  bestTimes: number[];
  totalCoins: number;
  stickers: string[];
  settings: Settings;
  /**
   * Sonder-Münzen (Task #30) — pro Level (Index als String-Key, JSON-
   * tauglich) ein Triple aus drei Booleans (Slot 0..2). Sobald ein Slot
   * `true` ist, spawned die Engine die Münze beim Levelstart nicht mehr.
   */
  specialCoinsCollected: Record<string, [boolean, boolean, boolean]>;
  /**
   * Sterne-Rating pro Level (0..3). Wird beim Levelende aus den drei
   * Kriterien (alle Sonder-Münzen / kein Treffer / Restzeit) berechnet
   * und nur dann überschrieben, wenn der neue Wert höher ist.
   */
  levelStars: Record<string, number>;
  /**
   * Paket 2 — Doppelsprung als freispielbare Fähigkeit. Wird durch das
   * Einsammeln der Flügel (Welt 1) dauerhaft freigeschaltet. Bestehende
   * Spielstände mit Fortschritt (unlockedLevels > 1) bekommen sie beim
   * Laden automatisch, damit niemand mitten im Spiel den Doppelsprung verliert.
   */
  doubleJumpUnlocked: boolean;
  /** Konzerte: Sterne und bester Anteil der getroffenen Töne. */
  concerts: Record<string, { stars: number; best: number }>;
  /** Befreite Freunde, je Welt einer (Index der Welt). */
  friends: number[];
  /**
   * Kuschel-Shop (F1 „Münz-Senke"): gekaufte Kosmetik-Hüte (IDs aus
   * cosmetics.ts). `totalCoins` ist die Wallet, aus der gekauft wird — so
   * bekommen gesammelte Münzen endlich ein Ziel.
   */
  ownedCosmetics: string[];
  /** Aktuell angelegter Hut (ID) oder null = kein Hut. */
  equippedCosmetic: string | null;
  /**
   * Garderobe (E1) — Nachfolger von ownedCosmetics/equippedCosmetic:
   * `wardrobeOwned` = alle gekauften Teile (append-only, account-/profilweit),
   * `wardrobeEquipped` = getragenes Teil je Slot. Migriert aus den Hut-Feldern.
   * Der Slot `kopf` wird mit equippedCosmetic gespiegelt, damit das In-Game-
   * Hut-Rendering (Legacy-Pfad) bis zur Umstellung weiterläuft.
   */
  wardrobeOwned: string[];
  wardrobeEquipped: Partial<Record<WardrobeSlot, string>>;
  /** Kleiderschrank: eigene Kleidung, Farben und Hüte je Figur. */
  outfits: Partial<Record<Hero, Outfit>>;
  /** Gespeicherte Lieblings-Outfits je Figur (höchstens drei). */
  looks: Partial<Record<Hero, (Outfit | null)[]>>;
  /** Mitgenommenes Gadget und Begleiter (IDs ohne Vorsatz) oder null. */
  gadget: string | null;
  pet: string | null;
}

export interface SaveData {
  version: 2;
  profiles: Profile[];
  activeProfileId: string;
}

const DEFAULT_SETTINGS: Settings = {
  musicVolume: 0.45,
  sfxVolume: 0.8,
  screenShake: true,
  reducedMotion: false,
  stadtGewitter: true,
  vibration: true,
  muted: false,
  showDebug: false,
  quality: 'auto',
  touchControl: 'stick',
  // Grafik-Glow-up: WebGL-Bloom standardmäßig an (leuchtende Münzen/Lava/Kristalle/
  // Neon/Sterne). Graceful Fallback: ohne WebGL2 bleibt die 2D-Pipeline unberührt;
  // im Menü abschaltbar.
  webglPost: true,
  assistInvincible: false,
  assistGameSpeed: 1.0,
  dynamicLight: false,
  // Default: Die Welten öffnen sich nacheinander. Umschalter „Alle Welten" auf der Karte.
  unlockAllWorlds: false,
  showGhost: true,
  duo: false,
  duoSwap: false,
  padButtons: {},
  grillenDichte: 0.6,
  regenDichte: 0.6,
  stadtEffekte: 1.0,
  // Mathe-Modus per Default AN (Lern-Modus ist die Standard-Erfahrung).
  mathMode: true,
  mathUnlocked: 1,
  grades: {},
};

export const MAX_PROFILES = 4;

function newId(): string {
  return 'p_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
}

function makeProfile(name: string, overrides?: Partial<Profile>): Profile {
  return {
    id: newId(),
    name,
    unlockedLevels: 1,
    bestScores: [],
    bestTimes: [],
    totalCoins: 0,
    stickers: [],
    settings: { ...DEFAULT_SETTINGS },
    specialCoinsCollected: {},
    levelStars: {},
    concerts: {},
    friends: [],
    doubleJumpUnlocked: false,
    ownedCosmetics: [],
    equippedCosmetic: null,
    wardrobeOwned: [],
    wardrobeEquipped: {},
    outfits: {},
    looks: {},
    gadget: null,
    pet: null,
    ...overrides,
  };
}

/** Garderobe-Migration/Sanitisierung: baut owned/equipped robust auf und zieht
 *  Alt-Felder (ownedCosmetics/equippedCosmetic) additiv hinein. */
function sanitizeWardrobe(o: Record<string, unknown>, legacyOwned: string[], legacyEquipped: string | null):
  { owned: string[]; equipped: Partial<Record<WardrobeSlot, string>> } {
  const ownedIn = Array.isArray(o.wardrobeOwned)
    ? (o.wardrobeOwned.filter(s => typeof s === 'string') as string[]) : [];
  // Besitz ist Vereinigung aus neuer Garderobe + Alt-Hüten (append-only, kein Verlust).
  const owned = Array.from(new Set([...ownedIn, ...legacyOwned]));
  const equipped: Partial<Record<WardrobeSlot, string>> = {};
  const eqIn = (o.wardrobeEquipped && typeof o.wardrobeEquipped === 'object')
    ? o.wardrobeEquipped as Record<string, unknown> : {};
  for (const slot of WARDROBE_SLOTS) {
    const v = eqIn[slot];
    if (typeof v === 'string' && owned.includes(v)) equipped[slot] = v;
  }
  // Migration: falls noch kein Kopf-Slot, aber ein alter Hut angelegt war → übernehmen.
  if (!equipped.kopf && legacyEquipped && owned.includes(legacyEquipped)) equipped.kopf = legacyEquipped;
  return { owned, equipped };
}

/** Kleiderschrank. Käufe aus der alten Boutique ziehen unter ihrer neuen ID mit
 *  um. `schleife` und `blume` gab es dort zweimal (Kopf und Hals): Wer eine
 *  davon besitzt, bekommt beide. */
function sanitizeCloset(o: Record<string, unknown>, owned: string[], worn: Partial<Record<WardrobeSlot, string>>) {
  for (const w of WEARS) if (w.old && owned.includes(w.old) && !owned.includes(w.id)) owned.push(w.id);
  const has = (id: string) => owned.includes(id);
  const outfits: Partial<Record<Hero, Outfit>> = {}, looks: Partial<Record<Hero, (Outfit | null)[]>> = {};
  const from = (o.outfits && typeof o.outfits === 'object') ? o.outfits as Record<string, unknown> : null;
  const saved = (o.looks && typeof o.looks === 'object') ? o.looks as Record<string, unknown> : {};
  const before: Outfit = {};
  if (!from) for (const [slot, key] of [['hat', 'kopf'], ['glasses', 'brille'], ['neck', 'accessoire']] as const) {
    const w = WEARS.find(w => w.slot === slot && !!w.old && w.old === worn[key]);
    if (w) before[slot] = w.id;
  }
  for (const hero of HEROES) {
    const fit = cleanOutfit(from ? from[hero] : before, hero);
    if (Object.keys(fit).length && !wanted(fit, hero, has).length) outfits[hero] = fit;
    const list = saved[hero];
    if (Array.isArray(list)) looks[hero] = [0, 1, 2].map(i => list[i] ? cleanOutfit(list[i], hero) : null);
  }
  const pick = (v: unknown, kind: string) => typeof v === 'string' && has(kind + v) ? v : null;
  return { outfits, looks, gadget: pick(o.gadget, 'ding-'), pet: pick(o.pet, 'tier-') };
}

function sanitizeSpecialCoins(v: unknown): Record<string, [boolean, boolean, boolean]> {
  const out: Record<string, [boolean, boolean, boolean]> = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, raw] of Object.entries(v as Record<string, unknown>)) {
    if (!Array.isArray(raw)) continue;
    out[k] = [
      raw[0] === true,
      raw[1] === true,
      raw[2] === true,
    ];
  }
  return out;
}

function sanitizeLevelStars(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, raw] of Object.entries(v as Record<string, unknown>)) {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    out[k] = Math.min(3, Math.max(0, Math.floor(raw)));
  }
  return out;
}

function sanitizeConcerts(v: unknown): Profile['concerts'] {
  const out: Profile['concerts'] = {};
  if (v && typeof v === 'object') for (const [k, raw] of Object.entries(v as Record<string, { stars?: unknown; best?: unknown } | null>)) {
    if (/^\d+$/.test(k) && raw) out[k] = { stars: Math.round(clamp01(Number(raw.stars) / 3, 0) * 3), best: clamp01(raw.best, 0) };
  }
  return out;
}

function clamp01(n: unknown, dflt: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return dflt;
  return Math.min(1, Math.max(0, n));
}

function sanitizePad(v: unknown): Partial<Record<PadAction, number>> {
  const out: Partial<Record<PadAction, number>> = {}, from = (v && typeof v === 'object') ? v as Record<string, unknown> : {};
  for (const what of ['left', 'right', 'up', 'down', 'jump', 'power', 'run', 'super', 'dash', 'hook'] as const) {
    const b = from[what];
    if (typeof b === 'number' && Number.isInteger(b) && b >= 0 && b < 204) out[what] = b;
  }
  return out;
}

function sanitizeGrades(v: unknown): Partial<Record<Hero, number>> {
  const out: Partial<Record<Hero, number>> = {}, from = (v && typeof v === 'object') ? v as Record<string, unknown> : {};
  for (const hero of HEROES) if ([0, 1, 2, 3].includes(from[hero] as number)) out[hero] = from[hero] as number;
  return out;
}

/** Bis 22.12.2026 setzten drei Rechenfehler alles auf Welt 1 zurück. Was der Reihe
 *  nach schon geschafft war, ist wieder offen. */
function restoreMath(p: Profile): Profile {
  let done = 0;
  while ((p.bestScores[done] ?? 0) > 0 || (p.levelStars[done] ?? 0) > 0) done++;
  p.settings.mathUnlocked = Math.max(p.settings.mathUnlocked, done);
  return p;
}

function sanitizeSettings(s: unknown): Settings {
  const o = (s && typeof s === 'object') ? s as Record<string, unknown> : {};
  return {
    musicVolume: clamp01(o.musicVolume, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: clamp01(o.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    screenShake: typeof o.screenShake === 'boolean' ? o.screenShake : DEFAULT_SETTINGS.screenShake,
    reducedMotion: typeof o.reducedMotion === 'boolean' ? o.reducedMotion : DEFAULT_SETTINGS.reducedMotion,
    stadtGewitter: typeof o.stadtGewitter === 'boolean' ? o.stadtGewitter : DEFAULT_SETTINGS.stadtGewitter,
    vibration: typeof o.vibration === 'boolean' ? o.vibration : DEFAULT_SETTINGS.vibration,
    muted: typeof o.muted === 'boolean' ? o.muted : DEFAULT_SETTINGS.muted,
    showDebug: typeof o.showDebug === 'boolean' ? o.showDebug : DEFAULT_SETTINGS.showDebug,
    quality: (o.quality === 'auto' || o.quality === 'low' || o.quality === 'mid' || o.quality === 'high')
      ? o.quality : DEFAULT_SETTINGS.quality,
    touchControl: (o.touchControl === 'stick' || o.touchControl === 'buttons')
      ? o.touchControl : DEFAULT_SETTINGS.touchControl,
    webglPost: typeof o.webglPost === 'boolean' ? o.webglPost : DEFAULT_SETTINGS.webglPost,
    assistInvincible: typeof o.assistInvincible === 'boolean' ? o.assistInvincible : DEFAULT_SETTINGS.assistInvincible,
    assistGameSpeed: (typeof o.assistGameSpeed === 'number' && o.assistGameSpeed >= 0.5 && o.assistGameSpeed <= 1.0)
      ? o.assistGameSpeed : DEFAULT_SETTINGS.assistGameSpeed,
    dynamicLight: typeof o.dynamicLight === 'boolean' ? o.dynamicLight : DEFAULT_SETTINGS.dynamicLight,
    unlockAllWorlds: typeof o.unlockAllWorlds === 'boolean' ? o.unlockAllWorlds : DEFAULT_SETTINGS.unlockAllWorlds,
    duo: o.duo === true,
    duoSwap: o.duoSwap === true,
    padButtons: sanitizePad(o.padButtons),
    showGhost: typeof o.showGhost === 'boolean' ? o.showGhost : DEFAULT_SETTINGS.showGhost,
    grillenDichte: typeof o.grillenDichte === 'number'
      ? Math.max(0, Math.min(1, o.grillenDichte)) : DEFAULT_SETTINGS.grillenDichte,
    regenDichte: typeof o.regenDichte === 'number'
      ? Math.max(0, Math.min(1, o.regenDichte)) : DEFAULT_SETTINGS.regenDichte,
    stadtEffekte: typeof o.stadtEffekte === 'number'
      ? Math.max(0, Math.min(1, o.stadtEffekte)) : DEFAULT_SETTINGS.stadtEffekte,
    mathMode: typeof o.mathMode === 'boolean' ? o.mathMode : DEFAULT_SETTINGS.mathMode,
    mathUnlocked: typeof o.mathUnlocked === 'number'
      ? Math.max(1, Math.floor(o.mathUnlocked)) : DEFAULT_SETTINGS.mathUnlocked,
    grades: sanitizeGrades(o.grades),
  };
}

function sanitizeProfile(p: unknown, fallbackName: string): Profile {
  const o = (p && typeof p === 'object') ? p as Record<string, unknown> : {};
  return restoreMath({
    id: typeof o.id === 'string' && o.id.length > 0 ? o.id : newId(),
    name: typeof o.name === 'string' && o.name.trim().length > 0 ? o.name.slice(0, 20) : fallbackName,
    unlockedLevels: typeof o.unlockedLevels === 'number' ? Math.max(1, Math.floor(o.unlockedLevels)) : 1,
    bestScores: Array.isArray(o.bestScores)
      ? o.bestScores.map(n => typeof n === 'number' ? Math.max(0, Math.floor(n)) : 0)
      : [],
    bestTimes: Array.isArray(o.bestTimes)
      ? o.bestTimes.map(n => typeof n === 'number' ? Math.max(0, Math.floor(n)) : 0)
      : [],
    totalCoins: typeof o.totalCoins === 'number' ? Math.max(0, Math.floor(o.totalCoins)) : 0,
    stickers: Array.isArray(o.stickers)
      ? Array.from(new Set(o.stickers.filter(s => typeof s === 'string') as string[]))
      : [],
    settings: sanitizeSettings(o.settings),
    specialCoinsCollected: sanitizeSpecialCoins(o.specialCoinsCollected),
    levelStars: sanitizeLevelStars(o.levelStars),
    concerts: sanitizeConcerts(o.concerts),
    friends: Array.isArray(o.friends) ? Array.from(new Set(o.friends.filter(n => Number.isInteger(n) && n >= 0 && n < 20) as number[])) : [],
    // Kindness-Default: wer schon über Welt 1 hinaus ist, behält den
    // Doppelsprung automatisch (sonst würde ein laufender Spielstand die
    // Fähigkeit plötzlich verlieren). Frische Stände (nur Welt 1) erspielen sie.
    doubleJumpUnlocked: o.doubleJumpUnlocked === true
      || (typeof o.unlockedLevels === 'number' && Math.floor(o.unlockedLevels) > 1),
    ownedCosmetics: Array.isArray(o.ownedCosmetics)
      ? Array.from(new Set(o.ownedCosmetics.filter(s => typeof s === 'string') as string[]))
      : [],
    equippedCosmetic: typeof o.equippedCosmetic === 'string' ? o.equippedCosmetic : null,
    ...(() => {
      const legacyOwned = Array.isArray(o.ownedCosmetics)
        ? (o.ownedCosmetics.filter(s => typeof s === 'string') as string[]) : [];
      const legacyEquipped = typeof o.equippedCosmetic === 'string' ? o.equippedCosmetic : null;
      const w = sanitizeWardrobe(o, legacyOwned, legacyEquipped);
      return { wardrobeOwned: w.owned, wardrobeEquipped: w.equipped, ...sanitizeCloset(o, w.owned, w.equipped) };
    })(),
  });
}

let cache: SaveData | null = null;
let writeTimer: number | null = null;

function readV1(): { unlockedLevels: number; bestScores: number[]; totalCoins: number; muted: boolean; volume: number } | null {
  try {
    const raw = safeLocalGet(KEY_V1);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return {
      unlockedLevels: typeof p.unlockedLevels === 'number' ? Math.max(1, Math.floor(p.unlockedLevels)) : 1,
      bestScores: Array.isArray(p.bestScores) ? p.bestScores.map((n: unknown) => typeof n === 'number' ? Math.max(0, Math.floor(n)) : 0) : [],
      totalCoins: typeof p.totalCoins === 'number' ? Math.max(0, Math.floor(p.totalCoins)) : 0,
      muted: typeof p.muted === 'boolean' ? p.muted : false,
      volume: typeof p.volume === 'number' ? Math.min(1, Math.max(0, p.volume)) : 0.6,
    };
  } catch {
    return null;
  }
}

function freshSave(): SaveData {
  const v1 = readV1();
  if (v1) {
    // Carry every v1 stat into "Lea" (the legacy slot), and seed an empty
    // "Fiona" alongside her so the title screen always has both default
    // profile cards available.
    const migrated = makeProfile('Lea', {
      unlockedLevels: v1.unlockedLevels,
      bestScores: v1.bestScores,
      totalCoins: v1.totalCoins,
      settings: {
        ...DEFAULT_SETTINGS,
        musicVolume: v1.volume,
        sfxVolume: v1.volume,
        muted: v1.muted,
      },
    });
    const sister = makeProfile('Fiona');
    return {
      version: 2,
      profiles: [migrated, sister],
      activeProfileId: migrated.id,
    };
  }
  // Fresh install: Lea + Fiona side by side, Lea active by default.
  const lea = makeProfile('Lea');
  const fiona = makeProfile('Fiona');
  return { version: 2, profiles: [lea, fiona], activeProfileId: lea.id };
}

function safeRead(): SaveData {
  if (cache) return cache;
  try {
    const raw = safeLocalGet(KEY_V2);
    if (!raw) {
      cache = freshSave();
      scheduleWrite();
      return cache;
    }
    cache = cleanSave(JSON.parse(raw));
    // Ein lesbarer Stand vom letzten Start, falls der nächste beschädigt ist.
    safeLocalSet(KEY_LAST, raw);
    return cache;
  } catch {
    try { cache = cleanSave(JSON.parse(safeLocalGet(KEY_LAST) ?? '')); }
    catch { cache = freshSave(); }
    return cache;
  }
}

function cleanSave(parsed: { profiles?: unknown; activeProfileId?: unknown } | null): SaveData {
  const profilesIn: unknown[] = Array.isArray(parsed?.profiles) ? parsed.profiles : [];
  let profiles: Profile[] = profilesIn
    .slice(0, MAX_PROFILES)
    .map((p, i) =>
      sanitizeProfile(p, i === 0 ? 'Lea' : i === 1 ? 'Fiona' : `Profil ${i + 1}`),
    );
  if (profiles.length === 0) profiles = [makeProfile('Lea'), makeProfile('Fiona')];
  const activeId = typeof parsed?.activeProfileId === 'string' ? parsed.activeProfileId : profiles[0].id;
  const active = profiles.find(p => p.id === activeId) ? activeId : profiles[0].id;
  return { version: 2, profiles, activeProfileId: active };
}

// ---- Sicherung: der ganze Spielstand als Datei ----
export function exportSave(): string {
  return JSON.stringify({ game: 'lea-und-fiona', saved: new Date().toISOString(), save: safeRead() });
}

/** Liest eine Sicherung, ohne etwas zu ändern. null = keine gültige Datei. */
export function readBackup(text: string): { save: SaveData; saved: string } | null {
  try {
    const o = JSON.parse(text);
    if (o?.game !== 'lea-und-fiona' || !Array.isArray(o.save?.profiles) || !o.save.profiles.length) return null;
    return { save: cleanSave(o.save), saved: typeof o.saved === 'string' ? o.saved : '' };
  } catch { return null; }
}

function replaceSave(save: SaveData) {
  safeLocalSet(KEY_BEFORE, JSON.stringify(safeRead()));
  cache = save;
  if (writeTimer !== null) { window.clearTimeout(writeTimer); writeTimer = null; }
  safeLocalSet(KEY_V2, JSON.stringify(cache));
}
/** Ersetzt alle Profile. Der bisherige Stand bleibt für „Rückgängig" liegen. */
export function applyBackup(save: SaveData) { replaceSave(save); }
export function hasReplacedSave(): boolean { return safeLocalGet(KEY_BEFORE) !== null; }
export function undoBackup(): boolean {
  try { replaceSave(cleanSave(JSON.parse(safeLocalGet(KEY_BEFORE) ?? ''))); return true; }
  catch { return false; }
}

function flushPendingSave() {
  if (writeTimer === null) return;
  window.clearTimeout(writeTimer);
  writeTimer = null;
  if (cache) safeLocalSet(KEY_V2, JSON.stringify(cache));
}

// Keep the debounce during play, but never abandon the last pickup on reload
// or when a mobile browser suspends the tab in the background.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushPendingSave);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushPendingSave();
  });
}

function scheduleWrite() {
  if (typeof window === 'undefined') return;
  if (writeTimer !== null) window.clearTimeout(writeTimer);
  writeTimer = window.setTimeout(flushPendingSave, 200);
}

function active(): Profile {
  const s = safeRead();
  let p = s.profiles.find(pr => pr.id === s.activeProfileId);
  if (!p) {
    p = s.profiles[0];
    s.activeProfileId = p.id;
  }
  return p;
}

function cloneProfile(p: Profile): Profile {
  // Deep-copy the special-coins triples so mutations on the returned
  // Profile (e.g. UI snapshots) don't leak back into the cached copy.
  const sc: Record<string, [boolean, boolean, boolean]> = {};
  for (const [k, v] of Object.entries(p.specialCoinsCollected)) {
    sc[k] = [v[0], v[1], v[2]];
  }
  return {
    ...p,
    bestScores: [...p.bestScores],
    bestTimes: [...p.bestTimes],
    stickers: [...p.stickers],
    settings: { ...p.settings },
    specialCoinsCollected: sc,
    levelStars: { ...p.levelStars },
    ownedCosmetics: [...p.ownedCosmetics],
    wardrobeOwned: [...p.wardrobeOwned],
    wardrobeEquipped: { ...p.wardrobeEquipped },
    outfits: structuredCloneSafe(p.outfits),
    looks: structuredCloneSafe(p.looks),
  };
}

// ---- Profile management ----
export function listProfiles(): Profile[] {
  return safeRead().profiles.map(cloneProfile);
}

export function getActiveProfile(): Profile {
  return cloneProfile(active());
}

export function getActiveProfileId(): string {
  return safeRead().activeProfileId;
}

export function switchProfile(id: string): boolean {
  const s = safeRead();
  if (!s.profiles.find(p => p.id === id)) return false;
  s.activeProfileId = id;
  scheduleWrite();
  return true;
}

export function createProfile(name: string): Profile | null {
  const s = safeRead();
  if (s.profiles.length >= MAX_PROFILES) return null;
  const trimmed = (name || '').trim().slice(0, 20) || `Profil ${s.profiles.length + 1}`;
  const p = makeProfile(trimmed);
  s.profiles.push(p);
  s.activeProfileId = p.id;
  scheduleWrite();
  return { ...p };
}

export function deleteProfile(id: string): boolean {
  const s = safeRead();
  if (s.profiles.length <= 1) return false;
  const idx = s.profiles.findIndex(p => p.id === id);
  if (idx === -1) return false;
  s.profiles.splice(idx, 1);
  if (s.activeProfileId === id) s.activeProfileId = s.profiles[0].id;
  scheduleWrite();
  return true;
}

export function renameProfile(id: string, name: string): boolean {
  const s = safeRead();
  const p = s.profiles.find(pr => pr.id === id);
  if (!p) return false;
  const trimmed = (name || '').trim().slice(0, 20);
  if (!trimmed) return false;
  p.name = trimmed;
  scheduleWrite();
  return true;
}

// ---- Per-profile gameplay state ----
export function getSave(): SaveData {
  return safeRead();
}

export function setUnlocked(levelCount: number) {
  const p = active();
  p.unlockedLevels = Math.max(p.unlockedLevels, levelCount);
  scheduleWrite();
}

export function getUnlocked(): number {
  return active().unlockedLevels;
}

export function recordBestScore(levelIndex: number, score: number) {
  const p = active();
  while (p.bestScores.length <= levelIndex) p.bestScores.push(0);
  if (score > p.bestScores[levelIndex]) p.bestScores[levelIndex] = score;
  scheduleWrite();
}

export function getBestScore(levelIndex: number): number {
  return active().bestScores[levelIndex] || 0;
}

/** Bestzeit in Sekunden (kleiner = besser). Speichert nur, wenn schneller
 *  als der bisherige Bestwert oder wenn noch keine Zeit existiert (0). */
export function recordBestTime(levelIndex: number, seconds: number) {
  if (!(seconds > 0)) return;
  const p = active();
  while (p.bestTimes.length <= levelIndex) p.bestTimes.push(0);
  const cur = p.bestTimes[levelIndex];
  if (cur === 0 || seconds < cur) p.bestTimes[levelIndex] = Math.floor(seconds);
  scheduleWrite();
}

/** Bestzeit in Sekunden, 0 = noch keine. */
export function getBestTime(levelIndex: number): number {
  return active().bestTimes[levelIndex] || 0;
}

/** Time-Attack-Geist: kompakte Positions-Spur der Bestzeit (gerundete Ints als
 *  kommaseparierter String, eigener localStorage-Key wegen Größe). */
export function saveGhost(levelIndex: number, data: number[]) {
  safeLocalSet(`lf_ghost_${levelIndex}`, data.map((v) => Math.round(v)).join(','));
}

export function getGhost(levelIndex: number): number[] | null {
  const s = safeLocalGet(`lf_ghost_${levelIndex}`);
  if (!s) return null;
  const arr = s.split(',').map(Number);
  return arr.length >= 4 ? arr : null;
}

export function addLifetimeCoins(n: number) {
  active().totalCoins += n;
  scheduleWrite();
}

// ---- Laden ----
/** Geldbeutel: gesammelte Münzen, die noch nicht ausgegeben sind. */
export function getTotalCoins(): number { return active().totalCoins; }
export function isOwned(id: string): boolean { return active().wardrobeOwned.includes(id); }

/** Summe aller gesammelten Sterne (über alle Level). */
export function getTotalStars(): number {
  let sum = 0;
  for (const v of Object.values(active().levelStars)) sum += Math.max(0, Math.min(3, v || 0));
  return sum;
}

// ---- Kleiderschrank: Kleidung je Figur, Gadget, Begleiter ----
export function getOutfit(hero: Hero): Outfit {
  return structuredCloneSafe(active().outfits[hero] ?? {});
}
function structuredCloneSafe<T>(v: T): T { return JSON.parse(JSON.stringify(v)) as T; }

/** Zieht der Figur an, was ihr gehört. false: etwas davon ist nicht gekauft. */
export function wearOutfit(hero: Hero, outfit: Outfit): boolean {
  const p = active(), fit = cleanOutfit(outfit, hero);
  if (wanted(fit, hero, id => p.wardrobeOwned.includes(id)).length) return false;
  p.outfits[hero] = fit;
  scheduleWrite();
  return true;
}
export function getLooks(hero: Hero): (Outfit | null)[] {
  return structuredCloneSafe(active().looks[hero] ?? [null, null, null]);
}
export function saveLook(hero: Hero, place: number, outfit: Outfit | null): void {
  const list = getLooks(hero);
  list[place] = outfit && cleanOutfit(outfit, hero);
  active().looks[hero] = list;
  scheduleWrite();
}

/** Kauft Waren aus outfit.ts (IDs des Spielstands). Alles oder nichts. */
export function buyWares(ids: string[]): 'ok' | 'poor' | 'stars' {
  const p = active(), open = ids.filter(id => wareOf(id) && !p.wardrobeOwned.includes(id));
  if (open.some(id => (wareOf(id)!.stars ?? 0) > getTotalStars())) return 'stars';
  const price = open.reduce((sum, id) => sum + wareOf(id)!.price, 0);
  if (p.totalCoins < price) return 'poor';
  p.totalCoins -= price;
  p.wardrobeOwned.push(...open);
  scheduleWrite();
  return 'ok';
}
export function getGadget(): string | null { return active().gadget; }
export function setGadget(id: string | null): void {
  const p = active();
  if (id && !p.wardrobeOwned.includes('ding-' + id)) return;
  p.gadget = id;
  scheduleWrite();
}
export function getPet(): string | null { return active().pet; }
export function setPet(id: string | null): void {
  const p = active();
  if (id && !p.wardrobeOwned.includes('tier-' + id)) return;
  p.pet = id;
  scheduleWrite();
}

// ---- Settings ----
export function getSettings(): Settings {
  return { ...active().settings };
}

export function updateSettings(patch: Partial<Settings>) {
  const p = active();
  p.settings = sanitizeSettings({ ...p.settings, ...patch });
  scheduleWrite();
}

export function setMuted(muted: boolean) {
  updateSettings({ muted });
}

export function isMuted(): boolean {
  return active().settings.muted;
}

// Legacy single-volume API kept so external callers (tests, older code)
// keep compiling. Reads = average of music/sfx; writes = both at the
// same value so the user-visible behaviour mirrors the old single slider.
export function setVolume(v: number) {
  const value = Math.min(1, Math.max(0, v));
  updateSettings({ musicVolume: value, sfxVolume: value });
}

export function getVolume(): number {
  const s = active().settings;
  return (s.musicVolume + s.sfxVolume) / 2;
}

// ---- Stickers / Achievements ----
export function getStickers(): string[] {
  return [...active().stickers];
}

export function hasSticker(id: string): boolean {
  return active().stickers.includes(id);
}

// Returns true when the sticker was newly unlocked (caller can fire toast).
export function unlockSticker(id: string): boolean {
  const p = active();
  if (p.stickers.includes(id)) return false;
  p.stickers.push(id);
  scheduleWrite();
  return true;
}

// ---- Doppelsprung-Freischaltung (Paket 2) ----
export function isDoubleJumpUnlocked(): boolean {
  return active().doubleJumpUnlocked === true;
}

/** Schaltet den Doppelsprung dauerhaft frei. Gibt true zurück, wenn neu. */
export function unlockDoubleJump(): boolean {
  const p = active();
  if (p.doubleJumpUnlocked) return false;
  p.doubleJumpUnlocked = true;
  scheduleWrite();
  return true;
}

// ---- Sonder-Münzen + Sterne (Task #30) ----
export function getSpecialCoinsCollected(levelIndex: number): [boolean, boolean, boolean] {
  const v = active().specialCoinsCollected[String(levelIndex)];
  return v ? [v[0], v[1], v[2]] : [false, false, false];
}

/** Persistiert "Slot S in Level L wurde eingesammelt". Idempotent. */
export function markSpecialCoinCollected(levelIndex: number, slot: number): void {
  if (slot < 0 || slot > 2) return;
  const p = active();
  const key = String(levelIndex);
  const cur = p.specialCoinsCollected[key] || [false, false, false] as [boolean, boolean, boolean];
  if (cur[slot]) return;
  cur[slot] = true;
  p.specialCoinsCollected[key] = cur;
  scheduleWrite();
}

export function getLevelStars(levelIndex: number): number {
  return active().levelStars[String(levelIndex)] || 0;
}

/** Schreibt nur, wenn `stars` höher ist als der bisherige Bestwert. */
export function recordLevelStars(levelIndex: number, stars: number): void {
  if (stars <= 0) return;
  const clamped = Math.min(3, Math.max(0, Math.floor(stars)));
  const p = active();
  const key = String(levelIndex);
  const prev = p.levelStars[key] || 0;
  if (clamped > prev) {
    p.levelStars[key] = clamped;
    scheduleWrite();
  }
}

export function getConcert(n: number): { stars: number; best: number } { return active().concerts[n] ?? { stars: 0, best: 0 }; }
export function recordConcert(n: number, stars: number, share: number): void {
  const old = getConcert(n);
  active().concerts[n] = { stars: Math.max(old.stars, stars), best: Math.max(old.best, share) };
  scheduleWrite();
}
export function getFriends(): number[] { return active().friends; }
export function addFriend(world: number): boolean {
  if (active().friends.includes(world)) return false;
  active().friends.push(world);
  scheduleWrite();
  return true;
}

export function resetSave() {
  cache = freshSave();
  scheduleWrite();
}

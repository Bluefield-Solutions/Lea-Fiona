import './adventure.css';
import '../components/game/menu.css';
import { AdventureIcon } from '../components/game/AdventureIcon';
import React, { useEffect, useRef, useState, useCallback } from 'react';

// Build-Kennung, zur Bauzeit von Vite injiziert (define). Sichtbar im Titelbild.
declare const __BUILD_ID__: string;

import { GameEngine } from '../game/engine';
import { GameState } from '../game/constants';
import { LEVELS } from '../game/level';
import { gradeOf, grades } from '../game/grades';
import { GradePicker } from '../components/game/GradePicker';
import { HomeHint, keepStorage } from '../components/game/SaveKeeper';
import { audio } from '../game/audio';
import {
  getLevelStars,
  listProfiles, getActiveProfile, switchProfile, createProfile,
  deleteProfile, renameProfile,
  getSettings, updateSettings, type Settings, type Profile,
  getStickers, unlockSticker, getTotalCoins, getTotalStars, getGadget,
  safeLocalGet, safeLocalSet,
  getConcert, getFriends, addFriend,
} from '../game/storage';
import { getAchievement } from '../game/achievements';
import type { HudStats, LevelInfo, ModalKind } from '../components/game/types';
import { formatTime, isTouchDevice, vibrate } from '../components/game/ui-helpers';
import { HudButton, PrimaryButton, PadButton } from '../components/game/Buttons';
import { ModalOverlay } from '../components/game/ModalOverlay';
import { MathQuiz } from '../components/game/MathQuiz';
import { ProfilesPanel } from '../components/game/ProfilesPanel';
import { ThumbStick } from '../components/game/ThumbStick';
import { ControlChoice, SettingsPanel, SliderRow, ToggleRow } from '../components/game/SettingsPanel';
import jungleValley from '@assets/jungle-valley.webp';
import jungleLoot from '@assets/jungle-loot.webp';
import { AlbumPanel } from '../components/game/AlbumPanel';
import { Coin, HeroShop, Picture } from '../components/game/HeroShop';
import { Badge, Confetti, worldPicture } from '../components/game/Badge';
import { HeroPick, HeroSwitch } from '../components/game/HeroPick';
import { LevelEnd } from '../components/game/LevelEnd';
import { WorldMap } from '../components/game/WorldMap';
import { ConcertBar, ConcertEnd, JumpAnywhere } from '../components/game/ConcertUi';
import { friend } from '../game/friends';
import { TreeHouse } from '../components/game/TreeHouse';
import { CONCERTS } from '../game/concert';
import { DuoPanel, FunkelLayer } from '../components/game/Duo';
import { funkel } from '../game/helper';
import { usePadMenu } from '../components/game/usePadMenu';

// Height (CSS px) reserved at the bottom of the screen for the touch
// controls while playing, so they sit below the playfield, not on top of it.
const CONTROL_STRIP_H = 48;

type Character = 'fiona' | 'lea' | 'stephan' | 'vio';
const starNames: Record<Character,string> = {
  lea: 'Leistungsturnerin', fiona: 'Süßigkeiten-Queen', stephan: 'Big-Business-Boss', vio: 'Superköchin',
};

const jungleGuide = (character: Character) => [
  ['Smaragdstern', starNames[character] + ' – 8 Sekunden unbesiegbar. Renn durch Gegner und Kisten.'],
  ['Flügel', 'Springe in der Luft ein zweites Mal. Bleibt freigeschaltet.'],
  ['Superkraft', 'Q, Alt oder die Stern-Taste räumt Gegner ab. Du hast drei Einsätze.'],
  ['Herz', 'Du wirst größer und verträgst einen Treffer.'],
  ['Feuerblume', 'F wirft Feuerbälle und verbrennt die Ranke in der Grube.'],
  ['Magnet', 'Zieht 6 Sekunden lang nahe Münzen an.'],
  ['Umhang', 'Halte beim Fallen die Sprungtaste, um zu gleiten.'],
  ['Schild', 'Fängt einen Treffer ab.'],
  ['Rutschen', 'Laufe bergab und halte ↓. Mit Schwung räumst du Gegner und Kisten ab.'],
  ['Bodenstampfer', 'Springe und drücke in der Luft ↓. Die Steine mit den goldenen Pfeilen brechen auf.'],
  ['Weitsprung', 'Renn, halte ↓ und springe aus dem Rutschen: flach und besonders weit.'],
  ['Hochsprung', 'Springe sofort nach einem Bodenstampfer noch einmal: höher als sonst.'],
  ['Sprint', 'Halte beim Laufen Shift oder X. Mit vollem P-Balken springst du höher.'],
  ['Spurt', 'E oder » für einen kurzen Schub durch Gegner.'],
  ['Greifhaken', 'Halte G oder ↗ unter einem Block zum Schwingen. Lass zum Absprung los.'],
  ['Wasser', 'Lauf zum Ufer oder springe aus dem Becken.'],
];

function JungleIcon({ column }: {column: 0 | 1 | 2 | 3}) {
  return <span aria-hidden style={{
    display:'inline-block', width:18, height:18, verticalAlign:'middle',
    backgroundImage:`url(${jungleLoot})`, backgroundSize:'400% 400%',
    backgroundPosition:`${column * 100 / 3}% ${100 / 3}%`,
  }} />;
}

export default function GamePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // WebGL-Overlay-Canvas (Spike, Gate G2) — liegt deckungsgleich über dem
  // 2D-Canvas, sichtbar nur bei aktivem Post-Pass.
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [, forceTick] = useState(0);

  const [gameState, setGameState] = useState<GameState>(GameState.TITLE);
  // The hero cheers at the flag first, then the result card covers the scene.
  const [cheered, setCheered] = useState(false);
  useEffect(() => {
    setCheered(false);setShopped(false);
    if (gameState !== GameState.LEVEL_COMPLETE) return;
    keepStorage();
    const timer = setTimeout(() => setCheered(true), getFriends().length > 1 ? 3000 : 1400);
    return () => clearTimeout(timer);
  }, [gameState]);
  const [hud, setHud] = useState<HudStats>({ lives: 3, coins: 0, score: 0, time: 0, isPCharged: false, runChargePct: 0, specialCoins: [false, false, false], lastLevelStars: 0 });
  // Sofort korrekt initialisieren, damit im ersten Render keine höheren Level
  // fälschlich gesperrt erscheinen (sonst „einige Sekunden" bis klickbar, bis
  // der Mount-Effekt greift). DEV/unlockAllWorlds → alle frei.
  const [unlocked, setUnlocked] = useState<number>(() => {
    try { return getSettings().unlockAllWorlds ? LEVELS.length : 1; } catch { return 1; }
  });
  // War das Kind nach diesem Level schon im Laden?
  const [shopped, setShopped] = useState(false);
  // Zwei-Schritt-Startflow: erst Figur wählen, dann Level-Auswahl.
  const [charPicked, setCharPicked] = useState(false);
  // P2.3: Scroll-Hinweis im Level-Grid — true, wenn nach unten noch mehr Level
  // scrollbar sind (z. B. Handy quer, wo nur ~1 Reihe sichtbar ist).
  const levelGridRef = useRef<HTMLDivElement>(null);
  const [gridMore, setGridMore] = useState(false);
  const updateGridMore = useCallback(() => {
    const el = levelGridRef.current;
    if (!el) { setGridMore(false); return; }
    setGridMore(el.scrollHeight - el.scrollTop - el.clientHeight > 8);
  }, []);
  // Neu messen, sobald die Level-Auswahl sichtbar wird oder sich die Größe/der
  // Inhalt ändert (Drehen/Resize/Layout settelt async). ResizeObserver auf dem
  // Grid ist robust gegen spätes Layout (SVG/Fonts) — plus rAF + kurzer Timeout
  // als Sicherheitsnetz, falls der Observer noch nicht feuert.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const el = levelGridRef.current;
    const r = requestAnimationFrame(updateGridMore);
    const t = window.setTimeout(updateGridMore, 350);
    const t2 = window.setTimeout(updateGridMore, 800);
    window.addEventListener('resize', updateGridMore);
    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateGridMore);
      ro.observe(el);
    }
    return () => {
      cancelAnimationFrame(r); window.clearTimeout(t); window.clearTimeout(t2);
      window.removeEventListener('resize', updateGridMore);
      ro?.disconnect();
    };
  }, [charPicked, gameState, updateGridMore]);
  // Meilenstein-Belohnung: kleine Feier (Konfetti + Banner), wenn erstmalig
  // 5 / 10 / alle Welten geschafft sind. Bereits gefeierte Meilensteine werden
  // pro Profil im Speicher gemerkt, damit die Feier nur EINMAL erscheint.
  const MILESTONES = React.useMemo(() => Array.from(new Set([5, 10, LEVELS.length])).filter((m) => m > 0 && m <= LEVELS.length).sort((a, b) => a - b), []);
  const [celebrateMilestone, setCelebrateMilestone] = useState<number | null>(null);
  useEffect(() => {
    if (gameState !== GameState.TITLE || !charPicked) return;
    const done = LEVELS.reduce((n, _l, i) => n + (getLevelStars(i) > 0 ? 1 : 0), 0);
    let stored: number[] = [];
    try { stored = (safeLocalGet('lf_milestones_v1') || '').split(',').filter(Boolean).map(Number); } catch { /* egal */ }
    // Meilenstein-Sammel-Sticker (Tier 2): für JEDEN erreichten Meilenstein
    // den dauerhaften Album-Sticker sichern — auch rückwirkend für Stände, die
    // 5/10 schon vor diesem Update gefeiert haben (unlockSticker ist idempotent).
    let gained = false;
    for (const m of MILESTONES) {
      if (done < m) continue;
      const id = m >= LEVELS.length ? 'all_levels' : `milestone_${m}`;
      if (unlockSticker(id)) gained = true;
    }
    if (gained) setStickers(getStickers());

    const newly = MILESTONES.filter((m) => done >= m && !stored.includes(m));
    if (newly.length) {
      const top = Math.max(...newly);
      setCelebrateMilestone(top);
      try { safeLocalSet('lf_milestones_v1', Array.from(new Set([...stored, ...newly])).sort((a, b) => a - b).join(',')); } catch { /* egal */ }
      // Großes Finale (alle Welten) klingt voller & länger als 5/10.
      try { audio.playSfx(top >= LEVELS.length ? 'milestoneBig' : 'milestone'); } catch { /* Audio evtl. nicht bereit */ }
    }
  }, [gameState, charPicked, unlocked, MILESTONES]);
  // Feier nach kurzer Zeit automatisch ausblenden — das große Finale bleibt
  // etwas länger stehen als ein Zwischen-Meilenstein.
  useEffect(() => {
    if (celebrateMilestone == null) return;
    const dur = celebrateMilestone >= LEVELS.length ? 6200 : 4000;
    const t = window.setTimeout(() => setCelebrateMilestone(null), dur);
    return () => window.clearTimeout(t);
  }, [celebrateMilestone]);
  const [levelInfo, setLevelInfo] = useState<LevelInfo | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [character, setCharacterState] = useState<Character>(() => {
    const c = safeLocalGet('lf_character');
    return c === 'lea' || c === 'stephan' || c === 'vio' ? c : 'fiona';
  });
  const handleCharacterChange = (c: Character) => {
    setCharacterState(c);
    safeLocalSet('lf_character', c);
    engineRef.current?.setCharacter(c);
  };
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isPortrait, setIsPortrait] = useState<boolean>(false);
  // Nur echte Handys sperren wir im Hochformat (kürzere Kante < 480px).
  // Tablets im Hochformat sind gut spielbar und werden NICHT gesperrt.
  const [smallPhone, setSmallPhone] = useState<boolean>(false);

  // Profile/settings/album modal state.
  const [modal, setModal] = useState<ModalKind>(null);
  const [profiles, setProfiles] = useState<Profile[]>(() => listProfiles());
  const [activeProfile, setActiveProfile] = useState<Profile>(() => getActiveProfile());
  const [settings, setSettings] = useState<Settings>(() => getSettings());
  const [quickRequested, setShowQuickSettings] = useState(false);
  const showQuickSettings = gameState === GameState.TITLE && quickRequested;
  const touch = isTouchDevice();
  const padNote = usePadMenu();
  const uiBlocked = modal !== null || showQuickSettings || (touch && isPortrait && smallPhone);
  // Mathe-Modus: Quiz-Overlay nach Levelende + kurze Ergebnis-Meldung.
  const [showQuiz, setShowQuiz] = useState<boolean>(false);
  const [mathMsg, setMathMsg] = useState<string | null>(null);
  // Direktstart-Übung: reiner Mathe-Übungsmodus (Lea, Mal/Geteilt) vom Startbildschirm.
  const [mathPractice, setMathPractice] = useState<boolean>(false);
  // Debug-Overlay-Telemetrie (AP 0.3) — alle 80 ms aus der Engine gepollt.
  const [debugInfo, setDebugInfo] = useState<ReturnType<GameEngine['getDebugInfo']> | null>(null);
  const [stickers, setStickers] = useState<string[]>(() => getStickers());
  // Toast queue for achievement unlocks. We pop the head every ~3s so
  // multiple unlocks chain instead of overlapping.
  const [toasts, setToasts] = useState<{ id: string; key: number }[]>([]);

  // Level-Intro-Karte (Task #29): wird beim 'levelStart'-Event für
  // ~1.2s eingeblendet. `key` dient nur dazu, dass die CSS-Animation
  // bei aufeinanderfolgenden Intros (Restart) sauber neu startet.
  const [intro, setIntro] = useState<
    { index: number; name: string; lives: number; key: number } | null
  >(null);

  // Zeit-Bonus-Animation (Task #29): wir spiegeln die Engine-Felder
  // alle ~80ms in React, damit der Levelend-Overlay die abklingende
  // Restzeit live zeigt. Wird zu null, sobald wir den LEVEL_COMPLETE-
  // State verlassen.
  const [bonus, setBonus] = useState<{ initial: number; remaining: number } | null>(null);

  const refreshProfileState = useCallback(() => {
    setProfiles(listProfiles());
    setActiveProfile(getActiveProfile());
    setSettings(getSettings());
    setStickers(getStickers());
  }, []);

  // Double-tap-to-run state for the touch D-pad (persists across renders).
  const dpadRunRef = useRef<{ lastRelease: { left: number; right: number }; running: 'left' | 'right' | null }>(
    { lastRelease: { left: 0, right: 0 }, running: null },
  );

  const handleResize = useCallback(() => {
    if (engineRef.current && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      // Das Spielfeld füllt die volle Höhe; die Touch-Steuerung liegt als
      // Overlay (absolute, bottom:0) darüber — kein reservierter schwarzer
      // Streifen mehr unter dem Spielfeld.
      engineRef.current.resize(rect.width, rect.height);
    }
  }, []);

  // WebGL-Bloom (Gate G2) an-/ausschalten + Overlay-Sichtbarkeit. setPostEnabled
  // gibt zurück, ob WebGL2 tatsächlich verfügbar war.
  const applyPost = useCallback((on: boolean) => {
    const e = engineRef.current;
    const gl = glCanvasRef.current;
    if (!e) return;
    if (on && gl) e.attachPostCanvas(gl); // Lazy-Init beim ersten Einschalten.
    const active = e.setPostEnabled(on);
    if (gl) gl.style.display = active ? 'block' : 'none';
  }, []);

  // Re-apply sizing when entering/leaving PLAYING so the bottom control
  // strip is reserved (or released) and the canvas is re-anchored.
  useEffect(() => { handleResize(); }, [gameState, handleResize]);

  // Engine lifecycle.
  useEffect(() => {
    if (!canvasRef.current) return;

    const engine = new GameEngine(canvasRef.current);
    engineRef.current = engine;
    engine.start();
    // WebGL-Overlay nur initialisieren, wenn der Effekt eingeschaltet ist
    // (Lazy-Init → bei Default 'aus' bleibt die 2D-Pipeline völlig unberührt).
    handleResize();
    // P0 (Touch-Profil): WebGL-Bloom-Post-Pass auf Touch-Geräten (iPad) NICHT
    // automatisch einschalten — der Per-Frame-Full-Canvas-Upload ist dort der
    // teuerste Einzelposten. Auf dem Desktop bleibt der Default (an).
    if (getSettings().webglPost && !touch && glCanvasRef.current) {
      engine.attachPostCanvas(glCanvasRef.current);
      const active = engine.setPostEnabled(true);
      glCanvasRef.current.style.display = active ? 'block' : 'none';
    }

    // Test hook: expose engine on window so Playwright/headless E2E tests
    // can drive the engine deterministically (stop the rAF loop, set
    // input.keys directly, call testStep() to advance N frames, read
    // player/HUD state). Harmless in production: just an inert reference.
    (window as unknown as { __game?: GameEngine }).__game = engine;
    (window as unknown as { __audio?: typeof audio }).__audio = audio;
    (window as unknown as { __funkel?: typeof funkel }).__funkel = funkel;
    // Test hook: expose the storage getters E2E specs need to assert on
    // (settings/profile state) without re-implementing the validation
    // logic in the test. Harmless inert reference in production.
    (window as unknown as { __storage?: unknown }).__storage = {
      getSettings,
      updateSettings,     // E2E: Settings deterministisch umschalten (QA-Matrix)
      getStickers,
      getActiveProfile,
      getConcert, getFriends, addFriend, friend,
      listProfiles,
    };

    setGameState(engine.state);
    setUnlocked(engine.getUnlockedLevels());
    setHud(engine.getStats());
    setLevelInfo(engine.getCurrentLevelInfo());
    setMuted(engine.isAudioMuted());

    const offState = engine.on('state', () => {
      if (engine.state !== GameState.TITLE) setShowQuickSettings(false);
      setGameState(engine.state);
      setLevelInfo(engine.getCurrentLevelInfo());
      setHud(engine.getStats());
    });
    const offHud = engine.on('hud', () => {
      // 'hud' fires on lives/coins/score changes AND on mute changes (engine
      // routes keyboard 'M' through this event so the icon stays in sync).
      setHud(engine.getStats());
      setMuted(engine.isAudioMuted());
    });
    const offUnlock = engine.on('unlock', () => {
      setUnlocked(engine.getUnlockedLevels());
    });
    // Spielbarkeit (Task #29): Level-Intro-Karte einblenden, sobald
    // ein neues Level startet. Auto-Hide nach 1.2s; cleanup unten
    // räumt einen evtl. noch laufenden Timer ab.
    let introTimer: number | null = null;
    const offLevelStart = engine.on('levelStart', () => {
      if (engine.gig) { setIntro(null); setHud(engine.getStats()); return; }
      const info = engine.getCurrentLevelInfo();
      if (!info) return;
      setIntro({
        index: info.index,
        name: info.name,
        lives: engine.getStats().lives,
        key: Date.now(),
      });
      if (introTimer !== null) window.clearTimeout(introTimer);
      introTimer = window.setTimeout(() => setIntro(null), 1200);
    });
    // Achievement bus: each unlock pushes a toast keyed by Date.now() so
    // identical IDs (defensive) still render distinct entries. Sticker
    // list is also refreshed so the album shows the new badge.
    const offAch = engine.onAchievement((id) => {
      setToasts(prev => [...prev, { id, key: Date.now() + Math.random() }]);
      setStickers(getStickers());
    });

    handleResize();
    window.addEventListener('resize', handleResize);

    // Light HUD poll for time/score during PLAYING (engine doesn't emit per-frame).
    // Während LEVEL_COMPLETE pollen wir zusätzlich die Zeit-Bonus-Felder,
    // damit die Score-Animation flüssig in den Overlay schimmert. Wir
    // tracken den letzten gepushten Bonus-Status in einer lokalen
    // Variable (nicht im React-State!), damit die Closure nicht den
    // stale `bonus`-Wert vom Effect-Mount sieht und der "raus aus
    // LEVEL_COMPLETE → bonus=null"-Branch zuverlässig feuert.
    let lastBonusState: 'idle' | 'active' = 'idle';
    const pollId = window.setInterval(() => {
      const e = engineRef.current;
      if (!e) return;
      if (e.state === GameState.PLAYING) {
        setHud(e.getStats());
        // P0: getDebugInfo() nur pollen, wenn das Debug-Overlay tatsächlich an
        // ist — sonst löst es 6–12×/s unnötig einen Ganzbaum-Re-Render aus.
        if (getSettings().showDebug) setDebugInfo(e.getDebugInfo());
        if (lastBonusState === 'active') {
          setBonus(null);
          lastBonusState = 'idle';
        }
      } else if (e.state === GameState.LEVEL_COMPLETE) {
        setBonus({ initial: e.timeBonusInitial, remaining: e.timeBonusRemaining });
        setHud(e.getStats());
        lastBonusState = 'active';
      } else if (lastBonusState === 'active') {
        setBonus(null);
        lastBonusState = 'idle';
      }
    }, 150);   // P0: 80→150 ms — ~7×/s statt 12,5×/s HUD-Re-Renders

    return () => {
      offState();
      offHud();
      offUnlock();
      offAch();
      offLevelStart();
      if (introTimer !== null) window.clearTimeout(introTimer);
      engine.stop();
      window.removeEventListener('resize', handleResize);
      window.clearInterval(pollId);
      try { delete (window as unknown as { __game?: GameEngine }).__game; } catch { /* ignore */ }
    };
  }, [handleResize]);

  // Never let a hidden title panel suspend gameplay or hide the controls.
  React.useLayoutEffect(() => {
    engineRef.current?.setUiPaused(uiBlocked);
  }, [uiBlocked]);

  useEffect(() => {
    document.documentElement.classList.toggle('lf-reduce-motion', !!settings.reducedMotion);
  }, [settings.reducedMotion]);

  React.useLayoutEffect(() => {
    const clear = () => {
      engineRef.current?.input.resetAll();
      dpadRunRef.current.running = null;
      dpadRunRef.current.lastRelease = { left:-Infinity, right:-Infinity };
    };
    const restore = () => {
      clear();
      if (!document.hidden) handleResize();
    };
    clear();
    window.addEventListener('blur', clear);
    window.addEventListener('pagehide', clear);
    window.addEventListener('pageshow', restore);
    window.addEventListener('orientationchange', clear);
    document.addEventListener('visibilitychange', restore);
    return () => {
      window.removeEventListener('blur', clear);
      window.removeEventListener('pagehide', clear);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('orientationchange', clear);
      document.removeEventListener('visibilitychange', restore);
    };
  }, [gameState, uiBlocked, settings.touchControl, handleResize]);

  // Auto-dismiss the head toast after 3s. Chain via length-dep effect so
  // backed-up toasts each get their own 3s window.
  useEffect(() => {
    if (toasts.length === 0) return;
    const t = window.setTimeout(() => {
      setToasts(prev => prev.slice(1));
    }, 3000);
    return () => window.clearTimeout(t);
  }, [toasts]);

  // Vibration cues bound to engine HUD changes (life lost) and state transitions.
  const prevLivesRef = useRef<number>(hud.lives);
  useEffect(() => {
    if (hud.lives < prevLivesRef.current) vibrate(40);
    prevLivesRef.current = hud.lives;
  }, [hud.lives]);

  // --- Action handlers (also bind for touch via pointerdown) ---
  // Effektiver Freischalt-Stand: im Mathe-Modus die eigene, quiz-gesteuerte
  // Progression (settings.mathUnlocked), sonst die normale Kampagne.
  const effUnlocked = settings.mathMode ? settings.mathUnlocked : unlocked;
  const startLevel = (i: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (i >= effUnlocked) return;
    engine.startLevelByIndex(i);
    forceTick(n => n + 1);
  };
  const startConcert = (n: number) => { engineRef.current?.startConcert(n); forceTick(k => k + 1); };
  const togglePause = () => engineRef.current?.togglePause();
  // P2.2: Dezentes Klick-Feedback für Menü-Buttons. Nutzt den kurzen „select"-Ton
  // etwas tiefer & leiser (via Pitch) — respektiert Ton-Aus/SFX-Lautstärke von
  // selbst (playSfx läuft über sfxGain). Fehler ignorieren (Audio evtl. nicht bereit).
  const uiClick = () => { try { audio.playSfx('select', 0, 0.72); } catch { /* Audio noch nicht bereit */ } };
  const toggleMute = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const m = engine.toggleMute();
    setMuted(m);
  };
  const goTitle = () => engineRef.current?.returnToTitle();
  const restart = () => engineRef.current?.restartCurrentLevel();
  const nextLevel = () => engineRef.current?.continueToNextLevel();
  // Schwierigkeit der gewählten Figur. Fortschritt und Münzen bleiben unberührt.
  const grade = gradeOf(character);
  const setGrade = (n: number) => applySettingsPatch({ grades: { ...settings.grades, [character]: n } });
  // Mathe-Modus: Quiz nach dem Level bestanden → nächstes Level freischalten und
  // hineingehen. Durchfallen gibt es nicht.
  const onQuizPass = () => {
    const idx = engineRef.current?.currentLevelIndex ?? 0;
    const next = Math.min(LEVELS.length, idx + 2);
    applySettingsPatch({ mathUnlocked: Math.max(settings.mathUnlocked, next) });
    setShowQuiz(false);
    if (idx + 1 < LEVELS.length) nextLevel();
    else {
      // Letztes Level des Spiels geschafft → kurzer Extra-Tusch obendrauf.
      try { audio.playSfx('oneUp'); } catch { /* Audio evtl. nicht init – egal */ }
      setMathMsg('Fantastisch — du hast ALLE Level geschafft!'); goTitle();
    }
  };
  // Pause→Levelauswahl: same as Quit-to-Title for engine semantics, but
  // worded "Levelauswahl" so kids understand they go back to the picker.
  const goLevelSelect = () => engineRef.current?.returnToTitle();
  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        el.requestFullscreen?.().catch(() => { /* user-gesture / not allowed */ });
      } else {
        document.exitFullscreen?.().catch(() => { /* ignore */ });
      }
    } catch { /* ignore */ }
  }, []);

  // Track fullscreen + viewport orientation so we can show the rotate-device
  // overlay on touch portrait, and keep the fullscreen button icon in sync.
  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    const onOrient = () => {
      if (typeof window === 'undefined') return;
      setIsPortrait(window.innerHeight > window.innerWidth);
      setSmallPhone(Math.min(window.innerWidth, window.innerHeight) < 480);
    };
    onFs();
    onOrient();
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('resize', onOrient);
    window.addEventListener('orientationchange', onOrient);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('resize', onOrient);
      window.removeEventListener('orientationchange', onOrient);
    };
  }, []);

  // Modal Esc-to-close + body scroll lock not strictly needed (game is
  // already fixed full-screen) but Esc support matters for keyboard users.
  useEffect(() => {
    if (!modal && !showQuickSettings) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setShowQuickSettings(false);
        setModal(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [modal, showQuickSettings]);

  // --- Touch gamepad pointer handlers ---
  // We use pointer events so multitouch works (left+jump together).
  const bindHold = (setter: (v: boolean) => void) => ({ onActivate: setter });
  // Double-tap-to-run: tap a direction, then press it again within the
  // window and HOLD → sprint while held. Replaces the dedicated RUN button.
  const dpadRun = dpadRunRef.current;
  const DOUBLE_TAP_MS = 280;
  const handleDir = (dir: 'left' | 'right', v: boolean) => {
    const e = engineRef.current; if (!e) return;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (v) {
      const wasActive = dir === 'left' ? e.input.touchLeft : e.input.touchRight;
      if (dir === 'left') e.input.touchLeft = true; else e.input.touchRight = true;
      if (!wasActive) vibrate(10);
      // Second tap of the SAME direction within the window → start running.
      if (now - dpadRun.lastRelease[dir] < DOUBLE_TAP_MS) {
        dpadRun.running = dir;
        e.input.touchRun = true;
        vibrate(20);
      }
    } else {
      if (dir === 'left') e.input.touchLeft = false; else e.input.touchRight = false;
      dpadRun.lastRelease[dir] = now;
      // Releasing the running direction ends the sprint.
      if (dpadRun.running === dir) {
        dpadRun.running = null;
        e.input.touchRun = false;
      }
    }
  };
  const setLeft = (v: boolean) => handleDir('left', v);
  const setRight = (v: boolean) => handleDir('right', v);
  const setJump = (v: boolean, sprint = false) => {
    const e = engineRef.current; if (!e) return;
    e.input.setJumpButton(v, sprint);
    if (v) vibrate(15);
  };
  const setDown = (v: boolean) => { const e = engineRef.current; if (e) e.input.touchDown = v; };
  // Touch-Feuer: spiegelt die F-Taste auf Mobile. Just-pressed-Flag wird in
  // input.ts beim flachen Klick gesetzt, damit nur ein Feuerball pro Tap entsteht.
  const setFire = (v: boolean) => {
    const e = engineRef.current; if (!e) return;
    e.input.setAction('touchFire', v);
    if (v) vibrate(10);
  };

  // Touch-Superkraft: spiegelt die Q-Taste. Löst den Radschlag / Einbein-
  // Hüpfer aus, der alle Gegner auf dem Bildschirm besiegt.
  const setSuper = (v: boolean) => {
    const e = engineRef.current; if (!e) return;
    e.input.setAction('touchSuper', v);
    if (v) vibrate(18);
  };

  // Touch-Dash („Ship it!"): spiegelt die E-Taste. Kurzer Horizontal-Boost.
  const setDash = (v: boolean) => {
    const e = engineRef.current; if (!e) return;
    e.input.setAction('touchDash', v);
    if (v) vibrate(12);
  };

  // Touch-Greifhaken: spiegelt die G-Taste. Haken schräg-oben in Blickrichtung.
  const setGrapple = (v: boolean) => {
    const e = engineRef.current; if (!e) return;
    e.input.setAction('touchGrapple', v);
    if (v) vibrate(12);
  };

  // The shop has a tune of its own, except in the pause of a level.
  const inShop = modal === 'shop' && gameState !== GameState.PAUSED && gameState !== GameState.PLAYING;
  useEffect(() => {
    if (!inShop) return;
    audio.shopMusic(true);
    return () => { audio.shopMusic(false); if (engineRef.current?.state === GameState.TITLE) audio.startTitleMusic(); };
  }, [inShop]);
  // The display steps back while the hero is behind it.
  useEffect(() => {
    if (gameState !== GameState.PLAYING) return;
    const timer = setInterval(() => {
      const g = engineRef.current, bar = document.querySelector<HTMLElement>('[data-testid="hud-bar"]'), cv = canvasRef.current;
      if (!g?.player || !bar || !cv) return;
      const k = cv.clientWidth / g.camera.width, x = (g.player.x - g.camera.x) * k, y = (g.player.y - g.camera.y) * k;
      const box = bar.getBoundingClientRect(), base = cv.getBoundingClientRect();
      const under = y + base.top < box.bottom + 8 && x + base.left < box.right + 10;
      bar.style.opacity = under ? '.28' : '1';
    }, 120);
    return () => clearInterval(timer);
  }, [gameState]);
  const bagGadget = getGadget();
  const showHud = gameState === GameState.PLAYING || gameState === GameState.PAUSED;
  // Keyboard navigation for the 5×2 level-select grid.
  //
  // - Enter / Space starts the focused level (existing behavior).
  // - ArrowLeft / ArrowRight / ArrowUp / ArrowDown move focus between
  //   level cards (roving tabindex pattern). Up/Down move by one full
  //   row (5 columns), Left/Right by one column. Wrapping is clamped at
  //   the grid edges so focus never leaves the group.
  // - Home / End jump to the first / last card.
  //
  // Tab still moves focus into and out of the group naturally because
  // every card carries `tabIndex=0`. Disabled cards still receive focus
  // so kids can arrow over the locked levels and see what's coming.
  const onLevelKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      // Locked cards stay focusable (so kids can arrow-scan ahead) but
      // pressing Enter/Space on a locked card must NOT start the level.
      startLevel(i);
      return;
    }
    const cols = 1;
    const last = LEVELS.length - 1;
    let next = -1;
    switch (e.key) {
      case 'ArrowRight': next = Math.min(last, i + 1); break;
      case 'ArrowLeft':  next = Math.max(0, i - 1); break;
      case 'ArrowDown':  next = Math.min(last, i + cols); break;
      case 'ArrowUp':    next = Math.max(0, i - cols); break;
      case 'Home':       next = 0; break;
      case 'End':        next = last; break;
      default: return;
    }
    e.preventDefault();
    const target = e.currentTarget.parentElement?.querySelector<HTMLButtonElement>(
      `[data-testid="button-level-${next}"]`,
    );
    target?.focus();
  };

  // Wendet einen Settings-Patch an und schiebt die Änderung sofort in
  // Audio/Engine/Canvas. Von Quick-Settings (Startseite) und dem
  // Settings-Modal gemeinsam genutzt.
  const applySettingsPatch = (patch: Partial<Settings>) => {
    updateSettings(patch);
    setSettings(getSettings());
    audio.applyVolume();
    if (patch.quality !== undefined) handleResize();
    if (patch.webglPost !== undefined) applyPost(patch.webglPost);
    if (patch.unlockAllWorlds !== undefined) {
      setUnlocked(engineRef.current?.getUnlockedLevels() ?? 1);
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid="game-container"
      data-duo={settings.duo}
      style={{
        width: '100vw',
        height: '100dvh',
        minHeight: '100dvh',
        display: 'flex',
        alignItems: (touch && gameState === GameState.PLAYING) ? 'flex-start' : 'center',
        justifyContent: 'center',
        backgroundColor: '#000',
        overflow: 'hidden',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        position: 'fixed',
        top: 0,
        left: 0,
        
      }}
    >
      {debugInfo && settings.showDebug && gameState === GameState.PLAYING && (() => {
        const col = debugInfo.fps >= 55 ? '#7cf29b' : debugInfo.fps >= 45 ? '#ffd67b' : '#ff7676';
        return (
          <div
            data-testid="debug-overlay"
            style={{
              position: 'absolute', top: 56, right: 12, zIndex: 40,
              padding: '6px 12px 7px', borderRadius: 12,
              background: 'rgba(0,0,0,0.62)', border: `2px solid ${col}`,
              boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
              fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
              pointerEvents: 'none', textAlign: 'right',
            }}
          >
            <div style={{ fontSize: 26, fontWeight: 900, lineHeight: 1, color: col }}>
              {debugInfo.fps}<span style={{ fontSize: 12, fontWeight: 700, marginLeft: 4 }}>FPS</span>
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.85)', marginTop: 3, whiteSpace: 'nowrap' }}>
              {debugInfo.frameMs} ms · {debugInfo.auto ? 'auto·' : ''}{debugInfo.quality}{debugInfo.lowFx ? ' ⚠' : ''}
            </div>
          </div>
        );
      })()}
      {/* Global focus-ring style for keyboard users. Pointer interactions
          stay clean; only :focus-visible (keyboard) shows the gold outline. */}
      <style>{`
        button:focus-visible, [role="button"]:focus-visible, input:focus-visible {
          outline: 3px solid #ffd54a !important;
          outline-offset: 2px !important;
          box-shadow: 0 0 0 2px rgba(0,0,0,0.6) !important;
        }
        [data-testid^="button-level-"]:not([aria-disabled="true"]) {
          transition: transform 140ms cubic-bezier(.2,.8,.2,1), box-shadow 200ms ease-out, border-color 200ms ease-out;
        }
        [data-testid^="button-level-"]:not([aria-disabled="true"]):hover {
          transform: translateY(-5px) scale(1.04);
        }
        [data-testid^="button-level-"]:not([aria-disabled="true"]):active {
          transform: translateY(-1px) scale(0.99);
        }
        /* ── Startscreen-Animationen ──────────────────────────────── */
        .lf-adventure .lf-title {
          font-family:'Arial Rounded MT Bold','Segoe UI',sans-serif;
          font-weight:1000; letter-spacing:-.05em; line-height:1.04;
          font-size:clamp(30px,min(10vw,11vh),92px) !important;
          color:#ffdf72;text-shadow:0 .055em #b45914,0 .11em #322617,0 .14em .2em #053932;
          transform:rotate(-2deg); margin:0 0 .16em;
        }
        .lf-adventure header {z-index:1; text-align:center;margin-top:3vh;pointer-events:none}
        .lf-adventure header div {color:#fffce6;text-transform:uppercase;letter-spacing:.18em;
          font-size:clamp(11px,3vh,24px);font-weight:900;text-shadow:0 2px 5px #002323}
        .lf-adventure [data-testid="button-math-practice"] { margin-top:1.7vh !important; }
        @media (max-height:420px) {
          .lf-adventure header {margin-top:0;}
        }
        .lf-jungle-pad button[data-pressed="false"] {
          background:linear-gradient(#124538dd,#072c30ee) !important;
          border-color:#fff8cfaa !important;
          box-shadow:inset 0 2px 3px #ffffff42,0 3px 4px #071f3480 !important;
        }
        .lf-jungle-pad [data-testid="button-touch-jump"][data-pressed="false"] {
          background:linear-gradient(#ffce53,#ea7a18) !important;
          color:#422509 !important;
        }
        @media (max-width: 980px) {
          [data-testid="gamepad-right-cluster"], [data-testid="gamepad-left-cluster"] { gap:5px !important; }
          [data-testid^="gamepad-"] button { width:min(8.7vw,65px) !important; height:min(8.7vw,65px) !important; }
          [data-testid="gamepad-right-cluster"] [data-testid="button-touch-jump"] { width:min(11vw,82px) !important; height:min(11vw,82px) !important; }
        }
        @media (max-width: 980px) {
          [data-testid="hud-bar"] { gap:8px !important; padding:6px 8px !important; }
          .lf-actions { gap:4px !important; }
        }
        @media (max-width: 750px) {
          [data-testid="hud-bar"] { gap:6px !important; }
          .lf-actions button { width:44px !important; height:44px !important; }
        }
        @media (max-width: 650px) {
                  .lf-actions { flex-wrap:wrap; justify-content:flex-end; max-width:51vw; }
        }
        @keyframes lf-panel-slide {
          0%   { transform: translateY(12px); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }
        /* P2.3: sanft auf-und-ab hüpfender „mehr Level ↓"-Pfeil. */
        /* Meilenstein-Feier: Banner „poppt" auf, Konfetti fällt herab. */
        @keyframes lf-celebrate-pop {
          0% { transform: scale(0.6); opacity: 0; }
          55% { transform: scale(1.06); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes lf-confetti-fall {
          0% { transform: translateY(-40px) rotate(0deg); opacity: 0; }
          12% { opacity: 1; }
          100% { transform: translateY(88vh) rotate(var(--lf-cspin, 360deg)); opacity: 0; }
        }
        .lf-confetti { position: absolute; top: 0; animation: lf-confetti-fall linear forwards; will-change: transform, opacity; }
        @media (prefers-reduced-motion: reduce) {
          .lf-confetti { display: none; }
        }
        /* Laufende Figuren am unteren Rand. Frame-Wechsel via steps() +
           Bewegung quer über den Bildschirm. */
        @media (prefers-reduced-motion: reduce) {
           .lf-title{ animation: none !important; }
        }
        /* Querformat auf niedrigen Geräten (z.B. iPhone quer): kompakteres
           Layout, damit Titel, Button und Levelraster ohne Abschneiden in die
           geringe Höhe passen und sauber von oben ausgerichtet sind. */
        @media (orientation: landscape) and (max-height: 560px) {
          .lf-title-overlay { justify-content: flex-start !important; padding: 6px 14px 10px !important; gap: 4px; }
          .lf-title { font-size: clamp(20px, 5vh, 32px) !important; }
        }
        /* Keep hands, camera cutouts and the home indicator clear of actions. */
        [data-testid="game-container"] {
          --lf-left:max(10px,env(safe-area-inset-left,0px));
          --lf-right:max(10px,env(safe-area-inset-right,0px));
          --lf-bottom:max(6px,env(safe-area-inset-bottom,0px));
          --lf-top:max(6px,env(safe-area-inset-top,0px));
        }
        [data-testid="gamepad-left-cluster"], [data-testid="gamepad-right-cluster"] {
          bottom:var(--lf-bottom) !important;
        }
        [data-testid="gamepad-left-cluster"], [data-testid="hud-bar"] {left:var(--lf-left) !important}
        [data-testid="gamepad-right-cluster"], .lf-actions, .lf-fire {right:var(--lf-right) !important}
        .lf-actions,[data-testid="hud-bar"] {top:var(--lf-top) !important}
        [data-testid="hud-bar"]>span {white-space:nowrap}
        .lf-fire {bottom:calc(var(--lf-bottom) + 99px) !important}
        .lf-fire button {background:linear-gradient(#ff8934,#ac2b16) !important}
        .lf-pause-shortcuts {display:none}
        @media (orientation:landscape) and (max-height:560px) {
          [role="dialog"]>div {touch-action:pan-y;overscroll-behavior:contain}
          [data-testid="pause-overlay"]>div {padding:8px 18px!important;max-height:calc(100dvh - var(--lf-top) - var(--lf-bottom))!important}
          [data-testid="pause-overlay"] h2 {margin-bottom:4px!important;font-size:17px!important}
          [data-testid="pause-overlay"] details {margin:2px auto!important}
          .lf-pause-tools {display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
          .lf-pause-tools button {margin:0!important;min-width:0!important;padding:6px!important;min-height:40px}
          .lf-pause-shortcuts {display:flex;justify-content:center;gap:12px;margin-top:4px}
          .lf-pause-shortcuts button {width:44px!important;height:44px!important}
          [data-testid="pause-overlay"] summary {padding:5px 0!important}
          .lf-title-overlay {padding: var(--lf-top) var(--lf-right) var(--lf-bottom) var(--lf-left) !important}
          .lf-actions button {width:42px!important;height:42px!important}
          .lf-actions.is-playing button:nth-child(-n+3){display:none!important}
          [data-testid="hud-bar"] {max-width:calc(100vw - var(--lf-left) - var(--lf-right) - 190px)!important;
            align-items:center;font-size:16px!important;gap:4px 10px!important}
          [data-testid="gamepad-right-cluster"],[data-testid="gamepad-left-cluster"] {gap:5px!important}
          [data-testid^="gamepad-"] button,.lf-fire button {
            width:var(--pad)!important;height:var(--pad)!important;font-size:18px!important;
            flex-shrink:0
          }
          [data-testid="game-container"] {--pad:clamp(44px,min(8.5vw,16.3dvh),66px)}
          [data-testid="gamepad-right-cluster"] [data-testid="button-touch-jump"] {
            width:calc(var(--pad)*1.23)!important;height:calc(var(--pad)*1.23)!important;
            font-size:26px!important
          }
          [data-testid="button-touch-super"] {position:absolute;bottom:calc(var(--pad)*1.32);right:calc(var(--pad)*1.18)}
          .lf-fire {bottom:calc(var(--lf-bottom) + var(--pad)*1.32)!important}
          .lf-build {font-size:8px!important;bottom:2px!important;right:var(--lf-right)!important}
          .lf-title-overlay:not(.lf-adventure) .lf-build {display:none}
          .lf-adventure [data-testid="button-math-practice"] {margin:1vh 0 8px!important}
        }
        @media (orientation:landscape) and (max-width:650px){
          .lf-actions.is-playing {max-width:none!important}
          .lf-actions.is-playing [data-testid="button-fullscreen"] {display:none!important}
          [data-testid="hud-bar"] {font-size:15px!important;max-width:calc(100vw - var(--lf-left) - var(--lf-right) - 150px)!important}
          [data-testid="hud-bar"] [data-testid="text-pmeter"] {display:none!important}
          .lf-build {max-width:25vw;text-overflow:ellipsis;overflow:hidden;white-space:nowrap}
        }
      `}</style>

      <div style={{ position: 'relative', display: 'block' }}>
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          aria-label="Spielfeld"
          style={{ imageRendering: 'auto', display: 'block' }}
        />
        {/* WebGL-Bloom-Overlay (Gate G2). Deckungsgleich, display per JS
            umgeschaltet; verschluckt keine Pointer-Events. */}
        <canvas
          ref={glCanvasRef}
          data-testid="game-canvas-gl"
          aria-hidden="true"
          style={{ position: 'absolute', top: 0, left: 0, imageRendering: 'auto', display: 'none', pointerEvents: 'none' }}
        />
      </div>

      {/* Top-right HUD button cluster — NUR im Spiel/Ende, NICHT im Titel/Level-
          Auswahl. Dort gibt es die eigene Kopfleiste (Profil-Pille + Quick-
          Settings), sonst überlappen sich die beiden Leisten. */}
      {gameState !== GameState.TITLE && gameState !== GameState.LEVEL_COMPLETE && (
      <div
        style={{
          position: 'absolute',
          top: 10,
          right: 10,
          display: 'flex',
          gap: 8,
          zIndex: 30,
        }}
        role="group"
        className={gameState===GameState.PLAYING ? "lf-actions is-playing" : "lf-actions"}
        aria-label="Schnellaktionen"
      >
        <HudButton
          testId="button-profile"
          onClick={() => { refreshProfileState(); setModal('profiles'); }}
          title={`Profil: ${activeProfile.name}`}
          ariaLabel={`Profil wechseln (aktuell: ${activeProfile.name})`}
        >
          <AdventureIcon name="profile"/>
        </HudButton>
        <HudButton
          testId="button-album"
          onClick={() => { audio.playSfx('albumOpen'); refreshProfileState(); setModal('album'); }}
          title="Sticker-Album"
          ariaLabel="Sticker-Album öffnen"
        >
          <AdventureIcon name="album"/>
        </HudButton>
        <HudButton
          testId="button-shop"
          onClick={() => { audio.playSfx('albumOpen'); refreshProfileState(); setModal('shop'); }}
          title="Laden"
          ariaLabel="Laden öffnen"
        >
          <AdventureIcon name="bag"/>
        </HudButton>
        <HudButton
          testId="button-settings"
          onClick={() => { refreshProfileState(); setModal('settings'); }}
          title="Einstellungen"
          ariaLabel="Einstellungen öffnen"
        >
          <AdventureIcon name="settings"/>
        </HudButton>
        <HudButton testId="button-mute" onClick={toggleMute} title={muted ? 'Ton an' : 'Ton aus'} ariaLabel={muted ? 'Ton einschalten' : 'Ton ausschalten'}>
          <AdventureIcon name={muted?'muted':'volume'}/>
        </HudButton>
        <HudButton testId="button-fullscreen" onClick={toggleFullscreen} title={isFullscreen ? 'Vollbild verlassen' : 'Vollbild'} ariaLabel={isFullscreen ? 'Vollbild verlassen' : 'Vollbild aktivieren'}>
          <AdventureIcon name={isFullscreen?'shrink':'expand'}/>
        </HudButton>
        {showHud && (
          <HudButton testId="button-pause" onClick={togglePause} title="Pause" ariaLabel={gameState === GameState.PAUSED ? 'Spiel fortsetzen' : 'Spiel pausieren'}>
            <AdventureIcon name={gameState===GameState.PAUSED?'play':'pause'}/>
          </HudButton>
        )}
      </div>
      )}

      {/* Portrait-rotation hint: only on touch devices in portrait orientation.
          Pointer-events stay enabled so the user can dismiss / interact. */}
      {touch && isPortrait && smallPhone && (
        <div
          data-testid="portrait-overlay"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(0,0,0,0.92)',
            color: '#fff',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            textAlign: 'center',
            padding: '20px',
          }}
        >
          <svg viewBox="0 0 100 70" width="130" aria-hidden="true" fill="none" stroke="#ffe27a" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
            <rect x="8" y="8" width="28" height="50" rx="6" opacity=".5"/><path d="M44 20q22-2 26 14m-8-5 8 6 5-9"/><rect x="42" y="40" width="50" height="26" rx="6"/></svg>
          <div style={{ fontSize: 24, fontWeight: 800, margin: '14px 0 6px' }}>Bitte drehen</div>
          <div style={{ fontSize: 17, maxWidth: 320 }}>
            Lea und Fiona spielen sich im Querformat am besten.
          </div>
        </div>
      )}

      {/* Title overlay: clickable level grid. */}
      {gameState === GameState.TITLE && (
        <div
          data-testid="title-overlay"
          className={charPicked ? "lf-title-overlay" : "lf-title-overlay lf-adventure"}
          // P2.2: Ein dezentes Klick-Feedback für ALLE Menü-Buttons im Titel-
          // /Levelauswahl-Overlay — zentral in der Capture-Phase, damit kein
          // Button einzeln verkabelt werden muss. Level-Karten sind ausgenommen
          // (die haben ihren eigenen Start-Sound), damit sich nichts überlagert.
          onClickCapture={(e) => {
            const btn = (e.target as HTMLElement)?.closest?.('button');
            if (!btn) return;
            const tid = btn.getAttribute('data-testid') || '';
            if (tid.startsWith('button-level-')) return;
            uiClick();
          }}
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 'clamp(6px, 1.5vh, 12px) 16px clamp(12px, 3vh, 24px)',
            pointerEvents: 'none',
            zIndex: 20,
            
            background: !charPicked ? `linear-gradient(180deg,rgba(0,37,48,.65),rgba(4,52,48,.25) 47%,rgba(0,29,39,.7)), url(${jungleValley}) center / cover` : 'radial-gradient(80% 55% at 50% 24%, rgba(130,160,255,0.10) 0%, rgba(130,160,255,0) 60%), radial-gradient(120% 90% at 50% 6%, rgba(12,9,40,0.04) 0%, rgba(10,8,34,0.22) 55%, rgba(7,5,26,0.30) 100%), radial-gradient(150% 120% at 50% 42%, rgba(0,0,0,0) 58%, rgba(6,4,20,0.26) 100%)',
          }}
        >
          {/* P4: Meilenstein-Feier — Konfetti + Banner, wenn erstmals 5/10/alle
              Welten geschafft sind. Rein visuell, blendet sich selbst aus. */}
          {celebrateMilestone != null && (() => {
            // Großes Finale (alle Welten) fällt spürbar größer aus als ein
            // Zwischen-Meilenstein: mehr Konfetti, größeres Banner, goldener Rahmen.
            const isFinal = celebrateMilestone >= LEVELS.length;
            // Barrierefreiheit (E3): „Bewegung reduzieren" → kein Konfetti-Regen
            // (das Banner bleibt, damit der Meilenstein trotzdem gefeiert wird).
            const pieces = settings.reducedMotion ? 0 : (isFinal ? 60 : 26);
            return (
            <div data-testid="milestone-celebration" data-final={isFinal ? 'true' : 'false'} aria-live="polite" style={{
              position: 'absolute', inset: 0, zIndex: 60, pointerEvents: 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
            }}>
              <Confetti n={pieces}/>
              <div style={{
                animation: `lf-celebrate-pop ${isFinal ? 520 : 420}ms cubic-bezier(.2,.9,.3,1.2) both`,
                textAlign: 'center', padding: isFinal ? '26px 40px' : '18px 26px', borderRadius: isFinal ? 26 : 22,
                background: isFinal
                  ? 'linear-gradient(160deg, rgba(58,40,96,0.96), rgba(26,18,52,0.96))'
                  : 'linear-gradient(160deg, rgba(40,28,72,0.94), rgba(20,14,40,0.94))',
                border: isFinal ? '2px solid rgba(255,214,120,0.85)' : '1px solid rgba(255,214,120,0.5)',
                boxShadow: isFinal
                  ? '0 26px 80px rgba(0,0,0,0.6), 0 0 46px rgba(255,205,90,0.55)'
                  : '0 20px 60px rgba(0,0,0,0.55), 0 0 26px rgba(255,200,90,0.35)',
                color: '#fff',
              }}>
                <Badge id={isFinal ? 'super_collector' : 'milestone_5'} size={isFinal ? 84 : 64}/>
                <div style={{
                  fontSize: isFinal ? 26 : 20, fontWeight: 900, letterSpacing: '0.01em',
                  ...(isFinal ? { background: 'linear-gradient(90deg,#ffe27a,#ff9f5a,#ff77b0)', WebkitBackgroundClip: 'text', backgroundClip: 'text', WebkitTextFillColor: 'transparent', color: 'transparent' } : {}),
                }}>
                  {isFinal ? `Alle ${LEVELS.length} Welten geschafft!` : `${celebrateMilestone} Welten geschafft!`}
                </div>
                <div style={{ marginTop: isFinal ? 6 : 4, fontSize: 16, fontWeight: 600, color: '#ffe6a6' }}>
                  {isFinal ? 'Du hast das ganze Abenteuerland gemeistert!' : 'Weiter so — das nächste Ziel wartet!'}
                </div>
              </div>
            </div>
            );
          })()}
          {/* Sichtbarer Build-/Versions-Stempel (Bauzeit) — unten rechts, dezent.
              So ist auf einen Blick prüfbar, ob die neueste Version live ist. */}
          <div className="lf-build" style={{
            position: 'absolute', right: 8, bottom: 6, zIndex: 30, pointerEvents: 'none',
            fontSize: 10, fontWeight: 600, letterSpacing: '0.02em',
            color: 'rgba(255,255,255,0.42)', fontFamily: 'ui-monospace, Menlo, monospace',
            textShadow: '0 1px 2px rgba(0,0,0,0.5)',
          }}>
            {LEVELS.length} Welten · {typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev'}
          </div>
          {/* Kopfzeile: Profil, Sterne, Laden, Album, Einstellungen. */}
          <div className="lm-top">
            <button type="button" className="lm-pill" data-testid="button-profile-pill"
              onClick={() => { refreshProfileState(); setModal('profiles'); }} aria-label={`Profil wechseln, aktuell ${activeProfile.name}`}>
              <AdventureIcon name="profile"/>{activeProfile.name}
            </button>
            <span className="lm-gap"/>
            {charPicked && <h2>Wohin geht die Reise?</h2>}
            <span className="lm-gap"/>
            <span className="lm-pill" data-testid="title-stars" aria-label={`${getTotalStars()} von ${LEVELS.length * 3} Sternen`}><AdventureIcon name="score"/>{getTotalStars()}</span>
            <button type="button" className="lm-pill is-shop" data-testid="title-shop" onClick={() => { refreshProfileState(); setModal('shop'); }}
              aria-label={`Laden, du hast ${getTotalCoins()} Münzen`}><AdventureIcon name="bag"/><span className="lm-hide">Laden</span><Coin/>{getTotalCoins()}</button>
            <button type="button" className="lm-pill" data-testid="title-album" aria-label="Sticker-Album" onClick={() => { refreshProfileState(); setModal('album'); }}><AdventureIcon name="album"/></button>
            <button type="button" className="lm-pill" data-testid="button-quick-settings" aria-label="Schnell-Einstellungen" aria-expanded={showQuickSettings}
              onClick={() => setShowQuickSettings((v) => !v)}><AdventureIcon name="settings"/></button>
          </div>

          {/* Quick-Settings-Panel (ausklappbar, gemerkt). */}
          {showQuickSettings && (
            <div
              data-testid="quick-settings-panel"
              style={{
                position: 'absolute', top: 'clamp(58px, 9vh, 80px)', right: 'clamp(16px, 4vw, 40px)',
                width: 'min(88vw, 380px)', zIndex: 30, pointerEvents: 'auto',
                maxHeight: 'calc(100% - clamp(58px, 9vh, 80px) - var(--lf-bottom) - 6px)',
                overflowY: 'auto', touchAction: 'pan-y', overscrollBehavior: 'contain',
                padding: 16, borderRadius: 18,
                background: 'linear-gradient(150deg,rgba(26,59,80,.97),rgba(12,21,45,.96))',
                backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)',
                border: '1px solid rgba(255,255,255,0.16)',
                boxShadow: '0 18px 48px rgba(0,0,0,0.5)',
                color: '#fff', animation: 'lf-panel-slide 200ms ease-out',
                display: 'flex', flexDirection: 'column', gap: 6,
              }}
            >
              <ControlChoice quick settings={settings} onChange={applySettingsPatch} />
              <HeroSwitch value={character} onChange={handleCharacterChange} />
              <ToggleRow testId="quick-sound" label="Ton" checked={!settings.muted} onChange={(on) => applySettingsPatch({ muted: !on })} />
              <SliderRow testId="quick-music" label="Musik" value={settings.musicVolume} onChange={(v) => applySettingsPatch({ musicVolume: v })} />
              <SliderRow testId="quick-sfx" label="Effekte" value={settings.sfxVolume} onChange={(v) => applySettingsPatch({ sfxVolume: v })} />
              <ToggleRow testId="quick-shake" label="Wackeln" checked={settings.screenShake} onChange={(on) => applySettingsPatch({ screenShake: on })} />
              <ToggleRow testId="quick-calm" label="Bewegung reduzieren" checked={settings.reducedMotion} onChange={(on) => applySettingsPatch({ reducedMotion: on })} />
              <ToggleRow testId="quick-ghost" label="Bestzeit-Geist" checked={settings.showGhost} onChange={(on) => applySettingsPatch({ showGhost: on })} />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                <button type="button" className="lf-small" data-testid="quick-album" onClick={() => { audio.playSfx('albumOpen'); refreshProfileState(); setModal('album'); setShowQuickSettings(false); }}><AdventureIcon name="album"/>Album</button>
                <button type="button" className="lf-small" data-testid="quick-shop" onClick={() => { audio.playSfx('albumOpen'); refreshProfileState(); setModal('shop'); setShowQuickSettings(false); }}><AdventureIcon name="bag"/>Laden</button>
                <button type="button" className="lf-small" data-tone="calm" data-testid="quick-settings-full" onClick={() => { refreshProfileState(); setModal('settings'); setShowQuickSettings(false); }}><AdventureIcon name="settings"/>Mehr</button>
                <button type="button" className="lf-small" data-tone="calm" data-testid="quick-fullscreen" onClick={toggleFullscreen} aria-label={isFullscreen ? 'Vollbild verlassen' : 'Vollbild'}><AdventureIcon name={isFullscreen ? 'shrink' : 'expand'}/></button>
              </div>
              <button type="button" className="lf-small" onClick={() => setShowQuickSettings(false)}>Schließen</button>
            </div>
          )}

          {!charPicked && (
            <header>
              <h1 className="lf-title">Lea &amp; Fiona</h1>
              <div>im Abenteuerland</div>
            </header>
          )}

          {/* Weiter-Button entfernt — Levelauswahl direkt über das Raster. */}

          {!charPicked ? (<>
            <HeroPick still={settings.reducedMotion} onPick={(c) => { handleCharacterChange(c); setShowQuickSettings(false); setCharPicked(true); }} />
            <div className="lm-foot" style={{ justifyContent: 'center', marginTop: 10 }}>
              <button type="button" data-testid="button-math-practice" aria-label="Mathe üben mit Lea (Mal und Geteilt)"
                onClick={() => { try { audio.playSfx('albumOpen'); } catch { /* egal */ } setMathPractice(true); }}><AdventureIcon name="sum"/>Mathe üben</button>
              <button type="button" data-testid="button-duo" aria-label={`Zu zweit spielen: ${settings.duo ? 'an' : 'aus'}`} data-on={settings.duo} onClick={() => setModal('duo')}><AdventureIcon name="duo"/>Zu zweit</button>
            </div>
            <HomeHint/>
          </>) : (<>
            <WorldMap key={activeProfile.id + effUnlocked + modal} hero={character} unlocked={effUnlocked} still={settings.reducedMotion} onStart={startLevel} onConcert={startConcert} onKey={onLevelKey} />
            <div className="lm-foot">
              <button type="button" data-testid="button-change-hero" onClick={() => setCharPicked(false)}><AdventureIcon name="left"/>Figur wechseln</button>
              <button type="button" data-testid="button-grade" aria-label={`Schwierigkeit: ${grades[grade].label}. Ändern`} onClick={() => setModal('grade')}><AdventureIcon name="flame"/>{grades[grade].label}</button>
              <button type="button" data-testid="button-treehouse" onClick={() => { audio.playSfx('albumOpen'); setModal('treehouse'); }}><AdventureIcon name="house"/>Baumhaus<b className="lm-count">{getFriends().length}</b></button>
              <span className="lm-gap"/>
              {!settings.mathMode && <div role="radiogroup" aria-label="Spielmodus">
                {([['all', 'Alle Welten'], ['campaign', 'Reise']] as const).map(([mode, label]) => <button key={mode} type="button" role="radio" data-testid={`mode-${mode}`}
                  aria-checked={(mode === 'all') === settings.unlockAllWorlds} onClick={() => applySettingsPatch({ unlockAllWorlds: mode === 'all' })}>{label}</button>)}
              </div>}
              <button type="button" role="switch" aria-checked={settings.mathMode} data-testid="toggle-math-mode" aria-label={`Mathe-Modus ${settings.mathMode ? 'an' : 'aus'}`}
                title="Mathe-Modus: Nach jeder Welt öffnen Rechenaufgaben die nächste"
                onClick={() => applySettingsPatch({ mathMode: !settings.mathMode })}><i/>Mathe-Modus</button>
            </div>
          </>)}
        </div>
      )}

      {/* HUD bar (top-left) during PLAYING/PAUSED. */}
      {showHud && (
        <div
          data-testid="hud-bar"
          role="group"
          aria-label="Spielstatus"
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            display: 'flex',
            gap: 14,
            padding: '6px 12px',
            background: 'rgba(0,0,0,0.55)',
            color: '#fff',
            borderRadius: 8,
            fontSize: 17,
            zIndex: 30,
            pointerEvents: 'none',
          }}
        >
          {!!hud.starSeconds && (
            <span data-testid="star-time" style={{
              position:'absolute', left:0, top:'calc(100% + 6px)', background:'#073e3bf2', border:'2px solid #ffc447',
              borderRadius:18, padding:'5px 12px', fontWeight:800, color:'#fff3ae', whiteSpace:'nowrap',
            }}>{starNames[character]} · {hud.starSeconds} s</span>
          )}
          {hud.concert ? <ConcertBar show={hud.concert}/> : <>
          <span data-testid="text-lives" aria-label={`Leben: ${hud.lives}`}><JungleIcon column={3}/> {hud.lives}</span>
          <span data-testid="text-coins" aria-label={`Münzen: ${hud.coins}`}><JungleIcon column={1}/> {hud.coins}</span>
          {(() => {
            const sc = hud.specialCoins ?? [false, false, false];
            return <span data-testid="text-special-coins" className="lh-gems" aria-label={`Große Münzen: ${sc.filter(Boolean).length} von 3`}>
              {sc.map((on, i) => <i key={i} data-on={on}/>)}</span>;
          })()}
          <span data-testid="text-time" aria-label={`Zeit: ${formatTime(hud.time)}`}><AdventureIcon name="clock"/> {formatTime(hud.time)}</span>
          <span data-testid="text-score" className="lh-wide" aria-label={`Punkte: ${hud.score}`}><AdventureIcon name="score"/> {hud.score}</span>
          {bagGadget && <span className="lh-gadget" aria-label="Gadget"><Picture name={'ding-' + bagGadget} size={24}/></span>}
          {/* Fills while sprinting: a full bar gives the higher jump. */}
          <span data-testid="text-pmeter" className="lh-run" data-full={hud.isPCharged} data-idle={!hud.isPCharged && hud.runChargePct < .04}
            aria-label={hud.isPCharged ? 'Sprint voll geladen' : `Sprint ${Math.round(hud.runChargePct * 100)} Prozent`}>
            <AdventureIcon name="dash"/><i><b style={{ width: `${Math.round((hud.isPCharged ? 1 : hud.runChargePct) * 100)}%` }}/></i>
          </span></>}
        </div>
      )}

      {/* Pause overlay. */}
      {gameState === GameState.PAUSED && !modal && (
        <ModalOverlay testId="pause-overlay" title="Pause" onClose={togglePause}>
          <div style={{ width: '100%', marginBottom: 6 }}>
            <HeroSwitch value={character} onChange={handleCharacterChange} />
            <small style={{ fontSize: 14 }}>Die Schwierigkeit wechselt beim nächsten Levelstart.</small>
          </div>
          {levelInfo && !hud.concert && (
            <details style={{maxWidth:'min(365px,72vw)',textAlign:'left',margin:'12px auto'}}>
              <summary tabIndex={0} style={{cursor:'pointer',fontWeight:800,color:'#ffe390',padding:'8px 0'}}>Kräfte und Tricks{levelInfo.index===0 ? ' im Dschungel' : ''}</summary>
              <dl style={{margin:0,fontSize:14,lineHeight:1.45}}>
                {jungleGuide(levelInfo.index===18 ? 'stephan' : character)
                  .filter(([power])=>levelInfo.index===0 || ['Smaragdstern','Herz','Magnet','Umhang','Schild','Rutschen','Bodenstampfer','Weitsprung','Hochsprung'].includes(power)).map(([power,hint])=><div key={power} style={{borderTop:'1px solid #ffffff26',padding:'7px 0'}}>
                  <dt style={{color:'#7ce8c3',fontWeight:800}}>{power}</dt>
                  <dd style={{margin:0}}>{hint}</dd>
                </div>)}
              </dl>
            </details>
          )}
          <div className="lf-pause-tools">
          <PrimaryButton testId="button-resume" onClick={togglePause}>Weiterspielen</PrimaryButton>
          <PrimaryButton testId="button-pause-levelselect" onClick={goLevelSelect}>Levelauswahl</PrimaryButton>
          <PrimaryButton testId="button-mute-pause" onClick={toggleMute}>{muted ? 'Ton an' : 'Ton aus'}</PrimaryButton>
          <PrimaryButton testId="button-quit-to-title" onClick={goTitle}>Zum Titel</PrimaryButton>
          </div>
          <div className="lf-pause-shortcuts">
            <HudButton testId="pause-profile" title="Profil" onClick={() => {refreshProfileState(); setModal('profiles');}}><AdventureIcon name="profile"/></HudButton>
            <HudButton testId="pause-album" title="Sticker-Album" onClick={() => {refreshProfileState(); setModal('album');}}><AdventureIcon name="album"/></HudButton>
            <HudButton testId="pause-shop" title="Laden" onClick={() => {refreshProfileState(); setModal('shop');}}><AdventureIcon name="bag"/></HudButton>
            <HudButton testId="pause-duo" title="Zu zweit" onClick={() => setModal('duo')}><AdventureIcon name="duo"/></HudButton>
            <HudButton testId="pause-fullscreen" title="Vollbild" onClick={toggleFullscreen}><AdventureIcon name={isFullscreen ? 'shrink' : 'expand'}/></HudButton>
          </div>
        </ModalOverlay>
      )}

      {/* Game-over overlay. */}
      {gameState === GameState.GAME_OVER && (
        <ModalOverlay testId="gameover-overlay" title="Game Over">
          <p data-testid="text-final-score" style={{ color: 'rgba(255,255,255,0.85)', margin: '4px 0 14px' }}>
            Punkte: <strong>{hud.score}</strong>
          </p>
          <PrimaryButton testId="button-retry" onClick={restart}>Erneut versuchen</PrimaryButton>
          {grade > 0 && <PrimaryButton testId="button-retry-easier" onClick={() => { setGrade(grade - 1); restart(); }}>Leichter versuchen ({grades[grade - 1].label})</PrimaryButton>}
          <PrimaryButton testId="button-gameover-title" onClick={goTitle}>Zum Titel</PrimaryButton>
        </ModalOverlay>
      )}

      {/* Level-complete overlay. */}
      {gameState === GameState.LEVEL_COMPLETE && cheered && (
        <LevelEnd key={levelInfo?.index} hero={character} world={levelInfo?.name ?? ''} earned={engineRef.current?.earned ?? 0} score={hud.score}
          stars={hud.lastLevelStars ?? 0} special={(hud.specialCoins ?? []).filter(Boolean).length} still={settings.reducedMotion} visited={shopped}
          friend={friend.n < 0 || friend.mode === 'none' ? undefined : { n: friend.n, free: friend.mode === 'follow', isNew: friend.isNew }}
          goals={['Alle 3 großen Münzen', 'Ohne Treffer', 'Schnell am Ziel'].map((text, i) => ({ text, done: !!engineRef.current?.renderer.levelStarFlags[i] }))}
          onShop={() => { engineRef.current?.settleLevel(); audio.playSfx('albumOpen'); setShopped(true); setModal('shop'); }}>
          {settings.mathMode ? (
            <PrimaryButton testId="button-math-quiz" onClick={() => setShowQuiz(true)}><AdventureIcon name="sum"/>Rechnen und weiter</PrimaryButton>
          ) : levelInfo?.hasNext ? (
            <PrimaryButton testId="button-next-level" onClick={nextLevel}>Weiter<small>{levelInfo.nextName}</small></PrimaryButton>
          ) : (
            <PrimaryButton testId="button-back-to-title-win" onClick={goTitle}>Alle Welten geschafft!</PrimaryButton>
          )}
          {CONCERTS.map((k, n) => k.after === levelInfo?.index && <button key={n} type="button" className="is-quiet" data-testid="button-to-concert" onClick={() => startConcert(n)}><AdventureIcon name="note"/>Zum Konzert</button>)}
          <button type="button" className="is-quiet" data-testid="button-complete-title" onClick={goTitle}>Karte</button>
        </LevelEnd>
      )}

      {/* Mathe-Quiz nach dem Levelende (nur im Mathe-Modus). */}
      {showQuiz && settings.mathMode && (
        <MathQuiz onPass={onQuizPass} character={character} />
      )}

      {/* Direktstart-Übung: Leas Mal/Geteilt-Übung (30 Aufgaben), reiner
          Übungsmodus ohne Konsequenzen. Vom Startbildschirm aus erreichbar. */}
      {mathPractice && (
        <MathQuiz
          mode="practice"
          character="lea"
          onPass={() => setMathPractice(false)}
        />
      )}

      {/* Kurze Ergebnis-Meldung des Mathe-Modus (alle Level geschafft). */}
      {mathMsg && (
        <ModalOverlay testId="mathresult-overlay" title="Mathe-Modus" onClose={() => setMathMsg(null)}>
          <p style={{ color: 'rgba(255,255,255,0.9)', margin: '6px 0 16px', fontSize: 16, lineHeight: 1.4 }}>{mathMsg}</p>
          <PrimaryButton testId="button-mathresult-ok" onClick={() => setMathMsg(null)}>OK</PrimaryButton>
        </ModalOverlay>
      )}

      {/* Profiles modal. */}
      {modal === 'profiles' && (
        <ModalOverlay testId="profiles-overlay" title="Profile" onClose={() => setModal(null)}>
          <ProfilesPanel
            profiles={profiles}
            activeId={activeProfile.id}
            onSwitch={(id) => {
              if (switchProfile(id)) {
                // Engine first: refresh its cached unlockedLevels and push
                // the new profile's audio gains into the live graph. Then
                // the UI re-reads the freshly-updated engine value.
                engineRef.current?.reloadFromActiveProfile();
                refreshProfileState();
                setUnlocked(engineRef.current?.getUnlockedLevels() ?? 1);
                setSettings(getSettings());
                engineRef.current?.returnToTitle();
                setModal(null);
              }
            }}
            onCreate={(name) => {
              const created = createProfile(name);
              if (created) refreshProfileState();
              return created !== null;
            }}
            onDelete={(id) => {
              if (deleteProfile(id)) {
                // Deleting the active profile auto-switches the active
                // pointer in storage, so we must reload engine state
                // and re-apply the new profile's audio settings too.
                engineRef.current?.reloadFromActiveProfile();
                refreshProfileState();
                setUnlocked(engineRef.current?.getUnlockedLevels() ?? 1);
                setSettings(getSettings());
              }
            }}
            onRename={(id, name) => {
              if (renameProfile(id, name)) refreshProfileState();
            }}
            onRestored={() => {
              engineRef.current?.reloadFromActiveProfile();
              refreshProfileState();
              setUnlocked(engineRef.current?.getUnlockedLevels() ?? 1);
              setSettings(getSettings());
              engineRef.current?.returnToTitle();
            }}
          />
          <PrimaryButton testId="button-profiles-close" onClick={() => setModal(null)}>Schließen</PrimaryButton>
        </ModalOverlay>
      )}

      {/* Schwierigkeit der gewählten Figur. */}
      {modal === 'grade' && (
        <ModalOverlay testId="grade-overlay" title="Wie schwer soll es sein?" onClose={() => setModal(null)}>
          <GradePicker hero={character} onPick={(n) => { uiClick(); setGrade(n); setModal(null); }} />
        </ModalOverlay>
      )}

      {modal === 'treehouse' && <TreeHouse hero={character} still={settings.reducedMotion} onClose={() => setModal(null)}/>}
      {/* Zu zweit: Funkel, das Glühwürmchen. */}
      {modal === 'duo' && (
        <ModalOverlay testId="duo-overlay" title="Zu zweit" onClose={() => setModal(null)}>
          <DuoPanel settings={settings} onChange={applySettingsPatch} touch={touch} />
          <PrimaryButton testId="button-duo-close" onClick={() => setModal(null)}>Fertig</PrimaryButton>
        </ModalOverlay>
      )}
      {gameState === GameState.PLAYING && hud.concert && !hud.concert.done && !uiBlocked && engineRef.current && <JumpAnywhere engine={engineRef.current} onTap={() => vibrate(15)}/>}
      {gameState === GameState.PLAYING && hud.concert?.done && <ConcertEnd show={hud.concert} hero={character} still={settings.reducedMotion} onAgain={() => startConcert(hud.concert!.n)} onMap={goLevelSelect}/>}
      {settings.duo && gameState === GameState.PLAYING && !uiBlocked && <FunkelLayer canvas={canvasRef} />}
      {padNote && <div className="ld-note" role="status">{padNote}</div>}

      {/* Settings modal. */}
      {modal === 'settings' && (
        <ModalOverlay testId="settings-overlay" title="Einstellungen" onClose={() => setModal(null)}>
          <SettingsPanel
            settings={settings}
            onChange={(patch) => applySettingsPatch(patch)}
          />
          <PrimaryButton testId="button-settings-close" onClick={() => setModal(null)}>Schließen</PrimaryButton>
        </ModalOverlay>
      )}

      {/* Sticker album modal. */}
      {modal === 'album' && (
        <ModalOverlay testId="album-overlay" title="Sticker-Album" onClose={() => setModal(null)}>
          <AlbumPanel unlocked={stickers} />
          <PrimaryButton testId="button-album-close" onClick={() => setModal(null)}>Schließen</PrimaryButton>
        </ModalOverlay>
      )}

      {/* Der Laden: über Menü, Pause und nach jedem Level. */}
      {modal === 'shop' && (
        <HeroShop hero={character} still={settings.reducedMotion}
          done={gameState === GameState.LEVEL_COMPLETE ? 'Weiter' : 'Fertig'}
          onHero={(h) => { if (gameState === GameState.TITLE) handleCharacterChange(h); }}
          onChange={() => engineRef.current?.dressHero()}
          onClose={() => { refreshProfileState(); setModal(null); }} />
      )}

      {/* Level-Intro-Karte (Task #29): kurzer Einblender mit Welt-
          nummer, Levelname und verbleibenden Leben — fades sich nach
          1.2 s automatisch aus. Pointer-events sind off, damit der
          Spieler weiterspielen kann. */}
      {intro && gameState === GameState.PLAYING && (() => {
        // v467: Welt-Icon + Akzentfarbe wie auf den Level-Karten → einheitlicher
        // Einstieg in jede Welt.
        const introTheme = LEVELS[intro.index]?.theme ?? '';
        return (
        <div
          key={intro.key}
          data-testid="level-intro-card"
          className="lw-card"
        >
          <i aria-hidden style={{ background: worldPicture(introTheme) }}/>
          <div data-testid="text-intro-world" className="lw-nr">Welt {intro.index + 1}</div>
          <div data-testid="text-intro-name" className="lw-name">{intro.name}</div>
          <div data-testid="text-intro-lives" className="lw-lives">
            <JungleIcon column={3}/> × {intro.lives}
          </div>
        </div>
        );
      })()}

      {/* Achievement toasts. Stack from top-center; only the head is
          visible at a time but they queue smoothly. Während das Mathe-Quiz
          offen ist, ausgeblendet, damit der „Sticker freigeschaltet"-Toast
          nicht den Committen-Knopf überlappt. */}
      {toasts.length > 0 && !showQuiz && (
        <div
          data-testid="achievement-toast-stack"
          style={{
            position: 'absolute',
            // Fix B-05: Auf dem „Geschafft!"-/Game-Over-Panel steht der Titel
            // oben-zentriert — der Toast würde ihn verdecken. Dort wandert er
            // deshalb an den unteren Rand; im Spiel bleibt er oben unter dem HUD.
            ...(gameState === GameState.LEVEL_COMPLETE || gameState === GameState.GAME_OVER
              ? { bottom: 18, top: 'auto' as const }
              : { top: 70 }),
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 80,
            pointerEvents: 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            alignItems: 'center',
          }}
          aria-live="polite"
        >
          {toasts.slice(0, 1).map(t => {
            const def = getAchievement(t.id);
            if (!def) return null;
            return (
              <div
                key={t.key}
                data-testid={`toast-achievement-${def.id}`}
                style={{
                  background: 'rgba(14, 34, 54, 0.92)',
                  border: '2px solid #ffdf98',
                  borderRadius: 18,
                  padding: '5px 16px 5px 10px',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  maxWidth: '78vw',
                }}
              >
                <Badge id={def.id} size={40}/>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontSize: 14, color: '#ffe27a', fontWeight: 700 }}>Neuer Sticker</div>
                  <div style={{ fontSize: 17, fontWeight: 800 }}>{def.name}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dev-only banner: lists *Block declarations that didn't sit on a
          QUESTION_BLOCK tile. Engine attempts to auto-correct (search ±2
          tiles); whatever it can't fix is also listed. */}
      {import.meta.env.DEV && gameState === GameState.PLAYING &&
        (engineRef.current?.devBlockWarnings?.length ?? 0) > 0 && (
        <div
          data-testid="dev-block-warning"
          style={{
            position: 'absolute',
            top: 56,
            left: 8,
            right: 8,
            zIndex: 35,
            background: 'rgba(180, 30, 30, 0.92)',
            color: '#fff',
            border: '1px solid #ffd54a',
            borderRadius: 6,
            padding: '6px 10px',
            
            fontSize: 11,
            lineHeight: 1.35,
            maxHeight: 120,
            overflowY: 'auto',
          }}
        >
          <div style={{ fontWeight: 'bold', color: '#ffd54a' }}>
            ⚠ Level-QS: Spezialblöcke sitzen nicht auf QUESTION_BLOCK
          </div>
          {engineRef.current?.devBlockWarnings?.map((w, i) => (
            <div key={i}>• {w}</div>
          ))}
        </div>
      )}

      {/* Mobile gamepad — only on touch devices, only while PLAYING. */}
      {touch && gameState === GameState.PLAYING && !uiBlocked && !hud.concert && engineRef.current && (
        <>
          {settings.touchControl === 'stick' ? (
            <ThumbStick input={engineRef.current.input} />
          ) : (
            <div
              data-testid="gamepad-left-cluster"
              className="lf-jungle-pad"
              style={{
                position: 'absolute',
                left: 12,
                bottom: 2,
                display: 'flex',
                gap: 10,
                zIndex: 25,
                touchAction: 'none',
                opacity: 0.8,
              }}
            >
              <PadButton testId="button-touch-left" small {...bindHold(setLeft)}><AdventureIcon name="left"/></PadButton>
              <PadButton testId="button-touch-right" small {...bindHold(setRight)}><AdventureIcon name="right"/></PadButton>
              {/* Down button — needed for ducking, crawling and the new Run-Slide. */}
              <PadButton testId="button-touch-down" small {...bindHold(setDown)}><AdventureIcon name="down"/></PadButton>
            </div>
          )}
          <div
            data-testid="gamepad-right-cluster"
            className={'lf-jungle-pad'}
            style={{
              position: 'absolute',
              right: 12,
              bottom: 2,
              display: 'flex',
              gap: 12,
              zIndex: 25,
              alignItems: 'flex-end',
              touchAction: 'none',
              opacity: 0.8,
            }}
          >
            {/* Superkraft — nur sichtbar, wenn Ladungen vorhanden. Jeder
                Tap = Radschlag (Lea) / Einbein-Hüpfer (Fiona), besiegt alle
                Gegner. Zeigt die verbleibenden Ladungen. */}
            {(hud.superCharges ?? 0) > 0 && (
              <PadButton
                testId="button-touch-super"
                {...bindHold(setSuper)}
                small
              ><AdventureIcon name="score"/>{hud.superCharges}</PadButton>
            )}
            {/* Sprint+Sprung-Combo: erleichtert das Auslösen des P-Meter-Sprungs
                auf Touch-Geräten. Hält RUN und JUMP gleichzeitig gedrückt,
                solange der Daumen am Knopf bleibt. */}
            <PadButton
              testId="button-touch-sprintjump"
              small
              {...bindHold((v: boolean) => setJump(v, true))}
            ><AdventureIcon name="leap"/></PadButton>
            {/* Ship-it-Dash: kurzer Horizontal-Boost (spiegelt Taste E). */}
            <PadButton testId="button-touch-dash" {...bindHold(setDash)} small><AdventureIcon name="dash"/></PadButton>
            {/* Greifhaken: Haken schräg-oben (spiegelt Taste G). */}
            <PadButton testId="button-touch-grapple" {...bindHold(setGrapple)} small><AdventureIcon name="grapple"/></PadButton>
            {/* Feuerball werfen — nur wenn Spielerin die Feuerblume eingesammelt hat. */}
            {/* Runter-/Duck-Knopf an gut erreichbarer Stelle (vormals F) —
                für Ducken, Run-Slide und die Warp-Röhren. */}
            {settings.touchControl === 'stick' && <PadButton testId="button-touch-down" {...bindHold(setDown)} small><AdventureIcon name="down"/></PadButton>}
            <PadButton testId="button-touch-jump" {...bindHold(setJump)}><AdventureIcon name="jump"/></PadButton>
          </div>
          {/* Feuerball-Knopf nach oben rechts versetzt (selten gebraucht, stört
              so den Daumen an Sprung/Ducken nicht). */}
          <div hidden={!hud.hasFire} className="lf-fire" style={{ position: 'absolute', right: 18, bottom: 104, zIndex: 25, touchAction: 'none', opacity: 0.85 }}>
            <PadButton testId="button-touch-fire" {...bindHold(setFire)} small><AdventureIcon name="flame"/></PadButton>
          </div>
        </>
      )}
    </div>
  );
}


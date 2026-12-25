import { ThemeName } from './constants';
import { getSettings, isMuted, setMuted, updateSettings } from './storage';
import { AUDIO_SAMPLES } from './audio-samples';
import { MusicPlayer } from './music/player';
import { SONGS, type SongName } from './music/score';

// How the ground sounds underfoot. Hiss: filter, frequency, resonance, length,
// loudness, delay. Tone: frequency, length, loudness.
type Hiss = [BiquadFilterType, number, number, number, number, number];
export type Ground = 'grass' | 'stone' | 'wood' | 'metal' | 'snow' | 'sand' | 'cloth' | 'deep';
const GROUNDS: Record<Ground, { hiss: Hiss[]; tone: [number, number, number][] }> = {
  grass: { hiss: [['bandpass', 3200, .7, .06, .05, 0], ['lowpass', 700, .5, .05, .07, 0]], tone: [[95, .05, .05]] },
  stone: { hiss: [['bandpass', 1900, 1.4, .03, .1, 0]], tone: [[180, .035, .06]] },
  wood: { hiss: [['bandpass', 1100, 2, .03, .07, 0]], tone: [[230, .05, .08], [410, .035, .03]] },
  metal: { hiss: [['bandpass', 2600, 3, .025, .06, 0]], tone: [[540, .08, .03], [1310, .1, .012]] },
  snow: { hiss: [['bandpass', 2300, 1.6, .05, .09, 0], ['bandpass', 3400, 2, .045, .07, .03]], tone: [] },
  sand: { hiss: [['bandpass', 1500, .6, .08, .08, 0]], tone: [[80, .04, .03]] },
  cloth: { hiss: [['lowpass', 420, .4, .07, .13, 0]], tone: [[120, .06, .05]] },
  deep: { hiss: [['lowpass', 520, .8, .09, .1, 0]], tone: [[150, .08, .03]] },
};
export const groundOf: Record<ThemeName, Ground> = {
  jungle: 'grass', plush: 'cloth', forest: 'grass', cave: 'stone', sky: 'cloth', beach: 'sand', australia: 'sand', volcano: 'stone',
  ice: 'snow', castle: 'stone', underwater: 'deep', space: 'metal', school: 'wood', gym: 'wood', trampoline: 'cloth', bluefield: 'metal',
  dragon: 'stone', city: 'stone', vacation: 'grass', alien: 'metal',
};

export type Sfx =
  | 'jump'
  | 'doubleJump'
  | 'land'
  | 'coin'
  | 'stomp'
  | 'kick'
  | 'hurt'
  | 'death'
  | 'powerup'
  | 'blockHit'
  | 'brickBreak'
  | 'fanfare'
  | 'gameOver'
  | 'oneUp'
  | 'flag'
  | 'select'
  | 'pause'
  // Mario-feel additions
  | 'skid'
  | 'slide'
  | 'wallSlide'
  | 'pCharge'
  | 'bounceBoost'
  // Theme-Gegner SFX (Task #18)
  | 'monkeyThrow'
  | 'snowballRoll'
  | 'shieldBlock'
  | 'laserShoot'
  // Plüsch-Traumland
  | 'plushTransform'
  | 'plushSplash'
  // Plüsch-Dino-Geräusche
  | 'dinoStep'
  | 'dinoBoing'
  | 'dinoSnore'
  | 'dinoFlutter'
  // Sticker-Album
  | 'albumOpen'
  | 'stickerGet'
  // Boss-Feedback (Schlangen-Boss)
  | 'snakeHiss'
  | 'snakeRattle'
  | 'snakeLunge'
  | 'bossHit'
  // Kuschel-Maus
  | 'mousePiep'
  // Stadt: schwarzes Monster & Ratten-Boss & Gewitter
  | 'monsterRoar'
  | 'ratScreech'
  | 'thunder'
  // Mathe-Quiz
  | 'quizCorrect'
  // Meilenstein-Feier (5/10 Welten): sanftes „Ta-daa"
  | 'milestone'
  // Großes Finale (alle Welten geschafft): längeres, volleres „Ta-daaa"
  | 'milestoneBig';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  /** AP 1.9: Pan (-1..1) für die SFX des aktuellen playSfx-Aufrufs. */
  private sfxPan = 0;
  /** Tonhöhen-Faktor (1 = normal) für die SFX des aktuellen playSfx-Aufrufs. */
  private sfxPitch = 1;
  private music: MusicPlayer | null = null;
  private inited = false;
  /** Eingebettete, offline-gerenderte SFX-Samples (base64 WAV → AudioBuffer). */
  private sampleBuffers: Record<string, AudioBuffer> = {};
  /** Wald-Nacht: Grillenzirpen-Ambient. Timer + Ziel-Lautstärke (0..1). */
  private cricketTimer: number | null = null;
  private cricketLevel = 0;
  /** Grillen-Dichte (0.3..1.5) — je Gerät fein einstellbar (schwache Geräte
   *  bekommen weniger Zirpen). Skaliert Abstände & Zirpen-Anzahl je Schritt. */
  private cricketDensity = 1;
  /** Wald-Nacht: leises Windrauschen (Loop-Quelle + Gain), 2. Ambient-Schicht. */
  private windSource: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;

  init() {
    if (this.inited) return;
    try {
      const Ctor: typeof AudioContext | undefined =
        (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.master);
      this.sfxGain.connect(this.master);
      this.music = new MusicPlayer(this.ctx, this.musicGain);
      // Catches the loud moments, when a boss, coins and the full band meet.
      const limit = this.ctx.createDynamicsCompressor();
      limit.threshold.value = -9; limit.knee.value = 8; limit.ratio.value = 6;
      limit.attack.value = .004; limit.release.value = .16;
      this.master.connect(limit); limit.connect(this.ctx.destination);
      this.applyVolume();
      this.inited = true;
      if (this.wish) this.music.play(this.wish);
      // P0 (Touch-Profil): den schweren Base64-Decode (~1,9 MB atob + 19×
      // decodeAudioData) NICHT synchron im ersten Tap laufen lassen — sonst
      // „hängt" der erste Klick. In einen Folge-Task verschieben, damit der
      // Gesture-Handler sofort zurückkehrt. Samples zuerst (klein, früh nötig),
      // Musik-Loops kurz danach.
      const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void };
      const defer = (fn: () => void, delay: number) => {
        if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 400 });
        else setTimeout(fn, delay);
      };
      defer(() => this.decodeSamples(), 0);
    } catch {
      this.ctx = null;
    }
  }

  /** Base64-WAV-SFX asynchron zu AudioBuffers dekodieren (einmalig, fehlertolerant). */
  private decodeSamples() {
    if (!this.ctx) return;
    for (const [name, dataUrl] of Object.entries(AUDIO_SAMPLES)) {
      try {
        const b64 = dataUrl.split(',')[1];
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        this.ctx.decodeAudioData(bytes.buffer, (buf) => { this.sampleBuffers[name] = buf; }, () => {});
      } catch { /* Fallback bleibt der Synth */ }
    }
  }

  /** Spielt ein eingebettetes SFX-Sample (falls dekodiert). false → Synth-Fallback. */
  private playSample(name: string, pan = 0, pitchMul = 1): boolean {
    if (!this.ctx || !this.sfxGain) return false;
    const buf = this.sampleBuffers[name];
    if (!buf) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    if (pitchMul > 0 && pitchMul !== 1) src.playbackRate.value = pitchMul;
    let node: AudioNode = src;
    if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      src.connect(p); node = p;
    }
    node.connect(this.sfxGain);
    src.start();
    return true;
  }

  get running() { return this.ctx?.state === 'running'; }

  resume() {
    if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      this.ctx.resume().catch(() => {});
    }
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  setMuted(muted: boolean) {
    setMuted(muted);
    this.applyVolume();
  }

  toggleMuted(): boolean {
    const newMuted = !isMuted();
    this.setMuted(newMuted);
    return newMuted;
  }

  isMuted(): boolean {
    return isMuted();
  }

  setMusicVolume(v: number) {
    updateSettings({ musicVolume: Math.min(1, Math.max(0, v)) });
    this.applyVolume();
  }

  setSfxVolume(v: number) {
    updateSettings({ sfxVolume: Math.min(1, Math.max(0, v)) });
    this.applyVolume();
  }

  applyVolume() {
    if (!this.master) return;
    const s = getSettings();
    const muted = s.muted;
    this.master.gain.setValueAtTime(1.0, this.ctx!.currentTime);
    if (this.musicGain) this.musicGain.gain.setValueAtTime(muted ? 0 : s.musicVolume, this.ctx!.currentTime);
    if (this.sfxGain) this.sfxGain.gain.setValueAtTime(muted ? 0 : s.sfxVolume, this.ctx!.currentTime);
  }

  playSfx(name: Sfx, pan = 0, pitchMul = 1) {
    if (!this.inited || !this.ctx || !this.sfxGain) return;
    this.sfxPan = Math.max(-1, Math.min(1, pan));
    this.sfxPitch = pitchMul > 0 ? pitchMul : 1;
    // Bevorzugt eingebettete, hochwertige Samples; sonst Synth-Fallback.
    if ((name === 'coin' || name === 'powerup' || name === 'fanfare') &&
        this.playSample(name, this.sfxPan, this.sfxPitch)) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    switch (name) {
      // Sprung: weicher, warmer „Hop" (Dreieck statt hartem Rechteck) + Sinus-Glanz.
      case 'jump': this.tone(600, 0.07, 'triangle', 0.2, now, 0.002, 0.035); this.tone(900, 0.05, 'sine', 0.1, now + 0.02, 0.002, 0.03); break;
      // Flügelschlag: zwei luftige „fwp-fwp"-Puffs (Rausch) + heller Aufschwung-
      // Akkord — signalisiert die Flügel-Fähigkeit deutlich hörbar.
      case 'doubleJump': this.noise(0.06, now, 0.09); this.noise(0.05, now + 0.09, 0.07); this.tone(880, 0.05, 'triangle', 0.13, now, 0.002, 0.03); this.tone(1320, 0.06, 'sine', 0.11, now + 0.05, 0.002, 0.05); this.tone(1760, 0.05, 'sine', 0.06, now + 0.10, 0.002, 0.05); break;
      case 'land': this.tone(180, 0.05, 'sine', 0.1, now); this.tone(110, 0.06, 'sine', 0.08, now, 0.002, 0.04); break;
      case 'coin': this.tone(988, 0.05, 'square', 0.18, now); this.tone(1318, 0.10, 'square', 0.18, now + 0.05); break;
      // Gegner besiegen: runder „Boop"-Squish mit Körper + Sub-Bass-Punch.
      case 'stomp': this.tone(300, 0.06, 'triangle', 0.17, now, 0.002, 0.03); this.tone(160, 0.10, 'sine', 0.2, now, 0.002, 0.05); this.bassPunch(now, 0.28); break;
      case 'kick': this.tone(170, 0.09, 'triangle', 0.2, now, 0.002, 0.04); this.tone(85, 0.10, 'sine', 0.2, now, 0.002, 0.05); this.bassPunch(now, 0.26); break;
      // Schaden: weiches, abfallendes „Oh-oh" (Dreieck statt kratzigem Sägezahn).
      case 'hurt': this.tone(392, 0.09, 'triangle', 0.2, now, 0.004, 0.05); this.tone(294, 0.16, 'triangle', 0.18, now + 0.08, 0.004, 0.09); break;
      // Tod: sanft-komischer Abwärts-Fall (kindgerecht) mit weichem Schluss-Ton.
      case 'death': this.descend(700, 180, 0.55, 'triangle', 0.2, now); this.tone(175, 0.22, 'sine', 0.13, now + 0.5, 0.01, 0.16); break;
      case 'powerup': this.ascend(440, 880, 0.45, 'square', 0.20, now); break;
      case 'blockHit': this.tone(240, 0.05, 'triangle', 0.18, now, 0.002, 0.03); this.tone(360, 0.05, 'sine', 0.12, now + 0.04, 0.002, 0.03); break;
      case 'brickBreak': this.noise(0.18, now, 0.25); break;
      case 'fanfare':
        this.tone(523, 0.18, 'square', 0.22, now);
        this.tone(659, 0.18, 'square', 0.22, now + 0.18);
        this.tone(784, 0.18, 'square', 0.22, now + 0.36);
        this.tone(1046, 0.36, 'square', 0.25, now + 0.54);
        break;
      case 'gameOver':
        this.tone(330, 0.25, 'sawtooth', 0.22, now);
        this.tone(220, 0.30, 'sawtooth', 0.22, now + 0.30);
        this.tone(165, 0.50, 'sawtooth', 0.22, now + 0.55);
        break;
      case 'oneUp': {
        // Fröhliches, ansteigendes 1-UP-Motiv + weicher Glöckchen-Schluss-Akkord.
        const seq = [659, 784, 1047, 880, 988, 1319];
        seq.forEach((f, i) => {
          this.tone(f, 0.11, 'triangle', 0.18, now + i * 0.085, 0.004, 0.05);
          this.tone(f * 2, 0.07, 'sine', 0.05, now + i * 0.085, 0.003, 0.05);   // Glanz-Oktave
        });
        const e = now + 6 * 0.085;
        this.tone(1047, 0.5, 'sine', 0.12, e, 0.005, 0.35);
        this.tone(1319, 0.5, 'sine', 0.10, e, 0.005, 0.35);
        this.tone(1568, 0.5, 'sine', 0.08, e, 0.005, 0.35);
        break;
      }
      case 'flag': {
        // Sieg beim Fahnen-Griff: aufsteigender Lauf, löst zu einem hellen
        // Dur-Akkord auf (C-Dur) mit Glöckchen-Glanz.
        this.tone(523, 0.12, 'triangle', 0.18, now, 0.005, 0.05);
        this.tone(659, 0.12, 'triangle', 0.18, now + 0.12, 0.005, 0.05);
        this.tone(784, 0.12, 'triangle', 0.18, now + 0.24, 0.005, 0.05);
        const c = now + 0.36;
        this.tone(1047, 0.45, 'sine', 0.16, c, 0.006, 0.3);
        this.tone(659, 0.45, 'sine', 0.10, c, 0.006, 0.3);
        this.tone(784, 0.45, 'sine', 0.10, c, 0.006, 0.3);
        this.tone(262, 0.45, 'triangle', 0.12, c, 0.01, 0.25);   // Bass-Fundament
        break;
      }
      case 'quizCorrect': {
        // Sanfter, freundlicher „Richtig"-Klang: zwei weiche Sinus-Töne, leicht
        // ansteigend, mit dezenter Glanz-Oktave — bewusst runder/weicher als der
        // Coin-Ton. Über pitchMul steigt er mit jeder gelösten Aufgabe etwas an.
        this.tone(660, 0.10, 'sine', 0.15, now, 0.005, 0.06);
        this.tone(880, 0.17, 'sine', 0.16, now + 0.075, 0.005, 0.12);
        this.tone(1320, 0.14, 'sine', 0.05, now + 0.075, 0.004, 0.10);
        break;
      }
      case 'milestone': {
        // Sanftes, freundliches „Ta-daa" für Meilensteine — bewusst runder und
        // weicher als die harte Square-Fanfare: kurzer Auftakt (G4) + warmer
        // C-Dur-Akkord (Dreieck) mit Glanz-Oktave und einer aufsteigenden
        // Glöckchen-Kaskade als sanfter Ausklang. Kindgerecht, nicht schrill.
        this.tone(392, 0.12, 'triangle', 0.15, now, 0.006, 0.06);            // „ta" (G4)
        const t2 = now + 0.15;
        this.tone(523, 0.52, 'triangle', 0.16, t2, 0.012, 0.30);             // „daa" C5
        this.tone(659, 0.52, 'triangle', 0.12, t2, 0.012, 0.30);             // E5
        this.tone(784, 0.52, 'triangle', 0.11, t2, 0.012, 0.30);             // G5
        this.tone(1046, 0.44, 'sine', 0.07, t2 + 0.02, 0.012, 0.32);         // Glanz-Oktave C6
        [1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.16, 'sine', 0.055, t2 + 0.14 + i * 0.06, 0.004, 0.12));
        break;
      }
      case 'milestoneBig': {
        // Großes Finale (alle Welten): aufsteigender Auftakt-Lauf → voller
        // C-Dur-Akkord, der länger klingt, plus zweiter höherer Akkord-Schub
        // und eine längere Glöckchen-Kaskade. Feierlich, aber weich (Dreieck).
        const run = [392, 523, 659];
        run.forEach((f, i) => this.tone(f, 0.11, 'triangle', 0.14, now + i * 0.075, 0.005, 0.05));
        const tA = now + 0.26;
        this.tone(523, 0.7, 'triangle', 0.17, tA, 0.012, 0.42);              // C5
        this.tone(659, 0.7, 'triangle', 0.13, tA, 0.012, 0.42);              // E5
        this.tone(784, 0.7, 'triangle', 0.12, tA, 0.012, 0.42);              // G5
        this.tone(1046, 0.6, 'sine', 0.08, tA + 0.02, 0.012, 0.44);          // Glanz-Oktave
        const tB = now + 0.6;                                                // zweiter, höherer Schub
        this.tone(659, 0.6, 'triangle', 0.14, tB, 0.012, 0.40);             // E5
        this.tone(784, 0.6, 'triangle', 0.12, tB, 0.012, 0.40);             // G5
        this.tone(1046, 0.6, 'triangle', 0.11, tB, 0.012, 0.40);            // C6
        this.tone(1568, 0.5, 'sine', 0.07, tB + 0.02, 0.012, 0.40);          // Glanz
        [1319, 1568, 1976, 2093, 2637].forEach((f, i) => this.tone(f, 0.18, 'sine', 0.05, tB + 0.16 + i * 0.07, 0.004, 0.14));
        break;
      }
      case 'select': this.tone(880, 0.05, 'square', 0.16, now); break;
      case 'pause': this.tone(440, 0.06, 'triangle', 0.18, now); this.tone(660, 0.06, 'triangle', 0.18, now + 0.06); break;
      // Skid: very short tire-screech-style noise burst.
      case 'skid': this.noise(0.10, now, 0.14); break;
      // Slide: slightly longer noise burst — more "swooshy" than skid.
      case 'slide': this.noise(0.28, now, 0.18); break;
      // Wall-slide: ultra-short scrape, played once on grip.
      case 'wallSlide': this.noise(0.06, now, 0.12); break;
      // P-meter ready: ascending two-step chime, distinct from powerup.
      case 'pCharge':
        this.tone(660, 0.06, 'square', 0.18, now);
        this.tone(880, 0.06, 'square', 0.18, now + 0.06);
        this.tone(1320, 0.10, 'square', 0.20, now + 0.12);
        break;
      // Bounce boost: stomp + a higher-pitched ping on top, so the high
      // trampoline-bounce feels rewarding.
      case 'bounceBoost':
        this.tone(220, 0.08, 'sine', 0.20, now);
        this.tone(120, 0.08, 'sine', 0.18, now + 0.02);
        this.tone(990, 0.10, 'square', 0.16, now + 0.02);
        this.tone(1320, 0.10, 'square', 0.14, now + 0.08);
        break;
      // Plüsch-Verwandlung: weiches, aufsteigendes „Pling" (Spieluhr-Glöckchen).
      case 'plushTransform': {
        // Verwandlung im Plüsch-Traumland: funkelndes Spieluhr-Arpeggio
        // (Pentatonik) das weich in einen Akkord ausklingt.
        const seq = [523, 659, 784, 988, 1047, 1319];
        seq.forEach((f, i) => {
          this.tone(f, 0.5, 'sine', 0.13, now + i * 0.05, 0.002, 0.4);
          this.tone(f * 2, 0.3, 'sine', 0.045, now + i * 0.05, 0.002, 0.3);   // Glöckchen-Glanz
        });
        const e = now + 6 * 0.05;
        this.tone(523, 0.6, 'sine', 0.09, e, 0.02, 0.45);
        this.tone(784, 0.6, 'sine', 0.07, e, 0.02, 0.45);
        this.tone(1047, 0.6, 'sine', 0.06, e, 0.02, 0.45);
        break;
      }
      // Elefanten-Wasserspritzer: kurzes „Platsch" (abfallender Ton + weiches Rauschen).
      case 'plushSplash':
        this.descend(920, 320, 0.16, 'sine', 0.16, now);
        this.noise(0.12, now + 0.02, 0.10);
        break;
      // Affe wirft Kokosnuss — kurzer hohlerer Holzklang.
      case 'monkeyThrow':
        this.tone(330, 0.06, 'square', 0.14, now);
        this.tone(220, 0.08, 'triangle', 0.16, now + 0.04);
        break;
      // Schneeball rollt — Rauschen mit leichtem Tonfall.
      case 'snowballRoll':
        this.noise(0.16, now, 0.14);
        this.tone(220, 0.10, 'triangle', 0.10, now);
        break;
      // Schild blockt — metallischer Klick + tiefer Klang.
      case 'shieldBlock':
        this.tone(880, 0.04, 'square', 0.20, now);
        this.tone(220, 0.10, 'sine', 0.18, now + 0.02);
        break;
      // UFO-Laser — schnell absteigender hochfrequenter Sweep.
      case 'laserShoot':
        this.descend(1760, 440, 0.12, 'sawtooth', 0.14, now);
        break;
      // Läufer-Dino tapst — sehr leiser, weicher Watschel-Schritt.
      case 'dinoStep':
        this.tone(160, 0.045, 'sine', 0.06, now);
        this.tone(240, 0.04, 'triangle', 0.04, now + 0.02);
        break;
      // Hüpf-Dino — knuffiges „Boing" (rauf und wieder runter).
      case 'dinoBoing':
        this.ascend(240, 560, 0.09, 'triangle', 0.14, now);
        this.descend(560, 300, 0.12, 'triangle', 0.11, now + 0.09);
        break;
      // Panzer-Dino schnarcht — tiefes, weiches, langsam abfallendes Brummen.
      case 'dinoSnore':
        this.descend(150, 82, 0.5, 'sawtooth', 0.07, now);
        this.tone(70, 0.5, 'sine', 0.05, now + 0.04);
        break;
      // Flatter-Dino — sehr leises, luftiges Doppel-„Flatter" (Flügelschlag).
      case 'dinoFlutter':
        this.noise(0.05, now, 0.05);
        this.tone(700, 0.05, 'sine', 0.05, now, 0.004, 0.04);
        this.noise(0.04, now + 0.09, 0.04);
        this.tone(620, 0.04, 'sine', 0.04, now + 0.09, 0.004, 0.03);
        break;
      // Album öffnen — weiches „Blättern" (zwei leise Papier-Rauscher + tiefer Ton).
      case 'albumOpen':
        this.noise(0.09, now, 0.10);
        this.tone(320, 0.10, 'sine', 0.08, now + 0.01, 0.01, 0.08);
        this.noise(0.07, now + 0.12, 0.08);
        break;
      // Neuer Sticker gefunden — fröhliches, aufsteigendes Glöckchen-„Pling".
      case 'stickerGet':
        this.tone(1047, 0.12, 'sine', 0.16, now, 0.003, 0.1);
        this.tone(1568, 0.30, 'sine', 0.14, now + 0.07, 0.003, 0.25);
        this.tone(2093, 0.22, 'sine', 0.06, now + 0.11, 0.003, 0.2);
        break;
      // Schlangen-Boss richtet sich auf → Zischen (zwei überlappende Rauschbögen).
      case 'snakeHiss':
        this.noise(0.30, now, 0.09);
        this.noise(0.24, now + 0.11, 0.06);
        this.tone(2400, 0.20, 'triangle', 0.015, now + 0.04, 0.02, 0.15);
        break;
      // Warn-Rasseln in der Telegraph-Phase: schnelle, leise Sägezahn-Pulse „brrr".
      case 'snakeRattle': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(185, now);
        g.gain.setValueAtTime(0, now);
        let tt = now + 0.005;
        for (let i = 0; i < 15; i++) {   // ~0.4 s Rassel-Puls-Folge
          g.gain.linearRampToValueAtTime(0.045, tt);
          g.gain.linearRampToValueAtTime(0.0006, tt + 0.011);
          tt += 0.026;
        }
        osc.connect(g); g.connect(this.sfxGain);
        osc.start(now); osc.stop(tt + 0.05);
        break;
      }
      // Schlangen-Boss schnellt vor → „Wusch" (Abwärts-Sweep + kurzer Luftstoß).
      case 'snakeLunge':
        this.noise(0.16, now, 0.11);
        this.descend(920, 220, 0.16, 'sine', 0.10, now);
        break;
      // Donnergrollen: langes, tiefes Rauschen mit Sub-Bass, klingt aus.
      case 'thunder':
        this.noise(0.7, now, 0.14);
        this.noise(0.5, now + 0.15, 0.09);
        this.tone(55, 0.7, 'sine', 0.14, now + 0.02, 0.02, 0.5);
        this.descend(90, 40, 0.6, 'triangle', 0.1, now + 0.05);
        break;
      // Ratten-Boss bäumt sich auf → schrilles Nager-Quieken (auf/ab).
      case 'ratScreech':
        this.ascend(900, 1600, 0.12, 'square', 0.09, now);
        this.descend(1600, 700, 0.14, 'square', 0.08, now + 0.12);
        this.noise(0.1, now, 0.05);
        break;
      // Schwarzes Monster taucht auf → tiefes, grollendes Brüllen.
      case 'monsterRoar':
        this.descend(180, 58, 0.5, 'sawtooth', 0.14, now);
        this.tone(70, 0.42, 'sine', 0.16, now, 0.01, 0.3);
        this.noise(0.42, now, 0.11);
        this.bassPunch(now, 0.32);
        break;
      // Maus erschrickt/flieht oder taucht auf → kurzer, hoher Quieker „piep-piep".
      case 'mousePiep':
        this.tone(2100, 0.05, 'square', 0.06, now, 0.002, 0.03);
        this.tone(2600, 0.05, 'square', 0.05, now + 0.06, 0.002, 0.03);
        break;
      // Kopfsprung auf einen Boss → wuchtiger Treffer (Thud + Sub-Bass + Crack).
      case 'bossHit':
        this.tone(320, 0.06, 'triangle', 0.18, now, 0.002, 0.03);
        this.tone(150, 0.10, 'sine', 0.22, now, 0.002, 0.05);
        this.noise(0.10, now, 0.10);
        this.bassPunch(now, 0.34);
        break;
    }
    this.sfxPan = 0;
  }

  /** Kurzes Musik-Ducking für Wucht bei einem Boss-Treffer: senkt die Musik
   *  kurz ab und blendet sie wieder auf den vorherigen Pegel zurück. */
  duckMusic(ms = 380, depth = 0.4) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const cur = this.musicGain.gain.value;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(cur, now);
    this.musicGain.gain.linearRampToValueAtTime(cur * depth, now + 0.03);
    this.musicGain.gain.linearRampToValueAtTime(cur, now + ms / 1000);
  }

  /** AP 1.9: kurzer, wuchtiger Sub-Bass-Impuls (Sweep 150→45 Hz) für Gewicht
   *  bei Stomps/Kicks/Landungen. Mittig (kein Pan), an den SFX-Bus. */
  bassPunch(when?: number, gain = 0.32) {
    if (!this.inited || !this.ctx || !this.sfxGain) return;
    const now = when ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Lets the driving instruments join in: 0 calm … 1 chase or boss. */
  setMusicIntensity(level: number) { this.music?.drive(Math.max(0, Math.min(1, level))); }
  /** Muffles the music while the hero is under water. */
  setDiving(on: boolean) { this.music?.dive(on); }

  /**
   * Wald-Nacht-Ambient: Grillenzirpen. `level` (0..1) folgt dem Nacht-Anteil des
   * Waldlevels (von der Engine je Frame gesetzt). Bei >0 läuft ein Timer, der in
   * ruhigen Abständen kurze Zirp-Triller (~4.5 kHz, mehrere schnelle Amplituden-
   * Pulse) mit zufälligem Panning schedult; bei 0 wird der Timer gestoppt.
   */
  setForestCrickets(level: number) {
    this.cricketLevel = Math.max(0, Math.min(1, level));
    if (!this.inited) return;
    if (this.cricketLevel > 0.02 && this.cricketTimer === null) {
      const step = () => {
        this.chirp();
        // bei hoher Dichte gelegentlich ein zweites, leicht versetztes Zirpen
        if (this.cricketDensity > 1.05 && Math.random() < (this.cricketDensity - 1) * 1.4) {
          window.setTimeout(() => this.chirp(), 70 + Math.random() * 90);
        }
        // gelegentlich ein Eulenruf als 2. Nachtschicht (selten, tief, ruhig)
        if (Math.random() < 0.07 && this.cricketLevel > 0.4) this.owlHoot();
        // leicht variierende Abstände (Dichte skaliert das Tempo) → Nachtchor
        const next = (260 + Math.random() * 340) / Math.max(0.3, this.cricketDensity);
        this.cricketTimer = window.setTimeout(step, next);
      };
      step();
    } else if (this.cricketLevel <= 0.02 && this.cricketTimer !== null) {
      window.clearTimeout(this.cricketTimer);
      this.cricketTimer = null;
    }
    // Windrauschen (kontinuierlich, sehr leise) mit der Nacht ein-/ausblenden.
    this.updateWind();
  }

  /** Grillen-Dichte je Gerät setzen (0.3 = sehr sparsam … 1.5 = dichter Chor). */
  setCricketDensity(v: number) {
    this.cricketDensity = Math.max(0.3, Math.min(1.5, v));
  }

  /** Eulenruf: zwei weiche, tiefe Sinus-Töne „huu … huu". */
  private owlHoot() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const vol = 0.04 + this.cricketLevel * 0.05;
    const notes: [number, number][] = [[0, 380], [0.42, 320]];
    for (const [dt, f] of notes) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.96, now + dt);
      osc.frequency.linearRampToValueAtTime(f, now + dt + 0.08);
      g.gain.setValueAtTime(0, now + dt);
      g.gain.linearRampToValueAtTime(vol, now + dt + 0.06);
      g.gain.linearRampToValueAtTime(0.0001, now + dt + 0.3);
      osc.connect(g); g.connect(this.sfxGain);
      osc.start(now + dt); osc.stop(now + dt + 0.36);
    }
  }

  /** Sehr leises, gefiltertes Windrauschen als Grundschicht der Waldnacht. */
  private updateWind() {
    if (!this.ctx || !this.sfxGain) return;
    const want = this.cricketLevel > 0.02;
    if (want && !this.windSource) {
      // 2s Rauschen, nahtlos geloopt, durch einen Tiefpass → sanftes Wehen.
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < ch.length; i++) { const w = Math.random() * 2 - 1; last = last * 0.96 + w * 0.04; ch[i] = last; }
      const src = this.ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      if (this.ctx.createBiquadFilter) {
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 620;
        src.connect(lp); lp.connect(g);
      } else {
        src.connect(g);
      }
      g.connect(this.sfxGain);
      src.start();
      this.windSource = src; this.windGain = g;
    }
    if (this.windGain) {
      const now = this.ctx.currentTime;
      const target = want ? this.cricketLevel * 0.05 : 0;
      this.windGain.gain.cancelScheduledValues(now);
      this.windGain.gain.setValueAtTime(this.windGain.gain.value, now);
      this.windGain.gain.linearRampToValueAtTime(target, now + 0.8);
    }
    if (!want && this.windSource) {
      const src = this.windSource; this.windSource = null; const g = this.windGain;
      // nach dem Ausblenden stoppen
      window.setTimeout(() => { try { src.stop(); } catch { /* noop */ } if (g) g.disconnect(); }, 900);
      this.windGain = null;
    }
  }

  /** Ein einzelnes Grillen-Zirpen: kurzer Triller aus schnellen Amplituden-Pulsen. */
  private chirp() {
    if (!this.ctx || !this.sfxGain || this.cricketLevel <= 0.02) return;
    const now = this.ctx.currentTime;
    const base = 4200 + Math.random() * 900;
    const pulses = 3 + (Math.random() < 0.5 ? 0 : 1);
    const vol = 0.02 + this.cricketLevel * 0.05;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, now);
    g.gain.setValueAtTime(0, now);
    // schnelle Pulse (An/Aus) über ~0.28s
    let tt = now + 0.005;
    for (let i = 0; i < pulses; i++) {
      g.gain.linearRampToValueAtTime(vol, tt);
      g.gain.linearRampToValueAtTime(0.0001, tt + 0.028);
      tt += 0.06;
    }
    osc.connect(g);
    if (this.ctx.createStereoPanner) {
      const pan = this.ctx.createStereoPanner();
      pan.pan.setValueAtTime(Math.random() * 1.6 - 0.8, now);
      g.connect(pan);
      pan.connect(this.sfxGain);
    } else {
      g.connect(this.sfxGain);
    }
    osc.start(now);
    osc.stop(tt + 0.05);
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, when: number, attack = 0.005, release = 0.04) {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * this.sfxPitch, when);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + attack);
    g.gain.linearRampToValueAtTime(0, when + dur + release);
    osc.connect(g);
    // AP 1.9: positionsabhängiges Stereo-Panning. Nur einfügen, wenn nötig
    // (spart Nodes bei mittigen SFX) und vom Browser unterstützt.
    if (this.sfxPan !== 0 && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.setValueAtTime(Math.max(-1, Math.min(1, this.sfxPan)), when);
      g.connect(p);
      p.connect(this.sfxGain);
    } else {
      g.connect(this.sfxGain);
    }
    osc.start(when);
    osc.stop(when + dur + release + 0.05);
  }

  private ascend(f1: number, f2: number, dur: number, type: OscillatorType, gain: number, when: number) {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, when);
    osc.frequency.exponentialRampToValueAtTime(f2, when + dur);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.01);
    g.gain.linearRampToValueAtTime(0, when + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  private descend(f1: number, f2: number, dur: number, type: OscillatorType, gain: number, when: number) {
    this.ascend(f1, f2, dur, type, gain, when);
  }

  private hiss: AudioBuffer | null = null;
  private stepped = 0;
  /** A foot on the ground. force: 0 tiptoe, 1 a full sprint, more for a landing. */
  step(ground: Ground, force: number, pan = 0, pitch = 1) {
    const ctx = this.ctx;
    if (!this.inited || !ctx || !this.sfxGain || ctx.currentTime - this.stepped < .06) return;
    const now = this.stepped = ctx.currentTime;
    if (!this.hiss) {
      this.hiss = ctx.createBuffer(1, ctx.sampleRate >> 1, ctx.sampleRate);
      const d = this.hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const out = ctx.createStereoPanner(); out.pan.value = Math.max(-1, Math.min(1, pan)); out.connect(this.sfxGain);
    const loud = .3 + .7 * Math.min(1.6, force), vary = pitch * (.93 + Math.random() * .14);
    for (const [type, freq, q, length, gain, late] of GROUNDS[ground].hiss) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = this.hiss; f.type = type; f.frequency.value = freq * vary; f.Q.value = q;
      g.gain.setValueAtTime(0, now + late); g.gain.linearRampToValueAtTime(gain * loud, now + late + .003);
      g.gain.exponentialRampToValueAtTime(.0004, now + late + length);
      s.connect(f); f.connect(g); g.connect(out); s.start(now + late, Math.random() * .3, length + .02);
    }
    for (const [freq, length, gain] of GROUNDS[ground].tone) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(freq * vary * 1.25, now); o.frequency.exponentialRampToValueAtTime(freq * vary, now + .02);
      g.gain.setValueAtTime(gain * loud, now); g.gain.exponentialRampToValueAtTime(.0004, now + length);
      o.connect(g); g.connect(out); o.start(now); o.stop(now + length + .02);
    }
  }

  private noise(dur: number, when: number, gain: number) {
    if (!this.ctx || !this.sfxGain) return;
    const sr = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * dur));
    const buffer = this.ctx.createBuffer(1, len, sr);
    const ch = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, when);
    src.connect(g);
    g.connect(this.sfxGain);
    src.start(when);
  }

  tempo(theme:ThemeName){return SONGS[theme].bpm;}
  beat(theme:ThemeName,frame:number){
    const m=this.music, live=m?.name===theme && m.playing && this.ctx?.state==='running';
    return (live ? this.ctx!.currentTime-m!.start : frame/60)*SONGS[theme].bpm/60;
  }

  playMelody(theme:ThemeName,step:number,accent=false){
    if(!this.ctx || !this.music || this.ctx.state!=='running' || isMuted())return;
    const m=this.music, now=this.ctx.currentTime, eighth=m.beatSeconds(theme)/2;
    const start=m.name===theme&&m.playing?m.start:now;
    // Always a note of the chord that is sounding, so it can never be wrong.
    const tones=m.chord(theme,(now-start)/eighth/2).map(n=>440*2**((n+24-69)/12)), note=tones[step%3];
    // Immediate touch feedback, with the answering note on a subdivision.
    this.tone(note,accent?.08:.18,'sine',accent?.045:.14,now,.004,.12);
    if(accent)return;
    const reply=start+Math.ceil((now+.07-start)/eighth)*eighth;
    this.tone(step===2?tones[0]*2:note*2,.15,'sine',.075,reply,.01,.16);
    if(step===2)this.tone(tones[0],.26,'triangle',.08,reply,.02,.22);
  }

  /** The song that should be heard, also before the browser allows any sound. */
  private wish: SongName | null = null;
  startMusic(theme: ThemeName) { this.wish = theme; this.music?.play(theme); }
  startTitleMusic() { this.wish = 'title'; this.music?.play('title'); }
  stopTitleMusic() { if (this.wish === 'title') this.wish = null; if (this.music?.name === 'title' || this.music?.name === 'shop') this.music.stop(); }
  /** The shop has a tune of its own; afterwards the title goes on. */
  shopMusic(open: boolean) {
    if (open) this.music?.play('shop');
    else if (this.music?.name === 'shop') this.music.stop();
  }

  stopMusic() {
    this.wish = null;
    this.music?.stop();
    // Grillen-Ambient beenden (z. B. beim Levelwechsel weg vom Wald).
    if (this.cricketTimer !== null) {
      window.clearTimeout(this.cricketTimer);
      this.cricketTimer = null;
    }
    this.cricketLevel = 0;
    if (this.windSource) {
      const src = this.windSource; this.windSource = null; const g = this.windGain; this.windGain = null;
      try { src.stop(); } catch { /* noop */ }
      if (g) g.disconnect();
    }
  }

  /** What a concert needs from the band. Everything also works without sound. */
  readonly gig = {
    prepare: (n: SongName, pace: number) => this.music?.prepare(n, pace),
    ready: (n: SongName, pace: number) => !!this.music?.has(n, pace),
    // A concert goes on without its band rather than not at all.
    cue: (n: SongName, pace: number, at: number) => { try { this.music?.cue(n, pace, at); } catch { this.music?.stop(); } },
    position: () => this.music?.position() ?? null,
    gate: (on: boolean) => this.music?.gate(on),
    drive: (v: number) => this.music?.drive(v),
    stop: () => this.music?.stop(),
  };
  private live() { return !!this.ctx && this.ctx.state === 'running' && !isMuted(); }
  drum(n: number) {
    if (!this.live()) return;
    const t = this.ctx!.currentTime, f = [150, 190, 230, 125][n % 4];
    this.tone(f * 1.7, .05, 'sine', .3, t, .001, .04); this.tone(f, .2, 'sine', .34, t, .001, .16); this.noise(.04, t, .1);
  }
  click(accent: boolean) {
    if (!this.live()) return;
    const t = this.ctx!.currentTime;
    this.tone(accent ? 1960 : 1480, .03, 'triangle', .26, t, .001, .03); this.noise(.02, t, .08);
  }
  applause() {
    if (!this.live()) return;
    const t = this.ctx!.currentTime;
    // Many hands: short bursts, dense at first, then thinning out.
    for (let i = 0; i < 90; i++) { const at = 2.6 * (i / 90) ** 1.3 + Math.random() * .06; this.noise(.02 + Math.random() * .02, t + at, .06 * (1 - at / 3.4)); }
    for (const [f, d] of [[523, 0], [659, .03], [784, .06], [1046, .1]]) this.tone(f, .5, 'triangle', .12, t + d, .004, .5);
  }

  pauseMusic() { this.music?.hold(true); }
  resumeMusic(theme: ThemeName) { this.startMusic(theme); }
}

export const audio = new AudioEngine();

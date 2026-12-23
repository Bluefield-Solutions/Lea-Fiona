import { PadReader, PAD, seats, type PadState } from './gamepad';

export class InputManager {
  keys: Map<string, boolean> = new Map();
  private justPressedKeys: Map<string, boolean> = new Map();
  private previousKeys: Map<string, boolean> = new Map();

  touchLeft = false;
  touchRight = false;
  touchJump = false;
  touchRun = false;
  stickRun = false;
  stickDown = false;
  sprintJumpHeld = false;
  private jumpTap = false;
  private keyEdges = new Set<string>();
  private jumpGrace = 0;
  private pending = new Set<'touchFire'|'touchDash'|'touchSuper'|'touchGrapple'>();

  setAction(key: 'touchFire'|'touchDash'|'touchSuper'|'touchGrapple', pressed: boolean) {
    if (pressed && !this[key]) this.pending.add(key);
    this[key] = pressed;
  }

  // A tap may begin and end between ticks. Consume its leading edge only once.
  setJumpButton(pressed: boolean, sprint = false) {
    if (pressed && !(this.touchJump || this.sprintJumpHeld)) this.jumpTap = true;
    if (sprint) this.sprintJumpHeld = pressed;
    else this.touchJump = pressed;
  }

  // New: dedicated "down" / duck-slide button for the mobile gamepad.
  // Behaves like ArrowDown so the engine's existing `down` getter sees it.
  touchDown = false;
  // Dedicated mobile button to throw a fireball when the player is in
  // fire-mode. Mirrors the keyboard 'F' key.
  touchFire = false;
  touchSuper = false;
  touchJumpJustPressed = false;
  touchFireJustPressed = false;
  touchSuperJustPressed = false;
  touchDash = false;
  touchDashJustPressed = false;
  touchGrapple = false;
  touchGrappleJustPressed = false;
  prevTouchGrapple = false;
  private prevTouchDash = false;
  private prevTouchJump = false;
  private prevTouchFire = false;
  private prevTouchSuper = false;
  // Doppeltipp in eine Richtung = Rennen (Tastatur). Frame-Zähler, Zeitpunkte
  // des letzten Links-/Rechts-Tipps und die aktuell aktive Lauf-Richtung.
  private frame = 0;
  private lastTapLeft = -100;
  private lastTapRight = -100;
  private doubleTapRunDir: 'left' | 'right' | null = null;
  isMobile = false;
  // Listener handles retained so dispose() can detach them on engine
  // shutdown / hot-reload. Avoids leaking duplicate keydown handlers
  // every time the React layer remounts during dev.
  private onKeyDown: (e: KeyboardEvent) => void;
  private onKeyUp: (e: KeyboardEvent) => void;
  private onBlur: () => void;

  constructor() {
    this.isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

    this.onKeyDown = (e: KeyboardEvent) => {
      if (this.suspended || (e.repeat && !this.keys.get(e.key))) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Shift', 'Enter', 'Escape', 'p', 'P',
           'a', 'A', 'd', 'D', 'w', 'W', 's', 'S', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0',
           'm', 'M', 'f', 'F', 'Alt'].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat && !this.keys.get(e.key)) this.keyEdges.add(e.key);
      this.keys.set(e.key, true);
    };
    this.onKeyUp = (e: KeyboardEvent) => {
      this.keys.set(e.key, false);
    };
    this.onBlur = () => this.resetAll();
    // Listen on BOTH window (capture phase) and document so a focused button,
    // overlay div, or iframe-hosted preview doesn't swallow the keydown
    // before it reaches us.
    window.addEventListener('keydown', this.onKeyDown, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  /** Detach all global listeners. Called by GameEngine.stop(). */
  dispose() {
    window.removeEventListener('keydown', this.onKeyDown, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.resetAll();
  }

  suspended = false;

  /** The hero's controller in this tick. */
  private pad: PadState | null = null;
  private readonly padReader = new PadReader();
  private padHeld(...b: number[]) { return !!this.pad && b.some(i => this.pad!.hold[i]); }
  private padPressed(...b: number[]) { return !!this.pad && b.some(i => this.pad!.press[i]); }

  resetAll() {
    this.pad = null;
    this.keys.clear();
    this.previousKeys.clear();
    this.justPressedKeys.clear();
    this.doubleTapRunDir = null;
    this.lastTapLeft = this.lastTapRight = -Infinity;
    this.resetTouchState();
  }

  update() {
    this.pad = this.padReader.read(seats().hero);
    this.justPressedKeys.clear();
    // Preserve taps that begin and end between two simulation ticks.
    for (const key of this.keyEdges) this.justPressedKeys.set(key,true);
    this.keyEdges.clear();
    for (const [key,down] of this.keys) {
      if (down && !this.previousKeys.get(key)) this.justPressedKeys.set(key,true);
    }
    this.previousKeys.clear();
    for (const [key,down] of this.keys) if (down) this.previousKeys.set(key,true);

    const jumpHeld = this.touchJump || this.sprintJumpHeld;
    this.touchJumpJustPressed = this.jumpTap || (jumpHeld && !this.prevTouchJump);
    // A very short tap still clears a low obstacle. Only the jump force
    // sees the minimum hold, so releasing a ring or rope stays immediate.
    if (this.touchJumpJustPressed) this.jumpGrace = 6;
    else if (this.jumpGrace > 0) this.jumpGrace--;
    this.jumpTap = false;
    this.prevTouchJump = jumpHeld;

    this.touchFireJustPressed = this.pending.delete('touchFire') || (this.touchFire && !this.prevTouchFire);
    this.prevTouchFire = this.touchFire;
    this.touchSuperJustPressed = this.pending.delete('touchSuper') || (this.touchSuper && !this.prevTouchSuper);
    this.prevTouchSuper = this.touchSuper;
    this.touchDashJustPressed = this.pending.delete('touchDash') || (this.touchDash && !this.prevTouchDash);
    this.prevTouchDash = this.touchDash;
    this.touchGrappleJustPressed = this.pending.delete('touchGrapple') || (this.touchGrapple && !this.prevTouchGrapple);
    this.prevTouchGrapple = this.touchGrapple;

    // ── Doppeltipp in eine Richtung = Rennen ────────────────────────
    // Zwei schnelle Tipps derselben Richtungstaste aktivieren den Lauf; er
    // hält an, solange die Richtung gehalten wird, und endet beim Loslassen.
    // Reines Halten löst keinen Lauf aus (nur ein justPressed-Ereignis).
    this.frame++;
    const DT_WINDOW = 16; // Frames (~0,27 s) zwischen den beiden Tipps
    const rightTap = this.justPressed('ArrowRight') || this.justPressed('d') || this.justPressed('D');
    const leftTap = this.justPressed('ArrowLeft') || this.justPressed('a') || this.justPressed('A');
    if (rightTap) {
      if (this.frame - this.lastTapRight <= DT_WINDOW) this.doubleTapRunDir = 'right';
      this.lastTapRight = this.frame;
    }
    if (leftTap) {
      if (this.frame - this.lastTapLeft <= DT_WINDOW) this.doubleTapRunDir = 'left';
      this.lastTapLeft = this.frame;
    }
    if (this.doubleTapRunDir === 'right' && !this.right) this.doubleTapRunDir = null;
    if (this.doubleTapRunDir === 'left' && !this.left) this.doubleTapRunDir = null;
  }

  isDown(key: string): boolean {
    return this.keys.get(key) === true;
  }

  justPressed(key: string): boolean {
    return this.justPressedKeys.get(key) === true;
  }

  get left(): boolean {
    return this.isDown('ArrowLeft') || this.isDown('a') || this.isDown('A') || this.touchLeft || (this.pad?.x ?? 0) < -.18;
  }

  get right(): boolean {
    return this.isDown('ArrowRight') || this.isDown('d') || this.isDown('D') || this.touchRight || (this.pad?.x ?? 0) > .18;
  }

  get jump(): boolean {
    return this.isDown('ArrowUp') || this.isDown('w') || this.isDown('W') || this.isDown(' ') || this.touchJump || this.sprintJumpHeld || this.padHeld(PAD.a);
  }

  get sustainJump(): boolean { return this.jump || this.jumpGrace > 0; }

  get jumpPressed(): boolean {
    return this.justPressed('ArrowUp') || this.justPressed('w') || this.justPressed('W') || this.justPressed(' ') || this.touchJumpJustPressed || this.padPressed(PAD.a);
  }

  get down(): boolean {
    return this.isDown('ArrowDown') || this.isDown('s') || this.isDown('S') || this.touchDown || this.stickDown || (this.pad?.y ?? 0) > .6;
  }

  get run(): boolean {
    return this.isDown('Shift') || this.isDown('x') || this.isDown('X') || this.touchRun || this.stickRun || this.sprintJumpHeld || this.doubleTapRunDir !== null
      || this.padHeld(PAD.x, PAD.rt) || !!this.pad?.far;
  }

  get enter(): boolean {
    return this.justPressed('Enter') || this.justPressed(' ');
  }

  get pause(): boolean {
    return this.justPressed('Escape') || this.justPressed('p') || this.justPressed('P') || this.padPressed(PAD.start);
  }

  get muteToggle(): boolean {
    return this.justPressed('m') || this.justPressed('M');
  }

  // Fire-throw key — separate from Run (Shift/X) so sprinting never
  // accidentally launches a fireball.
  get firePressed(): boolean {
    return this.justPressed('f') || this.justPressed('F') || this.touchFireJustPressed || this.padPressed(PAD.b);
  }

  // Superkraft-Auslöser — Tasten Q und Alt + Touch-Button.
  get superPressed(): boolean {
    return this.justPressed('q') || this.justPressed('Q') || this.justPressed('Alt') || this.touchSuperJustPressed || this.padPressed(PAD.y);
  }

  // Dash („Ship it!") — Taste E + Touch-Button.
  get dashPressed(): boolean {
    return this.justPressed('e') || this.justPressed('E') || this.touchDashJustPressed || this.padPressed(PAD.rb);
  }

  // Greifhaken — Taste G + Touch-Button.
  get grapplePressed(): boolean {
    return this.justPressed('g') || this.justPressed('G') || this.touchGrappleJustPressed || this.padPressed(PAD.lb, PAD.lt);
  }
  // Greifhaken gehalten (fürs Schwingen am Seil).
  get grappleHeld(): boolean {
    return this.isDown('g') || this.isDown('G') || this.touchGrapple || this.padHeld(PAD.lb, PAD.lt);
  }

  resetTouchState() {
    this.keyEdges.clear();
    this.pending.clear();
    this.jumpGrace = 0;
    this.stickRun = this.stickDown = this.sprintJumpHeld = this.jumpTap = false;
    this.prevTouchDash = this.prevTouchGrapple = false;
    this.touchLeft = false;
    this.touchRight = false;
    this.touchJump = false;
    this.touchRun = false;
    this.touchDown = false;
    this.touchFire = false;
    this.touchSuper = false;
    this.touchJumpJustPressed = false;
    this.touchFireJustPressed = false;
    this.touchSuperJustPressed = false;
    this.touchDash = false;
    this.touchDashJustPressed = false;
    this.touchGrapple = false;
    this.touchGrappleJustPressed = false;
    this.prevTouchJump = false;
    this.prevTouchFire = false;
    this.prevTouchSuper = false;
  }
}

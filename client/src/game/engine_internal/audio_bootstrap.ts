import { audio } from '../audio';

const gestures = ['keydown', 'pointerdown', 'pointerup', 'touchstart', 'touchend'];

/**
 * Browsers allow sound only after a gesture. The listeners stay for good: a
 * browser may put the sound to sleep again later (another output device, a
 * sleeping laptop), and then the next gesture has to wake it.
 *
 * A button on a controller tries as well. Not every browser counts it as a
 * gesture; onRefused then lets the menu ask for one click.
 */
export function installAudioBootstrap(onRunning: () => void, onRefused: () => void): () => void {
  let heard = false, told = false, timer = 0;
  const check = () => {
    if (heard || !audio.running) return;
    heard = true;
    onRunning();
  };
  const wake = () => {
    if (audio.running) { check(); return; }
    heard = false;
    try { audio.init(); audio.resume(); } catch { return; }
    check();
    setTimeout(check, 50); setTimeout(check, 400);
  };
  const pad = () => {
    if (audio.running) { check(); return; }
    wake();
    clearTimeout(timer);
    timer = window.setTimeout(() => { if (!audio.running && !told) { told = true; onRefused(); } }, 900);
  };
  // Capture phase: a focused button or an overlay cannot swallow the gesture.
  for (const g of gestures) window.addEventListener(g, wake, true);
  window.addEventListener('lf-pad', pad);
  return () => {
    clearTimeout(timer);
    for (const g of gestures) window.removeEventListener(g, wake, true);
    window.removeEventListener('lf-pad', pad);
  };
}

import { getSettings } from '../../game/storage';

export function formatTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = t % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function isTouchDevice(): boolean {
  return typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
}

// Vibration is gated by the per-profile setting so a parent can silence
// haptics without muting audio. Reads settings on every call — cheap.
export function vibrate(ms: number) {
  try {
    if (!getSettings().vibration) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch { /* ignore */ }
}

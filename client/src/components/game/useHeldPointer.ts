import { useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';

interface Hold {
  move?: (event: PointerEvent) => void;
  release: () => void;
}

// Only a real press owns a gesture. A swipe across the pad from elsewhere
// must never create one. Window listeners cover capture failures on iOS.
export function useHeldPointer(begin: (event: ReactPointerEvent<HTMLElement>) => Hold | undefined) {
  const active = useRef(new Map<number, () => void>());
  useLayoutEffect(() => () => {
    for (const release of active.current.values()) release();
  }, []);

  return (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const { pointerId, currentTarget, pointerType } = event;
    active.current.get(pointerId)?.();
    const hold = begin(event);
    if (!hold) return;
    event.preventDefault();
    const finish = () => {
      if (!active.current.delete(pointerId)) return;
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
      currentTarget.removeEventListener('lostpointercapture', end);
      window.removeEventListener('touchend', lastTouch, true);
      window.removeEventListener('touchcancel', lastTouch, true);
      window.removeEventListener('blur', finish);
      window.removeEventListener('pagehide', finish);
      window.removeEventListener('orientationchange', finish);
      document.removeEventListener('visibilitychange', finish);
      hold.release();
    };
    const end = (e: PointerEvent) => { if (e.pointerId === pointerId) finish(); };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (!(e.buttons & 1)) finish();
      else hold.move?.(e);
    };
    const lastTouch = (e: TouchEvent) => {
      if (pointerType === 'touch' && !e.touches.length) finish();
    };
    active.current.set(pointerId, finish);
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    currentTarget.addEventListener('lostpointercapture', end);
    window.addEventListener('touchend', lastTouch, true);
    window.addEventListener('touchcancel', lastTouch, true);
    window.addEventListener('blur', finish);
    window.addEventListener('pagehide', finish);
    window.addEventListener('orientationchange', finish);
    document.addEventListener('visibilitychange', finish);
    try { currentTarget.setPointerCapture(pointerId); } catch { /* window fallback */ }
  };
}

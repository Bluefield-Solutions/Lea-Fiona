import { useRef } from 'react';
import type { InputManager } from '../../game/input';
import { useHeldPointer } from './useHeldPointer';

export function ThumbStick({ input }: { input: InputManager }) {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const held = useRef(false);
  const press = useHeldPointer(event => {
    if (held.current) return;
    held.current = true;
    const wheel = base.current!, handle = knob.current!;
    const rect = wheel.getBoundingClientRect();
    const radius = rect.width / 2;
    const cx = rect.left + radius, cy = rect.top + radius;
    // Touch the rim to run immediately, or start a floating stick elsewhere.
    const floating = Math.hypot(event.clientX - cx, event.clientY - cy) > radius + 5;
    const x = floating ? event.clientX : cx, y = floating ? event.clientY : cy;
    wheel.style.transform = `translate3d(${x-cx}px,${y-cy}px,0)`;
    wheel.dataset.active = 'true';

    const move = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
      const dx = clientX - x, dy = clientY - y;
      const scale = Math.min(1, .61 * radius / (Math.hypot(dx, dy) || 1));
      handle.style.transform = `translate3d(${dx*scale}px,${dy*scale}px,0)`;
      // Hysteresis keeps a resting thumb from toggling walk/run or duck.
      const ax = Math.abs(dx);
      input.touchLeft = dx < -(input.touchLeft ? 5 : 10);
      input.touchRight = dx > (input.touchRight ? 5 : 10);
      input.stickDown = dy > (input.stickDown ? 14 : 23) && dy > ax * .85;
      input.stickRun = ax >= radius * (input.stickRun ? .47 : .62);
      wheel.dataset.run = String(input.stickRun);
    };
    move(event);
    return {
      move,
      release: () => {
        held.current = input.touchLeft = input.touchRight = input.stickDown = input.stickRun = false;
        wheel.style.transform = handle.style.transform = '';
        delete wheel.dataset.active;
        delete wheel.dataset.run;
      },
    };
  });
  return (
    <div data-testid="touch-stick-zone" className="lf-stick-zone" onPointerDown={press}>
      <div ref={base} data-testid="touch-wheel" className="lf-wheel" aria-label="Daumenrad">
        <span aria-hidden="true">‹</span><span aria-hidden="true">›</span>
        <div ref={knob} className="lf-knob" />
      </div>
    </div>
  );
}

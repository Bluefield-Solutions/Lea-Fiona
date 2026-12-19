import React from 'react';
import { useHeldPointer } from './useHeldPointer';
import type { PadProps } from './types';

export function HudButton({
  children, onClick, testId, title, ariaLabel,
}: {
  children: React.ReactNode;
  onClick: () => void;
  testId: string;
  title?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      title={title}
      aria-label={ariaLabel ?? title}
      onClick={onClick}
      style={{
        background: 'rgba(0,0,0,0.55)',
        color: '#fff',
        border: '1px solid rgba(255,255,255,0.3)',
        borderRadius: 10,
        width: 46,
        height: 46,
        fontSize: 20,
        cursor: 'pointer',
        touchAction: 'manipulation',
        WebkitTapHighlightColor: 'transparent',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </button>
  );
}

export function PrimaryButton({ children, onClick, testId }: { children: React.ReactNode; onClick: () => void; testId: string }) {
  return (
    <button
      className="lf-primary"
      type="button"
      data-testid={testId}
      onClick={onClick}
      style={{
        display: 'block',
        margin: '8px auto',
        padding: '10px 22px',
        background: '#FFD700',
        color: '#1a1a1a',
        border: 'none',
        borderRadius: 8,
        fontFamily: 'monospace',
        fontWeight: 'bold',
        fontSize: 14,
        cursor: 'pointer',
        minWidth: 220,
      }}
    >
      {children}
    </button>
  );
}

type Direction = (id: number, down: boolean) => void;
const directions = new WeakMap<Element, Direction>();

export function PadButton({ children, testId, small, onActivate }: PadProps) {
  const [pressed, setPressed] = React.useState(false);
  const pointers = React.useRef(new Set<number>());
  const ref = React.useRef<HTMLButtonElement>(null);
  const direction = /-(left|right|down)$/.test(testId);
  const activate = React.useRef(onActivate);
  activate.current = onActivate;
  const set = React.useCallback<Direction>((id, down) => {
    const ids = pointers.current;
    const active = ids.size > 0;
    if (down) ids.add(id);
    else ids.delete(id);
    if (active === (ids.size > 0)) return;
    setPressed(down);
    activate.current(down);
  }, []);
  React.useLayoutEffect(() => {
    if (!direction) return;
    const button = ref.current!;
    directions.set(button, set);
    return () => { directions.delete(button); };
  }, [direction, set]);

  const press = useHeldPointer(({ pointerId, currentTarget }) => {
    let target: Direction | undefined = set;
    target(pointerId, true);
    return {
      move: direction ? (e) => {
        const button = document.elementFromPoint(e.clientX, e.clientY)?.closest('button');
        const next = button && button.parentElement === currentTarget.parentElement
          ? directions.get(button) : undefined;
        if (target === next) return;
        target?.(pointerId, false);
        target = next;
        target?.(pointerId, true);
      } : undefined,
      release: () => target?.(pointerId, false),
    };
  });
  return (
    <button
      ref={ref}
      type="button"
      data-testid={testId}
      data-pressed={pressed ? 'true' : 'false'}
      aria-label={testId.replace('button-touch-', '')}
      onPointerDown={press}
      style={{
        width: small ? 72 : 92,
        height: small ? 72 : 92,
        borderRadius: '50%',
        background: pressed ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.6)',
        color: pressed ? '#000' : '#fff',
        border: pressed ? '2px solid rgba(255,255,255,0.95)' : '2px solid rgba(255,255,255,0.45)',
        boxShadow: pressed ? 'inset 0 2px 6px rgba(0,0,0,0.35)' : 'none',
        transform: pressed ? 'scale(0.94)' : 'scale(1)',
        transition: 'transform 60ms ease-out, background 60ms ease-out',
        fontSize: small ? 15 : 28,
        fontFamily: 'monospace',
        fontWeight: 'bold',
        cursor: 'pointer',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      {children}
    </button>
  );
}

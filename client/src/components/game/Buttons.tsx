import React from 'react';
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

export function PadButton({ children, testId, small, onActivate }: PadProps) {
  const [pressed, setPressed] = React.useState(false);
  const pointers = React.useRef(new Set<number>());
  const direction = /-(left|right|down)$/.test(testId);
  const set = (id: number, down: boolean) => {
    const ids = pointers.current;
    const active = ids.size > 0;
    if (down) ids.add(id);
    else ids.delete(id);
    if (active === (ids.size > 0)) return;
    setPressed(down);
    onActivate(down);
  };
  React.useEffect(() => {
    // The parent also clears engine input on focus changes.
    const clear = () => { pointers.current.clear(); setPressed(false); };
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', clear);
    };
  }, []);
  return (
    <button
      type="button"
      data-testid={testId}
      data-pressed={pressed ? 'true' : 'false'}
      aria-label={testId.replace('button-touch-', '')}
      onPointerDown={(e) => {
        set(e.pointerId, true);
        // Let the thumb slide between directions. Action buttons retain
        // implicit touch capture so a jump can be held through a swipe.
        if (direction && e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        e.preventDefault();
      }}
      onPointerUp={(e) => { set(e.pointerId, false); e.preventDefault(); }}
      onPointerCancel={(e) => set(e.pointerId, false)}
      onPointerLeave={(e) => set(e.pointerId, false)}
      onPointerEnter={(e) => {
        if (direction && (e.buttons & 1)) set(e.pointerId, true);
      }}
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

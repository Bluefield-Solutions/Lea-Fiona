import { useEffect, useRef, useState } from 'react';
import type { Settings } from '../../game/storage';
import { HAT, heldCodes, learning, PAD, padActions, padPlan, pads, seats, usedPads, type PadAction } from '../../game/gamepad';

const names: Record<PadAction, string> = {
  left: 'Links', right: 'Rechts', up: 'Hoch', down: 'Runter',
  jump: 'Springen', power: 'Kraft-Knopf', run: 'Rennen', super: 'Superkraft', dash: 'Sausen', hook: 'Greifhaken',
};
const printed = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Zurück', 'Start', 'Linker Stick', 'Rechter Stick',
  'Steuerkreuz hoch', 'Steuerkreuz runter', 'Steuerkreuz links', 'Steuerkreuz rechts'];
const sides = ['hoch', 'rechts', 'runter', 'links'];
function title(code: number, known: boolean) {
  if (code >= HAT) return `Steuerkreuz ${sides[code - HAT]}`;
  if (code >= 100) {
    const axis = (code - 100) >> 1, plus = code & 1;
    return axis < 2 ? `Stick ${axis ? plus ? 'runter' : 'hoch' : plus ? 'rechts' : 'links'}` : `Achse ${axis + 1} ${plus ? '+' : '−'}`;
  }
  return known && printed[code] || `Knopf ${code + 1}`;
}
const isWay = (a: PadAction) => padActions.indexOf(a) < 4;

/** Which button does what. Choose a line, then press the button on the pad. */
export function PadPanel({ settings, onChange }: { settings: Settings; onChange: (p: Partial<Settings>) => void }) {
  const [live, setLive] = useState({ count: pads().length, name: '', known: false, now: '' });
  // The lines still to be learned, one after the other.
  const [todo, setTodo] = useState<PadAction[]>([]);
  const wait = todo[0];
  const latest = useRef(settings.padButtons); latest.current = settings.padButtons;
  const still = useRef(new Map<number, readonly number[]>());

  // What the game hears right now: shows at once whether a pad arrives.
  useEffect(() => {
    let last = '';
    const look = () => {
      const all = pads(), pad = seats().hero ?? usedPads()[0], known = pad ? pad.mapping === 'standard' : all.some(p => p.mapping === 'standard');
      const now = pad ? Object.keys(heldCodes(pad)).map(c => title(+c, known)).slice(0, 3).join(', ') : '';
      const next = { count: all.length, name: pad?.id.replace(/\s*\(.*$/, '').slice(0, 40) ?? '', known, now }, key = JSON.stringify(next);
      if (key !== last) { last = key; setLive(next); }
    };
    look();
    const timer = window.setInterval(look, 60);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!wait) return;
    learning.start();
    // Whoever chose the line with the pad still holds a button: first all up.
    let raf = 0, free = false, before = '', since = Date.now();
    const end = Date.now() + 10000, next = () => setTodo(t => t.slice(1));
    const look = () => {
      raf = requestAnimationFrame(look);
      const now = Date.now(), all = pads();
      for (const p of all) if (!still.current.has(p.index)) still.current.set(p.index, [...p.axes]);
      const off = (p: Gamepad, i: number) => Math.abs((p.axes[i] ?? 0) - (still.current.get(p.index)?.[i] ?? 0));
      const pressed = all.some(p => p.buttons.some(b => b.pressed)), pushed = all.some(p => p.axes.some((_, i) => off(p, i) > .3));
      const key = all.map(p => p.axes.map(v => v.toFixed(1))).join();
      if (key !== before) { before = key; since = now; }
      if (now > end) { next(); return; }
      if (!free) {
        // An axis that stays put for a while simply rests there.
        if (!pressed && pushed && now - since > 1500) for (const p of all) still.current.set(p.index, [...p.axes]);
        free = !pressed && !pushed; return;
      }
      for (const pad of all) {
        const code = Object.keys(heldCodes(pad)).map(Number).find(c => {
          if (c < 100) return !(pad.mapping === 'standard' && c === PAD.start);
          return off(pad, c >= HAT ? 9 : (c - 100) >> 1) > .5;
        });
        if (code === undefined) continue;
        // Two jobs on one button would get in each other's way: swap them.
        const plan = { ...padPlan, ...latest.current }, other = padActions.find(a => a !== wait && plan[a] === code);
        latest.current = { ...latest.current, [wait]: code, ...(other ? { [other]: plan[wait] } : {}) };
        onChange({ padButtons: latest.current });
        next(); return;
      }
    };
    raf = requestAnimationFrame(look);
    return () => { cancelAnimationFrame(raf); learning.stop(); };
  }, [wait]);

  const begin = (list: PadAction[]) => { still.current.clear(); setTodo(list); };
  const plan = { ...padPlan, ...settings.padButtons };
  const line = (a: PadAction) => <div className="lf-row" key={a}><span>{names[a]}</span>
    <button type="button" data-testid={`pad-${a}`} aria-pressed={wait === a} onClick={() => begin(wait === a ? [] : [a])}>
      {wait === a ? 'Jetzt drücken …' : isWay(a) && settings.padButtons[a] === undefined ? 'Steuerkreuz oder Stick' : title(plan[a], live.known)}</button></div>;
  return <div className="lf-pad" data-testid="pad-panel">
    <h3 className="lf-head">Controller</h3>
    {!live.count ? <p>Controller anstecken und einen Knopf drücken. Dann lassen sich hier die Knöpfe festlegen.</p> : <>
      <p data-testid="pad-live">{live.name ? <>Erkannt: <b>{live.name}</b>. Gedrückt: <b>{live.now || 'nichts'}</b></> : 'Drück einen Knopf am Controller.'}</p>
      <p>Zeile antippen, dann am Controller drücken, was es sein soll.</p>
      <div className="lf-pad-tools">
        <button type="button" data-testid="pad-all" aria-pressed={todo.length > 1} onClick={() => begin(todo.length ? [] : padActions)}>
          {todo.length > 1 ? `${names[wait]} drücken …` : 'Alle nacheinander'}</button>
        {Object.keys(settings.padButtons).length > 0 && <button type="button" data-testid="pad-reset" onClick={() => { begin([]); onChange({ padButtons: {} }); }}>Wie am Anfang</button>}
      </div>
      <div className="lf-pad-lines">{padActions.map(line)}</div>
      <p>Rennen geht auch so: zweimal in eine Richtung tippen und halten. An Seil und Ranke klettert Hoch, Springen lässt los. Der Kraft-Knopf nimmt, was die Figur gerade kann: Feuer, sonst Superkraft, sonst Sausen.</p>
    </>}
  </div>;
}

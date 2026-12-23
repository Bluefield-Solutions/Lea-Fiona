import { useRef, useState } from 'react';
import { applyBackup, exportSave, hasReplacedSave, readBackup, safeLocalGet, safeLocalSet, undoBackup, type SaveData } from '../../game/storage';

const day = (iso: string) => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleDateString('de-DE'); };
const content = (s: SaveData) => s.profiles.map(p => `${p.name} (Welt ${Math.max(p.unlockedLevels, p.settings.mathUnlocked)}, ${p.totalCoins} Münzen)`).join(', ');

/** The save lives in this browser only. A file keeps it safe or takes it to another device. */
export function SaveKeeper({ onChanged }: { onChanged: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<{ save: SaveData; saved: string } | null>(null);
  const [note, setNote] = useState('');
  const [old, setOld] = useState(hasReplacedSave);

  const keep = async () => {
    const name = `lea-und-fiona-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([exportSave()], name, { type: 'application/json' });
    // Phones and tablets offer "save to files" or another device.
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); setNote('Sicherung übergeben.'); return; }
      catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    setNote(`Datei „${name}“ erstellt. Sie liegt bei den Downloads.`);
  };
  const read = async (file?: File) => {
    if (!file) return;
    const got = file.size < 2e6 ? readBackup(await file.text()) : null;
    setFound(got);
    setNote(got ? '' : 'Das ist keine Sicherung aus diesem Spiel. Es wurde nichts geändert.');
  };
  const changed = (text: string) => { setFound(null); setOld(hasReplacedSave()); setNote(text); onChanged(); };

  return <section data-testid="save-keeper">
    <h3 className="lf-head">Spielstand sichern</h3>
    <p className="lf-tip">Der Spielstand liegt nur in diesem Browser. Eine Datei schützt ihn und bringt ihn auf ein anderes Gerät.</p>
    <div className="lg-row">
      <button type="button" className="lf-small" data-testid="button-save-export" onClick={keep}>Sichern</button>
      <button type="button" className="lf-small" data-tone="calm" data-testid="button-save-import" onClick={() => input.current?.click()}>Zurückholen</button>
      {old && !found && <button type="button" className="lf-small" data-tone="calm" data-testid="button-save-undo"
        onClick={() => changed(undoBackup() ? 'Der vorige Spielstand ist wieder da.' : 'Der vorige Spielstand ließ sich nicht lesen.')}>Rückgängig</button>}
      <input ref={input} type="file" accept=".json,application/json" hidden data-testid="input-save-file"
        onChange={e => { void read(e.target.files?.[0]); e.target.value = ''; }}/>
    </div>
    {found && <div data-testid="save-found" className="lg-found">
      <p>Sicherung{day(found.saved) && ` vom ${day(found.saved)}`}: {content(found.save)}. Sie ersetzt alle Profile auf diesem Gerät.</p>
      <div className="lg-row">
        <button type="button" className="lf-small" data-testid="button-save-replace" onClick={() => { applyBackup(found.save); changed('Der gesicherte Spielstand ist da.'); }}>Ersetzen</button>
        <button type="button" className="lf-small" data-tone="calm" onClick={() => setFound(null)}>Abbrechen</button>
      </div>
    </div>}
    <p role="status" data-testid="save-note" className="lf-tip">{note}</p>
  </section>;
}

const HINT = 'lf_home_hint';
const inSafariTab = () => {
  const n = navigator as Navigator & { standalone?: boolean };
  return n.standalone === false && location.protocol.startsWith('http');
};
/** Safari may delete what a page has stored after a week without a visit. */
export function HomeHint() {
  const [open, setOpen] = useState(() => inSafariTab() && !safeLocalGet(HINT));
  if (!open) return null;
  return <div className="lg-hint" data-testid="home-hint">
    <span>Tipp: Tippe auf „Teilen“ und dann „Zum Home-Bildschirm“. So ist euer Spielstand besser geschützt.</span>
    <button type="button" className="lf-small" onClick={() => { safeLocalSet(HINT, '1'); setOpen(false); }}>Alles klar</button>
  </div>;
}

/** Ask the browser to keep the save. Firefox would show a question, so not there. */
export function keepStorage() {
  if (/firefox/i.test(navigator.userAgent)) return;
  try { void navigator.storage?.persist?.().catch(() => undefined); } catch { /* not available */ }
}

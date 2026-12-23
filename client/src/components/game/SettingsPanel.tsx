import type { Settings } from '../../game/storage';
import { AdventureIcon } from './AdventureIcon';

type SettingsProps = {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
};

export function ControlChoice({ settings, onChange, quick }: SettingsProps & { quick?: boolean }) {
  const stick = settings.touchControl === 'stick';
  return (
    <div role="group" aria-label="Steuerung" className="lf-control-choice">
      <div>Steuerung</div>
      {(['stick', 'buttons'] as const).map(mode => (
        <button type="button" key={mode} aria-pressed={settings.touchControl === mode}
          data-testid={`${quick ? 'quick' : 'quality'}-${mode}`}
          onClick={() => onChange({ touchControl: mode })}>
          <AdventureIcon name={mode === 'stick' ? 'wheel' : 'keys'}/>
          {mode === 'stick' ? 'Daumenrad' : 'Tasten'}
        </button>
      ))}
      <small>{stick ? 'Leicht ziehen zum Gehen, weiter ziehen zum Rennen.'
        : 'Zum Rennen zweimal in eine Richtung tippen und halten.'}</small>
    </div>
  );
}

export function SettingsPanel({ settings, onChange }: SettingsProps) {
  return (
    <div data-testid="settings-panel" style={{ textAlign: 'left', marginBottom: 12 }}>
      <ControlChoice settings={settings} onChange={onChange} />
      <SliderRow
        testId="slider-music-volume"
        label="Musik"
        value={settings.musicVolume}
        onChange={(v) => onChange({ musicVolume: v })}
      />
      <SliderRow
        testId="slider-sfx-volume"
        label="Effekte"
        value={settings.sfxVolume}
        onChange={(v) => onChange({ sfxVolume: v })}
      />
      <ToggleRow testId="settings-duo" label="Zu zweit mit Funkel" checked={settings.duo} onChange={(duo) => onChange({ duo })} />
      <ToggleRow
        testId="toggle-screen-shake"
        label="Bildschirm-Wackeln"
        checked={settings.screenShake}
        onChange={(v) => onChange({ screenShake: v })}
      />
      <ToggleRow
        testId="toggle-reduced-motion"
        label="Bewegung reduzieren (ruhiger)"
        checked={settings.reducedMotion}
        onChange={(v) => onChange({ reducedMotion: v })}
      />
      <ToggleRow
        testId="toggle-stadt-gewitter"
        label="Stadt: Blitze & Donner"
        checked={settings.stadtGewitter}
        onChange={(v) => onChange({ stadtGewitter: v })}
      />
      <SliderRow
        testId="slider-grillen"
        label="Wald: Grillen in der Nacht"
        value={settings.grillenDichte}
        onChange={(v) => onChange({ grillenDichte: v })}
      />
      <SliderRow
        testId="slider-regen-dichte"
        label="Stadt: Regen-Stärke"
        value={settings.regenDichte}
        onChange={(v) => onChange({ regenDichte: v })}
      />
      <SliderRow
        testId="slider-stadt-effekte"
        label="Stadt: Effekt-Stärke"
        value={settings.stadtEffekte}
        onChange={(v) => onChange({ stadtEffekte: v })}
      />
      <ToggleRow
        testId="toggle-vibration"
        label="Vibration (Mobile)"
        checked={settings.vibration}
        onChange={(v) => onChange({ vibration: v })}
      />
      <SegmentRow
        label="Grafik"
        value={settings.quality}
        options={[['auto', 'Auto'], ['low', 'Niedrig'], ['mid', 'Mittel'], ['high', 'Hoch']]}
        onChange={(v) => onChange({ quality: v as Settings['quality'] })}
      />
      <ToggleRow
        testId="toggle-webgl-post"
        label="Leucht-Effekt"
        checked={settings.webglPost}
        onChange={(v) => onChange({ webglPost: v })}
      />
      <ToggleRow
        testId="toggle-dynamic-light"
        label="Dynamisches Licht (experimentell)"
        checked={settings.dynamicLight}
        onChange={(v) => onChange({ dynamicLight: v })}
      />
      <ToggleRow testId="toggle-debug" label="Bildrate anzeigen" checked={settings.showDebug} onChange={(v) => onChange({ showDebug: v })} />
      {/* Paket 3 · Fairness: Assist-/Hilfe-Optionen für kleine Kinder klar
          gruppiert und sichtbar, damit Eltern sie schnell finden. */}
      <SectionHeader title="Hilfe für kleine Kinder" />
      <ToggleRow
        testId="toggle-assist-invincible"
        label="Unverwundbar (kein Schaden)"
        checked={settings.assistInvincible}
        onChange={(v) => onChange({ assistInvincible: v })}
      />
      <SegmentRow
        label="Spieltempo"
        value={String(settings.assistGameSpeed)}
        options={[['0.5', 'Langsam'], ['0.75', 'Ruhig'], ['1', 'Normal']]}
        onChange={(v) => onChange({ assistGameSpeed: parseFloat(v) })}
      />
      <div className="lf-tip">
        Tipp: „Unverwundbar" verhindert Schaden durch Gegner und Fallen — ideal
        für die Kleinsten. Bei einem Sturz geht es sanft am Checkpoint weiter.
      </div>
      {/* Fix B-12: Der Test-/Dev-Schalter „Alle Welten freischalten" ist im
          ausgelieferten Spiel ausgeblendet (kein „(Test)"-Schalter im Player-
          UI). In der Entwicklungs-Umgebung oder mit URL-Anker #dev bleibt er
          erreichbar, damit späte Welten weiter getestet werden können. */}
      {DEV_UNLOCK_VISIBLE && (
        <ToggleRow
          testId="toggle-unlock-all-worlds"
          label="Alle Welten freischalten (Dev)"
          checked={settings.unlockAllWorlds}
          onChange={(v) => onChange({ unlockAllWorlds: v })}
        />
      )}
    </div>
  );
}

// Nur in Dev-Builds oder mit #dev im URL-Anker sichtbar (Release-UI bleibt sauber).
const DEV_UNLOCK_VISIBLE: boolean =
  (typeof import.meta !== 'undefined' && !!(import.meta as { env?: { DEV?: boolean } }).env?.DEV)
  || (typeof window !== 'undefined' && window.location.hash.toLowerCase().includes('dev'));

function SectionHeader({ title }: { title: string }) {
  return <h3 className="lf-head">{title}</h3>;
}

function SegmentRow({ label, value, options, onChange }: {
  label: string; value: string; options: [string, string][]; onChange: (v: string) => void;
}) {
  return (
    <div className="lf-row"><span>{label}</span>
      <div className="lf-segment" role="group" aria-label={label}>
        {options.map(([val, lbl]) => <button key={val} type="button" data-testid={`quality-${val}`} aria-pressed={value === val} onClick={() => onChange(val)}>{lbl}</button>)}
      </div>
    </div>
  );
}

export function SliderRow({ testId, label, value, onChange }: { testId: string; label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="lf-row"><span>{label}</span>
      <input type="range" min={0} max={1} step={0.05} value={value} data-testid={testId} aria-label={label} onChange={(e) => onChange(parseFloat(e.target.value))} />
      <output>{Math.round(value * 100)}%</output>
    </label>
  );
}

export function ToggleRow({ testId, label, checked, onChange }: { testId: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="lf-row"><span style={{ flex: 1 }}>{label}</span>
      <input type="checkbox" checked={checked} data-testid={testId} aria-label={label} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

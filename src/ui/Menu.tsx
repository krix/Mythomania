import type { AiLevel } from "../engine/types";

export interface Settings {
  aiLevel: AiLevel;
  roundLimit: number | null;
}

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  onStart: () => void;
}

const LEVELS: { id: AiLevel; label: string; hint: string }[] = [
  { id: "lehrling", label: "Lehrling", hint: "wählt zufällig" },
  { id: "held", label: "Held", hint: "wählt immer den höchsten Wert" },
];

const LIMITS: { value: number | null; label: string }[] = [
  { value: 30, label: "Schnell (30 Runden)" },
  { value: 60, label: "Normal (60 Runden)" },
  { value: null, label: "Ohne Limit" },
];

export function Menu({ settings, onChange, onStart }: Props) {
  return (
    <div className="menu">
      <h1 className="logo">
        Mytho<span>Mania</span>
      </h1>
      <p className="tagline">Das Quartett-Duell der griechischen Sagen</p>

      <section className="panel">
        <h2>Gegner</h2>
        <div className="choices">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              type="button"
              className={settings.aiLevel === l.id ? "choice active" : "choice"}
              onClick={() => onChange({ ...settings, aiLevel: l.id })}
            >
              <strong>{l.label}</strong>
              <small>{l.hint}</small>
            </button>
          ))}
        </div>

        <h2>Spieldauer</h2>
        <div className="choices">
          {LIMITS.map((l) => (
            <button
              key={String(l.value)}
              type="button"
              className={settings.roundLimit === l.value ? "choice active" : "choice"}
              onClick={() => onChange({ ...settings, roundLimit: l.value })}
            >
              <strong>{l.label}</strong>
            </button>
          ))}
        </div>

        <button type="button" className="primary" onClick={onStart}>
          Spiel starten
        </button>
      </section>

      <details className="panel rules">
        <summary>So wird gespielt</summary>
        <ol>
          <li>Ihr bekommt je 16 Karten. Du siehst nur deine oberste Karte.</li>
          <li>Wer am Zug ist, wählt einen Wert. Die höhere Zahl gewinnt beide Karten.</li>
          <li>Wer eine Runde gewinnt, wählt als Nächstes.</li>
          <li>Bei Gleichstand wandern beide Karten in den Topf. Wer die nächste Runde gewinnt, bekommt ihn dazu.</li>
          <li>Wer alle Karten hat, gewinnt. Beim Rundenlimit gewinnt, wer mehr Karten hat.</li>
        </ol>
      </details>
      <p className="version">Version {__APP_VERSION__}</p>
    </div>
  );
}

import { STARTER_DECKS } from "../duel/data";
import type { AiLevel } from "../engine/types";

export type Mode = "duel" | "quick";

export interface Settings {
  mode: Mode;
  deck: string;
  aiLevel: AiLevel;
  roundLimit: number | null;
}

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  onStart: () => void;
  onCards: () => void;
}

const LEVELS: Record<Mode, { id: AiLevel; label: string; hint: string }[]> = {
  quick: [
    { id: "lehrling", label: "Lehrling", hint: "wählt zufällig" },
    { id: "held", label: "Held", hint: "wählt immer den höchsten Wert" },
  ],
  duel: [
    { id: "lehrling", label: "Lehrling", hint: "spielt einfach seine stärkste Karte" },
    { id: "held", label: "Held", hint: "nutzt Verstärkung und spart Ambrosia" },
  ],
};

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: "duel", label: "Heldenduell", hint: "Deck, Arenen, Ambrosia" },
  { id: "quick", label: "Schnelles Spiel", hint: "klassisches Quartett" },
];

const LIMITS: { value: number | null; label: string }[] = [
  { value: 30, label: "Schnell (30 Runden)" },
  { value: 60, label: "Normal (60 Runden)" },
  { value: null, label: "Ohne Limit" },
];

export function Menu({ settings, onChange, onStart, onCards }: Props) {
  return (
    <div className="menu">
      <h1 className="logo">
        Mytho<span>Mania</span>
      </h1>
      <p className="tagline">Kartenduelle der griechischen Sagen</p>

      <section className="panel">
        <div className="choices modes">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={settings.mode === m.id ? "choice active" : "choice"}
              onClick={() => onChange({ ...settings, mode: m.id })}
            >
              <strong>{m.label}</strong>
              <small>{m.hint}</small>
            </button>
          ))}
        </div>

        {settings.mode === "duel" && (
          <>
            <h2>Dein Deck</h2>
            <div className="choices">
              {STARTER_DECKS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={settings.deck === d.id ? "choice active" : "choice"}
                  onClick={() => onChange({ ...settings, deck: d.id })}
                >
                  <strong>{d.name}</strong>
                  <small>{d.description}</small>
                </button>
              ))}
            </div>
          </>
        )}

        <h2>Gegner</h2>
        <div className="choices">
          {LEVELS[settings.mode].map((l) => (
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

        {settings.mode === "quick" && (
          <>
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
          </>
        )}

        <button type="button" className="primary" onClick={onStart}>
          {settings.mode === "duel" ? "Duell starten" : "Spiel starten"}
        </button>
      </section>

      <button type="button" className="panel lex-link" onClick={onCards}>
        📜 Alle Karten und ihre Legenden
      </button>

      <details className="panel rules">
        <summary>So wird gespielt</summary>
        {settings.mode === "duel" ? (
          <ol>
            <li>Jede Runde wird eine Arena aufgedeckt. Sie bestimmt, welcher Wert zählt, manchmal mit Bonus.</li>
            <li>Ihr spielt gleichzeitig einen Champion aus eurer Hand. Er kostet Ambrosia: 1 bis 4 je nach Seltenheit.</li>
            <li>Ambrosia: Runde 1 hast du 2, dann jede Runde eine mehr, höchstens 5.</li>
            <li>Eine zweite Karte aus demselben Reich oder derselben Klasse kann als Verstärkung +10 geben.</li>
            <li>Der höhere Wert gewinnt einen Lorbeer. Bei Gleichstand zählt die nächste Runde doppelt.</li>
            <li>Wer zuerst 4 Lorbeeren hat, gewinnt. Nach 7 Runden gewinnt, wer mehr hat.</li>
            <li>Viele Karten haben eine Fähigkeit (★). Tippe auf „i“, um sie zu lesen.</li>
          </ol>
        ) : (
          <ol>
            <li>Ihr bekommt je 16 Karten. Du siehst nur deine oberste Karte.</li>
            <li>Wer am Zug ist, wählt einen Wert. Die höhere Zahl gewinnt beide Karten.</li>
            <li>Wer eine Runde gewinnt, wählt als Nächstes.</li>
            <li>Bei Gleichstand wandern beide Karten in den Topf. Wer die nächste Runde gewinnt, bekommt ihn dazu.</li>
            <li>Wer alle Karten hat, gewinnt. Beim Rundenlimit gewinnt, wer mehr Karten hat.</li>
          </ol>
        )}
      </details>
      <p className="version">Version {__APP_VERSION__}</p>
    </div>
  );
}

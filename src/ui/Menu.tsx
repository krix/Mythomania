import { useState } from "react";
import { SoundToggle } from "./SoundToggle";
import { STARTER_DECKS } from "../duel/data";
import type { AiLevel } from "../engine/types";
import { Icon } from "./Icon";

export type Mode = "duel" | "odyssee" | "quick" | "chain" | "schlacht";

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
  /** Gespeicherter Odyssee-Lauf vorhanden. */
  hasRun: boolean;
  onNewRun: () => void;
}

const LEVELS: Record<Mode, { id: AiLevel; label: string; hint: string }[]> = {
  quick: [
    { id: "lehrling", label: "Lehrling", hint: "wählt zufällig" },
    { id: "held", label: "Held", hint: "wählt immer den höchsten Wert" },
  ],
  odyssee: [],
  schlacht: [],
  chain: [
    { id: "lehrling", label: "Lehrling", hint: "wählt manchmal zufällig" },
    { id: "held", label: "Held", hint: "antwortet gezielt" },
  ],
  duel: [
    { id: "lehrling", label: "Lehrling", hint: "spielt einfach seine stärkste Karte" },
    { id: "held", label: "Held", hint: "nutzt Verstärkung und spart Ambrosia" },
  ],
};

const MODES: { id: Mode; label: string; hint: string; icon: string; image: string; card: string }[] = [
  { id: "duel", label: "Heldenduell", hint: "Deck, Arenen, Ambrosia", icon: "swords", image: "arenas/olympische-spiele", card: "achilleus" },
  { id: "odyssee", label: "Odyssee", hint: "Irrfahrt mit wachsendem Deck", icon: "boat", image: "arenas/kyklopenhoehle", card: "polyphem" },
  { id: "schlacht", label: "Götterschlacht", hint: "Sammeln, Leveln, Kartenkämpfe (neu)", icon: "amphora", image: "arenas/olymp", card: "zeus" },
  { id: "chain", label: "Kampfkette (Test)", hint: "Karten abwechselnd ausspielen", icon: "chain", image: "arenas/labyrinth", card: "minotauros" },
  { id: "quick", label: "Schnelles Spiel", hint: "klassisches Quartett", icon: "cards", image: "arenas/wagenrennen", card: "pegasus" },
];

const FAN = ["athene", "herakles", "zeus", "medusa", "hermes"];
const asset = (path: string) => `${import.meta.env.BASE_URL}${path}.webp`;

const LIMITS: { value: number | null; label: string }[] = [
  { value: 30, label: "Schnell (30 Runden)" },
  { value: 60, label: "Normal (60 Runden)" },
  { value: null, label: "Ohne Limit" },
];

type Step = "home" | "modes" | "setup";

export function Menu({ settings, onChange, onStart, onCards, hasRun, onNewRun }: Props) {
  const [step, setStep] = useState<Step>("home");
  const mode = MODES.find((m) => m.id === settings.mode) ?? MODES[0];
  return (
    <div className="menu">
      <SoundToggle />
      <header className={step === "home" ? "menu-hero" : "menu-hero compact"} style={{ backgroundImage: `url(${asset("arenas/olymp")})` }}>
        <div className="menu-hero-shade" />
        <div className="menu-fan" aria-hidden="true">
          {FAN.map((slug, i) => (
            <img key={slug} className={`fan-card fan-${i}`} src={asset(`cards/${slug}`)} alt="" loading="eager" />
          ))}
        </div>
        <h1 className="logo">
          Mytho<span>Mania</span>
        </h1>
        <p className="tagline">Kartenduelle der griechischen Sagen</p>
      </header>

      {step === "home" && (
        <section className="menu-home">
          <button type="button" className="primary big" onClick={() => setStep("modes")}>
            Spielen
          </button>
          {hasRun && (
            <button
              type="button"
              className="choice resume"
              onClick={() => {
                onChange({ ...settings, mode: "odyssee" });
                setStep("setup");
              }}
            >
              <strong><Icon name="boat" /> Odyssee fortsetzen</strong>
              <small>Dein Lauf wartet</small>
            </button>
          )}
          <button type="button" className="choice" onClick={onCards}>
            <strong><Icon name="scroll" /> Alle Karten und ihre Legenden</strong>
          </button>
        </section>
      )}

      {step === "modes" && (
        <section className="panel menu-step">
          <h2>Wie willst du spielen?</h2>
          <div className="mode-tiles">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className="mode-tile"
                onClick={() => {
                  onChange({ ...settings, mode: m.id });
                  setStep("setup");
                }}
              >
                <span className="mode-art" style={{ backgroundImage: `url(${asset(m.image)})` }} />
                <img className="mode-card" src={asset(`cards/${m.card}`)} alt="" loading="lazy" />
                <span className="mode-text">
                  <strong>
                    <Icon name={m.icon} /> {m.label}
                  </strong>
                  <small>{m.hint}</small>
                </span>
              </button>
            ))}
          </div>
          <button type="button" className="btn back small" onClick={() => setStep("home")}>
            ← Zurück
          </button>
        </section>
      )}

      {step === "setup" && (
      <>
      <section className="panel menu-step">
        <h2 className="setup-title">
          <Icon name={mode.icon} /> {mode.label}
        </h2>
        {(settings.mode === "duel" || settings.mode === "chain") && (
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

        {settings.mode === "schlacht" && (
          <p className="mode-intro">
            Rundenbasierte Kartenkämpfe: Rufe Kämpfer auf dein Feld, wirke Angriffe, Verteidigung und Spezialkarten und
            besiege den Helden des Gegners. Sammle Karten aus Truhen, level sie auf und baue dein Deck aus, um immer
            stärkere Gegner zu besiegen. Dein Fortschritt wird automatisch gespeichert.
          </p>
        )}

        {settings.mode === "odyssee" && (
          <p className="mode-intro">
            Segle mit einem zufälligen Helden über eine zufällige Seekarte. Gewinne Kämpfe, sammle Karten und Artefakte, verbessere dein
            Deck in der Schmiede und stelle dich am Ende jedes Aktes einem Boss: erst Polyphem, dann Kirke. Verlierst du alle Leben, ist der Lauf vorbei. Dein
            Fortschritt wird automatisch gespeichert.
          </p>
        )}

        {settings.mode !== "odyssee" && settings.mode !== "schlacht" && <h2>Gegner</h2>}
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
          {settings.mode === "duel"
            ? "Duell starten"
            : settings.mode === "schlacht"
              ? "Götterschlacht starten"
              : settings.mode === "chain"
              ? "Kampfkette starten"
            : settings.mode === "odyssee"
              ? hasRun
                ? "Lauf fortsetzen"
                : "Lauf beginnen"
              : "Spiel starten"}
        </button>
        {settings.mode === "odyssee" && hasRun && (
          <button type="button" className="choice new-run" onClick={onNewRun}>
            Neuen Lauf beginnen (der alte geht verloren)
          </button>
        )}
        <button type="button" className="btn back small" onClick={() => setStep("modes")}>
          ← Anderen Modus wählen
        </button>
      </section>

      <details className="panel rules">
        <summary>So wird gespielt</summary>
        {settings.mode === "odyssee" ? (
          <ol>
            <li>Gekämpft wird nach den Regeln des Heldenduells. Jede verlorene Arena kostet 1 Leben, ein verlorener Kampf 2 weitere.</li>
            <li>Nach einem Sieg wählst du 1 von 3 Karten für dein Deck oder nimmst 15 Drachmen.</li>
            <li>Orakel bieten riskante Entscheidungen, die Schmiede verbessert Karten, im Tempel wirst du schwache Karten los, im Hafen heilst du.</li>
            <li>Artefakte wirken den ganzen Lauf. Deine Startkarte (zufälliger Held) bleibt immer im Deck.</li>
            <li>In der Höhle des Zyklopen zählt Stärke, aber listige Figuren bekommen +20. Auf Kirkes Insel zählt Magie, Götter und Titanen bekommen +15.</li>
          </ol>
        ) : settings.mode === "schlacht" ? (
          <ol>
            <li>Beide Helden haben Lebenspunkte. Wer zuerst auf 0 fällt, verliert.</li>
            <li>Pro Zug bekommst du Ambrosia (Zug 1: 3, dann +1 bis 8) und ziehst eine Karte.</li>
            <li>Kämpfer bleiben auf dem Feld (3 Plätze) und greifen am Ende deines Zuges die Figur gegenüber an, bei Spott diese zuerst, sonst den Helden.</li>
            <li>Angriffe machen Schaden, Verteidigung gibt Schild oder Heilung, Spezialkarten ziehen, betäuben oder stärken.</li>
            <li>Nach zu langen Kämpfen kostet jeder Zug Leben (Erschöpfung).</li>
            <li>Siege bringen Drachmen und Truhen. Doppelte Karten und Drachmen lassen Karten bis Stufe 5 aufsteigen.</li>
          </ol>
        ) : settings.mode === "chain" ? (
          <ol>
            <li>Ein Kampf besteht aus sechs Karten: Ihr spielt abwechselnd je drei aus, jeder Kampf beginnt der andere.</li>
            <li>Alle fünf Schauplätze des Kampfes sind von Anfang an sichtbar. Jede Karte antwortet auf die vorige.</li>
            <li>Beim Vergleich zählt der Wert des Schauplatzes: Wer mehr hat, bekommt einen Treffer. Mitten in der Kette wird eine Karte zweimal geprüft, als Antwort und als Angriffsziel.</li>
            <li>Mehr Treffer gewinnt den Kampf, bei Gleichstand die höhere Wertesumme.</li>
            <li>Dein Deck wird in drei Hände zu je fünf Karten geteilt. Wer zwei von drei Kämpfen gewinnt, siegt. Das ist ein Testmodus.</li>
          </ol>
        ) : settings.mode === "duel" ? (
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
      </>
      )}
      <p className="version">Version {__APP_VERSION__}</p>
    </div>
  );
}

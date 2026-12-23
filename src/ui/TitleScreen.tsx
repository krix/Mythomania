import { useState } from "react";
import { SoundToggle } from "./SoundToggle";
import { Icon } from "./Icon";
import { ProfilePicker } from "./ProfilePicker";
import { InstallButton } from "./InstallButton";
import { loadProfiles } from "../profiles";

const FAN = ["athene", "herakles", "zeus", "medusa", "hermes"];
const asset = (path: string) => `${import.meta.env.BASE_URL}${path}.webp`;

/** Titelbild der Götterschlacht (Querformat). */
export function TitleScreen({ onPlay }: { onPlay: () => void }) {
  const [rules, setRules] = useState(false);
  const [picker, setPicker] = useState(false);
  const pl = loadProfiles();
  const me = pl.list.find((p) => p.id === pl.active)?.name ?? "Spieler";
  return (
    <div className="title" style={{ backgroundImage: `url(${asset("arenas/olymp")})` }}>
      <div className="title-shade" />
      <div className="title-sound">
        <SoundToggle />
      </div>
      <button type="button" className="btn title-profile" onClick={() => setPicker(true)}>
        👤 {me}
      </button>
      <div className="title-fan" aria-hidden="true">
        {FAN.map((slug, i) => (
          <img key={slug} className={`fan-card fan-${i}`} src={asset(`cards/${slug}`)} alt="" loading="eager" />
        ))}
      </div>
      <div className="title-main">
        <h1 className="logo">
          Mytho<span>Mania</span>
        </h1>
        <p className="tagline">Götterschlacht</p>
        <button type="button" className="primary title-play" onClick={onPlay}>
          <Icon name="swords" /> Spielen
        </button>
        <button type="button" className="btn" onClick={() => setRules(true)}>
          <Icon name="scroll" /> So wird gespielt
        </button>
        <InstallButton />
      </div>
      <p className="version">Version {__APP_VERSION__}</p>

      {picker && <ProfilePicker onClose={() => setPicker(false)} />}
      {rules && (
        <div className="overlay" onClick={() => setRules(false)}>
          <div className="panel rules-panel" onClick={(e) => e.stopPropagation()}>
            <h2>So wird gespielt</h2>
            <ol>
              <li>Beide Helden haben Lebenspunkte. Wer zuerst auf 0 fällt, verliert.</li>
              <li>Pro Zug bekommst du Ambrosia (Zug 1: 3, dann +1 bis 8) und ziehst eine Karte.</li>
              <li>Kämpfer bleiben auf dem Feld (3 Plätze) und greifen am Ende deines Zuges die Figur gegenüber an, bei Spott diese zuerst, sonst den Helden.</li>
              <li>Angriffe machen Schaden, Verteidigung gibt Schild oder Heilung, Spezialkarten ziehen, betäuben oder stärken.</li>
              <li>Nach zu langen Kämpfen kostet jeder Zug Leben (Erschöpfung).</li>
              <li>Siege bringen Drachmen und Truhen. Doppelte Karten und Drachmen lassen Karten bis Stufe 5 aufsteigen.</li>
            </ol>
            <button type="button" className="btn" onClick={() => setRules(false)}>
              Schließen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

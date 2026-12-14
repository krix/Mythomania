import { useState } from "react";
import { STAT_KEYS, STAT_LABELS, type Card, type StatKey } from "../engine/types";
import { Icon } from "./Icon";

export const CLASS_LABEL: Record<Card["class"], string> = {
  gott: "Gott",
  held: "Held",
  monster: "Monster",
  titan: "Titan",
  kreatur: "Kreatur",
};
const CLASS_ICON: Record<Card["class"], string> = {
  gott: "gott",
  held: "held",
  monster: "monster",
  titan: "titan",
  kreatur: "kreatur",
};
export const REALM_ICON: Record<Card["realm"], string> = {
  himmel: "himmel",
  meer: "meer",
  erde: "erde",
  unterwelt: "unterwelt",
};
const REALM_LABEL: Record<Card["realm"], string> = {
  himmel: "Himmel",
  meer: "Meer",
  erde: "Erde",
  unterwelt: "Unterwelt",
};
export const STAT_ICON: Record<StatKey, string> = {
  strength: "strength",
  magic: "magic",
  cunning: "cunning",
  speed: "speed",
  terror: "terror",
  fame: "fame",
};
const RARITY_PIPS: Record<Card["rarity"], number> = { gewoehnlich: 1, selten: 2, episch: 3, legendaer: 4 };
export const RARITY_LABEL: Record<Card["rarity"], string> = {
  gewoehnlich: "Gewöhnlich",
  selten: "Selten",
  episch: "Episch",
  legendaer: "Legendär",
};

interface Props {
  card?: Card;
  faceDown?: boolean;
  /** Hervorgehobener Wert (gewählt). */
  highlight?: StatKey | null;
  /** "win" | "lose" | "tie" färbt den hervorgehobenen Wert. */
  outcome?: "win" | "lose" | "tie" | null;
  onPick?: (stat: StatKey) => void;
  showMyth?: boolean;
  /** Fähigkeit im Heldenduell. */
  ability?: { name: string; text: string } | null;
}

export function CardView({ card, faceDown, highlight, outcome, onPick, showMyth, ability }: Props) {
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  if (!card || faceDown) {
    return (
      <div className="card card-back" aria-label="Verdeckte Karte">
        <div className="card-back-inner">
          <span>M</span>
        </div>
      </div>
    );
  }

  const imgSrc = `${import.meta.env.BASE_URL}cards/${card.slug}.webp`;
  const hasImg = !imgFailed[card.slug];

  return (
    <div className={`card card-${card.class} rarity-${card.rarity}${card.variant ? ` variant-${card.variant}` : ""}`}>
      <div className="card-head">
        <span className="card-id">{card.id}</span>
        <span className="card-name">{card.name}</span>
        <span className="card-realm" title={REALM_LABEL[card.realm]}>
          <Icon name={REALM_ICON[card.realm]} />
        </span>
      </div>
      <div className="meander" aria-hidden="true" />
      <div className={`card-art realm-${card.realm}`}>
        {hasImg ? (
          <img
            src={imgSrc}
            alt={card.name}
            onError={() => setImgFailed((f) => ({ ...f, [card.slug]: true }))}
          />
        ) : (
          <div className="card-art-placeholder">
            <span className="card-art-icon"><Icon name={CLASS_ICON[card.class]} /></span>
            <span className="card-art-name">{card.name}</span>
          </div>
        )}
        <div className="card-ribbon">
          {CLASS_LABEL[card.class]} · {REALM_LABEL[card.realm]}
        </div>
        {card.variant && (
          <span className="variant-tag">{card.variant === "foil" ? "✦ Foliiert" : "≈ Abgenutzt"}</span>
        )}
      </div>
      <div className="meander" aria-hidden="true" />
      <ul className="card-stats">
        {STAT_KEYS.map((key) => {
          const selected = highlight === key;
          const cls = ["stat", selected ? "stat-selected" : "", selected && outcome ? `stat-${outcome}` : ""]
            .filter(Boolean)
            .join(" ");
          const content = (
            <>
              <span className="stat-icon" aria-hidden="true">
                <Icon name={STAT_ICON[key]} />
              </span>
              <span className="stat-label">{STAT_LABELS[key]}</span>
              <span className="stat-value">{card.stats[key]}</span>
            </>
          );
          return (
            <li key={key}>
              {onPick ? (
                <button type="button" className={cls} onClick={() => onPick(key)}>
                  {content}
                </button>
              ) : (
                <div className={cls}>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="card-foot">
        <span className="rarity" title={RARITY_LABEL[card.rarity]}>
          {"◆".repeat(RARITY_PIPS[card.rarity])}
        </span>
        <span className="rarity-label">{RARITY_LABEL[card.rarity]}</span>
      </div>
      {ability !== undefined && (
        <p className={ability ? "card-ability" : "card-ability card-ability-none"}>
          {ability ? (
            <>
              <strong>★ {ability.name}:</strong> {ability.text}
            </>
          ) : (
            "Keine Fähigkeit. Gewöhnliche Karten punkten mit niedrigen Kosten."
          )}
        </p>
      )}
      {showMyth && <p className="card-myth">{card.mythText}</p>}
    </div>
  );
}

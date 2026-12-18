import { useState } from "react";
import { ABILITIES, COST } from "../duel/data";
import { CARDS, QUARTETS } from "../engine/cards";
import { LEGENDS } from "../data/legends";
import { CardView, CLASS_LABEL, RARITY_LABEL, REALM_ICON } from "./CardView";
import { Icon } from "./Icon";

interface Props {
  onExit: () => void;
}

export function CardsScreen({ onExit }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const groups = Object.entries(QUARTETS).map(([id, name]) => ({
    id,
    name,
    cards: CARDS.filter((c) => c.quartet === id),
  })).filter((g) => g.cards.length > 0);
  const card = open ? CARDS.find((c) => c.id === open)! : null;

  return (
    <div className="lexikon">
      <header className="hud">
        <button type="button" className="btn back small" onClick={onExit}>
          ← Menü
        </button>
        <div className="hud-round">Alle Karten ({CARDS.length})</div>
        <span />
      </header>
      {groups.map((g) => (
        <section key={g.id} className="lex-group">
          <h2>{g.name}</h2>
          <div className="lex-grid">
            {g.cards.map((c) => (
              <button key={c.id} type="button" className={`lex-tile card-${c.class}`} onClick={() => setOpen(c.id)}>
                <span className={`lex-art realm-${c.realm}`}>
                  <img src={`${import.meta.env.BASE_URL}cards/${c.slug}.webp`} alt="" loading="lazy" />
                  <span className="hcard-cost">{COST[c.rarity]}</span>
                </span>
                <span className="lex-name">
                  {c.name} <span aria-hidden="true"><Icon name={REALM_ICON[c.realm]} /></span>
                </span>
                <span className="lex-sub">
                  {CLASS_LABEL[c.class]} · {RARITY_LABEL[c.rarity]}
                </span>
                <span className="lex-ability">{ABILITIES[c.id] ? `★ ${ABILITIES[c.id].name}` : "\u00a0"}</span>
              </button>
            ))}
          </div>
        </section>
      ))}

      {card && (
        <div className="overlay" onClick={() => setOpen(null)}>
          <div className="detail lex-detail" onClick={(e) => e.stopPropagation()}>
            <CardView card={card} ability={ABILITIES[card.id] ?? null} />
            <div className="legend">
              <h3>Die Legende von {card.name}</h3>
              <p>{LEGENDS[card.id] ?? card.mythText}</p>
            </div>
            <button type="button" className="primary" onClick={() => setOpen(null)}>
              Schließen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

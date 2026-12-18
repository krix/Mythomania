import { useCallback, useEffect, useRef, useState } from "react";
import { ABILITIES, ITEM_BY_ID, MAX_ITEMS } from "../duel/data";
import { applyMod, type DuelState, type Variant } from "../duel/engine";
import { getCard } from "../engine/cards";
import { SoundToggle } from "./SoundToggle";
import { play as sfx } from "./sound";
import { STAT_KEYS, STAT_LABELS, type Card } from "../engine/types";
import {
  ARTIFACT_BY_ID,
  EVENTS,
  LANES,
  LAYERS,
  STATIONS,
  bossOf,
  nextAct,
  applyUpgrade,
  VARIANT_LABEL,
  canCheapen,
  backToPick,
  cancelUpgrade,
  chooseStartArtifact,
  finishFight,
  harbor,
  leaveMarket,
  marketBuy,
  PRICES,
  forgePrice,
  nodeById,
  pickCard,
  reachable,
  resolveEvent,
  saveRun,
  takeReward,
  travel,
  updateFight,
  type MapNode,
  type RunState,
} from "../odyssey/run";
import { COST } from "../duel/data";
import { CardView, REALM_ICON, STAT_ICON } from "./CardView";
import { DuelScreen } from "./DuelScreen";
import { Icon } from "./Icon";

interface Props {
  initial: RunState;
  onExit: () => void;
  onNewRun: () => void;
}

const modded = (r: RunState, id: string): Card => applyMod(getCard(id), r.mods[id]);

const costIn = (r: RunState, id: string) => Math.max(1, COST[getCard(id).rarity] + (r.mods[id]?.costDelta ?? 0));

function Tile({ r, id, onClick, selected, offer }: { r: RunState; id: string; onClick?: () => void; selected?: boolean; offer?: Variant }) {
  const c = getCard(id);
  const mod = r.mods[id];
  const upgraded = !!(mod?.stats || mod?.costDelta);
  const variant = offer ?? mod?.variant;
  return (
    <button
      type="button"
      className={`lex-tile card-${c.class} ${variant ? `variant-${variant}` : ""} ${selected ? "tile-selected" : ""}`}
      onClick={onClick}
      disabled={!onClick}
    >
      <span className={`lex-art realm-${c.realm}`}>
        <img src={`${import.meta.env.BASE_URL}cards/${c.slug}.webp`} alt="" loading="lazy" />
        <span className="hcard-cost">{costIn(r, id)}</span>
        {upgraded && <span className="tile-upgraded"><Icon name="hammer" /></span>}
        {variant && <span className="variant-badge" title={VARIANT_LABEL[variant]}>{variant === "foil" ? "✦" : "≈"}</span>}
      </span>
      <span className="lex-name">
        {c.name} <span aria-hidden="true"><Icon name={REALM_ICON[c.realm]} /></span>
      </span>
      <span className="lex-ability">{ABILITIES[id] ? `★ ${ABILITIES[id].name}` : "\u00a0"}</span>
    </button>
  );
}

function RunHud({ r, onDeck, onExit }: { r: RunState; onDeck: () => void; onExit: () => void }) {
  return (
    <header className="hud run-hud">
      <button type="button" className="btn back small" onClick={onExit}>
        ← Menü
      </button>
      <SoundToggle />
      <span className="run-stat" title="Leben">
        <Icon name="heart" /> {r.hp}/{r.maxHp}
      </span>
      <span className="run-stat" title="Drachmen: Währung für den Markt">
        <Icon name="coin" /> {r.drachmen}
      </span>
      {r.items.length > 0 && (
        <span className="run-items" aria-label="Gegenstände">
          {r.items.map((id, i) => (
            <span key={`${id}-${i}`} title={`${ITEM_BY_ID[id].name}: ${ITEM_BY_ID[id].text}`}>
              <Icon name={ITEM_BY_ID[id].icon} />
            </span>
          ))}
        </span>
      )}
      <span className="run-artifacts">
        {r.artifacts.map((a) => (
          <span key={a} title={`${ARTIFACT_BY_ID[a].name}: ${ARTIFACT_BY_ID[a].text}`}>
            <Icon name={ARTIFACT_BY_ID[a].icon} />
          </span>
        ))}
      </span>
      <button type="button" className="choice deck-btn" onClick={onDeck}>
        Deck {r.deck.length}
      </button>
    </header>
  );
}

const CLASS_NAMES: Record<Card["class"], [string, string]> = {
  gott: ["Gott", "Götter"],
  held: ["Held", "Helden"],
  monster: ["Monster", "Monster"],
  titan: ["Titan", "Titanen"],
  kreatur: ["Kreatur", "Kreaturen"],
};

function DeckOverview({ r, onClose, onDetail }: { r: RunState; onClose: () => void; onDetail: (id: string) => void }) {
  const cards = r.deck.map((id) => modded(r, id));
  const n = cards.length;
  const avgCost = r.deck.reduce((t, id) => t + costIn(r, id), 0) / n;
  const avg = (k: (typeof STAT_KEYS)[number]) => Math.round(cards.reduce((t, c) => t + c.stats[k], 0) / n);
  const byClass = Object.entries(CLASS_NAMES)
    .map(([k, [one, many]]) => {
      const count = cards.filter((c) => c.class === k).length;
      return count ? `${count} ${count === 1 ? one : many}` : null;
    })
    .filter(Boolean)
    .join(" · ");
  const rarity = (x: Card["rarity"]) => cards.filter((c) => c.rarity === x).length;
  const foils = r.deck.filter((id) => r.mods[id]?.variant === "foil").length;
  const worn = r.deck.filter((id) => r.mods[id]?.variant === "worn").length;
  const forged = r.deck.filter((id) => r.mods[id]?.stats || r.mods[id]?.costDelta).length;
  const sorted = r.deck.slice().sort((a, b) => costIn(r, a) - costIn(r, b) || getCard(a).name.localeCompare(getCard(b).name));
  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel run-panel wide" onClick={(e) => e.stopPropagation()}>
        <h2>Dein Deck ({n} Karten)</h2>
        <p className="deck-sum">
          Ø Kosten {avgCost.toFixed(1)} <Icon name="drop" /> · {byClass}
        </p>
        <p className="deck-sum">
          ◆ {rarity("gewoehnlich")} gewöhnlich · ◆◆ {rarity("selten")} selten · ◆◆◆ {rarity("episch")} episch
          {rarity("legendaer") ? ` · ◆◆◆◆ ${rarity("legendaer")} legendär` : ""}
          {foils ? ` · ✦ ${foils} foliiert` : ""}
          {worn ? ` · ≈ ${worn} abgenutzt` : ""}
          {forged ? <> · <Icon name="hammer" /> {forged} geschmiedet</> : ""}
        </p>
        <ul className="deck-stats" aria-label="Durchschnittliche Werte im Deck">
          {STAT_KEYS.map((k) => (
            <li key={k}>
              <span>
                <Icon name={STAT_ICON[k]} /> {STAT_LABELS[k]}
              </span>
              <span className="deck-bar">
                <i style={{ width: `${Math.min(100, avg(k))}%` }} />
              </span>
              <b>{avg(k)}</b>
            </li>
          ))}
        </ul>
        <p className="muted">Sortiert nach Kosten. Tippe auf eine Karte für Details.</p>
        <div className="reward-grid deck-grid">
          {sorted.map((id) => (
            <Tile key={id} r={r} id={id} onClick={() => onDetail(id)} />
          ))}
        </div>
        {r.items.length > 0 && (
          <>
            <h2>Gegenstände</h2>
            <ul className="artifact-list">
              {r.items.map((id, i) => (
                <li key={`${id}-${i}`}>
                  <Icon name={ITEM_BY_ID[id].icon} /> <strong>{ITEM_BY_ID[id].name}:</strong> {ITEM_BY_ID[id].text}
                </li>
              ))}
            </ul>
          </>
        )}
        {r.artifacts.length > 0 && (
          <>
            <h2>Artefakte</h2>
            <ul className="artifact-list">
              {r.artifacts.map((a) => (
                <li key={a}>
                  <Icon name={ARTIFACT_BY_ID[a].icon} /> <strong>{ARTIFACT_BY_ID[a].name}:</strong> {ARTIFACT_BY_ID[a].text}
                </li>
              ))}
            </ul>
          </>
        )}
        <button type="button" className="primary" onClick={onClose}>
          Schließen
        </button>
      </div>
    </div>
  );
}

const ROW_H = 74;

function SeaMap({ r, onTravel }: { r: RunState; onTravel: (id: string) => void }) {
  const open = new Set(reachable(r));
  const x = (lane: number) => ((lane + 0.5) / LANES) * 300;
  const y = (layer: number) => layer * ROW_H + ROW_H / 2;
  const lines: { a: MapNode; b: MapNode }[] = [];
  r.map.forEach((row, l) =>
    row.forEach((n) => {
      if (l === LAYERS - 1) lines.push({ a: n, b: r.boss });
      else n.next.forEach((lane) => lines.push({ a: n, b: r.map[l + 1][lane] }));
    }),
  );
  const visited = new Set(r.visited);
  const all = [...r.map.flat(), r.boss];
  const height = (LAYERS + 1) * ROW_H;
  return (
    <div className="seamap" style={{ height }}>
      <svg viewBox={`0 0 300 ${height}`} preserveAspectRatio="none" className="seamap-lines" aria-hidden="true">
        {lines.map(({ a, b }, i) => (
          <line
            key={i}
            x1={x(a.lane)}
            y1={y(a.layer)}
            x2={x(b.lane)}
            y2={y(b.layer)}
            className={visited.has(a.id) && visited.has(b.id) ? "path-done" : r.pos === a.id ? "path-open" : ""}
          />
        ))}
      </svg>
      {all.map((n) => {
        const st = n.type === "boss" ? { ...STATIONS.boss, ...bossOf(r) } : STATIONS[n.type];
        const cls = [
          "station",
          `station-${n.type}`,
          visited.has(n.id) ? "visited" : "",
          r.pos === n.id ? "current" : "",
          open.has(n.id) ? "open" : "",
        ].join(" ");
        return (
          <button
            key={n.id}
            type="button"
            className={cls}
            style={{ left: `${((n.lane + 0.5) / LANES) * 100}%`, top: y(n.layer) }}
            disabled={!open.has(n.id)}
            onClick={() => onTravel(n.id)}
            title={`${st.name}: ${st.text}`}
          >
            <span className="station-icon"><Icon name={st.icon} /></span>
            <span className="station-name">{st.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export function OdysseyScreen({ initial, onExit, onNewRun }: Props) {
  const [r, setRun] = useState(initial);
  const [deckOpen, setDeckOpen] = useState(false);
  const [detail, setDetail] = useState<{ id: string; offer?: Variant } | null>(null);

  const prev = useRef(initial);
  useEffect(() => {
    const o = prev.current;
    prev.current = r;
    if (r.phase.kind === "victory" && o.phase.kind !== "victory") sfx("fanfare");
    else if (r.phase.kind === "dead" && o.phase.kind !== "dead") sfx("defeat");
    else if (r.items.length > o.items.length) sfx("item");
    else if (r.drachmen < o.drachmen || r.deck.length > o.deck.length) sfx("coin");
  }, [r]);

  const set = useCallback((next: RunState) => {
    setRun(next);
    saveRun(next.phase.kind === "dead" || next.phase.kind === "victory" ? null : next);
  }, []);

  const onDuelChange = useCallback(
    (d: DuelState) => {
      setRun((cur) => {
        const next = updateFight(cur, d);
        saveRun(next);
        return next;
      });
    },
    [],
  );

  const ph = r.phase;
  const hud = <RunHud r={r} onDeck={() => setDeckOpen(true)} onExit={onExit} />;
  const msg = r.message && <p className="run-message">{r.message}</p>;

  let body: React.ReactNode;
  if (ph.kind === "fight") {
    return (
      <>
        <DuelScreen
          key={`${ph.nodeId}-${r.stats.fights}`}
          initial={ph.duel}
          onExit={onExit}
          onChange={onDuelChange}
          onFinish={(d) => set(finishFight(updateFight(r, d)))}
          maxLosses={r.hp + (r.artifacts.includes("aigis") ? 1 : 0)}
          extraHud={(lost: number) => (
            <>
              <span className="run-stat"> · <Icon name="heart" /> {Math.max(0, r.hp - Math.max(0, lost - (r.artifacts.includes("aigis") ? 1 : 0)))}</span>{" "}
              <button type="button" className="btn back small" onClick={() => setDeckOpen(true)}>
                Deck ({r.deck.length})
              </button>
            </>
          )}
        />
        {deckOpen && <DeckOverview r={r} onClose={() => setDeckOpen(false)} onDetail={(id) => setDetail({ id })} />}
        {detail && (
          <div className="overlay detail-layer" onClick={() => setDetail(null)}>
            <div className="detail" onClick={(e) => e.stopPropagation()}>
              <CardView card={modded(r, detail.id)} ability={ABILITIES[detail.id] ?? null} />
              <button type="button" className="primary" onClick={() => setDetail(null)}>
                Schließen
              </button>
            </div>
          </div>
        )}
      </>
    );
  } else if (ph.kind === "start") {
    body = (
      <section className="panel run-panel">
        <h2>{r.act > 1 ? "Die Reise geht weiter" : "Die Irrfahrt beginnt"}</h2>
        <p>
          {r.act > 1
            ? `Die Zyklopeninsel liegt hinter dir. Du hast dich ausgeruht (+4 Leben, +1 Maximum). Vor dir liegt ${bossOf(r).place.split(": ")[1]}. Wähle ein weiteres Artefakt:`
            : `Troja ist gefallen, und das Meer ist voller Gefahren. Dein Weg beginnt mit ${getCard(r.hero).name} an der Spitze deines Decks. Wähle einen Begleiter der Götter für die Reise:`}
        </p>
        <div className="choices column">
          {ph.options.map((id) => (
            <button key={id} type="button" className="choice" onClick={() => set(chooseStartArtifact(r, id))}>
              <strong>
                <Icon name={ARTIFACT_BY_ID[id].icon} /> {ARTIFACT_BY_ID[id].name}
              </strong>
              <small>{ARTIFACT_BY_ID[id].text}</small>
            </button>
          ))}
        </div>
      </section>
    );
  } else if (ph.kind === "map") {
    body = (
      <>
        {msg}
        <p className="muted center">
          {bossOf(r).place}. Drachmen <Icon name="coin" /> gibst du an einem Markt aus.
        </p>
        <SeaMap r={r} onTravel={(id) => set(travel(r, id))} />
      </>
    );
  } else if (ph.kind === "reward") {
    body = (
      <section className="panel run-panel">
        <h2>{ph.won ? "Kampf gewonnen!" : ph.drachmen === 0 && ph.damage === 0 ? "Belohnung" : "Kampf verloren"}</h2>
        {msg}
        {(ph.damage > 0 || ph.drachmen > 0) && (
          <p>
            {ph.damage > 0 ? `−${ph.damage} Leben` : "Kein Schaden"}
            {ph.drachmen > 0 ? ` · +${ph.drachmen} Drachmen` : ""}
          </p>
        )}
        {ph.item && (
          <p className="run-message">
            <Icon name={ITEM_BY_ID[ph.item].icon} /> Beute: {ITEM_BY_ID[ph.item].name}. {ITEM_BY_ID[ph.item].text}
          </p>
        )}
        <p className="run-message">
          <Icon name="heart" /> {r.hp} / {r.maxHp} Leben{ph.won ? "" : ": Die Reise geht weiter, solange du Leben hast."}
        </p>
        {ph.damage > 0 && (
          <p className="muted">
            Jede verlorene Arena kostet 1 Leben{ph.won ? "" : `, die Niederlage ${ph.boss ? 3 : 2} weitere`}.
          </p>
        )}
        {ph.cards.length > 0 ? (
          <>
            <p>Wähle eine Karte für dein Deck:</p>
            <div className="reward-grid">
              {ph.cards.map((id) => (
                <div key={id} className="reward-item">
                  <Tile r={r} id={id} offer={ph.variants?.[id]} onClick={() => set(takeReward(r, id))} />
                  <button type="button" className="btn back small" onClick={() => setDetail({ id, offer: ph.variants?.[id] })}>
                    Details
                  </button>
                </div>
              ))}
            </div>
            {ph.won && (
              <button type="button" className="choice" onClick={() => set(takeReward(r, null))}>
                Auslassen (+15 Drachmen)
              </button>
            )}
          </>
        ) : (
          <button type="button" className="primary" onClick={() => set(takeReward(r, null))}>
            {ph.boss ? `Noch einmal gegen ${bossOf(r).name}` : "Weiter"}
          </button>
        )}
      </section>
    );
  } else if (ph.kind === "event") {
    const ev = EVENTS.find((e) => e.id === ph.event)!;
    body = (
      <section className="panel run-panel">
        <h2><Icon name="orb" /> {ev.title}</h2>
        <p>{ev.text}</p>
        <div className="choices column">
          {ev.choices.map((c, i) => (
            <button key={i} type="button" className="choice" onClick={() => set(resolveEvent(r, i))}>
              <strong>{c.label}</strong>
              <small>{c.hint}</small>
            </button>
          ))}
        </div>
      </section>
    );
  } else if (ph.kind === "harbor") {
    body = (
      <section className="panel run-panel">
        <h2><Icon name="anchor" /> Hafen</h2>
        <p>Ein sicherer Hafen. Deine Mannschaft kann sich ausruhen oder das Schiff ausbessern.</p>
        <div className="choices column">
          <button type="button" className="choice" onClick={() => set(harbor(r, "heal"))} disabled={r.hp >= r.maxHp}>
            <strong>Ausruhen</strong>
            <small>+3 Leben ({r.hp} → {Math.min(r.maxHp, r.hp + 3)})</small>
          </button>
          <button type="button" className="choice" onClick={() => set(harbor(r, "upgrade"))}>
            <strong>Ausbessern</strong>
            <small>Eine Karte verbessern</small>
          </button>
        </div>
      </section>
    );
  } else if (ph.kind === "market") {
    const can = (price: number) => r.drachmen >= price;
    body = (
      <section className="panel run-panel wide">
        <h2><Icon name="coin" /> Markt</h2>
        {msg}
        <p className="muted">Hier gibst du deine Drachmen aus. Du hast {r.drachmen} <Icon name="coin" />.</p>
        <div className="reward-grid">
          {ph.cards.map((o) => (
            <div key={o.id} className={`reward-item ${o.sold ? "sold" : ""}`}>
              <Tile r={r} id={o.id} offer={o.variant} onClick={o.sold ? undefined : () => setDetail({ id: o.id, offer: o.variant })} />
              <button
                type="button"
                className="choice buy"
                disabled={o.sold || !can(o.price)}
                onClick={() => set(marketBuy(r, { card: o.id }))}
              >
                {o.sold ? "Verkauft" : <>Kaufen · {o.price} <Icon name="coin" /></>}
              </button>
            </div>
          ))}
        </div>
        <div className="choices column">
          {ph.artifact && (
            <button
              type="button"
              className="choice"
              disabled={ph.artifact.sold || !can(ph.artifact.price)}
              onClick={() => set(marketBuy(r, { artifact: true }))}
            >
              <strong>
                <Icon name={ARTIFACT_BY_ID[ph.artifact.id].icon} /> {ARTIFACT_BY_ID[ph.artifact.id].name} · {ph.artifact.sold ? "verkauft" : <>{ph.artifact.price} <Icon name="coin" /></>}
              </strong>
              <small>{ARTIFACT_BY_ID[ph.artifact.id].text}</small>
            </button>
          )}
          {ph.item && (
            <button
              type="button"
              className="choice"
              disabled={ph.item.sold || !can(ph.item.price) || r.items.length >= MAX_ITEMS}
              onClick={() => set(marketBuy(r, { item: true }))}
            >
              <strong>
                <Icon name={ITEM_BY_ID[ph.item.id].icon} /> {ITEM_BY_ID[ph.item.id].name} · {ph.item.sold ? "verkauft" : <>{ph.item.price} <Icon name="coin" /></>}
              </strong>
              <small>
                {ITEM_BY_ID[ph.item.id].text} Einmal im Kampf einsetzbar.
                {r.items.length >= MAX_ITEMS ? ` Du trägst schon ${MAX_ITEMS} Gegenstände.` : ""}
              </small>
            </button>
          )}
          <button
            type="button"
            className="choice"
            disabled={!can(PRICES.remove) || r.deck.length <= 2}
            onClick={() => set(marketBuy(r, { remove: true }))}
          >
            <strong><Icon name="temple" /> Eine Karte entfernen · {PRICES.remove} <Icon name="coin" /></strong>
            <small>Ein schlankeres Deck zieht öfter deine besten Karten.</small>
          </button>
          <button
            type="button"
            className="choice"
            disabled={!!ph.forged || !can(Math.min(...r.deck.map((id) => forgePrice(r, id))))}
            onClick={() => set(marketBuy(r, { forge: true }))}
          >
            <strong><Icon name="hammer" /> Eine Karte verbessern · ab {Math.min(...r.deck.map((id) => forgePrice(r, id)))} <Icon name="coin" /></strong>
            <small>{ph.forged ? "Der Schmied hat heute schon gearbeitet." : "+10 auf einen Wert oder 1 Ambrosia weniger Kosten. Starke Karten kosten mehr."}</small>
          </button>
          <button
            type="button"
            className="choice"
            disabled={ph.healed || r.hp >= r.maxHp || !can(PRICES.heal)}
            onClick={() => set(marketBuy(r, { heal: true }))}
          >
            <strong><Icon name="heart" /> +3 Leben · {PRICES.heal} <Icon name="coin" /></strong>
            <small>{ph.healed ? "Heute schon gekauft." : `${r.hp} → ${Math.min(r.maxHp, r.hp + 3)}`}</small>
          </button>
        </div>
        <button type="button" className="primary" onClick={() => set(leaveMarket(r))}>
          Markt verlassen
        </button>
      </section>
    );
  } else if (ph.kind === "pickCard") {
    const cards = (ph.cards ?? r.deck).filter((id) => ph.purpose !== "remove" || id !== r.hero);
    const title =
      ph.purpose === "upgrade"
        ? <><Icon name="hammer" /> Schmiede des Hephaistos: Welche Karte verbessern?</>
        : ph.purpose === "remove"
          ? <><Icon name="temple" /> Tempel: Welche Karte opferst du den Göttern?</>
          : "Welche gewöhnliche Karte opferst du Poseidon?";
    body = (
      <section className="panel run-panel wide">
        <h2>{title}</h2>
        {msg}
        {ph.purpose === "remove" && <p className="muted">Ein schlankeres Deck zieht öfter deine besten Karten.</p>}
        <div className="reward-grid deck-grid">
          {cards.map((id) =>
            ph.priced ? (
              <div key={id} className="priced-tile">
                <Tile r={r} id={id} onClick={r.drachmen >= forgePrice(r, id) ? () => set(pickCard(r, id)) : undefined} />
                <span className={r.drachmen >= forgePrice(r, id) ? "price-tag" : "price-tag poor"}><Icon name="coin" /> {forgePrice(r, id)}</span>
              </div>
            ) : (
              <Tile key={id} r={r} id={id} onClick={() => set(pickCard(r, id))} />
            ),
          )}
        </div>
        <button type="button" className="choice" onClick={() => set(pickCard(r, null))}>
          Nichts tun
        </button>
      </section>
    );
  } else if (ph.kind === "upgrade") {
    const c = modded(r, ph.card);
    body = (
      <section className="panel run-panel">
        <h2><Icon name="hammer" /> {c.name} schmieden{ph.price ? <> · {ph.price} <Icon name="coin" /></> : ""}</h2>
        <div className="choices column">
          {STAT_KEYS.map((k) => (
            <button key={k} type="button" className="choice" onClick={() => set(applyUpgrade(r, { stat: k }))}>
              <strong>
                {STAT_ICON[k]} {STAT_LABELS[k]} +10
              </strong>
              <small>
                {c.stats[k]} → {c.stats[k] + 10}
              </small>
            </button>
          ))}
          {r.mods[ph.card]?.variant === "worn" && (
            <button type="button" className="choice" onClick={() => set(applyUpgrade(r, { polish: true }))}>
              <strong><Icon name="sparkle" /> Aufpolieren</strong>
              <small>Die Abnutzung verschwindet, alle Werte sind wieder wie bei der Originalkarte.</small>
            </button>
          )}
          <button
            type="button"
            className="choice"
            onClick={() => set(applyUpgrade(r, { cost: true }))}
            disabled={!canCheapen(r, ph.card)}
          >
            <strong><Icon name="drop" /> Kosten −1</strong>
            <small>
              {costIn(r, ph.card)} → {Math.max(1, costIn(r, ph.card) - 1)} Ambrosia
            </small>
          </button>
        </div>
        <button type="button" className="choice" onClick={() => set(backToPick(r))}>
          ← Andere Karte wählen
        </button>
        <button type="button" className="btn back small" onClick={() => set(cancelUpgrade(r))}>
          Abbrechen{ph.refund ? <> ({ph.refund} <Icon name="coin" /> zurück)</> : ""}
        </button>
      </section>
    );
  } else if (ph.kind === "actEnd") {
    body = (
      <section className="panel run-panel result">
        <h2>{bossOf(r).name} ist besiegt!</h2>
        <p>
          Mit List statt Kraft entkommt {getCard(r.hero).name} aus der Höhle des Zyklopen. Doch Ithaka ist noch weit. Im
          zweiten Akt wartet die Insel der Zauberin Kirke, und die Gegner werden stärker.
        </p>
        <button type="button" className="primary" onClick={() => set(nextAct(r))}>
          Weiter zu Akt 2
        </button>
      </section>
    );
  } else if (ph.kind === "dead") {
    body = (
      <section className="panel run-panel result">
        <h2>Dein Schiff ist gesunken</h2>
        <p>
          Keine Herzen mehr. Das Schiff sinkt, weil deine Leben aufgebraucht sind, nicht wegen der Zahl der gewonnenen
          Kämpfe.
        </p>
        {ph.info && (
          <p className="run-message">
            Letzter Kampf gegen {ph.info.enemy}: {ph.info.won ? "gewonnen" : "verloren"}.{" "}
            {ph.info.lost > 0 ? `${ph.info.lost} ${ph.info.lost === 1 ? "verlorene Arena kostete" : "verlorene Arenen kosteten"} ${ph.info.lost} Leben` : "Keine Arena verloren"}
            {ph.info.penalty > 0 ? `, die Niederlage kostete weitere ${ph.info.penalty}` : ""}.
          </p>
        )}
        <p className="muted">
          Station {r.visited.length} von {LAYERS + 1}, {r.stats.wins} von {r.stats.fights} Kämpfen gewonnen.
        </p>
        <p className="muted">Jeder Lauf ist anders. Versuch es noch einmal!</p>
        <button type="button" className="primary" onClick={onNewRun}>
          Neuer Lauf
        </button>
        <button type="button" className="choice" onClick={onExit}>
          Zum Menü
        </button>
      </section>
    );
  } else {
    body = (
      <section className="panel run-panel result">
        <h2>Kirke ist besiegt!</h2>
        <p>
          Kirkes Zauber ist gebrochen, und {getCard(r.hero).name} findet den Weg weiter nach Ithaka. {r.stats.wins} von{" "}
          {r.stats.fights} Kämpfen gewonnen, {r.hp} Leben übrig.
        </p>
        <p className="muted">Beide Akte sind geschafft. Die letzte Etappe nach Ithaka folgt in einem der nächsten Updates.</p>
        <button type="button" className="primary" onClick={onNewRun}>
          Neuer Lauf
        </button>
        <button type="button" className="choice" onClick={onExit}>
          Zum Menü
        </button>
      </section>
    );
  }

  return (
    <div className="odyssey">
      {hud}
      {body}
      {deckOpen && <DeckOverview r={r} onClose={() => setDeckOpen(false)} onDetail={(id) => setDetail({ id })} />}
      {detail && (
        <div className="overlay detail-layer" onClick={() => setDetail(null)}>
          <div className="detail" onClick={(e) => e.stopPropagation()}>
            {detail.offer && (
              <p className="variant-note">
                {detail.offer === "foil"
                  ? "✦ Foliiert: Die zwei stärksten Werte sind +8 höher."
                  : "≈ Abgenutzt: Zwei zufällige Werte sind −8 niedriger (in der Schmiede aufpolierbar)."}
              </p>
            )}
            <CardView card={{ ...modded(r, detail.id), variant: detail.offer ?? r.mods[detail.id]?.variant }} ability={ABILITIES[detail.id] ?? null} />
            <button type="button" className="primary" onClick={() => setDetail(null)}>
              Schließen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

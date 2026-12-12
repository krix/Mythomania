import { useState } from "react";
import { aiPlay } from "../duel/ai";
import { ABILITIES, ARENA_BY_ID } from "../duel/data";
import {
  LAURELS_TO_WIN,
  MAX_ROUNDS,
  ambrosiaFor,
  canSupport,
  cost,
  estimateValue,
  mulligan,
  mustPlayExhausted,
  playRound,
  validatePlay,
  visibleUpcoming,
  type DuelState,
  type RoundResult,
  type SideResult,
} from "../duel/engine";
import { getCard } from "../engine/cards";
import { STAT_LABELS } from "../engine/types";
import { CardView, REALM_ICON, STAT_ICON } from "./CardView";

const HUMAN = 0;
const AI = 1;

interface Props {
  initial: DuelState;
  onExit: () => void;
  onRestart: () => void;
}

function Laurels({ n }: { n: number }) {
  return (
    <span className="laurels" aria-label={`${n} von ${LAURELS_TO_WIN} Lorbeeren`}>
      {Array.from({ length: LAURELS_TO_WIN }, (_, i) => (
        <span key={i} className={i < n ? "laurel on" : "laurel"}>
          🌿
        </span>
      ))}
    </span>
  );
}

function ArenaBanner({ s }: { s: DuelState }) {
  const arena = ARENA_BY_ID[s.arena];
  const upcoming = visibleUpcoming(s, HUMAN);
  return (
    <section className="arena-banner" aria-label="Arena">
      <div className="arena-stat" aria-hidden="true">
        {STAT_ICON[arena.stat]}
      </div>
      <div className="arena-text">
        <div className="arena-name">{arena.name}</div>
        <div className="arena-rule">
          Zählt: <strong>{STAT_LABELS[arena.stat]}</strong>
          {arena.rule ? ` · ${arena.rule}` : ""}
        </div>
        {upcoming.length > 0 && (
          <div className="arena-next">
            Danach: {upcoming.map((id) => `${ARENA_BY_ID[id].name} (${STAT_LABELS[ARENA_BY_ID[id].stat]})`).join(", ")}
          </div>
        )}
      </div>
      {(s.stake > 1 || s.suddenDeath) && (
        <div className="arena-stake">
          {s.suddenDeath ? "Entscheidung!" : `Einsatz ${s.stake} 🌿`}
        </div>
      )}
    </section>
  );
}

function HandCard({
  id,
  value,
  role,
  dimmed,
  onClick,
  onInfo,
}: {
  id: string;
  value: number | null;
  role: "champion" | "support" | null;
  dimmed: boolean;
  onClick?: () => void;
  onInfo: () => void;
}) {
  const c = getCard(id);
  const ability = ABILITIES[id];
  return (
    <div className={`hcard card-${c.class} ${role ? `hcard-${role}` : ""} ${dimmed ? "hcard-dim" : ""}`}>
      <button type="button" className="hcard-main" onClick={onClick} disabled={!onClick}>
        <span className={`hcard-art realm-${c.realm}`}>
          <img src={`${import.meta.env.BASE_URL}cards/${c.slug}.webp`} alt="" loading="lazy" />
          <span className="hcard-cost" title={`Kosten ${cost(id)} Ambrosia`}>
            {cost(id)}
          </span>
          {value !== null && <span className="hcard-value">{value}</span>}
          {role && <span className="hcard-role">{role === "champion" ? "Champion" : "Verstärkung"}</span>}
        </span>
        <span className="hcard-name">
          {c.name} <span aria-hidden="true">{REALM_ICON[c.realm]}</span>
        </span>
        {ability && <span className="hcard-ability">★ {ability.name}</span>}
      </button>
      <button type="button" className="hcard-info" onClick={onInfo} aria-label={`${c.name} ansehen`}>
        i
      </button>
    </div>
  );
}

function Breakdown({ side, title, won }: { side: SideResult; title: string; won: boolean | null }) {
  const c = getCard(side.champion);
  return (
    <div className={`breakdown ${won === null ? "tie" : won ? "win" : "lose"}`}>
      <div className="breakdown-title">{title}</div>
      <div className={`breakdown-art realm-${c.realm}`}>
        <img src={`${import.meta.env.BASE_URL}cards/${c.slug}.webp`} alt={c.name} />
      </div>
      <div className="breakdown-name">
        {c.name}
        {side.swappedFrom ? ` (statt ${getCard(side.swappedFrom).name})` : ""}
      </div>
      <ul>
        {side.breakdown.map((b, i) => (
          <li key={i}>
            <span>{b.label}</span>
            <span>{i === 0 ? b.amount : b.amount >= 0 ? `+${b.amount}` : b.amount}</span>
          </li>
        ))}
      </ul>
      <div className="breakdown-total">{side.value}</div>
    </div>
  );
}

export function DuelScreen({ initial, onExit, onRestart }: Props) {
  const [s, setS] = useState(initial);
  const [champ, setChamp] = useState<string | null>(null);
  const [support, setSupport] = useState<string | null>(null);
  const [swap, setSwap] = useState<string[]>([]);
  const [reveal, setReveal] = useState<RoundResult | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const me = s.players[HUMAN];
  const them = s.players[AI];
  const amb = ambrosiaFor(s, HUMAN);
  const exhausted = s.phase === "play" && mustPlayExhausted(s, HUMAN);
  const spent = (champ ? cost(champ) : 0) + (support ? cost(support) : 0);

  function tap(id: string) {
    setHint(null);
    if (id === champ) {
      setChamp(null);
      setSupport(null);
      return;
    }
    if (id === support) {
      setSupport(null);
      return;
    }
    if (exhausted) {
      const cheapest = Math.min(...me.hand.map(cost));
      if (cost(id) !== cheapest) setHint("Keine Karte bezahlbar: Spiele die billigste mit halbem Wert.");
      else setChamp(id);
      return;
    }
    if (champ && canSupport(champ, id) && cost(champ) + cost(id) <= amb) {
      setSupport(id);
      return;
    }
    if (cost(id) > amb) {
      setHint(`${getCard(id).name} kostet ${cost(id)} Ambrosia, du hast ${amb}.`);
      return;
    }
    setChamp(id);
    setSupport(null);
  }

  function play() {
    if (!champ) return;
    const human = { champion: champ, support };
    const err = validatePlay(s, HUMAN, human);
    if (err) {
      setHint(err);
      return;
    }
    const ai = aiPlay(s, AI, them.aiLevel ?? "held");
    const next = playRound(s, [human, ai]);
    setS(next);
    setReveal(next.log[next.log.length - 1]);
    setChamp(null);
    setSupport(null);
    setHint(null);
  }

  function cont() {
    setReveal(null);
  }

  function doMulligan() {
    setS(mulligan(s, HUMAN, swap));
    setSwap([]);
  }

  const preview = champ
    ? exhausted
      ? Math.floor(getCard(champ).stats[ARENA_BY_ID[s.arena].stat] / 2)
      : estimateValue(s, HUMAN, champ, support)
    : null;

  const hud = (
    <header className="hud duel-hud">
      <button type="button" className="link" onClick={onExit}>
        ← Menü
      </button>
      <div className="hud-round">
        Runde {reveal ? reveal.round : s.round} / {MAX_ROUNDS}
      </div>
      <div className="hud-players">
        <span>
          Du <Laurels n={me.laurels} />
        </span>
        <span>
          {them.name} <Laurels n={them.laurels} />
        </span>
      </div>
    </header>
  );

  // ---------- Neuziehen ----------
  if (s.phase === "mulligan") {
    return (
      <div className="duel">
        {hud}
        <ArenaBanner s={s} />
        <div className="message">
          <p>Deine Starthand. Tippe Karten an, die du einmalig neu ziehen möchtest.</p>
        </div>
        <div className="hand">
          {me.hand.map((id) => (
            <HandCard
              key={id}
              id={id}
              value={estimateValue(s, HUMAN, id)}
              role={null}
              dimmed={swap.includes(id)}
              onClick={() => setSwap((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]))}
              onInfo={() => setDetail(id)}
            />
          ))}
        </div>
        <div className="duel-actions">
          <button type="button" className="primary" onClick={doMulligan}>
            {swap.length ? `${swap.length} ${swap.length === 1 ? "Karte" : "Karten"} neu ziehen` : "Hand behalten"}
          </button>
        </div>
        {detail && <Detail id={detail} onClose={() => setDetail(null)} />}
      </div>
    );
  }

  // ---------- Aufdecken ----------
  if (reveal) {
    const arena = ARENA_BY_ID[reveal.arena];
    const msg =
      reveal.winner === null
        ? "Gleichstand! Der Einsatz steigt."
        : reveal.winner === HUMAN
          ? `Du gewinnst ${reveal.laurelsWon} ${reveal.laurelsWon === 1 ? "Lorbeer" : "Lorbeeren"}!`
          : `${them.name} gewinnt ${reveal.laurelsWon} ${reveal.laurelsWon === 1 ? "Lorbeer" : "Lorbeeren"}.`;
    const supports = reveal.sides.map((x) => x.support);
    return (
      <div className="duel">
        {hud}
        <div className="reveal-arena">
          {STAT_ICON[arena.stat]} {arena.name}: {STAT_LABELS[arena.stat]}
        </div>
        <div className="reveal">
          <Breakdown side={reveal.sides[HUMAN]} title="Du" won={reveal.winner === null ? null : reveal.winner === HUMAN} />
          <div className="versus">gegen</div>
          <Breakdown side={reveal.sides[AI]} title={them.name} won={reveal.winner === null ? null : reveal.winner === AI} />
        </div>
        {supports[AI] && (
          <p className="muted center">
            {them.name} hat {getCard(supports[AI]!).name} als Verstärkung gespielt.
          </p>
        )}
        {reveal.events.length > 0 && (
          <ul className="events">
            {reveal.events.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
        <div
          className={`message message-${reveal.winner === null ? "tie" : reveal.winner === HUMAN ? "win" : "lose"}`}
          role="status"
          aria-live="polite"
        >
          <p>{msg}</p>
          <button type="button" className="primary" onClick={cont} autoFocus>
            {s.phase === "gameOver" ? "Ergebnis" : "Weiter"}
          </button>
        </div>
      </div>
    );
  }

  // ---------- Ende ----------
  if (s.phase === "gameOver") {
    const won = s.result === HUMAN;
    return (
      <div className="duel">
        {hud}
        <div className="panel result end-panel">
          <h2>{won ? "Sieg!" : "Niederlage"}</h2>
          <p className="end-laurels">
            <Laurels n={me.laurels} /> {me.laurels} : {them.laurels} <Laurels n={them.laurels} />
          </p>
          <p>
            {won ? "Die Götter sind dir gewogen." : `${them.name} holt sich den Kranz.`} {s.log.length} Runden gespielt.
          </p>
          <ol className="end-log">
            {s.log.map((r) => (
              <li key={r.round} className={r.winner === null ? "tie" : r.winner === HUMAN ? "win" : "lose"}>
                <span>{ARENA_BY_ID[r.arena].name}</span>
                <span>
                  {getCard(r.sides[HUMAN].champion).name} {r.sides[HUMAN].value} : {r.sides[AI].value}{" "}
                  {getCard(r.sides[AI].champion).name}
                </span>
              </li>
            ))}
          </ol>
          <div className="choices">
            <button type="button" className="primary" onClick={onRestart}>
              Noch einmal
            </button>
            <button type="button" className="choice" onClick={onExit}>
              Zum Menü
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Ausspielen ----------
  const err = champ ? validatePlay(s, HUMAN, { champion: champ, support }) : null;
  let prompt: string;
  if (hint) prompt = hint;
  else if (exhausted) prompt = "Keine Karte bezahlbar. Spiele deine billigste Karte mit halbem Wert.";
  else if (!champ) prompt = "Wähle deinen Champion. Die Zahl zeigt seinen Wert in dieser Arena.";
  else if (!support) prompt = "Optional: eine Verstärkung aus demselben Reich oder derselben Klasse (+10).";
  else prompt = "Bereit? Dann spiel aus.";
  const champAbility = champ ? ABILITIES[champ] : null;

  return (
    <div className="duel">
      {hud}
      <ArenaBanner s={s} />
      <div className="opponent">
        <span>
          {them.name}: {them.hand.length} Handkarten, {them.deck.length} im Stapel
        </span>
      </div>
      <div className="ambrosia" aria-label={`Ambrosia ${spent} von ${amb}`}>
        <span className="ambrosia-label">Ambrosia</span>
        {Array.from({ length: amb }, (_, i) => (
          <span key={i} className={i < spent ? "drop used" : "drop"}>
            ●
          </span>
        ))}
        <span className="ambrosia-count">
          {amb - spent} / {amb}
        </span>
      </div>
      <div className="hand">
        {me.hand.map((id) => {
          const role = id === champ ? "champion" : id === support ? "support" : null;
          const playable = exhausted ? cost(id) === Math.min(...me.hand.map(cost)) : cost(id) <= amb;
          return (
            <HandCard
              key={id}
              id={id}
              value={estimateValue(s, HUMAN, id)}
              role={role}
              dimmed={!role && !playable}
              onClick={() => tap(id)}
              onInfo={() => setDetail(id)}
            />
          );
        })}
      </div>
      <div className="message" role="status" aria-live="polite">
        <p>{prompt}</p>
        {champAbility && !exhausted && (
          <p className="champ-ability">
            ★ {champAbility.name}: {champAbility.text}
          </p>
        )}
        <button type="button" className="primary" onClick={play} disabled={!champ || !!err}>
          {champ ? `Ausspielen (Wert ${preview})` : "Ausspielen"}
        </button>
      </div>
      {detail && <Detail id={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="detail" onClick={(e) => e.stopPropagation()}>
        <CardView card={getCard(id)} ability={ABILITIES[id]} />
        <button type="button" className="primary" onClick={onClose}>
          Schließen
        </button>
      </div>
    </div>
  );
}

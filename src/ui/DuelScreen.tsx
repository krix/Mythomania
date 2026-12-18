import { useEffect, useState } from "react";
import { aiPlay } from "../duel/ai";
import { ABILITIES, ARENA_BY_ID, ITEM_BY_ID } from "../duel/data";
import {
  LAURELS_TO_WIN,
  MAX_ROUNDS,
  startsScene,
  ambrosiaFor,
  canSupport,
  cardOf,
  costOf,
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
import { STAT_KEYS, STAT_LABELS, type Card, type StatKey } from "../engine/types";
import { SceneAnnouncement, SceneBackground } from "./Scene";
import { CLASS_LABEL, CardView, REALM_ICON, STAT_ICON } from "./CardView";

const REALM_NAME = { himmel: "Himmel", meer: "Meer", erde: "Erde", unterwelt: "Unterwelt" } as const;
import { RevealView, explain } from "./RevealView";
import { SoundToggle } from "./SoundToggle";
import { play as sfx } from "./sound";
import { Icon } from "./Icon";

const HUMAN = 0;
const AI = 1;

interface Props {
  initial: DuelState;
  onExit: () => void;
  onRestart?: () => void;
  /** Odyssee: Kampf beendet, weiter im Lauf. */
  onFinish?: (s: DuelState) => void;
  /** Odyssee: Zwischenstand speichern. */
  onChange?: (s: DuelState) => void;
  /** Zusatzinfo in der Kopfzeile, z. B. Leben. */
  extraHud?: React.ReactNode | ((lostShown: number) => React.ReactNode);
  /** Odyssee: Ab so vielen verlorenen Runden sind die Herzen weg und der Kampf ist sofort verloren. */
  maxLosses?: number;
}

function Laurels({ n }: { n: number }) {
  return (
    <span className="laurels" aria-label={`${n} von ${LAURELS_TO_WIN} Lorbeeren`}>
      {Array.from({ length: LAURELS_TO_WIN }, (_, i) => (
        <span key={i} className={i < n ? "laurel on" : "laurel"}>
          <Icon name="laurel" />
        </span>
      ))}
    </span>
  );
}

function ArenaBanner({ s }: { s: DuelState }) {
  const arena = ARENA_BY_ID[s.arena];
  const upcoming = visibleUpcoming(s, HUMAN);
  return (
    <section className="arena-banner" aria-label="Schauplatz">
      <div className="arena-stat" aria-hidden="true">
        <Icon name={STAT_ICON[arena.stat]} />
      </div>
      <div className="arena-text">
        <div className="arena-line">
          <span className="arena-name">{arena.name}</span>
          <span className="arena-rule">
            Zählt: <strong>{STAT_LABELS[arena.stat]}</strong>
          </span>
        </div>
        {(arena.rule || upcoming.length > 0) && (
          <div className="arena-next">
            {arena.rule}
            {arena.rule && upcoming.length > 0 ? " · " : ""}
            {upcoming.length > 0 &&
              `Danach: ${upcoming.map((id) => `${ARENA_BY_ID[id].name} (${STAT_LABELS[ARENA_BY_ID[id].stat]})`).join(", ")}`}
          </div>
        )}
      </div>
      {(s.stake > 1 || s.suddenDeath) && (
        <div className="arena-stake">{s.suddenDeath ? "Entscheidung!" : <>Einsatz {s.stake} <Icon name="laurel" /></>}</div>
      )}
    </section>
  );
}

function HandCard({
  id,
  card,
  cost,
  value,
  role,
  dimmed,
  onClick,
  onInfo,
  onAbility,
  flipped,
  arenaStat,
  variant,
  tag,
  arenaBonus = 0,
}: {
  id: string;
  card: Card;
  cost: number;
  value: number | null;
  role: "champion" | "support" | null;
  dimmed: boolean;
  onClick?: () => void;
  onInfo: () => void;
  onAbility: () => void;
  flipped: boolean;
  arenaStat: StatKey;
  variant?: "worn" | "foil";
  tag?: { text: string; ok: boolean } | null;
  /** Bonus dieser Karte in der aktuellen Arena. */
  arenaBonus?: number;
}) {
  const c = card;
  const ability = ABILITIES[id];
  return (
    <div
      className={`hcard card-${c.class} ${variant ? `variant-${variant}` : ""} ${role ? `hcard-${role}` : ""} ${arenaBonus > 0 ? "hcard-arena" : ""} ${dimmed ? "hcard-dim" : tag && !tag.ok && !role ? "hcard-soft" : ""}`}
    >
      <div className={`hcard-flip ${flipped ? "is-flipped" : ""}`}>
        <button
          type="button"
          className="hcard-main hcard-face"
          onClick={(e) => {
            if (ability && (e.target as HTMLElement).closest(".hcard-ability")) {
              onAbility();
              return;
            }
            onClick?.();
          }}
          disabled={!onClick || flipped}
          tabIndex={flipped ? -1 : 0}
        >
          <span className={`hcard-art realm-${c.realm}`}>
            <img src={`${import.meta.env.BASE_URL}cards/${c.slug}.webp`} alt="" loading="lazy" />
            <span className="hcard-cost" title={`Kosten ${cost} Ambrosia`}>
              {cost}
            </span>
            {variant && <span className="variant-badge" title={variant === "foil" ? "Foliiert" : "Abgenutzt"}>{variant === "foil" ? "✦" : "≈"}</span>}
            {arenaBonus > 0 && <span className="hcard-arenabonus" title="Passt zum Schauplatz: Bonus ist im Wert enthalten">★ +{arenaBonus}</span>}
            {value !== null && <span className={arenaBonus > 0 ? "hcard-value boosted" : "hcard-value"}>{value}</span>}
            {!role && tag && <span className={`hcard-role hcard-tag ${tag.ok ? "tag-ok" : "tag-no"}`}>{tag.text}</span>}
            {role && <span className="hcard-role">{role === "champion" ? "Champion" : "Verstärkung"}</span>}
          </span>
          <span className="hcard-name">
            {c.name} <span aria-hidden="true"><Icon name={REALM_ICON[c.realm]} /></span>
          </span>
          <span className={ability ? "hcard-ability has-ability" : "hcard-ability"} title={ability?.text}>{ability ? `★ ${ability.name}` : "\u00a0"}</span>
        </button>
        <button type="button" className="hcard-back hcard-face" onClick={onInfo} tabIndex={flipped ? 0 : -1} aria-hidden={!flipped}>
          <span className="hb-name">
            {c.name} <span aria-hidden="true"><Icon name={REALM_ICON[c.realm]} /></span>
          </span>
          <span className="hb-stats">
            {STAT_KEYS.map((k) => (
              <span key={k} className={`hb-row ${k === arenaStat ? "on" : ""}`} title={STAT_LABELS[k]} aria-label={`${STAT_LABELS[k]} ${c.stats[k]}`}>
                <span aria-hidden="true"><Icon name={STAT_ICON[k]} /></span>
                <span className="hb-label">{STAT_LABELS[k]}</span>
                <b>{c.stats[k]}</b>
              </span>
            ))}
          </span>
        </button>
      </div>
      <button type="button" className="hcard-info" onClick={onInfo} aria-label={`${c.name}: Werte ${flipped ? "ausblenden" : "anzeigen"}`}>
        {flipped ? "↺" : "i"}
      </button>
    </div>
  );
}

export function DuelScreen({ initial, onExit, onRestart, onFinish, onChange, extraHud, maxLosses }: Props) {
  const [s, setS] = useState(initial);
  useEffect(() => {
    onChange?.(s);
  }, [s, onChange]);
  const cost = (id: string) => costOf(s, HUMAN, id);
  const [champ, setChamp] = useState<string | null>(null);
  const [support, setSupport] = useState<string | null>(null);
  const [swap, setSwap] = useState<string[]>([]);
  const [seen, setSeen] = useState<{ round: number; arena: string } | null>(null);
  const [reveal, setReveal] = useState<RoundResult | null>(null);
  const [flip, setFlip] = useState<string | null>(null);
  const [playedOpen, setPlayedOpen] = useState(false);
  const [abilityOf, setAbilityOf] = useState<string | null>(null);
  const [item, setItem] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [revealDone, setRevealDone] = useState(true);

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
    const human = { champion: champ, support, item };
    const err = validatePlay(s, HUMAN, human);
    if (err) {
      setHint(err);
      return;
    }
    const ai = aiPlay(s, AI, them.aiLevel ?? "held");
    let next = playRound(s, [human, ai]);
    if (maxLosses !== undefined && next.phase !== "gameOver" && next.log.filter((x) => x.winner === AI).length >= maxLosses) {
      next = { ...next, phase: "gameOver", result: AI };
    }
    sfx("card");
    if (s.players[HUMAN].mods?.[champ]?.variant === "foil") setTimeout(() => sfx("foil"), 250);
    if (item) sfx("item");
    setS(next);
    setRevealDone(false);
    setReveal(next.log[next.log.length - 1]);
    setChamp(null);
    setSupport(null);
    setItem(null);
    setHint(null);
  }

  const ended = s.phase === "gameOver" && !reveal;
  useEffect(() => {
    if (ended) sfx(s.result === HUMAN ? "fanfare" : s.result === null ? "tie" : "defeat");
  }, [ended]); // eslint-disable-line react-hooks/exhaustive-deps

  function cont() {
    setReveal(null);
  }

  function doMulligan() {
    setS(mulligan(s, HUMAN, swap));
    setSwap([]);
  }

  const preview = champ
    ? exhausted
      ? Math.floor(cardOf(s, HUMAN, champ).stats[ARENA_BY_ID[s.arena].stat] / 2)
      : estimateValue(s, HUMAN, champ, support) +
        (item === "nektar" ? 15 : item === "schmiedefeuer" && cost(champ) === 1 && getCard(champ).rarity === "gewoehnlich" ? 30 : 0)
    : null;
  const myItems = me.items ?? [];

  const shownLaurels = (p: number) =>
    reveal && !revealDone && reveal.winner === p ? s.players[p].laurels - reveal.laurelsWon : s.players[p].laurels;

  const hud = (
    <header className="hud duel-hud">
      <button type="button" className="btn back small" onClick={onExit}>
        ← Menü
      </button>
      <SoundToggle />
      <div className="hud-round">
        Runde {reveal ? reveal.round : s.round} / {MAX_ROUNDS}
        {typeof extraHud === "function" ? extraHud(s.log.filter((x) => x.winner === AI).length - (reveal && !revealDone && reveal.winner === AI ? 1 : 0)) : extraHud}
      </div>
      <div className="hud-players">
        <span>
          Du <Laurels n={shownLaurels(HUMAN)} />
        </span>
        <span>
          {them.name} <Laurels n={shownLaurels(AI)} />
        </span>
      </div>
    </header>
  );

  const abilityPop =
    abilityOf && ABILITIES[abilityOf] ? (
      <div className="overlay" onClick={() => setAbilityOf(null)}>
        <div className="panel ability-pop" onClick={(e) => e.stopPropagation()}>
          <h2>★ {ABILITIES[abilityOf].name}</h2>
          <p className="muted">{getCard(abilityOf).name}</p>
          <p>{ABILITIES[abilityOf].text}</p>
          <button type="button" className="primary" onClick={() => setAbilityOf(null)}>
            Schließen
          </button>
        </div>
      </div>
    ) : null;

  const announce =
    seen?.round !== s.round &&
    (seen?.arena !== s.arena || startsScene(s.round) || s.suddenDeath) &&
    !reveal &&
    s.phase !== "gameOver" ? (
      <SceneAnnouncement
        arenaId={s.arena}
        round={s.round}
        maxRounds={MAX_ROUNDS}
        stake={s.stake}
        stays={startsScene(s.round) && s.round < MAX_ROUNDS && !s.suddenDeath}
        onDone={() => setSeen({ round: s.round, arena: s.arena })}
      />
    ) : null;

  // ---------- Neuziehen ----------
  if (s.phase === "mulligan") {
    return (
      <div className="duel">
        <SceneBackground arenaId={s.arena} />
        {announce}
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
              cost={cost(id)}
              value={estimateValue(s, HUMAN, id)}
              role={null}
              dimmed={swap.includes(id)}
              onClick={() => setSwap((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]))}
              onInfo={() => {
                sfx("flip");
                setFlip((f) => (f === id ? null : id));
              }}
              onAbility={() => setAbilityOf(id)}
              flipped={flip === id}
              card={cardOf(s, HUMAN, id)}
              arenaStat={ARENA_BY_ID[s.arena].stat}
              variant={s.players[HUMAN].mods?.[id]?.variant}
              arenaBonus={ARENA_BY_ID[s.arena].bonus?.(cardOf(s, HUMAN, id)) ?? 0}
            />
          ))}
        </div>
        {abilityPop}
        <div className="duel-actions">
          <button type="button" className="primary" onClick={doMulligan}>
            {swap.length ? `${swap.length} ${swap.length === 1 ? "Karte" : "Karten"} neu ziehen` : "Hand behalten"}
          </button>
        </div>
      </div>
    );
  }

  // ---------- Aufdecken ----------
  if (reveal) {
    const names: [string, string] = ["Du", them.name];
    return (
      <div className="duel">
        <SceneBackground arenaId={reveal.arena} />
        {hud}
        <RevealView key={reveal.round + "-" + s.log.length} reveal={reveal} names={names} me={HUMAN} onStep={setRevealDone}>
          {(done) =>
            done && (
              <div
                className={`message message-${reveal.winner === null ? "tie" : reveal.winner === HUMAN ? "win" : "lose"}`}
                role="status"
                aria-live="polite"
              >
                <p>{explain(reveal, names, HUMAN)}</p>
                <button type="button" className="primary" onClick={cont} autoFocus>
                  {s.phase === "gameOver" ? "Ergebnis" : "Weiter"}
                </button>
              </div>
            )
          }
        </RevealView>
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
          <h2>{onFinish ? (won ? "Kampf gewonnen!" : "Kampf verloren") : won ? "Sieg!" : "Niederlage"}</h2>
          <p className="end-laurels">
            <Laurels n={me.laurels} /> {me.laurels} : {them.laurels} <Laurels n={them.laurels} />
          </p>
          <p>
            {won ? "Die Götter sind dir gewogen." : `${them.name} holt sich den Kranz.`} {s.log.length} Runden gespielt.
            {onFinish && !won ? " Das kostet dich nur Leben. Die Reise ist erst zu Ende, wenn deine Herzen aufgebraucht sind." : ""}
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
          {onFinish ? (
            <button type="button" className="primary" onClick={() => onFinish(s)}>
              Weiter
            </button>
          ) : (
            <div className="choices">
              <button type="button" className="primary" onClick={onRestart}>
                Noch einmal
              </button>
              <button type="button" className="choice" onClick={onExit}>
                Zum Menü
              </button>
            </div>
          )}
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
  else if (!support) {
    const cc = getCard(champ);
    const others = me.hand.filter((id) => id !== champ);
    const fits = others.filter((id) => canSupport(champ, id));
    const ok = fits.filter((id) => cost(champ) + cost(id) <= amb);
    if (ok.length) prompt = `Optional: Verstärkung antippen (+10). Möglich: ${ok.map((id) => getCard(id).name).join(", ")}.`;
    else if (fits.length) prompt = `Es gibt passende Verstärkungen, aber sie sind zu teuer (noch ${amb - cost(champ)} Ambrosia übrig).`;
    else
      prompt = `Keine Verstärkung möglich: Sie braucht dasselbe Reich (${REALM_NAME[cc.realm]}) oder dieselbe Klasse (${CLASS_LABEL[cc.class]}) wie ${cc.name}.`;
  }
  else prompt = "Bereit? Dann spiel aus.";
  const champAbility = champ ? ABILITIES[champ] : null;

  return (
    <div className="duel">
      <SceneBackground arenaId={s.arena} />
      {announce}
      {hud}
      <ArenaBanner s={s} />
      <div className="opponent">
        <span>
          {them.name}: {them.hand.length} Handkarten, {them.deck.length} im Stapel
        </span>{" "}
        <button type="button" className="btn back small" onClick={() => setPlayedOpen(true)}>
          Gespielt ({me.discard.length + them.discard.length})
        </button>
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
          let tag: { text: string; ok: boolean } | null = null;
          if (champ && !support && !exhausted && !role) {
            if (!canSupport(champ, id)) tag = { text: "passt nicht", ok: false };
            else if (cost(champ) + cost(id) > amb) tag = { text: "zu teuer", ok: false };
            else tag = { text: "+10 möglich", ok: true };
          }
          const playable = exhausted ? cost(id) === Math.min(...me.hand.map(cost)) : cost(id) <= amb;
          return (
            <HandCard
              key={id}
              id={id}
              cost={cost(id)}
              value={estimateValue(s, HUMAN, id)}
              role={role}
              dimmed={!role && !playable}
              tag={tag}
              onClick={() => tap(id)}
              onInfo={() => {
                sfx("flip");
                setFlip((f) => (f === id ? null : id));
              }}
              onAbility={() => setAbilityOf(id)}
              flipped={flip === id}
              card={cardOf(s, HUMAN, id)}
              arenaStat={ARENA_BY_ID[s.arena].stat}
              variant={s.players[HUMAN].mods?.[id]?.variant}
              arenaBonus={ARENA_BY_ID[s.arena].bonus?.(cardOf(s, HUMAN, id)) ?? 0}
            />
          );
        })}
      </div>
      <div className="message" role="status" aria-live="polite">
        {myItems.length > 0 && !exhausted && (
          <div className="item-row" aria-label="Gegenstände">
            {myItems.map((id, i) => {
              const it = ITEM_BY_ID[id];
              const on = item === id && myItems.indexOf(id) === i;
              return (
                <button
                  key={`${id}-${i}`}
                  type="button"
                  className={`item-chip ${on ? "on" : ""}`}
                  onClick={() => setItem(on ? null : id)}
                  title={it.text}
                >
                  <span aria-hidden="true"><Icon name={it.icon} /></span> {it.name}
                </button>
              );
            })}
          </div>
        )}
        {item && <p className="champ-ability"><Icon name={ITEM_BY_ID[item].icon} /> {ITEM_BY_ID[item].name}: {ITEM_BY_ID[item].text}</p>}
        <p>{prompt}</p>
        {champAbility && !exhausted && (
          <p className="champ-ability">
            ★ {champAbility.name}: {champAbility.text}
          </p>
        )}
        <button type="button" className="primary" onClick={play} disabled={!champ || !!err}>
          {champ
            ? support && preview !== null
              ? `Ausspielen (${preview - (support === "F2" ? 20 : 10)} + ${support === "F2" ? 20 : 10} = ${preview})`
              : `Ausspielen (Wert ${preview})`
            : "Ausspielen"}
        </button>
      </div>
      {abilityPop}
      {playedOpen && (
        <div className="overlay" onClick={() => setPlayedOpen(false)}>
          <div className="panel played-panel" onClick={(e) => e.stopPropagation()}>
            <h2>Bereits gespielt</h2>
            {s.noReshuffle && <p className="muted">Gespielte Karten bleiben bis zum Ende des Duells draußen.</p>}
            {[me, them].map((pl, idx) => (
              <div key={idx}>
                <h3>
                  {idx === 0 ? "Du" : pl.name} ({pl.discard.length})
                </h3>
                <div className="played-chips">
                  {pl.discard.length === 0 && <span className="muted">Noch nichts</span>}
                  {pl.discard.map((id) => (
                    <span key={id} className={`chip card-${getCard(id).class}`}>
                      {getCard(id).name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            <button type="button" className="primary" onClick={() => setPlayedOpen(false)}>
              Schließen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

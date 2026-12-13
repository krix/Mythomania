import { useEffect, useRef, useState } from "react";
import { aiStep } from "../battle/ai";
import { TRAIT_LABEL, TYPE_ICON, TYPE_LABEL, describe, needsTarget, resolve } from "../battle/cards";
import {
  AMBROSIA_MAX,
  HAND_MAX,
  SLOTS,
  canPlay,
  cardOf,
  endTurn,
  playCard,
  type BattleState,
  type DeckEntry,
  type Figure,
  type Side,
  type Target,
} from "../battle/engine";
import { newBattle } from "../battle/engine";
import { SoundToggle } from "./SoundToggle";
import { play as sfx } from "./sound";

const ME = 0;
const FOE = 1;
const art = (slug: string) => `${import.meta.env.BASE_URL}cards/${slug}.webp`;

const stars = (n: number) => "★".repeat(n);

function Fig({
  f,
  side,
  onClick,
  targetable,
  label,
}: {
  f: Figure | null;
  side: Side;
  onClick?: () => void;
  targetable?: boolean;
  label: string;
}) {
  if (!f) return <div className="bt-slot empty" aria-label={`${label}: leer`} />;
  const c = cardOf(side, f.card);
  return (
    <button
      type="button"
      className={`bt-slot fig ${targetable ? "target" : ""} ${f.ready ? "" : "sleepy"}`}
      onClick={onClick}
      disabled={!onClick}
      aria-label={`${c.name}: Angriff ${f.atk}, Leben ${f.hp}`}
    >
      <img src={art(c.slug)} alt="" />
      <span className="bt-atk">⚔ {f.atk}</span>
      <span className={`bt-hp ${f.hp < f.maxHp ? "hurt" : ""}`}>❤ {f.hp}</span>
      <span className="bt-name">
        {c.name} {c.level > 1 ? <i>{stars(c.level)}</i> : null}
      </span>
      <span className="bt-flags">
        {f.traits.map((t) => (
          <span key={t} title={TRAIT_LABEL[t].name}>
            {TRAIT_LABEL[t].icon}
          </span>
        ))}
        {f.stunned && <span title="Setzt aus">💫</span>}
        {f.poison && <span title="Vergiftet">☠️</span>}
        {!f.ready && <span title="Noch nicht bereit">💤</span>}
      </span>
    </button>
  );
}

function Hero({ side, targetable, onClick, mine }: { side: Side; targetable?: boolean; onClick?: () => void; mine?: boolean }) {
  const pct = Math.max(0, Math.round((side.hp / side.maxHp) * 100));
  return (
    <button type="button" className={`bt-hero ${targetable ? "target" : ""} ${mine ? "mine" : ""}`} onClick={onClick} disabled={!onClick}>
      <span className="bt-hero-name">{side.name}</span>
      <span className="bt-hpbar" aria-label={`Leben ${side.hp} von ${side.maxHp}`}>
        <span style={{ width: `${pct}%` }} />
        <b>
          ❤ {Math.max(0, side.hp)}/{side.maxHp}
        </b>
      </span>
      {side.shield > 0 && <span className="bt-shield">🛡 {side.shield}</span>}
      {side.poison && <span className="bt-shield">☠️</span>}
    </button>
  );
}

export function BattleScreen({
  me,
  foe,
  foeSkill,
  seed,
  onFinish,
  onExit,
}: {
  me: { name: string; deck: DeckEntry[] };
  foe: { name: string; deck: DeckEntry[]; hp: number };
  foeSkill: number;
  seed: number;
  onFinish: (won: boolean) => void;
  onExit: () => void;
}) {
  const [s, setS] = useState<BattleState>(() => newBattle(seed, { name: me.name, deck: me.deck }, { name: foe.name, deck: foe.deck, hp: foe.hp }));
  const [sel, setSel] = useState<number | null>(null);
  const [aiming, setAiming] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const logLen = useRef(0);
  const [lines, setLines] = useState<string[]>([]);

  const mine = s.sides[ME];
  const theirs = s.sides[FOE];
  const myTurn = s.active === ME && s.phase === "play";

  // Gegner am Zug: eine Aktion nach der anderen, damit man mitlesen kann
  useEffect(() => {
    if (s.phase !== "play" || s.active !== FOE) return;
    const id = setTimeout(() => {
      setS((cur) => {
        if (cur.phase !== "play" || cur.active !== FOE) return cur;
        const before = cur.sides[FOE].hand.length;
        const next = aiStep(cur, FOE, foeSkill, Math.random);
        if (next.sides[FOE].hand.length < before) sfx("card");
        return next;
      });
    }, 850);
    return () => clearTimeout(id);
  }, [s, foeSkill]);

  // Neue Protokollzeilen anzeigen und vertonen
  useEffect(() => {
    if (s.log.length > logLen.current) {
      const fresh = s.log.slice(logLen.current);
      logLen.current = s.log.length;
      setLines((l) => [...l, ...fresh].slice(-3));
      if (fresh.some((x) => x.includes("Schaden") || x.includes("trifft") || x.includes("greift"))) sfx("lose");
    }
  }, [s.log.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (s.phase === "over") setTimeout(() => sfx(s.winner === ME ? "fanfare" : "defeat"), 300);
  }, [s.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  function reset() {
    setSel(null);
    setAiming(false);
  }

  function cast(index: number, target?: Target) {
    try {
      const card = mine.hand[index];
      const next = playCard(s, ME, index, target);
      const c = cardOf(mine, card);
      sfx(c.type === "kaempfer" ? "card" : c.type === "verteidigung" ? "coin" : "win");
      setS(next);
      setHint(null);
    } catch (e) {
      setHint((e as Error).message);
    }
    reset();
  }

  function pressPlay() {
    if (sel === null) return;
    const err = canPlay(s, ME, sel);
    if (err) {
      setHint(err);
      return;
    }
    const c = cardOf(mine, mine.hand[sel]);
    if (needsTarget(c)) {
      // Ohne Figuren des Gegners bleibt nur der Held als Ziel
      const stunOnly = (c.effects ?? []).every((e) => e.kind === "stun");
      const figs = theirs.board.some(Boolean);
      if (stunOnly && !figs) {
        setHint("Der Gegner hat keine Figur, die man betäuben könnte.");
        return;
      }
      if (!figs) {
        cast(sel, { hero: true });
        return;
      }
      setAiming(true);
      return;
    }
    cast(sel);
  }

  function pressEnd() {
    reset();
    sfx("tap");
    setS(endTurn(s, ME));
  }

  const selCard = sel !== null ? cardOf(mine, mine.hand[sel]) : null;
  const stunOnly = selCard ? (selCard.effects ?? []).every((e) => e.kind === "stun") : false;
  const err = sel !== null ? canPlay(s, ME, sel) : null;
  const myPips = Array.from({ length: AMBROSIA_MAX }, (_, i) => i < mine.ambrosia);

  return (
    <div className="bt">
      <header className="hud bt-hud">
        <button type="button" className="link" onClick={onExit}>
          ← Aufgeben
        </button>
        <SoundToggle />
        <span className="muted">
          Zug {Math.ceil(s.turn / 2)} · {s.active === ME ? "Du" : foe.name}
        </span>
      </header>

      <Hero side={theirs} targetable={aiming && !stunOnly} onClick={aiming && !stunOnly ? () => cast(sel!, { hero: true }) : undefined} />
      <div className="bt-board foe">
        {Array.from({ length: SLOTS }, (_, i) => (
          <Fig
            key={i}
            f={theirs.board[i]}
            side={theirs}
            label={`Gegner Platz ${i + 1}`}
            targetable={aiming && !!theirs.board[i]}
            onClick={aiming && theirs.board[i] ? () => cast(sel!, { slot: i }) : () => setDetail(theirs.board[i]?.card ?? null)}
          />
        ))}
      </div>

      <div className="bt-log" aria-live="polite">
        {hint ? <b className="bt-hint">{hint}</b> : lines.length ? lines.map((l, i) => <span key={i}>{l}</span>) : <span>Dein Zug. Spiele Karten und beende den Zug.</span>}
        {aiming && <b className="bt-hint">Wähle ein Ziel.</b>}
      </div>

      <div className="bt-board mine">
        {Array.from({ length: SLOTS }, (_, i) => (
          <Fig key={i} f={mine.board[i]} side={mine} label={`Dein Platz ${i + 1}`} onClick={mine.board[i] ? () => setDetail(mine.board[i]!.card) : undefined} />
        ))}
      </div>
      <Hero side={mine} mine />
      <div className="bt-amb" aria-label={`Ambrosia ${mine.ambrosia}`}>
        <span>Ambrosia</span>
        {myPips.map((on, i) => (
          <i key={i} className={on ? "on" : ""} />
        ))}
        <b>{mine.ambrosia}</b>
        <small>
          Deck {mine.deck.length} · Hand {mine.hand.length}/{HAND_MAX}
        </small>
      </div>

      {selCard && myTurn && (
        <div className="bt-sel">
          <div>
            <b>
              {TYPE_ICON[selCard.type]} {selCard.name}
            </b>{" "}
            <span className="muted">
              {TYPE_LABEL[selCard.type]} · {selCard.cost} Ambrosia {selCard.level > 1 ? `· Stufe ${selCard.level}` : ""}
            </span>
            <p>
              {selCard.type === "kaempfer" ? `⚔ ${selCard.atk} ❤ ${selCard.hp}. ` : ""}
              {describe(selCard)}
            </p>
          </div>
          <div className="bt-sel-actions">
            {aiming ? (
              <button type="button" className="choice" onClick={() => setAiming(false)}>
                Abbrechen
              </button>
            ) : (
              <button type="button" className="primary" onClick={pressPlay} disabled={!!err}>
                {err ?? (selCard.type === "kaempfer" ? "Rufen" : "Ausspielen")}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="bt-hand">
        {mine.hand.map((id, i) => {
          const c = cardOf(mine, id);
          const ok = !canPlay(s, ME, i);
          return (
            <button
              key={`${id}-${i}`}
              type="button"
              className={`bt-card t-${c.type} ${sel === i ? "sel" : ""} ${ok && myTurn ? "ok" : "off"}`}
              onClick={() => {
                sfx("tap");
                setAiming(false);
                setHint(null);
                setSel(sel === i ? null : i);
              }}
              disabled={s.phase !== "play"}
            >
              <img src={art(c.slug)} alt="" />
              <span className="bt-cost">{c.cost}</span>
              <span className="bt-type">{TYPE_ICON[c.type]}</span>
              {c.type === "kaempfer" ? (
                <span className="bt-stats">
                  ⚔{c.atk} ❤{c.hp}
                </span>
              ) : (
                <span className="bt-stats">{c.title}</span>
              )}
              <span className="bt-cname">
                {c.name}
                {c.level > 1 ? <i> {stars(c.level)}</i> : null}
              </span>
            </button>
          );
        })}
      </div>

      <button type="button" className="primary bt-end" onClick={pressEnd} disabled={!myTurn}>
        {myTurn ? "Zug beenden" : s.phase === "over" ? "Kampf vorbei" : `${foe.name} ist am Zug …`}
      </button>

      {detail && (
        <div className="overlay" onClick={() => setDetail(null)}>
          <div className="panel bt-detail" onClick={(e) => e.stopPropagation()}>
            <DetailCard id={detail} level={mine.levels[detail] ?? theirs.levels[detail] ?? 1} />
            <button type="button" className="primary" onClick={() => setDetail(null)}>
              Schließen
            </button>
          </div>
        </div>
      )}

      {s.phase === "over" && (
        <div className="overlay">
          <div className="panel bt-result">
            <h2>{s.winner === ME ? "Sieg!" : "Niederlage"}</h2>
            <p>{s.winner === ME ? `${foe.name} ist besiegt.` : `${foe.name} war stärker. Verbessere dein Deck und versuch es noch einmal.`}</p>
            <button type="button" className="primary" onClick={() => onFinish(s.winner === ME)}>
              Weiter
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function DetailCard({ id, level }: { id: string; level: number }) {
  const c = resolve(id, level);
  return (
    <div className={`bt-big t-${c.type}`}>
      <img src={art(c.slug)} alt="" />
      <h3>
        {c.name} {level > 1 ? <i>{stars(level)}</i> : null}
      </h3>
      <p className="muted">
        {TYPE_ICON[c.type]} {TYPE_LABEL[c.type]} · {c.cost} Ambrosia
        {c.type === "kaempfer" ? ` · ⚔ ${c.atk} ❤ ${c.hp}` : ""}
      </p>
      <p>{describe(c)}</p>
    </div>
  );
}

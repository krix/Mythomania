import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { ARENA_BY_ID } from "../duel/data";
import type { RoundResult, SideResult } from "../duel/engine";
import { getCard } from "../engine/cards";
import { STAT_LABELS } from "../engine/types";
import { STAT_ICON } from "./CardView";
import { play as sfx } from "./sound";
import { Icon } from "./Icon";

const STEP_MS = 750;

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Ereignisse, die den Sieger ohne Zahlenvergleich bestimmen. */
const DECIDING = ["Blitz", "Sonnenpfeil", "Torwächter"];

interface Props {
  reveal: RoundResult;
  names: [string, string];
  /** Spieler, aus dessen Sicht erzählt wird. */
  me: 0 | 1;
  onStep?: (done: boolean) => void;
  children?: (done: boolean) => React.ReactNode;
}

function Art({ id }: { id: string }) {
  const c = getCard(id);
  const [failed, setFailed] = useState(false);
  return (
    <div className={`breakdown-art realm-${c.realm}`}>
      {failed ? (
        <span className="art-fallback">{c.name.slice(0, 1)}</span>
      ) : (
        <img src={`${import.meta.env.BASE_URL}cards/${c.slug}.webp`} alt={c.name} onError={() => setFailed(true)} />
      )}
    </div>
  );
}

function Side({
  side,
  title,
  shown,
  flipped,
  outcome,
  statLabel,
  events,
  mine,
  showEvents,
}: {
  statLabel: ReactNode;
  events: string[];
  mine: boolean;
  showEvents: boolean;
  side: SideResult;
  title: string;
  shown: number;
  flipped: boolean;
  outcome: "win" | "lose" | "tie" | null;
}) {
  const c = getCard(side.champion);
  const lines = side.breakdown.slice(0, shown);
  const supLine = side.breakdown.find((b) => b.label.startsWith("Verstärkung"));
  const blockedSupport = !!supLine && supLine.amount === 0;
  const supportBonus = supLine?.amount ?? 10;
  const running = lines.reduce((t, b) => t + b.amount, 0);
  return (
    <div className={`breakdown ${mine ? "side-me" : "side-them"} ${outcome ?? ""} ${flipped ? "flipped" : ""}`}>
      <div className="breakdown-title">{title}</div>
      <div className="flip">
        <div className="flip-inner">
          <div className="flip-back" aria-hidden="true">
            <span>M</span>
          </div>
          <div className="flip-front">
            <Art id={side.champion} />
            {side.support && (
              <span className={`support-thumb ${blockedSupport ? "blocked" : ""}`} title={`Verstärkung: ${getCard(side.support).name}`}>
                <img src={`${import.meta.env.BASE_URL}cards/${getCard(side.support).slug}.webp`} alt="" />
                <span className="support-bonus">{blockedSupport ? "0" : `+${supportBonus}`}</span>
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="breakdown-name">
        {flipped ? c.name : "?"}
        {flipped && side.swappedFrom ? ` (statt ${getCard(side.swappedFrom).name})` : ""}
      </div>
      <ul>
        {lines.map((b, i) => (
          <li key={i} className={`line-in ${i > 0 && b.amount < 0 ? "neg" : i > 0 ? "pos" : ""} ${b.byOpponent ? "by-opp" : ""}`}>
            <span>
              {i === 0 ? <>{statLabel}{b.label.includes("erschöpft") ? " (erschöpft, halb)" : ""}</> : b.label}
              {b.byOpponent && <small className="by-opp-tag">von {b.byOpponent}</small>}
            </span>
            <span>{i === 0 ? b.amount : b.amount >= 0 ? `+${b.amount}` : b.amount}</span>
          </li>
        ))}
      </ul>
      {showEvents && events.length > 0 && (
        <ul className="side-events">
          {events.map((e, i) => (
            <li key={i} className="event-in" style={{ animationDelay: `${i * 120}ms` }}>
              ★ {e}
            </li>
          ))}
        </ul>
      )}
      <div key={running} className={`breakdown-total ${shown > 0 ? "pop" : ""}`}>
        {shown > 0 ? running : "–"}
      </div>
      {outcome === "win" && <div className="laurel-fly"><Icon name="laurel" /></div>}
    </div>
  );
}

/** Erklärt in einem Satz, warum die Runde so ausging. */
export function explain(r: RoundResult, names: [string, string], me: 0 | 1): string {
  const deciding = r.events.find((e) => DECIDING.some((d) => e.startsWith(d)));
  const [a, b] = [r.sides[0], r.sides[1]];
  const cn = (s: SideResult) => getCard(s.champion).name;
  if (r.winner === null) return `Beide kommen auf ${a.value}. Gleichstand, die nächste Runde zählt mehr.`;
  const w = r.winner;
  const l = (1 - w) as 0 | 1;
  const ws = r.sides[w];
  const ls = r.sides[l];
  if (deciding) return deciding;
  const diff = ws.value - ls.value;
  // Größter Unterschied außerhalb des Grundwerts
  const extra = (s: SideResult) => s.breakdown.slice(1);
  const bestBonus = extra(ws).reduce<{ label: string; amount: number } | null>(
    (m, x) => (x.amount > (m?.amount ?? 0) ? x : m),
    null,
  );
  const worstMalus = extra(ls).reduce<{ label: string; amount: number } | null>(
    (m, x) => (x.amount < (m?.amount ?? 0) ? x : m),
    null,
  );
  const baseDiff = ws.breakdown[0].amount - ls.breakdown[0].amount;
  const who = w === me ? "Du gewinnst" : `${names[w]} gewinnt`;
  let why: string;
  if (worstMalus && worstMalus.amount <= -diff) why = `${worstMalus.label} (${worstMalus.amount}) hat ${cn(ls)} ausgebremst.`;
  else if (baseDiff < 0 && bestBonus) why = `${cn(ws)} lag zuerst hinten, ${bestBonus.label} (+${bestBonus.amount}) hat es gedreht.`;
  else if (baseDiff > 0) why = `${cn(ws)} ist hier einfach stärker (${ws.breakdown[0].amount} zu ${ls.breakdown[0].amount}).`;
  else why = bestBonus ? `Den Ausschlag gab ${bestBonus.label} (+${bestBonus.amount}).` : "";
  void a;
  void b;
  return `${who} mit ${ws.value} zu ${ls.value}, ${diff} ${diff === 1 ? "Punkt" : "Punkte"} Vorsprung. ${why}`.trim();
}

export function RevealView({ reveal, names, me, onStep, children }: Props) {
  const lines = Math.max(reveal.sides[0].breakdown.length, reveal.sides[1].breakdown.length);
  const hasEvents = reveal.events.length > 0;
  // Schritte: 0 verdeckt, 1 umgedreht, (2 Ereignisse), dann je eine Zeile, zuletzt Ergebnis
  const evStep = hasEvents ? 2 : null;
  const firstLine = hasEvents ? 3 : 2;
  const resultStep = firstLine + lines;
  const [step, setStep] = useState(() => (reducedMotion() ? resultStep : 0));
  const done = step >= resultStep;

  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setStep((x) => x + 1), step === 0 ? 350 : STEP_MS);
    return () => clearTimeout(t);
  }, [step, done]);

  useEffect(() => {
    onStep?.(done);
  }, [done, onStep]);

  // Ton: Karten umdrehen, dann Ergebnis
  useEffect(() => {
    if (step === 1) sfx("flip");
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (done) sfx(reveal.winner === null ? "tie" : reveal.winner === me ? "win" : "lose");
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = Math.max(0, step - firstLine + 1);
  const owners = reveal.eventOwners ?? reveal.events.map(() => null);
  const eventsOf = (p: 0 | 1 | null) => reveal.events.filter((_, i) => (owners[i] ?? null) === p);
  const showEvents = evStep !== null && step >= evStep;
  const arena = ARENA_BY_ID[reveal.arena];
  const outcome = (p: 0 | 1) =>
    !done ? null : reveal.winner === null ? "tie" : reveal.winner === p ? "win" : "lose";
  const other = (1 - me) as 0 | 1;
  const [mv, ov] = [reveal.sides[me].value, reveal.sides[other].value];
  // Balken betonen den Unterschied: gemeinsamer Sockel wird abgezogen
  const floor = Math.max(0, Math.min(mv, ov) * 0.8);
  const [bm, bo] = [Math.max(1, mv - floor), Math.max(1, ov - floor)];
  const total = bm + bo;

  return (
    <div className="reveal-wrap" onClick={() => !done && setStep(resultStep)}>
      <div className="reveal-arena">
        <Icon name={STAT_ICON[arena.stat]} /> {arena.name}: {STAT_LABELS[arena.stat]}
      </div>
      <div className="reveal">
        <Side
          mine
          events={eventsOf(me)}
          showEvents={showEvents}
          statLabel={<><Icon name={STAT_ICON[arena.stat]} /> {STAT_LABELS[arena.stat]}</>}
          side={reveal.sides[me]} title={names[me]} shown={shown} flipped={step >= 1} outcome={outcome(me)} />
        <div className="versus">gegen</div>
        <Side
          mine={false}
          events={eventsOf(other)}
          showEvents={showEvents}
          statLabel={<><Icon name={STAT_ICON[arena.stat]} /> {STAT_LABELS[arena.stat]}</>}
          side={reveal.sides[other]}
          title="Gegner"
          shown={shown}
          flipped={step >= 1}
          outcome={outcome(other)}
        />
      </div>
      {reveal.sides[other].support && step >= 1 && (
        <p className="muted center line-in">
          {names[other]} spielt {getCard(reveal.sides[other].support!).name} als Verstärkung.
        </p>
      )}
      {showEvents && eventsOf(null).length > 0 && (
        <ul className="events">
          {eventsOf(null).map((e, i) => (
            <li key={i} className="event-in" style={{ animationDelay: `${i * 120}ms` }}>
              ★ {e}
            </li>
          ))}
        </ul>
      )}
      {done && (
        <div className="tug" aria-hidden="true">
          <div className="tug-bar">
            <div className="tug-me" style={{ width: `${(bm / total) * 100}%` }}>
              {mv}
            </div>
            <div className="tug-them" style={{ width: `${(bo / total) * 100}%` }}>
              {ov}
            </div>
          </div>
        </div>
      )}
      {!done && <p className="muted center skip-hint">Tippen zum Überspringen</p>}
      {children?.(done)}
    </div>
  );
}

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { ARENA_BY_ID } from "../duel/data";
import {
  FIGHTS,
  TOTAL_PLAYS,
  aiPick,
  arenaValue,
  hits,
  nextFight,
  play,
  whoseTurn,
  type ChainState,
} from "../chain/engine";
import { getCard } from "../engine/cards";
import { STAT_LABELS } from "../engine/types";
import type { AiLevel } from "../engine/types";
import { STAT_ICON } from "./CardView";
import { SoundToggle } from "./SoundToggle";
import { play as sfx } from "./sound";
import { Icon } from "./Icon";

const ME = 0;
const AI = 1;
const img = (slug: string) => `${import.meta.env.BASE_URL}cards/${slug}.webp`;

export function ChainScreen({
  initial,
  aiLevel,
  onExit,
  onRestart,
}: {
  initial: ChainState;
  aiLevel: AiLevel;
  onExit: () => void;
  onRestart: () => void;
}) {
  const [s, setS] = useState(initial);
  const level = aiLevel === "lehrling" ? "lehrling" : "held";
  const t = s.plays.length;
  const turn = whoseTurn(s);
  const lastCmp = s.comparisons[s.comparisons.length - 1];

  // Zug des Gegners
  useEffect(() => {
    if (s.phase !== "play" || turn !== AI) return;
    const id = setTimeout(() => {
      sfx("card");
      setS((cur) => (cur.phase === "play" && whoseTurn(cur) === AI ? play(cur, aiPick(cur, AI, level)) : cur));
    }, 900);
    return () => clearTimeout(id);
  }, [s, turn, level]);

  // Ton für Vergleiche und Kampfende
  useEffect(() => {
    if (!lastCmp) return;
    sfx(lastCmp.winner === null ? "tie" : lastCmp.winner === ME ? "win" : "lose");
  }, [s.comparisons.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (s.phase === "gameOver") setTimeout(() => sfx(s.result === ME ? "fanfare" : s.result === null ? "tie" : "defeat"), 700);
  }, [s.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const h = hits(s);
  const curArena = t >= 1 && t <= TOTAL_PLAYS - 1 ? s.arenas[t - 1] : null;
  const target = t >= 1 ? s.plays[t - 1] : null;

  function pick(card: string) {
    if (s.phase !== "play" || turn !== ME) return;
    sfx("card");
    setS(play(s, card));
  }

  const strip = (
    <div className="chain-strip" aria-label="Schauplätze der fünf Vergleiche">
      {s.arenas.map((id, i) => {
        const a = ARENA_BY_ID[id];
        const c = s.comparisons[i];
        const cls = c ? (c.winner === null ? "tie" : c.winner === ME ? "win" : "lose") : i === t - 1 ? "now" : "";
        return (
          <div key={id} className={`chain-arena ${cls}`} title={`${a.name}: ${STAT_LABELS[a.stat]}${a.rule ? `, ${a.rule}` : ""}`}>
            <span className="ca-icon"><Icon name={STAT_ICON[a.stat]} /></span>
            <span className="ca-name">{a.name}</span>
            <span className="ca-res">{c ? (c.winner === null ? "=" : c.winner === ME ? "✓" : "✗") : "·"}</span>
          </div>
        );
      })}
    </div>
  );

  const line = (
    <div className="chain-line">
      {Array.from({ length: TOTAL_PLAYS }, (_, i) => {
        const pl = s.plays[i];
        const mine = pl ? pl.player === ME : ((s.starter + i) % 2) === ME;
        return (
          <div key={i} className={`chain-slot ${mine ? "mine" : "theirs"} ${pl ? "filled" : ""}`}>
            {pl ? (
              <>
                <img src={img(getCard(pl.card).slug)} alt="" />
                <span className="cs-name">{getCard(pl.card).name}</span>
              </>
            ) : (
              <span className="cs-empty">{mine ? "Du" : "Gegner"}</span>
            )}
          </div>
        );
      })}
    </div>
  );

  let hint: ReactNode;
  if (s.phase !== "play") hint = "";
  else if (turn === AI) hint = "Der Gegner wählt …";
  else if (!target) hint = `Du eröffnest. Die Karte wird gleich im Wert ${STAT_LABELS[ARENA_BY_ID[s.arenas[0]].stat]} herausgefordert.`;
  else
    hint = <>Antworte auf {getCard(target.card).name}: <Icon name={STAT_ICON[ARENA_BY_ID[curArena!].stat]} /> {STAT_LABELS[ARENA_BY_ID[curArena!].stat]} {arenaValue(target.card, curArena!)}</>;

  const hud = (
    <header className="hud duel-hud">
      <button type="button" className="btn back small" onClick={onExit}>
        ← Menü
      </button>
      <SoundToggle />
      <div className="hud-round">
        Kampf {s.fight + 1} / {FIGHTS}
        <span className="muted"> · Treffer {h[ME]}:{h[AI]}</span>
      </div>
      <div className="hud-players">
        <span>
          Du {s.wins[ME]}
        </span>
        <span>
          Gegner {s.wins[AI]}
        </span>
      </div>
    </header>
  );

  const over = s.phase !== "play" && (
    <div className="panel result chain-result">
      {s.phase === "gameOver" ? (
        <h2>{s.result === ME ? "Sieg!" : s.result === null ? "Unentschieden" : "Niederlage"}</h2>
      ) : (
        <h2>{s.fights[s.fights.length - 1] === ME ? "Kampf gewonnen" : s.fights[s.fights.length - 1] === null ? "Kampf unentschieden" : "Kampf verloren"}</h2>
      )}
      <p>
        Treffer in diesem Kampf: {h[ME]} : {h[AI]}. Kämpfe: {s.wins[ME]} : {s.wins[AI]}.
      </p>
      {s.phase === "fightEnd" ? (
        <button type="button" className="primary" onClick={() => setS(nextFight(s))}>
          Nächster Kampf
        </button>
      ) : (
        <>
          <button type="button" className="primary" onClick={onRestart}>
            Noch einmal
          </button>
          <button type="button" className="choice" onClick={onExit}>
            Zum Menü
          </button>
        </>
      )}
    </div>
  );

  return (
    <div className="duel chain">
      {hud}
      {strip}
      {line}
      <p className="chain-hint">{hint}</p>
      {over}
      {s.phase === "play" && (
        <div className="chain-hand">
          {s.hands[ME].map((id) => {
            const c = getCard(id);
            const now = curArena ? arenaValue(id, curArena) : null;
            const beats = now !== null && target ? now > arenaValue(target.card, curArena!) : null;
            const nextA = t < TOTAL_PLAYS - 1 ? s.arenas[t] : null;
            return (
              <button
                key={id}
                type="button"
                className={`chain-card card-${c.class} ${beats === true ? "beats" : beats === false ? "loses" : ""}`}
                disabled={turn !== ME}
                onClick={() => pick(id)}
              >
                <img src={img(c.slug)} alt="" />
                <span className="cc-name">{c.name}</span>
                <span className="cc-vals">
                  {curArena ? (
                    <b>
                      <Icon name={STAT_ICON[ARENA_BY_ID[curArena].stat]} /> {now}
                    </b>
                  ) : (
                    <b>
                      <Icon name={STAT_ICON[ARENA_BY_ID[s.arenas[0]].stat]} /> {arenaValue(id, s.arenas[0])}
                    </b>
                  )}
                  {nextA && curArena && (
                    <i>
                      dann <Icon name={STAT_ICON[ARENA_BY_ID[nextA].stat]} /> {arenaValue(id, nextA)}
                    </i>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

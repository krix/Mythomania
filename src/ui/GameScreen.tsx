import { useEffect, useMemo, useRef, useState } from "react";
import { chooseStat } from "../engine/ai";
import { getCard } from "../engine/cards";
import { applyAction } from "../engine/game";
import { createRng } from "../engine/rng";
import { STAT_LABELS, type GameState, type RoundResult, type StatKey } from "../engine/types";
import { CardView } from "./CardView";

const HUMAN = 0;
const AI = 1;
const AI_DELAY_MS = 1000;

interface Props {
  initial: GameState;
  onExit: () => void;
  onRestart: () => void;
}

export function GameScreen({ initial, onExit, onRestart }: Props) {
  const [state, setState] = useState(initial);
  const [reveal, setReveal] = useState<RoundResult | null>(null);
  const [showEnd, setShowEnd] = useState(false);
  const rng = useMemo(() => createRng(initial.seed ^ 0x5bd1e995), [initial.seed]);
  const busy = useRef(false);

  const humanTurn = !reveal && state.phase === "choice" && state.chooser === HUMAN;
  const aiTurn = !reveal && state.phase === "choice" && state.chooser === AI;

  function choose(stat: StatKey) {
    if (busy.current) return;
    busy.current = true;
    const next = applyAction(state, { type: "choose", stat });
    setState(next);
    setReveal(next.log[next.log.length - 1]);
    busy.current = false;
  }

  useEffect(() => {
    if (!aiTurn) return;
    const ai = state.players[AI];
    const t = setTimeout(() => choose(chooseStat(ai.aiLevel ?? "held", ai.stack[0], rng)), AI_DELAY_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiTurn, state]);

  function next() {
    setReveal(null);
    if (state.phase === "gameOver") setShowEnd(true);
  }

  const [me, them] = state.players;
  const myCardId = reveal ? reveal.cards[HUMAN] : me.stack[0];
  const theirCardId = reveal ? reveal.cards[AI] : them.stack[0];

  const outcomeFor = (p: number) =>
    !reveal ? null : reveal.winner === null ? "tie" : reveal.winner === p ? "win" : "lose";

  let message: string;
  if (reveal) {
    const stat = STAT_LABELS[reveal.stat];
    const [a, b] = reveal.values;
    const who = reveal.chooser === HUMAN ? "Du hast" : `${them.name} hat`;
    const head = `${who} ${stat} gewählt: ${a} gegen ${b}.`;
    if (reveal.winner === null) message = `${head} Gleichstand! Beide Karten kommen in den Topf.`;
    else if (reveal.winner === HUMAN)
      message = `${head} Du gewinnst ${reveal.cardsWon} ${reveal.cardsWon === 1 ? "Karte" : "Karten"}.`;
    else message = `${head} ${them.name} gewinnt ${reveal.cardsWon} Karten.`;
  } else if (humanTurn) {
    message = state.pot.length ? "Gleichstand! Du wählst noch einmal." : "Du bist dran: Wähle einen Wert.";
  } else {
    message = `${them.name} überlegt …`;
  }

  const limit = state.options.roundLimit;
  const shownRound = reveal ? reveal.round : state.round;

  return (
    <div className="game">
      <header className="hud">
        <button type="button" className="btn back small" onClick={onExit}>
          ← Menü
        </button>
        <div className="hud-round">
          Runde {shownRound}
          {limit ? ` / ${limit}` : ""}
        </div>
        <div className="hud-counts">
          <span title="Deine Karten">Du: {me.stack.length}</span>
          <span title="Karten im Topf">Topf: {state.pot.length}</span>
          <span title="Karten des Computers">
            {them.name}: {them.stack.length}
          </span>
        </div>
      </header>

      <div className="table">
        <div className="seat">
          <div className="seat-label">Du</div>
          <CardView
            card={myCardId ? getCard(myCardId) : undefined}
            highlight={reveal?.stat}
            outcome={outcomeFor(HUMAN)}
            onPick={humanTurn ? choose : undefined}
            showMyth={!!reveal}
          />
        </div>
        <div className="seat">
          <div className="seat-label">{them.name}</div>
          <CardView
            card={theirCardId ? getCard(theirCardId) : undefined}
            faceDown={!reveal}
            highlight={reveal?.stat}
            outcome={outcomeFor(AI)}
            showMyth={!!reveal}
          />
        </div>
      </div>

      <div className={`message ${reveal ? `message-${outcomeFor(HUMAN)}` : ""}`} role="status" aria-live="polite">
        <p>{message}</p>
        {reveal && (
          <button type="button" className="primary" onClick={next} autoFocus>
            {state.phase === "gameOver" ? "Ergebnis" : "Weiter"}
          </button>
        )}
      </div>

      {showEnd && (
        <div className="overlay">
          <div className="panel result">
            <h2>
              {state.result === HUMAN ? "Sieg!" : state.result === "draw" ? "Unentschieden" : "Niederlage"}
            </h2>
            <p>
              {state.endReason === "allCards"
                ? state.result === HUMAN
                  ? "Du hast alle Karten gewonnen."
                  : state.result === "draw"
                    ? "Niemand hat mehr Karten."
                    : `${them.name} hat alle Karten gewonnen.`
                : `Rundenlimit erreicht: ${me.stack.length} zu ${them.stack.length} Karten.`}
            </p>
            <p className="muted">{state.log.length} Runden gespielt.</p>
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
      )}
    </div>
  );
}

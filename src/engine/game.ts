import { getCard } from "./cards";
import { createRng, shuffle } from "./rng";
import type { Action, GameOptions, GameState, Player, StatKey } from "./types";

export interface NewGameConfig {
  seed: number;
  cardIds: string[];
  players: [Omit<Player, "stack">, Omit<Player, "stack">];
  options?: Partial<GameOptions>;
}

export const DEFAULT_OPTIONS: GameOptions = { roundLimit: 60 };

/** Neue Partie nach GDD: mischen, halbieren, Startspieler auslosen. */
export function newGame(config: NewGameConfig): GameState {
  const rng = createRng(config.seed);
  const deck = shuffle(config.cardIds, rng);
  const half = Math.floor(deck.length / 2);
  const chooser = rng() < 0.5 ? 0 : 1;
  return {
    seed: config.seed,
    round: 1,
    options: { ...DEFAULT_OPTIONS, ...config.options },
    players: [
      { ...config.players[0], stack: deck.slice(0, half) },
      { ...config.players[1], stack: deck.slice(half, half * 2) },
    ],
    chooser,
    pot: [],
    phase: "choice",
    log: [],
    result: null,
    endReason: null,
  };
}

/** Reine Funktion: wendet eine Aktion an und gibt den neuen Zustand zurück. */
export function applyAction(state: GameState, action: Action): GameState {
  if (state.phase !== "choice") throw new Error("Das Spiel ist bereits beendet.");
  if (action.type !== "choose") throw new Error("Unbekannte Aktion");
  return resolveRound(state, action.stat);
}

function resolveRound(state: GameState, stat: StatKey): GameState {
  const [p0, p1] = state.players;
  const s0 = p0.stack.slice();
  const s1 = p1.stack.slice();
  const c0 = s0.shift()!;
  const c1 = s1.shift()!;
  const v0 = getCard(c0).stats[stat];
  const v1 = getCard(c1).stats[stat];

  let pot = state.pot.slice();
  let chooser = state.chooser;
  let winner: number | null = null;
  let cardsWon = 0;

  if (v0 === v1) {
    // Gleichstand: beide Karten in den Topf, derselbe Spieler wählt erneut.
    pot = pot.concat([c0, c1]);
  } else {
    winner = v0 > v1 ? 0 : 1;
    // Gewinner legt eigene Karte, dann die des Verlierers, dann den Topf unter seinen Stapel.
    const own = winner === 0 ? c0 : c1;
    const other = winner === 0 ? c1 : c0;
    const won = [own, other, ...pot];
    cardsWon = won.length;
    (winner === 0 ? s0 : s1).push(...won);
    pot = [];
    chooser = winner;
  }

  const next: GameState = {
    ...state,
    players: [
      { ...p0, stack: s0 },
      { ...p1, stack: s1 },
    ],
    pot,
    chooser,
    log: state.log.concat({
      round: state.round,
      chooser: state.chooser,
      stat,
      cards: [c0, c1],
      values: [v0, v1],
      winner,
      cardsWon,
    }),
  };
  return checkEnd(next);
}

function checkEnd(state: GameState): GameState {
  const [a, b] = state.players.map((p) => p.stack.length);
  // Ein Spieler hat keine Karten mehr (auch nach Gleichstand): der andere gewinnt.
  if (a === 0 || b === 0) {
    const result = a === 0 && b === 0 ? "draw" : a === 0 ? 1 : 0;
    return { ...state, phase: "gameOver", result, endReason: "allCards" };
  }
  const limit = state.options.roundLimit;
  if (limit !== null && state.round >= limit) {
    const result = a === b ? "draw" : a > b ? 0 : 1;
    return { ...state, phase: "gameOver", result, endReason: "roundLimit" };
  }
  return { ...state, round: state.round + 1 };
}

export function topCard(state: GameState, player: number): string | undefined {
  return state.players[player].stack[0];
}

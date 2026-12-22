/**
 * Lehrkampf: ein fester, kurzer Übungskampf für Neulinge der Götterschlacht.
 * Der Spieler beginnt und bekommt eine feste Starthand, damit die Hinweise im Kampf immer passen.
 */
import { SLOTS, canPlay, cardOf, newBattle, type BattleState, type DeckEntry } from "./engine";
import type { BType } from "./cards";
import type { Opponent } from "./chapters";

/** Belohnung für den ersten Sieg im Lehrkampf. */
export const LEHRKAMPF_DRACHMEN = 20;

/** Feste Starthand: Wächter, Sonnenpfeil, Flötenspiel, Bogenschütze. */
const HAND = ["G3", "B2", "C3", "E3"];
/** Der Rest des Decks, in dieser Reihenfolge gezogen. */
const REST = ["H4", "D4", "E4", "H1", "G1", "B3", "D2", "A3"];

const FOE_HAND = ["G1", "H2", "G3", "C3"];
const FOE_REST = ["G2", "H2", "G1", "H1", "C3", "G2", "H1", "G3"];

export const LEHRLING: Opponent = {
  id: "lehrkampf",
  name: "Übungsgegner",
  blurb: "Ein geduldiger Gegner zum Üben.",
  cards: [...FOE_HAND, ...FOE_REST],
  level: 1,
  hp: 8,
  skill: 0.3,
  drachmen: LEHRKAMPF_DRACHMEN,
  packs: 0,
  portrait: "pegasus",
  arena: "troja",
};

const entries = (ids: string[]): DeckEntry[] => ids.map((id) => ({ id, level: 1 }));

/** Neuer Lehrkampf: der Spieler beginnt, Hand und Zugreihenfolge sind fest. */
export function newGuidedBattle(seed: number): BattleState {
  for (let i = 0; i < 400; i++) {
    const s = newBattle(seed + i, { name: "Du", deck: entries([...HAND, ...REST]) }, { name: LEHRLING.name, deck: entries(LEHRLING.cards), hp: LEHRLING.hp });
    if (s.active !== 0) continue;
    s.sides[0].hand = HAND.slice();
    s.sides[0].deck = REST.slice();
    s.sides[1].hand = FOE_HAND.slice();
    s.sides[1].deck = FOE_REST.slice();
    return s;
  }
  throw new Error("kein Seed");
}

export type GuidePulse = "kaempfer" | "verteidigung" | "angriff" | "end" | null;
export interface GuideStep {
  text: string;
  pulse: GuidePulse;
}

export const GUIDE_INTRO: { title: string; text: string; spot: "hero" | "amb" | "hand" | "" }[] = [
  { title: "Willkommen im Lehrkampf!", text: "Bring das Leben des Gegners (oben rechts) auf 0, bevor er deines (oben links) erreicht. Hier kann nichts schiefgehen: Der Kampf ist kurz und der Gegner geduldig.", spot: "hero" },
  { title: "Ambrosia", text: "Jede Karte kostet Ambrosia. Du bekommst sie zu Beginn jedes Zuges neu: im ersten Zug 3, dann immer eine mehr.", spot: "amb" },
  { title: "Deine Hand", text: "Unten liegen deine Karten. Kämpfer bleiben auf dem Feld und greifen an. Zauber wirken sofort. Hältst du eine Karte gedrückt, siehst du alles über sie.", spot: "hand" },
];

/** Was der Hinweis im Kampf gerade sagt, abgeleitet aus dem Spielstand. */
export function guideStep(s: BattleState, busy: boolean): GuideStep | null {
  if (s.phase !== "play") return null;
  const me = s.sides[0];
  if (s.active !== 0) return { text: "Der Gegner ist am Zug. Am Zugende greifen seine Figuren an.", pulse: null };
  if (busy) return { text: "Am Zugende greifen alle bereiten Figuren an, jede die Figur gegenüber oder sonst den Helden.", pulse: null };
  const playable = (type: BType) =>
    me.hand.some((id, i) => cardOf(me, id).type === type && !canPlay(s, 0, i));
  const firstTurn = me.turns <= 1;
  const board = me.board.filter(Boolean).length;
  if (board === 0 && playable("kaempfer")) {
    return { text: "Ruf einen Kämpfer: Zieh eine Kämpferkarte aufs Spielfeld. Neue Figuren greifen erst im nächsten Zug an.", pulse: "kaempfer" };
  }
  if (firstTurn && playable("verteidigung")) {
    return { text: "Zauber wirken sofort. Zieh die Verteidigungskarte aufs Spielfeld: Sie gibt deinem Helden einen Schild.", pulse: "verteidigung" };
  }
  if (!firstTurn && playable("angriff")) {
    if (!s.sides[1].board.some(Boolean)) {
      return { text: "Eine Angriffskarte wirkt auf ein Ziel. Der Gegner hat keine Figur, also zieh sie aufs Spielfeld und sie trifft seinen Helden.", pulse: "angriff" };
    }
    return { text: "Eine Angriffskarte braucht ein Ziel: Zieh sie aufs Spielfeld und tippe dann eine gegnerische Figur oder den Helden an.", pulse: "angriff" };
  }
  if (board < SLOTS && playable("kaempfer")) {
    return { text: "Ruf einen weiteren Kämpfer, solange deine Ambrosia reicht. Auf dem Feld ist Platz für 3.", pulse: "kaempfer" };
  }
  return {
    text: !firstTurn && me.board.some((f) => f?.ready) ? "Deine Figuren sind bereit. Tippe auf Zug beenden, dann greifen sie an." : "Mehr geht diesen Zug nicht. Tippe auf Zug beenden.",
    pulse: "end",
  };
}

export const STAT_KEYS = ["strength", "magic", "cunning", "speed", "terror", "fame"] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export const STAT_LABELS: Record<StatKey, string> = {
  strength: "Stärke",
  magic: "Magie",
  cunning: "List",
  speed: "Tempo",
  terror: "Schrecken",
  fame: "Ruhm",
};

export type CardClass = "gott" | "held" | "monster" | "titan" | "kreatur";
export type Realm = "himmel" | "meer" | "erde" | "unterwelt";
export type Rarity = "gewoehnlich" | "selten" | "episch" | "legendaer";

export interface Card {
  id: string;
  slug: string;
  name: string;
  quartet: string;
  class: CardClass;
  realm: Realm;
  rarity: Rarity;
  stats: Record<StatKey, number>;
  ability: string | null;
  mythText: string;
  /** Kartenvariante (nur in der Odyssee): abgenutzt oder foliiert. */
  variant?: "worn" | "foil";
}

export type AiLevel = "lehrling" | "held" | "orakel";

export interface Player {
  id: string;
  name: string;
  kind: "human" | "ai";
  aiLevel?: AiLevel;
  /** Karten-IDs, Index 0 ist die oberste Karte. */
  stack: string[];
}

export interface RoundResult {
  round: number;
  chooser: number;
  stat: StatKey;
  cards: [string, string];
  values: [number, number];
  /** Index des Gewinners oder null bei Gleichstand. */
  winner: number | null;
  /** Anzahl Karten, die der Gewinner bekommen hat (inkl. Topf). */
  cardsWon: number;
}

export interface GameOptions {
  /** null = ohne Limit */
  roundLimit: number | null;
}

export type Phase = "choice" | "gameOver";

export interface GameState {
  seed: number;
  round: number;
  options: GameOptions;
  players: [Player, Player];
  chooser: number;
  pot: string[];
  phase: Phase;
  log: RoundResult[];
  /** Index des Siegers, "draw" bei Unentschieden, null solange das Spiel läuft. */
  result: number | "draw" | null;
  endReason: "allCards" | "roundLimit" | null;
}

export type Action = { type: "choose"; stat: StatKey };

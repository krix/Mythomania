import type { Card, StatKey } from "../engine/types";

export const COST: Record<Card["rarity"], number> = {
  gewoehnlich: 1,
  selten: 2,
  episch: 3,
  legendaer: 4,
};

export interface Arena {
  id: string;
  name: string;
  stat: StatKey;
  rule?: string;
  /** Bonus für den Champion in dieser Arena. */
  bonus?: (c: Card) => number;
  /** Beide sehen vor dem Ausspielen die nächste Arena. */
  revealsNext?: boolean;
}

export const ARENAS: Arena[] = [
  { id: "olymp", name: "Olymp", stat: "magic", rule: "Götter +5", bonus: (c) => (c.class === "gott" ? 5 : 0) },
  { id: "labyrinth", name: "Labyrinth des Minos", stat: "cunning" },
  {
    id: "troja",
    name: "Schlachtfeld vor Troja",
    stat: "strength",
    rule: "Helden +5",
    bonus: (c) => (c.class === "held" ? 5 : 0),
  },
  { id: "wagenrennen", name: "Wagenrennen", stat: "speed" },
  {
    id: "tartaros",
    name: "Tartaros",
    stat: "terror",
    rule: "Unterwelt-Figuren +10",
    bonus: (c) => (c.realm === "unterwelt" ? 10 : 0),
  },
  { id: "olympische-spiele", name: "Olympische Spiele", stat: "fame" },
  { id: "styx", name: "Ufer des Styx", stat: "terror" },
  { id: "hain", name: "Hain der Hekate", stat: "magic" },
  {
    id: "sturm",
    name: "Sturm auf dem Meer",
    stat: "speed",
    rule: "Meer-Figuren +10",
    bonus: (c) => (c.realm === "meer" ? 10 : 0),
  },
  {
    id: "delphi",
    name: "Orakel von Delphi",
    stat: "cunning",
    rule: "Beide sehen die nächste Arena",
    revealsNext: true,
  },
];

/** Boss-Arenen der Odyssee; nicht im normalen Arena-Stapel. */
export const BOSS_ARENAS: Arena[] = [
  {
    id: "kyklopenhoehle",
    name: "Höhle des Zyklopen",
    stat: "strength",
    rule: "Figuren mit List ab 75 +20",
    bonus: (c) => (c.stats.cunning >= 75 ? 20 : 0),
  },
  {
    id: "aiaia",
    name: "Insel der Kirke",
    stat: "magic",
    rule: "Götter und Titanen +15",
    bonus: (c) => (c.class === "gott" || c.class === "titan" ? 15 : 0),
  },
];

export const ARENA_BY_ID: Record<string, Arena> = Object.fromEntries(
  [...ARENAS, ...BOSS_ARENAS].map((a) => [a.id, a]),
);

export const SUDDEN_DEATH_ARENA = "olympische-spiele";

export interface Ability {
  name: string;
  text: string;
}

/** Fähigkeiten im Heldenduell, nach Karten-ID. */
export const ABILITIES: Record<string, Ability> = {
  A1: { name: "Blitz", text: "Gewinnt die Arena ohne Vergleich, außer gegen eine legendäre Karte. Einmal pro Partie." },
  F1: { name: "Zeitenschlinger", text: "Bei Sieg: Der Gegner wirft eine zufällige Handkarte ab." },
  F4: { name: "Urgewalt", text: "+10 in jeder Arena." },
  D1: { name: "Zwölf Arbeiten", text: "+5 für jeden Lorbeer des Gegners." },
  A2: { name: "Erdbeben", text: "Die gegnerische Verstärkung zählt nicht." },
  A3: { name: "Herr der Toten", text: "Bei Sieg: Die teuerste Karte aus deinem Ablagestapel kommt auf die Hand." },
  D2: { name: "Ferse", text: "+20 in Stärke-Arenen. Verliert immer gegen Apollon." },
  D3: {
    name: "Trojanisches Pferd",
    text: "Tauscht sich beim Aufdecken gegen die stärkste Handkarte mit höchstens gleichen Kosten, wenn sie mehr Punkte bringt. Einmal pro Partie.",
  },
  E1: { name: "Versteinernder Blick", text: "Der gegnerische Champion hat −15. Wirkt nicht gegen Perseus." },
  F3: { name: "Feuerraub", text: "Bei Sieg: In der nächsten Runde +1 Ambrosia." },
  A4: { name: "Eifersucht", text: "Ein gegnerischer Gott als Champion hat −10." },
  B1: { name: "Weitblick", text: "Du siehst die nächsten 2 Arenen." },
  B2: { name: "Sonnenpfeil", text: "+10 in Ruhm-Arenen. Schlägt Achilles immer." },
  B4: { name: "Kriegsrausch", text: "+15, wenn du die letzte Arena verloren hast." },
  C1: { name: "Götterbote", text: "Beim Aufdecken: Ziehe 1 Karte." },
  D4: { name: "Spiegelschild", text: "Fähigkeiten des gegnerischen Champions wirken nicht." },
  E2: { name: "Nachwachsende Köpfe", text: "Bei Niederlage: Kommt zurück auf die Hand." },
  E4: { name: "Torwächter", text: "Gewinnt bei Gleichstand." },
  F2: { name: "Himmelsträger", text: "Als Verstärkung +20 statt +10." },
  H3: {
    name: "Wegkreuzung",
    text: "Würde Hekate verlieren, wird eine neue Arena aufgedeckt. Einmal pro Partie.",
  },
};

export interface StarterDeck {
  id: string;
  name: string;
  description: string;
  cards: string[];
}

export const STARTER_DECKS: StarterDeck[] = [
  {
    id: "olymp",
    name: "Götter des Olymp",
    description: "Magie und Ruhm, mit Zeus",
    // Zeus, Hera, Athene, Apollon, Artemis, Ares, Hermes, Dionysos, Pan, Eros, Poseidon, Hades, Persephone, Pegasus, Phönix
    cards: ["A1", "A4", "B1", "B2", "B3", "B4", "C1", "C2", "C3", "C4", "A2", "A3", "H1", "G1", "G4"],
  },
  {
    id: "helden",
    name: "Helden und Kreaturen",
    description: "Stärke und Tempo, mit Herakles",
    // Herakles, Achilles, Odysseus, Perseus, Pegasus, Chiron, Artemis, Atlas, Prometheus, Hermes, Athene, Minotauros, Sphinx, Eros, Phönix
    cards: ["D1", "D2", "D3", "D4", "G1", "G2", "B3", "F2", "F3", "C1", "B1", "E3", "G3", "C4", "G4"],
  },
  {
    id: "tiefe",
    name: "Schrecken der Tiefe",
    description: "Schrecken und Unterwelt, mit Typhon und Kronos",
    // Typhon, Kronos, Medusa, Hades, Poseidon, Chiron, Kerberos, Minotauros, Hermes, Erinnyen, Persephone, Hekate, Sphinx, Ares, Phönix
    cards: ["F4", "F1", "E1", "A3", "A2", "G2", "E4", "E3", "C1", "H4", "H1", "H3", "G3", "B4", "G4"],
  },
];

// ---------- Verbrauchsgegenstände ----------

export interface Item {
  id: string;
  name: string;
  icon: string;
  text: string;
}

/** Werden vor dem Ausspielen an den Champion gelegt, wirken eine Runde und sind danach verbraucht. */
export const ITEMS: Item[] = [
  { id: "nektar", name: "Nektar", icon: "honey", text: "+15 auf den Wert deines Champions." },
  { id: "schmiedefeuer", name: "Schmiedefeuer", icon: "unterwelt", text: "Eine gewöhnliche Karte als Champion: +30." },
  { id: "schild", name: "Götterschild", icon: "held", text: "Die Fähigkeit des gegnerischen Champions wirkt nicht." },
  { id: "oelzweig", name: "Ölzweig", icon: "olive", text: "Bei Gleichstand gewinnst du die Runde." },
  { id: "amphore", name: "Amphore", icon: "amphora", text: "Du ziehst eine Karte nach." },
];
export const ITEM_BY_ID: Record<string, Item> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const MAX_ITEMS = 3;

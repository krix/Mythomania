import type { DeckEntry } from "./engine";

export interface Opponent {
  id: string;
  name: string;
  blurb: string;
  /** Karten-IDs, alle auf derselben Stufe. */
  cards: string[];
  level: number;
  hp: number;
  /** Wie oft die KI die beste Wahl trifft (0 bis 1). */
  skill: number;
  drachmen: number;
  /** Truhen (je 3 Karten) beim ersten Sieg. */
  packs: number;
  /** Bild der Figur. */
  portrait: string;
  /** Schauplatz im Hintergrund (Bild unter public/arenas). */
  arena: string;
}

export interface Chapter {
  id: string;
  name: string;
  opponents: Opponent[];
}

export const CHAPTERS: Chapter[] = [
  {
    id: "troja",
    name: "Kapitel 1: Troja",
    opponents: [
      { id: "t1", name: "Trojanischer Späher", blurb: "Schnell, aber zerbrechlich.", cards: ["G1", "H2", "E3", "G2", "G3", "B3", "C3", "H4", "B2", "C1", "H1", "C4"], level: 1, hp: 12, skill: 0.4, drachmen: 30, packs: 1, portrait: "pegasus", arena: "troja" },
      { id: "t2", name: "Krieger von Ilion", blurb: "Harte Hiebe und viele Wächter.", cards: ["E3", "G3", "H4", "D4", "E4", "B2", "B3", "B1", "C2", "G4", "G2", "C3"], level: 1, hp: 14, skill: 0.5, drachmen: 35, packs: 1, portrait: "minotauros", arena: "troja" },
      { id: "t3", name: "Priesterin der Hekate", blurb: "Gift, Flüche und Feuerraub.", cards: ["H3", "H1", "C2", "G3", "G2", "B2", "A3", "C1", "H2", "D3", "F3", "E1"], level: 1, hp: 14, skill: 0.55, drachmen: 40, packs: 1, portrait: "hekate", arena: "troja" },
      { id: "t4", name: "Hektors Leibwache", blurb: "Spott und dicke Rüstung.", cards: ["E4", "F2", "G3", "D2", "D4", "E3", "B1", "A4", "B4", "H4", "G4", "H1"], level: 1, hp: 20, skill: 0.7, drachmen: 50, packs: 1, portrait: "kerberos", arena: "troja" },
      { id: "t5", name: "Kriegsgott Ares", blurb: "Kriegsrausch und rohe Gewalt.", cards: ["B4", "D2", "D1", "E4", "E3", "A3", "B1", "H1", "C1", "G4", "H4", "B2"], level: 2, hp: 22, skill: 0.8, drachmen: 60, packs: 2, portrait: "ares", arena: "troja" },
      { id: "t6", name: "Hektor, Prinz von Troja", blurb: "Der Beschützer der Stadt.", cards: ["D1", "D2", "D4", "F2", "E4", "A1", "B1", "A4", "B4", "C1", "H1", "G4"], level: 2, hp: 28, skill: 0.9, drachmen: 100, packs: 3, portrait: "herakles", arena: "troja" },
    ],
  },
];

export const deckOf = (o: Opponent): DeckEntry[] => o.cards.map((id) => ({ id, level: o.level }));

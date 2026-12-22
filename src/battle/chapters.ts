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
  /** Spielt klug: schaut bis zum Ende des eigenen Zuges voraus (Bosse). */
  smart?: boolean;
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
  {
    id: "irrfahrt",
    name: "Kapitel 2: Die Irrfahrt",
    opponents: [
      { id: "i1", name: "Sirenen der Klippen", blurb: "Lockgesang, Gift und Pfeile aus der Ferne.", cards: ["E1", "H4", "H3", "G3", "E3", "D4", "A3", "G1", "B2", "C3", "H2", "C2"], level: 3, hp: 28, skill: 0.75, drachmen: 70, packs: 2, portrait: "sirene", arena: "sturm" },
      { id: "i2", name: "Polyphem, der Zyklop", blurb: "Ein Riese mit dicker Haut und noch dickerer Keule.", cards: ["F1", "D1", "E4", "F2", "G3", "D2", "B1", "A4", "G2", "B4", "H1", "C3"], level: 2, hp: 36, skill: 0.8, drachmen: 80, packs: 2, portrait: "polyphem", arena: "kyklopenhoehle" },
      { id: "i3", name: "Zauberin Kirke", blurb: "Verwandelt Helden in Schweine, wenn man nicht aufpasst.", cards: ["H3", "E1", "C2", "D4", "A3", "G3", "E2", "F3", "H2", "C4", "G2", "H1"], level: 3, hp: 40, skill: 0.9, drachmen: 90, packs: 2, portrait: "kirke", arena: "aiaia" },
      { id: "i4", name: "Skylla und Charybdis", blurb: "Links ein Rachen, rechts ein Strudel.", cards: ["F4", "E4", "G4", "D2", "A2", "E3", "F2", "B1", "A3", "D3", "G3", "H4"], level: 3, hp: 26, skill: 0.8, drachmen: 100, packs: 2, portrait: "skylla", arena: "sturm" },
      { id: "i5", name: "Meeresgott Poseidon", blurb: "Zürnt dem Odysseus und lässt es dich spüren.", cards: ["A2", "A1", "F1", "D1", "B1", "A4", "E4", "F2", "D4", "G4", "B3", "H1"], level: 3, hp: 36, skill: 0.9, drachmen: 130, packs: 3, portrait: "poseidon", arena: "sturm" },
      { id: "i6", name: "Odysseus, der Listenreiche", blurb: "Hat Troja gefallen und die Götter überlistet.", cards: ["D3", "D1", "D4", "A1", "B2", "B1", "C1", "A4", "D2", "F3", "E4", "H1"], level: 3, hp: 32, skill: 0.95, drachmen: 200, packs: 4, portrait: "odysseus", arena: "aiaia" },
    ],
  },
  {
    id: "unterwelt",
    name: "Kapitel 3: Die Unterwelt",
    opponents: [
      { id: "u1", name: "Charon, der Fährmann", blurb: "Setzt nur über, wer zahlt. Wer nicht zahlt, bleibt am Ufer.", cards: ["H2", "G2", "E2", "F2", "E4", "G3", "B1", "A4", "C3", "D4", "E3", "H1"], level: 4, hp: 40, skill: 0.85, drachmen: 120, packs: 2, portrait: "charon", arena: "styx" },
      { id: "u2", name: "Persephone, Königin der Toten", blurb: "Frühling oben, Winter unten. Ihre Gunst heilt und vergiftet.", cards: ["E2", "G2", "H1", "A4", "H3", "E1", "B1", "D3", "C1", "F2", "G4", "A3"], level: 5, hp: 46, skill: 0.9, drachmen: 160, packs: 2, portrait: "persephone", arena: "tartaros" },
      { id: "u3", name: "Die Erinnyen", blurb: "Rachegöttinnen, die jeden Frevler jagen.", cards: ["H4", "H3", "E1", "A3", "D4", "G1", "B3", "C2", "E3", "G4", "B2", "F3"], level: 4, hp: 32, skill: 0.8, drachmen: 140, packs: 2, portrait: "erinnyen", arena: "styx" },
      { id: "u4", name: "Kronos im Tartaros", blurb: "Der gestürzte Titan sinnt auf Rache und kennt jede Schwäche der Götter.", cards: ["F1", "F2", "F4", "D1", "A2", "A3", "E4", "B1", "A4", "D2", "B4", "H1"], level: 5, hp: 56, skill: 0.95, drachmen: 220, packs: 3, portrait: "kronos", arena: "tartaros", smart: true },
      { id: "u5", name: "Kerberos, der Höllenhund", blurb: "Drei Köpfe, ein Biss, kein Ausweg.", cards: ["E4", "F2", "D1", "F4", "D2", "G4", "B4", "E3", "A3", "H4", "G3", "D4"], level: 4, hp: 40, skill: 0.9, drachmen: 180, packs: 3, portrait: "kerberos", arena: "tartaros" },
      { id: "u6", name: "Hades, Herr der Unterwelt", blurb: "Am Ende gehört jeder ihm. Er spielt ohne Eile und ohne Fehler.", cards: ["A3", "A2", "E1", "F4", "F1", "E4", "D1", "A4", "B1", "E2", "H3", "D4"], level: 5, hp: 62, skill: 1, drachmen: 350, packs: 5, portrait: "hades", arena: "tartaros", smart: true },
    ],
  },
];

export const deckOf = (o: Opponent): DeckEntry[] => o.cards.map((id) => ({ id, level: o.level }));

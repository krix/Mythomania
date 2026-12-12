import type { Card } from "../engine/types";

/** Boss-Karten der Odyssee: nicht sammelbar, nur im Boss-Deck. */
export const BOSS_CARDS: Card[] = [
  {
    id: "P1",
    slug: "polyphem",
    name: "Polyphem",
    quartet: "boss",
    class: "monster",
    realm: "meer",
    rarity: "legendaer",
    stats: { strength: 96, magic: 15, cunning: 20, speed: 35, terror: 88, fame: 75 },
    ability: null,
    mythText: "Einäugiger Riese und Sohn des Poseidon. Er sperrte Odysseus und seine Gefährten in seine Höhle.",
  },
  {
    id: "P2",
    slug: "kyklop",
    name: "Zyklopen-Hirte",
    quartet: "boss",
    class: "monster",
    realm: "erde",
    rarity: "selten",
    stats: { strength: 85, magic: 20, cunning: 25, speed: 40, terror: 75, fame: 45 },
    ability: null,
    mythText: "Einer der wilden Zyklopen der Insel. Sie kennen keine Gesetze und keine Gastfreundschaft.",
  },
  {
    id: "P3",
    slug: "widder",
    name: "Riesenwidder",
    quartet: "boss",
    class: "kreatur",
    realm: "erde",
    rarity: "gewoehnlich",
    stats: { strength: 70, magic: 10, cunning: 30, speed: 60, terror: 40, fame: 55 },
    ability: null,
    mythText: "Polyphems Lieblingswidder. Unter seinem Bauch schlich Odysseus aus der Höhle.",
  },
];

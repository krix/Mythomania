import data from "../data/cards.json";
import type { Card } from "./types";

export const CARDS: Card[] = data.cards as Card[];

export const CARD_BY_ID: Record<string, Card> = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export const QUARTETS: Record<string, string> = Object.fromEntries(
  data.quartets.map((q) => [q.id, q.name]),
);

export function getCard(id: string): Card {
  const card = CARD_BY_ID[id];
  if (!card) throw new Error(`Unbekannte Karte: ${id}`);
  return card;
}

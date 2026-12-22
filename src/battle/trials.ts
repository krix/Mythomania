/**
 * Götterprüfung: Wer ein Kapitel ganz geschafft hat, kann seine Gegner noch einmal mit einer Zusatzregel besiegen.
 * Jedes Kapitel hat seine eigene Regel. Die Prüfung belohnt jeden Gegner einmalig mit Drachmen und einer Truhe.
 */
import { MAX_LEVEL } from "./cards";
import { CHAPTERS, type Opponent } from "./chapters";
import type { SideBonus } from "./engine";

export interface Trial {
  id: string;
  name: string;
  text: string;
}

export const TRIALS: Record<string, Trial> = {
  troja: { id: "zorn", name: "Zorn der Götter", text: "Die Gegner haben die Hälfte mehr Leben und ihre Karten eine Stufe mehr." },
  irrfahrt: { id: "gunst", name: "Gunst des Meeres", text: "Die Gegner haben in jedem Zug 1 Ambrosia mehr." },
  unterwelt: { id: "schatten", name: "Schatten des Hades", text: "Die Gegner starten mit 2 Karten mehr auf der Hand und spielen klug." },
};

export const trialOfChapter = (chapterId: string): Trial | null => TRIALS[chapterId] ?? null;

export function trialFor(o: Opponent): Trial | null {
  const ch = CHAPTERS.find((c) => c.opponents.some((x) => x.id === o.id));
  return ch ? trialOfChapter(ch.id) : null;
}

/** Der Gegner mit der Zusatzregel. Gibt zusätzliche Startwerte für newBattle zurück. */
export function applyTrial(o: Opponent, t: Trial): { opponent: Opponent; bonus: SideBonus } {
  switch (t.id) {
    case "zorn":
      return { opponent: { ...o, hp: Math.round(o.hp * 1.5), level: Math.min(MAX_LEVEL, o.level + 1) }, bonus: {} };
    case "gunst":
      return { opponent: o, bonus: { ambrosiaBonus: 1 } };
    case "schatten":
      return { opponent: { ...o, smart: true }, bonus: { extraHand: 2 } };
    default:
      return { opponent: o, bonus: {} };
  }
}

/** Kennung für den Speicherstand: Gegner in der Prüfung besiegt. */
export const trialKey = (o: Opponent): string => o.id;

/** Ist das Kapitel ganz geschafft (alle Gegner besiegt)? */
export const chapterDone = (cleared: string[], chapterId: string): boolean => {
  const ch = CHAPTERS.find((c) => c.id === chapterId);
  return !!ch && ch.opponents.every((o) => cleared.includes(o.id));
};

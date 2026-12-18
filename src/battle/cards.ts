/** Kartenwerte der Götterschlacht. Jede Karte gehört zu einer bestehenden Figur (Bild und Name). */
import { getCard } from "../engine/cards";

export type BType = "kaempfer" | "angriff" | "verteidigung" | "spezial";
export type Role = "nah" | "fern" | "support";
export type Trait = "aura" | "rally" | "haste" | "taunt" | "poison" | "burn" | "regen" | "rebirth" | "draw" | "stunRandom" | "healer";
export type EffKind = "damage" | "damageAll" | "poison" | "burn" | "freeze" | "shield" | "heal" | "draw" | "ambrosia" | "stun" | "buff";

export interface Eff {
  kind: EffKind;
  amount: number;
}

export interface BCard {
  id: string;
  type: BType;
  cost: number;
  role?: Role;
  atk?: number;
  hp?: number;
  traits?: Trait[];
  effects?: Eff[];
  /** Name des Spezialeffekts bzw. der Zauberformel. */
  title?: string;
}

export const TYPE_LABEL: Record<BType, string> = {
  kaempfer: "Kämpfer",
  angriff: "Angriff",
  verteidigung: "Verteidigung",
  spezial: "Spezial",
};
export const TYPE_ICON: Record<BType, string> = { kaempfer: "dagger", angriff: "gott", verteidigung: "held", spezial: "sparkle" };

export const ROLE_LABEL: Record<Role, { icon: string; name: string; text: string }> = {
  nah: { icon: "swords", name: "Nahkämpfer", text: "Greift die Figur gegenüber an und steckt dabei Gegenschaden ein." },
  fern: { icon: "bow", name: "Fernkämpfer", text: "Greift die schwächste gegnerische Figur an, ohne Gegenschaden. Ignoriert Spott." },
  support: { icon: "heal", name: "Unterstützer", text: "Greift nicht an, hilft aber deinen Figuren." },
};

export const TRAIT_LABEL: Record<Trait, { icon: string; name: string; text: string }> = {
  aura: { icon: "sparkle", name: "Heilende Aura", text: "Heilt zu Beginn deines Zuges alle deine Figuren um 2 und deinen Helden um 1." },
  rally: { icon: "horn", name: "Schlachtruf", text: "Beim Rufen: alle deine anderen Figuren erhalten dauerhaft +1 Angriff." },
  haste: { icon: "speed", name: "Sturm", text: "Greift schon in dem Zug an, in dem sie erscheint." },
  taunt: { icon: "stop", name: "Spott", text: "Gegner müssen zuerst diese Figur angreifen." },
  poison: { icon: "skull", name: "Gift", text: "Vergiftet getroffene Figuren: 2 Schaden zu Beginn ihrer nächsten 2 Züge, Heilung und Regeneration ruhen." },
  burn: { icon: "burn", name: "Feueratem", text: "Setzt getroffene Figuren in Brand: 2 Schaden zu Beginn ihrer nächsten 2 Züge. Feuer taut Eis auf." },
  regen: { icon: "erde", name: "Regeneration", text: "Heilt sich zu Beginn deines Zuges um 2." },
  rebirth: { icon: "unterwelt", name: "Wiedergeburt", text: "Kehrt einmal mit 2 Leben zurück, wenn sie besiegt wird." },
  draw: { icon: "scroll", name: "Weitsicht", text: "Beim Ausspielen: ziehe 1 Karte." },
  stunRandom: { icon: "dizzy", name: "Versteinern", text: "Beim Ausspielen: eine zufällige gegnerische Figur setzt ihren nächsten Angriff aus." },
  healer: { icon: "heal", name: "Heiler", text: "Heilt deinen Helden zu Beginn deines Zuges um 1." },
};

const K = (id: string, role: Role, cost: number, atk: number, hp: number, traits: Trait[] = []): BCard => ({ id, type: "kaempfer", role, cost, atk, hp, traits });
const S = (id: string, type: BType, cost: number, title: string, effects: Eff[]): BCard => ({ id, type, cost, title, effects });

export const BCARDS: BCard[] = [
  // Kämpfer
  K("D1", "nah", 5, 7, 8),
  K("D2", "nah", 4, 6, 4, ["haste"]),
  K("D3", "fern", 3, 3, 4, ["draw"]),
  K("D4", "fern", 3, 4, 3, ["stunRandom"]),
  K("E1", "fern", 4, 4, 5, ["poison"]),
  K("E2", "support", 3, 0, 6, ["aura"]),
  K("E3", "fern", 2, 4, 2),
  K("E4", "nah", 3, 4, 4, ["taunt"]),
  K("F1", "nah", 6, 8, 9),
  K("F2", "nah", 3, 2, 7, ["taunt"]),
  K("F4", "nah", 6, 9, 7, ["burn"]),
  K("G1", "nah", 1, 2, 1, ["haste"]),
  K("G2", "support", 2, 0, 4, ["aura"]),
  K("G3", "nah", 2, 2, 4, ["taunt"]),
  K("G4", "nah", 3, 4, 2, ["rebirth"]),
  K("H2", "support", 1, 0, 3, ["rally"]),
  K("H4", "fern", 2, 3, 2, ["haste"]),
  // Angriff
  S("A1", "angriff", 4, "Blitz", [{ kind: "damage", amount: 7 }]),
  S("A2", "angriff", 5, "Flutwelle", [{ kind: "damageAll", amount: 4 }]),
  S("A3", "angriff", 3, "Schattenhieb", [{ kind: "damage", amount: 5 }]),
  S("B2", "angriff", 2, "Sonnenpfeil", [{ kind: "damage", amount: 3 }]),
  S("B3", "angriff", 2, "Frostpfeil", [{ kind: "damage", amount: 2 }, { kind: "freeze", amount: 2 }]),
  S("H3", "angriff", 3, "Fluch", [{ kind: "poison", amount: 2 }]),
  S("F3", "angriff", 4, "Feuerraub", [{ kind: "damage", amount: 2 }, { kind: "burn", amount: 2 }, { kind: "draw", amount: 1 }]),
  // Verteidigung
  S("B1", "verteidigung", 3, "Aigis", [{ kind: "shield", amount: 7 }]),
  S("A4", "verteidigung", 4, "Schutz der Königin", [{ kind: "shield", amount: 5 }, { kind: "heal", amount: 4 }]),
  S("H1", "verteidigung", 2, "Frühlingskraft", [{ kind: "heal", amount: 6 }]),
  S("C3", "verteidigung", 1, "Flötenspiel", [{ kind: "shield", amount: 3 }]),
  // Spezial
  S("C1", "spezial", 2, "Götterbote", [{ kind: "draw", amount: 2 }]),
  S("C2", "spezial", 2, "Rausch", [{ kind: "stun", amount: 1 }]),
  S("C4", "spezial", 1, "Pfeil der Liebe", [{ kind: "ambrosia", amount: 2 }, { kind: "draw", amount: 1 }]),
  S("B4", "spezial", 3, "Kriegsrausch", [{ kind: "buff", amount: 2 }]),
];

export const BCARD_BY_ID: Record<string, BCard> = Object.fromEntries(BCARDS.map((c) => [c.id, c]));

export const MAX_LEVEL = 5;

const SCALABLE: EffKind[] = ["damage", "damageAll", "poison", "burn", "shield", "heal", "buff"];
/** Kämpfer: +20 % je Stufe, Zauber: +15 % je Stufe, Wirkung wie Ziehen oder Ambrosia wird ab Stufe 3 billiger. */
export const scaleUnit = (v: number, level: number) => Math.round(v * (1 + 0.2 * (level - 1)));
export const scaleSpell = (v: number, level: number) => Math.round(v * (1 + 0.15 * (level - 1)));

export interface Resolved extends BCard {
  level: number;
  name: string;
  slug: string;
  /** Foliiert: etwas bessere Basiswerte. */
  foil: boolean;
}

/** Foliert: Kämpfer +1 Angriff (falls sie angreifen) und +1 Leben, Zauber +1 auf ihre Hauptwirkung. */
export const FOIL_BONUS = 1;
function applyFoil(c: Resolved): void {
  if (c.type === "kaempfer") {
    if ((c.atk ?? 0) > 0) c.atk = (c.atk ?? 0) + FOIL_BONUS;
    c.hp = (c.hp ?? 0) + FOIL_BONUS;
  } else {
    c.effects = (c.effects ?? []).map((e) => (SCALABLE.includes(e.kind) ? { ...e, amount: e.amount + FOIL_BONUS } : e));
  }
}

/** Karte in einer Stufe, mit allen Werten fertig berechnet. */
export function resolve(id: string, level = 1, foil = false): Resolved {
  const base = BCARD_BY_ID[id];
  const c = getCard(id);
  const out: Resolved = { ...base, level, name: c.name, slug: c.slug, foil };
  if (base.type === "kaempfer") {
    out.atk = scaleUnit(base.atk ?? 0, level);
    out.hp = scaleUnit(base.hp ?? 0, level);
  } else {
    out.effects = (base.effects ?? []).map((e) => (SCALABLE.includes(e.kind) ? { ...e, amount: scaleSpell(e.amount, level) } : e));
    if (level >= 3 && !(base.effects ?? []).some((e) => SCALABLE.includes(e.kind))) out.cost = Math.max(1, base.cost - 1);
  }
  if (foil) applyFoil(out);
  return out;
}

const EFF_TEXT: Record<EffKind, (n: number) => string> = {
  damage: (n) => `${n} Schaden auf ein Ziel`,
  damageAll: (n) => `${n} Schaden auf alle gegnerischen Figuren`,
  poison: (n) => `Vergiftet ein Ziel: ${n} Schaden in seinen nächsten 3 Zügen, Heilung ruht`,
  burn: (n) => `Setzt ein Ziel in Brand: ${n} Schaden in seinen nächsten 2 Zügen`,
  freeze: (n) => `Eine gegnerische Figur ist eingefroren und setzt ${n} Angriffe aus, Heilung und Regeneration ruhen`,
  shield: (n) => `${n} Schild für deinen Helden`,
  heal: (n) => `Heilt deinen Helden um ${n}`,
  draw: (n) => `Ziehe ${n} ${n === 1 ? "Karte" : "Karten"}`,
  ambrosia: (n) => `+${n} Ambrosia in diesem Zug`,
  stun: () => "Eine gegnerische Figur setzt ihren nächsten Angriff aus",
  buff: (n) => `Deine Figuren erhalten dauerhaft +${n} Angriff`,
};

/** Beschreibung für die Kartenansicht. */
export function describe(c: Resolved): string {
  if (c.type === "kaempfer") {
    const role = c.role ? `${ROLE_LABEL[c.role].name}: ${ROLE_LABEL[c.role].text}` : "";
    return [role, ...(c.traits ?? []).map((t) => `${TRAIT_LABEL[t].name}: ${TRAIT_LABEL[t].text}`)].filter(Boolean).join(" ");
  }
  return (c.effects ?? []).map((e) => EFF_TEXT[e.kind](e.amount)).join(". ") + ".";
}

/** Ziel nötig? */
export function needsTarget(c: BCard | Resolved): boolean {
  return (c.effects ?? []).some((e) => e.kind === "damage" || e.kind === "poison" || e.kind === "burn" || e.kind === "stun" || e.kind === "freeze");
}

/** Wirkt die Karte nur auf einzelne Figuren (nicht auf den Helden)? Dann braucht sie eine gegnerische Figur als Ziel. */
export function figureOnly(c: BCard | Resolved): boolean {
  return (c.effects ?? []).every((e) => e.kind === "stun" || e.kind === "freeze");
}

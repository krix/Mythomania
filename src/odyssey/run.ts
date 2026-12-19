import { profileKey } from "../profiles";
import { newDuel, type CardMod, type DuelState, type Variant } from "../duel/engine";
import { CARDS, getCard } from "../engine/cards";
import { createRng } from "../engine/rng";
import { STAT_KEYS, type StatKey } from "../engine/types";
import { COST, ITEMS, ITEM_BY_ID, MAX_ITEMS } from "../duel/data";

// ---------- Daten ----------

export interface Artifact {
  id: string;
  name: string;
  icon: string;
  text: string;
}

export const ARTIFACTS: Artifact[] = [
  { id: "aigis", name: "Aigis", icon: "held", text: "Die erste verlorene Arena jedes Kampfes kostet kein Leben." },
  { id: "vlies", name: "Goldenes Vlies", icon: "fleece", text: "+1 Ambrosia in Runde 1." },
  { id: "fluegelschuhe", name: "Flügelschuhe des Hermes", icon: "wing", text: "Handgröße 6 statt 5." },
  { id: "ariadne", name: "Ariadnefaden", icon: "thread", text: "Du siehst immer die nächste Arena." },
  { id: "bogen", name: "Bogen des Herakles", icon: "bow", text: "Stärke-Arenen +5." },
  { id: "eule", name: "Eule der Athene", icon: "cunning", text: "List-Arenen +5." },
  { id: "krug", name: "Ambrosia-Krug", icon: "amphora", text: "+1 Leben nach jedem gewonnenen Kampf." },
  { id: "kranz", name: "Siegeskranz", icon: "laurel", text: "+10 Drachmen nach jedem gewonnenen Kampf." },
];
export const ARTIFACT_BY_ID = Object.fromEntries(ARTIFACTS.map((a) => [a.id, a]));

export type StationType = "kampf" | "orakel" | "schmiede" | "tempel" | "markt" | "hafen" | "boss";

export const STATIONS: Record<StationType, { name: string; icon: string; text: string }> = {
  kampf: { name: "Kampf", icon: "swords", text: "Heldenduell gegen ein Computer-Deck. Danach eine neue Karte." },
  orakel: { name: "Orakel", icon: "orb", text: "Ein Ereignis mit einer Entscheidung." },
  schmiede: { name: "Schmiede des Hephaistos", icon: "hammer", text: "Eine Karte verbessern." },
  tempel: { name: "Tempel", icon: "temple", text: "Eine Karte aus dem Deck entfernen." },
  markt: { name: "Markt", icon: "coin", text: "Karten, Artefakte und Heilung gegen Drachmen kaufen." },
  hafen: { name: "Hafen", icon: "anchor", text: "3 Leben heilen oder eine Karte verbessern." },
  boss: { name: "Boss", icon: "eye", text: "Der Boss des Akts." },
};

/** Mögliche Startkarten (Held/Heldin der Reise). Pro Lauf wird eine zufällig gezogen. */
export const HEROES = ["D3", "D4", "B1", "C1", "F3"];
export const START_COMMONS = ["G2", "G3", "C3", "C4", "C2", "H1", "G1"];
export const START_HP = 10;
export const LAYERS = 5; // Stationen vor dem Boss
export const LANES = 3;
export const BOSS_DECK = ["P1", "P2", "P3", "E3", "E2", "B4", "A2", "H2", "E4", "G3"];
export const ACTS = 2;

export interface BossInfo {
  name: string;
  icon: string;
  text: string;
  deck: string[];
  arena: string;
  /** Titel des Akts auf der Karte. */
  place: string;
}
export const BOSSES: Record<number, BossInfo> = {
  1: { name: "Polyphem", icon: "eye", text: "Boss: der Zyklop in seiner Höhle.", deck: BOSS_DECK, arena: "kyklopenhoehle", place: "Akt 1: Die Insel der Zyklopen" },
  2: {
    name: "Kirke",
    icon: "flask",
    text: "Boss: die Zauberin auf Aiaia.",
    deck: ["K1", "K2", "K3", "K4", "K5", "F3", "H3", "E1", "B1", "A4"],
    arena: "aiaia",
    place: "Akt 2: Die Insel der Zauberin",
  },
};
export const bossOf = (r: { act: number }): BossInfo => BOSSES[r.act] ?? BOSSES[1];
const ENEMY_NAMES = ["Kikonen", "Seeräuber", "Lästrygonen", "Krieger von Ismaros", "Wilde Hirten", "Sturmgeister"];

export interface MapNode {
  id: string;
  layer: number;
  lane: number;
  type: StationType;
  /** Spuren der nächsten Schicht, die von hier erreichbar sind. */
  next: number[];
}

export interface Choice {
  label: string;
  hint: string;
}

export interface OracleEvent {
  id: string;
  title: string;
  text: string;
  choices: Choice[];
}

export const EVENTS: OracleEvent[] = [
  {
    id: "sirenen",
    title: "Die Sirenen",
    text: "Betörender Gesang weht über das Wasser. Wer zuhört, erfährt Geheimnisse, aber verliert sich selbst.",
    choices: [
      { label: "Ohren mit Wachs verschließen", hint: "Nichts passiert." },
      { label: "Am Mast festbinden und zuhören", hint: "−3 Leben, eine epische Karte." },
    ],
  },
  {
    id: "aiolos",
    title: "Der Schlauch des Aiolos",
    text: "Der Gott der Winde schenkt dir einen verschnürten Lederschlauch. Deine Gefährten wollen wissen, was darin ist.",
    choices: [
      { label: "Den Schlauch öffnen", hint: "−2 Leben, ein zufälliges Artefakt." },
      { label: "Verschlossen lassen", hint: "+2 Leben." },
    ],
  },
  {
    id: "lotos",
    title: "Die Lotosesser",
    text: "Freundliche Inselbewohner bieten süße Lotosfrüchte an. Wer davon isst, will nie wieder fort.",
    choices: [
      { label: "Kosten", hint: "Volle Heilung, aber eine zufällige Karte verlässt das Deck." },
      { label: "Weiterfahren", hint: "+10 Drachmen für den Proviant." },
    ],
  },
  {
    id: "opfer",
    title: "Opfer an Poseidon",
    text: "Ein Altar am Strand. Ein Opfer könnte den Meeresgott gnädig stimmen.",
    choices: [
      { label: "Eine gewöhnliche Karte opfern", hint: "Sie geht, dafür eine seltene Karte nach Wahl." },
      { label: "Weitersegeln", hint: "Nichts passiert." },
    ],
  },
];

// ---------- Zustand ----------

export type Phase =
  | { kind: "start"; options: string[] }
  | { kind: "map" }
  | { kind: "fight"; nodeId: string; boss: boolean; duel: DuelState }
  | { kind: "reward"; cards: string[]; variants?: Record<string, Variant>; drachmen: number; damage: number; won: boolean; boss: boolean; item?: string }
  | { kind: "event"; event: string }
  | { kind: "pickCard"; purpose: "upgrade" | "remove" | "sacrifice"; then: "map"; cards?: string[]; refund?: number; priced?: boolean; back?: Extract<Phase, { kind: "market" | "harbor" }> }
  | { kind: "upgrade"; card: string; refund?: number; price?: number; back?: Extract<Phase, { kind: "market" | "harbor" }> }
  | { kind: "harbor" }
  | { kind: "market"; cards: { id: string; price: number; sold: boolean; variant?: Variant }[]; artifact: { id: string; price: number; sold: boolean } | null; item?: { id: string; price: number; sold: boolean }; healed: boolean; forged?: boolean }
  | { kind: "dead"; info?: { enemy: string; boss: boolean; lost: number; penalty: number; won: boolean } }
  | { kind: "actEnd" }
  | { kind: "victory" };

export interface RunState {
  version: 1;
  seed: number;
  rng: number;
  act: number;
  hp: number;
  maxHp: number;
  drachmen: number;
  deck: string[];
  /** Startkarte dieses Laufs; bleibt immer im Deck. */
  hero: string;
  mods: Record<string, CardMod>;
  artifacts: string[];
  /** Verbrauchsgegenstände für die Kämpfe (höchstens MAX_ITEMS). */
  items: string[];
  map: MapNode[][];
  boss: MapNode;
  /** Aktuelle Station (null vor der ersten). */
  pos: string | null;
  visited: string[];
  phase: Phase;
  stats: { fights: number; wins: number };
  message?: string;
}

// ---------- Zufall ----------

function rand(r: RunState): number {
  const next = createRng(r.rng)();
  r.rng = (r.rng + 0x9e3779b9) >>> 0;
  return next;
}
function pick<T>(r: RunState, arr: readonly T[]): T {
  return arr[Math.floor(rand(r) * arr.length)];
}
function sample<T>(r: RunState, arr: readonly T[], n: number): T[] {
  const pool = arr.slice();
  const out: T[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand(r) * pool.length), 1)[0]);
  return out;
}

// ---------- Kartenvarianten ----------

/** Wahrscheinlichkeiten: foliiert ist eine echte Rarität, abgenutzt kommt etwas häufiger vor. */
export const VARIANT_ODDS = { foil: 0.06, worn: 0.1 } as const;
export const VARIANT_DELTA = { foil: 8, worn: -8 } as const;
export const VARIANT_LABEL: Record<Variant, string> = { worn: "Abgenutzt", foil: "Foliiert" };

export function rollVariant(r: RunState): Variant | undefined {
  const x = rand(r);
  if (x < VARIANT_ODDS.foil) return "foil";
  if (x < VARIANT_ODDS.foil + VARIANT_ODDS.worn) return "worn";
  return undefined;
}

/** Foliiert: die zwei stärksten Werte +8. Abgenutzt: zwei zufällige Werte −8. */
function variantStats(r: RunState, id: string, v: Variant): Partial<Record<StatKey, number>> {
  const c = getCard(id);
  const keys: StatKey[] =
    v === "foil"
      ? STAT_KEYS.slice().sort((a, b) => c.stats[b] - c.stats[a]).slice(0, 2)
      : sample(r, STAT_KEYS, 2);
  return Object.fromEntries(keys.map((k) => [k, VARIANT_DELTA[v]]));
}

/** Legt eine Karte ins Deck, optional als Variante. */
function addCard(r: RunState, id: string, v?: Variant) {
  r.deck.push(id);
  delete r.mods[id];
  if (v) r.mods[id] = { variant: v, vstats: variantStats(r, id, v) };
}

function dropCard(r: RunState, id: string) {
  r.deck = r.deck.filter((c) => c !== id);
  delete r.mods[id];
}

function rollVariants(r: RunState, ids: string[]): Record<string, Variant> | undefined {
  const out: Record<string, Variant> = {};
  for (const id of ids) {
    const v = rollVariant(r);
    if (v) out[id] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

// ---------- Seekarte ----------

function stationFor(r: RunState, layer: number): StationType {
  if (layer === 0) return "kampf";
  const x = rand(r);
  if (x < 0.45) return "kampf";
  if (x < 0.65) return "orakel";
  if (x < 0.78) return "schmiede";
  if (x < 0.85) return "tempel";
  if (x < 0.93) return "markt";
  return "hafen";
}

export function generateMap(r: RunState): { map: MapNode[][]; boss: MapNode } {
  const map: MapNode[][] = [];
  for (let layer = 0; layer < LAYERS; layer++) {
    const row: MapNode[] = [];
    for (let lane = 0; lane < LANES; lane++) {
      const next: number[] = [];
      if (layer < LAYERS - 1) {
        next.push(lane);
        if (lane > 0 && rand(r) < 0.45) next.push(lane - 1);
        if (lane < LANES - 1 && rand(r) < 0.45) next.push(lane + 1);
      }
      row.push({ id: `${layer}-${lane}`, layer, lane, type: stationFor(r, layer), next: next.sort() });
    }
    map.push(row);
  }
  // Vor dem Boss mindestens ein Hafen
  const last = map[LAYERS - 1];
  if (!last.some((n) => n.type === "hafen")) last[Math.floor(rand(r) * LANES)].type = "hafen";
  // Drachmen sollen sich lohnen: mindestens ein Markt in den mittleren Schichten
  if (!map.slice(1, LAYERS - 1).some((row) => row.some((n) => n.type === "markt"))) {
    map[2][Math.floor(rand(r) * LANES)].type = "markt";
  }
  // Nicht drei gleiche Nicht-Kampf-Stationen hintereinander in einer Schicht
  return { map, boss: { id: "boss", layer: LAYERS, lane: 1, type: "boss", next: [] } };
}

export function nodeById(r: RunState, id: string): MapNode {
  if (id === "boss") return r.boss;
  const [l, ln] = id.split("-").map(Number);
  return r.map[l][ln];
}

/** Stationen, die man als Nächstes wählen kann. */
export function reachable(r: RunState): string[] {
  if (r.pos === null) return r.map[0].map((n) => n.id);
  const cur = nodeById(r, r.pos);
  if (cur.type === "boss") return [];
  if (cur.layer === LAYERS - 1) return ["boss"];
  return cur.next.map((lane) => r.map[cur.layer + 1][lane].id);
}

// ---------- Lauf ----------

const clone = (r: RunState): RunState => structuredClone(r);

export function newRun(seed: number, hero?: string): RunState {
  const r: RunState = {
    version: 1,
    seed,
    rng: seed >>> 0,
    act: 1,
    hp: START_HP,
    maxHp: START_HP,
    drachmen: 0,
    hero: hero ?? HEROES[0],
    deck: [],
    mods: {},
    artifacts: [],
    items: [],
    map: [],
    boss: { id: "boss", layer: LAYERS, lane: 1, type: "boss", next: [] },
    pos: null,
    visited: [],
    phase: { kind: "map" },
    stats: { fights: 0, wins: 0 },
  };
  if (!hero) r.hero = HEROES[Math.floor(rand(r) * HEROES.length)];
  r.deck = [r.hero, ...START_COMMONS];
  const { map, boss } = generateMap(r);
  r.map = map;
  r.boss = boss;
  r.phase = { kind: "start", options: sample(r, ARTIFACTS, 3).map((a) => a.id) };
  return r;
}

/** Nach dem Boss: Rast, neue Seekarte, ein weiteres Artefakt zur Wahl. */
export function nextAct(state: RunState): RunState {
  const r = clone(state);
  if (r.phase.kind !== "actEnd") throw new Error("Der Akt ist noch nicht vorbei.");
  r.act += 1;
  r.maxHp += 1;
  r.hp = Math.min(r.maxHp, r.hp + 4);
  r.pos = null;
  r.visited = [];
  r.message = undefined;
  const { map, boss } = generateMap(r);
  r.map = map;
  r.boss = boss;
  const free = ARTIFACTS.filter((a) => !r.artifacts.includes(a.id));
  r.phase = { kind: "start", options: sample(r, free, 3).map((a) => a.id) };
  return r;
}

export function chooseStartArtifact(state: RunState, id: string): RunState {
  const r = clone(state);
  if (r.phase.kind !== "start" || !r.phase.options.includes(id)) throw new Error("Ungültige Wahl");
  r.artifacts.push(id);
  r.phase = { kind: "map" };
  return r;
}

/** Gegnerdeck aus einem Kostenbudget, das mit der Schicht wächst. */
export function enemyDeck(r: RunState, layer: number): string[] {
  const size = 8 + layer;
  const budget = Math.round(size * (1.25 + 0.15 * layer));
  const pool = CARDS.filter((c) => c.rarity !== "legendaer" || layer >= 3).map((c) => c.id);
  for (let tries = 0; tries < 50; tries++) {
    const deck = sample(r, pool, size);
    const total = deck.reduce((t, id) => t + COST[getCard(id).rarity], 0);
    if (total <= budget) return deck;
  }
  return CARDS.filter((c) => c.rarity === "gewoehnlich")
    .map((c) => c.id)
    .slice(0, size);
}

function startFight(r: RunState, node: MapNode) {
  const boss = node.type === "boss";
  const depth = node.layer + (r.act - 1) * 2; // Akt 2 beginnt dort, wo Akt 1 endete
  const duel = newDuel({
    seed: Math.floor(rand(r) * 2 ** 32),
    players: [
      { name: "Du", kind: "human", deck: r.deck, mods: r.mods, artifacts: r.artifacts, items: r.items },
      boss
        ? { name: bossOf(r).name, kind: "ai", aiLevel: "lehrling", deck: bossOf(r).deck, items: sample(r, ITEMS, 2).map((i) => i.id) }
        : { name: pick(r, ENEMY_NAMES), kind: "ai", aiLevel: depth >= 3 ? "held" : "lehrling", deck: enemyDeck(r, depth), items: depth >= 2 ? sample(r, ITEMS, 1).map((i) => i.id) : [] },
    ],
    bossArena: boss ? bossOf(r).arena : undefined,
  });
  r.phase = { kind: "fight", nodeId: node.id, boss, duel };
}

export function travel(state: RunState, nodeId: string): RunState {
  const r = clone(state);
  if (r.phase.kind !== "map" || !reachable(r).includes(nodeId)) throw new Error("Diese Station ist nicht erreichbar.");
  const node = nodeById(r, nodeId);
  r.pos = nodeId;
  r.visited.push(nodeId);
  r.message = undefined;
  switch (node.type) {
    case "kampf":
    case "boss":
      startFight(r, node);
      break;
    case "orakel":
      r.phase = { kind: "event", event: pick(r, EVENTS).id };
      break;
    case "schmiede":
      r.phase = { kind: "pickCard", purpose: "upgrade", then: "map" };
      break;
    case "tempel":
      r.phase = { kind: "pickCard", purpose: "remove", then: "map" };
      break;
    case "hafen":
      r.phase = { kind: "harbor" };
      break;
    case "markt":
      r.phase = openMarket(r);
      break;
  }
  return r;
}

// ---------- Markt ----------

export const PRICES = { gewoehnlich: 12, selten: 25, episch: 45, artifact: 35, remove: 20, heal: 12, forge: 30, item: 15 } as const;

/** Foliierte Karten kosten mehr, abgenutzte weniger. */
export const variantPrice = (base: number, v?: Variant) => (v === "foil" ? Math.round(base * 1.6) : v === "worn" ? Math.round(base * 0.6) : base);

function openMarket(r: RunState): Extract<Phase, { kind: "market" }> {
  const cards = [
    ...sample(r, rewardPool(r, ["gewoehnlich"]), 1),
    ...sample(r, rewardPool(r, ["selten"]), 1),
    ...sample(r, rewardPool(r, ["episch"]), 1),
  ].map((id) => {
    const variant = rollVariant(r);
    return { id, variant, price: variantPrice(PRICES[getCard(id).rarity as "gewoehnlich" | "selten" | "episch"], variant), sold: false };
  });
  const free = ARTIFACTS.filter((a) => !r.artifacts.includes(a.id));
  const art = free.length ? pick(r, free) : null;
  return {
    kind: "market",
    cards,
    artifact: art ? { id: art.id, price: PRICES.artifact, sold: false } : null,
    item: { id: pick(r, ITEMS).id, price: PRICES.item, sold: false },
    healed: false,
  };
}

export type MarketBuy = { card: string } | { artifact: true } | { item: true } | { heal: true } | { remove: true } | { forge: true };

export function marketBuy(state: RunState, what: MarketBuy): RunState {
  const r = clone(state);
  if (r.phase.kind !== "market") throw new Error("Kein Markt offen.");
  const m = r.phase;
  const pay = (price: number) => {
    if (r.drachmen < price) throw new Error("Nicht genug Drachmen.");
    r.drachmen -= price;
  };
  if ("card" in what) {
    const offer = m.cards.find((c) => c.id === what.card && !c.sold);
    if (!offer) throw new Error("Karte nicht im Angebot.");
    pay(offer.price);
    offer.sold = true;
    addCard(r, offer.id, offer.variant);
    r.message = `${getCard(offer.id).name}${offer.variant ? ` (${VARIANT_LABEL[offer.variant]})` : ""} gekauft.`;
  } else if ("artifact" in what) {
    if (!m.artifact || m.artifact.sold) throw new Error("Artefakt nicht im Angebot.");
    pay(m.artifact.price);
    m.artifact.sold = true;
    r.artifacts.push(m.artifact.id);
    r.message = `${ARTIFACT_BY_ID[m.artifact.id].name} gekauft.`;
  } else if ("item" in what) {
    if (!m.item || m.item.sold) throw new Error("Gegenstand nicht im Angebot.");
    if (r.items.length >= MAX_ITEMS) throw new Error("Du trägst schon die maximale Zahl an Gegenständen.");
    pay(m.item.price);
    m.item.sold = true;
    r.items.push(m.item.id);
    r.message = `${ITEM_BY_ID[m.item.id].name} gekauft.`;
  } else if ("heal" in what) {
    if (m.healed || r.hp >= r.maxHp) throw new Error("Heilung nicht möglich.");
    pay(PRICES.heal);
    m.healed = true;
    r.hp = Math.min(r.maxHp, r.hp + 3);
    r.message = "+3 Leben gekauft.";
  } else if ("forge" in what) {
    if (m.forged) throw new Error("Der Schmied hat heute schon gearbeitet.");
    if (r.drachmen < Math.min(...r.deck.map((id) => forgePrice(r, id)))) throw new Error("Zu wenig Drachmen.");
    r.phase = { kind: "pickCard", purpose: "upgrade", then: "map", priced: true, back: m };
  } else {
    pay(PRICES.remove);
    r.phase = { kind: "pickCard", purpose: "remove", then: "map", refund: PRICES.remove, back: m };
  }
  return r;
}

export function leaveMarket(state: RunState): RunState {
  const r = clone(state);
  if (r.phase.kind !== "market") throw new Error("Kein Markt offen.");
  r.phase = { kind: "map" };
  return r;
}

export function updateFight(state: RunState, duel: DuelState): RunState {
  if (state.phase.kind !== "fight") return state;
  return { ...state, phase: { ...state.phase, duel } };
}

/** Schaden aus einem beendeten Kampf. */
export function fightDamage(r: RunState, duel: DuelState, boss: boolean): number {
  let lost = duel.log.filter((x) => x.winner === 1).length;
  if (lost > 0 && r.artifacts.includes("aigis")) lost -= 1;
  let dmg = lost;
  if (duel.result !== 0) dmg += boss ? 3 : 2;
  return dmg;
}

const rewardPool = (r: RunState, rarities: string[]) =>
  CARDS.filter((c) => rarities.includes(c.rarity) && !r.deck.includes(c.id)).map((c) => c.id);

export function finishFight(state: RunState): RunState {
  const r = clone(state);
  if (r.phase.kind !== "fight" || r.phase.duel.phase !== "gameOver") throw new Error("Kampf läuft noch.");
  const { duel, boss } = r.phase;
  const won = duel.result === 0;
  const damage = fightDamage(r, duel, boss);
  r.hp = Math.max(0, r.hp - damage);
  r.items = (duel.players[0].items ?? r.items).slice();
  r.stats.fights += 1;
  if (won) r.stats.wins += 1;
  if (r.hp <= 0) {
    r.phase = {
      kind: "dead",
      info: { enemy: duel.players[1].name, boss, lost: damage - (won ? 0 : boss ? 3 : 2), penalty: won ? 0 : boss ? 3 : 2, won },
    };
   
    return r;
  }
  if (boss && won) {
    r.phase = r.act >= ACTS ? { kind: "victory" } : { kind: "actEnd" };
    return r;
  }
  let drachmen = 0;
  let cards: string[] = [];
  let foundItem: string | null = null;
  if (won) {
    drachmen = 10 + Math.floor(rand(r) * 11) + (r.artifacts.includes("kranz") ? 10 : 0);
    if (r.artifacts.includes("krug")) r.hp = Math.min(r.maxHp, r.hp + 1);
    cards = sample(r, rewardPool(r, ["gewoehnlich", "selten"]), 3);
    r.drachmen += drachmen;
    // Beute: manchmal liegt ein Gegenstand im Lager des Gegners
    if (!boss && r.items.length < MAX_ITEMS && rand(r) < 0.4) {
      const found = pick(r, ITEMS);
      r.items.push(found.id);
      foundItem = found.id;
    }
  }
  r.phase = { kind: "reward", cards, variants: rollVariants(r, cards), drachmen, damage, won, boss, item: foundItem ?? undefined };
  return r;
}

/** Nach einem verlorenen Bosskampf geht es (mit weniger Leben) noch einmal in die Höhle. */
export function retryBoss(state: RunState): RunState {
  const r = clone(state);
  startFight(r, r.boss);
  return r;
}

export function takeReward(state: RunState, card: string | null): RunState {
  const r = clone(state);
  if (r.phase.kind !== "reward") throw new Error("Keine Belohnung offen.");
  const boss = r.phase.boss;
  if (card) {
    if (!r.phase.cards.includes(card)) throw new Error("Ungültige Karte");
    const v = r.phase.variants?.[card];
    addCard(r, card, v);
    r.message = `${getCard(card).name}${v ? ` (${VARIANT_LABEL[v]})` : ""} ist jetzt in deinem Deck.`;
  } else if (r.phase.won) {
    r.drachmen += 15;
    r.message = "Karte ausgelassen: +15 Drachmen.";
  }
  if (boss) return retryBoss(r);
  r.phase = { kind: "map" };
  return r;
}

export function resolveEvent(state: RunState, choice: number): RunState {
  const r = clone(state);
  if (r.phase.kind !== "event") throw new Error("Kein Ereignis offen.");
  const ev = r.phase.event;
  r.phase = { kind: "map" };
  if (ev === "sirenen" && choice === 1) {
    r.hp = Math.max(1, r.hp - 3);
    const pool = rewardPool(r, ["episch"]);
    if (pool.length) {
      const c = pick(r, pool);
      addCard(r, c, rollVariant(r));
      r.message = `Der Gesang verrät dir ein Geheimnis: ${getCard(c).name} schließt sich dir an.`;
    }
  } else if (ev === "sirenen") {
    r.message = "Ihr segelt sicher an den Sirenen vorbei.";
  } else if (ev === "aiolos" && choice === 0) {
    r.hp = Math.max(1, r.hp - 2);
    const pool = ARTIFACTS.filter((a) => !r.artifacts.includes(a.id));
    if (pool.length) {
      const a = pick(r, pool);
      r.artifacts.push(a.id);
      r.message = `Stürme brechen los, doch im Schlauch liegt ${a.name}.`;
    }
  } else if (ev === "aiolos") {
    r.hp = Math.min(r.maxHp, r.hp + 2);
    r.message = "Ruhige Fahrt: +2 Leben.";
  } else if (ev === "lotos" && choice === 0) {
    r.hp = r.maxHp;
    const pool = r.deck.filter((id) => id !== r.hero);
    if (pool.length > 1) {
      const gone = pick(r, pool);
      dropCard(r, gone);
      r.message = `Volle Heilung. ${getCard(gone).name} bleibt bei den Lotosessern.`;
    }
  } else if (ev === "lotos") {
    r.drachmen += 10;
    r.message = "+10 Drachmen.";
  } else if (ev === "opfer" && choice === 0) {
    const commons = r.deck.filter((id) => id !== r.hero && getCard(id).rarity === "gewoehnlich");
    if (commons.length) r.phase = { kind: "pickCard", purpose: "sacrifice", then: "map", cards: commons };
    else r.message = "Du hast keine gewöhnliche Karte zum Opfern.";
  } else {
    r.message = "Ihr segelt weiter.";
  }
  return r;
}

export function harbor(state: RunState, choice: "heal" | "upgrade"): RunState {
  const r = clone(state);
  if (r.phase.kind !== "harbor") throw new Error("Kein Hafen.");
  if (choice === "heal") {
    r.hp = Math.min(r.maxHp, r.hp + 3);
    r.message = "Frisches Wasser und Brot: +3 Leben.";
    r.phase = { kind: "map" };
  } else {
    r.phase = { kind: "pickCard", purpose: "upgrade", then: "map", back: { kind: "harbor" } };
  }
  return r;
}

/** Preis der Schmiede am Markt: starke und schon verbesserte Karten kosten mehr. */
export const FORGE_BASE: Record<string, number> = { gewoehnlich: 15, selten: 25, episch: 38, legendaer: 50 };
export function forgePrice(r: RunState, id: string): number {
  const mod = r.mods[id];
  const done = Object.values(mod?.stats ?? {}).reduce((t, v) => t + Math.max(0, v ?? 0), 0) / 10 + Math.abs(mod?.costDelta ?? 0);
  return (FORGE_BASE[getCard(id).rarity] ?? 25) + 6 * Math.round(done);
}

export function pickCard(state: RunState, card: string | null): RunState {
  const r = clone(state);
  if (r.phase.kind !== "pickCard") throw new Error("Keine Kartenwahl offen.");
  const purpose = r.phase.purpose;
  if (card === null) {
    // Wer am Markt zum Entfernen bezahlt hat, bekommt das Geld zurück
    if (r.phase.refund) r.drachmen += r.phase.refund;
    if (r.phase.back?.kind === "market" && r.phase.refund === PRICES.forge) r.phase.back.forged = false;
    r.phase = r.phase.back ?? { kind: "map" };
    return r;
  }
  if (!r.deck.includes(card)) throw new Error("Karte nicht im Deck");
  if (purpose === "upgrade") {
    let price: number | undefined;
    if (r.phase.priced) {
      price = forgePrice(r, card);
      if (r.drachmen < price) throw new Error("Zu wenig Drachmen.");
    }
    r.phase = { kind: "upgrade", card, refund: r.phase.refund, price, back: r.phase.back };
  } else if (purpose === "remove") {
    if (card === r.hero) throw new Error("Der Held bleibt im Deck.");
    dropCard(r, card);
    r.message = `${getCard(card).name} verlässt dein Deck.`;
    r.phase = r.phase.back ?? { kind: "map" };
  } else {
    dropCard(r, card);
    const pool = rewardPool(r, ["selten"]);
    const cards = sample(r, pool, 3);
    r.phase = { kind: "reward", cards, variants: rollVariants(r, cards), drachmen: 0, damage: 0, won: false, boss: false };
    r.message = `${getCard(card).name} wurde geopfert. Wähle eine seltene Karte.`;
  }
  return r;
}

export type Upgrade = { stat: StatKey } | { cost: true } | { polish: true };

export function canCheapen(r: RunState, card: string): boolean {
  const base = COST[getCard(card).rarity];
  return base + (r.mods[card]?.costDelta ?? 0) > 1;
}

export function applyUpgrade(state: RunState, up: Upgrade): RunState {
  const r = clone(state);
  if (r.phase.kind !== "upgrade") throw new Error("Keine Verbesserung offen.");
  const card = r.phase.card;
  const mod: CardMod = r.mods[card] ?? {};
  if (r.phase.price) {
    if (r.drachmen < r.phase.price) throw new Error("Zu wenig Drachmen.");
    r.drachmen -= r.phase.price;
    if (r.phase.back?.kind === "market") r.phase.back.forged = true;
  }
  if ("stat" in up) {
    mod.stats = { ...mod.stats, [up.stat]: (mod.stats?.[up.stat] ?? 0) + 10 };
    r.message = `${getCard(card).name} wurde geschmiedet: +10.`;
  } else if ("polish" in up) {
    if (mod.variant !== "worn") throw new Error("Nur abgenutzte Karten lassen sich aufpolieren.");
    delete mod.variant;
    delete mod.vstats;
    r.message = `${getCard(card).name} glänzt wieder wie neu.`;
  } else {
    if (!canCheapen(r, card)) throw new Error("Kosten sind schon 1.");
    mod.costDelta = (mod.costDelta ?? 0) - 1;
    r.message = `${getCard(card).name} kostet jetzt 1 Ambrosia weniger.`;
  }
  r.mods[card] = mod;
  // Nur der Markt kehrt nach dem Schmieden zurück, der Hafen ist danach erledigt
  r.phase = r.phase.back?.kind === "market" ? r.phase.back : { kind: "map" };
  return r;
}

/** Von der Verbesserung zurück zur Kartenwahl, um eine andere Karte zu wählen. */
export function backToPick(state: RunState): RunState {
  const r = clone(state);
  if (r.phase.kind !== "upgrade") throw new Error("Keine Verbesserung offen.");
  r.phase = { kind: "pickCard", purpose: "upgrade", then: "map", refund: r.phase.refund, priced: r.phase.price !== undefined, back: r.phase.back };
  return r;
}

/** Verbesserung abbrechen: am Markt gibt es das Geld zurück. */
export function cancelUpgrade(state: RunState): RunState {
  const r = clone(state);
  if (r.phase.kind !== "upgrade") throw new Error("Keine Verbesserung offen.");
  if (r.phase.refund) r.drachmen += r.phase.refund;
  if (r.phase.back?.kind === "market" && r.phase.refund === PRICES.forge) r.phase.back.forged = false;
  r.phase = r.phase.back ?? { kind: "map" };
  return r;
}

// ---------- Speichern ----------

export const SAVE_BASE = "mythomania.odyssee.v1";
export const saveKey = () => profileKey(SAVE_BASE);

export function saveRun(r: RunState | null) {
  try {
    if (r) localStorage.setItem(saveKey(), JSON.stringify(r));
    else localStorage.removeItem(saveKey());
  } catch {
    /* Speicher voll oder gesperrt */
  }
}

export function loadRun(): RunState | null {
  try {
    const raw = localStorage.getItem(saveKey());
    if (!raw) return null;
    const r = JSON.parse(raw) as RunState;
    if (r.version !== 1) return null;
    r.items = r.items ?? [];
    r.hero = r.hero ?? "D3";
    return r;
  } catch {
    return null;
  }
}

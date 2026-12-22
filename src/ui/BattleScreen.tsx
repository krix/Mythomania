import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { aiPlan } from "../battle/ai";
import { ROLE_LABEL, TRAIT_LABEL, TYPE_ICON, TYPE_LABEL, describe, figureOnly, needsTarget, resolve, type Resolved } from "../battle/cards";
import {
  AMBROSIA_MAX,
  HAND_MAX,
  SLOTS,
  attackStep,
  attackers,
  canPlay,
  cardOf,
  finishTurn,
  newBattle,
  playCard,
  targetFor,
  type BattleState,
  type DeckEntry,
  type Figure,
  type Side,
  type SideBonus,
  type Target,
  type Who,
} from "../battle/engine";
import { GUIDE_INTRO, guideStep } from "../battle/lehrkampf";
import { FlameCanvas } from "./FlameCanvas";
import { Fx } from "./fx";
import { SoundToggle } from "./SoundToggle";
import { play as sfx } from "./sound";
import { Icon, ShatterFx } from "./Icon";

const ME: Who = 0;
const FOE: Who = 1;
const art = (slug: string) => `${import.meta.env.BASE_URL}cards/${slug}.webp`;
const arenaArt = (id: string) => `${import.meta.env.BASE_URL}arenas/${id}.webp`;
const stars = (n: number) => "★".repeat(n);
const roleIcon = (c: Resolved) => <Icon name={c.role ? ROLE_LABEL[c.role].icon : TYPE_ICON[c.type]} />;

interface Float {
  id: number;
  who: Who;
  slot: number | "hero";
  text: string;
  kind: "dmg" | "heal" | "dead" | "info";
  amt: number;
}

interface Ghost {
  id: number;
  who: Who;
  slot: number;
  slug: string;
  name: string;
}

interface CastFx {
  key: number;
  who: Who;
  c: Resolved;
}

type Drop = { kind: "mslot"; i: number } | { kind: "fslot"; i: number } | { kind: "fhero" } | { kind: "mside" } | { kind: "field" } | null;

function readDrop(x: number, y: number): Drop {
  const el = document.elementFromPoint(x, y)?.closest("[data-drop]") as HTMLElement | null;
  if (!el) return null;
  const k = el.dataset.drop;
  const i = Number(el.dataset.i ?? -1);
  if (k === "mslot") return { kind: "mslot", i };
  if (k === "fslot") return { kind: "fslot", i };
  if (k === "fhero") return { kind: "fhero" };
  if (k === "mside") return { kind: "mside" };
  if (k === "field") return { kind: "field" };
  return null;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function useLandscape(): boolean {
  const q = "(orientation: landscape)";
  const [l, setL] = useState(() => (typeof window !== "undefined" ? window.matchMedia(q).matches : true));
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setL(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return l;
}

/** Standplätze auf der Straße in Prozent des Spielfelds. Plätze 0 und 2 stehen hinten, Platz 1 weiter vorn. */
const POS_X = [11, 30, 11];
const POS_Y = [25, 50, 75];
const posOf = (who: Who, slot: number) => ({ x: who === ME ? POS_X[slot] : 100 - POS_X[slot], y: POS_Y[slot] });

function Token({
  f,
  side,
  who,
  i,
  floats,
  at,
  mode,
  spawn,
  gone,
  hl,
  onClick,
}: {
  f: Figure | null;
  side: Side;
  who: Who;
  i: number;
  floats: Float[];
  at: { x: number; y: number };
  mode: "" | "wind" | "go" | "aim";
  spawn: boolean;
  gone?: boolean;
  hl: boolean;
  onClick?: () => void;
}) {
  const mine = who === ME;
  const mine_f = floats.filter((x) => x.who === who && x.slot === i);
  const hit = mine_f.some((x) => x.kind === "dmg");
  const c = f ? cardOf(side, f.card) : null;
  const frozen = !!f && (f.frozen ?? 0) > 0;
  const burning = !!f && !!f.burn;
  const poisoned = !!f && !!f.poison;
  // Inaktiv (gerade erst gerufen oder betäubt): ohne Symbol, nur durch gedämpfte Farben
  const inactive = !!f && (!f.ready || f.stunned) && !frozen;
  return (
    <div
      className={`bl-tok ${f ? "fig" : "empty"} ${mine ? "mine" : "foe"} ${hl ? "hl" : ""} ${mode} ${hit ? "hit" : ""} ${spawn ? "spawn" : ""} ${gone ? "gone" : ""}`}
      style={{ left: `${at.x}%`, top: `${at.y}%` }}
      data-drop={mine ? "mslot" : "fslot"}
      data-i={i}
      data-tok={`${who}-${i}`}
      onClick={onClick}
    >
      {f && c ? (
        <div className={`bl-pawn gcard ${c.foil ? "foil" : ""} ${inactive ? "inactive" : ""} ${frozen ? "frozen" : ""} ${burning ? "burning" : ""} ${poisoned ? "poisoned" : ""}`}>
          <img className="bl-art" src={art(c.slug)} alt="" draggable={false} />
          {frozen && <span className="bl-ice" />}
          {poisoned && <span className="bl-venom"><i /><i /><i /></span>}
          {burning && <span className="bl-flames"><FlameCanvas /></span>}
          <span className="bl-lv" title={`Stufe ${c.level}`}>{stars(c.level)}</span>
          <span className="bl-role" title={c.role ? ROLE_LABEL[c.role].name : undefined}>{roleIcon(c)}</span>
          {f.traits.length > 0 && (
            <span className="bl-traits">
              {f.traits.slice(0, 3).map((t) => (
                <span key={t} title={TRAIT_LABEL[t].name}>
                  <Icon name={TRAIT_LABEL[t].icon} />
                </span>
              ))}
            </span>
          )}
          {(frozen || burning || poisoned) && (
            <span className="bl-cond">
              {frozen && <b className="ice" title="Eingefroren"><Icon name="frost" />{f.frozen}</b>}
              {burning && <b className="fire" title="Brennend"><Icon name="burn" />{f.burn!.turns}</b>}
              {poisoned && <b className="tox" title="Vergiftet"><Icon name="skull" />{f.poison!.turns}</b>}
            </span>
          )}
          <span className="bl-plate">{c.name}</span>
          {f.role !== "support" && <span className="bl-atkb"><Icon name="swords" />{f.atk}</span>}
          <span className={`bl-hpb ${f.hp < f.maxHp ? "hurt" : ""}`}><Icon name="heart" />{f.hp}</span>
          <span className="bl-white" />
        </div>
      ) : (
        <div className="bl-spot" />
      )}
      {mine_f.map((x) => (
        <span key={x.id} className={`bl-float ${x.kind} ${x.amt >= 8 ? "huge" : x.amt >= 5 ? "big" : ""}`} style={{ "--amt": Math.min(x.amt, 12) } as React.CSSProperties}>
          {x.kind === "dead" ? <ShatterFx /> : x.text}
        </span>
      ))}
    </div>
  );
}

/** Besiegte Figur, die noch kurz zerfällt. */
function GhostTok({ g }: { g: Ghost }) {
  const at = posOf(g.who, g.slot);
  return (
    <div className={`bl-tok dying ${g.who === ME ? "mine" : "foe"}`} style={{ left: `${at.x}%`, top: `${at.y}%` }}>
      <div className="bl-pawn gcard">
        <img className="bl-art" src={art(g.slug)} alt="" draggable={false} />
        <span className="bl-plate">{g.name}</span>
      </div>
    </div>
  );
}

function HeroBar({ side, who, portrait, floats, hl, onClick }: { side: Side; who: Who; portrait: string; floats: Float[]; hl?: boolean; onClick?: () => void }) {
  const pct = Math.max(0, Math.round((side.hp / side.maxHp) * 100));
  const mine_f = floats.filter((x) => x.who === who && x.slot === "hero");
  return (
    <div className={`bl-hero ${who === ME ? "mine" : "foe"} ${hl ? "hl" : ""} ${mine_f.some((x) => x.kind === "dmg") ? "hit" : ""}`} data-drop={who === FOE ? "fhero" : undefined} data-hero={who} onClick={onClick}>
      <img className="bl-face" src={art(portrait)} alt="" draggable={false} />
      <div className="bl-hero-col">
        <span className="bl-hpbar" aria-label={`Leben ${side.hp} von ${side.maxHp}`}>
          <span style={{ width: `${pct}%` }} />
          <b>
            {Math.max(0, side.hp)}
            {side.shield > 0 ? <> <Icon name="held" /> {side.shield}</> : ""}
            {side.poison ? <> <Icon name="skull" /></> : ""}
            {side.burn ? <> <Icon name="burn" /></> : ""}
          </b>
        </span>
        <span className="bl-hero-name">{side.name}</span>
      </div>
      {mine_f.map((x) => (
        <span key={x.id} className={`bl-float ${x.kind} ${x.amt >= 8 ? "huge" : x.amt >= 5 ? "big" : ""}`} style={{ "--amt": Math.min(x.amt, 12) } as React.CSSProperties}>
          {x.kind === "dead" ? <ShatterFx /> : x.text}
        </span>
      ))}
    </div>
  );
}

export function BattleScreen({
  me,
  foe,
  foeSkill,
  foeSmart = false,
  foeBonus,
  seed,
  arena = "troja",
  foePortrait = "ares",
  onFinish,
  onExit,
  initial,
  guide = false,
}: {
  me: { name: string; deck: DeckEntry[] };
  foe: { name: string; deck: DeckEntry[]; hp: number };
  foeSkill: number;
  /** Klug spielender Gegner (Boss). */
  foeSmart?: boolean;
  /** Zusatzregeln der Götterprüfung für den Gegner. */
  foeBonus?: SideBonus;
  seed: number;
  arena?: string;
  foePortrait?: string;
  onFinish: (won: boolean) => void;
  onExit: () => void;
  /** Fertiger Spielstand statt eines neuen Kampfes (für Vorschau und Tests). */
  initial?: BattleState;
  /** Lehrkampf: Hinweise führen durch den Kampf. */
  guide?: boolean;
}) {
  const [s, setS] = useState<BattleState>(() => initial ?? newBattle(seed, { name: me.name, deck: me.deck }, { name: foe.name, deck: foe.deck, hp: foe.hp, ...foeBonus }));
  const sRef = useRef(s);
  sRef.current = s;
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ id: string; who: Who; index?: number } | null>(null);
  const [aiming, setAiming] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const [lunge, setLunge] = useState<{ who: Who; slot: number; to: { x: number; y: number }; ranged: boolean; phase: "wind" | "go" | "aim" } | null>(null);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [spawned, setSpawned] = useState<number[]>([]);
  const [hidden, setHidden] = useState<number[]>([]);
  const [intro, setIntro] = useState(guide ? 0 : -1);
  const [castFx, setCastFx] = useState<CastFx | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<Fx | null>(null);
  const [floats, setFloats] = useState<Float[]>([]);
  const [drag, setDrag] = useState<{ index: number; x: number; y: number; over: Drop } | null>(null);
  const landscapeRef = useRef(true);
  const landscape = useLandscape();
  landscapeRef.current = landscape;
  const alive = useRef(true);
  const logLen = useRef(0);
  const floatId = useRef(1);
  const prev = useRef<{ hp: [number, number]; figs: Map<number, { who: Who; slot: number; hp: number; name: string; slug: string; reborn: number }> } | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const mine = s.sides[ME];
  const theirs = s.sides[FOE];
  const myTurn = s.active === ME && s.phase === "play" && !busy && intro < 0;
  const step = guide && intro < 0 ? guideStep(s, busy) : null;
  const spot = guide && intro >= 0 ? GUIDE_INTRO[intro].spot : "";

  // Partikelfläche über dem ganzen Bildschirm
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const fx = new Fx(cv);
    fxRef.current = fx;
    const onResize = () => fx.resize();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      fx.destroy();
      fxRef.current = null;
    };
  }, []);

  /** Mitte einer Figur oder eines Helden in Pixeln relativ zum Kampfbildschirm. */
  const figPt = useCallback((who: Who, slot: number) => {
    const root = rootRef.current;
    const field = fieldRef.current;
    if (!root || !field || !landscapeRef.current) return null;
    const r = root.getBoundingClientRect();
    const f = field.getBoundingClientRect();
    const pos = posOf(who, slot);
    return { x: f.left - r.left + (pos.x / 100) * f.width, y: f.top - r.top + (pos.y / 100) * f.height };
  }, []);
  const heroPt = useCallback((who: Who) => {
    const root = rootRef.current;
    const el = root?.querySelector(`[data-hero="${who}"] .bl-face`) as HTMLElement | null;
    if (!root || !el || !landscapeRef.current) return null;
    const r = root.getBoundingClientRect();
    const e = el.getBoundingClientRect();
    return { x: e.left - r.left + e.width / 2, y: e.top - r.top + e.height / 2 };
  }, []);

  /** Bildschirm wackelt: power in Pixeln. */
  const shake = useCallback((power: number) => {
    const el = rootRef.current;
    if (!el || !landscapeRef.current || typeof el.animate !== "function") return;
    const a = power;
    el.animate(
      [
        { transform: "translate(0,0)" },
        { transform: `translate(${-a}px,${a * 0.6}px)` },
        { transform: `translate(${a * 0.8}px,${-a * 0.5}px)` },
        { transform: `translate(${-a * 0.5}px,${a * 0.3}px)` },
        { transform: `translate(${a * 0.2}px,${-a * 0.1}px)` },
        { transform: "translate(0,0)" },
      ],
      { duration: 280 + power * 14, easing: "ease-out" },
    );
  }, []);

  const hitFx = useCallback(
    (pt: { x: number; y: number } | null, amount: number, foeSide: boolean) => {
      const fx = fxRef.current;
      if (!fx || !pt) return;
      const big = amount >= 5;
      fx.flash(pt.x, pt.y, "#fff4cf", big ? 90 : 60, 0.26);
      fx.burst(pt.x, pt.y, { count: 10 + amount * 3, color: ["#fff3c4", "#ffb347", "#ff6b3d"], speed: 170 + amount * 22, size: 3.2, gravity: 320, life: 0.6 });
      fx.burst(pt.x, pt.y, { count: 5, kind: "streak", color: "#ffe9b0", speed: 360, size: 2, life: 0.25, gravity: 0 });
      if (big) fx.ring(pt.x, pt.y, "#ffd27a", 74, 0.45);
      shake(Math.min(22, 3 + amount * 1.8));
      sfx(amount >= 8 ? "smash" : amount >= 4 ? "smash" : "hit");
      void foeSide;
    },
    [shake],
  );

  // Schadenszahlen und Effekte aus dem Vergleich mit dem letzten Stand
  useEffect(() => {
    const figs = new Map<number, { who: Who; slot: number; hp: number; name: string; slug: string; reborn: number }>();
    ([ME, FOE] as Who[]).forEach((w) =>
      s.sides[w].board.forEach((f, i) => {
        if (!f) return;
        const c = cardOf(s.sides[w], f.card);
        figs.set(f.uid, { who: w, slot: i, hp: f.hp, name: c.name, slug: c.slug, reborn: f.reborn ?? 0 });
      }),
    );
    const now = { hp: [s.sides[0].hp, s.sides[1].hp] as [number, number], figs };
    const old = prev.current;
    prev.current = now;
    if (!old) return;
    const add: Float[] = [];
    const fx = fxRef.current;
    ([ME, FOE] as Who[]).forEach((w) => {
      const d = now.hp[w] - old.hp[w];
      if (d === 0) return;
      add.push({ id: floatId.current++, who: w, slot: "hero", text: d < 0 ? `${d}` : `+${d}`, kind: d < 0 ? "dmg" : "heal", amt: Math.abs(d) });
      const pt = heroPt(w);
      if (d < 0) {
        hitFx(pt, -d, w === FOE);
        if (w === ME) {
          const el = rootRef.current;
          el?.classList.remove("vig");
          void el?.offsetWidth;
          el?.classList.add("vig");
        }
      } else if (pt && fx) {
        fx.burst(pt.x, pt.y, { count: 14, color: ["#b6ffcf", "#7de0a0"], speed: 70, size: 3, gravity: -90, life: 0.9, dir: -Math.PI / 2, spread: Math.PI });
        fx.flash(pt.x, pt.y, "#9dffc0", 44, 0.4);
      }
    });
    const dead: Ghost[] = [];
    const reborn: number[] = [];
    old.figs.forEach((o, uid) => {
      const n = now.figs.get(uid);
      const pt = figPt(o.who, o.slot);
      if (!n) {
        add.push({ id: floatId.current++, who: o.who, slot: o.slot, text: "", kind: "dead", amt: 0 });
        dead.push({ id: floatId.current++, who: o.who, slot: o.slot, slug: o.slug, name: o.name });
        if (pt && fx) {
          fx.flash(pt.x, pt.y, "#ffffff", 100, 0.35);
          fx.burst(pt.x, pt.y, { count: 12, kind: "smoke", color: "#4a3a5a", speed: 70, size: 9, gravity: -30, life: 0.9 });
          fx.burst(pt.x, pt.y, { count: 22, color: ["#ffe29a", "#ff9b4a", "#ffffff"], speed: 260, size: 3.4, life: 0.8 });
          fx.ring(pt.x, pt.y, "#ffffff", 90, 0.5);
        }
        shake(14);
      } else if (n.reborn !== o.reborn) {
        // Wiedergeburt: erst zerbersten wie jede besiegte Figur, dann sichtbar wieder erscheinen
        add.push({ id: floatId.current++, who: o.who, slot: o.slot, text: "", kind: "dead", amt: 0 });
        dead.push({ id: floatId.current++, who: o.who, slot: o.slot, slug: o.slug, name: o.name });
        reborn.push(uid);
        if (pt && fx) {
          fx.flash(pt.x, pt.y, "#ffffff", 100, 0.35);
          fx.burst(pt.x, pt.y, { count: 22, color: ["#ffe29a", "#ff9b4a", "#ffffff"], speed: 260, size: 3.4, life: 0.8 });
          fx.ring(pt.x, pt.y, "#ffffff", 90, 0.5);
        }
        shake(8);
      } else if (n.hp !== o.hp) {
        const d = n.hp - o.hp;
        add.push({ id: floatId.current++, who: n.who, slot: n.slot, text: d < 0 ? `${d}` : `+${d}`, kind: d < 0 ? "dmg" : "heal", amt: Math.abs(d) });
        if (d < 0) hitFx(pt, -d, n.who === FOE);
        else if (pt && fx) {
          fx.burst(pt.x, pt.y, { count: 12, color: ["#b6ffcf", "#7de0a0"], speed: 60, size: 3, gravity: -90, life: 0.9, dir: -Math.PI / 2, spread: Math.PI });
          fx.flash(pt.x, pt.y, "#9dffc0", 40, 0.4);
        }
      }
    });
    // Neu gerufene Figuren: Landung mit Staub
    const fresh: number[] = [];
    now.figs.forEach((n, uid) => {
      if (old.figs.has(uid)) return;
      fresh.push(uid);
      const pt = figPt(n.who, n.slot);
      if (pt && fx) {
        fx.ring(pt.x, pt.y + 20, "#e6d3a8", 54, 0.4);
        fx.burst(pt.x, pt.y + 26, { count: 10, kind: "smoke", color: "#8a7a62", speed: 90, size: 6, gravity: -10, life: 0.7, spread: Math.PI, dir: -Math.PI / 2 });
        fx.flash(pt.x, pt.y, n.who === ME ? "#9fd8ff" : "#d9b8ff", 60, 0.35);
      }
      shake(3);
    });
    if (fresh.length) {
      sfx("summon");
      setSpawned((l) => [...l, ...fresh]);
      setTimeout(() => setSpawned((l) => l.filter((u) => !fresh.includes(u))), 700);
    }
    if (reborn.length) {
      // Figur bleibt kurz verborgen, steigt dann mit Flammen wieder auf
      setHidden((l) => [...l, ...reborn]);
      setTimeout(() => {
        setHidden((l) => l.filter((u) => !reborn.includes(u)));
        setSpawned((l) => [...l, ...reborn]);
        setTimeout(() => setSpawned((l) => l.filter((u) => !reborn.includes(u))), 800);
        sfx("win");
        shake(6);
        for (const uid of reborn) {
          const n = now.figs.get(uid);
          const pt = n ? figPt(n.who, n.slot) : null;
          const fx2 = fxRef.current;
          if (pt && fx2) {
            fx2.ring(pt.x, pt.y, "#ffb347", 80, 0.6);
            fx2.burst(pt.x, pt.y + 10, { count: 26, color: ["#fff3c4", "#ffb347", "#ff6b3d"], speed: 150, size: 3.6, gravity: -140, life: 1, dir: -Math.PI / 2, spread: Math.PI });
            fx2.flash(pt.x, pt.y, "#ffd27a", 70, 0.5);
          }
        }
      }, 850);
    }
    if (dead.length) {
      setGhosts((g) => [...g, ...dead]);
      const ids = dead.map((d) => d.id);
      setTimeout(() => setGhosts((g) => g.filter((x) => !ids.includes(x.id))), 800);
    }
    if (add.length) {
      setFloats((f) => [...f, ...add]);
      if (dead.length) sfx("crash");
      else if (add.some((a) => a.kind === "heal") && !add.some((a) => a.kind === "dmg")) sfx("heal");
      const ids = add.map((a) => a.id);
      setTimeout(() => setFloats((f) => f.filter((x) => !ids.includes(x.id))), 1300);
    }
  }, [s, figPt, heroPt, hitFx, shake]);

  // Protokoll: die letzten Zeilen
  useEffect(() => {
    if (s.log.length > logLen.current) {
      const fresh = s.log.slice(logLen.current);
      logLen.current = s.log.length;
      setLines((l) => [...l, ...fresh].slice(-3));
    }
  }, [s.log.length]);

  useEffect(() => {
    if (s.phase === "over") setTimeout(() => sfx(s.winner === ME ? "fanfare" : "defeat"), 300);
  }, [s.phase, s.winner]);

  /** Zugende mit sichtbaren Angriffen, dann Seitenwechsel. */
  const runTurnEnd = useCallback(
    async (who: Who) => {
      setBusy(true);
      setAiming(null);
      setPicked(null);
      let cur = sRef.current;
      for (const i of attackers(cur, who)) {
        if (!alive.current || cur.phase !== "play") break;
        if (!cur.sides[who].board[i]) continue;
        const f = cur.sides[who].board[i]!;
        const t = targetFor(cur, who, i);
        const ranged = f.role === "fern";
        const foeSide = (1 - who) as Who;
        let to = t && "slot" in t ? posOf(foeSide, t.slot) : { x: who === ME ? 88 : 12, y: posOf(who, i).y };
        if (!ranged) to = { x: to.x + (who === ME ? -12 : 12), y: to.y };
        const fx = fxRef.current;
        if ((f.frozen ?? 0) > 0 || f.stunned) {
          // Kein Angriff: Figur bleibt stehen, die Ursache wird angezeigt
          const text = (f.frozen ?? 0) > 0 ? "Eingefroren" : "Betäubt";
          const id = floatId.current++;
          setFloats((l) => [...l, { id, who, slot: i, text, kind: "info", amt: 0 }]);
          setTimeout(() => setFloats((l) => l.filter((x) => x.id !== id)), 1300);
          sfx("card");
          cur = attackStep(cur, who, i);
          setS(cur);
          await wait(900);
          continue;
        }
        const shieldBefore = t && "hero" in t ? cur.sides[foeSide].shield : 0;
        if (ranged) {
          // Zielen, dann ein leuchtendes Geschoss mit Spur
          setLunge({ who, slot: i, to, ranged, phase: "aim" });
          const a = figPt(who, i);
          const b = t && "slot" in t ? figPt(foeSide, t.slot) : heroPt(foeSide);
          if (a) fx?.flash(a.x, a.y, "#ffe9b0", 56, 0.4);
          await wait(260);
          sfx("card");
          if (a && b && fx) await new Promise<void>((res) => fx.shot(a, b, 340, "#ffd27a", res));
          else await wait(340);
        } else {
          // Ausholen, dann blitzschnell zum Ziel
          setLunge({ who, slot: i, to: { x: posOf(who, i).x + (who === ME ? -3.5 : 3.5), y: posOf(who, i).y }, ranged, phase: "wind" });
          await wait(200);
          setLunge({ who, slot: i, to, ranged, phase: "go" });
          await wait(190);
        }
        cur = attackStep(cur, who, i);
        setS(cur);
        const absorbed = shieldBefore - cur.sides[foeSide].shield;
        if (absorbed > 0) {
          const id = floatId.current++;
          setFloats((l) => [...l, { id, who: foeSide, slot: "hero", text: `Schild −${absorbed}`, kind: "info", amt: 0 }]);
          setTimeout(() => setFloats((l) => l.filter((x) => x.id !== id)), 1300);
        }
        await wait(560);
        setLunge(null);
        await wait(300);
      }
      setLunge(null);
      if (alive.current && cur.phase === "play") {
        cur = finishTurn(cur, who);
        setS(cur);
      }
      if (alive.current) setBusy(false);
    },
    [figPt, heroPt],
  );

  /** Große Zauberkarte in der Mitte, kurz bevor die Wirkung eintritt. */
  function showCast(c: Resolved, who: Who) {
    if (c.type === "kaempfer") return;
    const key = floatId.current++;
    setCastFx({ key, who, c });
    const fx = fxRef.current;
    const root = rootRef.current;
    if (fx && root && landscapeRef.current) {
      const r = root.getBoundingClientRect();
      const col = c.type === "angriff" ? ["#ff8a5a", "#ffd27a"] : c.type === "verteidigung" ? ["#8fd0ff", "#ffffff"] : ["#d2a8ff", "#ffe9ff"];
      fx.burst(r.width / 2, r.height * 0.42, { count: 26, color: col, speed: 300, size: 3.4, life: 0.8, gravity: 60 });
      fx.ring(r.width / 2, r.height * 0.42, col[0], 120, 0.55);
    }
    setTimeout(() => setCastFx((cur) => (cur && cur.key === key ? null : cur)), 1900);
  }

  // Gegner am Zug
  useEffect(() => {
    if (s.phase !== "play" || s.active !== FOE || busy) return;
    const id = setTimeout(() => {
      const cur = sRef.current;
      if (cur.phase !== "play" || cur.active !== FOE) return;
      const plan = aiPlan(cur, FOE, foeSkill, Math.random, foeSmart);
      if (!plan) {
        void runTurnEnd(FOE);
        return;
      }
      const card = cur.sides[FOE].hand[plan.index];
      const rc = cardOf(cur.sides[FOE], card);
      sfx("card");
      setDetail(null);
      setHint(`${foe.name} spielt ${rc.name}.`);
      showCast(rc, FOE);
      setS(playCard(cur, FOE, plan.index, plan.target));
    }, 1000);
    return () => clearTimeout(id);
  }, [s, busy, foeSkill, foeSmart, runTurnEnd, foe.name]);

  function cast(index: number, target?: Target) {
    try {
      const card = mine.hand[index];
      const c = cardOf(mine, card);
      const next = playCard(s, ME, index, target);
      showCast(c, ME);
      sfx(c.type === "kaempfer" ? "card" : c.type === "verteidigung" ? "coin" : "win");
      setS(next);
      setHint(null);
    } catch (e) {
      setHint((e as Error).message);
    }
    setAiming(null);
    setDetail(null);
    setPicked(null);
  }

  /** Zielkarte: erst aufs Feld, dann das Ziel antippen. Ohne Ziel auf dem Feld trifft sie den Helden. */
  function startAim(index: number) {
    const err = canPlay(s, ME, index);
    if (err) {
      setHint(err);
      return;
    }
    const c = cardOf(mine, mine.hand[index]);
    if (!needsTarget(c)) {
      cast(index);
      return;
    }
    const stunOnly = figureOnly(c);
    const figs = theirs.board.some(Boolean);
    if (stunOnly && !figs) {
      setHint("Der Gegner hat keine Figur, die man betäuben könnte.");
      return;
    }
    if (!figs) {
      cast(index, { hero: true });
      return;
    }
    setDetail(null);
    setHint(null);
    setAiming(index);
  }

  /** Eine einzige Regel: jede Karte wird aufs Spielfeld gezogen. Kämpfer landen dort, Zielkarten fragen danach nach dem Ziel. */
  function resolveDrop(index: number, drop: Drop): { ok: boolean; target?: Target; aim?: boolean; msg?: string } {
    const c = cardOf(mine, mine.hand[index]);
    if (!drop) return { ok: false, msg: "Zieh die Karte aufs Spielfeld." };
    if (c.type === "kaempfer") {
      if (drop.kind === "mslot" && !mine.board[drop.i]) return { ok: true, target: { slot: drop.i } };
      return { ok: true };
    }
    if (needsTarget(c)) return { ok: true, aim: true };
    return { ok: true };
  }

  // Ziehen per Zeiger (Maus und Finger)
  const dragRef = useRef<{ index: number; sx: number; sy: number; moved: boolean; pid: number; long: boolean; timer: number } | null>(null);
  function onCardDown(e: React.PointerEvent, index: number) {
    const d = { index, sx: e.clientX, sy: e.clientY, moved: false, pid: e.pointerId, long: false, timer: 0 };
    // Gedrückt halten: erweiterte Infos
    d.timer = window.setTimeout(() => {
      if (dragRef.current === d && !d.moved) {
        d.long = true;
        setPicked(index);
        setDetail({ id: mine.hand[index], who: ME, index });
      }
    }, 450);
    dragRef.current = d;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onCardMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d || d.long) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 10) return;
    d.moved = true;
    clearTimeout(d.timer);
    if (!myTurn) return;
    setPicked(d.index);
    setDrag({ index: d.index, x: e.clientX, y: e.clientY, over: readDrop(e.clientX, e.clientY) });
  }
  function onCardUp(e: React.PointerEvent) {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    clearTimeout(d.timer);
    if (d.long) return;
    if (!d.moved) {
            setDrag(null);
      sfx("tap");
      // Erster Klick zeigt die Karte komplett, zweiter legt sie zurück
      setPicked(picked === d.index ? null : d.index);
      setHint(null);
      return;
    }
    if (!myTurn) {
      setDrag(null);
      return;
    }
    const drop = readDrop(e.clientX, e.clientY);
    setDrag(null);
    setPicked(null);
    const err = canPlay(s, ME, d.index);
    if (err) {
      setHint(err);
      return;
    }
    const r = resolveDrop(d.index, drop);
    if (r.ok && r.aim) startAim(d.index);
    else if (r.ok) cast(d.index, r.target);
    else if (r.msg) setHint(r.msg);
  }
  function onCardCancel() {
    if (dragRef.current) clearTimeout(dragRef.current.timer);
    dragRef.current = null;
    setDrag(null);
  }

  const dragCard = drag ? cardOf(mine, mine.hand[drag.index]) : null;
  const dragErr = drag ? canPlay(s, ME, drag.index) : null;
  // Welche Ziele leuchten beim Ziehen oder Zielen
  const activeIdx = drag ? drag.index : aiming;
  const activeCard = activeIdx !== null && activeIdx !== undefined && mine.hand[activeIdx] ? cardOf(mine, mine.hand[activeIdx]) : null;
  // Beim Ziehen leuchtet nur das Spielfeld; erst bei der Zielwahl leuchten die Gegner
  const hlMine = (i: number) => !!drag && !dragErr && !!activeCard && activeCard.type === "kaempfer" && !mine.board[i];
  const hlFoeSlot = (i: number) => aiming !== null && !!theirs.board[i];
  const hlFoeHero = aiming !== null && !!activeCard && !figureOnly(activeCard);
  const fieldGlow = !!drag && !dragErr;
  const dragText = dragCard ? (needsTarget(dragCard) ? "Aufs Spielfeld ziehen, danach das Ziel antippen" : dragCard.type === "kaempfer" ? "Aufs Spielfeld ziehen, um ihn zu rufen" : "Aufs Spielfeld ziehen, um sie zu wirken") : "";

  const detailCard = detail ? cardOf(detail.who === ME ? mine : theirs, detail.id) : null;
  const detailErr = detail && detail.who === ME && detail.index !== undefined ? canPlay(s, ME, detail.index) : null;

  const rootCls = `bl ${spot ? `gd-${spot}` : ""}`;
  return (
    <div ref={rootRef} className={rootCls} style={{ backgroundImage: `url(${arenaArt(arena)})` }}>
      <div className="bl-dim" />
      <canvas ref={canvasRef} className="bl-fx" aria-hidden="true" />
      <div className="bl-vigil" aria-hidden="true" />
      <div className="bl-top">
        <HeroBar side={mine} who={ME} portrait="zeus" floats={floats} />
        <div className="bl-mid">
          <button type="button" className="btn back small" onClick={onExit}>
            <span className="btn-chev">‹</span> {guide ? "Abbrechen" : "Aufgeben"}
          </button>
          <SoundToggle />
          <span className="bl-turnno">Zug {Math.ceil(s.turn / 2)}</span>
        </div>
        <HeroBar
          side={theirs}
          who={FOE}
          portrait={foePortrait}
          floats={floats}
          hl={hlFoeHero}
          onClick={aiming !== null ? () => cast(aiming, { hero: true }) : undefined}
        />
      </div>

      <div ref={fieldRef} className={`bl-field ${fieldGlow ? "glow" : ""}`} data-drop="field" onClick={() => setPicked(null)}>
        <div className="bl-road" data-drop="mside" />
        {([ME, FOE] as Who[]).flatMap((who) =>
          Array.from({ length: SLOTS }, (_, i) => {
            const side = s.sides[who];
            const f = side.board[i];
            const mineLunge = !!lunge && lunge.who === who && lunge.slot === i;
            const mode = mineLunge ? lunge!.phase : "";
            const at = mineLunge && !lunge!.ranged ? lunge!.to : posOf(who, i);
            const hl = who === ME ? hlMine(i) : hlFoeSlot(i);
            const click =
              who === FOE
                ? aiming !== null && f
                  ? () => cast(aiming, { slot: i })
                  : f
                    ? () => setDetail({ id: f.card, who: FOE })
                    : undefined
                : f
                  ? () => setDetail({ id: f.card, who: ME })
                  : undefined;
            return <Token key={`${who}-${i}`} f={f} side={side} who={who} i={i} floats={floats} at={at} mode={mode} spawn={!!f && spawned.includes(f.uid)} gone={!!f && hidden.includes(f.uid)} hl={hl} onClick={click} />;
          }),
        )}
        {ghosts.map((g) => (
          <GhostTok key={g.id} g={g} />
        ))}
        {(aiming !== null || drag) && (
          <div className={`bl-banner ${aiming !== null ? "aim" : ""}`}>
            {aiming !== null ? (
              <>
                <b>Ziel wählen: tippe eine gegnerische Figur oder den Helden an</b>
                <button type="button" className="choice" onClick={() => setAiming(null)}>
                  Abbrechen
                </button>
              </>
            ) : (
              <b>{dragText}</b>
            )}
          </div>
        )}
        <div className="bl-center" aria-live="polite">
          {hint ? <b className="bl-hint">{hint}</b> : lines.length ? lines.map((l, k) => <span key={k}>{l}</span>) : <span>Zieh eine Karte aufs Spielfeld.</span>}
        </div>
        {step && !drag && aiming === null && (
          <div className="bl-coach" aria-live="polite">
            <Icon name="scroll" /> <span>{step.text}</span>
          </div>
        )}
        {castFx && (
          <div key={castFx.key} className={`bl-cast t-${castFx.c.type} ${castFx.who === ME ? "mine" : "foe"}`}>
            <div className="bl-cast-card gcard">
              <img className="bl-art" src={art(castFx.c.slug)} alt="" draggable={false} />
              <span className="bt-cost" title="Ambrosia">{castFx.c.cost}</span>
              <span className="bl-role"><Icon name={TYPE_ICON[castFx.c.type]} /></span>
              <span className="bl-cast-name">
                <b>{castFx.c.title || castFx.c.name}</b>
                <small>{castFx.c.name} · {TYPE_LABEL[castFx.c.type]}{castFx.c.level > 1 ? ` · ${stars(castFx.c.level)}` : ""}</small>
              </span>
              <span className="bl-cast-text">{describe(castFx.c)}</span>
            </div>
          </div>
        )}
      </div>

      <div className="bl-bottom">
        <div className="bl-charge" aria-hidden="true">
          {Array.from({ length: AMBROSIA_MAX }, (_, i) => (
            <i key={i} className={i < mine.ambrosia ? "on" : ""} />
          ))}
        </div>
        <div className="bl-amb" aria-label={`Ambrosia ${mine.ambrosia} von ${AMBROSIA_MAX}`}>
          <b>{mine.ambrosia}</b>
          <small>/ {AMBROSIA_MAX}</small>
          <small className="bl-cnt">
            Deck {mine.deck.length} · Hand {mine.hand.length}/{HAND_MAX}
          </small>
        </div>
        <div className={`bl-hand ${myTurn ? "open" : ""}`}>
          {mine.hand.map((id, i) => {
            const c = cardOf(mine, id);
            const ok = !canPlay(s, ME, i) && myTurn;
            return (
              <div
                key={`${id}-${i}`}
                className={`bl-card t-${c.type} ${c.foil ? "foil" : ""} ${ok ? "ok" : "off"} ${drag?.index === i ? "lifted" : ""} ${picked === i && !drag ? "picked" : ""} ${step?.pulse === c.type && ok ? "guide-pulse" : ""}`}
                onPointerDown={(e) => onCardDown(e, i)}
                onPointerMove={onCardMove}
                onPointerUp={onCardUp}
                onPointerCancel={onCardCancel}
                onContextMenu={(e) => e.preventDefault()}
                role="button"
                tabIndex={0}
                aria-label={`${c.name}, ${c.cost} Ambrosia`}
              >
                <img src={art(c.slug)} alt="" draggable={false} />
                <span className="bt-cost">{c.cost}</span>
                <span className="bl-roleb">{roleIcon(c)}</span>
                <span className="bl-cname">{c.name}</span>
                <span className="bl-clvl">Stufe {c.level}</span>
                <span className="bl-cstats">{c.type === "kaempfer" ? (c.role === "support" ? <><Icon name="heart" /> {c.hp}</> : <><Icon name="swords" /> {c.atk} <Icon name="heart" /> {c.hp}</>) : c.title}</span>
              </div>
            );
          })}
        </div>
        <button type="button" className={`primary bl-end ${step?.pulse === "end" ? "guide-pulse" : ""}`} onClick={() => void runTurnEnd(ME)} disabled={!myTurn}>
          {myTurn ? "Zug beenden" : s.phase === "over" ? "Vorbei" : busy ? "Kampf …" : "Gegner …"}
        </button>
      </div>

      {drag && dragCard &&
        createPortal(
          <div className={`bl-ghost t-${dragCard.type} ${dragErr ? "bad" : ""}`} style={{ left: drag.x, top: drag.y }}>
            <img src={art(dragCard.slug)} alt="" draggable={false} />
            <span>{dragCard.name}</span>
          </div>,
          document.body,
        )}

      {guide && intro >= 0 && (
        <div className="overlay guide-intro">
          <div className="panel bt-result">
            <h2>{GUIDE_INTRO[intro].title}</h2>
            <p>{GUIDE_INTRO[intro].text}</p>
            <button type="button" className="primary" onClick={() => setIntro(intro + 1 < GUIDE_INTRO.length ? intro + 1 : -1)}>
              {intro + 1 < GUIDE_INTRO.length ? "Weiter" : "Los geht's"}
            </button>
          </div>
        </div>
      )}

      {detail && detailCard && (
        <div className="overlay" onClick={() => setDetail(null)}>
          <div className="panel bt-detail" onClick={(e) => e.stopPropagation()}>
            <DetailCard id={detail.id} level={detailCard.level} foil={detailCard.foil} />
            {detail.who === ME && detail.index !== undefined && myTurn && (
              <button type="button" className="primary" onClick={() => (cardOf(mine, mine.hand[detail.index!]).type === "kaempfer" ? cast(detail.index!) : startAim(detail.index!))} disabled={!!detailErr}>
                {detailErr ?? (detailCard.type === "kaempfer" ? "Rufen" : "Ausspielen")}
              </button>
            )}
            <button type="button" className="choice" onClick={() => setDetail(null)}>
              Schließen
            </button>
          </div>
        </div>
      )}

      {s.phase === "over" && (
        <div className="overlay">
          <div className="panel bt-result">
            <h2>{s.winner === ME ? "Sieg!" : "Niederlage"}</h2>
            <p>{s.winner === ME ? `${foe.name} ist besiegt.` : `${foe.name} war stärker. Verbessere dein Deck und versuch es noch einmal.`}</p>
            <button type="button" className="primary" onClick={() => onFinish(s.winner === ME)}>
              Weiter
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function DetailCard({ id, level, foil = false }: { id: string; level: number; foil?: boolean }) {
  const c = resolve(id, level, foil);
  return (
    <div className={`bt-big t-${c.type} ${foil ? "foil" : ""}`}>
      <span className="foil-frame"><img src={art(c.slug)} alt="" /></span>
      <h3>
        {c.name} {level > 1 ? <i>{stars(level)}</i> : null} {foil ? <b className="foil-tag">✦ Foliert</b> : null}
      </h3>
      <p className="muted">
        {c.role ? <><Icon name={ROLE_LABEL[c.role].icon} /> {ROLE_LABEL[c.role].name}</> : <><Icon name={TYPE_ICON[c.type]} /> {TYPE_LABEL[c.type]}</>} · {c.cost} Ambrosia
        {c.type === "kaempfer" ? <> · {c.role === "support" ? null : <><Icon name="swords" /> {c.atk} </>}<Icon name="heart" /> {c.hp}</> : ""}
      </p>
      <p>{describe(c)}</p>
    </div>
  );
}

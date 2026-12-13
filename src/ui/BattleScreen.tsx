import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { aiPlan } from "../battle/ai";
import { ROLE_LABEL, TRAIT_LABEL, TYPE_ICON, TYPE_LABEL, describe, needsTarget, resolve, type Resolved } from "../battle/cards";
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
  type Target,
  type Who,
} from "../battle/engine";
import { SoundToggle } from "./SoundToggle";
import { play as sfx } from "./sound";

const ME: Who = 0;
const FOE: Who = 1;
const art = (slug: string) => `${import.meta.env.BASE_URL}cards/${slug}.webp`;
const arenaArt = (id: string) => `${import.meta.env.BASE_URL}arenas/${id}.webp`;
const stars = (n: number) => "★".repeat(n);
const roleIcon = (c: Resolved) => (c.role ? ROLE_LABEL[c.role].icon : TYPE_ICON[c.type]);

interface Float {
  id: number;
  who: Who;
  slot: number | "hero";
  text: string;
  kind: "dmg" | "heal" | "dead";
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
const POS_X = [14, 28, 14];
const POS_Y = [19, 50, 81];
const posOf = (who: Who, slot: number) => ({ x: who === ME ? POS_X[slot] : 100 - POS_X[slot], y: POS_Y[slot] });

function Token({
  f,
  side,
  who,
  i,
  floats,
  at,
  walking,
  hl,
  onClick,
}: {
  f: Figure | null;
  side: Side;
  who: Who;
  i: number;
  floats: Float[];
  at: { x: number; y: number };
  walking: boolean;
  hl: boolean;
  onClick?: () => void;
}) {
  const mine = who === ME;
  const mine_f = floats.filter((x) => x.who === who && x.slot === i);
  const hit = mine_f.some((x) => x.kind === "dmg");
  const c = f ? cardOf(side, f.card) : null;
  const pct = f ? Math.max(0, Math.round((f.hp / f.maxHp) * 100)) : 0;
  return (
    <div
      className={`bl-tok ${f ? "fig" : "empty"} ${mine ? "mine" : "foe"} ${hl ? "hl" : ""} ${walking ? "walking" : ""} ${hit ? "hit" : ""} ${f && !f.ready ? "sleepy" : ""}`}
      style={{ left: `${at.x}%`, top: `${at.y}%` }}
      data-drop={mine ? "mslot" : "fslot"}
      data-i={i}
      onClick={onClick}
    >
      {f && c ? (
        <>
          <div className="bl-flag">
            <i className="lv">{c.level}</i>
            <span className="bl-mini">
              <span style={{ width: `${pct}%` }} />
            </span>
            <b className="n">{f.hp}</b>
          </div>
          <div className="bl-pawn">
            <img src={art(c.slug)} alt="" draggable={false} />
            <span className="bl-role">{roleIcon(c)}</span>
            {f.role !== "support" && <span className="bl-atkb">{f.atk}</span>}
          </div>
          <div className="bl-status">
            {f.traits.slice(0, 2).map((t) => (
              <span key={t} title={TRAIT_LABEL[t].name}>
                {TRAIT_LABEL[t].icon}
              </span>
            ))}
            {f.stunned && <span>💫</span>}
            {f.poison && <span>☠️</span>}
            {!f.ready && <span>💤</span>}
          </div>
        </>
      ) : (
        <div className="bl-spot" />
      )}
      {mine_f.map((x) => (
        <span key={x.id} className={`bl-float ${x.kind}`}>
          {x.text}
        </span>
      ))}
    </div>
  );
}

function HeroBar({ side, who, portrait, floats, hl, onClick }: { side: Side; who: Who; portrait: string; floats: Float[]; hl?: boolean; onClick?: () => void }) {
  const pct = Math.max(0, Math.round((side.hp / side.maxHp) * 100));
  const mine_f = floats.filter((x) => x.who === who && x.slot === "hero");
  return (
    <div className={`bl-hero ${who === ME ? "mine" : "foe"} ${hl ? "hl" : ""} ${mine_f.some((x) => x.kind === "dmg") ? "hit" : ""}`} data-drop={who === FOE ? "fhero" : undefined} onClick={onClick}>
      <img className="bl-face" src={art(portrait)} alt="" draggable={false} />
      <div className="bl-hero-col">
        <span className="bl-hpbar" aria-label={`Leben ${side.hp} von ${side.maxHp}`}>
          <span style={{ width: `${pct}%` }} />
          <b>
            {Math.max(0, side.hp)}
            {side.shield > 0 ? `  🛡 ${side.shield}` : ""}
            {side.poison ? "  ☠️" : ""}
          </b>
        </span>
        <span className="bl-hero-name">{side.name}</span>
      </div>
      {mine_f.map((x) => (
        <span key={x.id} className={`bl-float ${x.kind}`}>
          {x.text}
        </span>
      ))}
    </div>
  );
}

export function BattleScreen({
  me,
  foe,
  foeSkill,
  seed,
  arena = "troja",
  foePortrait = "ares",
  onFinish,
  onExit,
}: {
  me: { name: string; deck: DeckEntry[] };
  foe: { name: string; deck: DeckEntry[]; hp: number };
  foeSkill: number;
  seed: number;
  arena?: string;
  foePortrait?: string;
  onFinish: (won: boolean) => void;
  onExit: () => void;
}) {
  const [s, setS] = useState<BattleState>(() => newBattle(seed, { name: me.name, deck: me.deck }, { name: foe.name, deck: foe.deck, hp: foe.hp }));
  const sRef = useRef(s);
  sRef.current = s;
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ id: string; who: Who; index?: number } | null>(null);
  const [aiming, setAiming] = useState<number | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const [lunge, setLunge] = useState<{ who: Who; slot: number; to: { x: number; y: number }; ranged: boolean; shot: boolean } | null>(null);
  const [floats, setFloats] = useState<Float[]>([]);
  const [drag, setDrag] = useState<{ index: number; x: number; y: number; over: Drop } | null>(null);
  const [forceRot, setForceRot] = useState(false);
  const landscape = useLandscape();
  const alive = useRef(true);
  const logLen = useRef(0);
  const floatId = useRef(1);
  const prev = useRef<{ hp: [number, number]; figs: Map<number, { who: Who; slot: number; hp: number; name: string }> } | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const mine = s.sides[ME];
  const theirs = s.sides[FOE];
  const myTurn = s.active === ME && s.phase === "play" && !busy;

  // Schadenszahlen aus dem Vergleich mit dem letzten Stand
  useEffect(() => {
    const figs = new Map<number, { who: Who; slot: number; hp: number; name: string }>();
    ([ME, FOE] as Who[]).forEach((w) => s.sides[w].board.forEach((f, i) => f && figs.set(f.uid, { who: w, slot: i, hp: f.hp, name: cardOf(s.sides[w], f.card).name })));
    const now = { hp: [s.sides[0].hp, s.sides[1].hp] as [number, number], figs };
    const old = prev.current;
    prev.current = now;
    if (!old) return;
    const add: Float[] = [];
    ([ME, FOE] as Who[]).forEach((w) => {
      const d = now.hp[w] - old.hp[w];
      if (d !== 0) add.push({ id: floatId.current++, who: w, slot: "hero", text: d < 0 ? `${d}` : `+${d}`, kind: d < 0 ? "dmg" : "heal" });
    });
    old.figs.forEach((o, uid) => {
      const n = now.figs.get(uid);
      if (!n) add.push({ id: floatId.current++, who: o.who, slot: o.slot, text: "💥", kind: "dead" });
      else if (n.hp !== o.hp) add.push({ id: floatId.current++, who: n.who, slot: n.slot, text: n.hp < o.hp ? `${n.hp - o.hp}` : `+${n.hp - o.hp}`, kind: n.hp < o.hp ? "dmg" : "heal" });
    });
    if (add.length) {
      setFloats((f) => [...f, ...add]);
      if (add.some((a) => a.kind !== "heal")) sfx("lose");
      const ids = add.map((a) => a.id);
      setTimeout(() => setFloats((f) => f.filter((x) => !ids.includes(x.id))), 1100);
    }
  }, [s]);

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
  const runTurnEnd = useCallback(async (who: Who) => {
    setBusy(true);
    setAiming(null);
    let cur = sRef.current;
    for (const i of attackers(cur, who)) {
      if (!alive.current || cur.phase !== "play") break;
      if (!cur.sides[who].board[i]) continue;
      const f = cur.sides[who].board[i]!;
      const t = targetFor(cur, who, i);
      const ranged = f.role === "fern";
      const foeSide = ((1 - who) as Who);
      let to = t && "slot" in t ? posOf(foeSide, t.slot) : { x: who === ME ? 88 : 12, y: posOf(who, i).y };
      if (!ranged) to = { x: to.x + (who === ME ? -12 : 12), y: to.y };
      setLunge({ who, slot: i, to, ranged, shot: false });
      if (ranged) {
        await wait(120);
        setLunge((l) => (l ? { ...l, shot: true } : l));
        await wait(380);
      } else {
        await wait(480);
      }
      cur = attackStep(cur, who, i);
      setS(cur);
      await wait(520);
      setLunge(null);
      await wait(260);
    }
    setLunge(null);
    if (alive.current && cur.phase === "play") {
      cur = finishTurn(cur, who);
      setS(cur);
    }
    if (alive.current) setBusy(false);
  }, []);

  // Gegner am Zug
  useEffect(() => {
    if (s.phase !== "play" || s.active !== FOE || busy) return;
    const id = setTimeout(() => {
      const cur = sRef.current;
      if (cur.phase !== "play" || cur.active !== FOE) return;
      const plan = aiPlan(cur, FOE, foeSkill, Math.random);
      if (!plan) {
        void runTurnEnd(FOE);
        return;
      }
      const card = cur.sides[FOE].hand[plan.index];
      sfx("card");
      setDetail(null);
      setHint(`${foe.name} spielt ${cardOf(cur.sides[FOE], card).name}.`);
      setS(playCard(cur, FOE, plan.index, plan.target));
    }, 900);
    return () => clearTimeout(id);
  }, [s, busy, foeSkill, runTurnEnd, foe.name]);

  function cast(index: number, target?: Target) {
    try {
      const card = mine.hand[index];
      const c = cardOf(mine, card);
      const next = playCard(s, ME, index, target);
      sfx(c.type === "kaempfer" ? "card" : c.type === "verteidigung" ? "coin" : "win");
      setS(next);
      setHint(null);
    } catch (e) {
      setHint((e as Error).message);
    }
    setAiming(null);
    setDetail(null);
  }

  /** Karte ohne Ziehen ausspielen (Tippen): bei Zielkarten Zielwahl starten. */
  function playByTap(index: number) {
    const err = canPlay(s, ME, index);
    if (err) {
      setHint(err);
      return;
    }
    const c = cardOf(mine, mine.hand[index]);
    if (needsTarget(c)) {
      const stunOnly = (c.effects ?? []).every((e) => e.kind === "stun");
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
      setAiming(index);
      return;
    }
    cast(index);
  }

  /** Ist das Ziel unter dem Finger für diese Karte gültig, und welches Ziel ergibt sich? */
  function resolveDrop(index: number, drop: Drop): { ok: boolean; target?: Target; msg?: string } {
    const c = cardOf(mine, mine.hand[index]);
    if (!drop) return { ok: false };
    if (c.type === "kaempfer") {
      if (drop.kind === "mslot") return mine.board[drop.i] ? { ok: false, msg: "Dieser Platz ist besetzt." } : { ok: true, target: { slot: drop.i } };
      if (drop.kind === "mside" || drop.kind === "field") return { ok: true };
      return { ok: false, msg: "Zieh deinen Kämpfer auf dein Spielfeld." };
    }
    if (needsTarget(c)) {
      const stunOnly = (c.effects ?? []).every((e) => e.kind === "stun");
      if (drop.kind === "fslot") return theirs.board[drop.i] ? { ok: true, target: { slot: drop.i } } : { ok: false, msg: "Dort steht keine Figur." };
      if (drop.kind === "fhero") return stunOnly ? { ok: false, msg: "Betäuben wirkt nur auf Figuren." } : { ok: true, target: { hero: true } };
      return { ok: false, msg: "Zieh die Karte auf ein gegnerisches Ziel." };
    }
    return drop.kind ? { ok: true } : { ok: false };
  }

  // Ziehen per Zeiger (Maus und Finger)
  const dragRef = useRef<{ index: number; sx: number; sy: number; moved: boolean; pid: number } | null>(null);
  function onCardDown(e: React.PointerEvent, index: number) {
    if (!myTurn) {
      setDetail({ id: mine.hand[index], who: ME, index });
      return;
    }
    dragRef.current = { index, sx: e.clientX, sy: e.clientY, moved: false, pid: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onCardMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 10) return;
    d.moved = true;
    setDrag({ index: d.index, x: e.clientX, y: e.clientY, over: readDrop(e.clientX, e.clientY) });
  }
  function onCardUp(e: React.PointerEvent) {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    if (!d.moved) {
      setDrag(null);
      sfx("tap");
      setDetail({ id: mine.hand[d.index], who: ME, index: d.index });
      return;
    }
    const drop = readDrop(e.clientX, e.clientY);
    setDrag(null);
    const err = canPlay(s, ME, d.index);
    if (err) {
      setHint(err);
      return;
    }
    const r = resolveDrop(d.index, drop);
    if (r.ok) cast(d.index, r.target);
    else if (r.msg) setHint(r.msg);
  }
  function onCardCancel() {
    dragRef.current = null;
    setDrag(null);
  }

  const dragCard = drag ? cardOf(mine, mine.hand[drag.index]) : null;
  const dragErr = drag ? canPlay(s, ME, drag.index) : null;
  // Welche Ziele leuchten beim Ziehen oder Zielen
  const activeIdx = drag ? drag.index : aiming;
  const activeCard = activeIdx !== null && activeIdx !== undefined && mine.hand[activeIdx] ? cardOf(mine, mine.hand[activeIdx]) : null;
  const hlMine = (i: number) => !!activeCard && !dragErr && activeCard.type === "kaempfer" && !mine.board[i];
  const hlFoeSlot = (i: number) => !!activeCard && !dragErr && needsTarget(activeCard) && !!theirs.board[i];
  const hlFoeHero = !!activeCard && !dragErr && needsTarget(activeCard) && !(activeCard.effects ?? []).every((e) => e.kind === "stun");
  const fieldGlow = !!activeCard && !dragErr && !needsTarget(activeCard) && activeCard.type !== "kaempfer";

  const detailCard = detail ? resolve(detail.id, (detail.who === ME ? mine : theirs).levels[detail.id] ?? 1) : null;
  const detailErr = detail && detail.who === ME && detail.index !== undefined ? canPlay(s, ME, detail.index) : null;

  const rootCls = `bl ${!landscape && forceRot ? "rot" : ""}`;
  return (
    <div className={rootCls} style={{ backgroundImage: `url(${arenaArt(arena)})` }}>
      <div className="bl-dim" />
      {!landscape && !forceRot && (
        <div className="bl-turn">
          <div className="bl-phone">📱</div>
          <h3>Bitte dreh dein Handy</h3>
          <p>Die Götterschlacht wird im Querformat gespielt.</p>
          <button type="button" className="choice" onClick={() => setForceRot(true)}>
            Trotzdem hochkant spielen
          </button>
          <button type="button" className="link" onClick={onExit}>
            ← Zurück
          </button>
        </div>
      )}

      <div className="bl-top">
        <HeroBar side={mine} who={ME} portrait="zeus" floats={floats} />
        <div className="bl-mid">
          <button type="button" className="link" onClick={onExit}>
            ← Aufgeben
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

      <div className={`bl-field ${fieldGlow ? "glow" : ""}`} data-drop="field">
        <div className="bl-road" data-drop="mside" />
        {([ME, FOE] as Who[]).flatMap((who) =>
          Array.from({ length: SLOTS }, (_, i) => {
            const side = s.sides[who];
            const f = side.board[i];
            const walking = !!lunge && !lunge.ranged && lunge.who === who && lunge.slot === i;
            const at = walking ? lunge!.to : posOf(who, i);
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
            return <Token key={`${who}-${i}`} f={f} side={side} who={who} i={i} floats={floats} at={at} walking={walking} hl={hl} onClick={click} />;
          }),
        )}
        {lunge?.ranged && <Shot from={posOf(lunge.who, lunge.slot)} to={lunge.to} go={lunge.shot} />}
        <div className="bl-center" aria-live="polite">
          {aiming !== null ? (
            <>
              <b className="bl-hint">Wähle ein Ziel.</b>
              <button type="button" className="choice" onClick={() => setAiming(null)}>
                Abbrechen
              </button>
            </>
          ) : hint ? (
            <b className="bl-hint">{hint}</b>
          ) : lines.length ? (
            lines.map((l, k) => <span key={k}>{l}</span>)
          ) : (
            <span>Zieh eine Karte aufs Spielfeld.</span>
          )}
        </div>
      </div>

      <div className="bl-bottom">
        <div className="bl-amb" aria-label={`Ambrosia ${mine.ambrosia} von ${AMBROSIA_MAX}`}>
          <div className="bl-amb-n">
            <b>{mine.ambrosia}</b>
            <small>MAX {AMBROSIA_MAX}</small>
          </div>
          <small className="bl-cnt">
            Deck {mine.deck.length} · Hand {mine.hand.length}/{HAND_MAX}
          </small>
        </div>
        <div className="bl-hand">
          {mine.hand.map((id, i) => {
            const c = cardOf(mine, id);
            const ok = !canPlay(s, ME, i) && myTurn;
            return (
              <div
                key={`${id}-${i}`}
                className={`bl-card t-${c.type} ${ok ? "ok" : "off"} ${drag?.index === i ? "lifted" : ""}`}
                onPointerDown={(e) => onCardDown(e, i)}
                onPointerMove={onCardMove}
                onPointerUp={onCardUp}
                onPointerCancel={onCardCancel}
                role="button"
                tabIndex={0}
                aria-label={`${c.name}, ${c.cost} Ambrosia`}
              >
                <img src={art(c.slug)} alt="" draggable={false} />
                <span className="bt-cost">{c.cost}</span>
                <span className="bl-roleb">{roleIcon(c)}</span>
                <span className="bl-cname">{c.name}</span>
                <span className="bl-clvl">Stufe {c.level}</span>
                <span className="bl-cstats">{c.type === "kaempfer" ? (c.role === "support" ? `❤ ${c.hp}` : `⚔ ${c.atk}  ❤ ${c.hp}`) : c.title}</span>
              </div>
            );
          })}
        </div>
        <button type="button" className="primary bl-end" onClick={() => void runTurnEnd(ME)} disabled={!myTurn}>
          {myTurn ? "Zug beenden" : s.phase === "over" ? "Vorbei" : busy ? "Kampf …" : "Gegner …"}
        </button>
        <div className="bl-charge" aria-hidden="true">
          {Array.from({ length: AMBROSIA_MAX }, (_, i) => (
            <i key={i} className={i < mine.ambrosia ? "on" : ""} />
          ))}
        </div>
      </div>

      {drag && dragCard &&
        createPortal(
          <div className={`bl-ghost t-${dragCard.type} ${dragErr ? "bad" : ""}`} style={{ left: drag.x, top: drag.y }}>
            <img src={art(dragCard.slug)} alt="" draggable={false} />
            <span>{dragCard.name}</span>
          </div>,
          document.body,
        )}

      {detail && detailCard && (
        <div className="overlay" onClick={() => setDetail(null)}>
          <div className="panel bt-detail" onClick={(e) => e.stopPropagation()}>
            <DetailCard id={detail.id} level={detailCard.level} />
            {detail.who === ME && detail.index !== undefined && myTurn && (
              <button type="button" className="primary" onClick={() => playByTap(detail.index!)} disabled={!!detailErr}>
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

/** Geschoss eines Fernkämpfers, fliegt von der Figur zum Ziel. */
function Shot({ from, to, go }: { from: { x: number; y: number }; to: { x: number; y: number }; go: boolean }) {
  const p = go ? to : from;
  return <span className={`bl-shot ${go ? "go" : ""}`} style={{ left: `${p.x}%`, top: `${p.y}%` }} />;
}

export function DetailCard({ id, level }: { id: string; level: number }) {
  const c = resolve(id, level);
  return (
    <div className={`bt-big t-${c.type}`}>
      <img src={art(c.slug)} alt="" />
      <h3>
        {c.name} {level > 1 ? <i>{stars(level)}</i> : null}
      </h3>
      <p className="muted">
        {c.role ? `${ROLE_LABEL[c.role].icon} ${ROLE_LABEL[c.role].name}` : `${TYPE_ICON[c.type]} ${TYPE_LABEL[c.type]}`} · {c.cost} Ambrosia
        {c.type === "kaempfer" ? ` · ${c.role === "support" ? "" : `⚔ ${c.atk} `}❤ ${c.hp}` : ""}
      </p>
      <p>{describe(c)}</p>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { BCARDS, MAX_LEVEL, TYPE_ICON, TYPE_LABEL } from "../battle/cards";
import { CHAPTERS, deckOf, type Opponent } from "../battle/chapters";
import { applyTrial, chapterDone, trialOfChapter, type Trial } from "../battle/trials";
import type { SideBonus } from "../battle/engine";
import {
  DECK_SIZE,
  PACK_PRICE,
  buyPack,
  deckEntries,
  deckReady,
  finishLehrkampf,
  levelUp,
  levelUpInfo,
  loadProfile,
  loseBattle,
  replaceInDeck,
  newProfile,
  saveProfile,
  toggleDeck,
  unlocked,
  winBattle,
  type PackCard,
  type Profile,
  type Reward,
} from "../battle/profile";
import { describe, resolve } from "../battle/cards";
import { LEHRKAMPF_DRACHMEN, LEHRLING, newGuidedBattle } from "../battle/lehrkampf";
import { getCard } from "../engine/cards";
import { randomSeed } from "../engine/rng";
import { BattleScreen, DetailCard } from "./BattleScreen";
import { SoundToggle } from "./SoundToggle";
import { play as sfx } from "./sound";
import { Icon } from "./Icon";

type Tab = "kaempfe" | "sammlung" | "truhe";
const art = (slug: string) => `${import.meta.env.BASE_URL}cards/${slug}.webp`;
const stars = (n: number) => "★".repeat(n);

function Tile({ p, id, onClick, onToggle, onDown }: { p: Profile; id: string; onClick: () => void; onToggle: () => void; onDown: (e: React.PointerEvent) => void }) {
  const o = p.collection[id];
  const c = resolve(id, o?.level ?? 1, !!o?.foil);
  const inDeck = p.deck.includes(id);
  return (
    <div className="bt-wrap" data-card={id}>
    <button type="button" className={`bt-tile t-${c.type} ${o ? "" : "locked"} ${inDeck ? "indeck" : ""} ${c.foil ? "foil" : ""}`} onClick={onClick} onPointerDown={o ? onDown : undefined}>
      <img src={art(c.slug)} alt="" />
      <span className="bt-cost">{c.cost}</span>
      <span className="bt-type"><Icon name={TYPE_ICON[c.type]} /></span>
      {o && o.level > 0 && <span className="bt-lv">{stars(o.level)}</span>}
      {o && o.dupes > 0 && <span className="bt-dupes">×{o.dupes + 1}</span>}
      <span className="bt-cname">{o ? c.name : "?"}</span>
    </button>
    {o && (
      <button type="button" className={`bt-toggle ${inDeck ? "on" : ""}`} aria-label={inDeck ? `${c.name} aus dem Deck nehmen` : `${c.name} ins Deck legen`} onClick={onToggle}>
        {inDeck ? "✓" : "+"}
      </button>
    )}
    </div>
  );
}

/** Deck-Funktionen (reine Logik, ohne Fehler bei vollem Deck). */
function addToDeck(p: Profile, id: string): Profile {
  return p.deck.includes(id) ? p : toggleDeck(p, id);
}
function removeFromDeck(p: Profile, id: string): Profile {
  return p.deck.includes(id) ? toggleDeck(p, id) : p;
}

interface Drag {
  id: string;
  from: "deck" | "coll" | "detail";
  x: number;
  y: number;
}

function DeckSlot({ p, id, index, selected, onTap, onDown }: { p: Profile; id?: string; index: number; selected: boolean; onTap: (id: string) => void; onDown: (e: React.PointerEvent, id: string, from: "deck") => void }) {
  if (!id) return <div className="dk-slot empty" aria-label={`Freier Platz ${index + 1}`}>{index + 1}</div>;
  const c = resolve(id, p.collection[id]?.level ?? 1, !!p.collection[id]?.foil);
  return (
    <button
      type="button"
      className={`dk-slot t-${c.type} ${c.foil ? "foil" : ""}`}
      data-card={id}
      aria-label={`${c.name} im Detail ansehen`}
      onPointerDown={(e) => onDown(e, id, "deck")}
      onClick={() => onTap(id)}
    >
      <img src={art(c.slug)} alt="" draggable={false} />
      <span className="bt-cost">{c.cost}</span>
      <span className="dk-name">{c.name}</span>
    </button>
  );
}

export function SchlachtHub({ onExit }: { onExit: () => void }) {
  const [p, setP] = useState<Profile>(() => loadProfile() ?? { ...newProfile(randomSeed()), drachmen: 70 });
  const [tab, setTab] = useState<Tab>("kaempfe");
  const [fight, setFight] = useState<{ o: Opponent; seed: number; guided?: boolean; trial?: { rule: Trial; bonus: SideBonus } } | null>(null);
  /** Kapitel, dessen Gegner gerade als Götterprüfung angezeigt werden. */
  const [trialChapter, setTrialChapter] = useState<string | null>(null);
  const [lehrNote, setLehrNote] = useState<string | null>(null);
  const [result, setResult] = useState<{ won: boolean; reward?: Reward } | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [pack, setPack] = useState<PackCard[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  /** Im Deck angetippte Karte: wird unter dem Deck im Detail gezeigt und kann ersetzt werden. */
  const [sel, setSel] = useState<string | null>(null);
  const selRef = useRef<string | null>(null);
  selRef.current = sel;

  const update = useCallback((next: Profile) => {
    setP(next);
    saveProfile(next);
  }, []);

  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const pRef = useRef(p);
  pRef.current = p;
  const suppressClick = useRef(false);

  // Ziehen per Zeigerereignis: Auf Touchgeräten startet es erst nach kurzem Halten,
  // damit normales Wischen weiter scrollt. Mit der Maus startet es nach wenigen Pixeln.
  const startDrag = useCallback((e: React.PointerEvent, id: string, from: "deck" | "coll" | "detail") => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const sx = e.clientX;
    const sy = e.clientY;
    const touch = e.pointerType !== "mouse";
    let started = false;
    let timer: number | undefined;
    const begin = (x: number, y: number) => {
      started = true;
      const d = { id, from, x, y };
      dragRef.current = d;
      setDrag(d);
      navigator.vibrate?.(10);
    };
    if (touch) timer = window.setTimeout(() => begin(sx, sy), 260);
    const move = (ev: PointerEvent) => {
      if (!started) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > (touch ? 10 : 5)) {
          if (touch) cleanup();
          else begin(ev.clientX, ev.clientY);
        }
        return;
      }
      const d = { id, from, x: ev.clientX, y: ev.clientY };
      dragRef.current = d;
      setDrag(d);
    };
    const end = (ev: PointerEvent) => {
      const was = started;
      cleanup();
      if (!was || ev.type === "pointercancel") return;
      suppressClick.current = true;
      window.setTimeout(() => (suppressClick.current = false), 50);
      const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest("[data-drop]");
      const zone = target?.getAttribute("data-drop");
      const cur = pRef.current;
      try {
        if (zone === "deck" && from === "coll") {
          if (cur.deck.includes(id)) setMsg("Diese Karte ist schon im Deck.");
          else {
            setMsg(null);
            const next = addToDeck(cur, id);
            setP(next);
            saveProfile(next);
            sfx("coin");
          }
        } else if (zone === "replace" && from === "coll" && selRef.current) {
          setMsg(null);
          const next = replaceInDeck(cur, selRef.current, id);
          setP(next);
          saveProfile(next);
          setSel(id);
          sfx("foil");
        } else if (from === "detail" && zone !== "replace") {
          // Aus der Detailansicht herausgezogen: Karte fliegt aus dem Deck
          setMsg(null);
          const next = removeFromDeck(cur, id);
          setP(next);
          saveProfile(next);
          setSel(null);
          sfx("tap");
        } else if (zone === "coll" && from === "deck") {
          setMsg(null);
          const next = removeFromDeck(cur, id);
          setP(next);
          saveProfile(next);
        }
      } catch (err) {
        setMsg((err as Error).message);
      }
    };
    function cleanup() {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      dragRef.current = null;
      setDrag(null);
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }, []);

  // Beim Ziehen darf die Seite nicht scrollen (iOS braucht dafür einen nicht-passiven Listener).
  useEffect(() => {
    const block = (e: TouchEvent) => {
      if (dragRef.current) e.preventDefault();
    };
    document.addEventListener("touchmove", block, { passive: false });
    return () => document.removeEventListener("touchmove", block);
  }, []);

  function tapDeck(id: string) {
    if (suppressClick.current) return;
    setMsg(null);
    setSel((cur) => (cur === id ? null : id));
  }
  function tapToggle(id: string) {
    if (suppressClick.current) return;
    const r = attempt(() => toggleDeck(p, id));
    if (r) update(r);
  }

  function attempt<T>(fn: () => T): T | undefined {
    try {
      setMsg(null);
      return fn();
    } catch (e) {
      setMsg((e as Error).message);
      return undefined;
    }
  }

  if (fight?.guided) {
    return (
      <BattleScreen
        key={fight.seed}
        guide
        me={{ name: "Du", deck: [] }}
        foe={{ name: LEHRLING.name, deck: [], hp: LEHRLING.hp }}
        foeSkill={LEHRLING.skill}
        seed={fight.seed}
        arena={LEHRLING.arena}
        foePortrait={LEHRLING.portrait}
        initial={newGuidedBattle(fight.seed)}
        onExit={() => setFight(null)}
        onFinish={(won) => {
          setFight(null);
          if (won) {
            update(finishLehrkampf(p, true, LEHRKAMPF_DRACHMEN));
            setLehrNote(p.lehrkampf ? "Lehrkampf gewonnen." : `Lehrkampf gewonnen! +${LEHRKAMPF_DRACHMEN} Drachmen. Jetzt wartet der erste echte Gegner.`);
          } else {
            setLehrNote("Das war knapp. Probier den Lehrkampf einfach noch einmal.");
          }
        }}
      />
    );
  }

  if (fight) {
    return (
      <BattleScreen
        key={fight.seed}
        me={{ name: "Du", deck: deckEntries(p) }}
        foe={{ name: fight.o.name, deck: deckOf(fight.o), hp: fight.o.hp }}
        foeSkill={fight.o.skill}
        foeSmart={!!fight.o.smart}
        foeBonus={fight.trial?.bonus}
        seed={fight.seed}
        arena={fight.o.arena}
        foePortrait={fight.o.portrait}
        onExit={() => setFight(null)}
        onFinish={(won) => {
          if (won) {
            const r = winBattle(p, fight.o, !!fight.trial);
            update(r.profile);
            setResult({ won: true, reward: r.reward });
          } else {
            update(loseBattle(p));
            setResult({ won: false });
          }
          setFight(null);
        }}
      />
    );
  }

  const owned = BCARDS.filter((c) => p.collection[c.id]).length;
  const detailOwned = detail ? p.collection[detail] : undefined;
  const info = detail ? levelUpInfo(p, detail) : null;

  return (
    <div className="hub">
      <aside className="hub-rail">
        <button type="button" className="btn back" onClick={onExit} aria-label="Zurück zum Titel">
          <span className="btn-chev">‹</span> Titel
        </button>
        <nav className="hub-tabs" aria-label="Bereiche">
          {(["kaempfe", "sammlung", "truhe"] as Tab[]).map((t) => (
            <button key={t} type="button" className={tab === t ? "rail-tab active" : "rail-tab"} onClick={() => setTab(t)}>
              <Icon name={t === "kaempfe" ? "swords" : t === "sammlung" ? "cards" : "chest"} />
              <span>{t === "kaempfe" ? "Kämpfe" : t === "sammlung" ? "Sammlung" : "Truhe"}</span>
              {t === "sammlung" && <small>{owned}/{BCARDS.length}</small>}
            </button>
          ))}
        </nav>
        <div className="hub-stats">
          <span className="stat-pill"><Icon name="coin" /> {p.drachmen}</span>
          <span className={deckReady(p) ? "stat-pill" : "stat-pill warn"}>
            <Icon name="cards" /> {p.deck.length}/{DECK_SIZE}
          </span>
          <SoundToggle />
        </div>
      </aside>

      <div className="hub-main">
      {msg && <p className="run-message">{msg}</p>}

      {result && (
        <section className="panel run-panel result">
          <h2>{result.won ? "Sieg!" : "Niederlage"}</h2>
          {result.won && result.reward ? (
            <>
              <p>
                +{result.reward.drachmen} <Icon name="coin" />{result.reward.first ? " und eine Belohnung für den ersten Sieg" : ""}.
              </p>
              {result.reward.cards.length > 0 && (
                <div className="bt-pack">
                  {result.reward.cards.map((c, i) => (
                    <div key={i} className={`bt-pack-card ${c.isNew ? "new" : ""} ${c.foil ? "foil" : ""}`}>
                      <span className="foil-frame"><img src={art(getCard(c.id).slug)} alt="" /></span>
                      <span>{getCard(c.id).name}</span>
                      <b>{c.foilNew ? "✦ FOLIERT" : c.isNew ? "NEU" : "Doppelt: ×" + ((p.collection[c.id]?.dupes ?? 0) + 1)}</b>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p>Diesmal hat es nicht gereicht (+8 <Icon name="coin" /> Trostpreis). Verbessere dein Deck in der Sammlung und versuch es noch einmal.</p>
          )}
          <button type="button" className="primary" onClick={() => setResult(null)}>
            Weiter
          </button>
        </section>
      )}

      {!result && tab === "kaempfe" && (
        <section className="hub-list">
          {lehrNote && <p className="run-message">{lehrNote}</p>}
          {!p.lehrkampf && !p.wins && !p.losses && (
            <article className="hub-opp lehr">
              <img src={art(LEHRLING.portrait)} alt="" />
              <div className="hub-opp-text">
                <strong>Lehrkampf für Neulinge</strong>
                <small>Ein kurzer Übungskampf mit Hinweisen Schritt für Schritt. Dauert etwa 3 Minuten.</small>
                <button type="button" className="linklike" onClick={() => { update(finishLehrkampf(p, false, 0)); setLehrNote(null); }}>
                  Überspringen
                </button>
              </div>
              <button type="button" className="primary" onClick={() => { sfx("scene"); setLehrNote(null); setFight({ o: LEHRLING, seed: randomSeed(), guided: true }); }}>
                Lernen
              </button>
            </article>
          )}
          {!deckReady(p) && <p className="run-message">Dein Deck braucht genau {DECK_SIZE} Karten. Stelle es in der Sammlung zusammen.</p>}
          {CHAPTERS.map((ch) => {
            const rule = trialOfChapter(ch.id);
            const done3 = chapterDone(p.cleared, ch.id);
            const inTrial = !!rule && done3 && trialChapter === ch.id;
            return (
              <div key={ch.id}>
                <h2 className="hub-chapter">{ch.name}</h2>
                {rule && done3 && (
                  <div className={inTrial ? "hub-trial on" : "hub-trial"}>
                    <div>
                      <strong>Götterprüfung: {rule.name}</strong>
                      <small>{rule.text} Jeder Gegner belohnt dich einmalig mit Drachmen und einer Truhe.</small>
                    </div>
                    <button type="button" className="primary" onClick={() => setTrialChapter(inTrial ? null : ch.id)}>
                      {inTrial ? "Aus" : "An"}
                    </button>
                  </div>
                )}
                {ch.opponents.map((raw) => {
                  const open = unlocked(p, raw.id);
                  const done = inTrial ? (p.trials ?? []).includes(raw.id) : p.cleared.includes(raw.id);
                  const t = inTrial && rule ? applyTrial(raw, rule) : null;
                  const o = t ? t.opponent : raw;
                  return (
                    <div key={o.id} className={`hub-opp ${open ? "" : "locked"}`}>
                      <img src={art(o.portrait)} alt="" />
                      <div className="hub-opp-text">
                        <strong>
                          {o.name} {done ? "✓" : ""}
                        </strong>
                        <small>{o.blurb}</small>
                        <small>
                          <Icon name="heart" /> {o.hp} · Karten Stufe {o.level} · {done ? <>Belohnung {Math.round(o.drachmen / 3)} <Icon name="coin" /></> : <>{o.drachmen} <Icon name="coin" /> + {inTrial ? 1 : o.packs} {(inTrial ? 1 : o.packs) === 1 ? "Truhe" : "Truhen"}</>}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="primary"
                        disabled={!open || !deckReady(p)}
                        onClick={() => {
                          sfx("scene");
                          setFight({ o, seed: randomSeed(), trial: t && rule ? { rule, bonus: t.bonus } : undefined });
                        }}
                      >
                        {open ? "Kämpfen" : <Icon name="lock" title="gesperrt" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })}
          {(p.lehrkampf || p.wins > 0 || p.losses > 0) && (
            <button type="button" className="linklike" onClick={() => { sfx("scene"); setLehrNote(null); setFight({ o: LEHRLING, seed: randomSeed(), guided: true }); }}>
              Lehrkampf wiederholen
            </button>
          )}
        </section>
      )}

      {!result && tab === "sammlung" && (
        <section className="coll">
          <div className="coll-left">
          <div className={`dk-strip ${drag?.from === "coll" ? "hot" : ""}`} data-drop="deck">
            <div className="dk-head">
              <b>Dein Deck</b>
              <span className={deckReady(p) ? "" : "warn"}>{p.deck.length}/{DECK_SIZE}</span>
            </div>
            <div className="dk-grid">
              {Array.from({ length: DECK_SIZE }, (_, i) => (
                <DeckSlot key={i} p={p} id={p.deck[i]} index={i} selected={p.deck[i] === sel} onTap={tapDeck} onDown={startDrag} />
              ))}
            </div>
          </div>
          <div className={`dk-detail ${drag?.from === "coll" && sel ? "hot" : ""} ${drag?.from === "detail" ? "leaving" : ""}`} data-drop="replace">
            {sel && p.deck.includes(sel) ? (
              (() => {
                const c = resolve(sel, p.collection[sel]?.level ?? 1);
                return (
                  <>
                    <img src={art(c.slug)} alt="" draggable={false} onPointerDown={(e) => startDrag(e, sel, "detail")} />
                    <div className="dk-detail-text" onPointerDown={(e) => startDrag(e, sel, "detail")}>
                      <b>{c.name} {(p.collection[sel]?.level ?? 1) > 1 ? <i>{stars(p.collection[sel]?.level ?? 1)}</i> : null}</b>
                      <small>
                        {TYPE_LABEL[c.type]} · {c.cost} <Icon name="drop" />
                        {c.type === "kaempfer" ? <> · {c.role === "support" ? null : <><Icon name="swords" /> {c.atk} </>}<Icon name="heart" /> {c.hp}</> : null}
                      </small>
                      <span>{describe(c)}</span>
                      <em className="dk-detail-hint">Karte herausziehen, um sie aus dem Deck zu nehmen</em>
                    </div>
                    {drag?.from === "coll" && <div className="dk-detail-drop">Hier ablegen zum Ersetzen</div>}
                  </>
                );
              })()
            ) : (
              <p className="muted">Tippe auf eine Karte im Deck, um sie hier zu sehen. Ziehe dann eine Karte von rechts hierher, um sie zu ersetzen.</p>
            )}
          </div>
          </div>
          <div className="coll-right">
          <p className="muted">
            Ziehe Karten ins Deck (Touch: kurz halten, dann ziehen), oder tippe auf + und Haken. Tippe auf eine Karte, um sie zu verbessern.
          </p>
          <div className={`bt-grid ${drag?.from === "deck" || drag?.from === "detail" ? "hot" : ""}`} data-drop="coll">
            {BCARDS.map((c) => (
              <Tile
                key={c.id}
                p={p}
                id={c.id}
                onClick={() => !suppressClick.current && p.collection[c.id] && setDetail(c.id)}
                onToggle={() => tapToggle(c.id)}
                onDown={(e) => startDrag(e, c.id, "coll")}
              />
            ))}
          </div>
          </div>
        </section>
      )}

      {!result && tab === "truhe" && (
        <section className="panel run-panel">
          <h2>Truhe der Götter</h2>
          <p>Enthält 3 zufällige Karten. Doppelte Karten helfen beim Aufleveln. Seltene Karten sind selten, legendäre noch seltener.</p>
          <button
            type="button"
            className="primary"
            disabled={p.drachmen < PACK_PRICE}
            onClick={() => {
              const r = attempt(() => buyPack(p));
              if (r) {
                update(r.profile);
                setPack(r.cards);
                sfx("foil");
              }
            }}
          >
            Truhe öffnen · {PACK_PRICE} <Icon name="coin" />
          </button>
          {pack && (
            <div className="bt-pack">
              {pack.map((c, i) => (
                <div key={i} className={`bt-pack-card ${c.isNew ? "new" : ""} ${c.foil ? "foil" : ""}`}>
                  <span className="foil-frame"><img src={art(getCard(c.id).slug)} alt="" /></span>
                  <span>{getCard(c.id).name}</span>
                  <b>{c.foilNew ? "✦ FOLIERT" : c.isNew ? "NEU" : "Doppelt"}</b>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      </div>

      {drag && (
        <div className="dk-ghost" style={{ transform: `translate(${drag.x}px, ${drag.y}px) translate(-50%, -60%)` }}>
          <img src={art(resolve(drag.id).slug)} alt="" />
        </div>
      )}

      {detail && detailOwned && info && (
        <div className="overlay" onClick={() => setDetail(null)}>
          <div className="panel bt-detail" onClick={(e) => e.stopPropagation()}>
            <DetailCard id={detail} level={detailOwned.level} foil={!!detailOwned.foil} />
            <p className="muted">
              {TYPE_LABEL[resolve(detail).type]} · Stufe {detailOwned.level}/{MAX_LEVEL} · Doppelte: {detailOwned.dupes}
            </p>
            {!info.max ? (
              <button
                type="button"
                className="primary"
                disabled={!info.can}
                onClick={() => {
                  const r = attempt(() => levelUp(p, detail));
                  if (r) {
                    update(r);
                    sfx("foil");
                  }
                }}
              >
                Aufleveln: {info.dupes}× doppelt + {info.cost} <Icon name="coin" />
              </button>
            ) : (
              <p className="run-message">Höchste Stufe erreicht.</p>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => {
                const r = attempt(() => toggleDeck(p, detail));
                if (r) update(r);
              }}
            >
              {p.deck.includes(detail) ? "Aus dem Deck nehmen" : "Ins Deck legen"}
            </button>
            <button type="button" className="btn" onClick={() => setDetail(null)}>
              Schließen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

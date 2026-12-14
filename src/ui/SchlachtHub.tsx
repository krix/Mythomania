import { useCallback, useState } from "react";
import { BCARDS, MAX_LEVEL, TYPE_ICON, TYPE_LABEL } from "../battle/cards";
import { CHAPTERS, deckOf, type Opponent } from "../battle/chapters";
import {
  DECK_SIZE,
  PACK_PRICE,
  buyPack,
  deckEntries,
  deckReady,
  levelUp,
  levelUpInfo,
  loadProfile,
  loseBattle,
  newProfile,
  saveProfile,
  toggleDeck,
  unlocked,
  winBattle,
  type PackCard,
  type Profile,
  type Reward,
} from "../battle/profile";
import { resolve } from "../battle/cards";
import { getCard } from "../engine/cards";
import { randomSeed } from "../engine/rng";
import { BattleScreen, DetailCard } from "./BattleScreen";
import { SoundToggle } from "./SoundToggle";
import { play as sfx } from "./sound";
import { Icon } from "./Icon";

type Tab = "kaempfe" | "sammlung" | "truhe";
const art = (slug: string) => `${import.meta.env.BASE_URL}cards/${slug}.webp`;
const stars = (n: number) => "★".repeat(n);

function Tile({ p, id, onClick }: { p: Profile; id: string; onClick: () => void }) {
  const o = p.collection[id];
  const c = resolve(id, o?.level ?? 1);
  const inDeck = p.deck.includes(id);
  return (
    <button type="button" className={`bt-tile t-${c.type} ${o ? "" : "locked"} ${inDeck ? "indeck" : ""}`} onClick={onClick}>
      <img src={art(c.slug)} alt="" />
      <span className="bt-cost">{c.cost}</span>
      <span className="bt-type"><Icon name={TYPE_ICON[c.type]} /></span>
      {o && o.level > 0 && <span className="bt-lv">{stars(o.level)}</span>}
      {o && o.dupes > 0 && <span className="bt-dupes">×{o.dupes + 1}</span>}
      {inDeck && <span className="bt-in">✓</span>}
      <span className="bt-cname">{o ? c.name : "?"}</span>
    </button>
  );
}

export function SchlachtHub({ onExit }: { onExit: () => void }) {
  const [p, setP] = useState<Profile>(() => loadProfile() ?? { ...newProfile(randomSeed()), drachmen: 70 });
  const [tab, setTab] = useState<Tab>("kaempfe");
  const [fight, setFight] = useState<{ o: Opponent; seed: number } | null>(null);
  const [result, setResult] = useState<{ won: boolean; reward?: Reward } | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [pack, setPack] = useState<PackCard[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const update = useCallback((next: Profile) => {
    setP(next);
    saveProfile(next);
  }, []);

  function attempt<T>(fn: () => T): T | undefined {
    try {
      setMsg(null);
      return fn();
    } catch (e) {
      setMsg((e as Error).message);
      return undefined;
    }
  }

  if (fight) {
    return (
      <BattleScreen
        key={fight.seed}
        me={{ name: "Du", deck: deckEntries(p) }}
        foe={{ name: fight.o.name, deck: deckOf(fight.o), hp: fight.o.hp }}
        foeSkill={fight.o.skill}
        seed={fight.seed}
        arena={fight.o.arena}
        foePortrait={fight.o.portrait}
        onExit={() => setFight(null)}
        onFinish={(won) => {
          if (won) {
            const r = winBattle(p, fight.o);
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
      <header className="hud hub-hud">
        <button type="button" className="link" onClick={onExit}>
          ← Menü
        </button>
        <SoundToggle />
        <span className="run-stat"><Icon name="coin" /> {p.drachmen}</span>
        <span className={deckReady(p) ? "run-stat" : "run-stat warn"}>
          Deck {p.deck.length}/{DECK_SIZE}
        </span>
      </header>

      <nav className="hub-tabs">
        {(["kaempfe", "sammlung", "truhe"] as Tab[]).map((t) => (
          <button key={t} type="button" className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
            {t === "kaempfe" ? <><Icon name="swords" /> Kämpfe</> : t === "sammlung" ? <><Icon name="cards" /> Sammlung {owned}/{BCARDS.length}</> : <><Icon name="chest" /> Truhe</>}
          </button>
        ))}
      </nav>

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
                    <div key={i} className={`bt-pack-card ${c.isNew ? "new" : ""}`}>
                      <img src={art(getCard(c.id).slug)} alt="" />
                      <span>{getCard(c.id).name}</span>
                      <b>{c.isNew ? "NEU" : "Doppelt: ×" + ((p.collection[c.id]?.dupes ?? 0) + 1)}</b>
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
          {!deckReady(p) && <p className="run-message">Dein Deck braucht genau {DECK_SIZE} Karten. Stelle es in der Sammlung zusammen.</p>}
          {CHAPTERS.map((ch) => (
            <div key={ch.id}>
              <h2 className="hub-chapter">{ch.name}</h2>
              {ch.opponents.map((o) => {
                const open = unlocked(p, o.id);
                const done = p.cleared.includes(o.id);
                return (
                  <div key={o.id} className={`hub-opp ${open ? "" : "locked"}`}>
                    <img src={art(o.portrait)} alt="" />
                    <div className="hub-opp-text">
                      <strong>
                        {o.name} {done ? "✓" : ""}
                      </strong>
                      <small>{o.blurb}</small>
                      <small>
                        <Icon name="heart" /> {o.hp} · Karten Stufe {o.level} · {done ? <>Belohnung {Math.round(o.drachmen / 3)} <Icon name="coin" /></> : <>{o.drachmen} <Icon name="coin" /> + {o.packs} {o.packs === 1 ? "Truhe" : "Truhen"}</>}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="primary"
                      disabled={!open || !deckReady(p)}
                      onClick={() => {
                        sfx("scene");
                        setFight({ o, seed: randomSeed() });
                      }}
                    >
                      {open ? "Kämpfen" : <Icon name="lock" title="gesperrt" />}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </section>
      )}

      {!result && tab === "sammlung" && (
        <section>
          <p className="muted">
            Tippe eine Karte an, um sie zu verbessern oder ins Deck zu legen. Doppelte Karten dienen zum Aufleveln.
          </p>
          <div className="bt-grid">
            {BCARDS.map((c) => (
              <Tile key={c.id} p={p} id={c.id} onClick={() => p.collection[c.id] && setDetail(c.id)} />
            ))}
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
                <div key={i} className={`bt-pack-card ${c.isNew ? "new" : ""}`}>
                  <img src={art(getCard(c.id).slug)} alt="" />
                  <span>{getCard(c.id).name}</span>
                  <b>{c.isNew ? "NEU" : "Doppelt"}</b>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {detail && detailOwned && info && (
        <div className="overlay" onClick={() => setDetail(null)}>
          <div className="panel bt-detail" onClick={(e) => e.stopPropagation()}>
            <DetailCard id={detail} level={detailOwned.level} />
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
              className="choice"
              onClick={() => {
                const r = attempt(() => toggleDeck(p, detail));
                if (r) update(r);
              }}
            >
              {p.deck.includes(detail) ? "Aus dem Deck nehmen" : "Ins Deck legen"}
            </button>
            <button type="button" className="link" onClick={() => setDetail(null)}>
              Schließen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

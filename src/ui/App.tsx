import { newChain, type ChainState } from "../chain/engine";
import { ChainScreen } from "./ChainScreen";
import { SchlachtHub } from "./SchlachtHub";
import { useEffect, useState } from "react";
import { CARDS } from "../engine/cards";
import { newGame } from "../engine/game";
import { randomSeed } from "../engine/rng";
import type { GameState } from "../engine/types";
import { STARTER_DECKS } from "../duel/data";
import { newDuel, type DuelState } from "../duel/engine";
import { CardsScreen } from "./CardsScreen";
import { DuelScreen } from "./DuelScreen";
import { OdysseyScreen } from "./OdysseyScreen";
import { installUnlock, play as sfx } from "./sound";
import { SoundToggle } from "./SoundToggle";
import { loadRun, newRun, saveRun, type RunState } from "../odyssey/run";
import { GameScreen } from "./GameScreen";
import { Menu, type Settings } from "./Menu";
import { UpdateBanner } from "./UpdateBanner";
import { OrientationGate } from "./OrientationGate";
import { profileKey } from "../profiles";
import { TitleScreen } from "./TitleScreen";

/** Die übrigen Spielmodi sind ausgeblendet (Code bleibt erhalten). Auf true setzen, um das alte Menü wieder zu zeigen. */
const SHOW_OTHER_MODES = false;

const SETTINGS_KEY = "mythomania.settings.v1";
const DEFAULTS: Settings = { mode: "duel", deck: "olymp", aiLevel: "lehrling", roundLimit: 60 };
const AI_NAMES = { lehrling: "Lehrling", held: "Held", orakel: "Orakel" } as const;

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(profileKey(SETTINGS_KEY));
    if (raw) {
      const s = { ...DEFAULTS, ...JSON.parse(raw) } as Settings;
      if (s.aiLevel !== "lehrling" && s.aiLevel !== "held") s.aiLevel = "held";
      if (!STARTER_DECKS.some((d) => d.id === s.deck)) s.deck = DEFAULTS.deck;
      return s;
    }
  } catch {
    /* ignorieren */
  }
  return DEFAULTS;
}

export function App() {
  useEffect(() => {
    installUnlock();
    // Kurzer Klick bei jedem Button
    const onTap = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest("button");
      if (el && !el.classList.contains("sound-toggle")) sfx("tap");
    };
    document.addEventListener("pointerdown", onTap);
    return () => document.removeEventListener("pointerdown", onTap);
  }, []);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [game, setGame] = useState<GameState | null>(null);
  const [duel, setDuel] = useState<DuelState | null>(null);
  const [schlacht, setSchlacht] = useState(false);
  const [chain, setChain] = useState<ChainState | null>(null);
  const [cards, setCards] = useState(false);
  const [run, setRun] = useState<RunState | null>(null);
  const [hasRun, setHasRun] = useState(() => loadRun() !== null);

  function updateSettings(s: Settings) {
    setSettings(s);
    localStorage.setItem(profileKey(SETTINGS_KEY), JSON.stringify(s));
  }

  function startNewRun() {
    const r = newRun(randomSeed());
    saveRun(r);
    setHasRun(true);
    setRun(r);
  }

  function exitRun() {
    setRun(null);
    setHasRun(loadRun() !== null);
  }

  function start() {
    if (settings.mode === "odyssee") {
      const saved = loadRun();
      if (saved) setRun(saved);
      else startNewRun();
      return;
    }
    if (settings.mode === "schlacht") {
      setSchlacht(true);
      return;
    }
    if (settings.mode === "chain") {
      const mine = STARTER_DECKS.find((d) => d.id === settings.deck) ?? STARTER_DECKS[0];
      const others = STARTER_DECKS.filter((d) => d.id !== mine.id);
      const seed = randomSeed();
      setChain(newChain(seed, mine.cards, others[seed % others.length].cards));
      return;
    }
    if (settings.mode === "duel") {
      const mine = STARTER_DECKS.find((d) => d.id === settings.deck) ?? STARTER_DECKS[0];
      const others = STARTER_DECKS.filter((d) => d.id !== mine.id);
      const seed = randomSeed();
      const theirs = others[seed % others.length];
      setGame(null);
      setDuel(
        newDuel({
          seed,
          noReshuffle: true,
          itemsPerPlayer: 2,
          players: [
            { name: "Du", kind: "human", deck: mine.cards },
            { name: AI_NAMES[settings.aiLevel], kind: "ai", aiLevel: settings.aiLevel, deck: theirs.cards },
          ],
        }),
      );
      return;
    }
    setDuel(null);
    setGame(
      newGame({
        seed: randomSeed(),
        cardIds: CARDS.map((c) => c.id),
        players: [
          { id: "human", name: "Du", kind: "human" },
          { id: "ai", name: AI_NAMES[settings.aiLevel], kind: "ai", aiLevel: settings.aiLevel },
        ],
        options: { roundLimit: settings.roundLimit },
      }),
    );
  }

  if (!SHOW_OTHER_MODES) {
    return (
      <main className="app app-game">
        <OrientationGate />
        <UpdateBanner autoApply={!schlacht} />
        {schlacht ? <SchlachtHub onExit={() => setSchlacht(false)} /> : <TitleScreen onPlay={() => setSchlacht(true)} />}
      </main>
    );
  }

  return (
    <main className="app">
      <UpdateBanner autoApply={!game && !duel && !chain && !schlacht && !cards && !run} />
      {run ? (
        <OdysseyScreen key={run.seed} initial={run} onExit={exitRun} onNewRun={startNewRun} />
      ) : schlacht ? (
        <SchlachtHub onExit={() => setSchlacht(false)} />
      ) : chain ? (
        <ChainScreen key={chain.rng} initial={chain} aiLevel={settings.aiLevel} onExit={() => setChain(null)} onRestart={start} />
      ) : cards ? (
        <CardsScreen onExit={() => setCards(false)} />
      ) : duel ? (
        <DuelScreen key={duel.rng} initial={duel} onExit={() => setDuel(null)} onRestart={start} />
      ) : game ? (
        <GameScreen key={game.seed} initial={game} onExit={() => setGame(null)} onRestart={start} />
      ) : (
        <Menu settings={settings} onChange={updateSettings} onStart={start} onCards={() => setCards(true)} hasRun={hasRun} onNewRun={startNewRun} />
      )}
    </main>
  );
}

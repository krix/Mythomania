import { useState } from "react";
import { CARDS } from "../engine/cards";
import { newGame } from "../engine/game";
import { randomSeed } from "../engine/rng";
import type { GameState } from "../engine/types";
import { GameScreen } from "./GameScreen";
import { Menu, type Settings } from "./Menu";
import { UpdateBanner } from "./UpdateBanner";

const SETTINGS_KEY = "mythomania.settings.v1";
const AI_NAMES = { lehrling: "Lehrling", held: "Held", orakel: "Orakel" } as const;

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { aiLevel: "lehrling", roundLimit: 60, ...JSON.parse(raw) };
  } catch {
    /* ignorieren */
  }
  return { aiLevel: "lehrling", roundLimit: 60 };
}

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [game, setGame] = useState<GameState | null>(null);

  function updateSettings(s: Settings) {
    setSettings(s);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  }

  function start() {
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

  return (
    <main className="app">
      <UpdateBanner autoApply={!game} />
      {game ? (
        <GameScreen key={game.seed} initial={game} onExit={() => setGame(null)} onRestart={start} />
      ) : (
        <Menu settings={settings} onChange={updateSettings} onStart={start} />
      )}
    </main>
  );
}

import { useEffect, useState } from "react";
import { play as sfx } from "./sound";
import { ARENA_BY_ID } from "../duel/data";
import { STAT_LABELS } from "../engine/types";
import { STAT_ICON } from "./CardView";
import { Icon } from "./Icon";

/** Ersatzfarben, solange für einen Schauplatz noch kein Bild in public/arenas/ liegt. */
const FALLBACK: Record<string, [string, string]> = {
  olymp: ["#f2d98a", "#3a5a9a"],
  labyrinth: ["#8a6a48", "#2a1e16"],
  troja: ["#c0533a", "#2a1620"],
  wagenrennen: ["#d9b46a", "#6a3a22"],
  tartaros: ["#b0301f", "#1a0808"],
  "olympische-spiele": ["#e8c065", "#2a4a7a"],
  styx: ["#4a8a7a", "#0c1a20"],
  hain: ["#7a4a9a", "#143020"],
  sturm: ["#3a6aa0", "#0c1a30"],
  delphi: ["#b08ad0", "#2a1a50"],
  kyklopenhoehle: ["#6a4a30", "#0a0806"],
  aiaia: ["#3a6a4a", "#08120c"],
};

export function sceneSrc(id: string) {
  return `${import.meta.env.BASE_URL}arenas/${id}.webp`;
}

function sceneGradient(id: string) {
  const [a, b] = FALLBACK[id] ?? ["#6a4a9a", "#1a0c30"];
  return `linear-gradient(160deg, ${a}, ${b})`;
}

function SceneImage({ id }: { id: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [id]);
  return (
    <>
      <div className="scene-fallback" style={{ background: sceneGradient(id) }} />
      {!failed && <img src={sceneSrc(id)} alt="" onError={() => setFailed(true)} />}
    </>
  );
}

/** Schauplatz als Hintergrund hinter dem ganzen Spiel. */
export function SceneBackground({ arenaId }: { arenaId: string }) {
  return (
    <div className="scene-bg" aria-hidden="true">
      <SceneImage id={arenaId} />
      <div className="scene-shade" />
    </div>
  );
}

/** Große Ankündigung des Schauplatzes zu Rundenbeginn. */
export function SceneAnnouncement({
  arenaId,
  round,
  maxRounds,
  stake,
  stays,
  onDone,
}: {
  arenaId: string;
  round: number;
  maxRounds: number;
  stake: number;
  /** Der Schauplatz gilt auch in der nächsten Runde. */
  stays?: boolean;
  onDone: () => void;
}) {
  const arena = ARENA_BY_ID[arenaId];
  useEffect(() => {
    sfx("scene");
  }, [arenaId, round]);
  useEffect(() => {
    const t = setTimeout(onDone, 2800);
    return () => clearTimeout(t);
  }, [arenaId, round, onDone]);
  return (
    <div className="scene-announce" role="dialog" aria-label="Schauplatz" onClick={onDone}>
      <SceneImage id={arenaId} />
      <div className="scene-announce-shade" />
      <div className="scene-announce-text">
        <div className="scene-round">
          {stays ? `Runde ${round} und ${round + 1}` : `Runde ${round} / ${maxRounds}`}
          {stake > 1 ? <> · Einsatz {stake} <Icon name="laurel" /></> : ""}
        </div>
        <div className="scene-label">Schauplatz</div>
        <h2>{arena.name}</h2>
        <div className="scene-stat">
          <span aria-hidden="true"><Icon name={STAT_ICON[arena.stat]} /></span> Es zählt: <strong>{STAT_LABELS[arena.stat]}</strong>
        </div>
        {arena.rule && <div className="scene-rule">{arena.rule}</div>}
        <div className="scene-tap">Tippen zum Weiterspielen</div>
      </div>
    </div>
  );
}

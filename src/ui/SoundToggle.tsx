import { useSyncExternalStore } from "react";
import { getPrefs, play, setPrefs, subscribe } from "./sound";

/** Schaltet zwischen Alles, nur Effekte und Aus um. */
export function SoundToggle() {
  const p = useSyncExternalStore(subscribe, getPrefs);
  const mode = p.sfx && p.music ? "all" : p.sfx ? "sfx" : "off";
  const label = { all: "Ton und Musik an", sfx: "Nur Effekte, Musik aus", off: "Ton aus" }[mode];
  const icon = { all: "🔊", sfx: "🔔", off: "🔇" }[mode];
  function next() {
    if (mode === "all") setPrefs({ sfx: true, music: false });
    else if (mode === "sfx") setPrefs({ sfx: false, music: false });
    else {
      setPrefs({ sfx: true, music: true });
      play("tap");
    }
  }
  return (
    <button type="button" className="sound-toggle" onClick={next} title={label} aria-label={`${label}. Antippen zum Ändern.`}>
      {icon}
    </button>
  );
}

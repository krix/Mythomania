import { useEffect, useState } from "react";
import { Icon } from "./Icon";

const Q = "(orientation: landscape)";

/** MythoMania wird nur im Querformat gespielt. Hochkant liegt eine Drehen-Aufforderung über allem. */
export function OrientationGate() {
  const [landscape, setLandscape] = useState(() => window.matchMedia(Q).matches);
  useEffect(() => {
    const m = window.matchMedia(Q);
    const f = () => setLandscape(m.matches);
    m.addEventListener("change", f);
    // Wo der Browser es erlaubt (Android, installierte App), Querformat fest einstellen. iOS ignoriert das.
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    o?.lock?.("landscape").catch(() => undefined);
    return () => m.removeEventListener("change", f);
  }, []);
  if (landscape) return null;
  return (
    <div className="turn-gate" role="alert">
      <div className="turn-phone">
        <Icon name="phone" />
      </div>
      <h2>Bitte dreh dein Gerät</h2>
      <p>MythoMania wird im Querformat gespielt.</p>
    </div>
  );
}

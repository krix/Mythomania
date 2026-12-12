import { useEffect, useState } from "react";
import { applyUpdate, subscribeUpdate } from "../pwa";

/** Hinweis bei neuer Version. Im Menü wird sofort aktualisiert, im Spiel erst auf Knopfdruck. */
export function UpdateBanner({ autoApply }: { autoApply: boolean }) {
  const [needRefresh, setNeedRefresh] = useState(false);
  useEffect(() => subscribeUpdate(setNeedRefresh), []);
  useEffect(() => {
    if (needRefresh && autoApply) applyUpdate();
  }, [needRefresh, autoApply]);
  if (!needRefresh) return null;
  return (
    <div className="update-banner" role="alert">
      <span>Neue Version verfügbar.</span>
      <button type="button" onClick={applyUpdate}>
        Jetzt aktualisieren
      </button>
    </div>
  );
}

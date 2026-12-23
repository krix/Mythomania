import { useEffect, useState } from "react";
import { installMode, promptInstall, subscribeInstall } from "../pwa";

/** „App installieren“: Systemdialog (Chrome/Android) oder Anleitung (iPhone/iPad). */
export function InstallButton() {
  const [, tick] = useState(0);
  const [help, setHelp] = useState(false);
  useEffect(() => subscribeInstall(() => tick((n) => n + 1)), []);
  const mode = installMode();
  if (mode === "none") return null;
  return (
    <>
      <button type="button" className="btn" onClick={() => (mode === "native" ? void promptInstall() : setHelp(true))}>
        📲 App installieren
      </button>
      {help && (
        <div className="overlay" onClick={() => setHelp(false)}>
          <div className="panel rules-panel" onClick={(e) => e.stopPropagation()}>
            <h2>App installieren</h2>
            <ol>
              <li>Öffne MythoMania in Safari.</li>
              <li>Tippe auf „Teilen“ (das Quadrat mit dem Pfeil nach oben).</li>
              <li>Wähle „Zum Home-Bildschirm“ und bestätige mit „Hinzufügen“.</li>
            </ol>
            <button type="button" className="primary" onClick={() => setHelp(false)}>
              Verstanden
            </button>
          </div>
        </div>
      )}
    </>
  );
}

import { registerSW } from "virtual:pwa-register";

type Listener = (needRefresh: boolean) => void;

const UPDATE_INTERVAL_MS = 15 * 60 * 1000;
let needRefresh = false;
const listeners = new Set<Listener>();
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;

function emit() {
  for (const l of listeners) l(needRefresh);
}

/** Registriert den Service Worker und sucht regelmäßig nach einer neuen Version. */
export function initPwa() {
  warmImageCache();
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefresh = true;
      emit();
    },
    onRegisteredSW(swUrl, registration) {
      if (!registration) return;
      const check = async () => {
        if (!navigator.onLine || registration.installing) return;
        try {
          // Ohne HTTP-Cache prüfen, ob sw.js sich geändert hat.
          const resp = await fetch(swUrl, { cache: "no-store", headers: { "cache-control": "no-cache" } });
          if (resp.status === 200) await registration.update();
        } catch {
          /* offline: später erneut */
        }
      };
      setInterval(check, UPDATE_INTERVAL_MS);
      // Installierte Apps werden oft nur aus dem Hintergrund geholt, nicht neu geladen.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void check();
      });
      window.addEventListener("online", () => void check());
    },
  });
}

/** Lädt alle Bilder im Leerlauf in den Cache, damit das Spiel offline vollständig bleibt. */
export function warmImageCache() {
  const run = () => {
    const base = import.meta.env.BASE_URL;
    const queue = [...__IMAGES__];
    const next = async () => {
      const f = queue.shift();
      if (!f || !navigator.onLine) return;
      try {
        await fetch(base + f);
      } catch {
        return;
      }
      setTimeout(next, 150);
    };
    void next();
  };
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: object) => void }).requestIdleCallback;
  if (idle) idle(run, { timeout: 8000 });
  else setTimeout(run, 5000);
}

export function subscribeUpdate(l: Listener): () => void {
  listeners.add(l);
  l(needRefresh);
  return () => listeners.delete(l);
}

/** Aktiviert die neue Version und lädt die Seite neu. */
export function applyUpdate() {
  if (updateSW) void updateSW(true);
  else window.location.reload();
}

// ---- App installieren ----

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let installEvent: InstallPromptEvent | null = null;
const installListeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e as InstallPromptEvent;
    installListeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    installEvent = null;
    installListeners.forEach((l) => l());
  });
}

export function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

/** "native": Systemdialog möglich, "ios": Anleitung zeigen, "none": schon installiert oder nicht möglich. */
export function installMode(): "native" | "ios" | "none" {
  if (isStandalone()) return "none";
  if (installEvent) return "native";
  if (isIos()) return "ios";
  return "none";
}

export function subscribeInstall(l: () => void): () => void {
  installListeners.add(l);
  return () => void installListeners.delete(l);
}

export async function promptInstall(): Promise<void> {
  if (!installEvent) return;
  const ev = installEvent;
  installEvent = null;
  await ev.prompt();
  await ev.userChoice;
  installListeners.forEach((l) => l());
}

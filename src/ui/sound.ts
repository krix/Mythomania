/**
 * Sound ohne Audiodateien: alle Effekte und die Musik werden per WebAudio erzeugt.
 * iOS startet Audio erst nach einer Berührung, darum wird der Kontext bei der ersten Geste geweckt.
 */
export type Sfx =
  | "tap"
  | "card"
  | "flip"
  | "win"
  | "lose"
  | "tie"
  | "foil"
  | "item"
  | "coin"
  | "fanfare"
  | "defeat"
  | "scene"
  | "hit"
  | "smash"
  | "crash"
  | "heal"
  | "summon";

interface Prefs {
  sfx: boolean;
  music: boolean;
}

const KEY = "mythomania.sound.v1";
let prefs: Prefs = { sfx: true, music: true };
try {
  const raw = localStorage.getItem(KEY);
  if (raw) prefs = { ...prefs, ...JSON.parse(raw) };
} catch {
  /* ignorieren */
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let musicTimer: ReturnType<typeof setInterval> | null = null;
let unlocked = false;
const listeners = new Set<() => void>();

export const getPrefs = (): Prefs => prefs;
export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setPrefs(p: Partial<Prefs>): void {
  prefs = { ...prefs, ...p };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* ignorieren */
  }
  syncMusic();
  listeners.forEach((f) => f());
}

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.0;
  musicGain.connect(master);
  return ctx;
}

/** iOS: Ton auch bei stummgeschaltetem Klingelschalter erlauben (Safari 16.4+). */
function useMediaChannel(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = "playback";
  } catch {
    /* ignorieren */
  }
}

/** Kontext starten und mit einem lautlosen Ton freischalten. Muss in einer Berührung laufen. */
function wake(): void {
  const c = ensure();
  if (!c) return;
  useMediaChannel();
  if (c.state !== "running") void c.resume();
  try {
    const b = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = b;
    src.connect(c.destination);
    src.start(0);
  } catch {
    /* ignorieren */
  }
  unlocked = true;
  syncMusic();
}

/**
 * Audio startet auf iOS erst nach einer Berührung, und nach Unterbrechungen (Anruf, App-Wechsel) ist der
 * Kontext wieder gesperrt. Darum bleiben die Listener dauerhaft aktiv und wecken ihn bei jeder Berührung.
 */
export function installUnlock(): void {
  for (const ev of ["pointerdown", "touchend", "click", "keydown"]) {
    window.addEventListener(ev, wake, { passive: true });
  }
  const back = () => {
    if (!ctx || !unlocked) return;
    if (document.hidden) {
      // App im Hintergrund: Musik und Ton anhalten, sonst läuft sie auf dem Handy weiter.
      syncMusic();
      void ctx.suspend();
    } else {
      if (ctx.state !== "running") void ctx.resume();
      syncMusic();
    }
  };
  document.addEventListener("visibilitychange", back);
  window.addEventListener("pageshow", back);
  window.addEventListener("pagehide", () => {
    if (ctx && unlocked) void ctx.suspend();
  });
  window.addEventListener("focus", back);
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number, to?: number, dest?: AudioNode): void {
  if (!ctx || !master) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (to) o.frequency.exponentialRampToValueAtTime(to, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(dest ?? master);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function noise(start: number, dur: number, vol: number, freq: number, q = 1): void {
  if (!ctx || !master) return;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(start);
}

const N = (semi: number) => 440 * Math.pow(2, semi / 12); // semi relativ zu A4

export function play(name: Sfx): void {
  if (!prefs.sfx || !unlocked) return;
  const c = ensure();
  if (!c) return;
  if (c.state !== "running") {
    // Nach einer Unterbrechung noch einmal wecken und dann abspielen
    void c.resume().then(() => {
      if (c.state === "running") play(name);
    }).catch(() => undefined);
    return;
  }
  const t = c.currentTime;
  switch (name) {
    case "tap":
      tone(620, t, 0.06, "sine", 0.12, 480);
      break;
    case "card": // Karte auf den Tisch
      noise(t, 0.09, 0.5, 1800, 0.8);
      tone(160, t, 0.12, "triangle", 0.25, 80);
      break;
    case "flip":
      noise(t, 0.14, 0.45, 3200, 1.5);
      tone(300, t, 0.1, "sine", 0.08, 700);
      break;
    case "win":
      [0, 4, 7, 12].forEach((s, i) => tone(N(s), t + i * 0.09, 0.28, "triangle", 0.22));
      break;
    case "lose":
      tone(N(-2), t, 0.22, "triangle", 0.22, N(-5));
      tone(N(-7), t + 0.18, 0.35, "triangle", 0.2, N(-12));
      break;
    case "tie":
      tone(N(0), t, 0.16, "sine", 0.18);
      tone(N(0), t + 0.18, 0.16, "sine", 0.18);
      break;
    case "foil": // Glitzern
      [12, 16, 19, 24, 28].forEach((s, i) => tone(N(s), t + i * 0.055, 0.35, "sine", 0.1));
      break;
    case "item":
      tone(N(5), t, 0.1, "square", 0.08, N(17));
      tone(N(17), t + 0.08, 0.2, "sine", 0.14);
      break;
    case "coin":
      tone(N(14), t, 0.07, "square", 0.08);
      tone(N(21), t + 0.07, 0.25, "square", 0.08);
      break;
    case "scene":
      tone(N(-12), t, 0.5, "sine", 0.18, N(-5));
      noise(t, 0.4, 0.15, 500, 0.7);
      break;
    case "hit": // Treffer: kurzer Schlag
      noise(t, 0.12, 0.55, 1400, 0.9);
      tone(190, t, 0.14, "triangle", 0.3, 70);
      break;
    case "smash": // schwerer Treffer: Knall, tiefes Dröhnen und Nachhall
      noise(t, 0.28, 0.9, 900, 0.6);
      tone(120, t, 0.4, "sawtooth", 0.28, 38);
      tone(70, t, 0.5, "sine", 0.45, 30);
      noise(t + 0.05, 0.5, 0.25, 260, 0.5);
      break;
    case "crash": // Figur fällt: Splittern und Poltern
      noise(t, 0.35, 0.8, 2600, 0.7);
      noise(t + 0.04, 0.5, 0.5, 420, 0.6);
      tone(95, t, 0.5, "sawtooth", 0.25, 35);
      tone(N(-24), t + 0.1, 0.4, "triangle", 0.25, N(-31));
      break;
    case "heal":
      [0, 4, 9].forEach((s, i) => tone(N(s + 12), t + i * 0.07, 0.3, "sine", 0.14));
      break;
    case "summon": // Figur landet
      tone(N(-19), t, 0.22, "triangle", 0.3, N(-26));
      noise(t, 0.12, 0.4, 700, 0.8);
      tone(N(5), t + 0.06, 0.2, "sine", 0.1, N(12));
      break;
    case "fanfare":
      [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(N(s), t + i * 0.13, i === 6 ? 0.7 : 0.22, "triangle", 0.24));
      break;
    case "defeat":
      [0, -3, -5, -10].forEach((s, i) => tone(N(s - 5), t + i * 0.25, 0.5, "triangle", 0.22));
      break;
  }
}

// ---------- Musik: ruhige, leise Schleife (dorische Tonleiter, Harfe/Pad) ----------
const SCALE = [0, 2, 3, 5, 7, 9, 10, 12]; // D-dorisch relativ zu D3
const ROOT = 146.83;
const CHORDS = [
  [0, 7, 12],
  [-2, 5, 10],
  [-4, 3, 7],
  [-2, 5, 10],
];
let bar = 0;

function playBar(): void {
  if (!ctx || !musicGain || ctx.state !== "running") return;
  const t = ctx.currentTime + 0.05;
  const beat = 0.75;
  const chord = CHORDS[bar % CHORDS.length];
  chord.forEach((s) => tone(ROOT * Math.pow(2, s / 12), t, beat * 4, "sine", 0.18, undefined, musicGain!));
  for (let i = 0; i < 8; i++) {
    if (Math.random() < 0.35) continue;
    const deg = SCALE[Math.floor(Math.random() * SCALE.length)];
    tone(ROOT * 2 * Math.pow(2, deg / 12), t + i * (beat / 2), 0.9, "triangle", 0.12, undefined, musicGain!);
  }
  bar++;
}

function syncMusic(): void {
  if (!ctx || !musicGain) return;
  const on = prefs.music && unlocked && !document.hidden;
  musicGain.gain.cancelScheduledValues(ctx.currentTime);
  musicGain.gain.linearRampToValueAtTime(on ? 0.22 : 0, ctx.currentTime + 0.6);
  if (on && !musicTimer) {
    playBar();
    musicTimer = setInterval(playBar, 3000);
  } else if (!on && musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

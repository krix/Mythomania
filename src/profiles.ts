/**
 * Spielerprofile auf einem Gerät. Jedes Profil hat eigene Speicherstände.
 * Das erste Profil ("p1") nutzt die alten Schlüssel unverändert, damit bestehende
 * Sammlungen weiterlaufen. Weitere Profile hängen ihre Kennung an den Schlüssel.
 */
export interface PlayerProfile {
  id: string;
  name: string;
}
export interface ProfileList {
  active: string;
  list: PlayerProfile[];
}

export const PROFILES_KEY = "mythomania.profiles.v1";
export const MAX_PROFILES = 6;
export const MAX_NAME = 14;
const FIRST = "p1";

const DEFAULT_LIST: ProfileList = { active: FIRST, list: [{ id: FIRST, name: "Spieler 1" }] };

export function loadProfiles(): ProfileList {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (raw) {
      const p = JSON.parse(raw) as ProfileList;
      if (Array.isArray(p.list) && p.list.length > 0) {
        if (!p.list.some((x) => x.id === p.active)) p.active = p.list[0].id;
        return p;
      }
    }
  } catch {
    /* ignorieren */
  }
  return structuredClone(DEFAULT_LIST);
}

export function saveProfiles(p: ProfileList): void {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(p));
  } catch {
    /* Speicher voll oder gesperrt */
  }
}

/** Kennung des aktiven Profils. Wird beim Laden der Seite einmal gelesen; Wechsel lädt neu. */
let activeId: string | null = null;
export function activeProfileId(): string {
  if (activeId === null) activeId = loadProfiles().active;
  return activeId;
}

/** Speicherschlüssel für das aktive Profil. */
export function profileKey(base: string, id: string = activeProfileId()): string {
  return id === FIRST ? base : `${base}.${id}`;
}

const SAVE_BASES = ["mythomania.schlacht.v1", "mythomania.odyssee.v1", "mythomania.settings.v1"];

export function cleanName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
}

export function addProfile(state: ProfileList, name: string): ProfileList {
  if (state.list.length >= MAX_PROFILES) return state;
  let n = 2;
  while (state.list.some((p) => p.id === `p${n}`)) n++;
  const id = `p${n}`;
  return { ...state, list: [...state.list, { id, name: cleanName(name) || `Spieler ${n}` }] };
}

export function renameProfile(state: ProfileList, id: string, name: string): ProfileList {
  const nm = cleanName(name);
  if (!nm) return state;
  return { ...state, list: state.list.map((p) => (p.id === id ? { ...p, name: nm } : p)) };
}

/** Entfernt ein Profil samt Speicherständen. Das letzte Profil bleibt immer erhalten. */
export function deleteProfile(state: ProfileList, id: string): ProfileList {
  if (state.list.length <= 1) return state;
  for (const base of SAVE_BASES) {
    try {
      localStorage.removeItem(profileKey(base, id));
    } catch {
      /* ignorieren */
    }
  }
  const list = state.list.filter((p) => p.id !== id);
  return { list, active: state.active === id ? list[0].id : state.active };
}

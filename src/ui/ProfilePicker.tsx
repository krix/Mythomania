import { useState } from "react";
import {
  MAX_NAME,
  MAX_PROFILES,
  addProfile,
  deleteProfile,
  loadProfiles,
  renameProfile,
  saveProfiles,
  type ProfileList,
} from "../profiles";

/** Profilwahl: mehrere Spieler sammeln Karten auf demselben Gerät. Ein Wechsel lädt die Seite neu. */
export function ProfilePicker({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<ProfileList>(loadProfiles);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const initial = useState(state.active)[0];

  function commit(next: ProfileList) {
    setState(next);
    saveProfiles(next);
  }
  function close() {
    if (state.active !== initial) location.reload();
    else onClose();
  }
  const active = state.list.find((p) => p.id === state.active);

  return (
    <div className="overlay" onClick={close}>
      <div className="panel profile-panel" onClick={(e) => e.stopPropagation()}>
        <h2>Spieler</h2>
        <ul className="profile-list">
          {state.list.map((p) => (
            <li key={p.id} className={p.id === state.active ? "on" : ""}>
              {editing === p.id ? (
                <input
                  autoFocus
                  defaultValue={p.name}
                  maxLength={MAX_NAME}
                  onBlur={(e) => {
                    commit(renameProfile(state, p.id, e.target.value));
                    setEditing(null);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                />
              ) : (
                <button type="button" className="profile-pick" onClick={() => commit({ ...state, active: p.id })}>
                  {p.id === state.active ? "✔ " : ""}
                  {p.name}
                </button>
              )}
              <button type="button" className="btn small" aria-label={`${p.name} umbenennen`} onClick={() => setEditing(p.id)}>
                ✎
              </button>
              {state.list.length > 1 &&
                (confirmDel === p.id ? (
                  <button
                    type="button"
                    className="btn small danger"
                    onClick={() => {
                      commit(deleteProfile(state, p.id));
                      setConfirmDel(null);
                    }}
                  >
                    Wirklich löschen?
                  </button>
                ) : (
                  <button type="button" className="btn small" aria-label={`${p.name} löschen`} onClick={() => setConfirmDel(p.id)}>
                    🗑
                  </button>
                ))}
            </li>
          ))}
        </ul>
        {state.list.length < MAX_PROFILES && (
          <form
            className="profile-add"
            onSubmit={(e) => {
              e.preventDefault();
              commit(addProfile(state, name));
              setName("");
            }}
          >
            <input value={name} maxLength={MAX_NAME} placeholder="Neuer Spieler" onChange={(e) => setName(e.target.value)} />
            <button type="submit" className="btn">
              Hinzufügen
            </button>
          </form>
        )}
        <button type="button" className="primary" onClick={close}>
          {active ? `Weiter als ${active.name}` : "Schließen"}
        </button>
      </div>
    </div>
  );
}

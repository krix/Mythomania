import { describe, expect, it } from "vitest";
import { addProfile, cleanName, deleteProfile, profileKey, renameProfile, type ProfileList } from "./profiles";

const base: ProfileList = { active: "p1", list: [{ id: "p1", name: "Spieler 1" }] };

describe("Profile", () => {
  it("erstes Profil nutzt die alten Schlüssel, weitere hängen die Kennung an", () => {
    expect(profileKey("a.v1", "p1")).toBe("a.v1");
    expect(profileKey("a.v1", "p2")).toBe("a.v1.p2");
  });
  it("legt Profile an, vergibt freie Kennungen und begrenzt Namen", () => {
    const s = addProfile(addProfile(base, "  Anna   Maria Luise Sophie "), "");
    expect(s.list.map((p) => p.id)).toEqual(["p1", "p2", "p3"]);
    expect(s.list[1].name.length).toBeLessThanOrEqual(14);
    expect(s.list[2].name).toBe("Spieler 3");
    expect(cleanName("  a  b ")).toBe("a b");
  });
  it("benennt um und lässt leere Namen nicht zu", () => {
    const s = addProfile(base, "Anna");
    expect(renameProfile(s, "p2", "Ben").list[1].name).toBe("Ben");
    expect(renameProfile(s, "p2", "  ")).toBe(s);
  });
  it("löscht Profil samt Speicherstand, das letzte bleibt", () => {
    const store = new Map<string, string>([["mythomania.schlacht.v1.p2", "x"]]);
    (globalThis as any).localStorage = { removeItem: (k: string) => store.delete(k) };
    const s = { ...addProfile(base, "Anna"), active: "p2" };
    const d = deleteProfile(s, "p2");
    expect(store.size).toBe(0);
    expect(d.active).toBe("p1");
    expect(deleteProfile(d, "p1")).toBe(d);
  });
});

# MythoMania: Hinweise für Claude

Kartenspiel zur griechischen Mythologie als installierbare Web-App (PWA). Gespielt wird auf dem Smartphone, vor allem auf dem iPhone. Dirk (GitHub `krix`) ist Auftraggeber, die Kommunikation läuft auf Deutsch.

## Grundregeln

- Schreibweise des Spiels: **MythoMania** (nicht Mythomania, nicht Mytho Mania). Der Repo-Name `Mythomania` bleibt.
- Alle Texte im Spiel sind Deutsch. Griechische Namen in der geläufigen deutschen Schreibweise (Achilles, Polyphem, Zyklopen).
- Mobile first: Jede Oberfläche muss auf 375 und 393 px Breite ohne seitliches Scrollen funktionieren. Spielansichten sollen möglichst nicht scrollen müssen.
- Keine Geheimnisse oder persönlichen Daten ins Repo.
- Änderungen an Regeln immer mit Test und, wo es die Balance betrifft, mit einer Simulation absichern.

## Stack und Befehle

Vite, React 19, TypeScript, vite-plugin-pwa, Vitest, vite-node, `@fontsource/fredoka`.

```bash
npm install
npm run dev                          # Entwicklungsserver
npx tsc -p .                         # Typprüfung (muss sauber sein)
npx vitest run                       # alle Tests
npx vite-node scripts/odyssey-balance.ts [HELD-ID]   # Odyssee: 300 Auto-Läufe
npx vite-node scripts/duel-balance.ts                # Heldenduell: Paarungen
BASE_PATH=/Mythomania/ npx vite build                # Build wie auf GitHub Pages
npx vite preview --base /Mythomania/ --port 4173     # Build ansehen
```

Fehlgeschlagene Tests nach einer Korrektur gezielt erneut laufen lassen, nicht jedes Mal die ganze Suite.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `src/data/cards.json`, `legends.ts`, `bosses.ts` | Karten, Legenden, Boss-Karten der Odyssee |
| `src/engine/` | Klassisches Quartett (Schnelles Spiel), seedbarer Zufall (`rng.ts`) |
| `src/duel/` | Heldenduell: Engine, KI, Arenen, Fähigkeiten, Gegenstände (`data.ts`) |
| `src/odyssey/run.ts` | Odyssee: Seekarte, Akte, Markt, Schmiede, Varianten, Speicherstand |
| `src/chain/engine.ts` | Kampfkette (Testmodus): abwechselnd ausgespielte Karten |
| `src/ui/` | Bildschirme, Menü, Ton (`sound.ts`, WebAudio), `styles.css` |
| `public/cards/<slug>.webp`, `public/arenas/<id>.webp` | Illustrationen, Liste in den READMEs dort |

Regeln in Kürze: Heldenduell mit 15-Karten-Deck, Ambrosia als Kosten, Arenen mit Bonus, 4 Lorbeeren gewinnen, gespielte Karten bleiben draußen, Gegenstände, Kartenvarianten (abgenutzt/foliiert) in der Odyssee. Engines sind reine Funktionen und mit Seed deterministisch.

## Konventionen und Fallstricke

- Neue Karten, Arenen oder Boss-Karten brauchen ein Bild unter `public/`. Bilder erzeugt ein separater Bild-Thread; er pusht nur Branches mit Bilddateien, daraus wird ein PR.
- Odyssee-Speicherstand: Schlüssel `mythomania.odyssee.v1`. Neue Felder in `loadRun` mit Standardwert ergänzen, damit alte Speicherstände weiterlaufen.
- Verlorene Arenen kosten in der Odyssee sofort Herzen. Bei 0 Herzen endet der Kampf und der Lauf.
- CSS: `.duel > :not(...)` setzt `position: relative` mit hoher Spezifität. Neue Elemente, die fixed oder sticky sein sollen, dort ausnehmen.
- iOS: `dvh` und Safe-Area-Insets statt `100vh`, Audio erst nach einer Berührung starten, keine `backdrop-filter`, Blur oder Verläufe am oberen Rand (Dirk meldete mehrfach einen „Schleier"). `html/body` haben `overflow: hidden`, `.app` scrollt.
- Version in `package.json` bei sichtbaren Änderungen hochzählen (wird im Menü angezeigt).
- Zu prüfen ist im Container mit Playwright und Chrome möglich, ein echtes iPhone nicht. Das offen sagen und Dirk um Rückmeldung bitten.

## Arbeitsablauf

1. Ausgehend von frischem `origin/main` einen Branch anlegen.
2. `npx tsc -p .` und `npx vitest run` laufen lassen, bei Oberflächenänderungen einen Screenshot bei 393 x 852 prüfen.
3. Commit, Branch pushen, PR gegen `main` öffnen (Beschreibung auf Deutsch, kurz).
4. Nach grünem CI (`test-build`) mergen. Dirk hat erlaubt, eigene PRs selbst zu mergen. Auf `main` pusht ein Merge automatisch nach GitHub Pages (https://krix.github.io/Mythomania/).
5. Dirk kurz berichten: Ergebnis zuerst, dann was er prüfen soll.

## Delegations-Protokoll für Subagenten (Sonnet)

Subagenten werden nur eingesetzt, wenn Dirk es verlangt. Wenn ja, gilt: Subagenten haben keinen Zugriff auf Thinking-Blöcke oder den bisherigen Chat-Verlauf. Jeder delegierte Task muss vollständig eigenständig (self-contained) sein.

- **Keine impliziten Annahmen:** Alle relevanten Erkenntnisse, Architekturentscheidungen und verworfenen Ansätze aus dem eigenen Denkprozess stehen ausdrücklich im Task-Prompt.
- **Harte Randbedingungen nennen:** Immer ausdrücklich auflisten, was nicht geändert werden darf, welche Bibliotheken und Muster zwingend zu nutzen sind und welche Sonderfälle (Edge-Cases) berücksichtigt werden müssen.
- **Übergabe-Format erzwingen:** Jeder Subagenten-Aufruf nutzt zwingend das folgende Übergabe-Schema.

### Übergabe-Schema

```text
ZIEL
  Ein Satz: Was soll am Ende funktionieren oder vorliegen?

KONTEXT UND ERKENNTNISSE
  Relevante Fakten zum Projekt, bereits gefundene Ursachen, getroffene Entscheidungen.

VERWORFENE ANSÄTZE
  Was wurde probiert oder bewusst ausgeschlossen, und warum.

HARTE RANDBEDINGUNGEN
  Nicht ändern: (Dateien, Verhalten, Speicherformat, Regeln)
  Zwingend nutzen: (Bibliotheken, Muster, vorhandene Funktionen)
  Edge-Cases: (Sonderfälle, die behandelt werden müssen)

DATEIEN UND PFADE
  Wo gearbeitet wird, was gelesen werden muss.

PRÜFUNG
  Befehle, die grün sein müssen (z. B. npx tsc -p . und npx vitest run), und erwartetes Ergebnis.

RÜCKGABE
  Format der Antwort: geänderte Dateien, Kurzbeschreibung, Prüfergebnis, offene Punkte.
  Nichts pushen, mergen oder veröffentlichen, außer es steht hier ausdrücklich.
```

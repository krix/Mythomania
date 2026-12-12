# MythoMania

Quartett-Duell mit 32 Figuren der griechischen Mythologie: Beide decken eine
Karte auf, einer wählt einen Wert, der höhere gewinnt beide Karten.

Dieser Stand ist **Meilenstein M1** aus dem Game Design Document: Modus
Klassisch, 1 Spieler gegen den Computer (Lehrling oder Held), Rundenlimit
30 / 60 / ohne, als installierbare Web-App (PWA), die auch offline läuft.

## Entwickeln

```bash
npm install
npm run dev        # Entwicklungsserver auf http://localhost:5173
npm test           # Regel- und KI-Tests (Vitest)
npm run simulate   # 2.000 KI-Partien je Paarung, Balance-Kennzahlen
npm run build      # statischer Build nach dist/
npm run preview    # Build lokal ansehen (PWA installierbar über localhost)
```

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `src/data/cards.json` | Alle 32 Karten mit Werten, Klasse, Reich, Seltenheit, Mythostext |
| `src/engine/` | Regel-Engine als reine Funktionen (`newGame`, `applyAction`), seedbarer Zufall, KI, Simulation |
| `src/ui/` | React-Oberfläche: Menü, Spieltisch, Karten im Fantasy-Look |
| `public/cards/` | Kartenillustrationen `<slug>.webp` (ohne Rahmen; der Rahmen kommt aus dem Kartenlayout) |

Werte ändern heißt nur `src/data/cards.json` ändern. Fehlt ein Kartenbild,
zeigt das Spiel einen Platzhalter.

## Veröffentlichen (GitHub Pages)

Der Workflow `.github/workflows/ci.yml` testet und baut jede Änderung. Auf
`main` veröffentlicht er zusätzlich auf GitHub Pages, sobald

1. GitHub Pages unter *Settings → Pages → Source: GitHub Actions* aktiviert ist
   (bei privaten Repositories nur mit einem kostenpflichtigen GitHub-Plan) und
2. die Repository-Variable `DEPLOY_PAGES` auf `true` steht
   (*Settings → Secrets and variables → Actions → Variables*).

Die App läuft dann unter `https://<user>.github.io/Mythomania/` und lässt sich
im Browser über „Installieren“ bzw. „Zum Home-Bildschirm“ als App einrichten.

## Lizenzhinweis Bilder

Kartenbilder aus FLUX.2 [klein] stehen unter einer nicht-kommerziellen Lizenz.
Für eine kommerzielle Veröffentlichung müssen sie neu lizenziert oder ersetzt
werden.

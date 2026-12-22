# Übergabe: Lea und Fiona im Abenteuerland

Stand: 22.12.2026. Ein Produkt der Bluefield IT Solutions GmbH. Der frühere Stand liegt in `docs/alt/HANDOVER-v357.md`.

## Was es ist
Jump'n'Run im Browser, React, TypeScript und Vite, eigene Canvas-2D-Engine. 20 Welten, vier Figuren: Fiona (leicht, 6 Leben), Lea (mittel, 5), Vio (schwer, 4), Stephan (Profi, 3). Das Ergebnis ist eine einzige HTML-Datei, die ohne Netz läuft.

## Plan
`docs/AUDIT-UND-PROJEKTPLAN-2026-12-22.md` enthält Audit, Maßnahmen und sieben Pakete. Der Umsetzungsstand steht dort am Anfang.

## Bauen und prüfen
```bash
npm ci
npm run dev                    # Entwicklung auf Port 5000
npm run build:standalone       # dist-standalone/index.html
npm run qa                     # bauen und alle Prüfungen, etwa drei Minuten
npm run qa -- fast             # ohne die langen Durchläufe
npm run qa:bild -- alt.html    # Bildvergleich zweier Fassungen, Bericht in qa-logs/visual
npm run qa:routen              # Wege neu suchen, nötig nach jeder Leveländerung
```
Protokolle liegen in `qa-logs/`.

## Veröffentlichen
Ein Push auf `main` startet `.github/workflows/deploy.yml`: prüfen, dann veröffentlichen. Ist eine Prüfung rot, bleibt die alte Fassung online. Am Pull Request laufen dieselben Prüfungen (`pruefung.yml`). Textpakete `bundle-*.b64` werden weiterhin angenommen.

## Landkarte
| Ort | Inhalt |
|---|---|
| `client/src/game/engine.ts` | Spielschleife, 60 feste Schritte je Sekunde, Anzeige dazwischen interpoliert |
| `client/src/game/engine_internal/` | Zeichnen, Erzeugen, Kollisionen, Verfolgung |
| `client/src/game/heroMotion.ts` | Bewegungslogik der Figur |
| `client/src/game/renderer/heroPaint.ts` | Zeichnen der gemalten Figuren (alle vier und ihre vier Sternkostüme): biegsame Bildstreifen statt Gelenkstücke, Gesichter |
| `client/src/game/renderer/heroPosture.ts` | Haltungen dazu: Schlüsselposen für Lauf, Sprung und alle Aktionen |
| `tools/hero-parts.py` | schneidet eine Figur aus ihren gemalten Posen, erzeugt `attached_assets/rig-*.webp` und `renderer/rig-*.ts` (Python mit pillow, numpy, opencv) |
| `tools/hero-sheet.mjs` | Bogen mit allen Zuständen einer Figur, auch zwei Builds untereinander (`npm run figur:bogen -- lea bogen.png vorher.html nachher.html`) |
| `client/src/game/renderer/heroRig.ts` | alter Zusammenbau, nur noch für die Plüschformen und als Ersatz, bis die Bilder geladen sind |
| `client/src/game/renderer/creatures.ts` | Gegner aus Bildbögen |
| `client/src/game/renderer/worldArt.ts` | gemalte Kulissen und Böden |
| `client/src/game/renderer/backgrounds.ts` | gezeichnete Kulissen, nur noch Überbrückung beim Laden |
| `client/src/game/levels/` | Leveldaten |
| `client/src/game/storage.ts` | Spielstände und Einstellungen |
| `tools/lib/route-bot.js` | spielt Level mit echten Eingaben |
| `archiv/` | nicht mehr benutzte Bilder und Einmal-Skripte, nicht Teil des Spiels |

## Regeln, die Fehler vermeiden
- Kollisionsmaße und Bewegungswerte der Figuren nicht für die Optik ändern. `movement-tests` und `gait.spec.ts` wachen darüber.
- Wer ein Level ändert, sucht die Wege neu, sonst schlägt `world-playthrough` fehl.
- Tests greifen auf `data-testid` zu, nie auf Beschriftungen.
- Bilder werden eingebettet. Obergrenze der HTML-Datei 24 MB, Ziel 20 MB.
- `unlockAllWorlds` in `storage.ts` bleibt bis zur Freigabe an und wird in Paket 6 umgestellt.

# Übergabe: Lea und Fiona im Abenteuerland

Stand: 22.12.2026. Ein Produkt der Bluefield IT Solutions GmbH. Der frühere Stand liegt in `docs/alt/HANDOVER-v357.md`.

## Was es ist
Jump'n'Run im Browser, React, TypeScript und Vite, eigene Canvas-2D-Engine. 20 Welten, vier Figuren: Fiona (leicht, 6 Leben), Lea (mittel, 5), Vio (schwer, 4), Stephan (Profi, 3). Das Ergebnis ist eine einzige HTML-Datei, die ohne Netz läuft.

## Plan
`docs/AUDIT-UND-PROJEKTPLAN-2026-12-22.md` enthält Audit, Maßnahmen und dreizehn Pakete (0 bis 12). Der Umsetzungsstand steht dort am Anfang.

## Bauen und prüfen
```bash
npm ci
npm run dev                    # Entwicklung auf Port 5000
npm run build:standalone       # dist-standalone/index.html
npm run qa                     # bauen und alle Prüfungen, etwa sechs Minuten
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
| `client/src/game/heroMotion.ts` | Bewegungslogik der Figur: alle Übergänge laufen über Federn (`ease`), deren Ziel selbst weich wandert (`aims`), dazu Umdrehen, Tricks, Zeitvertreib, Jubel und Sturz |
| `client/src/game/renderer/heroPaint.ts` | Zeichnen der gemalten Figuren (alle vier und ihre vier Sternkostüme): biegsame Bildstreifen statt Gelenkstücke, Gesichter. Die Figur entsteht auf einer eigenen Fläche, damit Schatten nur auf den Körper fallen |
| `client/src/game/renderer/heroPosture.ts` | Haltungen dazu: Schlüsselposen für Lauf, Sprung und alle Aktionen. `skeleton()` liefert alle Gelenke, Bild und Tests nutzen dieselben Werte |
| `client/src/game/renderer/heroTurn.ts` | Tiefe: rechnet Gelenke und Bilder auf jeden Blickwinkel um (vorn, Seite, hinten). `forms` enthält je Kopf und Kleidungsstück die ausgemessenen Punkte in Bildpixeln; ändert sich eine Vorlage, müssen sie neu gemessen werden. Ansicht: `ONLY=turn COLUMNS=9 node tools/hero-sheet.mjs fiona` |
| `client/src/game/camera.ts` | Kamera. `alignTo` legt die Ansicht je Bild auf das Pixelraster des Geräts. Bildschirmpositionen nicht zusätzlich runden, sonst zittert der Boden gegen die Figur |
| `tools/hero-parts.py` | schneidet eine Figur aus ihren gemalten Posen, erzeugt `attached_assets/rig-*.webp` und `renderer/rig-*.ts` (Python mit pillow, numpy, opencv) |
| `tools/hero-sheet.mjs` | Bogen mit allen Zuständen einer Figur, auch zwei Builds untereinander (`npm run figur:bogen -- lea bogen.png vorher.html nachher.html`) |
| `client/src/game/renderer/heroRig.ts` | alter Zusammenbau, nur noch für die Plüschformen und als Ersatz, bis die Bilder geladen sind |
| `client/src/game/entities/enemies.ts` | alle kleinen Gegner auf der gemeinsamen Klasse `Foe`: Ankündigungszeit (`notice`), Pause (`respite`), Verhalten (`habit`), Rüstung, Abschied. `dice()` ist der eigene Zufall der Gegner |
| `client/src/game/engine_internal/habits.ts` | was ein Gegner je Verhalten tut, dazu Ausweichen und Erschrecken |
| `client/src/game/entities/champion.ts` | **ein Eintrag je Boss**: Name, Bild, Größe, Tempo, Angriffe je Phase |
| `client/src/game/engine_internal/fight.ts` | Ablauf aller Bosskämpfe: Zeichen, Angriff, Lücke |
| `client/src/game/engine_internal/foe_contact.ts` | was bei Berührung von Figur und Gegner passiert |
| `client/src/game/encounters.ts` | Gegner in der Streckenmitte und Bühne des Finales |
| `client/src/game/routine.ts` | Kür mit Reifen in Welt 14 |
| `client/src/game/renderer/creatures.ts`, `finale.ts` | Zeichnen aller Gegner, Bosse, Ankündigungen und Bodenmarken |
| `tools/enemy-sheet.mjs` | Bogen mit allen Zuständen: `node tools/enemy-sheet.mjs bogen.png 6,10 lea`, Bosse mit `--bosse` |
| `client/src/game/renderer/look.ts` | **ein Eintrag je Welt**: Dunst, Ruhe des Hintergrunds, Kantenfarbe, Lichtkante, Wetter, Kulissenteile. Wer eine Welt anders aussehen lassen will, fängt hier an |
| `client/src/game/renderer/vista.ts` | Himmel, Ferne und Nähe aus dem gemalten Bild, dazu Mittelgrund, Lampen und Vordergrund. Das fertige Bild liegt in Bildschirmauflösung bereit und wird nur neu gemalt, wenn sich die Ebenen gegeneinander verschoben haben |
| `client/src/game/renderer/ground.ts`, `jungleRocks.ts` | Boden mit heller Oberkante, Plattformen, Wasser, Lava |
| `client/src/game/renderer/objects.ts` | alle Gegenstände aus `world-objects.webp`: Blöcke, Fahnen, Federn, Stacheln, Röhren, Türen, Seile |
| `client/src/game/renderer/weather.ts` | Lichtstrahlen, Pollen, Glut, Schnee, Blasen je Welt, nach Leistung gestuft |
| `client/src/game/renderer/worldArt.ts` | Auswahl der Szenen und Überblendung, Münzen und Siegel |
| `tools/art/scene_layers.py` | schneidet die Weltbilder in Ebenen und Kulissenteile (`world-depth`, `world-fill`, `world-props`, `propTable.ts`), etwa 20 Sekunden |
| `tools/art/objects.py` | malt den Bogen der Gegenstände (`world-objects.webp`, `objectTable.ts`), etwa 20 Sekunden |
| `tools/contrast-check.mjs` | Graustufentest aller Welten: Boden, Figur, Gegner und Fundstücke gegen den Hintergrund |
| `tools/cold-start.mjs` | zeichnet jede Welt, bevor ihre Bilder geladen sind. Findet Endlosschleifen und Abstürze beim ersten Start |
| `tools/frame-check.mjs` | misst die Zeichenzeit jeder Welt an 14 Stellen und meldet Ausreißer |
| `client/src/game/renderer/backgrounds.ts` | gezeichnete Kulissen, nur noch Überbrückung beim Laden |
| `client/src/game/course/plans.ts` | **ein Eintrag je Welt**: welche Abschnitte die Streckenmitte hat und welches Wunder. Wer eine Strecke ändern will, fängt hier an |
| `client/src/game/course/acts.ts`, `kit.ts`, `devices.ts` | Bauarten der Abschnitte, Werkzeugkasten zum Einrichten (`k.by(…)` gibt je Figur einen Wert), bewegliche Geräte |
| `client/src/game/journey.ts` | Ablauf der Strecke: Rücksetzpunkte, Fahrten, Felder, Wunder, Schwierigkeit je Figur |
| `client/src/game/outfit.ts` | **ganzes Sortiment des Ladens** mit Preisen: Kleidung, Farben, Muster, Zubehör, Gadgets, Begleiter |
| `client/src/game/satchel.ts` | Wirkung der Gadgets im Spiel, Begleiter, Münzgutschrift |
| `client/src/game/grades.ts` | die vier Schwierigkeitsstufen: Leben, Bosstreffer, Texte. `gradeOf(figur)` gibt die gewählte Stufe |
| `client/src/game/gamepad.ts`, `helper.ts` | Controller und Sitzplätze; Funkel, die Figur der zweiten Person |
| `client/src/game/concert.ts` | **Konzerte**: `CONCERTS` enthält je Konzert Lied, Sprungfolge und Bodenhöhe als Text, ein Zeichen je Achtel. `Show` ist der Ablauf ohne Bild und Ton, die Notenmünzen liegen auf dem Weg einer fehlerfreien Probe. Nach jeder Änderung `node tools/concert-check.mjs` |
| `client/src/game/renderer/stage.ts` | Bühne der Konzerte: Scheinwerfer, Publikum, Trommeln, Noten |
| `client/src/game/critters.ts`, `friends.ts` | die zwanzig Freunde gezeichnet; Blase, Mitlaufen, Feier am Ziel. Den Platz der Blase sucht `bubbleSpot` beim Levelstart selbst |
| `client/src/components/game/TreeHouse.tsx`, `ConcertUi.tsx`, `Duo.tsx`, `usePadMenu.ts` | Baumhaus, Konzertanzeige, zu zweit, Menüs mit dem Controller |
| `client/src/components/game/` | Startseite, Levelkarte, Laden, Einstellungen, Rechenaufgabe |
| `client/src/game/music/` | `score.ts` Noten je Welt, `band.ts` Instrumente, `player.ts` Ablauf und Übergänge |
| `tools/course-sheet.mjs` | Bild eines Abschnitts: `node tools/course-sheet.mjs bild.png 10 vio 30 5` |
| `tools/music-check.mjs` | misst Harmonie, Lautstärke und Schleifen aller Stücke |
| `client/src/game/levels/` | Leveldaten |
| `client/src/game/storage.ts` | Spielstände und Einstellungen |
| `tools/lib/route-bot.js` | spielt Level mit echten Eingaben |
| `archiv/` | nicht mehr benutzte Bilder und Einmal-Skripte, nicht Teil des Spiels |

## Regeln, die Fehler vermeiden
- Zeichenschleifen über Kacheln nie rückwärts zählen, wenn das Bild fehlen kann. Genau das hat in Welt 20 eine Endlosschleife erzeugt (behoben, `cold-start` wacht darüber).
- Neue Hintergründe oder hellere Kulissen immer mit `npm run qa -- contrast` prüfen.
- Kein `ctx.filter` je Bild und keine Verläufe je Kachel. Einmal auf eine Fläche malen, danach nur kopieren.
- Kollisionsmaße und Bewegungswerte der Figuren nicht für die Optik ändern. `movement-tests` und `gait.spec.ts` wachen darüber.
- Zufall, der das Verhalten von Gegnern bestimmt, kommt aus `dice()`, nie aus `Math.random()`. Sonst verschieben Funken und Pollen jeden Kampf, und kein Durchlauf ist wiederholbar.
- Hornissen, Quallen und kleine Raumschiffe sind auf Wunsch entfernt. Alte Leveldaten nennen sie noch, sie werden nicht erzeugt.
- Wer ein Level, einen Gegner oder einen Boss ändert, sucht die Wege neu, sonst schlägt `world-playthrough` fehl.
- Findet die Wegsuche nichts, erst `ROUTE_SEED=1` und `ROUTE_BUDGET=80` versuchen, bevor das Level geändert wird.
- Bodenhöhe nie als feste Zahl schreiben, sondern `level.groundRow` oder `floorY` nehmen.
- Kein Level darf ein Gadget voraussetzen. Die Durchläufe spielen ohne.
- Tests greifen auf `data-testid` zu, nie auf Beschriftungen.
- Bilder werden eingebettet. Obergrenze der HTML-Datei 24 MB, Ziel 20 MB.
- Neue Spielstände öffnen die Welten nacheinander (`unlockAllWorlds: false` in `storage.ts`). Bestehende behalten ihre Einstellung, auf der Karte gibt es den Schalter „Alle Welten“. Ab Werk ist der Mathe-Modus an, dort öffnet erst die Rechenaufgabe die nächste Welt. Prüfungen, die eine spätere Welt antippen, müssen den Schalter selbst setzen.

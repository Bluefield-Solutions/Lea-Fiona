# Lea und Fiona im Abenteuerland: Audit, Genrevergleich und Projektplan

Stand: 22.12.2026. Geprüfter Code: `caec8f5` vom 19.12.2026, der letzte Stand auf `main`.
Status dieses Dokuments: **Vorschlag**. Am Spielcode wurde nichts geändert.

Kennzeichnung im Text:

- **[Geprüft]** in dieser Prüfung gemessen, ausgeführt oder im Code nachgelesen
- **[Quelle]** aus einer verlinkten Fremdquelle übernommen
- **[Urteil]** meine Einschätzung
- **[Plan]** Vorschlag, noch nicht umgesetzt
- **[Offen]** nicht geprüft oder nicht entschieden

---

## 1. Ergebnis

**Das Spiel ist technisch und im Umfang weit, aber noch nicht rund.** 20 Welten, vier Figuren, vier Schwierigkeitsstufen, eigene Engine. Titelbild, Gegnerporträts und Hintergrundmalerei sind nah an Kaufqualität. Deutlich schwächer ist das, was man beim Spielen ständig ansieht: die eigene Figur in Bewegung.

Die fünf wichtigsten Befunde:

1. **Die Figuren sehen im Spiel schlechter aus als ihre eigene Vorlage.** Im Projekt liegen je Figur acht gemalte Posen. Das Spiel zerschneidet nur die Standpose und ersetzt Arme und Beine durch einfache Verlaufsflächen. Das lässt sich ohne neue Bilder beheben und ist der stärkste Hebel im ganzen Projekt.
2. **Alle zehn Bonusräume sind derzeit nicht erreichbar.** Die Röhren reagieren seit dem 18.12. nicht mehr auf „runter“.
3. **Das Spiel kann dauerhaft einfrieren.** Ein Zeichenfehler beendet die Spielschleife ohne Rückweg. Im normalen Spiel ist der gefundene Auslöser selten.
4. **Vordergrund und Hintergrund trennen sich zu wenig.** Figuren, Gegner und Plattformen gehen in den detailreichen Hintergründen unter. Echte Tiefenebenen fehlen.
5. **Die Welten unterscheiden sich im Bild stark, im Spielablauf wenig.** 25 feste Bausteine wiederholen sich, dieselbe Verfolgungsbrücke steht in allen 20 Welten, und nur 6 Welten haben einen echten Boss.

**Empfehlung:** Paket 0 (Fehler und Prüfungen) und Paket 1 (Figuren) zuerst, danach Grafik, Gegner, Leveldesign, Feinschliff. Paket 0 und 1 brauchen keine Zulieferung.

### Umsetzungsstand

| Punkt | Stand |
|---|---|
| B1 Röhren | behoben und geprüft, alle zehn Räume hin und zurück mit vier Figuren |
| B2 Einfrieren | behoben und geprüft, auch mit absichtlich ausgelöstem Zeichenfehler |
| B3 Prüfungen | `npm run qa` läuft vor jeder Veröffentlichung. Rückbau von B1 macht die Prüfung rot |
| B4 Dokumentation | Übergabe, README und Änderungsprotokoll neu |
| B5 Alle Welten offen | umgestellt nach E6: Neue Spielstände öffnen die Welten nacheinander. Bestehende Spielstände behalten ihre Einstellung, der Schalter „Alle Welten“ auf der Karte bleibt |
| **B6 Welt 16 nicht zu schaffen** | **im Audit übersehen**, behoben und geprüft. Der Boss stand 18 Pixel im Boden, wurde hinter die Bosssperre geschoben, und das Ziel blieb für alle vier Figuren verschlossen. Die Angabe „80 von 80 erreichbar“ in Abschnitt 2.3 war nur gerechnet und kannte die Sperre nicht |
| O1 Welten-Durchlauf | geklärt: Die Wege stammten vom 16.12., die Level wurden am 18.12. verlängert. Kein Spielfehler. Neue Wege gesucht, 80 von 80 Durchläufen erreichen die Flagge |
| Paket 1, Lea | umgesetzt, geprüft und freigegeben, danach mit der zweiten Runde weiter überarbeitet. Arme, Beine, Haare und Kleidung sind aus den gemalten Posen geschnitten und biegen sich ohne Gelenknaht. Neue Haltungen für 29 Zustände, fünf Gesichter, eigenes Turnkostüm. Das Vorberechnen einzelner Phasen (1.10) entfällt, weil die Zeichenzeit je Figur in der Größenordnung des alten Stands bleibt (gemessen 1,4 bis 2,3 ms statt 1,1 bis 2,9 ms, Browser ohne Grafikkarte) |
| Paket 1, Fiona, Vio, Stephan | erste Runde umgesetzt, am 22.12.2026 nicht freigegeben: flüssiger, schöner, mehr Bewegungen, Schulter nach hinten. Je Figur auch das Sternkostüm mit eigener Requisite. Ein gemaltes Schreckgesicht gibt es nur für Lea und Fiona, für Vio und Stephan ist es abgeleitet |
| Paket 1, zweite Runde, alle vier | nicht freigegeben, durch die dritte Runde ergänzt. Vergleichsbögen: [Lea](figuren/lea-vergleich.webp), [Fiona](figuren/fiona-vergleich.webp), [Vio](figuren/vio-vergleich.webp), [Stephan](figuren/stephan-vergleich.webp). Auf einer festen Teststrecke von 340 Bildern hatten Hüfte und Hals je Figur 9 bis 12 harte Rucke, jetzt keinen. Zeichenzeit je Figur 2,5 bis 3,3 ms statt 1,4 bis 2,2 ms (Browser ohne Grafikkarte, dreifache Pixeldichte) |
| Paket 1, dritte Runde, Tiefe und Drehung | nicht freigegeben, durch die vierte Runde ergänzt. Drehung durch die Vorderansicht, Rückansicht in der Pirouette, Rundung durch Licht und Schatten. Zeichenzeit je Figur 2,8 bis 4,0 ms statt 2,6 bis 3,1 ms, in der Wende für wenige Bilder 3,7 bis 5,6 ms (Browser ohne Grafikkarte, dreifache Pixeldichte). Alle 128 Ansichten der Welten unverändert |
| Paket 1, vierte Runde, rundere Bewegung | freigegeben am 22.12.2026 und auf den Arbeitszweig geladen, noch nicht live. Ursache im Spiel selbst behoben: Bei gleichmäßigem Lauf schwankte der Schritt der Figur gegen den Boden zwischen 2,63 und 4,37 px (60 Hz) und zwischen 1,00 und 2,29 px (120 Hz), jetzt immer 3,50 und 1,75 px. Auf einer festen Teststrecke von 420 Bildern sanken die Rucke im Mittel der vier Figuren an den Händen um rund ein Drittel, an Hüfte, Hals, Knien und Füßen um rund ein Viertel. Zeichenzeit je Figur 2,5 bis 3,1 ms (Browser ohne Grafikkarte). Auf einem echten iPhone nicht geprüft |
| Paket 2, Grafik, Licht, Lesbarkeit | umgesetzt und geprüft, nicht freigegeben. Vergleich: [alle 20 Welten](grafik/welten-vergleich.webp). Graustufentest: vorher lagen 37 von 79 Messwerten unter der Grenze, jetzt bestehen alle 20 Welten (Grenzen: Boden 80, Figur 70, Gegner 65, Fundstücke 70 Prozent der Umrisspunkte heben sich ab). Zeichenzeit je ganzem Bild über alle Welten im Mittel 15,1 ms statt 14,9 ms bei 44 Prozent mehr Bildpunkten, die langsamsten 5 Prozent 25,4 ms statt 22,1 ms (Browser ohne Grafikkarte, Leistungsstufe Mitte). Deutlich langsamer sind Welt 1 (20,5 statt 12,4 ms) und Welt 3 (24,7 statt 12,3 ms). Offen: Nachweis von 60 Bildern je Sekunde auf einem echten iPhone. Gezeichnet statt gemalt bleiben Tastatur und Cockpit-Zubehör in Welt 20. Dateigröße 21,4 MB, Grenze 24, Ziel 20 |
| Lea als Turnerin (Zusatzwunsch) | umgesetzt und geprüft, nicht freigegeben. Spagatsprung, Rad, Überschlag, Handstand, Salto am Ziel mit Landepose |
| Paket 3, Gegner und Bosse | umgesetzt und geprüft (alle 16 Pflichtprüfungen grün), nicht freigegeben. Bögen: [Gegner](gegner/gegner.webp), [Bosse](gegner/bosse.webp). Prüfergebnis und Abweichungen in Abschnitt 10 |
| Paket 4, Leveldesign und Laden | umgesetzt und geprüft (alle 16 Pflichtprüfungen grün), nicht freigegeben. Bilder: [Strecken](strecken/strecken.webp). Ergebnis in Abschnitt 12 |
| Paket 5, Spielgefühl, Musik, Menüs | umgesetzt und geprüft, nicht freigegeben. Musik und Klänge sind gemessen, aber von niemandem angehört |
| Paket 6, Abnahme | Prüfläufe und Dokumentation fertig. Am 22.12.2026 zur Veröffentlichung freigegeben. Offen: echtes iPhone, Spieltest mit Kindern |
| Paket 7, fairer für Kinder | umgesetzt und geprüft, nicht freigegeben. Rechnen ohne Verlust, Schwierigkeit frei wählbar, Spielstand sichern, mildere Jagden |
| Pakete 8 bis 12, Spielspaß | umgesetzt und geprüft, nicht freigegeben. Controller, zu zweit, Konzerte, Freunde, Wunder, Bosse. Ergebnis in Abschnitt 14 |

Abschnitt 2 beschreibt den Stand vor dieser Umsetzung.

---

## 2. Letzter Stand

### 2.1 Was seit August passiert ist [Geprüft, Git-Verlauf]

| Datum | Inhalt |
|---|---|
| 27.08. | letzter Paket-Upload, Build 7,1 MB |
| 16.12. | 20 Welten, vier Figuren, neue mobile Grafik, Geheimräume abgedichtet |
| 18.12. | Gelenkfiguren, vier Spezialbewegungen, gelenkige Gegner, vier Schwierigkeitsstufen, Weltereignisse mit Musik |
| 19.12. | Brückenrennen, Bosswellen, Lichtstimmung, Daumenrad, Kollisions- und Menükorrekturen |

### 2.2 Kennzahlen [Geprüft]

| Kennzahl | Wert |
|---|---|
| Welten / Figuren | 20 / 4 (Fiona leicht, Lea mittel, Vio schwer, Stephan Profi) |
| Levelbreite | 420 bis 662 Kacheln, Höhe nur 20 bis 24 |
| Code | rund 57.000 Zeilen TypeScript, eigene Canvas-2D-Engine |
| Größte Dateien | `backgrounds.ts` 7.584, `render.ts` 3.939, `engine.ts` 2.848, `enemies-extra.ts` 2.663, `game.tsx` 2.398 Zeilen |
| Fertige HTML-Datei | 23,94 MB, komprimiert 17,35 MB |
| Bildgröße auf simuliertem iPhone | gerechnet 1055 × 488, Display 2532 × 1170 |

Größte Posten in der HTML-Datei: Weltbilder 7,19 MB, Dschungelbilder 5,14 MB, alte Sprites 3,45 MB, Gegnerbögen 3,1 MB, Musik 1,67 MB.

### 2.3 Prüfläufe

| Prüfung | Ergebnis | Bedeutung |
|---|---|---|
| Typprüfung, Build | bestanden | baut fehlerfrei |
| Erreichbarkeit 20 Welten × 4 Figuren | 80 von 80 | rechnerisch lösbar, kein echtes Durchspielen |
| Bewegungswerte | 22 von 22 | Sprunggefühl aus dem August-Audit ist korrigiert |
| Browser-Tests | **35 von 40** | 1 echter Fehler (Röhre), 4 veraltete Tests |
| Figurenübergänge | **Fehler** | Röhre versagt in allen 10 Röhrenwelten |
| Bonusräume durchspielen | **Fehler** | gleiche Ursache |
| Blockabstände | **Fehler** | Absturz beim Zeichnen (B2) |
| Mobilqualität, Dschungel-Durchlauf, Dschungel-Qualität | **laufen nicht** | suchen alte Beschriftungen, prüfen also nichts mehr |
| Welten-Durchlauf | **bricht ab** | siehe O1 in Abschnitt 9 |
| Aufnahmen aller 20 Welten | keine Skriptfehler | nach Umgehung von B2 |

**Was ich nicht prüfen konnte [Offen]:** Bildrate, Wärme und Daumengefühl auf einem echten iPhone, Klang nach Gehör, ein vollständiges Durchspielen von Hand.

### 2.4 Bestätigte Fehler [Geprüft]

**B1: Röhren reagieren nicht, zehn Bonusräume sind unerreichbar.**
Betroffen: Welt 1, 4, 5, 6, 7, 9, 13, 14, 15, 16. In `client/src/game/engine.ts:1723` muss die senkrechte Geschwindigkeit unter 1 liegen. Unmittelbar vorher rechnet die Schwerkraft auch im Stehen 1,02 dazu, die Bedingung ist also nie erfüllt. Mit testweise verringerter Schwerkraft funktionieren alle zehn. Am 16.12. und am frühen 18.12. ging es noch. Als Auslöser kommt nach dem Code die Schwerkraft-Änderung in `60bfae3` in Frage; diesen Stand habe ich nicht einzeln gebaut. Die Rückröhren hängen an derselben Bedingung.

**B2: Zeichenfehler friert das Spiel ein.**
In `drawTerrainBand` (`client/src/game/engine_internal/render.ts`, etwa Zeile 3255 bis 3310) entstehen Lücken im Bodenspeicher, wenn die Kamera weit springt. Beim nächsten Levelwechsel greift der Code auf eine Lücke zu. Weil die Spielschleife keinen Fehler abfängt, bleibt das Bild stehen.

**B3: Die Prüfungen schützen nicht.**
Mehrere Prüfwerkzeuge sind veraltet, und die Veröffentlichung läuft ganz ohne Tests (`.github/workflows/deploy.yml`). Deshalb ist B1 unbemerkt live gegangen.

**B4: Die Dokumentation ist veraltet.**
`HANDOVER.md` nennt 13 Welten, das README Version 324, das Änderungsprotokoll endet bei 389. Im Hauptordner liegen zahlreiche Einmal-Skripte und eine zweite `deploy.yml`.

**B5: Alle Welten sind ab Werk freigeschaltet.**
`unlockAllWorlds` steht in `client/src/game/storage.ts:172` auf `true`. Laut `HANDOVER.md` ist das eine Entwicklungshilfe, die vor einer Veröffentlichung zurückgesetzt werden soll. Ein Fortschritt von Welt zu Welt entsteht so nicht (Entscheidung E6).

---

## 3. Vergleich mit den Besten des Genres

### 3.1 Maßstab

| Vorbild | Was dort den Unterschied macht | Beleg |
|---|---|---|
| Super Mario Bros. Wonder | mehr als doppelt so viele Gelenke und Animationen wie im Vorgänger | [Nintendo Everything](https://nintendoeverything.com/?p=818571) |
| Super Mario Bros. Wonder | Figuren und Gegner zeigen durch Mimik und Bewegung ihren Zustand, jeder Kurs hat eine Überraschung | [Nintendo, Ask the Developer](https://www.nintendo.com/sg/interview/aqmx/02.html) |
| Rayman Legends | Licht hebt Figuren hervor oder macht sie zur Silhouette, gelobtes Leveldesign | [Wikipedia](https://en.wikipedia.org/wiki/Rayman_Legends), [UbiArt](https://en.wikipedia.org/wiki/UbiArt_Framework) |
| Ori and the Will of the Wisps | Lesbarkeit als Kernfrage der Grafik | [GDC Vault](https://www.gdcvault.com/play/1027375/contactUs), [TheGamer](https://www.thegamer.com/ori-and-the-will-of-the-wisps-art-interview/) |
| Super Mario 3D Land/World | eine Mechanik je Level in vier Schritten: einführen, steigern, wenden, abschließen | [Engadget](https://www.engadget.com/2015/03/17/super-mario-3d-world-design/), [Nintendo Life](https://www.nintendolife.com/news/2012/04/super_mario_3d_land_director_shares_level_design_inspirations) |

Donkey Kong Country: Tropical Freeze (Dramaturgie, Musik), Celeste (Steuerung) und Kirby (Zugänglichkeit) ziehe ich aus eigener Kenntnis heran, ohne Beleg.

### 3.2 Bewertung [Urteil]

Skala 1 bis 10. 10 entspricht den Vorbildern. Die Noten sind meine Einschätzung aus Code und Aufnahmen, keine Messwerte.

| Bereich | Heute | Ziel | Hauptgrund |
|---|---:|---:|---|
| Umfang und Abwechslung der Schauplätze | 8 | 8 | 20 sehr verschiedene Welten |
| Steuerung, Sprungwerte | 7 | 9 | Werte stimmen, Gerätetest fehlt |
| Hintergrundmalerei | 7 | 8 | schön, aber unscharf und nur eine Ebene |
| Gegner, Aussehen | 7 | 9 | starke Porträts, eine Pose je Gegner |
| Gegner, Verhalten | 4 | 8 | Ankündigung, Angriff und Treffer ohne eigene Posen |
| **Figuren, Aussehen im Spiel** | **4** | **9** | künstliche Gliedmaßen, sichtbare Nähte |
| **Figuren, Bewegung** | **5** | **9** | gute Logik, kurze Schritte, starrer Rumpf |
| Lesbarkeit und Tiefe | 4 | 9 | zu wenig Trennung von Figur und Grund |
| Leveldesign | 5 | 8 | Bausteine statt Idee je Level |
| Bosse und Höhepunkte | 4 | 8 | 6 von 20 Welten |
| Musik und Klang | 5 | 8 | vier Welten ohne eigene Musik, Klang nicht angehört |
| Menüs und Anzeigen | 6 | 8 | uneinheitliche Schrift, Einblendung verdeckt Figur |
| Technische Zuverlässigkeit | 5 | 9 | B1 bis B3 |

---

## 4. Befunde im Einzelnen

### 4.1 Figuren

![Vorlage und Spiel im Vergleich](audit-2026-12-22/figuren-vorlage-gegen-spiel.jpg)

Zeile 1 und 3: vorhandene Vorlagen. Zeile 2 und 4: dieselben Figuren im laufenden Spiel. Die leichte Durchsichtigkeit im Spiel stammt aus meinem Testaufbau (Unverwundbarkeit) und zählt nicht als Mangel.

- **[Geprüft]** `heroRig.ts` schneidet alle Teile aus einer einzigen Standpose. Oberschenkel, Unterschenkel und Arme sind künstliche Verlaufsflächen von 48 × 100 Pixeln.
- **[Geprüft]** `attached_assets/jungle-heroes.webp` enthält je Figur Stand, zwei Laufposen, zwei Zwischenposen, Sprung, Landung und Hocke. Im Spiel wird nur der Stand genutzt.
- **[Geprüft]** Ein fester Kopf je Figur. Außer dem Lidschlag gibt es keine Mimik.
- **[Urteil]** Die Beine sind zu kurz, der Schritt streckt sich nie ganz, der Rumpf bleibt steif. Der hintere Arm wirkt braungrau. An Shirt und Hose sieht man Nähte. Der Sprung ähnelt dem Lauf.
- **[Geprüft]** In der Ruhe sind zehn Aufnahmen über 140 Takte praktisch gleich.
- **[Urteil]** Die Bewegungslogik dahinter ist gut: Fußaufsatz, Balance, nachschwingende Haare, eigene Gesten je Figur. Sie kann bleiben.
- **[Geprüft, gerechnet]** Die Auflösung der Vorlagen reicht. Eine normale Figur ist auf dem simulierten iPhone rund 310 Gerätepixel hoch, eine Vorlagenzelle 320 Pixel. Nur die vergrößerte Figur läge mit rund 370 Pixeln darüber.

![Bewegungsablauf Lea](audit-2026-12-22/bewegung-lea.jpg)

### 4.2 Gegner und Bosse

![Gegner](audit-2026-12-22/gegner.jpg)

- **[Geprüft]** Jeder Gegner ist ein gemaltes Bild, zerlegt in zwei bis fünf starre Teile, dazu Stauchen und Neigen. Eigene Bilder für Angriff, Treffer und Niederlage fehlen.
- **[Geprüft]** Grundtypen wie Läufer, Panzerträger und Fledermaus kehren in fast allen Welten in anderer Verkleidung wieder.
- **[Geprüft]** Gegnerdichte je 100 Kacheln: 0,2 (Alien) bis 5,8 (Vulkan), ohne ansteigende Linie. Welt 14 hat 1,1, Welt 8 hat 5,8.
- **[Geprüft]** Echte Bosse nur in Wald, Australien, Bluefield, Drache, Stadt und Alien.

### 4.3 Grafik und Lesbarkeit

![Welt 1](audit-2026-12-22/welt-01.jpg)
![Welten 16 bis 20](audit-2026-12-22/welten-16-20.jpg)

Weitere Übersichten: [Welten 2 bis 5](audit-2026-12-22/welten-02-05.jpg), [6 bis 10](audit-2026-12-22/welten-06-10.jpg), [11 bis 15](audit-2026-12-22/welten-11-15.jpg). Die Figuren je Welt habe ich für die Aufnahmen durchgewechselt; der Levelname oben im Bild stimmt dort nicht, weil ich die Menüs umgangen habe.

- **[Geprüft]** Der Hintergrund ist ein einziges Bild, das über das ganze Level geschoben wird. Dazu kommt eine blasse Zwischenebene, die in allen Welten gleich aufgebaut ist.
- **[Geprüft]** Die meisten Weltbilder sind nur etwa 418 Pixel hoch, das Display hat 1170. Sie werden also fast dreifach vergrößert.
- **[Geprüft]** Das Spiel rechnet auf dem Handy mit 1,25- bis höchstens 1,5-facher Auflösung, der Boden sogar mit einfacher.
- **[Urteil]** Am schlechtesten lesbar: Vulkan, Schloss, Unterwasser, Weltraum, Drachenhöhle und die Stadt bei Dämmerung.
- **[Urteil]** Gemalte und einfache Vektorobjekte stehen nebeneinander: blaue Notenscheiben, Pfeile, Aufzüge, Stacheln, Fahnen, Kisten sowie die braunen Plattformen und gelben Münzen in Welt 20.

### 4.4 Leveldesign

- **[Geprüft]** 25 Bausteintypen mit fester Form, jeweils 42 Kacheln breit. „Tempo“ kommt zehnmal vor, „Wind“ und „Prismen“ je neunmal.
- **[Geprüft]** Die Verfolgungsbrücke steht unverändert in allen 20 Welten.
- **[Geprüft]** Fast alles verläuft waagerecht.
- **[Urteil]** Einzelne Welten haben eine starke eigene Idee, vor allem das Sternenklavier in Welt 20. Meist fehlt der Bogen aus Einführen, Steigern, Wenden und Abschluss.

### 4.5 Klang, Menüs, Bedienung

- **[Geprüft]** Wald, Stadt, Urlaub und Alien haben keine eigene Musikschleife, dort spielt der einfache Ersatzklang.
- **[Geprüft]** Die Levelkarte liegt 1,2 Sekunden mitten im Bild und verdeckt die Figur, während das Spiel schon läuft.
- **[Geprüft]** Schrift in der Anzeige 12 Pixel, obere Tasten 42 × 42, fünf Aktionstasten plus Daumenrad.
- **[Urteil]** Schreibmaschinenschrift und Emoji-Symbole passen nicht zum hochwertigen Titelbild. „+100“-Texte überlagern sich.

---

## 5. Projektplan: sieben große Pakete

Umfang ist relativ angegeben: M, L, XL. Alle Pakete sind **vorgeschlagen**, keines ist begonnen.

| Paket | Inhalt | Umfang | Setzt voraus | Zulieferung nötig |
|---|---|---|---|---|
| 0 | Fundament: Fehler, Prüfungen, Aufräumen | M | nichts | nein |
| 1 | Figuren | XL | 0 | nein |
| 2 | Grafik, Licht, Lesbarkeit | XL | 0 | nein, neue Hintergründe optional |
| 3 | Gegner und Bosse | XL | 1 (Technik), 2 (Licht) | nein |
| 4 | Leveldesign aller 20 Welten | XL | 0, 3 | nein |
| 5 | Spielgefühl, Musik, Menüs | L | 1 bis 4 | nein, Musik nach Gehör freigeben |
| 6 | Abnahme und Freigabe | M | alle | **ja: Test auf deinem iPhone** |

### Paket 0: Fundament

**Ziel:** Keine bekannten Fehler, und kein neuer Fehler geht mehr unbemerkt live.

| Nr. | Maßnahme |
|---|---|
| 0.1 | B1 beheben: Geschwindigkeit vor der Schwerkraft prüfen, Hin- und Rückröhre. Test für alle zehn Räume |
| 0.2 | B2 beheben: Lücken im Bodenspeicher absichern. Spielschleife fängt Fehler ab, protokolliert sie und läuft weiter |
| 0.3 | Vier veraltete Browser-Tests und drei blinde Prüfwerkzeuge auf stabile Kennungen umstellen |
| 0.4 | Abbruch im Welten-Durchlauf klären und die aufgezeichneten Wege erneuern |
| 0.5 | Tests vor jede Veröffentlichung schalten. Schlägt etwas fehl, wird nicht veröffentlicht |
| 0.6 | Bildvergleich einführen: feste Aufnahmen aller Welten und Figurenposen, Abweichungen werden sichtbar |
| 0.7 | Alte Sprites auf Nutzung prüfen und nur nachweislich ungenutzte entfernen |
| 0.8 | Hauptordner aufräumen, `HANDOVER.md`, README und Änderungsprotokoll auf Stand bringen |

**Fertig, wenn:** alle Prüfungen grün sind, alle zehn Bonusräume hin und zurück funktionieren, ein absichtlich ausgelöster Zeichenfehler das Spiel nicht anhält und ein roter Test die Veröffentlichung stoppt.

### Paket 1: Figuren

**Ziel:** Die Figur im Spiel sieht aus wie ihre gemalte Vorlage, in jeder Bewegung.

**Lösungsweg [Plan]:** Bewegungslogik behalten, Bildmaterial und Zusammenbau ersetzen. Arme, Beine und Rumpf werden aus den acht gemalten Posen gewonnen. Die Posen dienen als Zielhaltungen, dazwischen wird weich übergeblendet. Die Bewegungsphasen werden je Figur beim Laden vorberechnet, damit das Handy sie nur noch zeichnen muss.

| Nr. | Maßnahme |
|---|---|
| 1.1 | Gemalte Teile je Figur ausschneiden: Oberarm, Unterarm mit Hand, Oberschenkel, Unterschenkel, Schuh, jeweils gestreckt und gebeugt |
| 1.2 | Gelenke weich verformen, überlappende Stoffkanten an Schulter, Hüfte und Knie. Keine sichtbaren Nähte |
| 1.3 | Rumpf beweglich machen: Schulter und Hüfte drehen gegeneinander, Vorlage beim Rennen, Strecken im Sprung |
| 1.4 | Laufzyklus an den gemalten Schlüsselposen ausrichten: volle Streckung, klare Flugphase, Fuß rutscht nicht |
| 1.5 | Sprung in fünf Phasen: Ausholen, Abstoß mit Faust, Scheitel, Fallen mit ausgebreiteten Armen, Landung mit Nachfedern |
| 1.6 | Eigene Haltungen für Bremsen, Rutschen, Wand, Schwingen, Schwimmen, Ducken, Treffer, Sieg |
| 1.7 | Gesichter: Gesichtsvarianten der acht Posen nutzen, dazu Blinzeln, Blickrichtung, Anstrengung, Freude, Schreck |
| 1.8 | Hintere Gliedmaßen kühler und dunkler in der eigenen Farbe statt braungrau, Lichtkante aus der Weltstimmung |
| 1.9 | Ruhe beleben: Atmen, Gewicht verlagern, Umsehen, zwei Gesten je Figur |
| 1.10 | Charakter je Figur: Fiona hüpfend, Lea flink, Vio elegant, Stephan kräftig |
| 1.11 | Alle Kostüme und Stärken nachziehen: groß, Feuer, Umhang, Stern |

**Fertig, wenn:** auf einem Vergleichsbogen (Vorlage neben Spiel, vier Figuren, alle Zustände) keine Nähte und keine künstlichen Glieder mehr zu sehen sind, der Standfuß beim Laufen höchstens einen Pixel wandert, alle Bewegungswerte unverändert bestehen und **du den Bogen freigegeben hast**.

**Risiko:** In den Vorlagen verdeckte Körperstellen müssen ergänzt werden. Zuerst wird Lea vollständig gebaut, dann werden die anderen drei übertragen.

### Paket 2: Grafik, Licht, Lesbarkeit

**Ziel:** In jeder Welt erkennt man in einer halben Sekunde Figur, Gefahr, Boden und Ziel.

| Nr. | Maßnahme |
|---|---|
| 2.1 | Vier Tiefenebenen je Welt: Himmel, Ferne, Mitte, Vordergrund. Gewonnen aus vorhandenen Bildern und passenden Silhouetten |
| 2.2 | Hintergrund in Helligkeit und Sättigung zurücknehmen, Spielebene anheben. Regel gilt für alle 20 Welten |
| 2.3 | Lichtkante um Figuren, Gegner und Sammelobjekte in der Farbe der Welt |
| 2.4 | Klare helle Oberkante für jede begehbare Fläche, eigene Kennfarbe für Gefahr |
| 2.5 | Boden in Geräteauflösung berechnen, Handy-Auflösung stufenweise bis 2-fach, automatisch nach Leistung |
| 2.6 | Alle Vektorobjekte im gemalten Stil neu zeichnen: Noten, Pfeile, Aufzüge, Stacheln, Fahnen, Kisten, Plattformen, Münzen |
| 2.7 | Wasser, Lava, Nebel, Lichtstrahlen und Wetter je Welt, mit Leistungsgrenze |
| 2.8 | Laternen und Zwischenebene je Welt individuell statt überall gleich |

**Fertig, wenn:** ein Graustufentest in allen 20 Welten einen festgelegten Mindestkontrast zwischen Spielebene und Hintergrund zeigt, kein Vektorobjekt alten Stils übrig ist und die Zeichenzeit auf dem iPhone 60 Bilder pro Sekunde erlaubt.

**Grenze:** Ebenen, Kontrast und Boden kann ich selbst verbessern. Wirklich scharfe Weltbilder brauchen neue, höher aufgelöste Malereien (Entscheidung E1).

### Paket 3: Gegner und Bosse

**Ziel:** Jeder Gegner kündigt an, handelt, reagiert und verschwindet mit Charakter.

| Nr. | Maßnahme |
|---|---|
| 3.1 | Fünf Zustände für jeden Gegner: Ruhe, Ankündigung, Angriff, Treffer, Niederlage |
| 3.2 | Technik aus Paket 1 übernehmen: weiche Gelenke, Blick zur Figur, Gesichtsreaktion |
| 3.3 | Feste Ankündigungszeit vor jedem Angriff, je Schwierigkeitsstufe abgestuft |
| 3.4 | Je Welt mindestens ein Gegner mit eigenem Verhalten statt nur neuer Verkleidung |
| 3.5 | Gegner reagieren aufeinander und auf die Umgebung: Kanten, Wasser, Wind, Musik |
| 3.6 | Ein Finale in den 14 Welten ohne Boss (Abschnitt 6) |
| 3.7 | Alle Bosse mit drei Phasen, klarer Lücke zum Treffen und eigener Niederlage |
| 3.8 | Gegnerdichte als ansteigende Linie über die Welten, ruhigere Abschnitte bewusst gesetzt |

**Fertig, wenn:** jeder Gegner alle fünf Zustände auf dem Prüfbogen zeigt, kein Angriff ohne Ankündigung kommt, alle 20 Welten einen Höhepunkt haben und jeder Boss mit allen vier Figuren im automatischen Durchlauf besiegt wird.

### Paket 4: Leveldesign

**Ziel:** Jede Welt hat eine Idee, an die man sich erinnert.

| Nr. | Maßnahme |
|---|---|
| 4.1 | Je Welt eine Leitmechanik in vier Schritten nach Abschnitt 6 |
| 4.2 | Bausteine variabel machen: Länge, Höhe, Spiegelung, Kombination. Dieselbe Form höchstens zweimal im Spiel |
| 4.3 | Verfolgungsbrücke auf sechs Welten beschränken und dort jeweils eigen gestalten |
| 4.4 | Höhe nutzen: in mindestens zehn Welten ein senkrechter Abschnitt |
| 4.5 | Je Welt drei Geheimnisse, ein alternativer Weg und ein lohnender Bonusraum |
| 4.6 | Rhythmus aus Spannung und Ruhe, Rücksetzpunkte vor schweren Stellen |
| 4.7 | Je Welt ein Überraschungsmoment, der die Regeln kurz ändert |
| 4.8 | Schwierigkeit je Figur über Hilfen und Wege abstufen, nicht nur über Zahlen |

**Fertig, wenn:** alle 80 Kombinationen rechnerisch erreichbar **und** im automatischen Durchlauf gespielt sind, jede Welt ihre vier Schritte im Levelplan ausweist und keine Bausteinform öfter als zweimal vorkommt.

### Paket 5: Spielgefühl, Musik, Menüs

| Nr. | Maßnahme |
|---|---|
| 5.1 | Eigene Musik für Wald, Stadt, Urlaub und Alien |
| 5.2 | Musik reagiert: zusätzliche Stimmen bei Gefahr, Boss und Geheimnis |
| 5.3 | Klang je Untergrund, Figur und Gegner, Lautstärken angleichen |
| 5.4 | Treffer, Landung und Sammeln in Bild, Klang und Kamera aufeinander abstimmen |
| 5.5 | Levelkarte neu: am Rand oder vor Spielbeginn, nie über der Figur |
| 5.6 | Eine Schriftfamilie passend zum Titelbild, gezeichnete Symbole statt Emojis, Anzeige mindestens 14 Pixel |
| 5.7 | Meldungen in einer Warteschlange, Punktetexte zusammenfassen |
| 5.8 | Aktionstasten nur zeigen, wenn die Fähigkeit verfügbar ist. Alle Tasten mindestens 44 Pixel |
| 5.9 | Weltkarte, Übergänge und Siegesszene im Stil des Titelbilds |

**Fertig, wenn:** jede Welt eigene Musik hat, zu keinem Zeitpunkt ein Fenster die spielende Figur verdeckt und keine Beschriftungen überlappen.

### Paket 6: Abnahme und Freigabe

| Nr. | Maßnahme |
|---|---|
| 6.1 | Gesamter Prüflauf: Tests, 20 Welten × 4 Figuren, alle Bosse, alle Bonusräume |
| 6.2 | Bildvergleich vorher und nachher für alle Welten und Figuren |
| 6.3 | Test auf deinem iPhone: Bildrate, Wärme, Daumen, Ton, 20 Minuten am Stück |
| 6.4 | Spieltest mit Kindern im Zielalter: Wo hängen sie, wo lachen sie, wo legen sie weg? |
| 6.5 | Freischaltung der Welten nach E6 umstellen |
| 6.6 | Nachbessern, Dokumentation, Freigabe durch dich, dann Veröffentlichung |

---

## 6. Leitideen für alle 20 Welten [Plan]

„Dichte“ sind die gemessenen Gegner je 100 Kacheln. Alle Ideen und Finale sind Vorschläge. Bei den Welten mit vorhandenem Boss wird dieser überarbeitet.

Gemalte Vorlagen für mehrere neue Finale liegen schon vor: Affe, Krabbe, Gewitterwolke, Lavawesen, Schneeriese (Bild in 4.2). Sie sind je rund 256 Pixel groß. Das reicht für Bosse bis etwa zur doppelten Figurengröße, darüber werden sie unscharf. Für Kuscheltier-König, Kristallwächter, Krake, Kometenschiff und Schulroboter ist zuerst zu prüfen, welche vorhandene Vorlage passt.

| Welt | Dichte | Leitmechanik | Einführen, steigern, wenden | Finale |
|---|---:|---|---|---|
| 1 Dschungel | 1,6 | Lianen | Schwung über Wasser, Lianenkette, Liane reißt und wird zur Rutsche | neu: großer Affe wirft Früchte |
| 2 Plüsch | 2,3 | federnde Kissen | einfache Höhe, Rhythmus, Kissen kippen | neu: Kuscheltier-König |
| 3 Wald | 3,5 | wachsende Pflanzen | Ranke wächst, Baumkrone als Weg, Baum fällt | Hirsch, überarbeitet |
| 4 Höhle | 4,0 | Licht und Dunkel | Kristall leuchtet, Licht tragen, Licht macht Boden sichtbar | neu: Kristallwächter |
| 5 Himmel | 2,8 | Wind | Auftrieb, Gegenwind, Wind dreht auf Schalter | neu: Gewitterwolke |
| 6 Strand | 1,8 | Ebbe und Flut | Wasser steigt langsam, Weg nur bei Ebbe, Flut trägt nach oben | neu: Riesenkrabbe |
| 7 Australien | 3,6 | Tempo und Hüpfen | Anlauf, Schluchten, Känguru als Reittier | Schlange, überarbeitet |
| 8 Vulkan | 5,8 | steigende Lava | Lavastöße, Schollen, senkrechte Flucht | neu: Lavariese |
| 9 Eis | 3,9 | Rutschen | glatter Boden, Tempo mitnehmen, Eis bricht | neu: Schneeriese |
| 10 Schloss | 2,7 | Spiegel | Spiegelbild zeigt Weg, spiegelt Bewegung, Seitenwechsel | neu: Zauberer mit Spiegelbildern |
| 11 Unterwasser | 4,3 | Strömung | Luftblasen, Strudel, Strömung kehrt sich um | neu: Krake |
| 12 Weltraum | 5,2 | Schwerkraft | weite Sprünge, Planetenbahnen, Boden wird Decke | neu: Kometenschiff |
| 13 Schule | 4,0 | Stundenplan | Pausengong ändert Räume, Zeitfenster, Schule im Rückwärtsgang | neu: Riesen-Hausmeisterroboter |
| 14 Turnen | 1,1 | Übungen verketten | Reck, Ringe, Kür ohne Bodenkontakt | neu: Kürfinale nach Punkten, ohne Gegner |
| 15 Trampolin | 4,5 | Sprunghöhe | Höhe aufbauen, Ziele in der Luft, Trampoline bewegen sich | neu: Sprungduell |
| 16 Bluefield | 4,5 | Schaltkreise | Schalter, Fließband, zwei Kreise gleichzeitig | vorhandener Boss, überarbeitet |
| 17 Drache | 3,3 | schlafender Drache | leise gehen, Feueratem ausnutzen, Drache erwacht und trägt | Drache, überarbeitet |
| 18 Stadt | 3,4 | Dächer und Bahn | Dachsprünge, fahrende Bahn, Stromausfall | Ratte, überarbeitet |
| 19 Urlaub | 2,6 | Reise | Berg, Insel und Küste mit je eigener Bewegung | neu: Möwe klaut das Gepäck |
| 20 Alien | 0,2 | Sternenklavier | Töne nachspielen, Melodie öffnet Weg, Klavier gegen den Boss | vorhandener Boss, überarbeitet |

---

## 7. Alles in einem Zug: Ablauf

**Machbar ist ein durchgehender Umsetzungslauf, wenn die Reihenfolge feststeht und nach jedem Paket geprüft wird.** Zwei Punkte gehen nicht ohne dich: die Bildfreigabe der Figuren und der Test auf dem iPhone. Beide lassen sich so legen, dass der Lauf nicht wartet.

1. Alles entsteht auf einem Entwicklungszweig. `main` bleibt unberührt, denn jede Änderung dort geht sofort live. Ausnahme: Die Reparatur der Röhren kann auf deinen Wunsch vorab live gehen.
2. Reihenfolge: Paket 0, 1, 2, 3, 4, 5, 6.
3. Jedes Paket endet mit allen Prüfungen, Vergleichsbildern, einem spielbaren Build und einem eigenen Commit. Ein Paket lässt sich so einzeln zurücknehmen.
4. In den Paketen 1, 2 und 3 entsteht zuerst ein vollständiges Muster (Lea; Dschungel und Vulkan; ein Gegner und ein Boss). Danach folgt die Übertragung.
5. Schlägt eine Abnahme fehl, wird sie im selben Paket behoben. Das nächste beginnt erst danach.
6. Veröffentlicht wird nur nach deiner Freigabe.

**Zeit [Plan, grob]:** Wenn ich die Umsetzung übernehme, rechne ich mit mehreren Stunden reiner Laufzeit, nicht mit Wochen. Der Großteil entfällt auf Prüfläufe und Bildvergleiche. Eine belastbare Zahl gibt es nach Paket 0 und dem Lea-Muster.

**Hauptrisiken**

| Risiko | Gegenmaßnahme |
|---|---|
| Neue Figurentechnik bricht Kostüme oder Kollisionen | Trefferflächen und Bewegungswerte bleiben unverändert, alle Kostüme auf dem Prüfbogen |
| Handy wird warm oder ruckelt | Auflösung und Effekte nach Leistung gestuft, früher iPhone-Test nach Paket 2 |
| Datei wächst weiter | Obergrenze 24 MB, Ziel 20 MB, automatisch geprüft |
| Umgebaute Level werden unlösbar | Erreichbarkeit und automatischer Durchlauf für alle 80 Kombinationen |
| Kulissen in Welt 16 sind fest an Levelpositionen gebunden (laut `HANDOVER.md`) | Kulisse und Level dort nur gemeinsam ändern |
| Bestehende Spielstände gehen verloren | Speicherformat bleibt, Test mit altem Spielstand |

---

## 8. Entscheidungen von dir

Ohne Antwort gilt jeweils meine Empfehlung.

| Nr. | Frage | Empfehlung |
|---|---|---|
| E1 | Neue, höher aufgelöste Hintergründe extern erzeugen? | Erst vorhandene Bilder nutzen. Nach Paket 2 gezielt für die schwächsten Welten nachlegen. Ich schreibe die Bildaufträge |
| E2 | Röhren-Reparatur vorab live? | Ja, zehn Bonusräume sind gerade unerreichbar |
| E3 | Verfolgungsbrücke nur noch in sechs Welten? | Ja: Dschungel, Australien, Vulkan, Drache, Stadt, Weltraum |
| E4 | Finale in allen 20 Welten? | Ja, in Welt 14 als Kür statt Kampf |
| E5 | Dateigröße | höchstens 24 MB, Ziel 20 MB |
| E6 | Welten nacheinander freispielen statt alle offen? | Ja, ab der Freigabe in Paket 6. Bestehende Spielstände und der Schalter in den Einstellungen bleiben |

---

## 9. Offene Punkte

- **O1:** Der automatische Welten-Durchlauf erreicht in Welt 1 und 2 das Ziel nicht und bricht in Welt 3 ab. Wahrscheinlich passen die aufgezeichneten Wege nicht mehr zu den umgebauten Leveln. Die Ursache ist nicht nachgewiesen. Wird in 0.4 geklärt.
- **O2:** Leistung auf dem echten iPhone. Meine Messung im simulierten Browser (Median 0,6 bis 1,7 ms je Bild) sagt darüber wenig aus.
- **O3:** Ob die alten Sprites (3,45 MB) noch irgendwo gezeichnet werden.
- **O4:** Klangqualität. Bewertet ist nur, was vorhanden ist, nicht wie es klingt.
- **O5:** Ob der Einfrierfehler B2 beim normalen Spielen schon aufgetreten ist.

---

## 10. Zwischenaudit nach Paket 2 und Ergebnis von Paket 3

### 10.1 Befunde des Zwischenaudits [Geprüft]

| Nr. | Befund | Stand |
|---|---|---|
| Z1 | Die eingeschobene Mitte jeder Welt war fast leer: für Fiona kein Gegner, Lea 2 bis 3, Vio 5 bis 7, Stephan 10 bis 16, je Welt immer dieselbe Art | behoben: Fiona 5 bis 14, Lea 8 bis 20, Vio 12 bis 25, Stephan 14 bis 30, je Welt bis zu drei Arten |
| Z2 | Einfache Gegner griffen nur bei Vio und Stephan an | behoben, alle vier Stufen mit eigener Ankündigungszeit |
| Z3 | Niederlage hieß flachdrücken oder verschwinden | behoben |
| Z4 | 14 Welten ohne Finale | behoben |
| Z5 | Gute gemalte Vorlagen lagen ungenutzt (Hai, Kugelfisch, Roboter, Affe) | behoben |
| Z6 | Siegtexte und Flaggenhinweis wurden nie angezeigt | behoben |
| Z7 | Derselbe automatische Durchlauf lief nicht zweimal gleich, weil Funken und Gegner sich den Zufall teilten | behoben |
| Z8 | Das Zeichnen der Figur ist der größte Posten je Bild: Lea 3,6 ms mit Figur gegen 0,9 ms ohne, Fiona 4,2 gegen 1,0 | offen, Paket 5 |
| Z9 | Die Landschaft wiederholt sich in der Streckenmitte, Leitmechaniken aus Abschnitt 6 fehlen | offen, Paket 4 |

### 10.2 Paket 3 gegen das Ziel

| Bedingung | Ergebnis |
|---|---|
| Alle fünf Zustände auf dem Prüfbogen | erfüllt für alle Gegner, die man von oben treffen kann. Stachelkugel und Geist haben bewusst keinen Treffer, Schildkröten zeigen ihn nur außerhalb des Panzers |
| Kein Angriff ohne Ankündigung | als Test in den Pflichtprüfungen, für die leichteste und die schwerste Stufe |
| Alle 20 Welten mit Höhepunkt | erfüllt |
| Jeder Boss mit allen vier Figuren besiegt | 80 von 80 Durchläufen vom Start bis zur Fahne, ohne ein Leben zu verlieren und ohne freigeschalteten Doppelsprung. Mit Handy-Bedienung ebenfalls 80 von 80, dort mit eigens gesuchten Wegen |

### 10.3 Abweichungen vom Plan

- **Welt 11:** Hai statt Krake, weil für den Hai eine fertige gemalte Vorlage vorliegt.
- **Welt 4:** Als Kristallwächter dient die Kristallschildkröte, ebenfalls eine vorhandene Vorlage.
- **Dichte (3.8):** steigt in der Tendenz, aber nicht in jedem Schritt. Lea trifft in Welt 1 auf 2,6 Gegner je 100 Spalten, in Welt 13 auf 5,4 und in Welt 20 auf 3,7. Welt 14, 19 und 20 sind bewusst ruhiger.
- **Schwierigkeit der Bosse:** ein Startwert. Der automatische Spieler weicht besser aus als ein Kind. Ob es Spaß macht und fair wirkt, zeigt nur das echte Spielen.

---

## 11. Soll-Ist-Vergleich und Aufgabenkette bis zur Abnahme

Auftrag vom 22.12.2026: alle offenen Pakete am Stück, dazu ein Shop. Hochgeladen wird weiterhin nur mit ausdrücklicher Erlaubnis.

### 11.1 Was die Vorbilder besser machen [Belegt, sofern verlinkt]

| Vorbild | Was es kann | Warum es wirkt | Unser Stand vorher | Maßnahme |
|---|---|---|---|---|
| Super Mario Bros. Wonder | jeder Kurs hat ein eigenes, freiwilliges Wunder ([Nintendo](https://www.nintendo.com/sg/interview/aqmx/04.html)) | Neugier: Man weiß nie, was kommt | keine Überraschung | Wunderblume in jeder Welt (4.7) |
| Super Mario Bros. Wonder | Abzeichen gegen Münzen, die auch die Schwierigkeit regeln ([Nintendo](https://www.nintendo.com/th/interview/aqmx/03.html)) | jedes Kind stellt sich das Spiel passend ein | Münzen fast ohne Zweck | Gadgets im Shop |
| Super Mario 3D World | eine Idee je Kurs: einführen, steigern, wenden, abschließen (Beleg in 3.1) | Lernen ohne Text | gleiche Bausteine in vielen Welten | Leitidee je Welt in vier Schritten (4.1, 4.2) |
| Donkey Kong Country: Tropical Freeze | mehrere Ideen, die miteinander kombiniert werden ([GMTK](https://mynintendonews.com/2017/06/16/game-makers-toolkit-delves-into-the-level-design-of-donkey-kong-country)) | Fluss und Abwechslung | fast alles waagerecht, wenig Fahrt | Fässer, Fahrten, Höhe (4.4) |
| Rayman Legends | Musikwelten, eine Mechanik trägt eine ganze Welt ([GMTK](https://amara.org/videos/XrnrkoeBp29g/info/breaking-down-the-best-world-in-rayman-legends-game-makers-toolkit)) | Bewegung und Klang werden eins | Musik läuft nebenher | Taktblöcke, reagierende Musik (5.2) |
| Celeste | Nachsicht: später Absprung, gepufferter Sprung, Kantenhilfe ([Maddy Thorson](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html)) | Fehler fühlen sich nie ungerecht an | teilweise vorhanden | prüfen und ergänzen |
| Kirby und das vergessene Land | Belohnungen lassen einen Ort wachsen ([GamesRadar](https://www.gamesradar.com/uk/kirby-and-the-forgotten-land-review/)) | Sammeln hat ein Ziel | Garderobe mit wenigen Teilen, nach dem Level nicht erreichbar | Shop nach jedem Level |

### 11.2 Aufgabenkette

| Schritt | Aufgabe | Braucht | Fertig, wenn |
|---|---|---|---|
| A | Technik der Leitideen | nichts | jede Mechanik in einem Test |
| B | 20 Streckenmitten neu, je vier Schritte und eine Wunderblume | A | keine Form öfter als zweimal |
| C | Geheimnisse, Nebenwege, Rücksetzpunkte | B | 80 von 80 Durchläufen |
| D | Kleidung umfärben und selbst gestalten | nichts | im Spiel sichtbar, gespeichert |
| E | Gadgets | B, damit kein Weg eines voraussetzt | jedes Gadget in einem Test |
| F | Shop nach jedem Level, Preise | C (gemessene Münzen), D, E | alter Spielstand bleibt erhalten |
| G | Figuren schneller zeichnen | D, weil Farben mitgezeichnet werden | Bild gleich, Zeit kürzer |
| H | Anzeige, Karte, Symbole | F | nichts verdeckt die Figur |
| I | Musik und Klang | B | jede Welt eigene Musik |
| J | Spielgefühl, weitere Bewegungen | B | gemessen und getestet |
| K | Gesamtabnahme | alle | alle Prüfungen grün |

### 11.3 Mechaniken je Welt [Plan]

| Welt | Leitidee | Höhe | Wunderblume |
|---|---|---|---|
| 1 Dschungel | Lianen und Fässer | Baumkrone | Münzregen im Affentempo |
| 2 Plüsch | Taktkissen | – | alles hüpft |
| 3 Wald | Blätter wachsen vor den Füßen | Riesenbaum | Glühwürmchennacht |
| 4 Höhle | Laternen zeigen den Weg | Schacht | Lorenfahrt |
| 5 Himmel | Wind, der sich dreht | Wolkenturm | Schwerelos |
| 6 Strand | Ebbe und Flut | – | Riesenwelle trägt |
| 7 Australien | Känguru-Ritt | Felswand | Staubsturm |
| 8 Vulkan | steigende Lava | Flucht nach oben | Lava wird kalt |
| 9 Eis | brechendes Eis | Gletscher | Polarlichtbrücke |
| 10 Schloss | Blöcke tauschen bei jedem Sprung | Turm | Spiegelwelt |
| 11 Tiefsee | Strömung | – | Blasenflug |
| 12 Weltraum | Boden wird Decke | – | Sternschnuppen |
| 13 Schule | Pausengong | Treppenhaus | Hitzefrei |
| 14 Turnen | Kür ohne Bodenkontakt | – | Konfetti |
| 15 Trampolin | Höhe aufbauen | Sprungturm | Supersprung |
| 16 Bluefield | Fließband und Schaltkreise | – | Überspannung |
| 17 Drache | Ochs am Berg mit schlafendem Drachen | – | Drachenritt |
| 18 Stadt | fahrende Bahn und Verkehr | Dächer | Lichtermeer |
| 19 Urlaub | Berg, Insel, Küste | Berg | Ballonflug |
| 20 Alien | Sternenklavier | – | Lichtermelodie |

## 12. Ergebnis der Pakete 4 bis 6

### 12.1 Gegen das Ziel [Geprüft]

| Ziel | Ergebnis |
|---|---|
| Jede Welt eine Leitidee, keine Form öfter als zweimal | 104 Abschnitte aus 32 Bauarten in 20 Welten. Nur die Verfolgungsjagd kommt sechsmal vor, das ist Entscheidung E3 |
| 80 von 80 Durchläufen | erreicht, jeder mit Tastendrücken vom Start bis zur Flagge gespielt, ohne Gadget |
| Freiwilliges Wunder je Welt | 20 Wunderblumen |
| Shop nach jedem Level, gespeichert | erreicht, 91 Einträge im Sortiment. Alter Spielstand wird übernommen (Test) |
| Jede Welt eigene Musik | 22 Stücke. Harmonie, Lautstärke und Schleifen gemessen |
| Dateigröße | 20,3 MB, Grenze 24, Ziel 20 knapp verfehlt |

### 12.2 Münzen

In jedem Level liegen 77 bis 205 Münzen. Ein neuer Levelstern bringt 15, eine große Münze 10. Alles im Laden zusammen kostet rund 5.300 Münzen, die einfachen Teile 15 bis 60. Nach dem ersten Level reicht es also fast immer für ein erstes Teil. Ob der Preis für Kinder passt, ist nicht erprobt.

### 12.3 Abweichungen vom Plan

- Einige Wunder wurden anders als in 11.3 gebaut: Höhle Kristallregen statt Lorenfahrt (die Lore fährt jetzt im normalen Weg), Schloss Geisterstunde statt Spiegelwelt, Australien Goldstaub statt Staubsturm, Drache Goldregen statt Drachenritt, Urlaub Strandparty statt Ballonflug (der Ballon fährt im normalen Weg).
- Drei Wege (Welt 4 Stephan, 13 Vio, 14 Vio) fand die automatische Suche erst mit einem zweiten Suchlauf. Das ist ein Hinweis auf schwere Stellen, kein Nachweis.
- Beim Umbau wurden vier Prüfwerkzeuge kurzzeitig rot, weil sie die alte Bodenhöhe und die alte Levelkarte kannten. Das Spiel selbst war dort nicht fehlerhaft.

### 12.4 Nicht geprüft

- Laufen auf einem echten iPhone oder iPad
- Musik und Geräusche nach Gehör
- Schwierigkeit der neuen Abschnitte und Bosse mit Kindern
- ob die Preise motivieren

## 13. Spielspaß: selbst gespielt, mit den Vorbildern verglichen, Plan für Paket 8 bis 12

### 13.1 Worauf der Vergleich beruht

| Quelle | Umfang | Aussagekraft |
|---|---|---|
| Eigenes Spiel [Geprüft] | alle 20 Welten mit Lea durchgespielt und aufgenommen, Bild für Bild angesehen, Ereignisse gezählt | ein Automat spielt mit Tasten. Er zeigt Tempo, Dichte und Bild, nicht ob es Kindern Spaß macht |
| Trailer [Geprüft] | Rayman Legends, Rayman Origins, Ori 2, Celeste und Cuphead bei Steam, zusammen gut sieben Minuten, als Bildfolge ohne Ton angesehen | Trailer zeigen die besten Szenen, keine ganzen Level |
| Nutzerstimmen [Übernommen] | 1.127 Steam-Rezensionen und Testberichte | Erwachsene, meist PC |
| Nicht gesehen | Nintendo-Spiele (Mario Wonder, Kirby) nur über Testberichte. YouTube ist von hier nicht erreichbar | |

### 13.2 Messung am eigenen Spiel [Geprüft]

Lea, geübter Durchlauf ohne Sterben: 52 bis 80 Sekunden je Welt, 175 bis 312 hör- und sichtbare Ereignisse je Minute, längste Pause ohne Ereignis 1,9 bis 6,1 Sekunden. Leerlauf ist also nicht das Problem.

### 13.3 Vergleich

| Punkt | Vorbilder | Wir heute | Folgerung |
|---|---|---|---|
| Bild | gemalt, tief gestaffelt | gemalt, tief gestaffelt | kein neues Paket |
| Musik als Spiel | Rayman Legends: eigene Musiklevel, am häufigsten gelobt | Musik begleitet nur | Paket 9 |
| Zusammen spielen | Rayman und Cuphead zeigen es im Trailer, Kirby wird dafür mit jungen Kindern gelobt | nur allein | Paket 8 |
| Grund zum Sammeln | Rayman befreit kleine Gefangene, sie jubeln und ziehen ein | Kristalle, Münzen, Sticker: Zahlen | Paket 10 |
| Überraschung | Mario Wonder: jede Blume eine andere Regel | 20 Wunder, die sich im Kern gleichen: Farbe, Münzen, Schwerkraft | Paket 11 |
| Bosse | Rayman, Ori und Cuphead: Gegner füllt das halbe Bild und verwandelt sich | drei Phasen, aber immer gleich groß auf ebener Fläche | Paket 11 |
| Levelende | Rayman: Tanz im Takt | Fahne, Karte | Paket 11 |
| Rückmeldung | Münzen klingen und sammeln sich | jede Münze wirft ein eigenes „+100“, oft vier übereinander | Paket 12 |
| Eingabe | Controller selbstverständlich | keiner | Paket 8 |

### 13.4 Plan

**Paket 8, zu zweit und mit Controller**
- 8.1 Controller im Spiel und in allen Menüs, Anstecken ohne Einstellung.
- 8.2 Funkel, ein Glühwürmchen für die zweite Person: unverwundbar, sammelt Münzen, betäubt Gegner, öffnet Fragezeichen-Blöcke, fängt die Heldin beim Sturz auf. Steuerung mit zweitem Controller, Maus, Finger auf dem Spielfeld oder I, J, K, L.
- Abnahme: Test spielt eine Welt nur mit Controller, Test für jede Fähigkeit von Funkel, ohne zweite Person ändert sich nichts.

**Paket 9, Konzerte**
- 9.1 Vier Musikläufe mit eigenen Liedern, frei nach den Welten 4, 9, 14 und 19. Die Heldin läuft von selbst, Sprünge, Trommeln und Münzen liegen auf dem Takt, jede Münze spielt einen Ton der Melodie.
- 9.2 Wer fällt, setzt am Taktanfang wieder ein, Lied und Lauf bleiben zusammen. Kein Leben geht verloren.
- Abnahme: Abweichung zwischen Lied und Lauf gemessen, jedes Konzert automatisch durchgespielt.

**Paket 10, Freunde und Baumhaus**
- 10.1 In jeder Welt ein eigener kleiner Freund in einer Blase. Befreit läuft er mit, jubelt am Ziel und bleibt gespeichert.
- 10.2 Baumhaus, von der Levelkarte erreichbar: Dort wohnen alle Befreiten, man kann sie antippen. Leere Plätze zeigen, wer noch fehlt.
- Abnahme: 20 verschiedene Freunde, jeder auf dem normalen Weg erreichbar, alter Spielstand bleibt gültig.

**Paket 11, Wunder, Bosse, Feier**
- 11.1 Neue Regeln für die Wunder: riesig werden, Schattenspiel, tanzende Gegner, fliegen, Münzspur. Keine Regel öfter als viermal.
- 11.2 Bosse mit mehr Wucht: In der letzten Phase wachsen sie und die Kamera geht zurück.
- 11.3 Tanz am Ziel mit Freund und Begleiter.

**Paket 12, Ruhe im Bild und Abnahme**
- 12.1 Eine mitlaufende Münzzahl statt vieler „+100“.
- 12.2 Alle Prüfungen, 80 von 80 Durchläufen, Größe unter 24 MB, Bildzeiten, Doku, spielbare Fassung.

## 14. Ergebnis der Pakete 8 bis 12

### 14.1 Gegen das Ziel [Geprüft]

| Ziel aus 13.4 | Ergebnis |
|---|---|
| Controller im Spiel und in Menüs | umgesetzt. Geprüft mit einem nachgebildeten Controller im Browser, nicht mit einem echten Gerät |
| Funkel für die zweite Person | umgesetzt, jede Fähigkeit hat einen Test. Ohne zweite Person ändert sich nichts |
| Vier Konzerte | umgesetzt. Alle 16 Kombinationen aus Konzert und Stufe laufen fehlerfrei durch. Bis 90 ms neben dem Takt werden mindestens 99 % der Töne getroffen. Wer nichts tut, kommt in der leichten Stufe auf höchstens 64 %, in den anderen auf höchstens 9 %. Abweichung zwischen Lied und Lauf im Mittel 10 ms, höchstens 25 ms |
| Zwanzig Freunde, Baumhaus | umgesetzt. Alle 80 Kombinationen aus Welt und Figur: Blase erreichbar |
| Neue Wunder, keine Regel öfter als viermal | umgesetzt, neun Regeln, Test wacht darüber |
| Bosse wachsen, Kamera geht zurück | umgesetzt. Endgröße höchstens 122 Pixel, sonst wären sie von oben nicht mehr zu treffen |
| Feier am Ziel | umgesetzt, bis zu sechs befreite Freunde fallen ein |
| Eine Münzzahl statt vieler „+100“ | umgesetzt |

### 14.2 Nebenbei gefunden

- **Welt 19 ruckelte im letzten Drittel**, auch in der veröffentlichten Fassung: rund 180 statt 11 ms je Bild. Das Spiel malte drei Landschaften übereinander, sichtbar war nur eine. Behoben. In den früheren Messungen fehlte diese Stelle. `tools/frame-check.mjs` misst jetzt jede Welt an 14 Stellen und gehört zu den Pflichtprüfungen.
- Beim ersten Start einer Welt war kurz die alte gezeichnete Kulisse zu sehen. Jetzt liegt ein Schleier in der Farbe der Welt davor, bis das gemalte Bild da ist.
- Beim ersten Öffnen der Levelkarte stand das Bild kurz still, die längste Pause lag bei 350 bis 415 ms, weil für die kleinen Ansichten alle großen Gemälde entpackt wurden. Mit eigenen kleinen Bildern sind es 94 bis 122 ms. Das kostet 0,8 MB.
- Der Begleiter wackelte nach der ersten Münze dauerhaft. Behoben.
- Zwei Prüfungen schlugen gelegentlich grundlos an: Eine las den Münzstand, der bei 100 auf 0 springt, die andere drückte den Controller kürzer als ein Bild. Beide berichtigt.
- Durch die wachsenden Bosse passten 10 von 80 aufgezeichneten Prüfwegen nicht mehr. Für acht Welten wurden neue Wege gesucht und gefunden.

### 14.3 Bewusste Grenzen

- Schattenspiel und Riesenwunder kosten bis zu doppelt so viel Zeichenzeit wie die Welt davor (15 bis 20 statt 9 bis 10 ms, Browser ohne Grafikkarte, dreifache Pixeldichte), jeweils nur für die Dauer des Wunders.
- Der Boss füllt nicht wie in Rayman das halbe Bild. Er bleibt so klein, dass ein Kopfsprung aus dem Stand trifft.
- Dateigröße 21,2 MB. Die Grenze von 24 MB ist eingehalten, das Wunschziel von 20 MB nicht.

### 14.4 Nicht geprüft

- echtes iPhone oder iPad, echter Controller
- Kinder: ob die Konzerte zu schwer sind, ob sie die Freunde sammeln wollen, ob zu zweit funktioniert
- Musik der Konzerte nach Gehör, gemessen sind nur Takt, Harmonie und Lautstärke

### 14.5 Rückmeldung vom 23.12.2026 [Umgesetzt und geprüft]

| Wunsch | Umsetzung |
|---|---|
| Kreis beim Größerwerden weg | Alle Ringe um die Figur entfernt, auch Schildblase, Sternring, Doppelsprung und Münzring. Ersatz: Lichtlinie an der Figur, Staub am Boden |
| Große Blumen weg | Wunderblume und Knospen entfernt. Ersatz: Kristall in Goldfassung, Laternen |
| Figuren sollen eiliger rennen | Schrittfolge bei normalem Tempo rund 48 % schneller, beim Sprint rund 37 %, dazu hohe Knie, Vorlage und kräftige Arme. Laufgeschwindigkeit unverändert |

Wo dieses Dokument weiter oben „Wunderblume“ schreibt, ist seitdem der Kristall gemeint.

## 15. Qualitätssicherung vom 25.12.2026: Hängenbleiben, Fahrten, Geheimräume, Zeichen

### 15.1 Auftrag

Mit allen Figuren durchspielen und jede Stelle beseitigen, an der man hängen bleibt. Mehr Fahrten wie die Lore in Welt 4. Weitere Geheimräume, auch nach oben aus dem Bild. Noten passend zum Spiel, Schilder weniger auffällig.

### 15.2 Wie gesucht wurde

- `tools/explore.mjs` probiert von jedem Platz, den eine Figur erreichen kann, alle Bewegungen mit der echten Spielphysik und merkt sich, wohin sie führen. Ein Platz, von dem nichts mehr zum Ziel führt, ist eine Falle. Danach setzt es die Figur in jede Ecke, die auf diesem Weg niemand gefunden hat.
- `tools/wedge.mjs` drückt wahllos Tasten wie ein Kind, mit Gegnern und laufenden Maschinen, und meldet, wo die Figur trotz Laufen und Springen nicht vom Fleck kommt.
- `tests/headroom.spec.ts` rechnet nach, ob an jeder Stufe und über jeder Feder genug Platz zum Springen ist.

### 15.3 Funde [Umgesetzt]

| Fund | Ursache | Lösung |
|---|---|---|
| Figur steht für immer in der Luft, alle Figuren, fast alle Welten | Stampfer auf eine Sprungfeder: Der Stampfer hielt an, obwohl die Feder schon hochwarf | Stampfer endet, sobald es aufwärts geht |
| Kopf stößt beim Absprung an, 17 Stufen in 11 Welten, dazu Federn in 3 Welten | Blöcke lagen nach dem Einsetzen der neuen Strecken zu tief | Blöcke rücken beim Aufbau selbst hoch oder zur Seite |
| Große Figur kommt kaum aus der Grube neben der Feuerranke, Welt 4 | Feder stand auf dem Deckel der Grube | Feder steht daneben |
| Einzelner Block mitten in der Fahrt, Welten 12 und 18 | Nabe der Stachelkugel war begehbar, von dort ging es nicht weiter | Über Abgründen ist die Nabe kein Block mehr |
| Verbrannt, obwohl man in der Lore gelandet ist | Lava wurde geprüft, bevor der Wagen die Figur auffing | Wagen zählt zuerst |
| Sturz hinter der Rohrpost, wenn man einfach weiterrennt, Welten 11 und 13 | Ausgang knapp unter der Plattform, das nächste Rohr wurde überflogen | Ausgang setzt auf einem Pfeiler ab, von dort geht es gehend wie rennend ins nächste Rohr |
| Große Figur stößt am Hügel in Welt 7 an einen Ziegel | Ziegel hing zu tief über dem Hügel | Ziegel über Hügeln rücken selbst hoch |
| Tod im neuen Keller von Welt 20 | Die Fallen des Klaviers wirkten durch den Boden bis in den Keller | Im Keller sind sie aus |
| Dornenkammer in Welt 6 halbiert | Einsetzen der Strecke mitten in der Kammer | Einsetzstelle verschoben |

### 15.4 Neu

- 15 Welten mit einer neuen Fahrt: Baumstamm-, Loren- und Schlittenbahn mit Sprung über fehlende Gleise (1, 8, 9), Loopings (2, 4, 15, 17, 20), Weiche mit Laterne (3, 10), Seilbahn (5), Rohrpost aus Glas (6, 11, 13, 16).
- Mit Absicht ohne neue Fahrt, damit es nicht zu viel wird: 7 (Känguru und Verfolgungsjagd), 12 (Komet und Verfolgungsjagd), 14 (Turnen an Ringen, Kasten und Seilen), 18 (Bahn, zweimal Verkehr und Verfolgungsjagd), 19 (Ballon und Baumstämme; die zunächst gebaute Seilbahn ist dort wieder entfernt). In Welt 9 ersetzt die Schanzenbahn die alte, schlichte Schlittenfahrt.
- 20 Räume über den Wolken, einer je Welt, vier Grundrisse, Himmel passend zur Welt. 10 neue Keller, damit hat jede Welt beides.
- Noten, Pfeile, Schilder, Wasserwarnung und Sprungfedern neu gezeichnet.

### 15.5 Prüfstand

- Suche nach Fallen, alle 20 Welten: Stephan groß, Lea klein, Vio groß, Fiona klein. Keine Falle. Fiona auf dem endgültigen Stand, die anderen drei vor den letzten Korrekturen an den Welten 7, 11, 13 und 20; Stephan danach noch einmal in 11 und 13.
- Wildes Tastendrücken, alle 20 Welten mit allen vier Figuren, drei Durchgänge vor diesen Korrekturen und ein kürzerer danach: niemand verklemmt.
- 80 Wege vom Start bis zur Fahne, neu aufgenommen, alle am Ziel. 80 Besuche in den Himmelsräumen, alle 20 Keller.
- Gesamtprüfung auf dem endgültigen Spielstand: 23 von 25 Teilen im ersten Lauf bestanden. Zwei ältere Prüfungen kannten Rohrpost und Geheimräume nicht, wurden ergänzt und bestehen.
- Nach dem Umbau der Welten 9, 19 und 20: zwölf neue Wege am Ziel, Fallensuche mit Stephan groß ohne Fund, Gesamtprüfung mit allen 25 Teilen in einem Lauf bestanden.
- Nicht geprüft: echte Handys und Tablets, echter Controller, Kinder am Gerät.

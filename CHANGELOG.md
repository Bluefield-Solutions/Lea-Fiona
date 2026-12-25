# Changelog — Lea und Fiona im Abenteuerland

Jede Zeile = ein akzeptierter, im Browser beurteilter Stand (Git-Tag `vN`).
Baseline dieser Arbeitsphase: **v259**. Einträge mit Datum tragen keinen Git-Tag.

## 25.12.2026: Controller, Ton und Rückmeldungen aus dem ersten Spielen (umgesetzt, nicht freigegeben)
- **Kraft-Knopf B** am Controller: Feuer, wenn die Figur Feuer hat, sonst eine Superkraft-Ladung, sonst Sausen. Vorher tat B ohne Feuerblume nichts.
- **Steuerkreuz**: zweimal in eine Richtung tippen und halten heißt rennen, wie auf der Tastatur. Hoch und runter klettern an Seil und Ranke.
- **Fehler behoben**: Der Controller bediente die Menüs, aber nicht die Figur. Das Spiel hörte nur auf das erste Gerät, das der Browser nannte. Windows nennt oft noch andere, etwa ein Headset oder einen Empfänger. Jetzt zählt der Controller, an dem jemand drückt.
- **Knöpfe und Richtungen einlernen**: Einstellungen, Abschnitt „Controller“. Zeile antippen (links, rechts, hoch, runter, springen und so weiter), dann am Controller drücken. „Alle nacheinander“ fragt alles der Reihe nach ab. Doppelt belegen geht nicht, die beiden Aufgaben tauschen. Oben steht, welcher Controller erkannt ist und was gerade gedrückt wird.
- **Ton**: Wer nach dem Start nur den Controller benutzte, hörte nichts, weil Browser den Ton erst nach Klick, Taste oder Berührung freigeben. Klickte man erst in einer laufenden Welt, blieb deren Musik aus. Jetzt versucht es das Spiel auch beim Controller, bittet sonst um einen Klick, und danach spielt die Musik der Welt. Schläft der Ton später ein, weckt ihn die nächste Eingabe.
- **Tonschalter**: Pause und Einstellungen zeigen immer dasselbe. Vorher stand der Schalter auf „an“, obwohl stumm geschaltet war.
- **Ältere Controller**, die der Browser nicht als Xbox-Controller kennt, melden das Steuerkreuz als eine Zahl. Auch das wird gelesen.
- Geprüft mit nachgebildeten Controllern im Browser, nicht mit einem echten Gerät.
- **Lianen**: Ein Druck auf Springen führt in Schwungrichtung im Bogen genau zur nächsten Liane oder ans Ufer. Vorher griff die Figur meist sofort wieder dieselbe. Kletterseile: Hoch klettert, A springt ab. Kletterpose für alle vier Figuren neu.
- **Tonnen**: Große Figuren wurden aus der untersten Tonne nie herausgeschossen, weil ihre Füße im Boden steckten. Wer geduckt hineinging, blieb danach klein. Beides behoben, auch in Rohrpost und Looping.
- **Bosse**: Jeder Sprung auf den Kopf kostet ein Leben, zu jeder Zeit des Kampfes. Neben dem Kopf zählt nichts. Der Abpraller von allen Gegnern ist ein sauberer Bogen (vorher ohne gehaltene Taste nur 6 Pixel). „Bodenwelle!“ schrieb sich nach einem Sturz in jedem Bild neu übereinander.
- **Freischalten**: Boss besiegt oder Ziel erreicht heißt, die nächste Welt ist offen, auch im Mathe-Modus ohne Rechnen und egal, was danach gedrückt wird. Schalter „Alle Level freischalten“ auf der Weltkarte und in den Einstellungen.
- **Welt 1**: zwei tiefe Becken zum Schwimmen und Tauchen statt sechs Pfützen. Keine Pfeile mehr auf aufstampfbaren Steinen und Röhren, nur feine Risse. Noten etwa halb so groß.
- **Kuschelwelt**: gestepptes Bärenwägelchen auf Zuckerstangen-Schienen statt der Stadtbahn. Dort und im Vulkan bricht die Schiene zweimal: Der Wagen zittert, stürzt ab, man springt auf den nächsten.
- **Größen**: Die Figuren sind jetzt knapp zwei Kacheln hoch (vorher 2,5), die Kamera steht weiter weg. Im Bild sind das am Computer 15 Prozent der Höhe statt 22, am Handy 18 statt 27. Gemessen an Bildern von Rayman Legends (12 bis 16) und Sonic Superstars (12 bis 18). Gegner, Münzen und Blöcke werden im Bild entsprechend kleiner, kleine Figuren gehen aufrecht durch Höhlen von zwei Kacheln.
- **Konzerte**: Eine Rundung ergab beim Start der Musik eine Zeit knapp unter null, der Browser brach ab und das Konzert blieb stehen. Behoben. Nach dem dritten Sturz an derselben Stelle geht es weiter statt endlos zurück (dann für einen Stern), und am Ende führt ein Knopf in die nächste Welt.
- **Gegner** ein Siebtel bis ein Drittel größer: Die kleinen reichen der Figur bis über die Hüfte (rund 60 Prozent statt 45), Ritter und Yeti stehen ihr auf Augenhöhe gegenüber.
- **Symbole** kleiner: Münzen, Stern, Verstärker, Kristalle, Noten, Warnzeichen, Bosslebenspunkte, einzelne Fragezeichen-Blöcke, Zahlen über der Figur und die Knöpfe am oberen Rand (mit der Maus, am Handy bleiben sie fingergroß).
- **Keine Tümpel** mehr: Wasser, in das man hineinkann, ist überall mindestens sechs Kacheln breit. Schwebende Herzen im Plüschland entfernt.
- **Keine Pfeile** mehr über dem Ausgang der Keller und in den Himmelsräumen.
- **Wachsende Blätter und Sterne** (Welt 3, 4, 11): Das erste liegt jetzt bündig an der Kante. Vorher lief man darunter hindurch in die Grube.

## 25.12.2026: Nirgends mehr hängen bleiben, neue Fahrten, Räume über den Wolken (umgesetzt, geprüft und zum Hochladen freigegeben)
- **Hängenbleiber beseitigt**: Wer mit dem Stampfer auf einer Sprungfeder landete, blieb für immer in der Luft stehen, mit allen Figuren und in fast allen Welten. An 17 Stufen in 11 Welten hing ein Block so tief, dass man beim Absprung anstieß, in drei Welten hing einer über einer Feder. In Welt 4 kam eine große Figur kaum noch aus der Grube neben der Feuerranke. Wer in eine Lore dicht über der Lava sprang, galt als verbrannt. Hinter der Rohrpost in den Welten 11 und 13 stürzte man ab, wenn man einfach weiterrannte. Alles behoben.
- **Neue Fahrten in 15 Welten**: Achterbahn auf Baumstämmen, Schlitten über Schanzen, Loopings (eine und zwei Schleifen, im Raumschiff auf einem Kometen), Weichen, die man mit einem Sprung an die Laterne stellt, eine Seilbahn und eine Rohrpost aus Glas. Die Welten 7, 12, 14, 18 und 19 blieben mit Absicht, wie sie waren.
- **Geheimräume**: In jeder Welt lässt ein unscheinbarer Block eine Ranke vom Himmel fallen. Sie führt oben aus dem Bild hinaus in einen Raum über den Wolken. Zehn Welten ohne Keller haben jetzt einen. Zusammen 40 Räume statt 10.
- **Noten** neu gezeichnet: frei stehend, golden, mit blauem Stein, ohne Scheibe und Punkte. Auch in den Konzerten und in den Menüs.
- **Schilder** klein und aus Holz, die roten Warndreiecke am Wasser sind weg. Sprungfedern sind rote Kissen auf einem Holzkasten.
- Neue Pflichtprüfungen: `tools/explore.mjs` (probiert von jedem erreichbaren Platz jeder Welt alle Bewegungen und meldet Plätze ohne Ausweg), `tools/wedge.mjs` (drückt wahllos Tasten wie ein Kind und meldet, wo man festsitzt), `tools/rooms.mjs` (jeder Himmelsraum mit allen Figuren), `tests/rides`, `tests/headroom`.

## 23.12.2026: Eiliger Lauf, keine Kreise, keine Wunderblume (umgesetzt, geprüft und am 23.12.2026 freigegeben)
- **Laufen**: Alle vier Figuren rennen schon bei normalem Tempo richtig. Schnellere Schritte, Knie hoch, Fersen zum Po, beide Füße in der Luft, Oberkörper nach vorn, Arme pumpen angewinkelt aus der Schulter. Beim Sprint reißen dünne Windstreifen ab, unter jedem Abdruck staubt es. Das Tempo selbst ist gleich geblieben, damit alle Strecken schaffbar bleiben.
- **Kreise entfernt**: beim Verwandeln und Wachsen, beim Landen als Riese, um den Stern, um den Schild, beim Doppelsprung, beim Kopfsprung, beim Münzensammeln. Schild und Stern sind jetzt eine feine Lichtlinie direkt an der Figur, Stampfer und Einschläge eine flache Staubwelle am Boden.
- **Wunderblume entfernt**: Ein Wunder startet jetzt an einem Kristall in Goldfassung, die große Blume am Anfang gibt es nicht mehr. Schalter für wachsende Wege sind Laternen statt Knospen.

## 22.12.2026: Pakete 8 bis 12, zu zweit, Konzerte, Freunde, Wunder (umgesetzt, geprüft und am 23.12.2026 freigegeben)
- **Controller**: anstecken und spielen, auch in allen Menüs, mit Vibration.
- **Zu zweit**: Eine zweite Person fliegt als Glühwürmchen Funkel mit. Funkel holt Münzen, macht Gegner schwindlig, klopft an Blöcke und fängt die Heldin auf, wenn sie fällt. Steuerung mit zweitem Controller, Maus, Finger oder I, J, K, L. Knopf „Zu zweit“ bei der Figurenwahl, in der Pause und in den Einstellungen.
- **Vier Konzerte** zwischen den Welten, frei nach Welt 4, 9, 14 und 19. Die Figur läuft von selbst, gesprungen wird im Takt, ein einziger Knopf genügt, am Handy die ganze Fläche. Jede Note auf dem Weg gehört zur Melodie: Wer sie verpasst, hört die Lücke. Kein Leben geht verloren. Fiona und Paare trägt eine Blase weiter, alle anderen setzen am Anfang der Phrase neu an. Vier eigene Lieder, Sterne ab 75 und 95 % der Töne.
- **Zwanzig Freunde**: In jeder Welt steckt einer in einer Blase, immer einen Sprung hoch. Befreit läuft er mit, bleibt gespeichert und wohnt danach im **Baumhaus** (Knopf auf der Levelkarte). Dort kann man alle antippen und tanzen lassen. Wer noch fehlt, steht als Schatten da, mit der Welt, in der er wartet.
- **Neue Wunder**: riesig werden, fliegen, Schattenspiel, Tanz mit Polonaise, Funkenregen bei jeder Landung. Zusammen neun Regeln, keine öfter als viermal.
- **Bosse** werden in der letzten Phase deutlich größer, die Kamera geht zurück.
- **Feier am Ziel**: Befreite Freunde fallen einer nach dem anderen ein und hüpfen mit.
- Eine Münzzahl über dem Kopf, die mitläuft, statt „+100“ bei jeder Münze.
- Ansagen im Spiel rücken nach unten auf den Boden, wenn die Figur gerade oben im Bild ist.
- Der Hinweis zum Boss in Welt 20 hängt höher, der Boss verdeckt ihn nicht mehr.
- Behoben: Welt 19 ruckelte im letzten Drittel stark (rund 180 statt 11 ms je Bild), auch in der veröffentlichten Fassung.
- Behoben: Beim ersten Öffnen der Levelkarte stand das Bild kurz still.
- Behoben: Beim ersten Start einer Welt blitzte die alte gezeichnete Kulisse auf.
- Behoben: Der Begleiter wackelte nach der ersten Münze dauerhaft.
- Neue Prüfungen: `tools/concert-check.mjs` (alle Konzerte in allen Stufen ohne Bild und Ton), `tools/frame-check.mjs` (Zeichenzeit jeder Welt über die ganze Länge), dazu `tests/together`, `concert`, `friends`, `wonder`.

## 22.12.2026: Paket 7, fairer für Kinder (umgesetzt, geprüft und am 23.12.2026 freigegeben)
- Rechnen kostet keine Welten mehr. Beim ersten Fehler kommt ein Tipp, beim zweiten eine leichtere Aufgabe. Den Mathe-Modus kann man ein- und ausschalten, ohne Fortschritt zu verlieren.
- Schwierigkeit für jede Figur frei wählbar: Leicht, Mittel, Schwer, Profi. Der Knopf steht auf der Levelkarte, nach einem Spielende gibt es „leichter versuchen“.
- Spielstand als Datei sichern und zurückholen, mit Rückgängig. Hinweis zum Ablegen auf dem Home-Bildschirm. Ein beschädigter Spielstand fällt auf den letzten guten zurück.
- Verfolgungsjagden werden nach zwei und nach vier Fehlversuchen langsamer.

## 22.12.2026: Pakete 4 bis 6, Strecken, Laden, Musik, Menüs (umgesetzt, geprüft und am 22.12.2026 freigegeben)
- Neue Spielstände öffnen die Welten nacheinander. Bestehende behalten ihre Einstellung, der Schalter „Alle Welten“ bleibt.
- Im Mathe-Modus geschaffte Welten bleiben offen, wenn man den Modus später ausschaltet.
- Der Welten-Durchlauf meldet jetzt einen Fehler, wenn eine Welt gar nicht startet. Vorher zählte dann der Zielstand der vorigen Welt.
- Leveldesign: Die Streckenmitte aller 20 Welten ist neu gebaut, 104 Abschnitte aus 32 Bauarten, jede Welt mit eigener Leitidee. Keine Bauart kommt in derselben Form öfter als zweimal vor, ausgenommen die Verfolgungsjagd in sechs Welten. Alle Karten sind sieben Reihen höher, damit es Türme und Baumkronen gibt.
- Neue Mechaniken: Fässer, Lianen, Loren, Känguru- und Schlittenritt, wachsende Blätter, brechendes Eis, Taktblöcke, Tauschblöcke, Wind und Strömung, Ebbe und Flut, steigende Lava, Boden wird Decke, Laternen, Hammerblöcke, Fließbänder, schlafender Drache, Sternenklavier.
- In jeder Welt eine freiwillige Wunderblume, die das Level für einige Sekunden verwandelt.
- Laden: Besuch nach jedem Level und von der Levelkarte aus. Kleidung mit Farben und Mustern selbst gestalten, Hüte, Brillen, Umhänge, sieben Gadgets, vier Begleiter. Alles bleibt je Figur gespeichert und gilt im nächsten Level. Frühere Käufe aus der Garderobe bleiben erhalten.
- Kein Level braucht ein Gadget.
- Weitsprung (aus dem Rutschen abspringen) und Hochsprung (sofort nach einem Bodenstampfer noch einmal springen).
- Hilfe: Wer dreimal an derselben Stelle ein Leben verliert, Fiona zweimal, startet dort groß, mit Schild und einer Rettungsblase.
- Musik: 22 eigene Stücke, im Spiel selbst erzeugt statt als Datei. Sie werden dichter bei Gefahr und im Finale. Schritte und Landungen klingen nach Gras, Schnee, Holz, Stein und weiteren Böden.
- Neue Startseite, Levelkarte, Anzeige und Pausenmenü mit großen Tasten und eigenen Symbolen.
- Figuren schneller gezeichnet: etwa 4 bis 7 statt 7 bis 11 ms je Bild (Browser ohne Grafikkarte, paarweise gemessen).
- Auge des Drachen in Welt 17 neu gemalt.
- Entfernt: `audio-music.ts` und die Skripte der alten Musik (`gen-music`, `add-dragon-music`, `compress-music`).
- Prüfwerkzeuge kennen die neue Bodenhöhe und die neue Levelkarte. `tools/record-routes.mjs` kann mit `ROUTE_SEED` in anderer Reihenfolge suchen.

## 22.12.2026: Paket 3, Gegner und Bosse (umgesetzt und geprüft, nicht freigegeben)
- Jeder Gegner hat Ruhe, Ankündigung, Angriff, Treffer und Niederlage. Vor jedem Angriff stehen Ausrufezeichen und Richtungspfeile, je Schwierigkeit 60, 50, 40 oder 32 Bilder lang. Danach folgt eine Pause.
- Jede Welt hat ein eigenes Verhalten: Krabben graben sich ein, Igelfische blasen sich auf, Bildschirmkäfer tasten mit einem Lichtstrahl, Geister trauen sich nur an, wer wegsieht.
- Gegner weichen einander aus, erschrecken, wenn neben ihnen einer besiegt wird, halten an Kanten und bewegen sich im Takt der Musik. Besiegte Gegner verabschieden sich mit einer kleinen Bewegung statt zu verschwinden.
- Finale in allen 20 Welten: 19 Bosse mit Namen und drei Phasen, in Welt 14 eine Kür durch Reifen. Der Ausgang öffnet sich erst danach.
- Regel für alle Bosse: Zeichen, Angriff, Lücke. In der Lücke sieht der Boss Sterne, nur dann zählt ein Kopfsprung. Einschläge sind vorher auf dem Boden markiert.
- In der eingeschobenen Streckenmitte jeder Welt stehen jetzt Gegner. Vorher traf Fiona dort auf keinen, Lea auf zwei bis drei.
- Fionas Bosse brauchen drei statt zwei Treffer, damit sie alle drei Phasen zeigen. In Welt 18 ist der Boss jetzt Pflicht.
- Behoben: Siegtexte und der Hinweis an der gesperrten Flagge wurden erzeugt, aber nie angezeigt. Beim Verlassen einer Bonusröhre konnte man sofort getroffen werden. Fleischfresserpflanzen kamen beim ersten Mal teils ohne volle Ankündigung.
- Ein gemeinsamer Zeichenweg statt drei, rund 3.900 Zeilen alter Gegnercode entfernt.
- Neue Prüfungen: kein Angriff ohne Ankündigung, drei Phasen je Boss, Ausgang bleibt bis zum Finale zu. `tools/enemy-sheet.mjs` zeigt alle Zustände als Bogen.

## 22.12.2026: Lea als Turnerin, ruhigere Bildzeiten (umgesetzt und geprüft, nicht freigegeben)
- Spagatsprung aus dem Lauf mit gestreckten Beinen.
- Spezialmove im Stand: Handstand mit Aufschwung über den Spagat, danach Landepose. In Bewegung: Rad oder Überschlag, Hände und Füße bleiben am Boden stehen, wo sie aufsetzen.
- Am Ziel ein Salto aus dem Stand mit präsentierter Landung.
- Der Spezialmove löste bei allen Figuren die Schmerzhaltung aus, das ist behoben.
- Der Boden wird in Vierteln vorbereitet. Die Spitzen beim Zeichnen des Bodens sanken von 300 bis 380 auf höchstens rund 80 je Bild.

## 22.12.2026: Paket 2, Grafik, Licht, Lesbarkeit (umgesetzt und geprüft, nicht freigegeben)
- Tiefe: Himmel, Ferne und Nähe sind aus den vorhandenen Weltbildern geschnitten und bewegen sich gegeneinander. Dazu kommen Mittelgrund und Vordergrund je Welt, etwa Korallen, Kristalle, Kronleuchter und Lavendel. In zwei Strandbildern bleibt das Weltbild ein Stück, weil Palmen und Takelage sonst einen Schleier zeigen.
- Lesbarkeit: Die Hintergründe treten im Dunst zurück, Boden und Figuren stehen klar davor. Figuren und Gegner haben eine feine Lichtkante in der Farbe der Welt, jede Lauffläche eine helle Oberkante. Gefahr trägt Rot mit Warndreieck.
- Der neue Graustufentest misst das in allen 20 Welten und gehört zu den Pflichtprüfungen.
- Schärfe: Boden, Kacheln und Kulisse werden in der Auflösung des Geräts berechnet. Das Handy zeichnet je nach Leistung mit einfacher, 1,5-facher oder doppelter Auflösung und passt sich selbst an.
- Gemalte Gegenstände statt Strichzeichnung: Münzen je Welt, Noten, Fragezeichen, Fahnen, Federn, Schalter, Türen, Stacheln, Röhren, Aufzüge, Seile, Ringe, Glocken, Schilder, Feuerkugeln, Verfolger. Gezeichnet bleiben die Tastatur und das Cockpit-Zubehör in Welt 20.
- Wasser, Lava und Schleim mit eigener Oberfläche. Lichtstrahlen, Pollen, Schnee, Glut, Blasen und Nebel je Welt.
- Rund 4.000 Zeilen ungenutzter alter Zeichencode entfernt.
- Kollision, Level und Bewegungswerte unverändert.

## 22.12.2026: Paket 1, vierte Runde, rundere Bewegung (freigegeben am 22.12.2026, auf dem Arbeitszweig, noch nicht live)
- Ruckeln behoben: Boden und Gegenstände wurden auf ganze Spielpixel gerundet, die Figur nicht. Im Lauf zitterte der Boden deshalb unter den Füßen. Jetzt liegt die ganze Ansicht auf dem Pixelraster des Geräts, und ungenaue Zeitangaben des Browsers werden ausgeglichen. Das gilt für alle Welten und alle Objekte.
- Laufen: längere Schritte in ruhigerem Takt, Füße setzen weich auf und stoßen weich ab, das Knie schnappt nicht mehr durch. Der Rücken fängt das Wippen ab, der Kopf gleitet mit.
- Anlaufen und Anhalten: Der erste Schritt drückt vom hinteren Fuß ab. Beim Anhalten schwingt der Schritt aus, erst setzt der eine Fuß auf, dann zieht der andere nach. Arme und Hüfte pendeln nach.
- Jede Bewegung nimmt jetzt Schwung auf, statt mit einem Ruck zu starten. Im Sprung folgen die Arme kurz nach den Beinen.
- Im Flug streckt sich die Figur leicht, bei der Landung gibt sie nach.
- Hände öffnen und schließen sich fließend, vorher sprang das Bild von Faust auf offen. Beim Umdrehen ist kein doppeltes Gesicht mehr zu sehen.
- Im Stand wandert das Gewicht langsam von einem Bein auf das andere.
- Lolli und Kochlöffel werden im Lauf höher gehalten. Vorher verdeckte die andere Faust sie bei jedem Schritt.
- Kollision und Bewegungswerte unverändert.

## 22.12.2026: Paket 1, dritte Runde, mehr Tiefe für alle vier Figuren (nicht freigegeben, überarbeitet siehe oben)
- Umdrehen führt durch die Vorderansicht. Vorher wurde das Bild nur schmal gestaucht und wieder breit gezogen.
- Kopf, Oberkörper, Hose und Rock wandern wie auf einer Rundung: Ohr, Augen und Nase verschieben sich je Kopf nach ausgemessenen Punkten. Arme und Beine kreisen um die Körpermitte und behalten ihre Dicke.
- Pirouette von Fiona und Vio mit echter Rückansicht, der Hinterkopf ist aus den gemalten Haaren gebaut. Lolli, Kochlöffel und Tasche bleiben dabei in derselben Hand.
- Weiche Rundung durch Licht und Schatten auf jedem Körperteil. Was näher am Betrachter ist, wird etwas größer gezeichnet.
- Der Oberkörper dreht sich im Lauf gegen die Hüfte, der Kopf schaut sich im Stand leicht um.
- Krone und Kochmütze sitzen mitten auf dem Kopf, von vorn sind beide Flügel zu sehen.
- Dreht die Figur mitten in Salto oder Pirouette um, läuft der Trick in derselben Richtung weiter.
- Kollision und Bewegungswerte unverändert.

## 22.12.2026: Paket 1, zweite Runde für alle vier Figuren (nicht freigegeben, überarbeitet siehe oben)
- Haltung: Die Schulter sitzt weiter hinten, der Rumpf lehnt sich im Lauf nach vorn, die hintere Faust schwingt hinter den Körper. Maßstab sind die gemalten Laufposen.
- Übergänge: Jede Bewegung läuft weich an und aus. Haare ziehen als Kette vom Ansatz bis zur Spitze nach, der Unterarm folgt dem Oberarm.
- Umdrehen ist eine Bewegung von wenigen Bildern, der Kopf geht voran. Vorher sprang das Bild auf die andere Seite.
- Neue Sprünge: aus dem Stand senkrecht mit beiden Armen, im Lauf abwechselnd weiter Sprung und gestreckte Faust, Hocke beim Abprall von Gegnern und Federn. In der Luft bewegen sich Arme und Beine weiter.
- Doppelsprung: Salto bei Lea und Stephan, Pirouette bei Fiona und Vio. Auch der Sprung vom Trampolin wird in der Hocke gedreht.
- Im Stand wechseln sich Winken, ein eigener Zeitvertreib je Figur und Strecken ab.
- Jubelsprünge am Ziel: Die Figur landet, jubelt, und die Ergebniskarte erscheint 1,4 Sekunden später. Neuer Sturz beim Verlust eines Lebens.
- Die Flügel sitzen fest am Rücken und machen Salto, Pirouette, Umdrehen und Rutschen mit.
- Fehler behoben (nur Rechner mit Maus): Die Fläche für den Leuchteffekt verdeckte nach dem Ziel und in Menüs das Bild darunter.
- Weiche Schatten von Kopf, Arm und Saum, Licht von oben, hellere hintere Gliedmaßen. Beim Blinken nach einem Treffer scheinen keine Einzelteile mehr durch.
- Der Schreck kommt nur noch bei langen Stürzen, nicht mehr bei jedem Sprung.
- Kollision und Bewegungswerte unverändert.

## 22.12.2026: Paket 1, Fiona, Vio und Stephan neu (erste Runde, nicht freigegeben, überarbeitet siehe oben)
- Alle drei bestehen wie Lea vollständig aus ihrer gemalten Vorlage. Stephan nutzt die schärfere Vorlage `jungle-papa.webp`.
- Sternkostüme aus den eigenen Posen: Zuckerkönigin mit Krone, Lolli und schwingendem Rock; Köchin mit Haube, Schürze, Schleife und Kochlöffel; Chef mit Anzug, Sonnenbrille und Aktentasche.
- Eigene Spezialbewegungen: Fiona schwingt den Lolli, Vio wirbelt den Kochlöffel, Stephan holt mit der Tasche aus.
- Requisiten hängen mit eigener Trägheit in der Hand und verschwinden an Ranke, Wand und im Wasser.
- Das erschrockene Gesicht von Vio und Stephan ist aus dem eigenen Gesicht abgeleitet, weil es dafür keine gemalte Vorlage gibt.
- Feine Spalten in der Kleidung bei starkem Vorbeugen behoben (auch bei Lea).

## 22.12.2026: Paket 1, Lea neu (freigegeben, danach mit der zweiten Runde überarbeitet)
- Lea besteht jetzt vollständig aus ihrer gemalten Vorlage: Arme, Beine, Haare und Kleidung biegen sich weich, keine Gelenkstücke mehr.
- Neuer Lauf mit voller Streckung und Flugphase, fünfphasiger Sprung, eigene Haltungen für Bremsen, Rutschen, Ducken, Wand, Ranke, Klettern, Schwimmen, Stampfer, Gleiten, Greifen und Treffer.
- Fünf Gesichter: Lächeln, Freude, Lachen, Schreck, Blinzeln.
- Turnkostüm (Stern) aus den eigenen neun Posen, mit Pferdeschwanz.
- Hut und Brille drehen sich mit dem Kopf, das Greifseil beginnt an der Hand.
- Kollision und Bewegungswerte unverändert.

## 22.12.2026: Paket 0, Fundament (umgesetzt und geprüft, noch nicht veröffentlicht)
- Alle zehn Röhren führen wieder in ihren Bonusraum und zurück.
- Welt 16 ist wieder zu schaffen: Der Boss steckte im Boden und wurde hinter die Bosssperre geschoben, das Ziel blieb verschlossen.
- Ein Fehler beim Zeichnen hält das Spiel nicht mehr an.
- Automatischer Durchlauf aller 20 Welten mit allen vier Figuren bis zur Flagge.
- `npm run qa` prüft alles und steht vor jeder Veröffentlichung.
- 3,6 MB nie gezeichnete Bilder entfernt (Archiv), Datei 20,3 statt 23,9 MB.

## Fundament & Balancing (v260–v276)
- **v260** Hügel-Auflage am Mittelpunkt (kein Schweben) + Kollisionsbreite = 1 Tile (sauberer Block-Abgang).
- **v263** Gegner aus Checkpoint-/Zielzonen; Fundament: Level-Guards + Pipeline-Check.
- **v264** Gegner-Cluster entzerrt (Welt 9/10, Mindestabstand ≥ 4).
- **v265** Welt-13 Moving Platform breiter (3) + langsamer (0.5).
- **v266** Welt-12 Trampolin aus Checkpoint-Box; Guard kennt Smooth-Hills.
- **v267/268** Puffer-Schilder vor harten Lücken (W3/W6/W13).
- **v270** Welt-13 Kopf-Hänger v1 behoben (Stations-Plattformen → Einweg); Bluefield-Münzen als Glühbirnen.
- **v271–v276** Welt-13 Paket E: GO-LIVE-Zielschild, Werte-Billboards, Produkt-Chips, Stations-Kulissen, Geheimraum „Serverhalle DE", Labor-Deko.

## Game-Feel & B2B (v277–v281)
- **v277** kräftigere Landung (Squash/Stretch).
- **v278** Collect mit steigender Combo-Tonhöhe.
- **v279/280** Welt-13-Siegscreen mit Premium-CTA, klickbar → bluefield-solutions.de/labor.
- **v281** autarker Funnel-Hook (`bluefield_start`/`golive`/`cta_click` via dataLayer/Callback/CustomEvent).

## Welt-13-Wiese & Himmel (v282–v297)
- **v282/283** Wiese: wehende Grasbüschel, dichtere Deko, blaue Kiesel, Wiesen-Blumen; Ambient (Schmetterlinge/Pollen).
- **v294** **Wiese komplett überarbeitet** — durchgehende blaue Wiese OHNE sichtbare Erde: Halme aus EINER Quelle (Bodenband, Ebene==Hügel), Erd-Palette angeglichen, warmer Hügel-Volumen-Verlauf + AO/Licht auf Blau, Shimmer behoben (Welt-Raster), Hügel-Strich behoben.
- **v295** Wolken + fernste Parallax-Hügelkette.
- **v297** dezente God-Rays + Horizont-Bloom (abgeschwächt).

## Bluefield-Marke (v298–v301)
- **v298** „Proben unter Glas" (U1/MatchSuite/GKV als Kulturen unter Glasglocken je Reifegrad).
- **v299** Terminal-Schilder im `//`-Stil.
- **v300** Kopf-Hänger über Hügeln behoben (fire@14/cape@50/super@124 angehoben).
- **v301** Terminal-Boot-Intro beim Levelstart.

## Startbildschirm-Umbau (v302–v312)
- **v302** Level sofort klickbar (kein Lock-Flash, `unlockAllWorlds`-Lazy-Init).
- **v303** zentrale Figuren-Auswahl (Hero, animierte Sprites).
- **v304** coole Figuren-Moves (laufen+hüpfen / Idle-Wippen).
- **v305** Tagline-Badge + Hintergrund-Tiefe (Spotlight + Vignette).
- **v306** Level-Karten (Hover-Lift, Press-Feedback, Fokus-Ring).
- **v307** Top-Bar aufgewertet (Hover/Fokus, Avatar-Initiale).
- **v308** untere Lauf-Figuren hüpfen (versetzter Rhythmus).
- **v312** **Zwei-Schritt-Flow** (Figur → Level), Schritt-1-Design (Bühne/Podest/Namensschild), größere Figuren, kompaktes iPhone-quer-Layout (kein großer fixer Titel).

## Retention: Abschluss-Screen (v313–v314)
- **v313** 3 Wertungs-Sterne mit Labels (Ideen / Ohne Treffer / Tempo), pro Kriterium, alle Welten.
- **v314** Bestwert-Anzeige + pulsierendes „Neuer Rekord!"-Badge (vs. vorheriger Bestwert), alle Welten.

## Welt-13-Optimierung: Erklärungen · Gegner · Power-Ups · Moves · Figur (v315–v324)
- **v315** Erklär-Panels (Intro/Werte + Produkt-Panels U1/MatchSuite/GKV).
- **v316** Werte-Panel (server_de/dsgvo/pay-on-success/eigenfinanziert/keine us-systeme) an col 82.
- **v317** Ambiente-Mono-Marker im Himmel (probe 00, standort, server_de/dsgvo, 100% de, schleuse).
- **v318** Goomba → bluefield-„Bug" (rot-oranger Käfer).
- **v319** Koopa → „Legacy-System" (Server-Box + LEDs); Bombe mit „schlechte Idee"-Glühbirne.
- **v320** Power-Up-Namen (PROTOTYP / SKALIERUNG / DSGVO-SCHILD / GO-LIVE).
- **v321** Schild-Item optisch als DSGVO-Schild (Schildform + Vorhängeschloss).
- **v322** **Ship-it-Dash** (neue Fähigkeit: E / Touch-» → Horizontal-Boost mit Cooldown, Staub/Whoosh/Shake, SHIP-IT-Label).
- **v323** Ship-it-Dash Afterimage (faint blaue Nachzieh-Silhouetten).
- **v324** **Berater-Figur** als Spielfigur in Welt 13 (12-Frame-Set aus Uploads, uniform/feet-aligned/rechts-gerichtet, immer statt Lea/Fiona).

## Game-Feel · Bestzeit · Boss (v325–v334)
- **v325** Berater-Figur Welt 13 20 % größer (gekapselt, Fiona/Lea unberührt).
- **v326** Ship-it-Dash durchbricht Gegner (alle Welten, `tryDashContactKill`).
- **v327** Berater nutzt eigenes 12-Frame-Mapping (Fix falsche Posen bei Lea-Wahl).
- **v328** Feuerblume Welt 13 → **Prototyp-Laborkolben** (bluefield-Zweig).
- **v329** Cape Welt 13 → **Skalierungs-Wachstumschart**.
- **v330** Super-Stern Welt 13 → **GO-LIVE-Deploy-Symbol**.
- **v331** Markttest-Abgründe optisch zugespitzt (Tiefensog, Warnkanten, durchgefallene Ideen).
- **v332** **Bestzeit pro Level** (`bestTimes` im Profil, Anzeige + „NEUE BESTZEIT"-Badge, alle Welten).
- **v333** **Stampf-Boss** Stufe 1 (3 HP von oben, Patrouille, HP-Pips, immun gegen Dash/Stern).
- **v334** Boss als Endgegner vor die Flagge.

## Welt-13-Redesign: Bluefield-Produktreise (v335–v347)
Welt 13 ist jetzt eine 4-Sektionen-Reise (~284 Spalten) nach Schul-Level-Vorbild.
- **v335** Etappe A — 4 Sektionen, doppelte Länge, Elemente/Boss/Proben neu verteilt. `BLUEFIELD_SECTION_BOUNDS = [71,142,213]`.
- **v336** Etappe B — Sektions-Farbstimmung mit Cross-Fade + Mono-Label.
- **v337** Immersive U1-Sektion (vollflächig, geclippt) + Bluefield-Willkommens-Text (screen-fix).
- **v338** U1-Sektion auf **weißen** Hintergrund + Produktclaim „Unser Produkt, der U1-Optimierer".
- **v339** **Schleusentüren** an den Grenzen (→ U1-OPTIMIERER / MATCHSUITE / GKV-VERGLEICH).
- **v340** **MatchSuite-Welt** (Blueprint-Look, Berater↔Projekt-Matching, Match-Score).
- **v341** **Neblige GKV-Welt** (Nebelschwaden, schemenhafte Vergleichstabelle, „in Planung").
- **v342** Tür-Durchgangseffekt (Vordergrund-Schleusenschleier — Figur verschwindet kurz dahinter).
- **v343** Politur: Willkommens-Sektion hell/freundlich, Labels an die Reise angepasst.
- **v344** Willkommens-Welt mit **Portal** + **Ideen-Baum** (Glühbirnen reifen zu €/↔/? Produkt-Symbolen).
- **v345** Boss-Arena Kern: **Flagge erst nach Boss-Sieg** frei (Boss verpflichtend, Hinweis „Erst das Legacy-System besiegen!").
- **v346** **Boss-Arena-Kulisse** (Legacy-System-Server-Racks, rote Warn-Spotlights, Kampfzone, Namensschild).
- **v347** **Boss-Sieg-Sequenz** (Hit-Stop, Shake, Explosion, „SYSTEM DOWN!" / „→ GO LIVE frei!").

## Welt-13-Reise: Feinschliff & Endkampf (v348–v351)
- **v348** MatchSuite-Welt aufgewertet (Briefing-Panel, schwebende Skill-Wolke, Kandidaten-Terminals).
- **v349** GKV-Welt aufgewertet (Kassen-Vergleichskarten, schwebende Fragezeichen, „in Bau"-Vergleichsportal).
- **v350** **Sichtbare Energiewand-Barriere** vor der Flagge (`bossGate`): kollidierende Barriere-Säule + Vordergrund-Energiewand, verschwindet bei Boss-Sieg mit „ZUGANG FREI!".
- **v351** **Boden pro Sektion** (`tintBluefieldGround`): U1 heller Office-Boden, MatchSuite Blueprint-Navy, GKV neblig-grau, Willkommen blaue Wiese — folgt der Hügelkurve.

## Boss-Fight & globaler Look (v352–v357)
- **v352** Boss mit **Phasen** (schneller/aggressiver pro Treffer) + **Sprung-Attacke** + roter Phasen-Aura.
- **v353** **Boss-Projektile**: der Boss wirft „Fehler"-Glitches Richtung Spieler (rote `!`-Blöcke). Dabei den fehlenden Boss-Update-Pfad in `entity_step.ts` ergänzt — der Boss bewegt sich jetzt korrekt (Patrouille in der Arena, Sprung, Wurf).
- **v354** Performance-Analyse Desktop: Backing-Store-Cap getestet — Messung via FPS-Overlay zeigte **56–60 FPS** (kein echtes Problem, „langsamer"-Eindruck = Kamera-Zoom). Cap wieder entfernt → volle Bildschärfe.
- **v355** **Parallax-Tiefe** in Welt 13: ferne, langsamer scrollende Silhouetten-Ebenen (U1 helle Bürotürme, MatchSuite navy Struktur-Türme, GKV Nebel-Silhouetten). `drawBluefieldFarLayer`.
- **v356** **Globale weiche Vignette** über das fertige Bild (cinematischer Look, alle Welten).
- **v357** **Globaler weicher Glow/Bloom** (blur + additiv über das Bild) — helle Bereiche glühen sanft, premium-Look.

## Grafik-Umbau & Time-Attack (v358–v381)
*(aus Handover verdichtet; Detailtags v358–v361 nicht einzeln dokumentiert.)*
- **Safari-Falle gebannt:** Vollbild-Bloom via self-referencing Canvas-Draw (`ctx.drawImage(this.canvas)` mit blur/`lighter`) verursachte schwarzen iPhone-Bildschirm → ersetzt. Glow ausschließlich über **gebackene Discs** (`gfx/glow.ts`, `getGlowDisc`/`stampGlow`, Frame-Budget 18). Kein `ctx.filter`/`shadowBlur` im Frame-Loop.
- **Welten-Farb-Grading** (`gfx/grade.ts`, `WORLD_GRADE` je Welt): multiply-Tint + optionales Kontrast-Overlay, angewendet nach Vignette/Lichtstimmung, vor Grain.
- **Grain/Dither** (`gfx/noise.ts`), statische Lichtstimmung (gecachter Gradient), **Kanten-Highlight** aller Welten (`TOP_RIM` in tiles.ts), Makro-Tile-Variation, zweite Ferne-Ebene Eis.
- **Performance-Fix:** `shadowBlur` + Live-Halo aus `drawCoin` entfernt.
- **Time-Attack-Geist** komplett: Aufzeichnung in `engine.update`, `saveGhost`/`getGhost` (storage.ts), Ein/Aus über `settings.showGhost`, interpolierte Kopf+Körper-Silhouette in render.ts.
- **Welt-1-Bug** behoben (Note-Block-Sprungfeder col 18 blockierte Laufweg → entfernt, Münzreihe gesenkt).
- **Bodennebel Dschungel** (gebackene, driftende Disc).

## Hintergrund-Aufwertung, Balance & Release-Prep (v382–v389)
- **v382** Bodennebel-Helfer aus dem Dschungel extrahiert (`drawGroundFog`, wiederverwendbar) + Rollout auf **Höhle/Vulkan/Schloss** (welt-passende Farben).
- **v383** Bodennebel-Rollout **Tiefsee** (dichterer Schwebeschleier) + **Space** (sehr dezent, Nebula-Anmutung).
- **v384** Bodennebel-Rollout **Strand/Outback/Wolken/Eis** — Rollout abgeschlossen (10 von 13 Welten; Schule/Superfly/Bluefield bewusst ausgelassen).
- **v385** **Wolkenschatten** (`drawCloudShadows`, gebackene Disc, ~5 % Deckkraft, langsam driftend) für die hellen Außenwelten (Dschungel/Strand/Wolken/Outback) — „eine Wolke zieht vor die Sonne".
- **v386** **Welt 7 (Eis):** zwei harte 1-Tile-Eistreppen (col 74–76, 162–164) → glatte kollidierbare **Eis-Rampen** (`terrainHills`), kein Lauf-Hänger mehr. **Release-Blocker:** `unlockAllWorlds` auf `false` (Test-Zugriff via Einstellung „🗺️ Alle Welten").
- **v387** **Balance-Fix:** Welt 11 (Schule) & 12 (Superfly) hatten **null Power-Ups** → je 4 Blöcke ergänzt (Super/Schild + 2 Herzen, fair verteilt vor harten Abschnitten/nach Checkpoint).
- **v388** **Balance:** Welt 5 (Outback) entschärft — Gegner-Dichte 7.0 → 6.0 (2 Gegner entfernt), 1 Wasserloch (160–162) geschlossen → Kurve passt zu W4/W6.
- **v389** **Balance:** Welt 9 (Tiefsee) geglättet — 18 → 14 Gegner (Dichte 8.2 → 6.4), ein Fisch → **Qualle** als 4. Gegner-Art (weniger „spammy").

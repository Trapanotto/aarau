# Aarau zu Fuss

**[Aarau im Browser erkunden](https://trapanotto.github.io/aarau/)**

Ein frei begehbarer Ausschnitt der Aarauer Altstadt in einer eigenen WebGL-2-Engine. Für den Rundgang empfiehlt sich ein Desktop-Browser mit Hardwarebeschleunigung. Die Webversion lädt die Materialien und Geodaten von GitHub Pages. Schritte und Stadtgeräusche entstehen direkt im Browser.

![Blick durch die Rathausgasse zum Inneren Tor](previews/Rathausgasse.jpg)

[Unikum und Brillenhaus](previews/Fassaden.jpg) · [Mittagssonne](previews/Mittag.jpg) · [Blaue Stunde](previews/Blaue-Stunde.jpg) · [Bildnachweise](FOTOS.md)

## Rundgang

Der Start liegt auf der Vorderen Vorstadt mit Blick zum Obertorturm. Rechts neben dem Turm führt der Torbogen auf die Rathausgasse. Dem Strassenverlauf leicht nach links durch das Innere Tor folgen. Am Ende der Gasse steht das Rathaus mit dem Treppengiebel.

| Aktion | Eingabe |
| --- | --- |
| Gehen | W, A, S, D |
| Schneller gehen | Shift gedrückt halten |
| Umsehen | Maus oder Pfeiltasten links und rechts |
| Blick heben und senken | Maus oder Bild auf und Bild ab |
| Pause | Esc oder P |
| Wieder einsteigen | Weitergehen anklicken |
| Zum Ausgangspunkt | Runder Pfeil rechts neben Weitergehen |

Vor dem Start lässt sich die Lichtstimmung mit den Pfeilen unten rechts wechseln. Im Pausenmenü sind alle vier Varianten direkt wählbar. Bodycam auf null reduziert die Kopfbewegungen und die Linsenverzeichnung. Bei geringerer Grafikleistung die Renderauflösung auf 72 % stellen. Die Taste P öffnet auch dann das Menü, wenn der Browser die Mausfreigabe mit Esc selbst verarbeitet.

## Umfang und Genauigkeit

Der frei begehbare Ausschnitt reicht über rund 247 × 266 Meter. Die Umgebung reicht zur Darstellung weiter. Der Fokus liegt auf dem Weg zum Rathaus. Die Häuser übernehmen vermessene Grundformen und Dachgeometrie. Obertorturm und Torhaus sind eigenständige Modelle. Die Süd- und Ostansicht des Turms, beide Torseiten, die Häuserzeile um die Neue Apotheke und die Giebelfront des Saxerhauses verwenden perspektivisch angepasste Bildausschnitte. Turmuhr, Totentanz und Sonnenuhr sind eigenständige Flächen mit Nahaufnahmen. Das Innere Tor und das Rathaus erhielten zusätzliche, von Hand gezeichnete Bauteile. Für die Häuser an der Rathausgasse 20, 22 und 27, die Laterne, das Innere Tor und weitere markante Stellen sind Fotoausschnitte mit modellierten Bauteilen kombiniert. Zu den räumlichen Details gehören das Schaufenster des Uhrenladens, Fensterbänke, Geländer, Markisen, Schirme, Kartenständer und der Stadtbach. Andere Fenster, Schilder, Auslagen, gemalte Motive und die meisten Stadtmöbel sind gestalterische Annäherungen. Die Quellen stammen aus unterschiedlichen Jahren. Die dargestellten Geschäfte bilden keinen einheitlichen Stichtag ab. Die Rekonstruktion ist ein 3D-Modell ohne Anspruch auf fotogrammetrische Genauigkeit. Die Turmuhren zeigen eine feste Zeit. Die Ladenauslagen verwenden Panoramen hinter der Verglasung. Innenräume sind nicht begehbar. Abseits der Hauptgasse können an einzelnen Gebäuden Details fehlen oder sich überlagern. Die virtuellen Lichtstimmungen sind frei gestaltet.

## Projekt starten und prüfen

Mit Node.js ab Version 20 im Projektverzeichnis starten.

```sh
npm start
```

[Lokale Entwicklungsversion öffnen](http://127.0.0.1:5077). Der Server ist nur auf dem eigenen Rechner erreichbar. Die gebündelte HTML-Datei funktioniert unabhängig davon. Die index.html im Hauptverzeichnis gehört zur Serverversion.

```sh
npm test
npm ci
npm run build
```

Der Test verwendet die lokal gespeicherten Daten. Die Entwicklungsabhängigkeiten werden zum Bündeln sowie zum Aufbereiten der Materialien benötigt. Der Build erzeugt dist/Aarau.html für den Offline-Betrieb und aktualisiert die komprimierten Geodaten in public/packed. Die erzeugte HTML-Datei lässt sich per Doppelklick öffnen. Im Startbildschirm sind unter «Fotos» alle Bildnachweise enthalten. Für GitHub Pages liefert der Branch main das Stammverzeichnis aus. Die relativen URLs funktionieren auch im Projektunterordner /aarau/.

## Umsetzung

- Die eigene WebGL-2-Engine in src/engine.js und src/shaders.js verwaltet die Renderdurchgänge, Schattenkarte, Umgebungsspiegelung, reflektierende Bodenebene, Umgebungsverdeckung, Belichtungsmessung und Filmkurve. Bei 100 % und 125 % nutzt sie auf unterstützter Hardware zusätzlich Multisampling.
- src/world.js kombiniert das Gelände, die Stadtgeometrie, Kollisionen und nach Entfernung gestaffelte Fassadendetails. src/landmarks.js enthält die Sonderbauten. src/atlas.js zeichnet Schriftzüge, Uhren und Zierelemente.
- src/rathausgasse.js projiziert vermessene Bildausschnitte auf die Fassaden und setzt die Ladeneinbauten zusammen. Die Zuordnung der Geschäfte zu den Gebäude-IDs steht in src/shops.js. tools/sky.py berechnet die Sichtbarkeit des Himmels für acht Höhen und 32 Richtungen aus der Dachgeometrie.
- src/player.js koppelt Bewegung, Augenhöhe und Kamera an den Weg. Das Kameramodell verbindet eine gedämpfte Schrittbewegung mit einer mittenbetonten Belichtung, einer leichten Linsenverzeichnung und einer aus Tiefe und Kamerabewegung berechneten Bewegungsunschärfe. src/audio.js erzeugt Schritte, Strassenrauschen, Vogelstimmen, Glocken und räumliches Brunnenrauschen mit der Web Audio API.
- Der lokale Ursprung ist LV95 E 2 645 746, N 1 249 190, Höhe 384 m. Die Achsen zeigen nach Osten, oben und Süden. Der begehbare Bereich ist in src/world.js begrenzt.

## Quellen

- © swisstopo. [swissBUILDINGS3D 3.0](https://www.swisstopo.admin.ch/en/landscape-model-swissbuildings3d-3-0-beta), CityGML-Kachel 1089-14, Ausgabe 2024. [swissALTI3D](https://www.swisstopo.admin.ch/en/height-model-swissalti3d), Kachel 2645-1249, Ausgabe 2021, Rasterweite 0,5 m. [Nutzungsbedingungen](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste).
- Strassenachsen, Brunnen, Bäume und Bänke © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright). Die abgeleiteten Strassendaten in public/assets/streets.json und public/assets/lanes.bin werden unter der [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/) bereitgestellt.
- [Poly Haven](https://polyhaven.com/license) stellt die verwendeten Materialkarten und Umgebungspanoramen unter CC0 bereit. Alle Assetnamen stehen in tools/pack.mjs.
- Als visuelle Referenzen dienten das [Denkmalschutzinventar des Kantons Aargau](https://www.ag.ch/denkmalpflege/suche/detail.aspx?ID=1160), die Ansichten des [Oberen Turms](https://de.wikipedia.org/wiki/Oberer_Turm_(Aarau)) und des [Rathauses](https://de.wikipedia.org/wiki/Rathaus_Aarau) sowie die [Informationen zur Aarauer Altstadt](https://www.aarauinfo.ch/ausflug/aarau-auf-eigene-faust-entdecken). Die zwanzig verwendeten Fotografien von Wikimedia Commons sind mit Urheber, Lizenz und Bearbeitung in [FOTOS.md](FOTOS.md) dokumentiert. Die Bildnachweise gelten auch für die im Rundgang sichtbaren Fotoausschnitte und die Vorschaubilder.
- Geschäftsbezeichnungen und Adressen orientieren sich unter anderem an [Brillenhaus](https://www.brillenhaus.ch/), [Unikum](https://www.unikum-boutique.ch/kontakt), [Laterne](https://www.laterneaarau.ch/kontakt), dem [Adressverlauf der Rathausgasse 25](https://www.addresshistory.ch/rathausgasse-25-5000-aarau-switzerland) und den lokal ausgewerteten OpenStreetMap-Daten.

## Optionale Aufbereitung

Die vorverarbeiteten Dateien liegen in public/assets. Wer sie erneut erzeugen will, legt die folgenden Rohdaten im Ordner .work ab.

| Datei | Quelle |
| --- | --- |
| buildings.zip | [CityGML 1089-14](https://data.geo.admin.ch/ch.swisstopo.swissbuildings3d_3_0/swissbuildings3d_3_0_2024_1089-14/swissbuildings3d_3_0_2024_1089-14_2056_5728.citygml.zip) |
| height.tif | [swissALTI3D 2645-1249](https://data.geo.admin.ch/ch.swisstopo.swissalti3d/swissalti3d_2021_2645-1249/swissalti3d_2021_2645-1249_0.5_2056_5728.tif) |
| osm.xml | [OpenStreetMap-Ausschnitt](https://api.openstreetmap.org/api/0.6/map?bbox=8.0400,47.3903,8.0469,47.3945) |

Die Reihenfolge der Gebäude in der angegebenen CityGML-Ausgabe bestimmt die lokalen Modell-IDs. Andere Ausgaben benötigen eine neue Zuordnung. Der OpenStreetMap-Ausschnitt kann sich ändern.

```sh
python -m pip install -r tools/requirements.txt
python tools/extract.py
python tools/roads.py
python tools/city.py
python tools/sky.py
python tools/materials.py
node tools/pack.mjs
node tools/photos.mjs
npm run build
```
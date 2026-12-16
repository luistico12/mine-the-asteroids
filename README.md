# Letzter Brocken

Ein Asteroid, 90 Tage, 500.000 m³. Ego-Bergbau im Browser mit three.js, Voxel-Fels,
weicher Oberfläche und Supabase-Bestenliste.

## Was du tust

- Mit dem Lander auf dem Asteroiden landen. Oben läuft der Zähler: wie viele m³ noch im Fels sind.
- In Ego-Perspektive über den Fels laufen und Gestein abbauen. Jeder Schlag entfernt eine Kugel
  aus dem Voxelfeld. Große Brocken brechen ab und schweben davon; du kannst auf ihnen stehen.
- Die Luft läuft ab. Ist der Tank leer, endet der Tag im Lander. Dort wird das Erz verkauft.
- Im Lander kaufst du besseres Werkzeug (Spitzhacke → Bohrhammer → Kernbohrer → Sprengladungen →
  Schwarmraketen), Bordkanonen, Lufttanks und Düsen. Kanonen feuern von selbst auf den Fels.
- Ziel: 500.000 m³ abbauen, bevor 90 Tage vorbei sind. Das Museum im Lander sammelt Fundstücke.
- Der Lauf wird automatisch gespeichert: Tag, Fracht, Luft und jeder Krater liegen im lokalen
  Speicher (LocalStorage). Im Menü geht es mit „Lauf fortsetzen“ weiter. Geprüft wird der
  Fortschritt an der Plattform (flacher Kern, grober Ring aus Brocken und Mulden) und an der
  Bestenliste (nur Läufe ab 50 m³).

## Steuerung

Desktop: WASD laufen, Maus umsehen, Linksklick schlagen, Leertaste springen, Shift Düsen,
E einsteigen, Esc Pause (Esc gibt zuerst den Mauszeiger frei und pausiert dabei).

Touch: Das Steuerkreuz links unten läuft in vier Richtungen, ein Tipp gibt einen kurzen Schritt.
Die linke untere Spielfläche lässt sich zusätzlich als schwebender Stick ziehen. Auf der übrigen
Fläche zieht man zum Umsehen; ein kurzer Tipp links oder rechts dreht die Sicht um 22 Grad.
Die Tasten rechts unten heißen Schlag, Sprung, Düsen, Lander und Pause und reagieren schon auf
einen kurzen Tipp. „Schlag“ sucht beim Tippen auch den Boden in Reichweite ab, damit man nicht
genau zielen muss. „Lander“ leuchtet gelb, sobald du nah genug bist.

## Oberfläche

- Ruhiges Leitstand-Design auf Basalt (#0A0B0D): Flächen #131519, Linien #2A2E35, Text #E6E4DE,
  gedämpft #8C9099, Akzent Amber (#D9A05B) nur für Aktion und Fokus, Rostrot (#C2543F) nur für
  Gefahr. Alle Kanten sind 2 px, alle Abstände folgen dem 8-px-Raster, nichts ist gerundet.
- Barlow Condensed für Überschriften, Zahlen und Aktionen, IBM Plex Sans für Text und Labels.
  Beide Schriften liegen lokal unter `assets/fonts/` (woff2, latin) und brauchen kein Netz.
- Das HUD zeigt Tag, Restvolumen mit Fortschritt, Guthaben, Luft, Fracht nach Erzart, Werkzeug,
  Bordkanone, Tiefe unter der ursprünglichen Oberfläche und die Zeit. Die Tiefe wird aus einer
  Kopie des Voxelfelds vor dem ersten Krater berechnet.
- Touch-Steuerung: Steuerkreuz und Aktionsfeld mit mindestens 44 px hohen Zielen, ein schwebender
  Stick als Quadrat mit Fadenkreuz, klare Druckzustände. Hoch- und Querformat sind getrennt
  gestaltet.

## Technik

- Reines HTML, CSS und JavaScript mit ES-Modulen, kein Build-Schritt. three.js r169 liegt lokal
  unter `vendor/three/` (Importmap in `index.html`); Supabase wird erst bei Bedarf nachgeladen
  und darf fehlen, ohne das Spiel zu blockieren.
- Voxelfeld mit 1 m Zellen (128³), Chunks von 16³ Zellen. Die Simulation bleibt kubisch; für die
  Anzeige extrahiert `js/core/smooth.js` per Surface Nets ein weiches Mesh pro Chunk. Jede Zelle
  besitzt eine Ecke pro Chunk-Rand (Halo), damit benachbarte Chunks ohne Risse aneinanderliegen.
  Nur geänderte Chunks werden neu gemesht. Erz färbt die Vertices ein.
- Mondtextur: `assets/textures/moon_albedo.jpg` und `moon_bump.jpg` (4K, NASA LROC / CGI Moon Kit,
  gemeinfrei). Ein GitHub-Actions-Workflow (`.github/workflows/mondtexturen.yml`) baut beide
  Dateien mit `scripts/build-moon-textures.py` aus der NASA-Quelle neu, sobald sich Skript oder
  Workflow ändern. Das spielfähige Gelände projiziert die Karte dreiachsig (triplanar) mit gespiegelter
  Wiederholung, damit die Texeldichte auch an steilen Kraterwänden konstant bleibt. Der Asteroid
  im Menü ist eine hochauflösende Kugel mit Rausch- und Kraterverformung und derselben Textur.
- Lauf speichern: Krater (Mittelpunkt, Radius) werden mitgeschrieben und beim Fortsetzen auf
  denselben Seed nachgeschnitten. Autosave alle 4 Sekunden, beim Pausieren, beim Tageswechsel
  und beim Verlassen der Seite.
- Alle Zahlen für einen Lauf stehen in `js/config.js`: Volumen, Tage, Luft, Werkzeuge, Kanonen,
  Erzpreise, Spielerphysik, Qualitätsstufen.
- Qualitätsstufe (niedrig/mittel/hoch) steuert Schatten, Partikelmenge, Sichtweite und Bloom.
  Pixel-Ratio ist auf 2 begrenzt.
- `npm test` startet die Tests mit `node --test` (Voxel-Abbau, Erz, Shop, Tag/Luft, Speichern,
  Endbedingung, Asteroidengenerator, weiches Chunk-Mesh).

## Supabase

Die Tabelle `runs` bleibt aus der ersten Fassung. Die Spalten werden so belegt:
`ore_mined` = abgebaute m³, `wave` = Tage, `duration_seconds` = Sekunden im Fels, `money` =
verdientes Geld. Läufe unter 50 m³ (`TUNING.minRankedVolume`) werden weder abgefragt noch
angezeigt. Die zuletzt geladene Bestenliste liegt zusätzlich in LocalStorage. Der Publishable Key
steht in `js/config.js`; niemals den Service-Role-Key einsetzen. Ohne Verbindung bleibt das Spiel
spielbar, Runs landen im lokalen Puffer.

## Dateien

```
index.html               Bildschirme, HUD, Touch-Steuerung
css/                     Tokens und Layout
assets/textures/         Mond-Albedo und Höhenkarte (4K)
vendor/three/            three.js r169 und genutzte Addons
js/config.js             alle Zahlen eines Laufs
js/game.js               Spielschleife, Physik, Abbau, Kanonen, Tage
js/ui.js                 HUD, Lander-Shop, Museum, Bestenliste, Einstellungen, Touch
js/net.js                anonyme Anmeldung, Profil, Bestenliste, Offline-Puffer
js/audio.js              WebAudio-Synth
js/core/voxel.js         Voxelfeld, Abbau, altes Würfel-Meshing (Tests)
js/core/smooth.js        Surface-Nets-Mesh für die Anzeige, Mond-UVs
js/core/asteroid.js      Asteroidengenerator mit Erzadern
js/core/economy.js       Werkzeuge, Kanonen, Erzverkauf
js/core/day.js           Luft, Tagesende, Endbedingung
js/core/save.js          Speicherstand (schemaVersion 2)
js/render/moon.js        Textur-Laden, Mondmaterial, Menü-Asteroid
js/render/               Szene, Modelle, Partikel
tests/                   node --test
```

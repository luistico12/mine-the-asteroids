# Letzter Brocken

Ein Asteroid, 90 Tage, 500.000 m³. Ego-Bergbau im Browser mit three.js, Voxel-Fels und
Supabase-Bestenliste.

## Was du tust

- Mit dem Lander auf dem Asteroiden landen. Oben läuft der Zähler: wie viele m³ noch im Fels sind.
- In Ego-Perspektive über den Fels laufen und Gestein abbauen. Jeder Schlag entfernt eine Kugel
  aus dem Voxelfeld. Große Brocken brechen ab und schweben davon; du kannst auf ihnen stehen.
- Die Luft läuft ab. Ist der Tank leer, endet der Tag im Lander. Dort wird das Erz verkauft.
- Im Lander kaufst du besseres Werkzeug (Spitzhacke → Bohrhammer → Kernbohrer → Sprengladungen →
  Schwarmraketen) und Bordkanonen. Kanonen feuern von selbst auf den Fels.
- Ziel: 500.000 m³ abbauen, bevor 90 Tage vorbei sind. Das Museum im Lander sammelt Fundstücke.
- Der Lauf wird automatisch gespeichert: Tag, Fracht, Luft und jeder Krater liegen im lokalen
  Speicher (LocalStorage). Im Menü geht es mit „Lauf fortsetzen“ weiter. Geprüft wird der
  Fortschritt an der Plattform (flacher Kern, grober Ring aus Brocken und Mulden) und an der
  Bestenliste (nur Läufe ab 50 m³).

## Steuerung

Desktop: WASD laufen, Maus umsehen, Linksklick schlagen, Leertaste springen, Shift Düsen,
E einsteigen, Esc Pause. Touch: linker Stick laufen, rechter Stick umsehen, Knopf „Schlag“,
„Düsen“, „Lander“.

## Technik

- Reines HTML, CSS und JavaScript mit ES-Modulen, three.js per CDN-Importmap, kein Build-Schritt.
- Voxelfeld mit 1 m Zellen (128³), Chunks von 16³ Zellen. Nur geänderte Chunks werden neu
  gemesht, nur sichtbare Flächen (Face Culling) landen im Mesh. Das Gestein wird pro Zelle
  eingefärbt und abgedunkelt, damit Risse und Kanten Tiefe zeigen.
- Lauf speichern: Krater (Mittelpunkt, Radius) werden mitgeschrieben und beim Fortsetzen auf
  denselben Seed nachgeschnitten. Autosave alle 4 Sekunden, beim Pausieren, beim Tageswechsel
  und beim Verlassen der Seite.
- Alle Zahlen für einen Lauf stehen in `js/config.js`: Volumen, Tage, Luft, Werkzeuge, Kanonen,
  Erzpreise, Spielerphysik, Qualitätsstufen.
- Qualitätsstufe (niedrig/mittel/hoch) steuert Schatten, Partikelmenge, Sichtweite und Bloom.
  Pixel-Ratio ist auf 2 begrenzt.
- `npm test` startet die Tests mit `node --test` (Voxel-Abbau, Erz, Shop, Tag/Luft, Speichern,
  Endbedingung, Asteroidengenerator).

## Supabase

Die Tabelle `runs` bleibt aus der ersten Fassung. Die Spalten werden so belegt:
`ore_mined` = abgebaute m³, `wave` = Tage, `duration_seconds` = Sekunden im Fels, `money` =
verdientes Geld. Läufe unter 50 m³ (`TUNING.minRankedVolume`) werden weder abgefragt noch
angezeigt; das sind Reste der alten Shooter-Fassung. Der Publishable Key steht in
`js/config.js`; niemals den Service-Role-Key einsetzen. Ohne Verbindung bleibt das Spiel
spielbar, Runs landen im lokalen Puffer.

## Dateien

```
index.html            Bildschirme, HUD, Touch-Steuerung
css/                  Tokens und Layout
js/config.js          alle Zahlen eines Laufs
js/game.js            Spielschleife, Physik, Abbau, Kanonen, Tage
js/ui.js              HUD, Lander-Shop, Museum, Bestenliste, Einstellungen
js/net.js             anonyme Anmeldung, Profil, Bestenliste, Offline-Puffer
js/audio.js           WebAudio-Synth
js/core/voxel.js      Voxelfeld, Abbau, Chunk-Meshing
js/core/asteroid.js   Asteroidengenerator mit Erzadern
js/core/economy.js    Werkzeuge, Kanonen, Erzverkauf
js/core/day.js        Luft, Tagesende, Endbedingung
js/core/save.js       Speicherstand (schemaVersion 2)
js/render/            Szene, Modelle, Partikel
tests/                node --test
```

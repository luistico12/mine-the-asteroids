# Mine the Asteroids

3D-Bergbauspiel im Browser. Du steuerst ein Minenschiff durch ein Asteroidenfeld, brichst Gestein ab, sammelst Erz und hältst Schild und Hülle zusammen. Zwischen den Runs baust du vier Systeme im Hangar aus.

Läuft ohne Build-Schritt: reines HTML, CSS und JavaScript mit ES-Modulen. three.js kommt per CDN-Importmap, gerendert wird mit WebGL2.

## Spielen

<https://luistico12.github.io/mine-the-asteroids/>

**Desktop:** WASD Schub, Maus zielen, Klick oder Leertaste feuern, Shift Boost, Escape Pause, F Vollbild.

**Mobil:** linker Stick Schub, rechter Stick zielen, dazu Feuern, Boost und Pause.

## Regeln

- Große Asteroiden brechen in zwei mittlere, mittlere in zwei kleine, kleine in Erz.
- Erz fliegt zum Schiff und füllt den Frachtraum. Ist er voll, bleibt der Rest liegen.
- Der Schild lädt nach drei Sekunden ohne Treffer nach. Danach zählt die Hülle.
- Der Run endet, wenn die Hülle zerbricht oder du ihn beendest.
- Vier Upgrades mit je acht Stufen: Laser, Frachtraum, Schild, Triebwerk. Die Preise steigen pro Stufe.
- Jede Welle spawnt schneller und hält mehr Gestein.

## Lokal starten

```bash
python3 -m http.server 3000
```

Dann <http://localhost:3000> öffnen. Ein Server ist nötig, weil ES-Module nicht über `file://` laden.

## Tests

```bash
npm test
```

`node --test` prüft die Kernlogik in `js/core/`: Kollision und Schild, Asteroidenbruch und Erz, Upgrade-Kosten und Maximalstufe, Speichern und Laden, Frachtraumgrenze, Wellenaufbau.

## Aufbau

```
index.html            Menüs, HUD, Overlays
css/                  Tokens und Layout
js/config.js          Supabase-URL, Publishable Key, Tuning
js/core/              reine Logik, ohne DOM und ohne three.js
js/render/            Szene, prozedurale Modelle, Partikel
js/game.js            Loop, Steuerung, Kampf, Wellen, Run-Ende
js/ui.js              Bildschirme, HUD, Einstellungen, Touch
js/net.js             anonyme Anmeldung, Profil, Bestenliste, Offline-Puffer
js/audio.js           WebAudio-Synth für Sound und Musik
```

## Supabase

`js/config.js` enthält nur URL und Publishable Key. Ein `service_role`- oder Secret-Key gehört nie ins Frontend.

Voraussetzungen im Projekt:

- Tabelle `public.profiles` (`id`, `display_name`, `created_at`) und `public.runs` (`id`, `user_id`, `money`, `wave`, `ore_mined`, `duration_seconds`, `created_at`).
- RLS aktiv: Lesen für alle, Schreiben nur eigene Zeile.
- Anonyme Anmeldung in Authentication aktiviert.

Ohne Verbindung läuft das Spiel weiter. Die Bestenliste zeigt dann einen Hinweis, und nicht übertragene Runs bleiben lokal, bis die Verbindung wieder steht.

## Speicherstand

`localStorage` unter `mta.save.v1` mit `schemaVersion: 1`: Geld, Upgrade-Stufen, Name, Einstellungen, Bestwert und der Puffer offener Runs.

## Lizenz

MIT, siehe [LICENSE](LICENSE).

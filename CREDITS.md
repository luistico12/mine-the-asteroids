# Credits & Lizenzierte Assets

## Mitwirkende

**Mine the Asteroids · Ein Projekt von Luis D. (LMC Studio)**

**LMC Studio**

- Luis D. – Founder
- Eliah Z. – Co-Founder
- Leander H. – Co-Founder

**TECHNIK, OPEN SOURCE & LIZENZEN**

- **Lizenz & Quellcode:** MIT-Lizenz – Frei verfügbar auf GitHub ([github.com/luistico12/mine-the-asteroids](https://github.com/luistico12/mine-the-asteroids))
- **3D-Engine & Bibliotheken:** Three.js / WebGL / Vite, Baloo 2 & Nunito (SIL Open Font License)
- **Audio & Soundeffekte:** Eigene Web-Audio-Synthese (prozedural, ohne Audiodateien)
- **Studio-Website:** [luistico12.github.io/lmc-studio](https://luistico12.github.io/lmc-studio)
- **Kenney Assets:** [https://kenney.nl/](https://kenney.nl/)

**Ermöglicht durch Freebuff von Codebuff**

Kostenlos. Ohne Tracking. Open Source.

## Über dieses Projekt

Mine the Asteroids erzeugt alle 3D-Modelle, Erz-Texturen, Partikel, Hologramme, UI-Grafiken und Sounds **prozedural im Code** (Canvas, Three.js, WebAudio). Als einzige Bilddatei wird die Erde aus dem freien Kenney-Planets-Paket (CC0) verwendet und mit prozeduralen Atmosphären-Schalen kombiniert. Es werden keine kostenpflichtigen oder nicht-freien Assets geladen; alle Anfragen laufen über die eigene Seite bzw. das gleiche Protokoll (kein Mixed Content).

## Eingesetzte freie Assets & Bibliotheken

| Asset / Bibliothek | Verwendung | Lizenz | Quelle |
| --- | --- | --- | --- |
| **three.js** (0.180) | 3D-Rendering | MIT | https://threejs.org/ |
| **Baloo 2** (Ek Type) | UI-Display-Schrift (via `@fontsource/baloo-2`, lokal gebündelt) | SIL Open Font License 1.1 (OFL) | https://fonts.google.com/specimen/Baloo+2 |
| **Nunito** (Vernon Adams et al.) | UI- und HUD-Schrift (via `@fontsource/nunito`, lokal gebündelt) | SIL Open Font License 1.1 (OFL) | https://fonts.google.com/specimen/Nunito |
| **Kenney Space Kit / Rock Assets** (Kenney.nl) | CC0-3D-Modelle (Rocks, Crystals, Meteors, Stations-Module) als optionale Deko – beim Build über `scripts/fetch-kenney.mjs` von kenney.nl geladen; die App hat für alle Teile prozedurale Fallbacks | CC0 1.0 Universal | https://kenney.nl/assets |
| **Kenney Planets** (`planet00.png`, Kenney.nl) | Erde überall im Spiel (`src/assets/earth-planet.png`, `src/earth-tex.js`): 3D-Billboard mit Atmosphären-Shader, Menü-Speicherbild, Panoramafenster, Portholes, Vista, Handels- und Lagerterminal | CC0 1.0 Universal | https://kenney.nl/assets/planets |

## Eigene prozedurale Inhalte

- **Erz-Texturen** (`src/textures-ores.js`): Sternengold, Raumeis, Meteoreisen, Kobaltblau, Raumkristall, Amethyst, Sternensmaragd, Rubin, Plasmit, Regolith – jeweils Farb-, Normal- und Emissive-Map.
- **Erde & Atmosphäre** (`src/atmosphere.js`): Kenney-Planet `planet00.png` als kamerazugewandtes Billboard, umgeben von zwei additiven Atmosphären-Schalen (heller blauer Limbus mit warmem Terminator-Saum, weicher äußerer Streuhof) und optionalem Halo.
- **Modelle** (`src/lander.js`, `src/station.js`, `src/station-parts.js`, `src/station-guns.js`, `src/terminals*.js`, `src/interior-*.js`, `src/toolviews.js`): Lander, Station NA-1, 9 Geschütztypen, Terminals, Anzug-Booth mit Holo-Blueprint, Stationsinneres, Werkzeuge.
- **Icons** (`src/icons.js`): einheitliches SVG-Duotone-Set, selbst gezeichnet.
- **Sound** (`src/audio.js`): prozeduraler WebAudio-Synthesizer.

## Referenz

Die Steam-Seite zu **No Asteroids** (https://store.steampowered.com/app/5527800/No_Asteroids/) diente nur als Analyse-Referenz für UI-Aufbau, Freischaltketten und Stil (siehe `docs/no-asteroids-reference.md`). Es wurden keine Grafik-, Audio- oder sonstigen Dateien aus dem Spiel übernommen.

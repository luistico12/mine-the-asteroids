# Mine the Asteroids

First-person asteroid mining game in the browser (Three.js + Vite), inspired by *No Asteroids*.

You stand on asteroid 2037 XK: 5,000,000 m³ of rock are heading for Earth. The asteroid is a small sphere with its own gravity: walk far enough and you simply keep going around it, always pulled toward its centre. Dig grey rock and ore from glowing veins, then board the lander (`E` at any of its four airlocks) and fly up to the space station NA-1, which orbits the asteroid like a satellite on a tilted orbit — it circles the whole asteroid, not only one side. Earth comes a little closer every day. Inside the compact station you walk through the hangar in first person: go to a terminal and press `E` to open it. Each terminal only opens its own menu, so you cannot jump between terminals from a single console. A panorama window shows the real asteroid (live, with every crater you dig) with the station and its orbit trace passing by, the remaining volume, the day counter and AR labels for shallow ore veins. The holo table in the front-left corner of the hangar (well away from the lander) carries a large translucent cyan hologram of ship NA-1 above a round white-and-orange console with a backlit sign, shows all gun mounts and opens the shipyard. A small crew cabin sits along the left wall, and two cozy lounge corners (Sternen-Lounge front right, Crew-Lounge back left) invite you to sit down — walk up to a sofa or armchair and press `E`. As NA-1 orbits the asteroid, Earth drifts across the panorama window, the portholes and the orbit window of the Handelsterminal; every trade rocket re-aims at Earth's live position on its way. In the crew cabin you can sleep in either bunk (lower or upper): the day advances by one, Earth comes closer, oxygen and jetpack refill and the game saves. On the station the trade rocket sells your whole hold, and you buy ship guns, gun upgrades, ship upgrades, tools, suit upgrades and lander upgrades. Your air drains everywhere on the asteroid, including next to the lander — only inside the station is it refilled. If your air runs out, you lose 50 % of your cargo (less with the Sicherungsnetz upgrade) and wake up at the lander. Break all 5,000,000 m³ to save Earth.

## Station

The station is a single cozy deck: walk through the hangar to the terminals (the lander in the hangar can be boarded from all four sides and takes you back to the asteroid). Each terminal has its own styled booth with a wall bay behind it, its own colours, props and screen, and opens only its own menu:

- **Handelsterminal** (back wall, right of the gate, cyan) – sells all cargo (rock and ore) at once and launches a rocket to Earth. Its orbit window shows the asteroid limb, the station moving along its orbit and Earth; Earth drifts with the orbit angle and every launched trade rocket continuously re-aims at Earth's current position (both in the 3D window and outside at the real station). The same orbit window is built into the Handelsterminal menu.
- **Lander-Service** (right wall, back, mint) – cargo hold (`Frachtraum`), `Verdichter` (+8 % sale value per level) and `Sicherungsnetz` (lose less cargo when your air runs out), with cargo rack, status board and hazard gantry
- **Werkstatt** (left wall, middle, orange) – tools (you start with the Spitzhacke; buy Vorschlaghammer, Bohrer, Laser, Plasmaschneider, Raketenschwarm) and tool upgrades, with tool pegboard, shelf and hanging lamp
- **Anzug** (right wall, front, lilac) – oxygen tank and filter, suit motor, jetpack nozzles, magnetic boots, with a lit suit alcove and suit lockers
- **Holo-Tisch** (front-left corner, away from the lander) – opens **Schiffsbau**: Turret, Raketenwerfer and Railgun for the station, plus Schiffsaubau (Feuerkraft, Kaliber, Feuerrate). Bought guns show up on the hologram at once and fire from the real station outside.
- **Panoramafenster** (front wall) – live view of asteroid 2037 XK with the station orbiting it (orbit trace included), remaining volume, progress, day counter and ore markers. Earth drifts across the window with the orbit. Three portholes in the hangar show a small live view of stars, Earth, the asteroid limb and the orbiting station as well; their Earth moves with the same orbit angle.
- **Sternen-Lounge** (front-right, under the info board) – teal sofa with cushions and blanket, rust armchair, round coffee table with mugs, tablet and snacks, knitted pouf, warm floor lamp, tall plant and an "ORBIT · NA-1" poster on a navy/teal rug; sofa and armchair are seats (`E` to sit down, `E`/`W`/`A`/`S`/`D` to stand up, mouse to look around)
- **Crew-Lounge** (back-left) – rust sofa, teal armchair, coffee table, pendant lamp, floor lamp, plant, crate stack with barrel, warm rug, wall sign "CREW-LOUNGE · NA-1" and a "2037 XK" poster; sofa and armchair are seats too
- **Schlafkabine** (front-left) – crew cabin with a detailed two-level bunk bed (curtains, ladder, guard rail, reading lamps, drawers), dresser with mirror, warm lamp, books and succulent, hooks with jacket and helmet, layered rug, porthole. Walk up to either bunk (lower or upper) and press `E` to sleep until the next day (stays in the save as `restDays`).

## Tools

| Key | Tool |
| --- | --- |
| 1 | Spitzhacke |
| 2 | Vorschlaghammer |
| 3 | Bohrer |
| 4 | Laser |
| 5 | Plasmaschneider |
| 6 | Raketenschwarm |

Switch owned tools with `1`–`6`, `Q` or the mouse wheel. Every hit or round digs the whole target circle in one go, 14 m deep, whatever the tool. Melee tools swing; the drill and the beams repeat the round by themselves while you hold the mouse button (`Tempo` makes the rounds faster); the swarm fires homing rockets. Ship guns on the station only chip a shallow layer off the target circle. `Schlagkraft` makes the circle bigger. Broken rock throws small rock chips and dust.

## Cargo

Every dug cubic metre gives something: ore from veins first, plain rock (`Gestein`, 2 cr per unit) fills the rest of the hold.

Ores: Raumeis, Meteoreisen, Kobaltblau, Sternengold, Amethyst, Raumkristall, Sternensmaragd, Rubin, Plasmit. Every ore has its own procedural texture (colour, normal and emissive map). Veins are spread evenly over the whole asteroid surface and are rarer than before: cheap ore is common and sits near the surface, while valuable crystals have fewer veins. Some rare ores appear only in a fixed depth band below the surface: Raumkristall from about 5 m, Sternensmaragd from about 7 m, Rubin from about 8 m and Plasmit from about 10 m. Shallow veins glow and show crystals on the rock; deep veins are found with the radar and by digging. You can dig anywhere on the asteroid except the small flat pad around the lander. Instead of a crosshair, a flat glowing target ring (teal-white core at the dig edge, orange rim at the dig radius) lies on the aimed rock and tilts to the local slope – even on the walls of your own shafts; a small HUD ring shows how much of the vein is left. One hit removes everything inside that circle at once, all the way to the 14 m dig limit: aimed at the ground it sinks a full-depth shaft as wide as the circle; aimed at the wall of a shaft the same circle is cut sideways into the wall and opens a horizontal trench, 14 m deep along the ring's normal. So you can dig down and sideways into any shaft wall. The ring pulses with every hit; the hammer adds a short shockwave. Inside a shaft a glowing bore column with three travelling pulse rings shows the full depth of the hole. The rock texture is sampled triplanar in world space, so the walls of dug shafts and holes never look stretched. The scanner shows for each ore vein how far it lies above (+) or below (−) you, and the nearest vein with its distance and height.

## Controls

- `W A S D` move, mouse look, left mouse button dig
- `Space` jump / hold for jetpack, `Shift` sprint
- `E` board the lander (from any side) or use a terminal, `F` helmet lamp, `Esc` pause
- Touch: left joystick to move, drag right side to look, buttons for dig, jump, station, tool and lamp

## Development

```bash
npm install
npm run dev
npm run build
```

`npm run build` fetches the Kenney source packs from kenney.nl into `public/kenney/` if they are missing (fresh clone, CI); a checkout that already contains the files skips the download. If kenney.nl is unreachable, the build still succeeds and the game keeps its procedural fallback models.

## Update: Grosses Update (Dezember 2026)

- **Freischaltketten & Anzahl statt Stufen:** Werkzeuge (Spitzhacke → Vorschlaghammer → Bohrer → Laser → Plasmaschneider → Raketenschwarm) und Geschütze (Turret → Autokanone → Seismisches Geschütz → Raketenwerfer → Railgun → Massenbeschleuniger → Laserstrahl → Orbitalschlag → Kollapsar) erscheinen erst, wenn der Vorgänger gekauft wurde; das nächste gesperrte Modul steht als `???` in der Liste. Alle Upgrades zeigen Anzahl `x/y`, nie „Stufe“.
- **Tanks & Scanner:** Jedes Werkzeug hat ein eigenes Tank-Upgrade (mehr Aufnahme pro Einsammeln, +20 % je Tank-Stufe). Der Mineralienscanner vergrößert den Radarradius um 10 % je Stufe (0–6).
- **Custom-Modus:** Im Hauptmenü einstellbar: Deadline (Tage oder „Ohne Deadline“), Zielgröße in m³ und Schwierigkeit (Leicht/Normal/Schwer/Extrem). Ohne Deadline verschwindet die Einschlag-Zeile im HUD; Custom-Spielstände werden gespeichert.
- **Schiffsinventar:** Was die Schiffsgeschütze abbauen, landet getrennt im Schiffslager (`SCHIFFSLAGER x/y`), ohne das Anzug-Inventar zu berühren. Im Handelsterminal erscheint es als große Posten (`Großposten`); normaler Stein erzielt dort Höchstpreise. Die Frachtbucht vergrößert das Schiffslager.
- **Erz-Texturen & Erde:** Jedes Erz hat eine eigene prozedurale PBR-Textur (Farbe, Normal, Emissive) in `src/textures-ores.js`. Die Erde ist ein 3D-Planetenmodell mit Tag/Nacht-Shader, Ozeangleitz, Wolken, Atmosphärenrand und Stadtlichtern; der Ringplanet im Hintergrund wurde entfernt.
- **Station & Modelle:** Lander, Station NA-1, neun Geschütztypen, vier Terminals, Anzug-Booth mit Holo-Blueprint, Stationsinneres und 65 einheitliche SVG-Icons wurden neu gestaltet. Das Holo-Terminal ist freistehend und von allen Seiten nutzbar; der Lander im Hangar ist kleiner, Bodenmarkierungen sind entfernt.
- **Panoramafenster:** Zeigt nur Asteroid, Erde und Sterne – keine Stations- oder Schiffsilhouette und keine Erz-Prozentanzeigen mehr.
- **Asteroid & Orbit:** Lose Gesteinsblöcke auf der Oberfläche wurden entfernt; die Station umkreist den Asteroiden auf etwa doppelter Höhe (30 m statt 15 m).
- **Lizenzen:** Alle neuen Assets sind prozedural; Details und Quellen stehen in [CREDITS.md](CREDITS.md).

## Credits

Alle prozeduralen und lizenzierten Assets sind in [CREDITS.md](CREDITS.md) aufgeführt.

3D assets by [Kenney](https://kenney.nl/) (CC0 1.0, public domain):

- *Space Kit* – asteroid and crystal rocks, cargo craft (trade shuttle), satellite dish, gun turrets, rover, barrels, generator
- *Space Station Kit* – cargo containers, skip, loose rocks, planet display, computer terminal
- *Modular Space Kit* – loose cables

All models are loaded from `public/kenney/` at runtime. Space Kit models are recoloured and lit to match the game; the Space Station and Modular kits keep their colour-map textures. The Planets pack from the same source is 2D artwork and is not used. The original licence files are in `public/kenney/*/License.txt`.

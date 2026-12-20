# Mine the Asteroids

First-person asteroid mining game in the browser (Three.js + Vite), inspired by *No Asteroids*.

You stand on asteroid 2037 XK: 5,000,000 m³ of rock are heading for Earth. The asteroid is a small sphere with its own gravity: walk far enough and you simply keep going around it, always pulled toward its centre. Dig grey rock and ore from glowing veins, then board the lander (`E` at any of its four airlocks) and fly up to the space station NA-1, which orbits the asteroid like a satellite on a tilted orbit — it circles the whole asteroid, not only one side. Earth comes a little closer every day. Inside the compact station you walk through the hangar in first person: go to a terminal and press `E` to open it. Each terminal only opens its own menu, so you cannot jump between terminals from a single console. A panorama window shows the real asteroid (live, with every crater you dig) and Earth from the station's point of view, with the remaining volume, the day counter and the station's own guns firing tracers and impact flashes at the rock. The holo terminal in the front-left corner of the hangar (well away from the lander) is a wide round holo table carrying a large translucent cyan hologram of ship NA-1: walk right up to it and press `E` to open the shipyard. Up to five save slots are kept in the browser; the main menu has `Weiterspielen` (loads the last slot), `Spielen` (slot picker), `Neues Spiel` (slot + Standard or Custom mode), Settings and Quit. A small crew cabin sits along the left wall, and two cozy lounge corners (Sternen-Lounge front right, Crew-Lounge back left) invite you to sit down — walk up to a sofa or armchair and press `E`. NA-1 orbits the asteroid on a course that keeps Earth on the same side: from the panorama window, the portholes, the vista and the Handelsterminal the asteroid turns with the orbit while Earth stays put, and every trade rocket re-aims at Earth's live position on its way. In the crew cabin you can sleep in either bunk (lower or upper): the day advances by one, Earth comes closer, oxygen and jetpack refill and the game saves. On the station the trade rocket sells your whole hold at daily rates, and you buy ship guns, gun upgrades, ship upgrades, tools, tool tanks, suit upgrades and ship hold tanks (in kg). Your air drains everywhere on the asteroid, including next to the lander — only inside the station is it refilled. If your air runs out, you lose 50 % of your cargo (less with the Sicherungsnetz upgrade) and wake up at the lander. Break all 5,000,000 m³ to save Earth.

## Station

The station is a single cozy deck: walk through the hangar to the terminals (the lander in the hangar can be boarded from all four sides and takes you back to the asteroid). Each terminal has its own styled booth with a wall bay behind it, its own colours, props and screen, and opens only its own menu:

- **Handelsterminal** (back wall, right of the gate, cyan) – sells the cargo type selected in the hold (rock or one ore) at the daily rate and launches a rocket with only that load to Earth; each further type starts its own rocket. Prices change every day (`TAGESKURSE · TAG n`, each good moves between 70 % and 140 % of its base value with a ▲/▼ trend tag); the ship hold is sold there as big lots at its own daily rate. Its orbit window shows the asteroid limb, the station moving along its orbit and Earth; Earth stays on one side while the asteroid turns, and every launched trade rocket is drawn large during the whole flight and continuously re-aims at Earth's current position (both in the 3D window and outside at the real station). The same orbit window is built into the Handelsterminal menu.
- **Lagerterminal** (left wall, middle, mint) – the ship's hold, measured in kilograms: the `GELAGERT` header shows how many kg are stored and how full the hold is, every stored lot is listed with kg, pieces and value, and Enter sells a lot as a big post at the daily rate. Upgrades: `Lagertanks` (ship hold 800 kg + 1,600 kg per level), `Verdichter` (+8 % sale value per level) and `Sicherungsnetz` (lose less cargo when your air runs out). The suit holds 46.4 kg plus the tank of the active tool (`Werkzeugtanks`: 10 kg at the start, 60 kg at level 1, +25 kg per further level up to 160 kg; the tool's percentage tank multiplies that tank, so the starter pickaxe carries 56.4 kg and 106.4 kg after Werkzeugtanks level 1).
- **Werkstatt** (right wall, middle, orange) – tools (you start with the Spitzhacke; buy Vorschlaghammer, Bohrer, Laser, Plasmaschneider, Raketenschwarm) and tool upgrades: shared `Werkzeugtanks` (10 kg per hit at the start, 60 kg at the first level, +25 kg per further level up to 160 kg; the tank of the active tool also adds to the cargo capacity on top of the suit's 46.4 kg) and one percentage tank per tool (+10 % per level for the Spitzhacke up to +40 % for the Raketenschwarm, more expensive for better tools; adds the same percentage to capacity and intake), with tool pegboard, shelf and hanging lamp
- **Anzug** (right wall, front, lilac) – oxygen tank and filter, suit motor, jetpack nozzles, magnetic boots, with a lit suit alcove and suit lockers
- **Holo-Terminal** (front-left corner, away from the lander) – wide round holo table sized to the NA-1 hologram above it, with four angled touch consoles (one per side) and a projector lens in the middle; opens **Schiffsbau**: Turret, Raketenwerfer and Railgun for the station, plus Schiffsaubau (Feuerkraft, Kaliber, Feuerrate). Bought guns show up on the hologram at once and fire from the real station outside. Locked entries in every station list show as `???` with `Gesperrt`.
- **Panoramafenster** (front wall) – live view of asteroid 2037 XK and Earth as seen from the station orbiting the rock. The asteroid turns with the orbit and the station's guns fire live tracers from the window's lower edge with impact flashes on the rock; remaining volume, progress and day counter sit on the glass. Three portholes in the hangar show a small live view of stars, Earth, the asteroid limb and the orbiting station as well; their Earth moves with the same orbit angle.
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

Switch owned tools with `1`–`6`, `Q` or the mouse wheel. Every hit or round chips only a shallow layer off the target circle (Spitzhacke 0.45 m, Vorschlaghammer 0.65 m, Bohrer 0.42 m, Laser 0.5 m, Plasmaschneider 0.65 m, Raketenschwarm 0.8 m); repeated hits can go all the way down to the core. Melee tools swing with a short cooldown after each hit, so holding the mouse button does not dig a huge horizontal trench at once; the drill and the beams repeat their round after a rest (`Tempo` shortens the rests); the swarm fires homing rockets. Ship guns on the station only chip a thin layer (depth = damage × 0.55) off the target circle. `Schlagkraft` mainly deepens the bite (+15 % depth per level) and adds a little radius. Broken rock throws small rock chips and dust.

## Cargo

Every dug cubic metre gives something: ore from veins first, plain rock (`Gestein`, 2 cr per unit) fills the rest of the hold.

Ores: Raumeis, Meteoreisen, Kobaltblau, Sternengold, Amethyst, Raumkristall, Sternensmaragd, Rubin, Plasmit. Every ore has its own procedural texture (colour, normal and emissive map). Veins are spread over the whole asteroid down to the core, and ore gets rarer the deeper you dig: the vein density drops exponentially with depth, so shallow rock is rich while the deep layers and the core only hold a few scattered veins. Some rare ores also start only at a minimum depth: Raumkristall from about 5 m, Sternensmaragd from about 7 m, Rubin from about 8 m and Plasmit from about 10 m. Shallow veins glow and show crystals on the rock; deep veins are found with the radar and by digging. You can dig anywhere on the asteroid, including the rock under the lander's platform. Instead of a crosshair, a flat glowing target ring (teal-white core at the dig edge, orange rim at the dig radius) lies on the aimed rock and tilts to the local slope – even on the walls of your own shafts; a small HUD ring shows how much of the vein is left. One hit removes only the target circle (3D sphere of the tool's effect radius around the aim point): aimed at the ground it chips a shallow crater, aimed at a shaft wall it cuts a local circular pocket of the same depth at the height of the aim point. Natural slopes are not shaved uphill; real shaft walls are cut locally so you can bore tunnels and caves deep into the rock. No column is ever cut deeper than the hit depth, all columns of a hit are tested against the surface before the hit, and nothing outside the circle collapses, so a hole beside another hole stays a circle. The ring pulses with every hit; the hammer adds a short shockwave. Inside a shaft a glowing bore column with three travelling pulse rings shows the full depth of the hole. The rock texture is sampled triplanar in world space, so the walls of dug shafts and holes never look stretched. The scanner shows for each ore vein how far it lies above (+) or below (−) you, and the nearest vein with its distance and height.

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
- **Tanks & Scanner:** Ein gemeinsamer Pfad `Werkzeugtanks` erhöht die Aufnahme für alle Werkzeuge (10 kg Basis, 60 kg auf der ersten Stufe, danach +25 kg bis 160 kg). Jedes Werkzeug hat zusätzlich einen eigenen Prozent-Tank (+10 % bis +40 % je Stufe, teurer bei besseren Werkzeugen). Der Mineralienscanner vergrößert den Radarradius um 10 % je Stufe (0–6).
- **Custom-Modus:** Nicht mehr im Hauptmenü, sondern nur unter `Neues Spiel` → `Custom-Modus` (mit Slot-Wahl) einstellbar: Deadline (Tage oder „Ohne Deadline“), Zielgröße in m³ und Schwierigkeit (Leicht/Normal/Schwer/Extrem). Ohne Deadline verschwindet die Einschlag-Zeile im HUD; Custom-Spielstände werden gespeichert.
- **Schiffsinventar:** Was die Schiffsgeschütze abbauen, landet getrennt im Schiffslager (`LAGER x/y kg`), ohne das Anzug-Inventar zu berühren. Im Handelsterminal erscheint es als große Posten (`Großposten`) zum Tageskurs; das Lagerterminal zeigt Bestand, Gewicht und Wert und verkauft ganze Posten. Die Lagertanks vergrößern das Schiffslager in kg-Schritten (800 kg, +1.600 kg pro Stufe).
- **Erz-Texturen & Erde:** Jedes Erz hat eine eigene prozedurale PBR-Textur (Farbe, Normal, Emissive) in `src/textures-ores.js`. Die Erde ist ein 3D-Planetenmodell mit Tag/Nacht-Shader, Ozeangleitz, Wolken, Atmosphärenrand und Stadtlichtern; der Ringplanet im Hintergrund wurde entfernt.
- **Station & Modelle:** Lander, Station NA-1, neun Geschütztypen, vier Terminals, Anzug-Booth mit Holo-Blueprint, Stationsinneres und 65 einheitliche SVG-Icons wurden neu gestaltet. Das Holo-Terminal ist freistehend und von allen Seiten nutzbar; der Lander im Hangar ist kleiner, Bodenmarkierungen sind entfernt.
- **Panoramafenster:** Zeigt Asteroid, Erde und Sterne aus Sicht der Station – keine Stationssilhouette und keine Erz-Prozentanzeigen. Die Station umkreist den Asteroiden; die Ansicht dreht mit dem Orbit, die Erde ist als Kenney-Planet mit Atmosphäre gut sichtbar und die Schiffsgeschütze feuern Leuchtspuren samt Einschlagblitz ins Fenster.
- **Update Dezember 2026 (Runde 2):** 5 Speicherstände (`Weiterspielen` = letzter Stand, `Spielen` = Slot-Auswahl mit Löschen, `Neues Spiel` = Slot + Standard/Custom); Custom-Modus nur noch über `Neues Spiel`; flacher Abbau pro Hieb mit Cooldown; gesperrte Stationsmodule als `???` / `Gesperrt`; schlichtes Holo-Terminal; texturierte Wände ohne Bodenmatten; Kenney-Erde mit verbesserter Atmosphäre; Lander-Rumpf als solide Kollision.
- **Asteroid & Orbit:** Lose Gesteinsblöcke auf der Oberfläche wurden entfernt; die Station umkreist den Asteroiden auf etwa doppelter Höhe (30 m statt 15 m).
- **Update Dezember 2026 (Runde 3):**
  - **Erde überall:** dieselbe Kenney-Erdentextur (`src/earth-tex.js`) im Menü-Speicherbild, im 3D-Planeten, im Panoramafenster, in den Portholes, im Vista, im Handels- und Lagerterminal.
  - **Orbit:** Die Station umkreist den Asteroiden so, dass die Erde immer auf derselben Seite bleibt; der Asteroid dreht mit dem Orbit.
  - **Abbau:** Ein Erz, das weg ist, wird auch nicht mehr angezeigt. In ein tiefes Loch kann man nicht an der Wand hochlaufen (Steigungsgrenze gegen die gelaufene Strecke). Horizontal und vertikal wird nur die anvisierte Fläche abgebaut, nicht das Gestein darüber.
  - **Erzverteilung:** Jede Erzart hat eine eigene, über den ganzen Asteroiden verteilte Adern-Spirale; auch seltene Erze liegen überall.
  - **Terminals:** Werkzeugterminal und Landerterminal haben getauscht; das Lagerterminal (links) zeigt das Schiffslager in kg und verkauft es; die Werkstatt ist rechts.
  - **Tagespreise:** Jeder Posten hat einen eigenen, täglich wechselnden Kurs (70–140 %), mit Trend-Anzeige im Handelsterminal.
  - **HUD:** Kompass-Band mit Gradzahlen (N/O/S …), Credits-Anzeige unten rechts, Waffen-Cooldown-Balken unter dem Fadenkreuz; Dauerfeuer verkürzt den Cooldown bis zu 40 %.
  - **Echter Fortschritt:** Die 5.000.000 m³ entsprechen dem ganzen Asteroiden (ca. 819.600 m³ Gestein bis zum Kern, inklusive des Gesteins unter dem Lander); alte Spielstände werden beim Laden aus dem Abbaumodell synchronisiert.
- **Update Dezember 2026 (Runde 4):**
  - **Preise:** Alle Werkzeuge, Geschütze und Upgrades kosten wieder die Preise aus Runde 3.
  - **Lategame-Module:** Acht neue Module mit hohen Preisen, die erst ab einer Voraussetzungsstufe freigeschaltet werden: `Tiefenbohrer` (+20 % Grabtiefe), `Feinabsiebung` (+15 % Ausbeute), `Sauerstoffkompressor` (−15 % Luftverbrauch), `Schubdüsen` (+25 % Jetpack-Schub), `Frachtkran` (+2.400 kg Schiffslager), `Handelslizenz` (+10 % Verkaufserlös), `Reaktorkern` (+15 % Geschützschaden, +10 % Schussrate) und `Zielcomputer` (+10 % Wirkungsradius).
  - **Ganzer Asteroid:** Die Abbautiefe endet nicht mehr nach 14 m – jeder Bereich lässt sich bis zum Kern abbauen; der Fortschritt zählt den ganzen Asteroiden (ca. 817.000 m³).
  - **Erz nach Tiefe:** Erzadern gibt es auf der ganzen Strecke bis kurz vor den Kern, aber je tiefer, desto seltener (exponentiell abnehmende Dichte).
  - **Nur der Kreis:** Egal ob flach, schräg oder an der Seite eines Lochs – ein Hieb entfernt nur den Zielkreis und höchstens die Hiebtiefe; angrenzende Wände und das Gestein darüber bleiben stehen.
- **Update Dezember 2026 (Runde 5):**
  - **Lagerterminal:** `Frachtraum` entfernt – es bleiben nur die `Lagertanks` (plus Verdichter und Sicherungsnetz); der Anzug fasst fest 46,4 kg (in Runde 6 durch 56,4 kg Basis plus Werkzeugtank ersetzt).
  - **Werkzeugtanks:** Neuer gemeinsamer Pfad `Werkzeugtanks` für alle Werkzeuge (10 kg Basis, 60 kg auf Stufe 1, +25 kg je weitere Stufe bis 160 kg; seit Runde 6 zählt der Tank des aktiven Werkzeugs auch zur Frachtkapazität). Die sechs werkzeugeigenen Tanks geben wieder Prozente (+10 %/Stufe Spitzhacke bis +40 %/Stufe Raketenschwarm) und kosten bei besseren Werkzeugen mehr.
  - **Schiffsgeschütze:** Die Zielauswahl bevorzugte abgebaute Zellen und feuerte dadurch fast immer in dasselbe Loch. Jetzt treffen die Geschütze verteilt um den Spieler (mindestens ~10° Abstand zwischen zwei Einschlägen, späte Versuche auf den ganzen Asteroiden) und nur auf Fels, der noch da ist.
  - **Holo-Terminal:** Großer runder Holotisch, der zur Größe des NA-1-Hologramms passt, mit vier angewinkelten Bedienfeldern rundum, Projektorlinse und Lichtkegel.
  - **HUD:** Luft- und Jetpack-Anzeige als flache Instrumentenfelder mit großem Wert und segmentiertem Balken (Luft mit Prozentwert, Jetpack mit Treibstoff-Prozent).
  - **Lander:** Abbauschutz unter dem Lander auf 3 m Radius begrenzt; außerhalb kann auch der flache Pad abgebaut werden (in Runde 6 durch die Plattform ersetzt).
- **Update Dezember 2026 (Runde 6):**
  - **Tankkapazität:** Der Anzug fasst 46,4 kg Basis plus den Tank des ausgerüsteten Werkzeugs. `Werkzeugtanks` bringt anfangs 10 kg (Start: Spitzhacke mit 56,4 kg), auf Stufe 1 60 kg (106,4 kg) und je weitere Stufe +25 kg bis 160 kg (206,4 kg). Der Prozent-Tank des jeweiligen Werkzeugs (Spitzhacke +10 %/Stufe bis Raketenschwarm +40 %/Stufe) multipliziert den Werkzeugtank und erhöht die Kapazität entsprechend (z. B. Spitzhacke mit Werkzeugtanks Stufe 1 + Spitzhacken-Tank Stufe 1: 60 kg × 1,1 = 66 kg Tank, also 112,4 kg). HUD, Frachtanzeige, Aufnahme und Bohrer-Limit rechnen mit der Kapazität des aktiven Werkzeugs.
  - **Handelsrakete:** Verkauft nur die im Frachtraum ausgewählte Gesteins- oder Erzart zum Tageskurs; der Rest der Fracht und das Schiffslager bleiben an Bord. Die Rakete ist im Orbitfenster deutlich größer und auf dem ganzen Flug zur Erde sichtbar, zielt laufend auf die Erde und startet auch bei schnellem Neustart korrekt an der Station (3D-Rakete hing vorher in der Szene statt an der Station).
  - **Abbau nur im Zielkreis:** Ein Hieb wirkt als Kugel um den Zielpunkt. Natürliche Hänge werden nicht mehr hochgeschält (vorher bis 1,19 m außerhalb des Kreises), echte Schachtwände werden lokal in Höhe und Radius des Zielkreises abgetragen – so lassen sich Stollen und Höhlen in die Tiefe bohren. Die Auswahl prüft alle Spalten gegen die Oberfläche vor dem Hieb, damit frisch abgebaute Nachbarn nicht als Klippe gelten.
  - **Lander-Plattform:** Der 3-m-Schutzpfeiler ist entfernt; unter dem Lander ist alles bis zum Kern abbaubar. Der Lander steht auf einer quadratischen Stahlplattform (7,2 m × 7,2 m, 1,0 m dick, Oberkante 0,08 m) mit eigenem Collider: begehbar, für Schüsse von oben undurchdringlich und nicht abbaubar; unter der Platte und daneben trifft man auf Fels. Schiffsgeschütze wählen keine Ziele auf der Plattform.
  - **Schiffsprojektile:** Kanonen- und Raketenschüsse starten exakt an der Mündung statt davor (Schussgeometrie mit Schwanz bei z = 0); die Railgun-Leuchtspur spannt sich von der Mündung bis zum Ziel.
- **Lizenzen:** Alle neuen Assets sind prozedural; Details und Quellen stehen in [CREDITS.md](CREDITS.md).

## Credits

Alle prozeduralen und lizenzierten Assets sind in [CREDITS.md](CREDITS.md) aufgeführt.

3D assets by [Kenney](https://kenney.nl/) (CC0 1.0, public domain):

- *Space Kit* – asteroid and crystal rocks, cargo craft (trade shuttle), satellite dish, gun turrets, rover, barrels, generator
- *Space Station Kit* – cargo containers, skip, loose rocks, planet display, computer terminal
- *Modular Space Kit* – loose cables

All models are loaded from `public/kenney/` at runtime. Space Kit models are recoloured and lit to match the game; the Space Station and Modular kits keep their colour-map textures. From the Planets pack the 2D artwork `planet00.png` is bundled as `src/assets/earth-planet.png` and used for Earth (CC0). The original licence files are in `public/kenney/*/License.txt`.

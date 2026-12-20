# Mine the Asteroids

First-person asteroid mining game in the browser (Three.js + Vite), inspired by *No Asteroids*.

You stand on asteroid 2037 XK: 5,000,000 m³ of rock are heading for Earth on the first contract. Every mining contract lasts 4 months (120 days); later asteroids stay far out in space instead of approaching Earth, but their contract clock still runs. The asteroid is a small sphere with its own gravity: walk far enough and you simply keep going around it, always pulled toward its centre. Dig grey rock and ore from glowing veins, then board the lander (`E` at any of its four airlocks) and fly up to the space station NA-1, which orbits the asteroid like a satellite on a tilted orbit — it circles the whole asteroid, not only one side. On the first asteroid Earth comes a little closer every day (later asteroids leave Earth where it is). Inside the compact station you walk through the hangar in first person: go to a terminal and press `E` to open it. Each terminal only opens its own menu, so you cannot jump between terminals from a single console. A panorama window shows the real asteroid (live, with every crater you dig) and Earth from the station's point of view, with the remaining volume, the day counter and the station's own guns firing tracers and impact flashes at the rock. The holo terminal in the front-left corner of the hangar (well away from the lander) is a wide round holo table carrying a large translucent cyan hologram of ship NA-1: walk right up to it and press `E` to open the shipyard. Up to five save slots are kept in the browser; the main menu has `Weiterspielen` (loads the last slot), `Spielen` (slot picker), `Neues Spiel` (slot + Standard or Custom mode), Settings and Quit. A small crew cabin sits along the left wall, and two cozy lounge corners (Sternen-Lounge front right, Crew-Lounge back left) invite you to sit down — walk up to a sofa or armchair and press `E`. NA-1 orbits the asteroid on a course that keeps Earth on the same side: from the panorama window, the portholes, the vista and the Handelsterminal the asteroid turns with the orbit while Earth stays put, and every trade rocket re-aims at Earth's live position on its way. In the crew cabin you can sleep in either bunk (lower or upper): the day advances by one, Earth comes closer, oxygen and jetpack refill and the game saves. On the station the trade rocket sells your whole hold at daily rates, and you buy ship guns, gun upgrades, ship upgrades, tools, tool tanks, suit upgrades and ship hold tanks (in kg). Your air drains everywhere on the asteroid, including next to the lander — only inside the station is it refilled. If your air runs out, you lose 50 % of your cargo (less with the Sicherungsnetz upgrade) and wake up at the lander. Break all 5,000,000 m³ to save Earth.

## Station

The station is a single cozy deck: walk through the hangar to the terminals (the lander in the hangar can be boarded from all four sides and takes you back to the asteroid). Each terminal has its own styled booth with a wall bay behind it, its own colours, props and screen, and opens only its own menu:

- **Handelsterminal** (back wall, right of the gate, cyan) – the button `Alles verkaufen` sells the whole suit hold AND every big ship-cargo lot (what the guns mined) at once in one trade rocket at the daily rate. Prices change every day (`TAGESKURSE · TAG n`, each good moves between 70 % and 140 % of its base value with a ▲/▼ trend tag); the ship hold is sold there as big lots at its own daily rate. Its orbit window shows the asteroid limb, the station moving along its orbit and Earth; Earth stays on one side while the asteroid turns, and every launched trade rocket is drawn large during the whole flight and continuously re-aims at Earth's current position (both in the 3D window and outside at the real station). The same orbit window is built into the Handelsterminal menu.
- **Lagerterminal** (left wall, middle, mint) – the ship's hold, measured in kilograms: the `GELAGERT` header shows how many kg are stored and how full the hold is, every stored lot is listed with kg, pieces and value, and Enter sells a lot as a big post at the daily rate. Upgrades: `Lagertanks` (ship hold 800 kg + 1,600 kg per level), `Verdichter` (+8 % sale value per level) and `Sicherungsnetz` (lose less cargo when your air runs out). The suit holds 46.4 kg plus the tank of the active tool (`Werkzeugtanks`: 10 kg at the start, 60 kg at level 1, +25 kg per further level up to 160 kg; the tool's percentage tank multiplies that tank, so the starter pickaxe carries 56.4 kg and 106.4 kg after Werkzeugtanks level 1).
- **Werkstatt** (right wall, middle, orange) – tools (you start with the Spitzhacke; Vorschlaghammer, Bohrer, Laser, Plasmaschneider and Raketenschwarm are buyable from the start) and tool upgrades: shared `Werkzeugtanks` (50 kg at the start, 300 kg at the first level, +125 kg per further level up to 800 kg; the tank of the active tool also adds to the cargo capacity on top of the suit's 46.4 kg) and one percentage tank per tool (+50 % per level for the Spitzhacke up to +200 % for the Raketenschwarm, more expensive for better tools; adds the same percentage to capacity and intake), with tool pegboard, shelf and hanging lamp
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
- **Update Dezember 2026 (Runde 7):**
  - **Immer größere Asteroiden:** Nach dem Abbau eines Asteroiden erscheint im Sieg-Fenster der Knopf `Nächster Asteroid`. Jede Runde erhöht `asteroidLevel` um 1 und damit das Zielvolumen um 50 % (5 000 000 → 7 500 000 → 10 000 000 m³ …). Der neue Asteroid wird frisch aufgebaut (Tunnel, Fortschritt, Schicht und Resttage zurückgesetzt), Credits, Upgrades, Anzug- und Schifffracht bleiben erhalten. Der Level wird gespeichert und im HUD als neues Ziel angezeigt.
  - **Keine Low-Poly-Felsen mehr:** Die beigen Klumpen rund um den Asteroiden sind aus dem Panoramafenster entfernt; der Blick zeigt nur Asteroid, Erde, Station und Orbit-Bahn. Auch in der Außenwelt liegen keine losen Felsen mehr auf der Oberfläche.
  - **Sichtbare Orbits:** Die Raumstation NA-1 umkreist den Asteroiden im Panoramafenster als Modell auf einer sichtbaren Orbit-Bahn (Klon des echten Modells, alle 90 s einmal herum). Die Erde wandert auf einer eigenen Rotationsbahn um den Asteroiden – im Panoramafenster, in den Bullaugen, im Orbit-Fenster des Handelsterminals und im Handel-Hintergrund. In der Außenwelt dreht `sky.setEarthOrbit` die Erde passend zur Stationsphase real um den Asteroiden.
  - **Holo-Terminal anvisieren:** Bei überlappenden Aktionsbereichen zählt jetzt die Blickrichtung. Schaut man auf das Holo-Terminal, wird es gewählt statt des Landers dahinter; der Lander gewinnt nur, wenn man ihn tatsächlich ansieht.
  - **Erstes Werkzeug ab Start:** Die Spitzhacke gilt als besessen; der Vorschlaghammer (und die folgenden Werkzeuge) sind in der Werkstatt von Anfang an sichtbar und kaufbar, sofern die Credits reichen.
  - **Alles auf einmal verkaufen:** Der Knopf im Handelsterminal heißt `Alles verkaufen` und verkauft die komplette Fracht (Gestein und alle Erz-Sorten) in einer Handelsrakete zum Tageskurs; das Panel zeigt Gewicht und Gesamterlös. Das Schiffslager bleibt wie bisher getrennt.
  - **Kompakte Projektile:** Kanonen-, Rail- und Stationsschüsse sind kurze, glühende Kugeln bzw. Orbs statt langer Leuchtlinien; die Stationsgeschütze feuern als kleine Orbs vom Stationsmodell mit kurzem Mündungs- und Einschlagsblitz.
  - **Tunnelbau:** Schlagen auf Wände oder den Boden eines Stollens trägt nur den Fels im Zielkreis ab, nicht die Schichten darüber. Ein 3D-Voxel-Gitter (0,6-m-Zellen, `Uint8Array` + 3D-Textur im Triplanar-Shader) schneidet bis zu 2,5 m hohe, begehbare Tunnel in den Fels; der Fels darüber bleibt als Heightfield stehen. Innenwände bekommen ein eigenes Höhlen-Mesh mit Triplanar-Textur und Erzfarbe. Die Spielerphysik kennt Tunnelboden und -decke (Kopfkollision, zu niedrige Stellen blockieren), Erz aus Tunnelwänden landet in der Fracht, und Tunnel werden als Base64-Liste der Luftzellen im Spielstand gespeichert.
  - **Tanks ×5:** Der Werkzeugtank startet bei 50 kg (Startkapazität 46,4 + 50 = 96,4 kg), `Werkzeugtanks` Stufe 1 bringt 300 kg und jede weitere Stufe +125 kg bis 800 kg (Kapazität bis 846,4 kg). Die Prozent-Tanks der Werkzeuge geben +50 % (Spitzhacke) bis +200 % (Raketenschwarm) pro Stufe und skalieren die großen Tanks automatisch mit. Alle Anzeigen, Frachtgrenzen und Erz-Aufnahme rechnen damit.
- **Update Dezember 2026 (Runde 8):**
  - **Schwebende Landeplattform:** Die Landeplattform (samt Lander und Stufen) schwebt 1,4 m über dem Boden (Deck-Oberkante 1,48 m, Unterkante 0,48 m) auf vier cyanfarbenen Schwebedüsen mit pulsierendem Licht. Ein normaler Sprung reicht nicht auf das Deck – man braucht den Jetpack. Die vier Luftschleusen-Punkte liegen auf dem Deck; von unten kann man nicht mehr einsteigen.
  - **Lander näher am Hangar:** Der Lander im Stationshangar steht näher an der Hangarwand (z = 6,9 statt 5,4) und bleibt frei begehbar.
  - **4-Monats-Vertrag:** Jeder Bergbauvertrag dauert 120 Tage (4 Monate); HUD, Pause, Speicherplätze, Innen-Board, Panoramafenster und Custom-Modus zeigen `VERTRAG IN … TAGEN`. Die Erde nähert sich nur beim ersten Asteroiden; auf allen weiteren bleibt sie auf ihrer Startposition, während die Vertragszeit weiterläuft. Läuft die Vertragszeit ab (Tag 120), bevor der Asteroid vollständig abgebaut ist, erscheint `VERTRAG GESCHEITERT` mit Spielzeit, Restgestein und Multiplikator; der letzte Spielstand bleibt zum erneuten Laden erhalten (der gescheiterte Stand wird nicht gespeichert). Im Schlaf wird am letzten Vertragstag nicht mehr auf Tag 121 gesprungen.
  - **Wurmloch & Neustart:** Nach `Nächster Asteroid` zieht ein rund 3,6 s langes Wurmloch-Overlay (Canvas-2D-Strudel, Sternenstreifen, Weißblitz, Sound) den Spieler zum nächsten Asteroiden. Beim Durchqueren verliert er alle Upgrades, Waren (Anzug- und Schiffslager), Credits, Fortschritt, Schicht und Resttage; das Werkzeug wird wieder die Spitzhacke. Nur der permanente Geld-Multiplikator bleibt: ×1,00 auf dem ersten, ×1,25 auf dem zweiten, ×1,50 auf dem dritten Asteroiden usw. (+0,25 pro Asteroid). Er gilt für Anzug-Fracht und Großposten und wird im HUD, Pause, Handelsterminal und Sieg-Fenster angezeigt.
  - **Alles verkaufen inkl. Großposten:** `Alles verkaufen` im Handelsterminal verkauft die gesamte Anzug-Fracht und alle Großposten aus dem Schiffslager in einer Handelsrakete; Detailpanel und Knopf zeigen den kombinierten Gesamterlös. Das Lagerterminal verkauft weiterhin einzelne Posten.
  - **Sauberer Abbau (keine Vierecke):** Tunnel und Wände werden über ein weiches 3D-SDF-Feld (0,5-m-Gitter, trilineare 3D-Textur, 0–255) ausgehöhlt. Ein Hieb schiebt einen exakten Kreiszylinder (Radius = Zielkreis, Tiefe = Hiebtiefe) entlang der Oberflächennormale in die Wand – langsam Schicht für Schicht, ohne hohe Ellipsen und ohne Fels daneben. Die Höhlenwände entstehen als glattes Surface-Nets-Mesh mit Triplanar-Textur und Erzfarbe; der Außen-Shader schneidet runde Löcher in die Heightfield-Oberfläche (Diskard über die 3D-Textur). Das Top-Heightfield ist auf 0,5 m verfeinert; flaches Graben senkt weiterhin nur den Zielkreis ab. Nahe am Feldrand oder außerhalb des 3D-Feldes fällt der Wandabbau sicher auf den Heightfield-Schnitt zurück. Save-Restore speichert das Feld kompakt als `f2:`-String; alte Voxel-Saves (`c`-Format) werden weiterhin geladen, und ältere Saves mit dem gröberen 100er-Top-Raster werden bilinear auf das 160er-Raster umgerechnet, sodass Krater, Tunnel und Fortschritt erhalten bleiben. Schlägt ein Restore fehl, startet das Terrain frisch statt ein fremdes Terrain zu behalten.
  - **Geschütze:** Die Stationsgeschütze schlagen nur noch flache Krater in die äußere Heightfield-Haut (`digGun`), nie Tunnel oder Höhlen. Zielen validiert Fels, Normale, Plattform-Abstand und lehnt Stellen in Hohlräumen oder an steilen Kanten ab.
  - **Mitwirkende:** Neuer Menüpunkt `Mitwirkende` öffnet eine eigene Karte mit Studio, Technik-/Lizenzangaben, Links, Kenney-Assets und Freebuff-Hinweis; derselbe Block steht hier im README und in [CREDITS.md](CREDITS.md).
- **Update Dezember 2026 (Runde 8 – Performance in Firefox/Zen):**
  - **Keine Weichzeichner über dem WebGL-Canvas:** Alle `backdrop-filter`-Blurs (HUD-Panels, Zielanzeige, Touch-Knöpfe, Menükarten, Overlays und Modals) sowie der `drop-shadow`-Filter der Kompass-Leiste sind entfernt und durch dunklere, feste Hintergründe ersetzt. Firefox/Zen musste das animierte Canvas sonst jeden Frame neu verwischen, was beim Umsehen die Bildrate einbrechen ließ.
  - **Sparsames HUD:** Radar wird 20×/s statt 60×/s neu gezeichnet, der Kompass nur bei tatsächlicher Richtungsänderung, und der Lander-Wegpunkt schreibt sein Style nur bei Bewegung. Die Puls-Animationen (Wegpunkt, Sauerstoff-Warnung) laufen über `transform`/`opacity` statt über Schatten.
  - **Schattenkarte nur bei Bedarf:** Die Sonne folgt dem Spieler; die Schattenkarte wird deshalb nur beim Bewegen (jeden Frame) oder sonst etwa 5×/s neu gerendert statt 60×/s. Beim reinen Umsehen entfällt der komplette zusätzliche Schattendurchlauf.
  - **Zielkreis:** Die Tiefenmessung des Bohrlochs (`measureBore`) raycastet nicht mehr über die vollen 62 m, sondern nur bis zum Verlassen der ursprünglichen Oberfläche; unveränderte Zielpunkte werden zwischengespeichert.
  - **Hinweis für Zen/Firefox:** Läuft das Spiel trotzdem zäh, in `about:support` unter Grafik prüfen, ob WebGL 2 auf der Grafikkarte läuft („AMD Radeon RX 9060 XT“ statt Software) und in den Zen-Einstellungen die Hardwarebeschleunigung aktivieren.
- **Lizenzen:** Alle neuen Assets sind prozedural; Details und Quellen stehen in [CREDITS.md](CREDITS.md).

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

## Credits

Alle prozeduralen und lizenzierten Assets sind in [CREDITS.md](CREDITS.md) aufgeführt.

3D assets by [Kenney](https://kenney.nl/) (CC0 1.0, public domain):

- *Space Kit* – asteroid and crystal rocks, cargo craft (trade shuttle), satellite dish, gun turrets, rover, barrels, generator
- *Space Station Kit* – cargo containers, skip, loose rocks, planet display, computer terminal
- *Modular Space Kit* – loose cables

All models are loaded from `public/kenney/` at runtime. Space Kit models are recoloured and lit to match the game; the Space Station and Modular kits keep their colour-map textures. From the Planets pack the 2D artwork `planet00.png` is bundled as `src/assets/earth-planet.png` and used for Earth (CC0). The original licence files are in `public/kenney/*/License.txt`.

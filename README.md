# Mine the Asteroids

First-person asteroid mining game in the browser (Three.js + Vite), inspired by *No Asteroids*.

You stand on asteroid 2037 XK: 5,000,000 m³ of rock are heading for Earth. The asteroid is a small sphere with its own gravity: walk far enough and you simply keep going around it, always pulled toward its centre. Dig grey rock and ore from glowing veins, then board the lander (`E` at its hatch) and fly up to the space station NA-1, which orbits the asteroid in plain sight. Inside the station you walk through the hangar in first person: go to a terminal and press `E` to open it. A wide panorama window shows the real asteroid (live, with every crater you dig), the remaining volume, the day counter and AR labels for shallow ore veins. A spiral staircase leads up to a gallery with observation windows above the hangar; the holo table in the middle of the hangar shows a rotating hologram of NA-1 with all gun mounts and opens the shipyard. On the station the trade rocket sells your whole hold, and you buy ship guns, gun upgrades, ship upgrades, tools, suit upgrades and lander upgrades. Your air drains everywhere on the asteroid, including next to the lander — only inside the station is it refilled. If your air runs out, you lose 50 % of your cargo (less with the Sicherungsnetz upgrade) and wake up at the lander. Break all 5,000,000 m³ to save Earth.

## Station

Walk through the hangar to the terminals (the lander in the hangar takes you back to the asteroid):

- **Handelsterminal** (back wall, right) – sells all cargo (rock and ore) at once and launches a rocket to Earth
- **Lander-Service** (back wall, middle) – cargo hold (`Frachtraum`), `Verdichter` (+8 % sale value per level) and `Sicherungsnetz` (lose less cargo when your air runs out)
- **Werkstatt** (left wall) – tools (you start with the Spitzhacke; buy Vorschlaghammer, Bohrer, Laser, Plasmaschneider, Raketenschwarm) and tool upgrades
- **Anzug** (left wall, front) – oxygen tank and filter, suit motor, jetpack nozzles, magnetic boots
- **Holo-Tisch** (centre of the hangar) – opens **Schiffsbau**: Turret, Raketenwerfer and Railgun for the station, plus Schiffsaubau (Feuerkraft, Kaliber, Feuerrate). While the shipyard is open the other tabs are locked. Bought guns show up on the hologram at once and fire from the real station outside.
- **Panoramafenster** (front wall) – live view of asteroid 2037 XK with remaining volume, progress, day counter and ore markers
- **Wendeltreppe** (back right) – 18 steps up to the gallery with four observation windows, a telescope, a bench and low lockers

## Tools

| Key | Tool |
| --- | --- |
| 1 | Spitzhacke |
| 2 | Vorschlaghammer |
| 3 | Bohrer |
| 4 | Laser |
| 5 | Plasmaschneider |
| 6 | Raketenschwarm |

Switch owned tools with `1`–`6`, `Q` or the mouse wheel. Melee tools hit fast with wide craters; the drill cuts nonstop while you hold the mouse button. Broken rock throws dust and big chunks that break off and drift away.

## Cargo

Every dug cubic metre gives something: ore from veins first, plain rock (`Gestein`, 2 cr per unit) fills the rest of the hold.

Ores: Raumeis, Meteoreisen, Sternengold, Raumkristall, Plasmit. Glowing veins and crystals show where they are; rarer ores sit deeper in the rock.

## Controls

- `W A S D` move, mouse look, left mouse button dig
- `Space` jump / hold for jetpack, `Shift` sprint
- `E` board the lander (to the station), `F` helmet lamp, `Esc` pause
- Touch: left joystick to move, drag right side to look, buttons for dig, jump, station, tool and lamp

## Development

```bash
npm install
npm run dev
npm run build
```

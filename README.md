# Mine the Asteroids

First-person asteroid mining game in the browser (Three.js + Vite), inspired by *No Asteroids*.

You stand on asteroid 2037 XK: 5,000,000 m³ of rock are heading for Earth. The asteroid is a small sphere with its own gravity: walk far enough and you simply keep going around it, always pulled toward its centre. Dig grey rock and ore from glowing veins, then board the lander (`E` at any of its four airlocks) and fly up to the space station NA-1, which orbits the asteroid in plain sight. Inside the compact station you walk through the hangar in first person: go to a terminal and press `E` to open it. Each terminal only opens its own menu, so you cannot jump between terminals from a single console. A panorama window shows the real asteroid (live, with every crater you dig), the remaining volume, the day counter and AR labels for shallow ore veins. The holo table in the middle of the hangar shows a rotating hologram of NA-1 with all gun mounts and opens the shipyard. A small crew cabin and a ship engine room sit along the left wall. On the station the trade rocket sells your whole hold, and you buy ship guns, gun upgrades, ship upgrades, tools, suit upgrades and lander upgrades. Your air drains everywhere on the asteroid, including next to the lander — only inside the station is it refilled. If your air runs out, you lose 50 % of your cargo (less with the Sicherungsnetz upgrade) and wake up at the lander. Break all 5,000,000 m³ to save Earth.

## Station

The station is a single cozy deck: walk through the hangar to the terminals (the lander in the hangar can be boarded from all four sides and takes you back to the asteroid). Each terminal opens only its own menu:

- **Handelsterminal** (back wall, right of the gate) – sells all cargo (rock and ore) at once and launches a rocket to Earth
- **Lander-Service** (right wall, back) – cargo hold (`Frachtraum`), `Verdichter` (+8 % sale value per level) and `Sicherungsnetz` (lose less cargo when your air runs out)
- **Werkstatt** (left wall, middle) – tools (you start with the Spitzhacke; buy Vorschlaghammer, Bohrer, Laser, Plasmaschneider, Raketenschwarm) and tool upgrades
- **Anzug** (right wall, front) – oxygen tank and filter, suit motor, jetpack nozzles, magnetic boots
- **Holo-Tisch** (centre of the hangar) – opens **Schiffsbau**: Turret, Raketenwerfer and Railgun for the station, plus Schiffsaubau (Feuerkraft, Kaliber, Feuerrate). Bought guns show up on the hologram at once and fire from the real station outside.
- **Panoramafenster** (front wall) – live view of asteroid 2037 XK with remaining volume, progress, day counter and ore markers
- **Schlafkabine** (front-left) – small crew cabin with a bunk bed, dresser, warm lamp, porthole and rug
- **Maschinenraum** (left wall, back) – ship engine room with the main thruster, a pump unit, pipes and a control board

## Tools

| Key | Tool |
| --- | --- |
| 1 | Spitzhacke |
| 2 | Vorschlaghammer |
| 3 | Bohrer |
| 4 | Laser |
| 5 | Plasmaschneider |
| 6 | Raketenschwarm |

Switch owned tools with `1`–`6`, `Q` or the mouse wheel. Melee tools hit fast with wide craters; the drill cuts nonstop while you hold the mouse button. Broken rock throws small rock chips and dust.

## Cargo

Every dug cubic metre gives something: ore from veins first, plain rock (`Gestein`, 2 cr per unit) fills the rest of the hold.

Ores: Raumeis, Meteoreisen, Kobaltblau, Sternengold, Amethyst, Raumkristall, Sternensmaragd, Rubin, Plasmit. Every ore has its own procedural texture (colour, normal and emissive map). Glowing veins and crystals show where they are; veins are spread over the whole asteroid, not just the field around the lander, and rarer ores sit deeper in the rock. While you mine, a glowing target ring (teal-white core, orange rim) marks the impact point on the rock.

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

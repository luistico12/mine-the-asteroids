# Mine the Asteroids

First-person asteroid mining game in the browser (Three.js + Vite), inspired by *No Asteroids*.

You stand on asteroid 2037 XK: 5,000,000 m³ of rock are heading for Earth. The asteroid is a small sphere with its own gravity: walk far enough and you simply keep going around it, always pulled toward its centre. Dig grey rock and ore from glowing veins, then board the lander (`E` at its hatch) and fly up to the space station NA-1, which orbits the asteroid in plain sight. Inside the station you walk through the hangar in first person: go to a terminal and press `E` to open it. On the station the trade rocket sells your whole hold, and you buy ship guns, gun upgrades, ship upgrades, tools and suit upgrades. Your air drains everywhere on the asteroid, including next to the lander — only inside the station is it refilled. If your air runs out, you lose half of your cargo and wake up at the lander. Break all 5,000,000 m³ to save Earth.

## Station

Walk through the hangar to the terminals (the lander in the hangar takes you back to the asteroid):

- **Handelsrakete** – sells all cargo (rock and ore) at once and launches a rocket to Earth
- **Geschütze** – Turret, Raketenwerfer and Railgun; the visible mounts on the station fire at the asteroid on their own
- **Schiffsausbau** – Feuerkraft, Kaliber and Feuerrate improve every mounted gun
- **Werkzeuge** – better tools and mining upgrades
- **Anzug** – oxygen tank and filter, suit motor, cargo hold, jetpack, magnetic boots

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

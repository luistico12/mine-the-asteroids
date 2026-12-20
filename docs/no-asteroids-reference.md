# Referenzanalyse: No Asteroids (Steam) für „Mine the Asteroids“

Stand: 19.12.2026. Analyse der Steam-Seite <https://store.steampowered.com/app/5527800/No_Asteroids/> (Store-Seite + `appdetails`-API, Sprache Englisch). Alle Bilder und Videos wurden heruntergeladen, in Frames zerlegt und einzeln angesehen. Die Erkenntnisse sind unten nach den geforderten Themen sortiert und am Ende in eine konkrete Umsetzungsliste für unser Three.js-Spiel übersetzt.

## Quellen

- Store-Seite: `https://store.steampowered.com/app/5527800/No_Asteroids/?l=english`
- API: `https://store.steampowered.com/api/appdetails?appids=5527800&l=english`
- Entwickler/Publisher: Unruled Games; Release 24.11.2026; Genres Casual/Indie/Simulation; Einzelspieler + Online-Co-op bis 8 Spieler.
- Kurzbeschreibung: Asteroid von 5.000.000 m³ trifft in 90 Tagen auf die Erde. Ein Miner gräbt in Ego-Perspektive, verkauft Erz und kauft Schiffswaffen, die während des Grabens automatisch feuern.
- **18 Screenshots** (1920×1080) – alle angesehen.
- **10 Videos** (4 Trailer + 6 kurze „extras“-Clips aus dem „About“-Bereich) – alle als MP4 geladen, per ffmpeg zerlegt:
  - 484 Frames im 0,5-s-Raster (2 fps), daraus 58 Kontaktbögen (3×3) – alle angesehen.
  - 80 Szenenwechsel-Frames (`scene > 0,30`) – alle angesehen.
  - Videos im Detail:
    - `257496353` Gameplay Trailer (54,0 s, 108 Halbsekunden-Frames, 18 Szenen)
    - `257491733` Gameplay Trailer – Mining and Upgrades (42,4 s, 85 Frames, 15 Szenen)
    - `257496742` Story Trailer (42,5 s, 85 Frames, 15 Szenen)
    - `257505142` Co-op Trailer (40,6 s, 81 Frames, 15 Szenen)
    - `extra_0cbfa5d2` Pickaxe → Trade → Workshop (11,7 s, 23 Frames, 5 Szenen)
    - `extra_4049d357` Sledgehammer/Laser/Plasma/Missile Swarm (10,5 s, 21 Frames, 2 Szenen)
    - `extra_697985fc` Andere Asteroiden-Formen („Rubber Duck“) (6,0 s, 12 Frames)
    - `extra_81d02a6b` Teleskop / „Earth is watching“ (11,5 s, 23 Frames, 3 Szenen)
    - `extra_a3730a2b` Co-op, Lande-Bucht, Schiff NA-1 (11,5 s, 23 Frames, 3 Szenen)
    - `extra_e5e91ff5` Engineering, orbitale Einschläge, Kollapsar (11,3 s, 23 Frames, 4 Szenen)
- Scratch-Material (nicht im Repo): `/tmp/ref/` mit `shots/`, `movies/`, `frames/<video>/half_*.jpg`, `frames/<video>/scene_*.jpg`, `sheets/`.
- „About“-Text nennt: Start mit Spitzhacke, letztes Werkzeug ist ein Schwarm kleiner Homing-Raketen; große Brocken brechen ab und schweben davon (man kann auf ihnen reiten). Das Schiff startet ohne Waffen; teuerste Waffe schießt ein schwarzes Loch in den Fels. Hauptvertrag allein ca. 6–9 Stunden. Nach dem Hauptvertrag weitere Aufträge (z. B. Asteroid in Entenform für ein Weltraumhotel).

## UI-Aufbau

**Stilrichtung:** Retro-industrielle HMI-/Schaltpult-Ästhetik, kein Glassmorphism. Dunkle, leicht transparente Navy-/Anthrazit-Panels mit abgeschrägten Ecken (Chamfer, 45°-Schnitt), dünner cyanfarbener 1-px-Rahmen, weiße, sehr breite/fette Ziffern (Digital-/Extended-Look), kleiner cyanfarbener Label-Text in Versalien mit Sperrung, orangefarbene Primärbuttons mit dunkler Schrift und hellem Innen-Highlight. Farbrollen:

- Creme/Weiß `#f1ede2` für Zahlen und Haupttext
- Cyan `#6fd3e6` für Sekundärinfos, Rahmen, Fortschritt, Scans
- Orange `#f08a3c` (bis `#e2762a`) für Aktion, Auswahl, Preise, Schiffsakzente
- Dunkles Navy `#0e1b26` / `#122430` für Panels
- Grün `#8ad14b` für „im Besitz“/positiv, Rot `#d9483b` für negativ/Warnung

**Schriftbild:** Sehr breite, technische Display-Schrift für den großen Zähler (Ziffern wie ein Odometer, die beim Treffer durchrollen), kondensierte fette Grotesk (DIN-/Barlow-Condensed-Anmutung) für Menüs, Listen und Buttons, alles in Versalien. Keine Serifen, keine Emojis, keine Icons aus verschiedenen Stilen: alle Icons sind flächige, einfarbige Piktogramme (Erzstufe, Werkzeug, Schlüssel-Taste, Check, Schloss, Dreieck rauf/runter).

**HUD im Einsatz (Ego-Ansicht):**

- Oben Mitte: großer Volumenzähler in dunklem Pill-Panel, z. B. `4 986 000 m³`, darunter `DAY 60 · IMPACT IN 30` und eine cyanfarbene Zeile `-2,742 m³ this shift`. In Trailern ist das HUD auf Zähler reduziert, im Spiel zusätzlich Tages-/Impact-Zeile.
- Oben links (zeitweise): Tagesauftrag `ORDER OF THE DAY / 100 / 100 m³` mit grünem Fortschrittsbalken.
- Unten links: Werkzeug-Panel mit Name (`PICKAXE`, `DRILL`, `LASER`, `PLASMA CUTTER`, `MISSILE SWARM`), Tastenhinweisen als dunkle Key-Chips (`G`, `9`, `6`, `V`, `B 3/3`, `F 3`) und Icon-Reihen. Bei Co-op/Scannern zusätzlich runder Scanner (Drahtgitter-Halbkugel des Asteroiden, Leuchtpunkte für Erz, `SCANNER · 60 M`, `LANDER · 25 M`).
- Unten Mitte: `AIR 1:29` mit segmentiertem cyan Balken, darunter `JETPACK` mit orange Balken.
- Unten rechts: Lander-Distanz (`LANDER · 25 M`), `CARGO 495/1,538` mit Balken und Erz-Icons + Mengen, `SHIP 57/769` mit Balken und Munitions-Icons + Mengen. Farbcodierung: Fracht orange, Schiff cyan.
- Schwebende Welt-Labels: dunkle Pill mit Icon, Erzname in Versalien und orangefarbenem Füllbalken (`STAR GOLD`, `METEORIC IRON`, `SPACE ICE`, `SPACE CRYSTAL`, `PLASMITE`, `TWIN CUTTER`), daneben gelbe Aufsammel-Zahlen (`+297`, `+152¢`) und cyanfarbene Combo (`×1.13`, `×1.44`). Gestrichelte Falllinien verbinden Label und Trefferpunkt; bei Co-op/Orbit-Markern auch Richtungsmarken `↓ 5 M`.
- Fadenkreuz: kleines weißes Kreuz mit Ring; beim Zielen auf Erz zusätzlich dünner cyanfarbener Zielring auf dem Fels.
- Spezial-Overlays: `LAUNCH 7` (Countdown-Pill oben Mitte), `E OPEN` / `E MICROWAVE` Interaktions-Pills (cyan Taste + dunkler Text), `E KICK OUT`.

**Menü-/Terminal-Screens (alle im gleichen Panel-Stil):**

- **TRADE TERMINAL**: Kopf `TERMINAL 03 · DAY 24`, Credits oben rechts. Tabelle `MINERAL | IN STOCK | TODAY'S PRICE` mit Erz-Icon, Namen, Bestand, Preis in ¢, Veränderung (grünes ▲ / rotes ▼ mit Prozent), rechter runder Verkaufsbutton pro Zeile (`SELL · 9,361 ¢`). Rechts großes Panel `CARGO VALUE 22,474 ¢`, großer orangefarbener Button `SELL (ENTER)`, darunter `NEXT TOOL Laser — 38,400 ¢ to go` mit Cyan-Balken. Unten `SKILLS`: `Refining +6% ore price 3/20 BUY 490¢`, `Buyers +20% demand for ore 0/10 BUY 20,000¢`. Unten Tastenzeile. Der Terminal ist im Raum ein physischer Monitor mit orangefarbenem Gehäuse, rotem Arcade-Knopf `SELL`, Tastatur und Regal mit Erzproben.
- **WORKSHOP (Werkzeuge)**: Reiter `TOOLS | CHARGES | DRONES` (aktiv = orange Pille mit Punkt). Links Liste `1 PICKAXE ✓ OWNED`, `2 SLEDGEHAMMER IN HAND`, `3 DRILL`, `4 LASER`, `5 PLASMA CUTTER 125,000¢`, `6 MISSILE SWARM 600,000¢`, danach gesperrte Plätze mit `???`/Schloss. Auswahl mit oranger Kontur und Eckwinkel. Rechts Statistikblock (`Damage`, `Radius`, `Rate`, `Reach`), oranger `BUY · Preis ¢`-Button, darunter `TOOL UPGRADES` mit 4 Zeilen (Name, Wirkungstext, Segmentbalken `8/20`, runder Preisbutton), z. B. `HIT POWER +10% damage`, `TEMPO +4% hits per second`, `SWEEP +2% radius`, `LUCK +1.25% chance of a x3 hit`. 3D-Szene dahinter: Werkstatt mit orangefarbenem Kran, Roboterarm, der das gewählte Werkzeug herablässt, Wandpanels mit Halterungen für alle Werkzeuge (gekaufte als 3D-Modell, nicht gekaufte als cyanfarbene Drahtgitter-Blueprint-Silhouette), Werkbank mit Laptop, Schubladen `DO NOT TAKE`, Schild `WORKSHOP`.
- **ENGINEERING (Schiff)**: Reiter `GUNS | SYSTEMS | UPGRADES`, links Slot-Liste `1 AUTOCANNON, 2 ROCKETS, 3 RAILGUN, 4 FREE, 5 OPEN · 500,000`, Mitte schwebendes 3D-Schiff auf Raster mit nummerierten Slot-Markern (1–6), rechts Kartenraster der Waffen (Icon, Name, Preis, Besitz-Badge `×1`, grüner Haken wenn montiert): `TURRET 40,000`, `AUTOCANNON 20,000–50,000`, `SEISMIC CANNON 30,000`, `RAILGUN 100,000`, `MASS DRIVER 90,000`, `ROCKETS 250,000`, `LASER BEAM 250,000`, `ORBITAL STRIKE 300,000`, `COLLAPSAR 1,200,000`, darunter `???` gesperrt. Info-Popup mit Beschreibungstext, drei Stat-Balken (`Damage`, `Radius`, `Rate`) und Tastenzeile (`? GUIDE H`, `TAB tabs`, `R BUY SHIP`, `ESC back`).
- **SUIT/SHOP (Anzug)**: 3D-Astronaut auf Drehsockel mit Cyan-Holo-Overlay; rechts Liste `1 SEARCHLIGHT 30,000¢ 0/3`, `2 MINERAL SCANNER 300¢ 0/6`, `3 TETHER 900¢ 0/4`, `4 BOOTS 180¢ 2/10`, `5 AIR TANKS 120¢ 3/12`, `6 JETPACK 600¢ 0/12`, Popup mit Beschreibung und `BUY · Preis ¢`.
- **LANDER-SHOP**: 3D-Lander auf Podest mit blauen Blueprint-Highlights; Liste `1 CARGO HOLD 340¢ 3/14`, `2 COMPACTOR 400¢ 0/6`, `3 LANDING NAVIGATOR 1,500¢`, `4 HOP` (Schloss, gesperrt), Popup `CARGO HOLD — Next +50% space`.
- **MUSEUM**: Orbitkarte mit Erde im Zentrum, Asteroiden-Formen (BURGER, RUBBER DUCK, DONUT, HEART, TOOTH …) mit Namen und Erlösen, oben `3/18` und Gesamterlös.
- **TELESKOP**: Rundes Porthol-Overlay, unten Panel mit Titel (`SUPPORT RALLY`), Reitern `EARTH | MOON | SPACE`, Seitenpunkten und Hinweisen (`← → another spot`, `E zoom out`).
- **Wandbildschirm im Hangar**: `m³ LEFT 3,571,324`, `28.6% destroyed`, `DAY 30 / IMPACT IN 60`, `GOAL: PLASMA CUTTER $1,900 / $25,000`, `LAST SHIFT`, Laufband `NEWS FROM EARTH: …`.
- **Crew-Leiste (Co-op, unterer Rand)**: `● Miner [KICK OUT] | ● Miner | ● Miner | ● Miner [KICK OUT] | LAUNCH [ENTER] | ☑ | ✕` mit Farbpunkten pro Spieler.

**Typografie-Hierarchie:** Zähler > Panel-Titel > Listennamen > Statwerte > Hilfstexte. Zahlen immer mit Tausender-Abstand, Preise mit `¢` (Credits) bzw. `$` auf Schildern. Buttons tragen Aktion + Preis, nie nur „Kaufen“.

## Raumstation und Raumplan

Die Station/das Schiff „NA-1“ ist gleichzeitig Wohnung, Werkstatt, Hangar und Kommandobrücke. Alle Räume liegen auf einer Ebene (keine Treppen nötig, nur Deko-Balkone) und sind über einen Gang verbunden:

- **Lande-Bucht/Hangar (größter Raum):** Zentrum ist der Lander „NA-01“ auf einer runden Landeplattform mit konzentrischen Ringen, gelb-schwarzem Hazard-Kranz und der Aufschrift `LANDING PAD 1`. Der Lander ist eine stehende, zylindrische Kapsel (graugrüne Paneele, orangefarbenes Band, rundes Porthole, orangefarbene runde Tür mit weißem Leuchtring, Antennenschüssel oben, 4 Landebeine, `NA-01`-Stencil). Drumherum: `SUIT LOCKER` (Glasvitrine mit Anzugpuppe + Schließfächer), `TRADE TERMINAL` (Wandschild + 2 Kioske mit Monitoren), `MUSEUM`-Eingang mit Hazard-Streifen, `CANTEEN`-Tür, `ENGINE ROOM / MAX 2 T`, `ORE`-Kisten, Feuerlöscher, Notfallkasten, Schild `NA-1 ROSTER` mit Kalender (Tage bis Impact durchgekreuzt), orange Laufkatze mit Kabelspiralen, Deckenleuchten, gelbe Bodenmarkierungen, `A2`/`A3`/`A4`-Wandnummern.
- **Werkstatt (WORKSHOP):** Wand mit sechs Werkzeugpanels, Roboterarm an orangefarbenem Kran, Werkbank mit Laptop, Regale, Schubladen, Schild `WORKSHOP`/`CHARGES`/`TOOLS`.
- **Brücke/Kommando („NAVIGATION“):** Große Panoramafenster mit Blick auf Erde und Asteroid, viele Konsolen mit kleinen cyan/orangen Leuchten, Bürostühle, Overlay `NAVIGATION` mit Radar (Orbitlinie, `Orbit stable`, `Rendezvous in 21 days`, `To Earth 30,758,335 km`), Panel `SHIP SYSTEMS / Modules aboard 5/5`, `Oxygen 100%`, `Balance $48,300`, `Engineering`.
- **Beobachtungskuppel:** Dunkle Rippenkuppel mit warmen LED-Streifen, Blick direkt auf Erde und Asteroid, dunkles Sofa mit orangefarbener Rückenlehne, Teppich, Kissen, Teleskop, Leiter, Pflanze. Genau hier zeigt die Referenz, wie ein Fensterblick aussehen soll: **man sieht den Asteroiden (und die Erde), nicht das eigene Schiff.**
- **Mannschaftsquartier:** Schlafkojen/Betten (6 Plätze, weiße Matratzen, orange/teal Decken, gerollte Schlafsäcke), Nachttisch mit Lampe, Becher, Bild; große verglaste Wand mit Blick nach draußen; Interaktion `E KICK OUT` an belegten Kojen.
- **Aufenthaltsraum/Küche:** Gelbe Sofas, runder Couchtisch, Kühlschrank mit Aufklebern (`BUY MILK`, `DO NOT SWITCH OFF`, `DAYS TO IMPACT`), Mikrowelle, Herd mit Topf, Spüle, Kaffeemaschine mit zwei Manometern und grüner/roter Lampe, Gewürzregal, runde Bullaugen (dunkler Sternenhimmel), Wand-TV mit Nachrichten (`71 DAYS TO IMPACT`, roter Ticker), Kleiderbügel, Besen.
- **Bad/WC:** Weiße Fliesen mit Teal-Band, Dusche mit Duschvorhang und Poster, Waschbecken, Spiegel, Toilette, Tür `WC` mit Hinweiszettel, `E OPEN`.
- **Ore-Raum:** Förderband, Trichter, Silo `R-07` und `R-04` mit sichtbaren Erzstücken, Waage `9,704 KG`, Kisten `FRAGILE – THIS SIDE UP`, `ORE NA-1`.

**Wege:** Der Spieler läuft in Ego-Perspektive frei durch die Station, interagiert per `E` mit Terminals/Türen/Kojen. Über die Crew-Leiste im Hangar (`LAUNCH [ENTER]`, Countdown 10 s) startet der Lander, fliegt zum Asteroiden (Blue-Thruster) und landet; er bleibt als Rückzugs- und Verkaufsort auf dem Asteroiden stehen. Wer beim Start nicht im Lander ist, verliert seine Fracht.

**Licht im Innenraum:** Helle weiße Deckenleisten plus einzelne Spots, cremeweiße Wandpaneele mit horizontalem orangefarbenem Streifen, dunkle Sockelleisten und dunkle Deckenbänder, graue große Bodenplatten mit dunklen Fugen. Warme Holz-/Orange-Akzente, wenig Bloom, klare Schatten. Das wirkt wie ein sauberes, begehbares Modell – nicht wie eine dunkle Neon-Höhle.

## Anzug-Holo-Blueprint

- Im Anzug-Shop steht ein 3D-Astronaut auf einem Sockel. Der Anzug ist klobig-spielzeugartig: weißer Hard-Shell-Torso, orangefarbene (bzw. blaue/grüne) Schulter- und Brustpanzer, schwarze gerippte Gelenke an Nacken, Armen und Beinen, schwarzer Hüftgurt mit drei weißen Zylindertanks, große Stiefel, Helm mit Goldvisier und Farbring, Rückpack mit zwei orangefarbenen Tanks und Nummer `01`/`02`/`03`.
- **Holo-Blueprint:** Über und um den echten Anzug liegen cyanfarbene, gepunktete Drahtlinien-Overlays, die die Upgradeteile markieren (Jetpack, Stiefel, Lufttanks, Scanner, Seil, Suchscheinwerfer). Gekaufte Upgrades ändern das 3D-Modell sichtbar (z. B. erscheint nach `JETPACK`-Kauf ein orangefarbener Doppeltank-Rucksack), und der Blueprint zeigt weiter die nächste Ausbaustufe. Im Trailer ist genau zu sehen, wie der Jetpack-Rucksack nach dem Kauf „einrastet“.
- Die Charakterfarbe (Orange/Blau/Grün/Gelb pro Spieler, `01`–`04`) färbt Schulterpanzer, Helmring, Rucksacktanks und Werkzeug-Akzente.
- Upgrades im Shop (Preise/Stufen aus den Frames): `SEARCHLIGHT 30,000¢ 0/3`, `MINERAL SCANNER 300¢ 0/6 (+10% scan range)`, `TETHER 900¢ 0/4`, `BOOTS 180¢ 2/10`, `AIR TANKS 120¢ 3/12`, `JETPACK 600¢ 0/12 (fly with Space, +30% faster jetpack per level)`.

## Handel und Inventar

- **Zwei getrennte Vorräte:** Der Anzug hat `CARGO` (orange, z. B. `495/1,538`), das Schiff `SHIP` (cyan, z. B. `57/769`). Die Frachtanzeige listet pro Erzsorte ein Icon mit Menge.
- **Erze und Preise (¢ pro m³ bzw. Einheit, aus den Terminals):**
  - `Space ice` – ca. 2–4 ¢, Bestände 800–900, blau-weiße Eiskristallplatten
  - `Meteoric iron` – ca. 4–7 ¢, Bestand ~1.100–1.300, rostbraun gefleckter Fels / Rotkristall-Rosette
  - `Star gold` – ca. 8–13 ¢, Bestand ~560–700, goldene Nuggets mit Blitzadern
  - `Space crystal` – ca. 22–28 ¢, Bestand ~380–420, violette Kristallbüschel
  - `Plasmite` – ca. 24–28 ¢, Bestand ~120–130, dunkle Glasschlacke mit rot glühenden Rissen
- **Terminal-Ablauf:** Jede Zeile hat `IN STOCK` (Marktmenge), `TODAY'S PRICE` mit Tagesänderung (`▲ 19%`, `▼ 12%`) und einen eigenen Verkaufsbutton; unten `CARGO VALUE` (Summe) und `SELL (ENTER)` für „alles verkaufen“. Rechts daneben ein zweiter Monitor `ORE PRICE` mit Sparkline-Kurven je Erz. Der Verkauf zeigt aufsteigende `+Betrag`-Zahlen und füllt das Guthaben (`CREDITS`, z. B. `61,800 ¢`).
- **Fortschrittskopplung:** Unter dem Verkauf steht `NEXT TOOL Plasma cutter — 63,200 ¢ to go` mit Balken; das Terminal motiviert direkt zum nächsten Werkzeug.
- **Skills:** `Refining` (+6 % Erzpreis pro Stufe, max. 20, Preis 490 ¢) und `Buyers` (+20 % Nachfrage, max. 10, 20,000 ¢).
- **Große Posten:** Die Bestände (`IN STOCK`) sind groß und der Verkauf ganzer Frachtblöcke auf einmal ist der Normalfall (Button `SELL · 9,361 ¢` pro Zeile, `CARGO VALUE 22,474 ¢`). Für unser Update heißt das: Was die Schiffsgeschütze abbauen, landet als großer Posten im **Schiffsinventar** und wird im Terminal als eigener, großer Block (z. B. „Schiffsfracht · 1.240 m³ Stein“) mit eigenem Verkaufsknopf angeboten, getrennt von der Anzugfracht.
- **Museum:** Jeder besondere Fund/Erztyp wandert zusätzlich in die Sammlung („Asteroid defense budget“), inkl. seltener Formen mit hohen Erlösen (`THE TEN $3,300,000`, `BIG GUY $4,200,000`).
- **Guthaben** erscheint oben rechts als Pill `212,700 ¢` in Menüs, im Hangar als `CREDITS 61,800`.

## Werkzeuge

Alle Werkzeuge sind als klobige, spielzeugartige 3D-Geräte in der Ego-Perspektive unten rechts getragen und haben ein eigenes Modell mit Beschriftung, Leuchtelementen und eigenen Effekten:

1. **PICKAXE** (Startwerkzeug, Modelle `NR-1` / `NA-1`): schwarzer/grauer Kopf mit silberner Schneide, oranger Kragen, geriffelter Griff mit orangefarbenen Wickeln, kleine rote Plakette, cyan leuchtende Spitze. Effekt: Funken, Schlag erschüttert den Fels, Erzadern leuchten/blitzen auf (Star Gold: goldene Blitzadern; Space Ice: Eissplitter + Nebel; Meteoric Iron: rostbraune Wolke). Einzelschläge, hoher Schaden pro Treffer.
2. **SLEDGEHAMMER** (500 ¢): großer orangefarbener/anthrazitQuaderkopf mit rundem Manometer, cyan leuchtenden Batteriezellen und heller cyan Schneidekante, schwarzer Griff. Effekt: großer flacher weiß-cyaner Schockring am Boden, Staubwolke, mehrere Brocken, hoher Flächen-/Tiefenschaden, langsam.
3. **DRILL** (`RD-4`, 2.000 ¢): orangefarbener/anthrazit Bohrer mit Spiralschnecke, Lüftergitter, cyan Ladungszellen, Griff. Effekt: dauerhaftes Bohren, runde Löcher/Schächte, mittlere Reichweite.
4. **LASER** (`D4-5` / `XE-4`, 14.400–42.000 ¢): weiß-grauer Karabiner mit orangefarbenem Laufmantel, cyan leuchtender Glasröhre oben, geriffeltem Silberlauf, orangefarbenem Ring hinten. Effekt: dünner weiß-cyaner Strahl, gelb-orange Blitzketten (Chain-Lightning) zwischen Erz und Fels, heißer orange-roter Schmelzrand um das getroffene Loch, mittlere Reichweite, schnelle Schüsse.
5. **PLASMA CUTTER** (`PX-9` / `PXLA-9`, 125.000 ¢): orangefarbener Körper mit magenta glühenden Rippen/Spulen und magenta gestreiften Kühlfinnen, weiße Abdeckung. Effekt: kräftiger rosa-weißer Strahl, schmilzt saubere, runde Krater mit orange glühender poröser Innenwand, große Reichweite, hoher Schaden, viel Splitterschaden an Kristall (violette Splitterwolken).
6. **MISSILE SWARM** (`SX-19`, 600.000 ¢): schwere orangefarbene Schulter-/Handrampe mit schwarzem 6-Rohr-Bündel, grünem Zielvisier, gelbgrünen Ladungsbalken, `SX-19`-Aufschrift. Effekt: markiert mehrere Ziele mit grünen Eckklammern, feuert Salven kleiner Homing-Raketen, mehrere Explosionen gleichzeitig, sehr hoher Flächenschaden.

**Gemeinsam:** Werkzeuge werden in der Werkstatt an der Wand präsentiert; das gewählte Werkzeug wird vom Roboterarm herabgelassen. Jedes Werkzeug hat 4 Upgrade-Spuren (Hit Power, Tempo, Sweep/Radius, Luck) mit 20 Stufen und steigenden Preisen. In der HUD-Leiste unten links sieht man das aktive Werkzeug plus Tastenkürzel; der Scanner (unten links) zeigt Erzleuchten.

## Geschütze

- Die Schiffsbewaffnung sind **autonome fliegende Geschütz-Drohnen** („CHARGES“/„DRONES“, Engineering-Karten mit eigenem 3D-Icon) und schwere Orbitalsysteme. Sie zielen selbstständig auf den Asteroiden und feuern, während der Spieler gräbt; sie sind nicht Teil der Handwaffe.
- **Waffenliste mit Preisen:** `TURRET` 1,250–40,000 ¢, `AUTOCANNON` 20,000–50,000 ¢, `SEISMIC CANNON` 30,000 ¢, `RAILGUN` 100,000 ¢, `MASS DRIVER` 90,000 ¢, `ROCKETS` 250,000 ¢, `LASER BEAM` 250,000 ¢, `ORBITAL STRIKE` 300,000 ¢, `COLLAPSAR` 1,200,000 ¢ (schwarzes Loch), dazu gesperrte Karten `???`.
- **Optik der Drohnen:** kleine weiße Quadcopter mit vier Rotorarmen, gelben Warnstreifen, grünen Thruster-Lichtern (eine Variante rot), die über der Oberfläche schweben und Leuchtspur-Salven in den Fels schießen; Treffer hinterlassen dunkle Brandkrater.
- **Optik der schweren Waffen:** Railgun = dünner cyaner Strahl mit langem Nachleuchten; Orbital Strike = mehrere dicke gold-orange Lichtlanzen von oben mit großen Explosionen und Schockring; Mass Driver = tiefer senkrechter Schacht; Collapsar = schwarze Kugel mit violett glühendem, spiralförmigem Akkretionsring, die Fels und Trümmer einsaugt.
- **Slot-System:** Das Schiff hat 6 Slots (1–6). Gekaufte Waffen wandern in freie Slots oder ins Lager (`No free slots — purchases go to storage`), Slots können mit `OPEN · Preis` freigeschaltet werden. Im Engineering sieht man die Waffen als Karten mit `×1`/`×2`-Besitzbadge und grünem Haken am montierten Slot; Infozeile mit Beschreibung, `Damage`, `Radius`, `Rate`.
- **Anzeige:** Im HUD unten rechts `SHIP 140/342` (Kapazität/Ausbau) plus Munitions-Icons mit Zahlen. Die Anzahl der montierten Module wird als Anzahl angezeigt (`Modules aboard 5/5`), nicht als „Stufe 3“.
- **Sichtbarkeit:** Auf der Wand im Engineering und in der Welt erscheinen nur gekaufte bzw. freigeschaltete Systeme; nicht gekaufte stehen als `???`/Schloss in der Liste.

## Upgrades und Freischaltkette

**Werkzeugkette (Freischaltung nacheinander):** `PICKAXE` (Start) → `SLEDGEHAMMER` (500 ¢) → `DRILL` (2.000 ¢) → `LASER` (14.400–42.000 ¢, je nach Spielstand) → `PLASMA CUTTER` (125.000 ¢) → `MISSILE SWARM` (600.000 ¢) → gesperrte weitere Slots (`???`). Nicht gekaufte Werkzeuge sind in der Werkstatt nur als cyanfarbene Blueprint-Silhouette an der Wand zu sehen und in der Liste mit Preis, aber ohne „In Hand“-Status. In der Werkzeugliste gibt es zusätzlich einen grauen, gesperrten Eintrag mit `???`.

**Werkzeug-Upgrades (je Werkzeug, 0–20):** `HIT POWER` (Schaden), `TEMPO` (Treffer/s), `SWEEP` (Radius), `LUCK` (Chance auf ×3-Treffer). Preise steigen mit der Stufe (z. B. 270 ¢ → 6.120 ¢ → 21.300 ¢).

**Anzug-Upgrades (Stufen 0–12 o. ä.):** `SEARCHLIGHT` (0/3), `MINERAL SCANNER` (0/6, +10 % Scanreichweite pro Stufe), `TETHER` (0/4), `BOOTS` (0/10), `AIR TANKS` (0/12), `JETPACK` (0/12, +30 % schneller pro Stufe). Jede Stufe ist eine **Anzahl** (`3/12`), kein „Level 3“. Kauf ändert das Anzugmodell und den Holo-Blueprint.

**Lander-Upgrades:** `CARGO HOLD` (0/14, +50 % Platz), `COMPACTOR` (0/6), `LANDING NAVIGATOR` (0/4), `HOP` (gesperrt, Schloss).

**Terminal-Skills:** `Refining` (+6 % Preis, 0/20), `Buyers` (+20 % Nachfrage, 0/10).

**Schiff:** 6 Slots, Waffen einmalig kaufbar, teils mehrfach (`×2`), Freischaltung über Preis und Slots (`OPEN · 20,000–500,000`).

**Kettenregel für unser Update:** Jedes Werkzeug und jedes Geschütz wird erst sichtbar/kaufbar, wenn das vorherige gekauft wurde; in Listen erscheinen gesperrte Einträge als `???`/Schloss, in der 3D-Werkstatt als Holo-Blueprint. Alle Stufen werden als Anzahl `x/y` dargestellt.

## Erz-Texturen

Die Erze sind keine eingefärbten Steine, sondern eigene Materialien/Texturen mit charakteristischer Oberfläche, Glanz und Bruchstücken:

- **Star Gold:** glänzende, facettierte Gold-Nuggets (metallisch, hohe Spiegelung) in Nestern; im umgebenden Gestein ein Netz aus hellgoldenen Blitzadern, das vom Erz ausgeht; weiße Quarzkristall-Splitter am Rand; beim Abbau goldene Funken, gelbe Blitzketten und wirbelnde Nugget-Brocken.
- **Space Ice:** flache, leuchtend blaue Eisplatten mit weißem Frost-Netz (hexagonaler/gewebter Rissstruktur) und aufsitzenden hellen Eiskristall-Platten; am Rand dunkelblauer, rissiger Fels; beim Abbau weiß-blauer Splitterregen und dichter Nebel.
- **Meteoric Iron:** rostbraun-orange korrodierte Kruste mit silbrig-weißen Metallsprenkeln und körniger, poröser Struktur; als Rosette aus rotbraunen Kristallplättchen bzw. graublaue Felsplatten mit rostigen Adern; daneben glitzernde silberne Erzflächen („Meteoric Iron“-Label mit rostbraunem Icon). Der umgebende Fels ist dort dunkler, graublau und blockig.
- **Space Crystal:** dichte Büschel spitz zulaufender, violett bis magenta leuchtender Kristallsäulen aus dunkelviolettem Fels; aus der Distanz lilafarbene, weiß gesprenkelte Flecken; beim Abbau massive violette Splitterwolken, die den Bildschirm füllen.
- **Plasmite:** dunkle, glasige schwarz-blaue Schlacke mit glühenden rot-orangen Rissen und Adern (wie erkaltende Lava); als Flecken/Platten im hellen Regolith; beim Abbau orangefarbene Glut und rote Funken.
- **Regolith (Basisfels):** heller grau-brauner, sandig-körniger Staub mit vielen kleinen Kratern und Rillen; in der Nähe von Erzlagern dunkler und felsiger. Der Fels hat eine feine, gesprenkelte Punkterung („Sandpapier“-Look), die bei Nahaufnahmen sichtbar ist.
- **Darstellung im HUD:** Jedes Erz hat ein eigenes, unverwechselbares Icon (blauer Eiskristall, rostbrauner Brocken, Goldnugget, violetter Kristall, oranger Splitter) und eine eigene Label-Farbe (blau, orange, gold, violett).

## Asteroid, Licht und Stil

- **Asteroid:** großer, unregelmäßiger, aber kugelnaher Körper (5.000.000 m³), grau-braun bis beige, mit weichen Dünen, Kratern, Rillen und Graten; große Teile können herausgegraben werden (im Orbit sieht man später eine riesige ausgehöhlte „Biss“-Fläche mit geschichtetem Inneren). Erzfelder sind aus der Distanz als farbige Flecken sichtbar: leuchtend blaue Space-Crystal-/Space-Ice-Flächen, rostbraune Meteoric-Iron-Flecken, goldene Adern, violette Plasmite-Felder.
- **Brocken auf der Oberfläche:** Die Referenz hat überall lose Steine und Felsbrocken (kleine Kiesel bis große Blöcke). *Für Mine the Asteroids hat der Nutzer das Gegenteil verlangt: die störenden Gesteinsblöcke auf der Oberfläche entfernen.* Die Referenz dient hier also nur für Krater/Dünen/Textur, nicht für lose Blöcke.
- **Himmel:** Tiefschwarzer Sternenhimmel mit vielen kleinen Sternen, einzelne helle Sterne mit Glow, große realistische Erde (Foto-Anmutung: blaue Ozeane, weiße Wolken, Kontinente, Wolkenwirbel, dünner blauer Atmosphärenrand, Nachtschicht mit Lichtern und Polarlicht im Teleskop), Mondsichel, weiche graue/violette/beige Nebelschwaden. *Die Referenz zeigt zusätzlich einen großen Ringplaneten (Saturn-ähnlich) im Hintergrund; der Nutzer will diesen in unserem Spiel entfernt haben – die Erde bleibt das zentrale Himmelsobjekt.*
- **Licht:** Eine klare, warmweiße Sonne von schräg oben rechts (bzw. links je nach Shot), weiche lange Schatten, heller Staub in der Luft (leichte Haze), kräftige aber nicht überzogene Kontraste. Innenräume: helles, gleichmäßiges Weiß plus warme Orange-Akzente; im Weltraum dunkle Szenen mit kleinen Lichtinseln (Lander-Beacon, Schiffsfenster, Drohnenlampen). Bloom nur dezent auf Leuchtelementen (Laser, Beacon, Fenster), keine komplette Überstrahlung.
- **Werkzeug- und Welt-Licht:** Laser/Plasma erzeugen einen orangefarbenen Lichtschein auf dem Fels, Eissplitter und Kristalle leuchten selbst, heiße Schnittflächen glühen orange.
- **Stil-Mix:** realistische PBR-Materialien für Fels/Erde/Weltraum, dagegen klobig-verspielte, leicht überproportionierte 3D-Modelle für Anzug, Werkzeuge, Lander und Stationsmöbel (LEGO-/Spielzeug-Anmutung), dazu ein strenges industrielles 2D-UI. Die 3D-Objekte sind detailliert modelliert (Schrauben, Rohre, Aufkleber, Kabel, Warntafeln, abgerundete Kanten), nicht aus wenigen Primitiven zusammengesetzt.
- **Schatten:** Spieler wirft sichtbaren Schatten auf den Boden; Lander, Werkzeuge und Möbel werfen klare Schatten.

## Schiffbau

- **Kein Stufen-System:** Das Schiff wird über **6 Slots** und die **Anzahl** der Module/Waffen dargestellt (`Modules aboard 5/5`, Slot 1–6, Besitz `×1`/`×2`), nie über „Stufe 1, 2, 3“.
- **Engineering-Screen:** 3D-Schiff mittig auf dunkelblauem Raster mit Orbitlinie und Slot-Markern; links Slot-Liste, rechts Karteninventar mit Waffen (Icon, Name, Preis, Badge), unten Infobox mit Beschreibung und Statbalken, Tastenzeile. Gekaufte Waffen werden automatisch in freie Slots gelegt, sonst ins Lager; `OPEN · Preis` schaltet Slots frei.
- **Schiffsmodell „NA-1“:** modularer, großer Frachter: blau-grauer Rumpf mit weißen Paneelen, großes `NA-1`-Stencil, orangefarbene Radiator-/Solarflügel, türkise Beobachtungskuppel, verglaster Innenhof/Deck mit Pflanzen und Streifenlichtern, seitliche Andockarme, Dockingring, Schüsseln und Antennen, hinten vier große orangefarbene Triebwerksdüsen mit Schutzgittern. Der Lander `NA-01` startet aus einer Öffnung an der Unterseite/dem Hangar.
- **Kaufbare Systeme (Module):** Waffen (siehe oben) plus Systeme/Upgrades (Reiter `SYSTEMS`, `UPGRADES`) – im Material sichtbar: Module, Sauerstoff, Gleichgewicht, Lager, Slots.
- **Darstellung im Orbit:** Das Schiff schwebt über dem Asteroiden, projiziert magenta Laser-Ziellinien/Scan-Kegel auf die Oberfläche und feuert Waffen ab; die Kamera kann frei um Schiff/Asteroid orbiten.
- **Holo-Terminal für den Schiffbau:** In der Referenz gibt es keinen einzelnen festen Holotisch; das Engineering ist ein Bildschirm-Menü mit 3D-Hologramm. Für unser Update heißt die Anforderung: ein freistehendes Holoterminal, das von allen Seiten (360°) benutzbar ist, mit dem 3D-Schiff als Hologramm/Modell in der Mitte.

## Kamera und Effekte

- **Ego-Kamera:** Weitwinkel (ca. 80–90° horizontal), starke Neigung nach unten möglich, Waffe unten rechts ca. 25 % der Bildfläche, leichte Schwung-/Bob-Bewegung, Kamera-Shake bei Schlägen und Explosionen, kleine Vorwärtsneigung beim Treffer (Hit-Punch).
- **Co-op-/Trailer-Kamera:** Schräge Über-die-Schulter-/Third-Person-Blicke auf andere Spieler und der freie Orbit um Schiff/Asteroid für Kinoaufnahmen; im Spiel selbst Ego.
- **Partikel:** Funkenfontänen, helle Splitter in Erzfarbe, große Rauch-/Staubwolken (orangebraun bei Gestein, weiß-blau bei Eis, violett bei Kristall), Schockwellenringe am Boden (flach, cyan-weiß), Schockring bei Explosionen, glühende Schnittkanten, gelbe Blitzketten (Laser), goldene Flugbahnen eingesammelter Nuggets zum Spieler, Hülsenauswurf, schwebende Trümmer, Sternenstaub und Lens-Flares bei hellem Licht.
- **Waffen-/Werkzeugeffekte:** dünner weiß-cyaner Laserstrahl mit hellem Kern und Glow, rosa-weißer Plasma-Strahl, goldene Orbital-Lanzen, schwarzes Loch mit violettem Wirbel, grüne Zielklammern (Missile Swarm), Zylinder-Markierung (Lander-Beacon als langer cyaner Lichtstrahl in den Himmel), orangefarbene/rote Zielringe auf dem Fels.
- **Post:** Dezentes Bloom, leichte Vignette, Filmkorn/Staub in der Luft, weiche Schatten, Tone Mapping mit kräftigen, aber natürlichen Farben; UI bleibt scharf und unverwaschen.
- **Sound** (aus den Videos nicht prüfbar, nur als Hinweis): Trailer nutzen synthetische Industry-/Weltraum-Sounds; für uns weiterhin prozedurale Web-Audio-Effekte.

## Konkrete Umsetzungsliste für Mine the Asteroids

1. **UI-Tokens:** dunkles Navy-Panel, Cyan-Rahmen, oranger Primärbutton, cremeweiße Ziffern, Kanal-Font für Zahlen (breit) + kondensierte Grotesk für Menüs; keine Emojis, keine Pills ohne Funktion.
2. **HUD aufräumen:** großer m³-Zähler oben Mitte mit Tages-/Impact-Zeile; Werkzeugpanel unten links mit Key-Chips; Luft/Jetpack unten Mitte; Fracht/Schiff unten rechts. Schwebende Erz-Labels nur im Ziel-/Mineneffekt, **nicht** im Panorama-/Fensterblick der Station (siehe Punkt 15 des Auftrags).
3. **Erz-Labels:** dunkle Pill mit Icon + Name + orangem Fortschrittsbalken, `+N`-Aufsammelzahlen, Combo `×N.NN`.
4. **Werkzeug-Freischaltkette:** Pickaxe → Sledgehammer → Drill → Laser → Plasma Cutter → Missile Swarm → gesperrte Slots; jede Stufe erst sichtbar nach Kauf der vorherigen; in der Werkstatt gekaufte als 3D-Modell, gesperrte als Cyan-Holo-Blueprint und `???` in der Liste.
5. **Werkzeugmodelle:** die sechs Referenzmodelle als detaillierte Prozedural-Modelle nachbauen (Farben: orange/anthrazit/weiß, cyan Leuchtröhren, magenta Spulen beim Plasma Cutter, grünes Visier bei Missile Swarm), inkl. Beschriftung (`NR-1`, `RD-4`, `D4-5`, `PX-9`, `SX-19`).
6. **Werkzeugeffekte:** eigener Strahl/Treffer/Partikel-/Schocktyp pro Werkzeug (Hammer = Schockring, Laser = Blitzketten + Schmelzrand, Plasma = rosa Strahl + glühender Krater, Raketen = Mehrfachziele + Salve).
7. **Werkzeug-Tanks:** je Werkzeug ein eigenes Tank-Upgrade (Laser-Tank, Bohrer-Tank, Hammer-Tank, Plasma-Tank, Raketen-Tank, Spitzhacken-Tank), das die Aufnahmekapazität pro Schicht/Sammelvorgang erhöht; Anzeige als `x/y`.
8. **Scanner-Upgrade:** `MINERAL SCANNER` mit klaren Stufen als Anzahl (`0/6`), +10 % Radius pro Stufe, sichtbarer Effekt im Scanner-Radar.
9. **Weitere Upgrades:** Searchlight, Tether, Boots, Air Tanks, Jetpack (Anzug) sowie Cargo Hold, Compactor, Landing Navigator (Lander) und Refining/Buyers (Terminal) als Anzahl-Upgrades; nur sinnvolle, balancierte Werte mit steigenden Preisen.
10. **Anzug-Upgrade-Anzeige:** überall Anzahl `x/y` statt „Stufe N“.
11. **Geschütz-Freischaltkette im Engineering:** 6 Slots, Waffenkarten mit Icon/Preis/Besitzbadge/Haken, gesperrte Karten `???`, Info-Popup mit Statbalken, Slots per `OPEN · Preis`; Waffen erst nach Kauf des Vorgängers sichtbar.
12. **Geschütz-Drohnen:** gekaufte Schiffsgeschütze als schwebende Quadcopter-Drohnen über dem Asteroiden mit Leuchtsalven und eigenen Farben (TURRET, AUTOCANNON, SEISMIC CANNON, RAILGUN, MASS DRIVER, ROCKETS, LASER BEAM, ORBITAL STRIKE, COLLAPSAR) statt einfacher Punkt-Abwehr.
13. **Collapsar & Orbital Strike:** einmalige Spezialeffekte (schwarzes Loch mit violettem Wirbel; goldene Lichtlanzen mit Schockring).
14. **Erz-Texturen:** prozedurale Canvas-Texturen (Farbe, Roughness, Metalness, Emissive) für Star Gold (Nuggets + goldene Ader), Space Ice (blaue Platten + weißes Netz), Meteoric Iron (rostbraune Korrosion + Silberglanz), Space Crystal (violette Kristallsäulen), Plasmite (dunkle Schlacke + glühende rote Risse), dazu eigene Bruchstück-Materialien und Icons.
15. **Erde als 3D-Planet:** die vorhandenen 3D-Planetenmodelle (Orrery/Planeten-Display) für die Erde im Himmel und im Stationsfenster verwenden; Ringplanet im Hintergrund entfernen.
16. **Fensterblicke:** aus Station und Schiff sieht man durch die Fenster den Asteroiden (und die Erde) statt der eigenen Station/des eigenen Schiffs; Kameraposition/Shader so setzen, dass Eigen-Geometrie ausgeblendet bzw. nicht zwischen Kamera und Aussicht gerendert wird.
17. **Panorama-Modus:** im Panorama-/Fensterblick die schwebenden Erz-Prozentanzeigen (`Sternengold 12 %`, `Kobaltblau 15 %`) und ähnliche UI-Labels ausblenden; HUD bleibt ruhig.
18. **Raumstation/Raumplan:** Hangar mit Lander auf Markierungsplattform (Mitte), Werkstatt mit Werkzeugwand, Engineering-Holo-Terminal frei begehbar von allen Seiten, Anzug-Shop mit Holo-Blueprint, Handelsterminal, Quartier, Aufenthaltsraum/Küche, Bad, Beobachtungskuppel, Ore-Raum – verbunden über kurze Wege, mit klaren Schildern und Türen.
19. **Lander verkleinern:** Lander-Maßstab reduzieren, damit Platz für das freie Holoterminal bleibt; alte Terminal-Version entfernen.
20. **Bodenmarkierungen:** unnötige Markierungen am Raumschiffboden entfernen; nur wenige klare Orientierungslinien (Landeplattform-Ring, Weg zur Tür) behalten.
21. **3D-Objekte neu gestalten:** Werkzeuge, Anzug, Lander, Schiff, Möbel, Terminals, Kisten und Deko detaillierter und konsistenter modellieren; weniger flache Vektor-/Canvas-Grafiken, verbleibende Grafiken (Icons, Schilder, Displays) sauber und einheitlich zeichnen.
22. **Stationslicht:** helle weiße Deckenleisten + Spots, cremeweiße Paneele mit orangem Band, dunkle Sockel, graue Bodenplatten; warme Akzente, klare Schatten, sparsamer Bloom.
23. **Custom-Modus:** Startbildschirm mit eigenem Modus: Deadline (Tage oder „ohne Deadline“), Zielgröße in m³ und Schwierigkeitsgrad frei einstellbar; eigene Speicherung und HUD-Anpassung (ohne Deadline keine Impact-Zeile).
24. **Schiffsinventar:** Schiffstreffer landen in einem getrennten Inventar; Anzeige `SHIP x/y`; das Schiffsinventar beeinflusst das Anzug-Inventar nicht; im Handelsterminal erscheint es als großer Posten mit eigenem Verkaufsknopf, normaler Stein ist dort teuer.
25. **Schiffbau-Terminal:** freistehendes Holoterminal mit 360°-Zugang, 3D-Schiffshologramm, Slot-Markern, Waffenkarten, Stat-Popup; das alte Terminal vollständig entfernen.
26. **Anzug-Shop:** neben dem Verkauf eine Holo-Blueprint-Säule mit 3D-Anzug, der Charakterfarbe und kosmetische Upgrades zeigt.
27. **Gesteinsblöcke entfernen:** lose Boulders/Deko-Steine von der Asteroidenoberfläche nehmen; Krater, Dünen und Erzfelder bleiben.
28. **Hover-Distanz:** Station/Schiff auf etwa doppelte Distanz zur Asteroidenoberfläche bringen (ca. doppelter Höhen-/Abstandswert gegenüber vorher) und Kamera/Scanlinien daran anpassen.
29. **Typografie und Buttons:** Buttons nennen Aktion + Preis (`KAUFEN · 1.250 ¢`, `VERKAUFEN · 9.361 ¢`), Listen mit Tastenzeile, Zustände (gewählt, im Besitz, gesperrt, zu teuer) klar unterscheiden.
30. **Assets/Lizenzen:** neue Modelle/Texturen prozedural im Code erzeugen oder nur mit CC0/CC BY/OFL-Material ergänzen; Credits in `CREDITS.md`/README pflegen; keine 404-Requests, kein Mixed Content.

## Unsicherheiten / nicht sicher ablesbar

- Genaue Werte einzelner Stats (Damage, Radius, Rate, Reach) wechseln je nach Upgrade-Stufe; die oben genannten Zahlen sind Beispiele aus den Frames, keine vollständigen Tabellen.
- Ob die Schiffsgeschütze im fertigen Spiel als Drohnen („CHARGES“/„DRONES“) oder als hüllenmontierte Türme erscheinen, ist nicht eindeutig: Die Engineering-Karten zeigen Quadcopter-Drohnen, die Orbit-Szenen zeigen sowohl Drohnen als auch das Schiff mit Ziellinien. Vermutung: gekaufte Waffen sind Drohnen, die das Schiff aussetzt.
- Die genaue Belegung der Reiter `CHARGES` und `DRONES` in der Werkstatt (Sprengladungen vs. Schiffswaffen) ist nur teilweise sichtbar; vermutlich sind `DRONES` die Schiffsgeschütze und `CHARGES` Verbrauchsgüter.
- Einige Kleintexte (News-Ticker, Plakate, Aufkleber) sind in den Videos nur teilweise lesbar; sie sind als Stil-/Deko-Referenz beschrieben.
- Preise unterscheiden sich zwischen Trailer und Screenshots (z. B. Laser 14.400 / 42.000 ¢), weil es unterschiedliche Spielstände sind. Für unser Spiel werden eigene, balancierte Preise gesetzt.
- Die genaue Funktion des `HOP`-Upgrades (gesperrt) und des `COMPACTOR` ist aus den Frames nicht ablesbar; Vermutung: Hop = Sprungkraft des Landers, Compactor = bessere Presse/Preis für verkauftes Material.


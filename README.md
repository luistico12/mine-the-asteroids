# Mine the Asteroids

3D-Browser-Spiel (Three.js + Vite): Raumstation MTA-01, mit dem Rover ins Abbaufeld fahren, den Boden abbauen und Erzadern ausheben, Erz an die Handelsrakete verkaufen und im Versorgungsterminal upgraden.

**Spielen:** https://luistico12.github.io/mine-the-asteroids/

Läuft im Desktop-Browser mit Tastatur und Maus.

## Steuerung

- `WASD` – Laufen
- `Leertaste` – Springen (in der Luft halten: Jetpack)
- `Shift` – Sprint
- Linke Maustaste – Boden abbauen (Gestein und Erzadern)
- `E` – Benutzen (Terminal, Handelsrakete) / Rover ein- und aussteigen
- `W` / `S`, `A` / `D` – im Rover Gas, Bremse, Rückwärts, Lenken
- `Leertaste` – im Rover bremsen
- `1` / `2` – Werkzeug wechseln
- `F` – Lampe
- `Esc` – Pause

Im Rover füllen sich Sauerstoff und Jetpack-Treibstoff wieder auf. Ist die Luft draußen leer, verlierst du die Hälfte der Fracht und wachst in der Station wieder auf.

## Entwicklung

```bash
npm install
npm run dev      # http://localhost:3003
npm run build    # Produktion in dist/
```

Der Build nutzt relative Pfade (`base: './'`) und läuft auf GitHub Pages unter `/mine-the-asteroids/`.

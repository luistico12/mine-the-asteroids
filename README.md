# Mine the Asteroids

3D-Browser-Spiel (Three.js + Vite): Raumstation MTA-01, Asteroiden abbauen, Erz an die Handelsrakete verkaufen und im Versorgungsterminal upgraden.

**Spielen:** https://luistico12.github.io/mine-the-asteroids/

Läuft im Desktop-Browser mit Tastatur und Maus.

## Steuerung

- `WASD` – Laufen
- `Leertaste` – Springen (in der Luft halten: Jetpack)
- `Shift` – Sprint
- Linke Maustaste – Laser / Bergbau
- `E` – Benutzen (Tür, Terminal, Handelsrakete)
- `1` / `2` – Werkzeug wechseln
- `F` – Lampe
- `Esc` – Pause

Ist die Luft im All leer, verlierst du die Hälfte der Fracht und wachst in der Station wieder auf.

## Entwicklung

```bash
npm install
npm run dev      # http://localhost:3003
npm run build    # Produktion in dist/
```

Der Build nutzt relative Pfade (`base: './'`) und läuft auf GitHub Pages unter `/mine-the-asteroids/`.

# Signalfall Yard

Lane tower-defense mini-game. Defend a cosmic rail terminus from void hitchhikers.

## Run locally

```bash
cd signalfall-yard
python3 -m http.server 8765 --bind 127.0.0.1
```

Open [http://127.0.0.1:8765](http://127.0.0.1:8765).

Or open `index.html` directly in a modern browser.

## How to play

1. Click **Open the yard**.
2. Select a unit from the bottom rack (costs Sparks).
3. Click/tap an empty grid cell to place it.
4. **Dynamo Coil** generates Sparks; **Signal Lamp** / **Cascade Relay** shoot; **Buffer Bumper** blocks.
5. Stop enemies before they reach the left terminus. Survive the spawn list to win.

## Files

- `index.html` — shell + screens
- `style.css` — atmosphere + responsive layout
- `game.js` — grid, units, waves, win/lose

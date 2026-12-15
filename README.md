# Chess Trainer

A personal chess trainer built from my own chess.com games.

**Live app:** https://adoptedasian.github.io/chess_trainer/

## What it does so far

- Pulls in all your games from chess.com's free public API (just type your username, no sign-in).
- Shows your record and a first breakdown of the openings you play.
- Lets you replay any game move by move (arrow keys work too).
- **Engine review**: Stockfish runs in your browser and grades every move
  (best, good, inaccuracy ?!, mistake ?, blunder ??), shows the better move
  with a green arrow, and splits your errors into opening, middlegame and endgame.
- **Openings report**: for each opening you play, your score after move 10,
  opening errors per game, and the move where you most often go wrong first.

Reviews are saved in your browser, so each game is only analyzed once.

Coming next: training against a coach.

## Credits

Engine: [Stockfish](https://stockfishchess.org/) 19 via
[stockfish.js](https://github.com/nmrugg/stockfish.js) (lite, single-threaded build),
GPLv3. The engine files and their license are in `public/engine/`.

## Run it locally

```bash
npm install
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173).

## Deploying

Every push to `main` builds the app and publishes it to GitHub Pages
(see `.github/workflows/deploy.yml`).

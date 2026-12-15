# Chess Trainer

A personal chess trainer built from my own chess.com games.

**Live app:** https://adoptedasian.github.io/chess_trainer/

## What it does so far

- Pulls in all your games from chess.com's free public API (just type your username, no sign-in).
- Shows your record and a first breakdown of the openings you play.
- Lets you replay any game move by move (arrow keys work too).

Coming next: engine game review with Stockfish, then training against a coach.

## Run it locally

```bash
npm install
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173).

## Deploying

Every push to `main` builds the app and publishes it to GitHub Pages
(see `.github/workflows/deploy.yml`).

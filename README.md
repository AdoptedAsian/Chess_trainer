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

- **Play the coach**: a full game against Stockfish at about your level
  (Easier, ~1300, ~1500 or ~1800), starting from the normal position or from
  one of your own openings, just before the move where you went wrong. The
  coach stops you before a mistake or blunder, explains why it's bad (the reply
  that punishes it, what you'd lose, and the line you can play out on the
  board), and lets you take it back. You can also take back any move, and
  hints show the piece to move first, then the move. The game in progress is
  saved, so switching tabs or reloading doesn't lose it.
- **Learn**: guided opening lessons (London System as White, Queen's Gambit
  Declined and 1...e5 as Black) that step through each line with a note on why
  each move is played, list the key ideas, and end with a quiz.
- **Repertoire**: drill your opening lines move by move with spaced repetition.
  Lines come from lessons you add, and automatically from your reviewed games:
  each early slip becomes a line that replays your game to that point and asks
  you to find the better move.
- **Drills**: every mistake and blunder from your reviewed games becomes a
  "find a better move" puzzle. Missed drills come back right away; solved ones
  come back after 1, 3, 7, 14 and 30 days.

Reviews and drill progress are saved in your browser.

## Credits

Opening names and theory: the [Lichess opening list](https://github.com/lichess-org/chess-openings)
(CC0). `scripts/build-openings.mts` turns `data/openings/*.tsv` into
`public/openings.json`. `scripts/check-lessons.mts` checks that every lesson
move is legal and, with `--engine`, that none of the learner's moves lose
material by Stockfish's judgment.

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

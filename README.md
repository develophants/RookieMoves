# Rookie Moves

A free, open-source web app that teaches chess openings to beginners (players rated around 1000). You learn an opening one short line at a time, with a reason for every move, then drill it until you can play it from memory.

This is an early prototype. It has one opening, the Italian Game, with five lines.

## How it works

- **Learn** walks through a line and explains each move. Phrases in the explanation share a color with the arrow they describe on the board.
- **Drill** asks you to play the line yourself, at three levels:
  - Easy shows the move and its reason.
  - Medium gives a hint when you ask.
  - Hard gives no help.
- When you play a move the lesson does not teach, the app tells you whether it is a mistake or a reasonable move. Lesson authors can write that feedback for the moves they expect. For any other move, Stockfish decides.
- Each line has a mastery score. Only a clean run on Hard reaches 100%. A line comes up for a refresh after a while, and the wait grows with each clean run.

Progress is saved in your browser. Sign-in, to keep progress across devices, is not built yet.

## Running it

You need a recent Node.js (this was built on Node 26).

```sh
npm install
npm run dev
```

Other commands:

| Command         | What it does                                                           |
| --------------- | ---------------------------------------------------------------------- |
| `npm test`      | Runs the unit tests (including lesson validation) and the browser test |
| `npm run check` | Type-checks the project                                                |
| `npm run lint`  | Checks formatting and lint rules                                       |
| `npm run build` | Builds for production (Vercel)                                         |

On Windows, `npm run build` needs permission to create symlinks: turn on Developer Mode in Windows settings, or use an elevated terminal. Builds on Vercel are not affected, and the dev server and tests do not need it.

The first `npm test` may ask you to run `npx playwright install chromium`.

## Adding or editing lessons

Lessons are JSON files in [src/lib/lessons/data](src/lib/lessons/data), one per opening. The format is documented in [src/lib/lessons/types.ts](src/lib/lessons/types.ts). To add an opening, add its file and list it in [src/lib/lessons/index.ts](src/lib/lessons/index.ts). Lesson text and everything else the app shows is written in American English (center, defense, color).

`npm test` checks every lesson: all moves must be legal, every move you play needs a hint, arrows must start on a real piece, and each colored phrase must have a matching arrow or marked square. It does not check that the chess advice is good, so lessons still need a human review.

## Where things are

| Path                  | What it holds                                    |
| --------------------- | ------------------------------------------------ |
| `src/lib/lessons`     | Lesson format, lesson files and their validation |
| `src/lib/progress`    | Scoring rules and the browser progress store     |
| `src/lib/board`       | The board component (chessground) and its theme  |
| `src/lib/engine`      | The Stockfish web worker wrapper                 |
| `src/routes/openings` | The opening overview and the lesson screen       |

## Built with

SvelteKit, Tailwind CSS, [chessground](https://github.com/lichess-org/chessground), [chess.js](https://github.com/jhlywa/chess.js) and [Stockfish.js](https://github.com/nmrugg/stockfish.js).

## License

GPL-3.0-or-later. See [LICENSE](LICENSE). chessground and Stockfish are GPL-licensed, so this project is too.

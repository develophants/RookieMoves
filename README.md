# Rookie Moves

A free, open-source web app that teaches chess openings to beginners (players rated around 1000). You learn an opening one short line at a time, with a reason for every move, then drill it until you can play it from memory.

This is an early prototype, and you can try it at [rookiemoves.app](https://rookiemoves.app). It has five openings so far, and more are on the way:

- the **Italian Game**, which you play as White, with eleven lines
- the **Open Game**, which you play as Black: meeting 1.e4 with 1…e5, with twelve lines
- the **London System**, which you play as White: 1.d4 and Bf4, with twelve lines
- the **Sicilian Defense**, which you meet as White with 2.c3 after 1.e4 c5, with eleven lines
- the **Scandinavian Defense**, which you meet as White after 1.e4 d5, with eleven lines

The plan for the rest is in [docs/plan.md](docs/plan.md).

## How it works

- **Learn** takes you through a line one move at a time. On your moves it gives you the idea and lets you find the move, then explains it. Phrases in the explanation share a color with the arrow they describe on the board. Now and then it asks a quick question that you answer by tapping a square.
- **Drill** asks you to play the line yourself, at three levels:
  - Easy gives you the idea behind each move.
  - Medium gives it when you ask.
  - Hard gives no help.
- **The quiz** opens once you have learned every line of an opening. The opponent picks a line at random, you are not told which, and there are no hints. Passing it once is not the end. It takes three passes to master the opening, the wait before the next try grows with each pass, and a mastered opening has to be renewed from time to time, because what you recall again after a gap is what lasts.
- **Quiz prep** is the same thing as a study session: hints are free and nothing is scored.
- When you play a move the lesson does not teach, the app tells you whether it is a mistake or a reasonable move. Lesson authors can write that feedback for the moves they expect. For any other move, Stockfish decides.
- Each line has a score. Only a clean run on Hard, or a clean quiz scenario, reaches 100, and a line at 100 is called solid. A line comes up for a refresh after a while, and the wait grows with each clean run. "Mastered" is kept for a whole opening, after three quiz passes.

Progress is kept in your browser for now. That is a stand-in: once sign-in is built, progress will be saved only for people who sign in.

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

`npm test` checks every lesson: all moves must be legal, every move you play needs a hint (the idea behind the move, without naming it), arrows must start on a real piece and point along a line that piece moves on, each colored phrase must have a matching arrow or marked square, and two lines may only split on the opponent's move. It does not check that the chess advice is good.

The engine does some of that. `node scripts/check-lessons.mjs` asks Stockfish about every move you play in every lesson, and `node scripts/check-lessons.mjs open-game` checks one opening. It reports a problem when:

- the lesson's move is more than about a third of a pawn worse than the engine's choice. If the engine's choice is listed as an alternative, that is reported as an exception instead, to be explained in the review
- the lesson's move loses 0.8 of a pawn or more, whatever is listed
- a move listed as a mistake loses less than 0.8 of a pawn
- a move listed as an alternative loses 0.8 of a pawn or more

What people actually play is the other half. `node scripts/lichess-explorer.mjs open-game` asks the Lichess opening explorer how often each move of a lesson is played, by players of about the level this app is for. It also lists the common moves of the opponent that no line answers. It needs a Lichess token: copy [.env.example](.env.example) to `.env` and fill it in. Only this script calls Lichess. The app never does.

Both scripts also take the path of a lesson file that is not in the app yet. So do the lesson tests, with `LESSON_DRAFTS=path/to/draft.json npx vitest --run src/lib/lessons`.

A claim in the text, such as "the queen takes on f7 and it is checkmate", has to be checked by hand. `node scripts/check-lessons.mjs --moves "1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6"` prints the engine's best lines from a position. The engine cannot tell whether a line is worth teaching or whether a child will follow the explanation, so lessons still need a human review.

## Where things are

| Path                  | What it holds                                    |
| --------------------- | ------------------------------------------------ |
| `src/lib/lessons`     | Lesson format, lesson files and their validation |
| `src/lib/progress`    | Scoring rules and the browser progress store     |
| `src/lib/board`       | The board component (chessground) and its theme  |
| `src/lib/engine`      | The Stockfish web worker wrapper                 |
| `src/routes/openings` | The opening overview and the lesson screen       |
| `scripts`             | The engine check for lessons, and build helpers  |
| `e2e`                 | The browser tests                                |

## Built with

SvelteKit, Tailwind CSS, [chessground](https://github.com/lichess-org/chessground), [chess.js](https://github.com/jhlywa/chess.js) and [Stockfish.js](https://github.com/nmrugg/stockfish.js).

## License

GPL-3.0-or-later. See [LICENSE](LICENSE). chessground and Stockfish are GPL-licensed, so this project is too.

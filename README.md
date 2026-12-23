<div align="center">

# Rookie Moves

**Learn chess openings by understanding them.**

A free, open-source opening trainer for beginners rated around 1000.<br>
Every move comes with its reason, and you practice until you can play it from memory.

[![Try it at rookiemoves.app](https://img.shields.io/badge/try_it-rookiemoves.app-1f6f5c?style=for-the-badge)](https://rookiemoves.app)

[![CI](https://github.com/develophants/RookieMoves/actions/workflows/ci.yml/badge.svg)](https://github.com/develophants/RookieMoves/actions/workflows/ci.yml)
[![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPL--3.0--or--later-blue)](LICENSE)
[![Built with SvelteKit](https://img.shields.io/badge/built_with-SvelteKit-ff3e00?logo=svelte&logoColor=white)](https://svelte.dev/docs/kit)

<img src="docs/images/learn.png" alt="A lesson in the Italian Game. White has just played 3. Bc4, and a quick check asks what the bishop is aiming at." width="860">

</div>

## Contents

- [Why Rookie Moves](#why-rookie-moves)
- [How it works](#how-it-works)
- [Openings](#openings)
- [Screenshots](#screenshots)
- [Where it stands](#where-it-stands)
- [Running it locally](#running-it-locally)
- [Writing lessons](#writing-lessons)
- [Project layout](#project-layout)
- [Contributing](#contributing)
- [License](#license)

## Why Rookie Moves

Most opening courses are written for players who already know why the moves work. Beginners end up memorizing sequences they don't understand, and lose the thread the first time the opponent plays something different.

Rookie Moves is built the other way around:

- 🧠 **The idea first.** Before each of your moves you get the idea behind it, and you find the move yourself. Then the lesson explains it, with arrows on the board in the same color as the words that describe them.
- 🎯 **Lines a beginner will actually meet.** Each opening is split into short lines, one for each reply the opponent is likely to try, including the traps that catch players at this level.
- 🔁 **Practice that sticks.** Drills get harder in three steps, and the final quiz has to be passed on three different days, with a longer wait after each pass.
- 🤖 **An engine checks your moves.** Play a move the lesson doesn't teach, and Stockfish tells you whether it's a mistake or a reasonable alternative.
- 🆓 **Free, with no account.** No ads and no sign-up. The code is open under the GPL.

## How it works

```mermaid
flowchart LR
    L["📖 <b>Learn</b><br>find each move<br>from its idea"] --> E["🟢 <b>Easy</b><br>idea shown<br>up to 40"]
    E --> M["🟡 <b>Medium</b><br>idea on request<br>up to 70"]
    M --> H["🔴 <b>Hard</b><br>no help<br>up to 100"]
    H -->|every line learned| Q["🏆 <b>Quiz</b><br>random lines<br>no hints"]
    E -.->|any drilled line| P["📝 <b>Quiz prep</b><br>hints, no score"]
    P -.-> Q
    Q -->|three passes,<br>on three days| MA["⭐ <b>Mastered</b>"]
    MA -->|renew when it opens again| Q
```

| Step          | What you do                                                                                                                                                                                                                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Learn**     | Walk through a line one move at a time. On your moves you get the idea and find the move, then read why it works. Now and then a quick check asks you to tap the square a piece is aiming at.                                                                                                |
| **Drill**     | Play the line yourself. **Easy** shows the idea, **Medium** gives it when you ask, and **Hard** gives no help. All three are open from the start, and their best scores are 40, 70 and 100.                                                                                                  |
| **Quiz**      | Opens once you have learned every line of an opening. The opponent picks lines at random, doesn't say which, and gives no hints.                                                                                                                                                             |
| **Quiz prep** | A practice quiz on the lines you have drilled so far, open from your first drill: two hints for each move if you want them, wrong moves are taken back, and nothing is scored.                                                                                                               |
| **Mastery**   | Pass the quiz three times, on different days, to master the opening. After each pass the quiz closes for longer (24 hours, then 3, 7, 14, 30, 60 and 90 days), and a mastered opening has to be renewed. Once you play your first move, leaving the quiz counts as a try that wasn't a pass. |

A line with a clean run on Hard scores 100 and is called **solid**. Each line comes back for a refresh after a while, and the wait grows with every clean run, because what you recall again after a gap is what lasts.

> [!NOTE]
> Progress is saved only if you sign in, with Google. Without signing in, it lasts for the visit: it survives a reload and is gone when you close the tab. Signing in partway through a visit keeps what you have done. The [privacy page](https://rookiemoves.app/privacy) says what is kept.

## Openings

| Opening                  | You play | Lines | What it teaches                                                                                                                                                   |
| ------------------------ | -------- | :---: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Italian Game**         | White    |  11   | Quick development and a bishop aimed at f7, the weakest square near Black's king.                                                                                 |
| **London System**        | White    |  12   | 1.d4 and Bf4, pawns on e3 and c3, and a safe king, with answers for when Black copies you, attacks b2 or sets a trap.                                             |
| **Queen's Gambit**       | White    |  13   | 1.d4 and 2.c4: why the wing pawn is not a gift, how to chase a piece that takes back on d5, and the queen moves that win material.                                |
| **Sicilian Defense**     | White    |  11   | Meeting 1…c5 with 2.c3 and d4, for the same big pawn center as in the Italian Game.                                                                               |
| **Scandinavian Defense** | White    |  11   | Taking on d5 after 1…d5, then developing with attacks on Black's queen, and the traps that win her.                                                               |
| **Open Game**            | Black    |  12   | Meeting 1.e4 with 1…e5, and what to do when White attacks early: the Scholar's Mate, Ng5 and the King's Gambit.                                                   |
| **Closed Game**          | Black    |  13   | Meeting 1.d4 with 1…d5 and one setup for everything: the Queen's Gambit Declined with the Elephant Trap, and answers to the London System and other quiet setups. |

Five to ten openings are planned for launch. Still to come: the Scotch Game, answers to the French and the Caro-Kann as White, and the Caro-Kann as Black. The full list is in [the plan](docs/plan.md#6-content).

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/images/home.png" alt="Home: each opening with its line score and how many lines are left to learn."></td>
    <td width="50%"><img src="docs/images/overview.png" alt="The Italian Game's page: the lines as a map that splits on Black's replies, the line score and the locked quiz."></td>
  </tr>
  <tr>
    <td><b>Home.</b> Every opening, its line score and what is left to learn.</td>
    <td><b>An opening.</b> The lines as a map that splits wherever the opponent has a choice.</td>
  </tr>
  <tr>
    <td><img src="docs/images/drill.png" alt="A drill on Medium. The learner took the pawn on e5, and the app explains the trap with red arrows."></td>
    <td><img src="docs/images/prep.png" alt="Quiz prep. The first hint gives the idea and rings the piece to move."></td>
  </tr>
  <tr>
    <td><b>Drill.</b> Walk into a trap, and the lesson shows you what it costs.</td>
    <td><b>Quiz prep.</b> The first hint gives the idea and rings the piece. The second shows the move.</td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/phone.png" alt="A lesson in the Open Game on a phone, with the board drawn from Black's side." width="300"><br>
  <b>On a phone.</b> When you play Black, the board turns around.
</p>

## Where it stands

This is an early prototype, tried so far by a small group of first testers. It is live at **[rookiemoves.app](https://rookiemoves.app)**, and every merge to `main` deploys there.

| Milestone                         | Status               |
| --------------------------------- | -------------------- |
| 1. The learning loop              | ✅ Built, in testing |
| 2. Repository, checks and hosting | ✅ Done              |
| 3. The designed app               | 🚧 In progress       |
| 4. Accounts and saved progress    | 🚧 In testing        |
| 5. Lesson authoring scripts       | 🚧 In progress       |
| 6. Content: five to ten openings  | 🚧 In progress       |
| 7. Public launch                  | ⏳ Planned           |

The product decisions, what the testers taught us, and the details of each milestone are in [docs/plan.md](docs/plan.md).

## Running it locally

You need a recent Node.js. The project is built and tested on Node 26.

```sh
git clone https://github.com/develophants/RookieMoves.git
cd RookieMoves
npm install
npm run dev
```

Then open the address Vite prints, usually http://localhost:5173. The chess engine's files are copied into `static/engine` before the dev server starts.

No database or Google account is needed. Without `DATABASE_URL`, the dev server keeps accounts and progress in an in-memory Postgres that starts empty each time, and the account menu offers a test sign-in that makes up an account for any name. To try Google sign-in or a real database, copy [.env.example](.env.example) to `.env` and follow its notes.

| Command                          | What it does                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------- |
| `npm run dev`                    | Starts the dev server                                                           |
| `npm run check`                  | Type-checks the project                                                         |
| `npm run lint`                   | Checks formatting (Prettier) and lint rules (ESLint). `npm run format` fixes it |
| `npx vitest --run`               | Runs the unit tests, including lesson validation and the spelling check         |
| `npm run test:e2e`               | Runs the browser tests (Playwright) against a dev server it starts on port 4173 |
| `npm test`                       | Runs the unit tests, then the browser tests                                     |
| `npm run build`                  | Builds for production (Vercel), after applying database migrations              |
| `npm run db:generate`            | Writes a migration in `drizzle/` after a change to the database schema          |
| `node scripts/check-lessons.mjs` | Checks every lesson move with Stockfish                                         |

The first browser test run may ask you to run `npx playwright install chromium`.

> [!TIP]
> **On Windows,** `npm run build` needs permission to create symlinks: turn on Developer Mode, or use an elevated terminal. The dev server and the tests don't need it, and builds on Vercel are not affected.

Every pull request runs the type check, lint, unit tests, a production build, the browser tests, a secret scan and a scan of the workflow files, and gets a preview deploy.

## Writing lessons

Each opening is one JSON file in [src/lib/lessons/data](src/lib/lessons/data), in the format described in [src/lib/lessons/types.ts](src/lib/lessons/types.ts), and listed in [src/lib/lessons/index.ts](src/lib/lessons/index.ts).

An opening is a **trunk** of moves every line shares, plus **lines** that branch off it. Each move is a step. This one is 3. Bc4 in the Italian Game:

```json
{
	"san": "Bc4",
	"hint": "Develop your bishop to the square where it points at Black's kingside.",
	"why": "The bishop [aims straight at f7](aim), the weakest square near Black's king because only the king guards it. It also clears the way for you to castle.",
	"arrows": [{ "from": "c4", "to": "f7", "kind": "aim" }],
	"marks": [{ "square": "f7", "kind": "aim" }]
}
```

- **`hint`** is the idea behind the move, and never names it. Learn and Easy show it, and Medium gives it on request.
- **`why`** explains the move. A `[phrase](kind)` link colors that phrase to match the arrows and marked squares of the same kind: `move`, `aim` or `threat`.
- **`arrows`** that start on the piece that just moved become the answer to a quick check, so point them only at real targets.
- **`mistakes`** and **`alternatives`** are wrong and sound moves a beginner is likely to try, with what to say about each. Any other move goes to the engine.
- **`catalog`**, at the top of the file, is how the opening shows in the catalog: `plies`, the number of trunk moves that name it, a short `idea`, and an optional `note` such as "vs 1.e4".
- Lessons, like the rest of the app, are written in **American English**.

### Checking a lesson

Three tools look at every lesson. None of them can tell whether a line is worth teaching or whether a beginner will follow the explanation, so a person still reviews every lesson.

1. **The lesson tests** (`npx vitest --run`) fail when a move is illegal, a move you play has no hint, an arrow starts on an empty square or points where its piece can't go, a colored phrase has nothing on the board to match, or two lines split on your move instead of the opponent's. They also fail on common British spellings.
2. **The engine check**, `node scripts/check-lessons.mjs` (or `node scripts/check-lessons.mjs open-game` for one opening), asks Stockfish about every move you play. It reports a problem when:
   - the lesson's move is more than about a third of a pawn worse than the engine's choice. If the engine's choice is listed as an alternative, that is reported as an exception instead, to be explained in the review
   - the lesson's move loses 0.8 of a pawn or more, whatever is listed
   - a move listed as a mistake loses less than 0.8 of a pawn
   - a move listed as an alternative loses 0.8 of a pawn or more
3. **The explorer**, `node scripts/lichess-explorer.mjs open-game`, asks the Lichess opening explorer how often each move of a lesson is played by players around the level this app is for, and lists the opponent's common moves that no line answers. It needs a Lichess token: copy [.env.example](.env.example) to `.env` and fill it in. Only this script calls Lichess. The app never does.

Both scripts also take the path of a lesson file that is not in the app yet. So do the lesson tests, with `LESSON_DRAFTS=path/to/draft.json npx vitest --run src/lib/lessons`.

A claim in the text, such as "the queen takes on f7 and it is checkmate", has to be checked by hand. `node scripts/check-lessons.mjs --moves "1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6"` prints the engine's best lines from a position.

## Project layout

| Path               | What it holds                                                                        |
| ------------------ | ------------------------------------------------------------------------------------ |
| `src/lib/lessons`  | The lesson format, the lesson files and their validation                             |
| `src/lib/progress` | Scoring, the quiz rules, the progress log and the progress store                     |
| `src/lib/server`   | Sign-in, sessions, the database schema and the saved progress log                    |
| `src/lib/board`    | The board component (chessground) and its theme                                      |
| `src/lib/engine`   | The Stockfish web worker wrapper                                                     |
| `src/lib/ui`       | Shared components, class strings and helpers for wording                             |
| `src/routes`       | Home, and under `openings/` the catalog, the opening page, lessons, quiz and prep    |
| `src/lib/home`     | The landing page and the first-visit page that Home shows before anything is started |
| `drizzle`          | Database migrations, applied at build time                                           |
| `scripts`          | The engine check, the explorer and build helpers                                     |
| `e2e`              | The browser tests                                                                    |
| `docs/plan.md`     | Product decisions and milestones                                                     |
| `docs/design`      | Notes exchanged with the designer                                                    |
| `docs/images`      | The screenshots in this README                                                       |

## Contributing

Issues and pull requests are welcome, especially from chess players who can review the lessons.

- `main` is protected: changes go through a pull request, and every check has to pass before it merges.
- Run `npm run check`, `npm run lint`, `npx vitest --run` and `npm run test:e2e` before you open one.
- Read [docs/plan.md](docs/plan.md) before changing how the app behaves. Some product decisions are settled, and the plan says why.
- To report a security problem, use [private vulnerability reporting](https://github.com/develophants/RookieMoves/security/advisories/new), not a public issue.

## Built with

[SvelteKit](https://svelte.dev/docs/kit) and Svelte 5 · [Tailwind CSS](https://tailwindcss.com) · [chessground](https://github.com/lichess-org/chessground), the board from Lichess · [chess.js](https://github.com/jhlywa/chess.js) · [Stockfish.js](https://github.com/nmrugg/stockfish.js) · [Playwright](https://playwright.dev) and [Vitest](https://vitest.dev) · [Drizzle](https://orm.drizzle.team) and [Neon](https://neon.com) Postgres · [Arctic](https://arcticjs.dev) for Google sign-in · hosted on [Vercel](https://vercel.com)

## License

[GPL-3.0-or-later](LICENSE). chessground and Stockfish are GPL-licensed, so this project is too. You are free to use, study, change and share it, as long as what you share stays under the same license.

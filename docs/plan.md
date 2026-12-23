# Rookie Moves: implementation plan

Status: approved by the project owner on 2026-12-19, with one change (nothing is saved without signing in). Milestone 1 has been through one retest. The changes that came out of that retest are built, the designer's rounds four and five for them are built into the prototype, and both are waiting for the testers. Written after the first testers tried the prototype and the designer returned round two.

## Where we are

- The first prototype is the first commit on `main`: the Italian Game with five lines, Learn mode, Drill at Easy, Medium and Hard, engine feedback on moves the lesson does not cover, line scores, and progress kept in the browser.
- Milestone 1 is built on top of it: the new Learn and Easy, tap checks, the opening quiz, and two more lines. The testers have tried these.
- Built after that retest and not yet tried: a quiz that takes three passes on different days, and quiz prep, both with the look and wording of rounds four and five of the design.
- The design canvas has five rounds. Rounds one and two cover every screen in the original brief, plus the review session, the account menu, signed-out states and phone layouts. Round three adds find the move first, the tap check, the opening quiz and the review summary. Round four answers [the round-four note](design/round-4-note.md): the quiz over days, quiz prep, the ladder of waits, and the words "Solid" for a line and "Mastered" for an opening. Round five answers [the round-five note](design/round-5-note.md): a clean-up, the frames that were missing, and two answers.
- Round four is built into the prototype where it does not need sign-in or the review session: the quiz card and its states on the overview, the quiz and prep pages, the board states of both, the Quizzes section and quiz lines on Home, and the level picker and line-complete wording in the lesson. Round five is built the same way. What is left of both is listed under milestone 3.
- Four more lines were added after round five, which makes eleven: the Two Knights defended well (5…Na5), the copycat (2…Nf6), Black defending with 2…d6, and an early queen (2…Qf6). They are model-drafted and checked with the engine, and the testers have not seen them. A quiz still asks six lines, so it now leaves five out each time.
- A second opening is in: the Open Game, where the learner plays Black and meets 1.e4 with 1…e5. It has twelve lines, from the Scholar's Mate to the Ruy Lopez. It is the first opening played as Black, and the browser tests now cover Learn, a drill, the quiz and quiz prep from Black's side. The lines are model-drafted from knowledge, without Lichess data, and checked with the engine. The testers have not seen them.
- A third opening is in: the London System, played as White with 1.d4 and Bf4. It has twelve lines, from Black copying the bishop to the Englund Gambit trap. The first moves of each line were chosen with Lichess data, the deeper moves from knowledge, because the network blocked Lichess partway through. All of it is checked with the engine. The testers have not seen it.
- The Sicilian Defense is in, from White's side: after 1.e4 c5 the learner plays 2.c3, the Alapin, and builds the same c3-and-d4 center as in the Italian Game. It has eleven lines. Black's early replies were chosen with Lichess data, the deeper ones by the engine, because the network blocked Lichess partway through. All of it is checked with the engine. The testers have not seen it.
- The Scandinavian Defense is in, from White's side: after 1.e4 d5 the learner takes on d5 and develops with attacks on Black's queen. It has eleven lines, including the traps that win the queen. About half of Black's moves were chosen from knowledge rather than Lichess data, because the network blocked Lichess. All of it is checked with the engine. The testers have not seen it.
- The Queen's Gambit is in, from White's side: 1.d4 d5 2.c4. It has thirteen lines: two when Black takes the pawn, three when a piece guards d5, two in the Declined (one of them the Elephant Trap), three in the Slav, and one each against 2…e5, 2…Bf5 and 2…Nc6. Every line was chosen with Lichess data from players rated 1000 to 1600 and checked with the engine. The testers have not seen it.
- The French Defense is in, from White's side: after 1.e4 e6 2.d4 d5 the learner plays the Advance Variation, 3.e5, and builds the pawn chain c3, d4, e5. It has thirteen lines: seven in the Advance, including the bishop sacrifice on h7, and six for Black's other second moves, which are almost half of the games at this level. Every line was chosen with Lichess data from players rated 1000 to 1600 and checked with the engine. Two lesson moves are named exceptions: 8.b4, which keeps one plan for the whole lesson, and 3.c3 against 2…c5, which joins the Sicilian Defense lesson. The testers have not seen it.
- Two steps of the lesson authoring scripts are built. Gather is `node scripts/lichess-explorer.mjs`, which needs a Lichess token in `.env`. Check is `node scripts/check-lessons.mjs`. Both openings pass the check. It found one problem in the Italian Game, which is fixed: the wasted-move line used to end with 7. Nc3, about a pawn and a half behind 7. e5, and now ends with 7. e5.
- The checks run on GitHub for every pull request: type check, lint, unit tests, a production build, the browser tests, a secret scan and a scan of the workflow files.
- The prototype is live at [rookiemoves.app](https://rookiemoves.app). It is hosted on Vercel and built from `main`, and the browser tests pass against it. The `www` address and [rookie-moves.vercel.app](https://rookie-moves.vercel.app) reach the same site.
- Built ahead of milestone 3, at the project owner's request: sign-in and saved progress, from milestone 4.
- Milestone 3 has started with the shell and the catalog: the wordmark and favicon, the top navigation, the account menu, and the opening catalog. Home in its states and the landing page came next.
- Proposed on 2026-12-22 and not built: points and levels earned by passing quizzes, and a leaderboard. See "Points, levels and the leaderboard".
- Not built: review sessions, the draft step of the lesson authoring scripts, and every screen other than home, opening overview, lesson and quiz.

## What the prototype taught us

1. **The format works.** Both testers got through all five lines and wanted more.
2. **The arrows answer the question, so the text goes unread.** A 1000-rated tester followed the arrows through Learn and Easy without reading the explanations, then played Medium and Hard from memory of the move order. Learn shows each move already played, and Easy draws an arrow for the move, so reading is never the quickest way forward. That works against the product's main promise, which is understanding over memorization.
3. **There is no test of the whole opening.** Each line is drilled on its own, with its name on screen. Nothing checks that the learner can tell which line they are in when the opponent picks one.
4. **The copy was in British English.** Fixed. Everything the app shows is now American English.

The retest of milestone 1 added two more:

5. **Finding the move from its idea works.** The same tester liked it better, took in the reasons, and knew where to look without being told.
6. **One sitting is not enough, and the quiz is the place to ask for more.** With the idea as the prompt, Easy, Medium and Hard differ only in how much help is on screen, and all three can be finished in one sitting. The owner wants the levels left that way: repeating a line a few times while it is new is useful, and someone coming back should be able to go straight to Hard. What has to take several days is the quiz.

## The learning loop

The change is to stop showing the answer and make the idea the way to find the move. Each step of the ladder takes away one support:

| Step      | What the learner sees                                                       | Opens                                  | Scored                   |
| --------- | --------------------------------------------------------------------------- | -------------------------------------- | ------------------------ |
| Learn     | The idea as a prompt. They try the move. Then the full reason, with arrows. | Always                                 | No                       |
| Easy      | The idea as a prompt.                                                       | Always                                 | Yes, up to 40%           |
| Medium    | Nothing, with the idea on request.                                          | Always                                 | Yes, up to 70%           |
| Hard      | Nothing.                                                                    | Always                                 | Yes, up to 100%          |
| Quiz prep | Nothing, with hints on request. The opponent picks the line.                | Once a line has been drilled           | No                       |
| Quiz      | Nothing, and the opponent picks the line. Line names are hidden.            | When every line has been through Learn | Yes, counts as Hard runs |

- **Learn, on the learner's moves:** the board stops before the move and the card shows the step's idea (the text the lesson file already has as `hint`). A right move shows the full explanation with its arrows. A wrong move costs nothing: the app says it is not the one, draws the move, and the learner plays it.
- **Learn, on the opponent's moves:** unchanged. The move is played and explained as "what it is trying".
- **Easy:** no arrow for the move. The arrow appears only after a wrong try.
- **Tap checks:** in Learn, after some moves, the app asks one question that is answered on the board, such as "Tap what your bishop is aiming at." It comes after the move is played and before the explanation, so the arrows cannot answer it. The questions are generated from the arrows a lesson already has, so they need no extra writing, and an author can write one by hand. They are a two-second beat, with two per line and a third for a learner who is new to the opening.
- **No timers or forced waits inside a lesson.** They slow a fast reader down and teach nothing.

### Coming back on other days

- Easy, Medium and Hard are all open from the start, and a line can reach 100% in one sitting. Someone returning to a line they know can go straight to Hard.
- The quiz is what asks for other days: it has to be passed on three of them, and after that it has to be kept up. The learner decides how much to drill single lines in between.
- Considered and dropped: opening each level the day after the one below it was cleared. It was built and removed on the same day, before the testers saw it. It made the first day end in "opens tomorrow" on every line, and it took away the choice of how to practice.

### What the research says

These findings come from studies of facts and school material, not chess, and this summary was put together from abstracts and reviews, not from reading each paper in full.

- **Recalling beats rereading.** Having to produce an answer strengthens memory more than seeing it again (Roediger and Karpicke, 2006). This is why Learn asks for the move before explaining it.
- **Extra repetition in the same sitting fades.** Going over material again after getting it right helps for a short while, and the gain drops sharply over the following weeks (Rohrer and colleagues, 2005). So playing Easy, Medium and Hard back to back is a fine way to get a line down, and it is not what makes it last.
- **Getting it right again on later days is what lasts.** Relearning in later sessions beats the same number of correct answers in a single session by a wide margin a month on (Rawson and Dunlosky's work on successive relearning). The best gap between sessions grows with how long the memory has to last (Cepeda and colleagues, 2008).
- **Mixing topics teaches telling them apart.** Practice that shuffles problem types does better than practice in blocks when the test needs the learner to pick the right method (Rohrer and Taylor, 2007). The quiz and quiz prep mix the lines for this reason.

What that means here: the levels can share a day, the quiz carries the returns, and the wait after each pass grows on a ladder of 1, 3, 7, 14, 30, 60 and 90 days. That is the growing gap the research describes, and it is the shape the owner proposed: a long time on top after several passes, and always a renewal to come back for.

Sources: [Rohrer and colleagues (2005), overlearning](https://digitalcommons.usf.edu/psy_facpub/1772/); [Cepeda and colleagues (2008), spacing](https://pubmed.ncbi.nlm.nih.gov/19076480/); [Rawson and Dunlosky, review of successive relearning](https://journals.sagepub.com/doi/full/10.1177/09637214221100484); [a guide to successive relearning](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf). Roediger and Karpicke (2006) is "Test-enhanced learning" in Psychological Science; Rohrer and Taylor (2007) is "The shuffling of mathematics problems improves learning" in Instructional Science.

### The opening quiz

- One quiz per opening, opened from the opening overview. It unlocks when every line in the opening has been through Learn. How much to drill before trying it is up to the learner.
- A quiz is a run of scenarios. In each one the opponent picks a line at random. The line's name, its summary and the list of what is coming are hidden.
- The first scenario starts from move 1. Later ones start where the lines split, with the opponent's choice played on the board.
- No hints. A wrong move shows the lesson move, counts as a miss, and play goes on.
- Every line in the opening comes up once. For openings with more than six lines, a quiz takes six, favoring lines that are weak or due for a refresh.
- Each scenario counts as a Hard run of its line, so the quiz feeds the same line score and review schedule.
- **Passing once is not the end.** A quiz is passed when every scenario is clean, and three passes master the opening.
- **Each pass makes the next wait longer.** After a pass the quiz closes: for 24 hours after the first, then 3, 7, 14, 30, 60 and 90 days, where it stays. A wait is counted from the moment of the pass, so it ends at the same minute in every time zone. Decided by the project owner on 2026-12-22. Until then waits were counted in calendar days of the device's time zone, and passes made then keep that rule. The overview shows "Passed 1 of 3" and when the next try opens, with the time on the day before and the day itself. Three passes take at least four days.
- **A try counts from its first move.** The quiz is meant to be serious, and everything else is study. Once the first move is played, leaving the quiz, starting it again, reloading or closing the tab counts as a try that was not passed. The try is saved at its first move and again after each scenario, so this holds even when the tab is closed. A scenario left partway does not count for its line, as a drill left partway does not. Decided by the project owner on 2026-12-22.
- **The quiz needs the engine.** The engine judges moves the lessons do not cover, so the quiz does not start until it has loaded, and says so when it cannot. If the engine stops during a try that could still be a pass, the try is canceled and counts neither way. A try that already had a miss stays a try that was not passed: the miss came before the engine failed, and otherwise a stalled engine would be a way to erase a failed try. A move the working engine cannot judge in time is taken back without a miss, as in a drill. Decided by the project owner on 2026-12-22. Quiz prep does not need the engine.
- **Mastery has to be renewed, less often each time.** A mastered opening stands until the quiz opens again: a week after the third pass, then two weeks, a month, two months, and every three months from then on. Passing renews it. It never becomes permanent.
- **A miss costs nothing, for now.** A quiz with a miss takes no passes away and can be taken again at once. This is meant to change: see decision 9.
- While the quiz is closed, quiz prep and the single lines are open.
- Each scenario is a Hard run, so a pass refreshes those lines too. The lines' own refresh schedule uses the same ladder, so a line does not ask for a refresh while the quiz that covers it is still closed.

### Quiz prep

- A study session with the quiz's shape: the opponent picks lines at random and their names are hidden.
- It asks only lines the learner has drilled: a finished run on Easy, Medium or Hard, clean or not, or a quiz scenario. Decided by the project owner on 2026-12-20, so that a learner can take a quick practice quiz on what they have learned so far.
- Every move has a hint on request, the idea first and then the move. The reason is shown after each right move, and the line is named as soon as its scenario ends.
- Nothing is scored. It counts as a day of practice for the streak and changes no line's score.
- It opens with the first finished drill, long before the quiz, grows with each line drilled, and never closes. It is a check on the lines so far, the warm-up before a try at the quiz, and what there is to do while the quiz is closed after a pass.

### Scoring

Keep the prototype's rules in [src/lib/progress/scoring.ts](../src/lib/progress/scoring.ts): a run's score is its accuracy times the level's cap (40, 70, 100), a line's score is its best level result, and a line comes due after 1, 3, 7, 14, 30, 60 then 90 days of clean runs. The last two steps were added with the quiz's growing waits, so the two schedules agree. These make "100% means every line clean on Hard" true. The design mockups show numbers that break the rule (92% on Medium with a hint) and need correcting.

The opening's ring is the average of its lines, so it can reach 100% before the quiz has been passed three times. Round four keeps the two apart by name. The ring is the "line score", and a line at 100 is "Solid". "Mastered" is said only of an opening, after three quiz passes, and is shown with the pass pips and the rook, never with the ring.

### Points, levels and the leaderboard (proposed)

Status: the direction is the project owner's, from 2026-12-22. The numbers are a first proposal, and nothing is built. Until the owner approves them, the quiz rules above stand. The designer's brief is [the round-six note](design/round-6-note.md).

**Decided by the owner:**

- Passing quizzes earns points, points set a level, and points fade over time, so a place has to be kept up.
- There is one leaderboard, for everyone.
- A try that is not passed costs points. This is the first price in decision 9.
- Levels replace "Mastered" or sit beside it. The designer is asked which.
- The app encourages a username that is not a real name. More rules for usernames are on the roadmap below.

**Proposed rules.** The waits stay, but as what a pass is worth, not as a lock. A lock stops cramming by closing the door. These rules leave the door open and pay nothing extra for cramming.

1. **The quiz is always open** once every line is learned. It no longer closes after a pass.
2. **Each opening builds up 100 points a day,** counted in hours from the last pass. A pass collects what has built up. Ten passes in a day collect the same 100 as one pass, so taking the quiz often is allowed and earns nothing extra.
3. **The build-up stops at a limit, and a pass at the limit raises it.** The limits are the waits times 100: 100 points (24 hours), then 300 (3 days), 700 (7 days) and 1,400 (14 days), where it stays. The owner set the top limit at 14 days on 2026-12-22, so keeping a place takes a quiz every two weeks for each opening, and the 30-day, 60-day and 90-day waits drop out. A pass that collects a full limit moves the opening to the next one. A learner who comes back every two weeks earns as much as one who comes back daily, with far fewer quizzes. An opening left past its limit earns nothing for the extra days. The first pass of an opening collects 100.
4. **A try that is not passed costs 100 points** and moves the opening down one limit. Leaving a try after its first move counts, as now. A try canceled because the engine stopped costs nothing.
5. **Points fade by 2% a day,** all the time. Someone who stops has half their points after five weeks.
6. **The total over all openings sets the level** and the place on the board.
7. **Signed out, there are no points.** Nothing is saved, so there is nothing to rank.

What these numbers do, for one opening, simulated day by day:

| The learner                                | Day 30 | Settled: average | Settled: low to high | Quizzes in a year |
| ------------------------------------------ | ------ | ---------------- | -------------------- | ----------------- |
| Passes every day                           | 2,273  | 5,000            | 5,000                | 365               |
| Passes on weekends only                    | 1,505  | 5,000            | 4,700 to 5,300       | 52                |
| Passes whenever the limit is reached       | 1,975  | 5,000            | 4,400 to 5,700       | 26                |
| Tries at the limit, and misses one in four | 1,265  | 3,900            | 3,200 to 4,800       | 35                |
| Tries every day, and misses one in four    | 1,204  | 2,500            | 2,400 to 2,600       | 365               |

So an opening kept up averages 5,000 points however often its quiz is taken, a new learner gets most of the way there in three months, and a learner who knows more openings is ahead of one who takes the same quiz more often. Misses cost the daily player more, because each try risks 100 points to collect 100. A learner who stops on day 60 with 3,200 points has 1,750 on day 90 and almost none after a year.

**The swing.** The averages are equal, but the points are not steady. A learner who collects 1,400 points every two weeks is at 5,700 just after the pass and has faded to 4,400 just before the next one, while the daily player sits at 5,000. On the board the two trade places every two weeks. This is why the top limit is 14 days and not 30: at 30 days the swing was 3,700 to 6,600.

**Levels,** as a first guess, named for the pieces. Points fade, so a level can be lost.

| Level  | Points | Roughly                                   |
| ------ | ------ | ----------------------------------------- |
| Pawn   | 0      | Signed in                                 |
| Knight | 1,000  | Two weeks of passes on one opening        |
| Bishop | 3,000  | Two months on one opening, or two started |
| Rook   | 7,500  | Two openings kept up                      |
| Queen  | 12,000 | Three openings kept up                    |
| King   | 20,000 | Five openings kept up                     |

**Numbers the owner has not confirmed:** the cost of a try that is not passed, the 2% a day, and the levels.

**What changes if this is approved:** the quiz stops closing after a pass, "Passed 1 of 3" and the wait wording give way to the points an opening holds and what a pass would collect now, and a miss stops being free. Passes already on record earn points by the same rules, worked out from the log.

**Roadmap, in order.** Nothing here has a date.

1. The designer's round six.
2. The points rules in the scoring code, worked out from the progress log like every other score, with tests.
3. Points and levels in the app: Home, the opening overview, and the quiz's intro and results.
4. **Tries the server can check.** Today the browser reports its own results, so anyone could send a pass they did not earn. That is harmless while progress is private, and it is not on a public board. Before the board opens, the server picks a try's scenarios, the browser sends the moves played, and the server checks them against the lessons and works out the points itself. This stops made-up results. It does not stop someone looking the moves up, because the lessons are public.
5. **Usernames.** Only a learner who has chosen a username is on the board, and the Google name is never shown there. The username field says not to use a real name. Rules still to write: what a username may contain, a block on offensive ones, and how one is reported and changed. A switch on the account page takes a learner off the board.
6. The leaderboard page.
7. The privacy page says what the board shows. The owner reviews it, with the younger testers in mind.

## Milestones

Each milestone ends in something that can be tried. Nothing in a later milestone starts until the one before it is accepted.

### 1. Learning loop, in the prototype

This goes first because it changes the core of the product and is the cheapest thing to be wrong about. It is built with the prototype's current look.

- Learn with the idea prompt, and Easy without the move arrow.
- The opening quiz, including its locked, ready and passed states on the overview.
- Tap checks, generated from arrows and marks, with an optional `ask` field on a step for a hand-written question.
- Two lines the testers have not seen, so the retest is fair: the passive 3…d6 setup and the 2…f6 line, both of which the design's overview already shows. They are model-drafted like the first five.
- Tests: unit tests for quiz selection and tap-check generation; the browser test extended to a Learn pass and a short quiz.

Added after the first retest:

- Three passes of the quiz to master an opening, a longer wait after each pass, and a renewal each time the wait runs out.
- Quiz prep.
- Tests: unit tests for the pass count and the quiz's states; browser tests for a quiz pass and a full prep session.

Added from round four of the design:

- The quiz card on the overview in all its states, with quiz prep under it in blue and marked "Not scored".
- The quiz and prep pages (locked, intro, closed, results, mastered, renewal) with the three pass pips and the ladder of waits. Waits of up to a week are given in days and longer ones as a date.
- In the quiz, a wrong move shows the lesson move as a miss and the scenario goes on. In prep, the reason is shown after each right move and the line is named when its scenario ends.
- A Quizzes section on Home for quizzes that are open or due for renewal, and a line about the quiz on each opening's card.
- A line that has been through Learn and not drilled reads "Learned", not "New".
- Tests: unit tests for the wording of waits and dates; browser tests for a quiz miss, the wait after a second pass, and mastery and its renewal.

Added from round five of the design:

- Quiz prep gives two hints. The first shows the idea and rings the piece to move. The second shows the move and keeps the reason back until it is played.
- A wrong move in prep is taken back without a verdict, and the learner tries again. After a right move, Previous looks back over the moves so far and changes nothing.
- The quiz intro for a first try and for a renewal, the closed page for a mastered opening, and the ladder on a try that was not a pass. Quiz prep is offered after every pass, the third included.
- Finishing Learn on the last line still to learn says that the quiz is open, and offers the quiz, quiz prep and the drill.
- Line complete offers the next level only after a clean run. After any other run it offers the same level again and says what a clean run leads to.
- "line score" under the percent on each of Home's cards, and "Learned, not drilled yet. Easy is the next step." on the overview.
- Tests: browser tests for both hints, a wrong move and Previous in prep, the first-try and renewal intros, and the screen that opens the quiz.

**Done when** the testers have used it across at least a week, and we know: whether "passed 1 of 3, opens tomorrow" brings them back or puts them off, whether quiz prep gets used, and whether three passes feels earned or like a chore. The first retest answered the earlier questions: the prompt gets read, and a wrong try in Learn is fine. The loop is adjusted before anything else is built on it.

### 2. Repository, checks and preview deploys

- A GitHub repository, with the checks running on every pull request: type check, lint, unit tests including lesson validation, a production build, and the browser tests. **Done:** the repository is public, `main` changes only through a pull request with the checks green, and [the workflow](../.github/workflows/ci.yml) also scans every commit for secrets and scans itself for unsafe patterns. The browser tests still run against the dev server.
- A Vercel project with preview deploys, and rookiemoves.app pointed at it. The `.app` domain only works over HTTPS, which Vercel provides. **Done:** the project deploys `main` to production and gives each pull request a preview, and the domain serves the site over HTTPS.
- A spelling check in lesson validation that fails on common British spellings. **Done:** [the check](../src/lib/lessons/spelling.spec.ts) covers the lessons, the app, the tests and the docs, and says what to write instead. It is a list of common British spellings, not a dictionary.

**Done when** a push produces a preview link and a green check run.

**Needs from the owner:** nothing more. The Vercel project and the DNS records are in place.

### 3. The designed app

Build the screens from the canvas, replacing the prototype's stand-ins. The colors and fonts are already in the prototype.

- **Shell:** wordmark and favicon, top navigation, account menu.
- **Screens:** landing, home in its three states (signed in, signed out, first visit), opening catalog, opening overview with nested lines, line complete as a full screen.
- **Lesson screen:** desktop, phone and short phone, with every state on the canvas, plus the phone bottom sheet for mode and level.
- **Review session:** lines that are due, across openings, in the same session shell the quiz uses, with the end-of-session summary from round three.
- **Lesson format additions the designs need:** a dashed "what if" arrow style, a short confirmation line for a correct move, a headline for line complete, a parent line for nesting, and catalog details for each opening (tagline, main idea, thumbnail position).

**Done when** every screen matches the canvas at 1440 and 390 pixels wide, checked by screenshot, and the browser test plays a lesson at phone size.

**Left over from rounds four and five**, to build here or in milestone 4: the phone-only details of the lesson and quiz (the icon back arrow and the square Previous button), line complete as a full screen on a phone, "Refresh 2 lines" on the closed quiz page (it needs the review session, so the page links to one line that is due for now), the "Next: {line}" button and the streak row on line complete, the quiz on the landing page, and the signed-out states of the quiz and of prep.

**Built** (2026-12-21): the wordmark and favicon; the top navigation, whose links take a row of their own on a phone; the account menu, signed in and signed out; and the catalog at `/openings`, with a board for each opening, the White and Black toggle, and "In repertoire" on openings already started. An opening's file can say how the catalog shows it (`catalog`: the moves that name it, a short idea and a note). The menu has "Your account" and "Privacy" where the canvas has "About Rookie Moves", since there is no about page yet, and a test sign-in beside Google's in development and previews.

**Built** (2026-12-21): Home in its states. Signed out with nothing started, Home is the landing page. Signed in with nothing started, it offers three first openings, the three steps and an empty repertoire. Once something is started, the top card is the first of these: a quiz passed today while signed out ("Sign in to keep this pass"), lines due for a refresh, the line practiced last that is not solid yet ("now on Medium"), the next new line, or "Nothing is due today". Beside it are the streak with the last seven days, or "This visit" signed out, and a new line to learn, or quiz prep after a signed-out pass. Then come the Quizzes section and the repertoire. Signed out, a notice that can be put away for the visit says nothing is saved, and the repertoire is "Started this visit". Departures from the canvas: "Start review" opens the weakest due line, since the review session is not built; the landing page keeps the app's header, whose account menu offers sign-in; "Add an opening" shows signed in too; and on a phone the cards stack in the desktop order, where the canvas has its own compact phone layout and a bottom tab bar.

**Back to the designer:** nothing is waiting. Round five answered every item in [the round-five note](design/round-5-note.md).

### 4. Accounts and saved progress

Signing in is only for keeping history and progress. Every screen works signed out.

- **Stack:** the same as ScreenTimeBank. Neon Postgres through `pg` and Drizzle, with migrations run at build time. Google sign-in with `arctic`, a random session token stored only as a hash, and a 90-day sliding session.
- **Copy the pattern, not the product:** ScreenTimeBank's families, member roles, invitations, parent PIN and push code stay behind. Each file that comes across is reviewed first, because this repository is public and GPL.
- **Tables:** `users` (Google id, email, name), `sessions`, and `events`: the progress log, one row per line taken through Learn, finished drill or quiz scenario, finished quiz, or quiz prep session, with its opening, line, level, per-move results and time. One table for the log, rather than one for runs and one for learned lines, keeps merging and ordering in one place.
- **Progress is a log of runs.** Scores, quiz passes, due dates and the streak are worked out from the log with the scoring functions that already exist, on the client and the server alike. That gives history for free and makes merging simple.
- **Signed out:** nothing is saved. Progress lasts for the visit: it is held in the tab's session storage, so it survives a reload and the trip to Google and back, and it is gone when the tab closes. The app says so plainly. A signed-out visitor has no streak and nothing ever comes due for review.
- **Signing in during a visit:** the runs from that visit are uploaded to the account, matched by a run id made in the browser so nothing is counted twice. Signing in after a lesson keeps that lesson.
- **Until this milestone,** the prototype kept progress in the browser's local storage as a stand-in, so that testing could span days. It is still read, so the first testers keep their progress: it moves into the account at their first sign-in, and is then removed from the browser.
- **Tests:** an in-memory Postgres (PGlite) with the real migrations, as ScreenTimeBank does, and a test sign-in that works only in development and previews.

**Done when** a tester can sign in on a phone and a laptop and see the same progress on both, a signed-out visit's progress survives signing in, and a signed-out visit leaves nothing behind once the tab is closed.

**Built** (2026-12-20): Google sign-in, sessions and sign-out; the progress log in Neon, with migrations run at build time and a branch of the database for each preview; signed-out progress in the tab only; the upload on sign-in; a test sign-in for development and previews; an account page that can delete the account and all its progress; a username the learner chooses, unique ignoring case, shown in place of the Google name; "Start over", which deletes the progress and keeps the account; and [the privacy page](../src/routes/privacy/+page.svelte). The designed account menu replaced the plain Sign in button with milestone 3.

**Not built yet:** the signed-out states of the quiz and of prep, listed under milestone 3.

**Needs from the owner:** the Google OAuth client, the Neon project and the secrets in Vercel are in place. The privacy page needs the owner's review before the Google consent screen leaves Testing mode, and so does whether anything more applies to the accounts of the younger testers.

### 5. Lesson authoring scripts

The app never calls Lichess. These scripts run on the author's machine and produce a lesson file for review.

1. **Gather:** query the Lichess opening explorer, with a personal token, for what low-rated players actually play from each position, and keep the frequencies. This step is built as `scripts/lichess-explorer.mjs`. For a lesson it gives the share of games in which each move is played, the share of games that get to each line, and the common moves of the opponent that no line answers.
2. **Draft:** have a model write the lines, reasons, ideas, expected mistakes and alternatives in the lesson format, in American English.
3. **Check:** run Stockfish on every position. The lesson move must not be a blunder, every "mistake" must really be worse, and every "alternative" must be close to the lesson move. This step is built as `scripts/check-lessons.mjs`. At depth 18, the lesson move has to be within 0.35 of a pawn of the engine's choice, or have the engine's choice listed as an alternative and lose less than 0.8. A mistake has to lose at least 0.8, and an alternative less than that.
4. **Validate:** the existing lesson tests.
5. **Review:** a person reads the result against a short checklist. The scripts write a report of anything the engine or the data disagrees with.

**Done when** the Italian Game has been regenerated through the scripts and compared with the hand-drafted version.

**Found out by using it:** the explorer answers only requests that carry a token, and a token with no permissions is enough. It asks for a pause after a few dozen requests in a row, so the script makes one request a second, waits a minute when asked, and keeps every answer on disk. The rating groups start at 0, 1000, 1200, 1400, 1600, 1800, 2000, 2200 and 2500.

**Not yet confirmed:** the explorer's terms, which still need a manual read. Lichess ratings run higher than Chess.com's, so "1000-rated" has to be mapped to the right groups. The script uses Lichess 1000 to 1599 unless told otherwise, and that mapping is a guess for the owner to confirm.

### 6. Content

- The Italian Game, reviewed by the engine and, if one can be found, a stronger player.
- Then the openings the first testers actually play, one for White and two for Black, before filling out the catalog's eight.
- Decided on 2026-12-20: five to ten openings at launch, one pull request each. The owner chose these, after the Italian Game. As White: the London System (built), the Scotch Game and the Queen's Gambit (built), and what to play after 1.e4 against the Sicilian, the Scandinavian, the French (built) and the Caro-Kann. As Black: 1…e5 against 1.e4 (built, as the Open Game), a defense to 1.d4, and the Caro-Kann. That is eleven with the Italian Game, so the last one may be dropped.
- A contributor guide for lessons, once the format has stopped changing.

### 7. Public launch

- rookiemoves.app serving production, with the privacy page and a link to the source in the footer, which the GPL requires. **Done:** the domain, and the link to the source on every page.
- The README rewritten for visitors and contributors.

## Decisions

Decisions 1 to 5 were confirmed by the project owner on 2026-12-19. Decisions 6 to 8 came out of the retest the same day: the owner set the direction, and the numbers (three passes, and the lengths of the waits) are the prototype's proposal until the testers have tried them. Decision 9 is the owner's direction from 2026-12-20. One of its rules was decided on 2026-12-22, that leaving a try partway counts as not passing it, and the rest have not been worked out. Decisions 10 and 11 are the owner's, from 2026-12-22. So is the direction in decision 12, whose numbers are still a proposal.

| #   | Decision                             | Answer                                                                                                                                                                                                                                                                                                                                                                            |
| --- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Learn and Easy stop showing the move | Yes, as described in the learning loop, and tested in milestone 1 before anything else is built on it                                                                                                                                                                                                                                                                             |
| 2   | Shape of the opening quiz            | Unlocks after every line is learned; random lines, no hints, names hidden; counts as Hard runs                                                                                                                                                                                                                                                                                    |
| 3   | Progress when signed out             | Not saved. It lasts for the visit only; signing in is the only way to keep it                                                                                                                                                                                                                                                                                                     |
| 4   | Scoring caps                         | Keep Easy 40, Medium 70, Hard 100                                                                                                                                                                                                                                                                                                                                                 |
| 5   | Settings the designer added          | Leave "Board and pieces" and "Sound" out of the first version                                                                                                                                                                                                                                                                                                                     |
| 6   | The three levels                     | Keep Easy, Medium and Hard, all open from the start. A line can be finished in one sitting, and a returning learner can go straight to Hard                                                                                                                                                                                                                                       |
| 7   | Mastering the quiz                   | One pass is not the end, and this is the only place that asks for several days. Three passes master the opening. Each pass closes the quiz for longer (24 hours, then 3, 7, 14, 30, 60 and 90 days, counted from the pass), and mastery has to be renewed each time it opens again, never for good                                                                                |
| 8   | Quiz prep                            | A study session like the quiz, with hints and with nothing scored. Open from the first drill, on the lines drilled so far (2026-12-20)                                                                                                                                                                                                                                            |
| 9   | Not passing the quiz                 | Free for now: a try with a miss costs nothing and can be repeated at once. Later it will cost something. The quiz is meant to be closed-book, with no help, where passing or not passing both count toward progress, and with no retries. Decided so far: leaving a try after its first move counts as not passing it (2026-12-22). The other rules are to be planned             |
| 10  | The quiz is serious                  | Everything else is study and forgiving. A try counts from its first move, and leaving it, starting again or closing the tab counts as not passing it                                                                                                                                                                                                                              |
| 11  | The quiz and the engine              | No quiz without the engine. A try the engine stops during counts neither way, unless it already had a miss. A move the working engine cannot judge is taken back without a miss                                                                                                                                                                                                   |
| 12  | Points, levels and a leaderboard     | Quiz passes earn points that fade, points set a level, and one leaderboard ranks everyone. A try that is not passed costs points. Levels replace "Mastered" or sit beside it, which the designer is asked. Usernames should not be real names. The rules and numbers are proposed under "Points, levels and the leaderboard", and until they are approved decisions 7 and 9 stand |

## Not in the first version

Playing full games, paid tiers, native apps, languages other than English, board themes and sound, and any call to Lichess while the app is running.

Leaderboards were on this list until 2026-12-22. See decision 12.

## Risks

- **Lesson quality.** The chess advice is model-drafted and nobody strong has reviewed it. The engine check catches bad moves, not bad explanations.
- **The loop change may not land.** It is based on watching one young player. Milestone 1 exists to find out before more is built.
- **The waits are guesses.** Mastering an opening takes at least four days, and after that the quiz is closed for weeks at a time, with quiz prep and the single lines to do in between. The numbers are the usual spaced-practice ladder, not something tested here. The next retest has to show how they feel.
- **A pass is too easy to get.** A quiz with a miss shows the right move and can be retaken at once, with the answers fresh. Decision 9 is the answer, once its rules are planned: what not passing costs, how long before the next try, and whether the lesson move is still shown after a miss.
- **Young users.** The first testers include a child. Before a public launch, check what applies to collecting a child's Google account details, and store as little as possible. A public leaderboard adds to this: it shows a child's username and activity to strangers, so it needs the username rules and the switch that takes a learner off the board.
- **Points can pull against learning.** A board rewards whatever earns points. The proposed rules pay nothing extra for taking a quiz often, so that spaced practice stays the best way up, and the retest has to show whether it feels that way to a child.
- **A public board invites cheating.** The lessons are public, so the moves can be looked up during a quiz, and no check on the server can stop that. The board is for fun among beginners, and the app should not promise more.
- **A signed-out learner cannot master an opening.** Signed-out progress is gone when the tab closes, and the second pass is a day away at the earliest. That is a fair reason to sign in, but the quiz has to say so at the first pass, or it promises a tomorrow that will not come. It is in the round-four note.
- **Color alone.** The design's green and blue had nearly the same lightness, and the arrows were faint on dark squares. Round three of the design answers both, with solid, double and dashed lines and a white edge on arrows and rings. The build has to carry that over.
- **Dashed arrows.** It is not confirmed that the board library can draw them. They may need a custom overlay.

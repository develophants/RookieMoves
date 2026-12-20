# Round five: leftovers from round four

Status: the designer's round five answers every item in this note, and it is built into the prototype where it does not need sign-in or a screen from milestone 3. Nothing is waiting on the designer.

Round four is approved as the base, and it is built into the prototype: the quiz card and its states, the quiz and prep pages, the pass pips, the ladder, the Quizzes section on Home, and "Solid" and "Line score". Everything not mentioned here stays as it is.

There are no new features in this round. It is a clean-up in three parts: things on the canvas that disagree with each other, frames that are missing, and two questions.

One thing to know and not to draw yet: the rules for a quiz that is not passed will get stricter later, and the instant retry will go. Leave "Try again" and "Start the quiz again" as they are for now.

## Things that disagree

1. **The overview can only show the locked quiz card.** On `Overview` and `OverviewPhone` the `quiz` option still lists round three's states (locked, ready, passed, retake). The card no longer has the last three, so only locked can be shown. Give both boards the round-four states.
2. **First-visit Home, desktop.** Step one reads "Walk through a short line. Every move comes with its reason." Learn no longer walks anyone through. The phone has the right text: "Find each move from its idea, then see the reason." The three steps also differ: Learn, Drill, Refresh on desktop and Learn, Drill, Quiz on phone. Pick one set.
3. **"Mastered, a long wait shown as a date" on `QuizStates`.** Two things:
   - The card's body is a note to the reader, not card copy: "A wait longer than a week is shown as a date. In its last week it counts down in days again."
   - Its date does not fit the other boards. The card says "Mastered · stands until Feb 3" and "Renewed twice". The renewal results say "It now stands for 14 days, until Jan 9". A second renewal cannot come before Jan 9 and stands for 30 days, so the earliest date is Feb 8.
4. **Countdowns.** `Main` says "No red badges, no countdowns, no leaderboards" and the `QuizStates` caption says "Nothing counts down", while the card in item 3 says the last week "counts down in days again". The build gives a wait of up to a week in days ("opens in 3 days", "stands for 5 more days") and a longer one as a date, and nothing ticks. If that is right, reword the note and the caption so they agree with it.
5. **Home, signed in, Quizzes section.** It reads "Opens today · try for pass 2 of 3" with "You passed it once, on Thursday." The wait after a first pass is one day, so that quiz opened on Friday, and the streak row on the same board looks like a Sunday. Either the pass was yesterday, or the label is "Open" and not "Opens today". The build says "Opens today" only on the day the quiz opens.
6. **A bare "97%" beside "Mastered".** The repertoire cards on Home show "97%" next to "Mastered · time to renew". The number is the line score. Without a label, beside that word, it reads as 97% mastered.
7. **"Today's review counted" on line complete.** It appears after a Medium drill, which is not a review.
8. **Two Knights has two lengths.** The review summary says "one of six moves". The quiz results show "58 → 80" after one miss, which is a five-move line.
9. **One green button in quiz prep.** "Next: Black replies" is pine green (`#1E6B57`) and every other prep button is blue. Say whether that is meant.
10. **The `R4LessonDesktop` caption says "dashed cards".** Only the session panel and the hint button are dashed.

## Frames that are missing

Each of these at desktop and phone size, unless it names one.

11. **A line that is learned but not drilled.** A line can be taken through Learn and left there. It has no score yet, it is no longer new, and it counts toward opening the quiz. The canvas has New, Fresh, Refresh and Solid, and none of them fits. The build shows a "Learned" pill and an empty ring that reads 0. Draw this state, on the overview and wherever else a line's state appears.
12. **Home: a closed quiz and a standing mastery.** Home shows a quiz that is open and one that is due for renewal. It has no example of a quiz that is closed after a pass, or of a mastery that is standing. The build writes one line on the opening's card: "Quiz passed 1 of 3 · opens tomorrow" and "Mastered · stands for 5 more days".
13. **Signed-out Home after a pass.** The desktop board shows no quiz status after a signed-out pass, and the phone board shows none at all.
14. **The closed quiz page and the intro, in their other states.** The closed page is drawn only for passed 1 of 3, and the intro only for pass 2. Add the closed page for a mastered opening, and the intro for a first try and for a renewal.
15. **The ladder on the other results.** It is missing from the not-passed and the signed-out results. Say whether that is meant.
16. **Quiz prep after a hint, and after a wrong move.** There is no frame for the idea being shown, for the move being shown after it, or for a wrong move.
17. **Signed out, with a scenario in play.** There is no signed-out frame for a quiz or prep scenario. On the short phone lesson the words "not signed in" are hidden and only the icon is left.
18. **"Line score" on the phone overview.** The phone board has the ring and no visible label.
19. **Line complete when it opens the quiz.** Finishing Learn on the last line is what opens the quiz. Line complete never mentions the quiz, even then.
20. **Landing.** It does not mention the quiz.

## Questions

21. **"Previous" after a right move in quiz prep.** It is on `R4LessonDesktop` and `R4LessonPhone` and is not built yet. Say what it does: we assume it steps back to look at the last position and changes nothing.
22. **The third-pass results offer no quiz prep.** They offer "Start another opening". The quiz is then closed for a week, and quiz prep is what there is to do while it is closed. Say whether prep is left out on purpose.

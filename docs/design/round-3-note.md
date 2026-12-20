# Round three: changes to the Rookie Moves designs

Status: the designer's round three answers items 1 to 18. Items 19 to 22 were added after that round was drawn, so nothing has been designed for them. They are carried forward, with what a review of round three found, in [the round-four note](round-4-note.md). Send that note, not this one.

Round two is approved as the base. Everything not mentioned here stays as it is.

## Why this round

We watched a 1000-rated young player use a working prototype. He followed the arrows, pressed Next, and did not read the explanations. After that, the harder levels were memory of the move order. The designs still let the arrow answer the question: Learn shows each move already played, and Easy says "Follow the pine arrow". This round changes that, adds a quiz for each opening, and fixes some inconsistencies.

We then built items 1 to 4 into the prototype and watched him again. Finding the move from its idea worked: he read the idea and knew where to look without being told. What it showed next is that passing a quiz once, in one sitting, does not prove an opening has stuck. So the quiz now has to be passed three times, with a longer wait after each pass, and there is a study mode to prepare for it. Items 19 to 22, at the end, cover that. They were added after the rest of this note was written.

## New: find the move first

1. **Learn, on the learner's own moves.** The board stops before the move. The card shows the idea as a prompt, for example "Bring out a piece that attacks something", and not the move. The learner tries it on the board.
   - Right: the move is confirmed and the full reason appears, with its arrows and linked phrases as designed.
   - Wrong: no penalty, and not the mistake voice. Say it is not the one, draw the move arrow so they can play it, then show the reason.
   - Design the prompt, the right answer, and the "not that one, here it is" state, on desktop and phone.
   - The opponent's moves in Learn stay as designed.
2. **Easy level.** No arrow for the move. Easy shows the idea prompt up front, and the arrow appears only after a wrong try. Remove "Follow the pine arrow" and "Drag the knight from f3 to d4". The ladder is now: Easy shows the idea, Medium gives the idea on request, Hard gives nothing. Update the level menu and the visual direction board to match.
3. **Tap check.** In Learn, after some moves, the app asks one question that is answered by tapping a square, for example "Tap what your bishop is aiming at." It comes after the move is played and before the explanation, so no arrows are on the board yet. The explanation then appears with its arrows and confirms the answer. It should feel like a two-second beat, not a test. Design the question, a right answer, and a wrong answer that shows the square. It can follow the opponent's move too ("Tap what Black's bishop is aiming at").

## New: the opening quiz

4. Each opening has a quiz, opened from the opening overview. It replaces "Drill the whole opening".
   - It unlocks once every line in the opening has been learned. Show the locked state and what is left to learn.
   - A quiz is several scenarios in a row. Each time, the opponent picks a line at random. Line names and the list of what is coming are hidden. There are no hints. A wrong move shows the lesson move, counts as a miss, and play goes on.
   - Screens: an intro (what is about to happen and how many scenarios), a scenario in progress (progress across the quiz, and the moment the opponent's choice lands, such as "Black chose 3…Nd4"), and results (each scenario with its line name now revealed, mastery changes, retake, back to the opening).
   - On the overview, show the quiz in each of the states listed in item 20.
   - Reuse the review session layout where it fits.
5. **Review session.** Add an end-of-session summary. Review lists the lines that are coming, so remove "the opponent may choose any branch" there. That now belongs to the quiz.

## Fixes

6. **American English everywhere.** color, practice, center, memorize, "Two Knights Defense", "right away" for "straight away", "Continue" for "Carry on", "right the first time".
7. **Signed-out states.** Nothing is saved without signing in. Signed-out progress lasts for the visit and is gone when the tab closes, so the current wording ("progress isn't being saved") is right. Three things follow from it:
   - Say what that means, for example "Not signed in. This visit's progress will be gone when you close the tab."
   - Signing in during a visit keeps what was done in it, so line complete can offer "Sign in to keep this result."
   - Signed-out Home can only show progress from the current visit, so someone who comes back signed out sees the first-visit Home. Signed out there is no streak and nothing is ever due for review: add a signed-out version of the lesson header, which currently always shows a streak.
8. **Scores.** A run's score is capped by its level: Easy 40, Medium 70, Hard 100. Hints and misses lower it. Only a clean run on Hard reaches 100. Correct the examples that break this: line complete shows Medium with one hint at 92%, and review shows 41% to 100% beside a hint button.
9. **Generic mistake wording.** The engine knows only that the position got clearly worse, not why. Replace "This loses material" with something that is always true, such as "This makes your position clearly worse", and keep the best reply shown on the board.
10. **Hint ring.** The ring is on the target square but its caption says it "marks the key piece". Ring the piece to move.
11. **Arrow limit.** The rule says at most two arrows per move, and the mistake state has three. Change the rule for mistake states or cut an arrow.
12. **Smaller mismatches.**
    - Home shows the Two Knights line as both due for a refresh and a "New line".
    - The overview says "5 of 7 lines learned" while six lines have scores.
    - The lesson kicker says "line 3 of 7" on the fifth line listed.
    - The overview describes the 3…h6 line as "castle and push d4". The lesson plays 4.d4 at once.
13. **Account menu.** Remove "Board and pieces" and "Sound". They are not in the first version.

## Accessibility

14. Pine and Idea blue have nearly the same lightness, so green and blue phrases and arrows differ by color alone. Make them distinguishable without color: a real lightness difference, a second cue such as underline or arrow style, or both.
15. Arrows are low contrast on dark squares, coral most of all, and the amber hint ring nearly disappears on a dark square. Add an outline or adjust the colors.
16. No text below 12 pixels, and board coordinates that are readable on a phone.

## Phone

17. Home and the opening overview on phone are the desktop layouts squeezed to 390 pixels. Give them real phone layouts, including Home when signed out and on a first visit.
18. Design the new screens above at phone size, and check the Learn prompt and the tap check on the short phone.

## New: the quiz takes several days

What is repeated in one sitting is forgotten by the weekend, and what is recalled again on later days lasts. So mastering an opening now takes at least five days, and the app says "come back tomorrow", or "in a week", after each pass. That message should feel like a reward for today's work and a reason to return, never like a wall. Wherever the quiz is closed, show what else can be done now.

19. **Levels stay open.** An earlier draft of this note said Easy, Medium and Hard would open a day apart. That is withdrawn. All three are open from the start, as in round two, and a line can be finished in one sitting. Nothing about the levels is locked, and there is no "Medium opens tomorrow" state to design. Only the quiz is spread over days.
20. **The quiz takes three passes, and mastery has to be renewed.** This adds to item 4. A pass is every scenario clean, and three passes master the opening. After each pass the quiz closes, for longer each time: 1 day after the first pass, then 3, 7, 14, 30, 60 and 90 days, where it stays. A mastered opening stands until the quiz opens again, and passing it then renews the mastery for longer. It never becomes permanent: someone who has passed many times still comes back every three months. A quiz with a miss costs nothing and can be taken again at once. Design these states on the overview's quiz card, the quiz page and the results screen:
    - Locked, with the lines still to learn.
    - Open, with no passes yet.
    - Closed after a pass: "Passed 1 of 3 · opens tomorrow" and "Passed 2 of 3 · opens in 3 days".
    - Open again, showing the passes so far.
    - Mastered and closed: "Mastered · stands for 7 more days". The waits get long, so decide when a count of days should become a date.
    - Time to renew: mastered before, and the quiz is open again. Keep it a suggestion, like Refresh on a line.
    - Results after a pass: which pass it was, and when the next try opens.
    - Results after the third pass: the opening is mastered. This is the biggest moment in the app.
    - Results after a renewal: mastery renewed, and how long it stands this time.
    - Somewhere to see the whole ladder, so the growing waits read as progress: the more often it has been passed, the longer it lasts.
21. **Quiz prep.** A study version of the quiz. It has the same mixed scenarios and hidden line names. The differences: every move has a hint on request (the idea first, then the move), the reason is shown after each right move, the line is named as soon as its scenario ends, and nothing is scored. It opens together with the quiz. It never closes. It is the warm-up before a try at the quiz, and what there is to do while the quiz is closed after a pass. Design:
    - Its place on the overview beside the quiz, locked and open.
    - The intro, a scenario with the hint button, the card between scenarios with the line's name, and the end summary. The summary lists each line as clean, hints used or missed, and shows no scores.
    - It must look different enough from the real quiz that nobody thinks it counts.
22. **Two kinds of "mastered".** A line reads "Mastered" after one clean run on Hard, which can happen in the first sitting. The opening is mastered only after three quiz passes, which take at least five days. Decide how the overview and Home show the lines' scores and the quiz's standing together, so that the word means one thing. One option is to keep "Mastered" for the opening and give a line at 100% a different label.

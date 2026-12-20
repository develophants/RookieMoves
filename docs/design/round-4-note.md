# Round four: the quiz takes several days

Status: the designer's round four answers this note, and it is built into the prototype. What a review of round four found is in [the round-five note](round-5-note.md), which round five has answered.

Round three is approved as the base. Find the move first, the tap check, the opening quiz, the review summary, the signed-out states, the phone layouts and the fixes are all in, and everything not mentioned here stays as it is.

## Why this round

We built round three's Learn and quiz into the prototype and watched the same young player again. Finding the move from its idea worked: he read the idea and knew where to look without being told.

What it showed next is that passing a quiz once, in one sitting, does not prove an opening has stuck. What is repeated in one sitting is forgotten by the weekend, and what is recalled again on later days lasts. So the quiz changes in three ways:

- It has to be passed three times, with a longer wait after each pass.
- Mastery of an opening does not last for good. It has to be renewed, less often each time.
- There is a study version of the quiz, called quiz prep, for warming up and for the days when the quiz is closed.

Only the quiz is spread over days. Easy, Medium and Hard stay open from the start, as round three has them, and a line can still be finished in one sitting.

"Come back tomorrow" should feel like a reward for today's work and a reason to return, never like a wall. Wherever the quiz is closed, show what else can be done now. The visual direction says "no countdowns", and that still holds: the wait is a calm fact such as "opens tomorrow" or a date, not a timer running down.

## What changes in round three's quiz

1. **A pass is every scenario clean.** Round three says five clean out of six passes. Its results example, "passed · 5 of 6 clean", is now a quiz that was not passed.
2. **A quiz with a miss costs nothing.** It can be taken again at once. This results screen is new: what was missed, "Try again", and quiz prep as the other choice.
3. **Three passes master the opening.** One pass is no longer the end.
4. **After each pass the quiz closes, for longer each time.** The waits are 1 day after the first pass, then 3, 7, 14, 30, 60 and 90 days, where it stays. A mastered opening stands until the quiz opens again, and passing it then renews the mastery for longer. Someone who has passed many times still comes back every three months.
5. **No retake after a pass.** Remove "Retake" from the passed card, "Retake the quiz" from the results, and the line "A retake picks six lines again". After a pass the choices are quiz prep and back to the opening. The quiz no longer opens because lines have faded. It opens when the wait is over.
6. **Unchanged:** six scenarios, hidden line names, no hints, and a wrong move shows the lesson move and counts as a miss. Each scenario still counts as a Hard run of its line, so the line scores in the results ("41 → 100") stay.

## Quiz states to design

Each of these at desktop and phone size.

7. **The quiz card on the opening overview.** These replace the four states in round three.
   - Locked, with the lines still to learn. This is as designed.
   - Open, with no passes yet. It should say that mastering takes three passes.
   - Closed after a pass: "Passed 1 of 3 · opens tomorrow" and "Passed 2 of 3 · opens in 3 days". Quiz prep is the thing to do meanwhile.
   - Open again, showing the passes so far.
   - Mastered and closed: "Mastered · stands for 7 more days". The waits get long, so decide when a count of days should become a date.
   - Time to renew: mastered before, and the quiz is open again. Keep it a suggestion, like Refresh on a line.
8. **The quiz intro.** Say which pass this try is for, and that after a pass the quiz closes until a later day.
9. **The quiz page while it is closed.** Someone can arrive there from a link. Show when it opens, and offer quiz prep.
10. **A scenario in progress.** The header shows the streak. Decide whether it should also show which pass the try is for.
11. **Results.**
    - Not passed, as in item 2.
    - Passed: which pass it was, and when the next try opens.
    - The third pass: the opening is mastered. This is the biggest moment in the app.
    - A renewal: mastery renewed, and how long it stands this time.
12. **The whole ladder.** Somewhere to see every step, so the growing waits read as progress: the more often the quiz has been passed, the longer the mastery lasts.
13. **Home.** Home shows lines that are due and nothing about quizzes. Add the quiz's standing: a quiz that opens today, and a mastery that is due for renewal.
14. **Signed out.** Signed-out progress is gone when the tab closes, so a signed-out pass can never be followed by a second one. This is the strongest reason in the app to sign in. Design the signed-out quiz card and results after a pass, along the lines of "Sign in to keep this pass. The next try opens tomorrow, and without signing in this one will be gone."

## New: quiz prep

15. A study version of the quiz, with the same mixed scenarios and hidden line names. The differences:
    - Every move has a hint on request: the idea first, then the move.
    - The reason is shown after each right move.
    - The line is named as soon as its scenario ends.
    - Nothing is scored. It still counts as a day for the streak.
    - It opens together with the quiz and never closes.
16. Design:
    - Its place on the overview beside the quiz, locked and open.
    - The intro.
    - A scenario with the hint button.
    - The card between scenarios, with the line's name.
    - The end summary. It lists each line as clean, hints used or missed, and shows no scores.
17. It must look different enough from the real quiz that nobody thinks it counts.

## One meaning for "mastered"

18. Round three uses the word three ways:
    - A line's pill reads "Mastered" at 100, and the level menu says a clean run on Hard "masters the line". That can happen in the first sitting.
    - The opening's ring is "Opening mastery 63%", the average of its lines.
    - The quiz results say "Opening mastery went from 68% to 94%".

    The opening is now mastered only after three quiz passes, which take at least five days. Decide how the overview and Home show the lines' scores and the quiz's standing together, so that the word means one thing. One option is to keep "Mastered" for the opening and give a line at 100 a different label, and to call the ring something other than mastery.

## Smaller things from round three

19. **Tap check.** Remove "Skip". A wrong tap costs nothing and shows the square, so there is nothing to skip, and the learner we watched would press it every time. Also add a frame for the check after an opponent's move, which is only described in a caption.
20. **Lesson on phone, signed out.** The desktop header has "Not signed in · this visit only". The phone lesson has no signed-out state.
21. **Line complete on phone.** There is no phone frame for it.
22. **Wording that differs between desktop and phone.** Pick one of each:
    - "Not that one. Follow the arrow" and "Not that one. Here's the move" on desktop, "Not that one. It's 4. Nxd4" on phone.
    - "Take back and play the lesson move" on desktop, "Play the lesson move instead" on phone.
23. **Level descriptions on desktop.** The phone sheet explains each level and its top score. The desktop level picker shows names and pips only. The three levels now differ only in how much help is shown, so the desktop needs the descriptions too.
24. **The score example on line complete.** It shows Medium with one idea used at 60, with "took 10 off". The rule is that every move counts the same and a move played after seeing the idea counts as half. On a six-move line that run scores 64, so the idea took 6 off. The amount depends on how long the line is, so show the number from the run and do not promise a fixed cost.

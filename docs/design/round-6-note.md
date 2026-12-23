# Round six: points, levels and a leaderboard

Status: written on 2026-12-22 and not yet sent. The direction is the project owner's. The numbers are a proposal the owner has not approved, so treat them as likely and not final. Nothing here is built.

Rounds one to five stay as they are, except where this note says otherwise.

## What is changing, and why

The project owner wants the quiz to feed a game: passing quizzes earns points, points set a level, and one leaderboard ranks everyone. Points fade, so a place has to be kept up.

This turns two things on the canvas around:

- `Main` says "No red badges, no countdowns, no leaderboards". There is now a leaderboard. The rest of that sentence still holds, and the board should keep its spirit: calm, for beginners, many of them children.
- The quiz no longer closes after a pass. The wait becomes what a pass is worth, not a lock.

## The rules, in plain words

The words "build up", "limit" and "collect" are working words. Better ones are welcome.

1. The quiz is always open once every line is learned.
2. Each opening builds up 100 points a day from its last pass. A pass collects what has built up. Taking the quiz ten times in a day collects no more than taking it once.
3. The build-up stops at a limit. The first limit is 100 points, which takes 24 hours. A pass that collects a full limit raises it: to 300 (3 days), 700 (7 days) and 1,400 (14 days), where it stays. Past the limit an opening earns nothing more until it is passed.
4. A try that is not passed costs 100 points and lowers the opening's limit by one step. Leaving a try after its first move counts as not passing it.
5. All points fade by 2% a day.
6. A learner's total over all openings sets their level and their place on the board. An opening that is kept up settles near 5,000 points.
7. Signed out, there are no points and no place on the board.

Levels, as a first guess: Pawn (0), Knight (1,000), Bishop (3,000), Rook (7,500), Queen (12,000) and King (20,000). Because points fade, a level can be lost.

## What to draw

Each at desktop and phone size.

1. **An opening's points, on the overview.** This takes the place of the quiz card's "Passed 1 of 3 · opens tomorrow at 8:05 PM". It has to show three things: the points the opening holds, what a pass would collect right now, and the limit it is building toward. States: nothing passed yet; building up; at the limit ("worth the most it can be right now"); and past the limit for a while.
2. **The quiz intro and results.** The intro says what a pass would collect now and what not passing costs. The results show points collected and a raised limit, or points lost and a lowered one. Include the result of a pass taken early, which collects only a little, without making it feel like a failure.
3. **The learner's total and level.** On Home and in the account menu. Show how a level is gained and how one is lost.
4. **The leaderboard.** One board for everyone: place, username, level and points. Show where the learner is when they are far from the top, the board for someone signed out, and the board for someone who has not chosen a username yet. Only learners who have chosen a username appear.
5. **Choosing a username,** now that others will see it. The field has to say, kindly and plainly, not to use a real name. Include the switch on the account page that takes a learner off the board.
6. **Fading.** Points go down a little every day. Decide how much of that the learner sees, and where. A number that only ever seems to shrink would be discouraging.

## Questions

1. **Does "Mastered" stay?** The owner is open to either answer. Today an opening is mastered after three passes on different days, shown with the pass pips and the rook. Levels could replace it. Or both could stay: the level for the learner, and "Mastered" for an opening that has reached the 7-day limit, which takes the same three passes.
2. **What happens to the pass pips and the ladder of waits?** The limits are the same ladder, cut off at 14 days. It may be the right picture for rule 3, or it may now be one thing too many.
3. **Names for the levels.** The pieces are a first guess. "Rook" is already the mark of a mastered opening, which may confuse.
4. **How does not passing feel?** The quiz is meant to be serious, and a miss now has a price. It still has to read as fair to a ten-year-old, and never as a red badge.
5. **Is there a countdown?** "Worth 100 points at 8:05 PM tomorrow" is a time, and nothing ticks. Say whether that keeps to the canvas's rule.

## Things to keep

- A line at 100 is "Solid", the opening's ring is the "line score", and neither is points. Points come only from the quiz.
- Quiz prep scores nothing and earns no points.
- American spelling throughout.

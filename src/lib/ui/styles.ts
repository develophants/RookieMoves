/** Class lists shared by the lesson and quiz screens. */

export const CARD = 'flex flex-col gap-3 rounded-2xl border border-line bg-paper p-5 sm:p-6';
export const EYEBROW = 'text-[13px] font-semibold tracking-wide text-pine uppercase';
export const HEADING = 'font-display text-[28px] leading-none font-bold';
export const PRIMARY =
	'flex h-13 items-center justify-center rounded-xl bg-pine px-5 text-base font-semibold text-white hover:bg-pine-deep';
export const SECONDARY =
	'flex h-12 items-center justify-center rounded-xl border border-line-strong bg-paper px-5 text-[15px] font-semibold text-ink hover:bg-mist';
/** A quiet text button under the main actions. */
export const QUIET =
	'h-11 self-start text-sm font-semibold text-ink-mute underline underline-offset-4';
/** The amber box for a hint or a revealed move. */
export const HINT_BOX =
	'rounded-xl bg-amber-wash px-4 py-3.5 text-[17px] leading-normal text-[#4d330a]';
/** A tall action under a quiz or prep page. Add one of the looks below. */
export const ACTION =
	'flex min-h-13 items-center justify-center rounded-[14px] px-4 py-1.5 text-center text-base font-semibold';
export const ACTION_SOLID = 'bg-pine text-white hover:bg-pine-deep';
/** Quiz prep's own filled button. Blue, so it is never taken for the quiz. */
export const ACTION_PREP = 'bg-idea-deep text-white hover:bg-idea-ink';
export const ACTION_OUTLINE = 'border border-line-strong bg-paper text-ink hover:bg-mist';
/** A way into quiz prep from a quiz page. */
export const ACTION_PREP_OUTLINE =
	'border-[1.5px] border-dashed border-idea bg-idea-mist text-idea-deep hover:bg-idea-wash';
export const ACTION_LINK =
	'flex min-h-11 items-center justify-center text-[15px] font-semibold text-pine underline underline-offset-4 hover:text-pine-deep';
/** The blue box for the idea behind a move. */
export const IDEA_BOX =
	'rounded-xl bg-idea-wash px-4 py-3.5 text-[17px] leading-normal text-idea-deep';

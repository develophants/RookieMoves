<script lang="ts">
	import { resolve } from '$app/paths';
	import { triggerOf, type Opening } from '#lib/lessons/index.ts';
	import {
		ago,
		drilled,
		onDay,
		opensWhen,
		QUIZ_MAX,
		QUIZ_PASSES,
		quizStanding,
		standsFor
	} from '#lib/progress/quiz.ts';
	import { progress } from '#lib/progress/store.svelte.ts';
	import Pips from '#lib/ui/Pips.svelte';
	import { numberWord, NumberWord, ordinal, times } from '#lib/ui/words.ts';

	/**
	 * The opening's quiz, with quiz prep under it, as shown on the overview. While
	 * the quiz is closed after a pass, quiz prep takes the filled button, so there
	 * is always something to do. Quiz prep has its own lock: it opens with the
	 * first finished drill, and asks only the lines that have been drilled.
	 */
	let { opening }: { opening: Opening } = $props();

	const now = Date.now();
	const them = $derived(opening.side === 'white' ? 'Black' : 'White');
	const saved = $derived(opening.lines.map((l) => progress.line(opening.id, l.id)));
	const record = $derived(progress.quiz(opening.id));
	const standing = $derived(quizStanding(saved, record, now));
	const unlearned = $derived(opening.lines.filter((_, i) => !saved[i].learned));
	const scenarios = $derived(Math.min(opening.lines.length, QUIZ_MAX));
	/** Lines quiz prep can ask: those with a finished drill on some level. */
	const practiced = $derived(saved.filter(drilled).length);

	type Icon = 'lock' | 'play' | 'check' | 'rook' | 'renew';
	interface Card {
		title: string;
		icon: Icon;
		/** The label beside the pips. Without one there are no pips. */
		label?: string;
		text: string;
		open?: boolean;
	}

	const card = $derived.by((): Card => {
		const { status, passes, since = 0, next } = standing;
		const opensAt = standing.opensAt ?? now;
		const name = `the ${opening.name}`;
		switch (status) {
			case 'locked':
				return {
					title: 'Locked',
					icon: 'lock',
					text: `The quiz opens when every line is learned. Passing it ${numberWord(QUIZ_PASSES)} times, on different days, masters the opening.`
				};
			case 'ready':
				if (passes === 0) {
					const last =
						record && record.clean < record.total
							? ` Last try: ${record.clean} of ${record.total} clean.`
							: '';
					return {
						title: 'Open',
						icon: 'play',
						label: 'No passes yet',
						text: `${NumberWord(scenarios)} scenarios, no hints, and ${them} picks the line. Pass it ${numberWord(QUIZ_PASSES)} times, on different days, to master ${name}.${last}`,
						open: true
					};
				}
				return {
					title: `Open · passed ${passes} of ${QUIZ_PASSES}`,
					icon: 'play',
					label: `Try for pass ${passes + 1}`,
					text:
						passes + 1 === QUIZ_PASSES
							? `The wait is over. All ${numberWord(scenarios)} scenarios clean today masters ${name}.`
							: `The wait is over. All ${numberWord(scenarios)} scenarios clean today makes it ${numberWord(passes + 1)}.`,
					open: true
				};
			case 'waiting':
				return {
					title: `Passed ${passes} of ${QUIZ_PASSES} · opens ${opensWhen(opensAt, now)}`,
					icon: 'check',
					label:
						passes + 1 === QUIZ_PASSES
							? 'One more to master it'
							: `Passed ${ago(since, record?.passedAt ?? now)}`,
					text:
						passes + 1 === QUIZ_PASSES
							? `The next try opens ${onDay(opensAt, now)}. Pass that one and ${name} is mastered.`
							: 'That pass is safe. A night’s sleep before the next try is the part that makes it stick.'
				};
			case 'mastered': {
				const again = `The quiz opens again ${onDay(opensAt, now)}, and passing it then makes the mastery stand for ${next} days.`;
				return {
					title: `Mastered · stands ${standsFor(opensAt, now)}`,
					icon: 'rook',
					label:
						passes === QUIZ_PASSES
							? `Passed ${passes} of ${QUIZ_PASSES}`
							: `Renewed ${times(passes - QUIZ_PASSES)}`,
					text:
						passes === QUIZ_PASSES
							? `${NumberWord(QUIZ_PASSES)} passes on ${numberWord(QUIZ_PASSES)} different days. ${again}`
							: `Renewed ${
									passes === QUIZ_PASSES + 1 ? '' : `for the ${ordinal(passes - QUIZ_PASSES)} time `
								}${ago(since, record?.passedAt ?? now)}. ${again}`
				};
			}
			case 'retake':
				return {
					title: 'Time to renew',
					icon: 'renew',
					label: `${passes === QUIZ_PASSES ? 'Mastered' : 'Last renewed'} ${ago(since, record?.passedAt ?? now)}`,
					text: `The quiz is open again. A pass makes the mastery stand for ${next} days this time. It is a suggestion, not a deadline.`,
					open: true
				};
		}
	});

	const locked = $derived(standing.status === 'locked');
	const prepLocked = $derived(practiced === 0);
	const drilledSoFar = $derived(
		practiced === 1
			? 'the line you have drilled'
			: `the ${numberWord(practiced)} lines you have drilled`
	);
	const closed = $derived(standing.status === 'waiting' || standing.status === 'mastered');

	const FRAME: Record<Icon, string> = {
		lock: 'border-2 border-dashed border-line-strong',
		play: 'border-2 border-pine',
		check: 'border border-line',
		rook: 'border border-line',
		renew: 'border border-line'
	};
	const ICON: Record<Icon, string> = {
		lock: 'bg-[#eef1ee] text-ink-mute',
		play: 'bg-pine text-white',
		check: 'bg-pine-wash text-pine-deep',
		rook: 'bg-pine text-white',
		renew: 'bg-amber-wash text-amber-deep'
	};
	/** How many of the lines still to learn are listed before the rest are counted. */
	const LISTED = 3;
</script>

<div class="flex flex-col gap-3">
	<section
		aria-label="{opening.name} quiz"
		class="flex flex-col gap-3 rounded-[20px] bg-paper px-[22px] py-5 {FRAME[card.icon]}"
	>
		<div class="flex items-center gap-3">
			<span
				aria-hidden="true"
				class="flex size-10 flex-none items-center justify-center rounded-xl {ICON[card.icon]}"
			>
				{#if card.icon === 'rook'}
					<svg width="24" height="24" viewBox="4 4 24 24">
						<path
							d="M8 7h4v2.5h2.5V7h3v2.5H20V7h4v5.5l-2 1.5 1 8h2v3H7v-3h2l1-8-2-1.5z"
							fill="currentColor"
						/>
					</svg>
				{:else}
					<svg
						width="20"
						height="20"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width={card.icon === 'check' ? 2.8 : 2.2}
						stroke-linecap="round"
						stroke-linejoin="round"
					>
						{#if card.icon === 'lock'}
							<rect x="5" y="11" width="14" height="9" rx="2" />
							<path d="M8 11V8a4 4 0 0 1 8 0v3" />
						{:else if card.icon === 'play'}
							<path d="M8 5l11 7-11 7z" />
						{:else if card.icon === 'check'}
							<path d="M5 12l5 5L20 7" />
						{:else}
							<path d="M4 12a8 8 0 0 1 14-5l2 2M20 5v4h-4M20 12a8 8 0 0 1-14 5l-2-2M4 19v-4h4" />
						{/if}
					</svg>
				{/if}
			</span>
			<div class="min-w-0 flex-1">
				<p class="text-[13px] font-semibold text-ink-mute">{opening.name} quiz</p>
				<p class="mt-px text-[17px] leading-tight font-bold">{card.title}</p>
			</div>
			{#if standing.status === 'retake'}
				<span
					class="rounded-full bg-amber-wash px-2.5 py-1 text-[13px] font-semibold text-amber-deep"
				>
					Renew
				</span>
			{/if}
		</div>
		{#if card.label}
			<Pips passes={standing.passes} label={card.label} />
		{/if}
		<p class="text-sm leading-normal text-ink-soft">{card.text}</p>
		{#if locked}
			<div class="flex flex-col gap-2 rounded-xl bg-mist px-3.5 py-3">
				<p class="text-[13px] font-semibold text-ink-mute">
					Left to learn · {unlearned.length} of {opening.lines.length}
				</p>
				{#each unlearned.slice(0, LISTED) as line (line.id)}
					<a
						href={resolve('/openings/[opening]/[line]', { opening: opening.id, line: line.id })}
						class="flex min-h-11 items-center gap-2.5 text-ink"
					>
						<span
							class="size-7 flex-none rounded-full border-2 border-dashed border-[#b9c4be]"
							aria-hidden="true"
						></span>
						<span class="flex-1 text-[15px] font-semibold">
							{line.title} · {triggerOf(opening, line)}
						</span>
						<span class="text-sm font-semibold text-pine">Learn ›</span>
					</a>
				{/each}
				{#if unlearned.length > LISTED}
					<p class="text-[13px] text-ink-mute">And {unlearned.length - LISTED} more on the map.</p>
				{/if}
			</div>
		{/if}
		{#if card.open}
			<a
				href={resolve('/openings/[opening]/quiz', { opening: opening.id })}
				class="flex h-12 items-center justify-center rounded-xl bg-pine text-[15px] font-semibold text-white hover:bg-pine-deep"
			>
				Start the quiz
			</a>
		{/if}
	</section>

	<section
		aria-label="Quiz prep"
		class="flex flex-col gap-2 rounded-2xl border-[1.5px] border-dashed bg-idea-mist px-4 py-3.5 {prepLocked
			? 'border-[#b9c4be]'
			: 'border-idea'}"
	>
		<div class="flex items-center gap-2.5">
			<svg
				width="20"
				height="20"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
				class="flex-none text-idea-deep"
			>
				<path d="M4 20l1-4L16 5l3 3L8 19z" />
				<path d="M14 7l3 3" />
			</svg>
			<p class="flex-1 text-[15px] font-bold text-idea-ink">Quiz prep</p>
			<span
				class="rounded-full bg-paper px-2 py-[3px] text-xs font-semibold text-idea-deep ring-1 ring-idea-line ring-inset"
			>
				Not scored
			</span>
		</div>
		<p class="text-[13px] leading-normal text-[#2b3f5e]">
			{#if prepLocked}
				A practice quiz with hints, on the lines you have drilled. It opens after your first drill,
				on any level.
			{:else if closed}
				While the quiz is closed: {practiced < opening.lines.length
					? `a practice quiz on ${drilledSoFar} so far`
					: 'the same mixed scenarios'}, with hints and reasons. It counts for your streak.
			{:else if practiced < opening.lines.length}
				A practice quiz with hints, on {drilledSoFar} so far. It counts for your streak.
			{:else}
				A warm-up: the same mixed scenarios, with hints and reasons. It counts for your streak.
			{/if}
		</p>
		{#if !prepLocked}
			<a
				href={resolve('/openings/[opening]/quiz/prep', { opening: opening.id })}
				class="flex h-11 items-center justify-center rounded-[10px] text-[15px] font-semibold {closed
					? 'bg-idea-deep text-white hover:bg-idea-ink'
					: 'bg-paper text-idea-deep ring-[1.5px] ring-idea ring-inset hover:bg-idea-wash'}"
			>
				Start quiz prep
			</a>
		{/if}
	</section>
</div>

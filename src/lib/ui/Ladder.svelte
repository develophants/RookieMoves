<script lang="ts">
	import { QUIZ_PASSES } from '#lib/progress/quiz.ts';
	import { INTERVAL_DAYS } from '#lib/progress/scoring.ts';
	import { times } from './words.ts';

	/**
	 * The quiz ladder: the wait after each pass, drawn as rising steps so that
	 * the growing waits read as progress. `passes` is how many have counted.
	 */
	let { passes }: { passes: number } = $props();

	/** One height for each step of the ladder, in pixels. */
	const HEIGHTS = [22, 32, 42, 54, 66, 80, 96];
	const last = INTERVAL_DAYS.length - 1;

	const done = $derived(Math.max(0, Math.min(INTERVAL_DAYS.length, passes)));
	const steps = $derived(
		INTERVAL_DAYS.map((days, i) => ({
			days,
			// The last step repeats, so it stands for every pass from there on.
			n: i === last ? `${i + 1}+` : `${i + 1}`,
			height: HEIGHTS[i] ?? HEIGHTS[HEIGHTS.length - 1],
			state: i < done ? 'done' : i === done ? 'next' : 'ahead'
		}))
	);
	const note = $derived.by(() => {
		if (done < QUIZ_PASSES - 1) return `You are on pass ${done + 1} of ${QUIZ_PASSES}.`;
		if (done === QUIZ_PASSES - 1) return 'The next pass masters the opening.';
		if (done > last) return `From here it is renewed every ${INTERVAL_DAYS[last]} days.`;
		const stands = `makes it stand for ${INTERVAL_DAYS[done]} days.`;
		if (done === QUIZ_PASSES) return `Mastered. The first renewal ${stands}`;
		return `Renewed ${times(done - QUIZ_PASSES)}. The next renewal ${stands}`;
	});
	const label = $derived(
		`Quiz ladder: ${done} ${done === 1 ? 'pass' : 'passes'} so far. Waits after each pass are ${INTERVAL_DAYS.slice(0, -1).join(', ')} and ${INTERVAL_DAYS[last]} days.`
	);

	const STEP = {
		done: 'bg-pine text-white',
		next: 'bg-paper text-pine-deep ring-2 ring-inset ring-pine',
		ahead: 'bg-line text-ink-soft'
	};
</script>

<div role="img" aria-label={label} class="flex w-full flex-col gap-1.5">
	<div
		class="grid items-end gap-1.5 text-xs leading-tight font-semibold text-ink-soft"
		style:grid-template-columns="{QUIZ_PASSES}fr {INTERVAL_DAYS.length - QUIZ_PASSES}fr"
	>
		<span class="border-b-2 border-pine pb-1">{QUIZ_PASSES} passes to master</span>
		<span class="border-b-2 border-[#9aa59f] pb-1">Then renewals: it stands longer</span>
	</div>
	<div
		class="grid h-24 items-end gap-1.5"
		style:grid-template-columns="repeat({steps.length}, minmax(0, 1fr))"
	>
		{#each steps as s (s.n)}
			<div
				class="flex items-start justify-center rounded-t-lg rounded-b-sm pt-1 text-xs leading-tight font-bold {STEP[
					s.state as keyof typeof STEP
				]}"
				style:height="{s.height}px"
			>
				{s.n}
			</div>
		{/each}
	</div>
	<div
		class="grid gap-1.5 text-center"
		style:grid-template-columns="repeat({steps.length}, minmax(0, 1fr))"
	>
		{#each steps as s (s.n)}
			<div>
				<b class="block text-[15px] leading-tight">{s.days}</b>
				<span class="block text-xs text-ink-mute">{s.days === 1 ? 'day' : 'days'}</span>
			</div>
		{/each}
	</div>
	<p class="mt-1 text-[13px] leading-normal text-ink-mute">
		Days until the quiz opens again after each pass. {note}
	</p>
</div>

<script lang="ts">
	import { QUIZ_PASSES } from '#lib/progress/quiz.ts';

	/** The quiz passes that master an opening, as filled and hollow bars with a label. */
	let {
		passes,
		label,
		large = false,
		dark = false
	}: { passes: number; label: string; large?: boolean; dark?: boolean } = $props();

	const bars = Array.from({ length: QUIZ_PASSES }, (_, i) => i);
</script>

<div role="img" aria-label={label} class="flex flex-wrap items-center gap-1.5">
	{#each bars as i (i)}
		<span
			class="box-border rounded-full {large ? 'h-3 w-10' : 'h-2.5 w-7'} {i < passes
				? dark
					? 'bg-white'
					: 'bg-pine'
				: dark
					? 'border-2 border-[#bfe3d4]'
					: 'border-2 border-[#9aa59f]'}"
		></span>
	{/each}
	<span
		class="ml-1 font-semibold {large ? 'text-sm' : 'text-[13px]'} {dark
			? 'text-white'
			: large
				? 'text-ink'
				: 'text-ink-soft'}"
	>
		{label}
	</span>
</div>

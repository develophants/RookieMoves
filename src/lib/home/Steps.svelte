<script lang="ts">
	/** How the app works, in three steps. */
	const STEPS = [
		{ title: 'Learn', text: 'Find each move from its idea, then see the reason.' },
		{ title: 'Drill', text: 'Play it from memory on Easy, then Medium, then Hard.' },
		{ title: 'Quiz', text: 'When every line is learned, the opponent picks one at random.' }
	];
</script>

<section
	aria-label="How it works"
	class="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-x-10 gap-y-6 px-2"
>
	{#each STEPS as step, i (step.title)}
		<div class="flex gap-3.5">
			<span
				class="flex size-8 flex-none items-center justify-center rounded-full bg-pine-wash font-bold text-pine-deep"
				aria-hidden="true"
			>
				{i + 1}
			</span>
			<div>
				<h2 class="mt-1 mb-1 text-[17px] font-bold">{step.title}</h2>
				<p class="text-[15px] leading-normal text-ink-soft">{step.text}</p>
			</div>
		</div>
	{/each}
</section>

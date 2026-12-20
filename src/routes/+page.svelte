<script lang="ts">
	import { resolve } from '$app/paths';
	import { openings } from '#lib/lessons/index.ts';
	import { openingScore, statusOf, streak } from '#lib/progress/scoring.ts';
	import { progress } from '#lib/progress/store.svelte.ts';

	const now = Date.now();

	const cards = $derived(
		openings.map((o) => {
			const lines = o.lines.map((l) => progress.line(o.id, l.id));
			const statuses = lines.map((l) => statusOf(l, now));
			return {
				opening: o,
				pct: openingScore(lines, now),
				started: statuses.filter((s) => s !== 'new').length,
				refresh: statuses.filter((s) => s === 'refresh').length
			};
		})
	);
	const days = $derived(streak(progress.days, now));
</script>

<main class="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 py-10 sm:px-8">
	<section class="flex flex-col gap-3">
		<h1 class="max-w-3xl font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-6xl">
			Learn chess openings by understanding them.
		</h1>
		<p class="max-w-xl text-lg text-ink-soft">
			Short lessons for players rated around 1000. Every move comes with its reason, and you
			practise until you can play it from memory.
		</p>
		{#if days > 0}
			<p class="text-[15px] font-semibold text-pine-deep">{days}-day streak</p>
		{/if}
	</section>

	<section class="flex flex-col gap-4">
		<h2 class="font-display text-2xl font-bold">Openings</h2>
		<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
			{#each cards as c (c.opening.id)}
				<a
					href={resolve('/openings/[opening]', { opening: c.opening.id })}
					class="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-6 text-ink hover:border-line-strong"
				>
					<div class="flex items-start justify-between gap-3">
						<div>
							<p class="text-xl font-bold">{c.opening.name}</p>
							<p class="text-sm text-ink-mute">
								You play {c.opening.side === 'white' ? 'White' : 'Black'}
							</p>
						</div>
						<p class="font-display text-3xl font-bold text-pine">{c.pct}%</p>
					</div>
					<p class="text-[15px] leading-snug text-ink-soft">{c.opening.summary}</p>
					<p class="text-sm text-ink-mute">
						{c.opening.lines.length} lines · {c.started} started{c.refresh
							? ` · ${c.refresh} to refresh`
							: ''}
					</p>
				</a>
			{/each}
		</div>
	</section>
</main>

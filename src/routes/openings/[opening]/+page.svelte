<script lang="ts">
	import { resolve } from '$app/paths';
	import { pliesOf, triggerOf } from '#lib/lessons/index.ts';
	import { openingScore, score, statusOf, type Status } from '#lib/progress/scoring.ts';
	import { progress } from '#lib/progress/store.svelte.ts';
	import Ring from '#lib/ui/Ring.svelte';
	import QuizCard from './QuizCard.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const opening = $derived(data.opening);
	const now = Date.now();

	const STATUS_LABEL: Record<Status, string> = {
		new: 'New',
		fresh: 'Fresh',
		refresh: 'Refresh',
		// "Mastered" is kept for a whole opening, after three quiz passes.
		solid: 'Solid'
	};
	const STATUS_STYLE: Record<Status, string> = {
		new: 'bg-paper text-ink-soft ring-1 ring-inset ring-line-strong',
		fresh: 'bg-pine-wash text-pine-deep',
		refresh: 'bg-amber-wash text-amber-deep',
		solid: 'bg-pine-wash text-pine-deep'
	};

	/** Learned in Learn and not drilled yet. */
	const LEARNED_STYLE = 'bg-paper text-pine-deep ring-[1.5px] ring-inset ring-pine';

	const rows = $derived(
		opening.lines.map((line) => {
			const p = progress.line(opening.id, line.id);
			return {
				line,
				trigger: triggerOf(opening, line),
				pct: score(p, now),
				status: statusOf(p, now),
				learned: p.learned
			};
		})
	);

	/** The trunk as move chips, split where lines branch off. */
	const groups = $derived.by(() => {
		const trunk = pliesOf(opening, {
			id: '',
			title: '',
			summary: '',
			from: opening.trunk.length,
			moves: []
		});
		const cuts = [...new Set(opening.lines.map((l) => l.from))].sort((a, b) => a - b);
		let start = 0;
		return cuts.map((cut) => {
			const group = {
				chips: trunk.slice(start, cut),
				rows: rows.filter((r) => r.line.from === cut)
			};
			start = cut;
			return group;
		});
	});

	const overall = $derived(
		openingScore(
			opening.lines.map((l) => progress.line(opening.id, l.id)),
			now
		)
	);
	/** Lines that have been through Learn, which is what opens the quiz. */
	const learned = $derived(rows.filter((r) => r.learned).length);
	/** Learned in Learn but not drilled yet: it has no score, and it is not new either. */
	const undrilled = (r: (typeof rows)[number]) => r.status === 'new' && r.learned;

	/** A line to refresh comes first, then one still to learn, then the weakest one. */
	const next = $derived(
		rows.find((r) => r.status === 'refresh') ??
			rows.find((r) => !r.learned) ??
			rows.reduce((low, r) => (r.pct < low.pct ? r : low))
	);
	const nextLabel = $derived(
		next.status === 'refresh' ? 'Refresh a line' : next.learned ? 'Practice' : 'Learn the next line'
	);
</script>

<svelte:head><title>{opening.name} · Rookie Moves</title></svelte:head>

<main class="mx-auto flex max-w-[1200px] flex-wrap items-start gap-8 px-4 py-8 sm:px-8">
	<section class="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
		<div>
			<a href={resolve('/')} class="text-sm font-semibold text-pine hover:text-pine-deep">
				‹ All openings
			</a>
			<h1 class="mt-2 font-display text-4xl font-bold sm:text-5xl">{opening.name}</h1>
			<p class="mt-1 text-[17px] text-ink-soft">
				You play {opening.side === 'white' ? 'White' : 'Black'}. {opening.summary}
			</p>
		</div>

		<div class="rounded-2xl border border-line bg-paper p-5 sm:p-7">
			<p class="mb-5 max-w-2xl text-[15px] leading-normal text-ink-soft">
				Read it from the top. The first moves are the same every game. Where the opponent has a
				choice, the map splits: each branch is one short lesson that teaches you how to answer that
				choice.
			</p>
			<div class="flex flex-col gap-3">
				{#each groups as g, i (i)}
					<div class="flex flex-wrap items-center gap-1.5">
						{#each g.chips as c (c.index)}
							<span
								class="rounded-lg px-2.5 py-1 text-[15px] font-semibold tabular-nums {c.mine
									? 'bg-pine-wash text-pine-deep'
									: 'bg-[#eef1ee] text-ink'}"
							>
								{c.chip}
							</span>
						{/each}
					</div>
					<ul class="flex flex-col gap-2 border-l-2 border-line-strong pl-4 sm:ml-4">
						{#each g.rows as r (r.line.id)}
							<li>
								<a
									href={resolve('/openings/[opening]/[line]', {
										opening: opening.id,
										line: r.line.id
									})}
									class="flex items-center gap-3.5 rounded-xl bg-[#f7f9f7] px-4 py-3 text-ink hover:bg-pine-wash/50"
								>
									<Ring pct={r.pct} status={undrilled(r) ? 'fresh' : r.status} />
									<div class="min-w-0 flex-1">
										<p class="flex flex-wrap items-baseline gap-2">
											<span
												class="rounded-md bg-[#eef1ee] px-2 py-0.5 text-sm font-bold tabular-nums"
											>
												{r.trigger}
											</span>
											<span class="font-bold">{r.line.title}</span>
										</p>
										<p class="mt-0.5 text-sm text-ink-mute">
											{undrilled(r)
												? 'Learned, not drilled yet. Easy is the next step.'
												: r.line.summary}
										</p>
									</div>
									<span
										class="rounded-full px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap {undrilled(
											r
										)
											? LEARNED_STYLE
											: STATUS_STYLE[r.status]}"
									>
										{undrilled(r) ? 'Learned' : STATUS_LABEL[r.status]}
									</span>
								</a>
							</li>
						{/each}
					</ul>
				{/each}
			</div>
		</div>
	</section>

	<aside class="flex min-w-0 flex-[1_1_300px] flex-col gap-5 lg:mt-28">
		<section class="flex flex-col gap-4 rounded-2xl border border-line bg-paper p-6">
			<div class="flex items-center gap-4">
				<Ring pct={overall} status={overall || learned ? 'fresh' : 'new'} size={84} />
				<div>
					<p class="text-[17px] font-bold">Line score</p>
					<p class="mt-0.5 text-sm leading-snug text-ink-mute">
						{learned} of {rows.length} lines learned. The average of their scores.
					</p>
				</div>
			</div>
			<!-- One segment for each line, filled as far as its score. -->
			<div class="flex gap-1" aria-hidden="true">
				{#each rows as r (r.line.id)}
					<span class="h-2 flex-1 overflow-hidden rounded bg-track">
						<i
							class="block h-full {r.status === 'refresh' ? 'bg-pine-faded' : 'bg-pine'}"
							style:width="{r.pct}%"
						></i>
					</span>
				{/each}
			</div>
			<a
				href={resolve('/openings/[opening]/[line]', { opening: opening.id, line: next.line.id })}
				class="flex h-13 items-center justify-center rounded-xl bg-pine font-semibold text-white hover:bg-pine-deep"
			>
				{nextLabel}
			</a>
		</section>
		<QuizCard {opening} />
		<section class="flex flex-col gap-2.5 px-2 text-sm text-ink-soft">
			<p class="text-[15px] font-bold text-ink">Reading the map</p>
			<p class="flex items-center gap-2">
				<span class="rounded-md bg-pine-wash px-2 py-0.5 text-[13px] font-semibold text-pine-deep">
					{opening.side === 'white' ? '2. Nf3' : 'Nc6'}
				</span>your move
			</p>
			<p class="flex items-center gap-2">
				<span class="rounded-md bg-[#eef1ee] px-2 py-0.5 text-[13px] font-semibold">
					{opening.side === 'white' ? 'Nc6' : '2. Nf3'}
				</span>opponent’s move
			</p>
			<p class="leading-normal">
				<b class="text-amber-deep">Refresh</b> appears when a line hasn’t been played for a while. It
				is a suggestion, never a deadline.
			</p>
		</section>
	</aside>
</main>

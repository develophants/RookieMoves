<script lang="ts">
	import { resolve } from '$app/paths';
	import Board from '#lib/board/Board.svelte';
	import { catalogOf, openings, type Opening } from '#lib/lessons/index.ts';
	import { progress } from '#lib/progress/store.svelte.ts';
	import { count } from '#lib/ui/words.ts';

	type Side = Opening['side'];

	/** The side whose openings come first. Both are always listed. */
	let first = $state<Side>('white');

	const SECTIONS: Record<Side, { title: string; sub: string }> = {
		white: { title: 'Play as White', sub: 'You make the first move' },
		black: { title: 'Play as Black', sub: 'Shown from your side of the board' }
	};

	const sizes = openings.map((o) => o.lines.length);
	const fewest = Math.min(...sizes);
	const most = Math.max(...sizes);

	/** Started: a line learned or drilled, in this visit or on the account. */
	const started = (o: Opening) =>
		o.lines.some((l) => {
			const line = progress.line(o.id, l.id);
			return line.learned || line.lastRun !== undefined;
		});

	const sections = $derived(
		(first === 'white' ? (['white', 'black'] as const) : (['black', 'white'] as const))
			.map((side) => ({
				side,
				...SECTIONS[side],
				items: openings
					.filter((o) => o.side === side)
					.map((o) => ({ opening: o, card: catalogOf(o), mine: started(o) }))
			}))
			.filter((s) => s.items.length)
	);

	const TOGGLE =
		'flex h-11 items-center justify-center gap-2 rounded-[9px] text-[15px] font-semibold';
	const toggle = (on: boolean) =>
		on ? 'bg-paper text-ink shadow-[0_1px_2px_rgb(24_33_30/0.12)]' : 'text-ink-soft hover:text-ink';
</script>

<svelte:head>
	<title>Openings · Rookie Moves</title>
</svelte:head>

<main class="mx-auto flex max-w-[1200px] flex-col gap-7 px-4 pt-8 pb-16 sm:px-8 sm:pt-10">
	<div class="flex flex-wrap items-end gap-6">
		<div class="flex-[1_1_420px]">
			<h1 class="font-display text-[34px] font-bold sm:text-[44px]">Openings</h1>
			<p class="mt-1.5 max-w-[600px] text-[17px] leading-normal text-ink-soft">
				Pick one for White and one for Black. Each has {fewest === most
					? fewest
					: `${fewest} to ${most}`} short lines, and the opponent plays like someone rated about 1000.
			</p>
		</div>
		<div
			role="group"
			aria-label="Show openings for"
			class="grid w-full max-w-[320px] grid-cols-2 gap-1 rounded-xl bg-track p-1"
		>
			<button
				type="button"
				aria-pressed={first === 'white'}
				onclick={() => (first = 'white')}
				class="{TOGGLE} {toggle(first === 'white')}"
			>
				<span class="size-3 rounded-full bg-paper shadow-[inset_0_0_0_2px_#1f2a26]"></span>
				I play White
			</button>
			<button
				type="button"
				aria-pressed={first === 'black'}
				onclick={() => (first = 'black')}
				class="{TOGGLE} {toggle(first === 'black')}"
			>
				<span class="size-3 rounded-full bg-[#1f2a26]"></span>
				I play Black
			</button>
		</div>
	</div>

	{#each sections as section (section.side)}
		<section class="flex flex-col gap-4">
			<div class="flex flex-wrap items-baseline gap-x-3">
				<h2 class="font-display text-[26px] font-bold">
					{section.title}
				</h2>
				<span class="text-[15px] text-ink-mute">{section.sub}</span>
			</div>
			<div class="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5">
				{#each section.items as { opening, card, mine } (opening.id)}
					<a
						href={resolve('/openings/[opening]', { opening: opening.id })}
						class="flex flex-col gap-3 rounded-[18px] border border-line bg-paper px-3.5 pt-3.5 pb-[18px] text-ink hover:border-line-strong"
					>
						<div class="pointer-events-none">
							<Board
								fen={card.fen}
								orientation={opening.side}
								coordinates={false}
								label="{opening.name} after {card.moves}"
							/>
						</div>
						<div class="flex flex-col gap-1.5 px-1">
							<div class="flex items-center justify-between gap-2">
								<p class="text-lg font-bold">{opening.name}</p>
								{#if mine}
									<span
										class="rounded-full bg-pine-wash px-2 py-[3px] text-xs font-semibold whitespace-nowrap text-pine-deep"
									>
										In repertoire
									</span>
								{/if}
							</div>
							<p class="text-[13px] font-semibold text-ink-mute tabular-nums">{card.moves}</p>
							<p class="text-[15px] leading-[1.45] text-ink-soft">{card.idea}</p>
							<p class="mt-1 text-[13px] text-ink-mute">
								{[count(opening.lines.length, 'line'), card.note].filter(Boolean).join(' · ')}
							</p>
						</div>
					</a>
				{/each}
			</div>
		</section>
	{/each}
</main>

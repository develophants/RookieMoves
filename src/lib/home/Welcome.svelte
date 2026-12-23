<script lang="ts">
	import { resolve } from '$app/paths';
	import Board from '#lib/board/Board.svelte';
	import { catalogOf, findOpening, type Opening } from '#lib/lessons/index.ts';
	import { EYEBROW } from '#lib/ui/styles.ts';
	import Steps from './Steps.svelte';

	/** Home for a learner who is signed in and has not started anything. */

	/** The first one is recommended. */
	const STARTERS = ['italian-game', 'london-system', 'open-game'];

	const side = (o: Opening) => (o.side === 'white' ? 'White' : 'Black');

	const starters = STARTERS.map((id) => findOpening(id))
		.filter((o): o is Opening => o !== undefined)
		.map((opening, i) => {
			const card = catalogOf(opening);
			// A Black opening says what it answers, such as "vs 1.e4".
			const answers = opening.side === 'black' && card.note ? ` · ${card.note}` : '';
			return {
				opening,
				card,
				tag: `${i === 0 ? 'Recommended first · ' : ''}${side(opening)}${answers}`,
				recommended: i === 0
			};
		});
</script>

<main class="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 pt-5 pb-16 sm:px-8 sm:pt-10">
	<section class="flex flex-col gap-[22px] rounded-[20px] border border-line bg-paper p-5 sm:p-8">
		<div>
			<p class={EYEBROW}>Welcome</p>
			<h1 class="mt-1.5 mb-1.5 font-display text-[28px] leading-[1.08] font-bold sm:text-[40px]">
				Pick your first opening
			</h1>
			<p class="max-w-[640px] text-[17px] leading-[1.45] text-ink-soft">
				Most players start with one opening for White. The first line takes about ten minutes, and
				every move is explained.
			</p>
		</div>
		<div class="grid grid-cols-[repeat(auto-fit,minmax(min(290px,100%),1fr))] gap-4">
			{#each starters as { opening, card, tag, recommended } (opening.id)}
				<a
					href={resolve('/openings/[opening]/[line]', {
						opening: opening.id,
						line: opening.lines[0].id
					})}
					class="flex items-center gap-4 rounded-2xl border border-line bg-[#f7f9f7] p-3.5 text-ink hover:border-line-strong"
				>
					<div class="pointer-events-none w-[92px] flex-none sm:w-[116px]">
						<Board
							fen={card.fen}
							orientation={opening.side}
							coordinates={false}
							label="{opening.name} after {card.moves}"
						/>
					</div>
					<div class="flex min-w-0 flex-col gap-1">
						<p class="text-xs font-semibold {recommended ? 'text-pine-deep' : 'text-ink-mute'}">
							{tag}
						</p>
						<p class="text-lg font-bold">{opening.name}</p>
						<p class="text-sm leading-[1.4] text-ink-soft">{card.idea}</p>
						<p class="mt-0.5 text-sm font-semibold text-pine">Start the first line ›</p>
					</div>
				</a>
			{/each}
		</div>
		<a
			href={resolve('/openings')}
			class="self-start text-[15px] font-semibold text-pine underline underline-offset-2 hover:text-pine-deep"
		>
			Browse all openings
		</a>
	</section>

	<Steps />

	<section class="flex flex-col gap-[18px]">
		<h2 class="font-display text-[28px] font-bold">Your repertoire</h2>
		<div
			class="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-[18px] border-2 border-dashed border-line-strong px-6 py-7"
		>
			<div class="flex gap-2.5" aria-hidden="true">
				{#each [0, 1, 2] as i (i)}
					<span class="size-10 rounded-full border-2 border-dashed border-[#b9c4be]"></span>
				{/each}
			</div>
			<p class="flex-[1_1_260px] text-base leading-normal text-ink-soft">
				<b class="text-ink">Nothing here yet.</b> Openings you start will appear here, with a score ring
				for each line.
			</p>
		</div>
	</section>
</main>

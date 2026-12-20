<script lang="ts" module>
	/** One scenario on a results page, or one line still to learn. */
	export interface Row {
		name: string;
		detail: string;
		tag: string;
		kind: 'ok' | 'miss' | 'hint' | 'todo';
		/** Left out where nothing is scored. */
		score?: string;
		/** The line's lesson, where the row links to one. */
		to?: { opening: string; line: string };
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import Ladder from '#lib/ui/Ladder.svelte';
	import Pips from '#lib/ui/Pips.svelte';

	/**
	 * The page a quiz or prep session shows when no scenario is on the board: its
	 * intro, the closed quiz, and the results. Prep pages are blue and dashed so
	 * nobody takes them for the quiz.
	 */
	let {
		prep = false,
		kicker,
		title,
		sub,
		ring,
		crest = false,
		pips,
		bullets,
		ladder,
		listTitle = '',
		rows,
		foot = '',
		actions
	}: {
		prep?: boolean;
		kicker: string;
		title: string;
		sub: string;
		/** Clean scenarios out of the total, drawn as a ring. */
		ring?: { clean: number; total: number };
		/** The mastered page: a green hero with the rook. */
		crest?: boolean;
		pips?: { passes: number; label: string };
		bullets?: { mark: string; bold: string; text: string }[];
		/** Passes so far, for the ladder. Left out where the ladder is not shown. */
		ladder?: number;
		listTitle?: string;
		rows?: Row[];
		foot?: string;
		actions: Snippet;
	} = $props();

	const TAG = {
		ok: 'bg-pine-wash text-pine-deep',
		miss: 'bg-coral-wash text-coral-deep',
		hint: 'bg-amber-wash text-amber-deep',
		todo: 'bg-paper text-ink-soft ring-1 ring-inset ring-line-strong'
	};
</script>

<main class="mx-auto flex max-w-[760px] flex-col gap-5 px-3 pt-5 pb-14 sm:px-6 sm:pt-11">
	<section
		class="flex flex-col gap-[18px] rounded-3xl px-[18px] py-[22px] sm:p-9 {crest
			? 'bg-pine'
			: prep
				? 'border-[1.5px] border-dashed border-idea bg-idea-mist'
				: 'border border-line bg-paper'}"
	>
		<div class="flex flex-wrap items-center gap-x-7 gap-y-4">
			{#if ring}
				<div
					role="img"
					aria-label="{ring.clean} of {ring.total} scenarios clean"
					class="flex size-[120px] flex-none items-center justify-center rounded-full"
					style:background="conic-gradient(var(--color-pine) {(ring.clean / ring.total) * 360}deg,
					var(--color-track) 0)"
				>
					<div class="flex size-[98px] flex-col items-center justify-center rounded-full bg-paper">
						<span class="font-display text-[32px] leading-none font-bold">
							{ring.clean}/{ring.total}
						</span>
						<span class="mt-1 text-[13px] text-ink-mute">clean</span>
					</div>
				</div>
			{/if}
			{#if crest}
				<svg viewBox="0 0 32 32" aria-hidden="true" class="size-24 flex-none">
					<rect width="32" height="32" rx="8" fill="#ffffff" />
					<path
						d="M8 7h4v2.5h2.5V7h3v2.5H20V7h4v5.5l-2 1.5 1 8h2v3H7v-3h2l1-8-2-1.5z"
						fill="var(--color-pine)"
					/>
				</svg>
			{/if}
			<div class="min-w-0 flex-[1_1_260px]">
				<p
					class="text-[13px] font-semibold tracking-wider uppercase {crest
						? 'text-[#d6efe4]'
						: prep
							? 'text-idea-deep'
							: 'text-pine'}"
				>
					{kicker}
				</p>
				<h1
					class="mt-1.5 mb-2 font-display leading-[1.06] font-bold {crest
						? 'text-[34px] text-white sm:text-[56px]'
						: 'text-[28px] sm:text-[40px]'}"
				>
					{title}
				</h1>
				<p class="text-base leading-normal {crest ? 'text-[#eaf6f0]' : 'text-ink-soft'}">{sub}</p>
			</div>
		</div>
		{#if pips}
			<Pips passes={pips.passes} label={pips.label} large dark={crest} />
		{/if}
		{#if bullets}
			<ul class="flex flex-col gap-3">
				{#each bullets as b (b.bold)}
					<li class="flex gap-3.5">
						<span
							aria-hidden="true"
							class="flex size-8 flex-none items-center justify-center rounded-full text-sm font-bold {prep
								? 'bg-[#dce7f8] text-idea-ink'
								: 'bg-pine-wash text-pine-deep'}"
						>
							{b.mark}
						</span>
						<p class="mt-1 text-base leading-normal"><b>{b.bold}</b> {b.text}</p>
					</li>
				{/each}
			</ul>
		{/if}
		{#if ladder !== undefined}
			<div class="rounded-2xl bg-paper px-[18px] py-4 ring-1 ring-line ring-inset">
				<Ladder passes={ladder} />
			</div>
		{/if}
	</section>

	{#if rows}
		<section
			class="flex flex-col gap-1 rounded-[20px] border border-line bg-paper px-4 py-5 sm:px-7"
		>
			<h2 class="mb-1.5 text-[17px] font-bold">{listTitle}</h2>
			{#each rows as r, i (i)}
				<div class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#eef1ee] py-2.5">
					<span
						class="flex size-[26px] flex-none items-center justify-center rounded-full bg-mist text-[13px] font-bold"
					>
						{i + 1}
					</span>
					<div class="min-w-0 flex-[1_1_110px]">
						{#if r.to}
							<a
								href={resolve('/openings/[opening]/[line]', r.to)}
								class="text-base font-semibold text-ink hover:text-pine"
							>
								{r.name}
							</a>
						{:else}
							<p class="text-base font-semibold">{r.name}</p>
						{/if}
						<p class="mt-px text-sm text-ink-mute">{r.detail}</p>
					</div>
					<span
						class="rounded-full px-[9px] py-[3px] text-[13px] font-semibold whitespace-nowrap {TAG[
							r.kind
						]}"
					>
						{r.tag}
					</span>
					{#if r.score !== undefined}
						<span class="min-w-[70px] text-right text-[15px] font-bold tabular-nums">
							{r.score}
						</span>
					{/if}
				</div>
			{/each}
			{#if foot}
				<p class="mt-2 border-t border-[#eef1ee] pt-3 text-sm leading-normal text-ink-mute">
					{foot}
				</p>
			{/if}
		</section>
	{/if}

	<section class="flex flex-col gap-2.5">
		{@render actions()}
	</section>
</main>

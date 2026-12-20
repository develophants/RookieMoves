<script lang="ts">
	import { resolve } from '$app/paths';
	import { openings } from '#lib/lessons/index.ts';
	import {
		ago,
		opensWhen,
		QUIZ_MAX,
		QUIZ_PASSES,
		quizStanding,
		standsFor
	} from '#lib/progress/quiz.ts';
	import { daysBetween, openingScore, score, statusOf, streak } from '#lib/progress/scoring.ts';
	import { progress } from '#lib/progress/store.svelte.ts';
	import { count, numberWord, NumberWord, times } from '#lib/ui/words.ts';

	const now = Date.now();

	const cards = $derived(
		openings.map((o) => {
			const lines = o.lines.map((l) => progress.line(o.id, l.id));
			const statuses = lines.map((l) => statusOf(l, now));
			const record = progress.quiz(o.id);
			return {
				opening: o,
				pct: openingScore(lines, now),
				bars: lines.map((l, i) => ({ id: o.lines[i].id, pct: score(l, now) })),
				// Learned in Learn but not drilled yet is not new, though it has no score.
				fresh: statuses.filter((s, i) => s === 'new' && !lines[i].learned).length,
				refresh: statuses.filter((s) => s === 'refresh').length,
				unlearned: lines.filter((l) => !l.learned).length,
				record,
				standing: quizStanding(lines, record, now)
			};
		})
	);
	type Card = (typeof cards)[number];
	const renewal = (c: Card) => c.standing.status === 'retake';
	const days = $derived(streak(progress.days, now));

	/** Quizzes that can be taken now: open for a first or a next pass, or due for a renewal. */
	const quizzes = $derived(
		cards.filter((c) => c.standing.status === 'ready' || c.standing.status === 'retake')
	);

	const when = (c: Card) => ago(c.standing.since ?? 0, c.record?.passedAt ?? now);
	/** The quiz came open today, not on some earlier day. */
	const today = (c: Card) => c.standing.on !== undefined && daysBetween(c.standing.on, now) === 0;

	function quizKicker(c: Card): string {
		const { passes } = c.standing;
		if (c.standing.status === 'retake')
			return `${passes === QUIZ_PASSES ? 'Mastered' : 'Last renewed'} ${when(c)}`;
		const open = today(c) ? 'Opens today' : 'Open';
		return passes === 0
			? `${open} · first try`
			: `${open} · try for pass ${passes + 1} of ${QUIZ_PASSES}`;
	}

	function quizBody(c: Card): string {
		const { passes, next } = c.standing;
		const all = `${NumberWord(Math.min(c.opening.lines.length, QUIZ_MAX))} clean scenarios today`;
		if (c.standing.status === 'retake')
			return `The quiz is open again. A pass makes the mastery stand for ${next} days.`;
		if (passes === 0) return `Every line is learned. ${all} is the first pass.`;
		const passed = `You passed it ${times(passes)}, ${passes > 1 ? 'last ' : ''}${when(c)}.`;
		return passes + 1 === QUIZ_PASSES
			? `${passed} ${all} masters it.`
			: `${passed} ${all} makes it ${numberWord(passes + 1)}.`;
	}

	/** The one line about the quiz at the foot of an opening's card. */
	function quizLine(c: Card): { text: string; style: string } {
		const { status, passes, days: wait, on = now } = c.standing;
		switch (status) {
			case 'locked':
				return {
					text: `Quiz locked · ${count(c.unlearned, 'line')} to learn`,
					style: 'text-ink-mute'
				};
			case 'ready':
				return {
					text: `Quiz open${today(c) ? ' today' : ''} · ${passes ? `passed ${passes} of ${QUIZ_PASSES}` : 'no passes yet'}`,
					style: 'text-pine-deep'
				};
			case 'waiting':
				return {
					text: `Quiz passed ${passes} of ${QUIZ_PASSES} · opens ${opensWhen(wait, on)}`,
					style: 'text-pine-deep'
				};
			case 'mastered':
				return { text: `Mastered · stands ${standsFor(wait, on)}`, style: 'text-pine-deep' };
			case 'retake':
				return { text: 'Mastered · time to renew', style: 'text-amber-deep' };
		}
	}

	function note(c: Card): string {
		const parts = [count(c.opening.lines.length, 'line')];
		if (c.refresh) parts.push(`${c.refresh} to refresh`);
		if (c.fresh) parts.push(`${c.fresh} new`);
		if (!c.unlearned && !c.refresh && !c.fresh) parts.push('all learned');
		return parts.join(' · ');
	}
</script>

<main class="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 py-10 sm:px-8">
	<section class="flex flex-col gap-3">
		<h1 class="max-w-3xl font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-6xl">
			Learn chess openings by understanding them.
		</h1>
		<p class="max-w-xl text-lg text-ink-soft">
			Short lessons for players rated around 1000. Every move comes with its reason, and you
			practice until you can play it from memory.
		</p>
		{#if days > 0}
			<p class="text-[15px] font-semibold text-pine-deep">{days}-day streak</p>
		{/if}
	</section>

	{#if quizzes.length}
		<section class="flex flex-col gap-4">
			<h2 class="font-display text-2xl font-bold">Quizzes</h2>
			<div class="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-5">
				{#each quizzes as c (c.opening.id)}
					<div
						class="flex flex-wrap items-center gap-x-[18px] gap-y-3 rounded-[18px] bg-paper px-[22px] py-5 {renewal(
							c
						)
							? 'border border-line'
							: 'border-2 border-pine'}"
					>
						<div class="min-w-0 flex-[1_1_240px]">
							<p
								class="flex flex-wrap items-center gap-2 text-[13px] font-semibold {renewal(c)
									? 'text-ink-mute'
									: 'text-pine-deep'}"
							>
								{#if renewal(c)}
									<span class="rounded-full bg-amber-wash px-[9px] py-[3px] text-amber-deep">
										Renew
									</span>
								{/if}
								{quizKicker(c)}
							</p>
							<p class="mt-1 text-[19px] font-bold">
								{c.opening.name}{renewal(c) ? '' : ' quiz'}
							</p>
							<p class="mt-1 text-sm leading-[1.45] text-ink-mute">{quizBody(c)}</p>
						</div>
						<a
							href={resolve('/openings/[opening]/quiz', { opening: c.opening.id })}
							class="flex h-12 items-center justify-center rounded-xl px-5 text-[15px] font-semibold {renewal(
								c
							)
								? 'border border-line-strong text-ink hover:bg-mist'
								: 'bg-pine text-white hover:bg-pine-deep'}"
						>
							Start the quiz
						</a>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<section class="flex flex-col gap-4">
		<h2 class="font-display text-2xl font-bold">Openings</h2>
		<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
			{#each cards as c (c.opening.id)}
				<a
					href={resolve('/openings/[opening]', { opening: c.opening.id })}
					class="flex flex-col gap-3.5 rounded-[18px] border border-line bg-paper p-[22px] text-ink hover:border-line-strong"
				>
					<div class="flex items-start justify-between gap-3">
						<div>
							<p class="text-[19px] font-bold">{c.opening.name}</p>
							<p class="text-sm text-ink-mute">
								You play {c.opening.side === 'white' ? 'White' : 'Black'}
							</p>
						</div>
						<p class="text-right">
							<b class="block font-display text-3xl leading-none font-bold text-pine">{c.pct}%</b>
							<span class="text-xs text-ink-mute">line score</span>
						</p>
					</div>
					<p class="text-[15px] leading-snug text-ink-soft">{c.opening.summary}</p>
					<!-- One segment for each line, filled as far as its score. -->
					<div class="flex gap-1" aria-hidden="true">
						{#each c.bars as bar (bar.id)}
							<span class="h-2 flex-1 overflow-hidden rounded bg-track">
								<i
									class="block h-full {bar.pct < 70 ? 'bg-pine-faded' : 'bg-pine'}"
									style:width="{bar.pct}%"
								></i>
							</span>
						{/each}
					</div>
					<p class="text-sm text-ink-mute">{note(c)}</p>
					<p class="border-t border-[#eef1ee] pt-2.5 text-[13px] font-semibold {quizLine(c).style}">
						{quizLine(c).text}
					</p>
				</a>
			{/each}
		</div>
	</section>
</main>

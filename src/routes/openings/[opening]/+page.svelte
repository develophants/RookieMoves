<script lang="ts">
	import { resolve } from '$app/paths';
	import { pliesOf, triggerOf } from '#lib/lessons/index.ts';
	import {
		inDays,
		passesOf,
		QUIZ_PASSES,
		quizGap,
		quizOpensIn,
		quizStatus,
		type QuizStatus
	} from '#lib/progress/quiz.ts';
	import { openingScore, score, statusOf, type Status } from '#lib/progress/scoring.ts';
	import { progress } from '#lib/progress/store.svelte.ts';
	import Ring from '#lib/ui/Ring.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const opening = $derived(data.opening);
	const now = Date.now();

	const STATUS_LABEL: Record<Status, string> = {
		new: 'New',
		fresh: 'Fresh',
		refresh: 'Refresh',
		mastered: 'Mastered'
	};
	const STATUS_STYLE: Record<Status, string> = {
		new: 'bg-paper text-ink-soft ring-1 ring-inset ring-line-strong',
		fresh: 'bg-pine-wash text-pine-deep',
		refresh: 'bg-amber-wash text-amber-deep',
		mastered: 'bg-pine-wash text-pine-deep'
	};

	const rows = $derived(
		opening.lines.map((line) => {
			const p = progress.line(opening.id, line.id);
			return {
				line,
				trigger: triggerOf(opening, line),
				pct: score(p, now),
				status: statusOf(p, now)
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
	const started = $derived(rows.filter((r) => r.status !== 'new').length);

	const saved = $derived(opening.lines.map((l) => progress.line(opening.id, l.id)));
	const quiz = $derived(progress.quiz(opening.id));
	const passes = $derived(passesOf(quiz));
	/** Lines still to go through Learn. The quiz and its prep wait for all of them. */
	const unlearned = $derived(saved.filter((l) => !l.learned).length);
	const quizState = $derived(quizStatus(saved, quiz, now));
	/** When the quiz opens again, in words. Only meaningful while it is closed after a pass. */
	const opens = $derived(inDays(quizOpensIn(quiz, now)));
	const quizText = $derived(
		{
			locked: '',
			ready:
				passes > 0
					? 'The quiz is open again. Each pass makes the wait before the next one longer.'
					: `The opponent picks a line at random and you are not told which. No hints. Pass it ${QUIZ_PASSES} times, on different days, to master the opening.`,
			waiting: `The next try opens ${opens}. Each pass makes the wait before the next one longer.`,
			mastered: `It stands until the quiz opens again, ${opens}. Passing it then renews the mastery for longer.`,
			retake: `Time to renew. Pass the quiz again and this opening stays mastered for another ${quizGap(passes + 1)} days.`
		}[quizState]
	);
	const QUIZ_BUTTON: Record<QuizStatus, string> = {
		locked: '',
		ready: 'Take the quiz',
		waiting: '',
		mastered: '',
		retake: 'Renew your mastery'
	};

	const next = $derived(
		rows.find((r) => r.status === 'refresh') ?? rows.find((r) => r.status === 'new') ?? rows[0]
	);
	const nextLabel = $derived(
		next.status === 'refresh'
			? 'Refresh a line'
			: next.status === 'new'
				? 'Learn the next line'
				: 'Practice'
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
									<Ring pct={r.pct} status={r.status} />
									<div class="min-w-0 flex-1">
										<p class="flex flex-wrap items-baseline gap-2">
											<span
												class="rounded-md bg-[#eef1ee] px-2 py-0.5 text-sm font-bold tabular-nums"
											>
												{r.trigger}
											</span>
											<span class="font-bold">{r.line.title}</span>
										</p>
										<p class="mt-0.5 text-sm text-ink-mute">{r.line.summary}</p>
									</div>
									<span
										class="rounded-full px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap {STATUS_STYLE[
											r.status
										]}"
									>
										{STATUS_LABEL[r.status]}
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
				<Ring pct={overall} status={started ? 'fresh' : 'new'} size={84} />
				<div>
					<p class="text-[17px] font-bold">Opening mastery</p>
					<p class="mt-0.5 text-sm leading-snug text-ink-mute">
						{started} of {rows.length} lines started. 100% means every line clean on Hard.
					</p>
				</div>
			</div>
			<a
				href={resolve('/openings/[opening]/[line]', { opening: opening.id, line: next.line.id })}
				class="flex h-13 items-center justify-center rounded-xl bg-pine font-semibold text-white hover:bg-pine-deep"
			>
				{nextLabel}
			</a>
		</section>
		<section class="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-6">
			<div class="flex items-baseline justify-between gap-3">
				<p class="text-[17px] font-bold">Opening quiz</p>
				{#if quizState === 'locked'}
					<span
						class="rounded-full bg-paper px-2.5 py-1 text-[13px] font-semibold text-ink-soft ring-1 ring-line-strong ring-inset"
					>
						Locked
					</span>
				{:else if quizState === 'retake'}
					<span
						class="rounded-full bg-amber-wash px-2.5 py-1 text-[13px] font-semibold text-amber-deep"
					>
						Renew
					</span>
				{:else if passes > 0}
					<span
						class="rounded-full bg-pine-wash px-2.5 py-1 text-[13px] font-semibold text-pine-deep"
					>
						{quizState === 'mastered' ? 'Mastered' : `Passed ${passes} of ${QUIZ_PASSES}`}
					</span>
				{/if}
			</div>
			<p class="text-sm leading-snug text-ink-mute">
				{#if quizState === 'locked'}
					The final test: mixed lines and no hints. It opens when you have been through every line
					in Learn.
					{unlearned === 1 ? 'One line' : `${unlearned} lines`} to go.
				{:else}
					{quizText}
					{#if quiz && quizState === 'ready' && quiz.clean < quiz.total}
						Last time: {quiz.clean} of {quiz.total} clean.
					{/if}
				{/if}
			</p>
			{#if QUIZ_BUTTON[quizState]}
				<a
					href={resolve('/openings/[opening]/quiz', { opening: opening.id })}
					class="flex h-12 items-center justify-center rounded-xl border border-line-strong bg-paper font-semibold text-ink hover:bg-mist"
				>
					{QUIZ_BUTTON[quizState]}
				</a>
			{/if}
			<div class="mt-1 flex flex-col gap-3 border-t border-line pt-4">
				<p class="text-[15px] font-bold">Quiz prep</p>
				<p class="text-sm leading-snug text-ink-mute">
					{#if quizState === 'locked'}
						The same mixed lines as a study session, with hints. It opens together with the quiz.
					{:else}
						The same mixed lines as a study session. Hints are free and nothing is scored.
					{/if}
				</p>
				{#if quizState !== 'locked'}
					<a
						href={resolve('/openings/[opening]/quiz/prep', { opening: opening.id })}
						class="flex h-12 items-center justify-center rounded-xl border border-line-strong bg-paper font-semibold text-ink hover:bg-mist"
					>
						Start quiz prep
					</a>
				{/if}
			</div>
		</section>
		<section class="flex flex-col gap-2.5 px-2 text-sm text-ink-soft">
			<p class="text-[15px] font-bold text-ink">Reading the map</p>
			<p class="flex items-center gap-2">
				<span class="rounded-md bg-pine-wash px-2 py-0.5 text-[13px] font-semibold text-pine-deep">
					2. Nf3
				</span>your move
			</p>
			<p class="flex items-center gap-2">
				<span class="rounded-md bg-[#eef1ee] px-2 py-0.5 text-[13px] font-semibold">
					Nc6
				</span>opponent’s move
			</p>
			<p class="leading-normal">
				<b class="text-amber-deep">Refresh</b> appears when a line hasn’t been played for a while. It
				is a suggestion, never a deadline.
			</p>
		</section>
	</aside>
</main>

<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import Board from '#lib/board/Board.svelte';
	import { legalMoves, type Shape } from '#lib/board/moves.ts';
	import { commonPlies, pliesOf, type Opening, type Ply } from '#lib/lessons/index.ts';
	import {
		askEngine,
		classify,
		type Alternative,
		type Mistake,
		type Played
	} from '#lib/lessons/judge.ts';
	import {
		inDays,
		passesOf,
		pickScenarios,
		QUIZ_PASSES,
		quizGap,
		quizOpensIn,
		quizStatus
	} from '#lib/progress/quiz.ts';
	import { isDue, score, type MoveResult } from '#lib/progress/scoring.ts';
	import { progress } from '#lib/progress/store.svelte.ts';
	import Feedback from '#lib/ui/Feedback.svelte';
	import RichText from '#lib/ui/RichText.svelte';
	import { CARD, EYEBROW, HEADING, HINT_BOX, PRIMARY, QUIET, SECONDARY } from '#lib/ui/styles.ts';

	/**
	 * The opening quiz. With `prep` it is quiz prep instead: the same mixed
	 * scenarios as a study session, where hints are free and nothing is scored.
	 */
	let { opening, prep = false }: { opening: Opening; prep?: boolean } = $props();

	/** How one scenario went, shown on the results screen. */
	interface Outcome {
		lineId: string;
		title: string;
		misses: number;
		/** Moves played right after a hint. Only prep has hints. */
		helped: number;
		before: number;
		after: number;
	}

	type Phase =
		| { kind: 'intro' }
		| { kind: 'ask' }
		| { kind: 'correct' }
		| { kind: 'checking'; move: Played }
		| Mistake
		| Alternative
		/** A scenario has ended and the next has not started. */
		| { kind: 'between' }
		| { kind: 'results' };

	const me = $derived(opening.side === 'white' ? 'White' : 'Black');
	const them = $derived(opening.side === 'white' ? 'Black' : 'White');

	/** Lines still to be taken through Learn. The quiz and its prep stay locked until there are none. */
	const unlearned = untrack(() =>
		opening.lines.filter((l) => !progress.line(opening.id, l.id).learned)
	);
	const status = untrack(() =>
		quizStatus(
			opening.lines.map((l) => progress.line(opening.id, l.id)),
			progress.quiz(opening.id),
			Date.now()
		)
	);
	/** The quiz was passed and has not come open again yet. Each pass closes it for longer. */
	const closed = untrack(() => !prep && (status === 'waiting' || status === 'mastered'));
	const takenBefore = untrack(() => progress.quiz(opening.id) !== undefined);

	/** The quiz's lines, in the order they are asked. */
	let order = $state<string[]>([]);
	/** The scenario being played, counting from 0. */
	let n = $state(0);
	let plies = $state.raw<Ply[]>([]);
	let at = $state(0);
	let phase = $state<Phase>({ kind: 'intro' });
	/** Help on the move being asked: 0, 1 (the idea, in prep) or 2 (the move is drawn). */
	let hints = $state(0);
	let flipped = $state(false);
	let outcomes = $state<Outcome[]>([]);
	let missed = false;
	let results: MoveResult[] = [];
	/** Bumped whenever the quiz moves on, so late timers and engine answers are dropped. */
	let token = 0;

	onDestroy(() => token++);

	const asked = $derived(plies[at]);
	const before = $derived(at > 0 ? plies[at - 1] : undefined);
	const moveNumber = $derived(asked ? Math.floor(asked.index / 2) + 1 : 1);
	const revealed = $derived(hints >= 2);
	const spotless = (o: Outcome) => !o.misses && !o.helped;
	const clean = $derived(outcomes.filter(spotless).length);
	/** Every scenario of the finished session was clean. */
	const all = $derived(clean === outcomes.length);
	/** The scenario that has just ended. */
	const ended = $derived(outcomes[n]);
	const record = $derived(progress.quiz(opening.id));
	const passes = $derived(passesOf(record));
	/** When the quiz opens again, in words. Only meaningful while it is closed. */
	const opens = $derived(inDays(quizOpensIn(record, Date.now())));
	/** Days the latest pass keeps the quiz closed, which is how long a mastery stands. */
	const gap = $derived(quizGap(passes));
	const playing = $derived(
		phase.kind !== 'intro' && phase.kind !== 'between' && phase.kind !== 'results'
	);

	/** How a scenario went, in a word or two. */
	function tally(o: Outcome): string {
		if (o.misses) return o.misses === 1 ? '1 miss' : `${o.misses} misses`;
		if (o.helped) return o.helped === 1 ? '1 hint' : `${o.helped} hints`;
		return 'Clean';
	}

	function start() {
		const now = Date.now();
		order = pickScenarios(
			opening.lines.map((l) => {
				const p = progress.line(opening.id, l.id);
				return { id: l.id, score: score(p, now), due: isDue(p, now) };
			})
		);
		outcomes = [];
		begin(0);
	}

	function begin(index: number) {
		token++;
		n = index;
		const line = opening.lines.find((l) => l.id === order[index])!;
		plies = pliesOf(opening, line);
		// The first scenario is played from move 1. Later ones start where the lines split.
		const from = index === 0 ? 0 : commonPlies(opening);
		const first = plies.findIndex((p) => p.index >= from && p.mine);
		at = first === -1 ? plies.findIndex((p) => p.mine) : first;
		results = [];
		missed = false;
		hints = 0;
		phase = { kind: 'ask' };
	}

	function onmove(from: string, to: string) {
		if (phase.kind !== 'ask') return;
		const p = asked;
		const verdict = classify(p, from, to);
		if (verdict.kind === 'correct') return correct();
		if (verdict.kind !== 'unknown') return settle(verdict);

		const id = ++token;
		phase = { kind: 'checking', move: verdict.move };
		void askEngine(p, verdict.move, them).then((answer) => {
			if (id === token) settle(answer);
		});
	}

	function settle(verdict: Mistake | Alternative) {
		if (verdict.kind === 'mistake') missed = true;
		phase = verdict;
	}

	function correct() {
		results.push({ hints, missed });
		phase = { kind: 'correct' };
		const id = ++token;
		setTimeout(
			() => {
				if (id !== token) return;
				if (at + 2 >= plies.length) return finishScenario();
				at += 2;
				missed = false;
				hints = 0;
				phase = { kind: 'ask' };
			},
			// Prep shows why the move was right, which takes longer to read.
			prep ? 1400 : 700
		);
	}

	/** A quiz scenario counts as a Hard run of its line. A prep scenario counts for nothing. */
	function finishScenario() {
		const line = opening.lines.find((l) => l.id === order[n])!;
		const was = score(progress.line(opening.id, line.id), Date.now());
		if (!prep) progress.finishRun(opening.id, line.id, 'hard', results);
		outcomes.push({
			lineId: line.id,
			title: line.title,
			misses: results.filter((r) => r.missed).length,
			helped: results.filter((r) => !r.missed && r.hints > 0).length,
			before: was,
			after: score(progress.line(opening.id, line.id), Date.now())
		});
		if (n + 1 < order.length) {
			phase = { kind: 'between' };
			return;
		}
		if (prep) progress.studied();
		else progress.finishQuiz(opening.id, outcomes.filter(spotless).length, outcomes.length);
		phase = { kind: 'results' };
	}

	function takeBack() {
		token++;
		phase = { kind: 'ask' };
	}

	/** Draws the lesson move, which the learner then plays to go on. In the quiz it counts as a miss. */
	function reveal() {
		token++;
		if (!prep) missed = true;
		hints = 2;
		phase = { kind: 'ask' };
	}

	interface View {
		fen: string;
		lastMove?: [string, string];
		dests?: Map<string, string[]>;
		shapes: Shape[];
		squares: Record<string, string>;
		label: string;
	}

	const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

	const view = $derived.by((): View => {
		const p = asked;
		if (!p || phase.kind === 'intro') {
			return { fen: START, shapes: [], squares: {}, label: 'The starting position.' };
		}
		switch (phase.kind) {
			case 'ask': {
				const shapes: Shape[] = [];
				if (revealed) shapes.push({ from: p.from, to: p.to, brush: 'hint' });
				else if (hints === 1) shapes.push({ from: p.from, brush: 'hint' });
				return {
					fen: p.fenBefore,
					lastMove: before && [before.from, before.to],
					// Once the move is drawn, it is the only one the board accepts.
					dests: revealed ? new Map([[p.from, [p.to]]]) : legalMoves(p.fenBefore),
					shapes,
					squares: {},
					label: `${me} to move${before ? ` after ${before.label}` : ''}.`
				};
			}
			case 'correct':
				return {
					fen: p.fenAfter,
					lastMove: [p.from, p.to],
					shapes: [],
					squares: { [p.from]: 'good', [p.to]: 'good' },
					label: `You played ${p.label}, the lesson move.`
				};
			case 'between':
			case 'results': {
				const last = plies[plies.length - 1];
				return {
					fen: last.fenAfter,
					lastMove: [last.from, last.to],
					shapes: [],
					squares: {},
					label: `Final position after ${last.label}.`
				};
			}
			default: {
				const m = phase.move;
				const mark = phase.kind === 'mistake' ? 'wrong' : phase.kind === 'alt' ? 'alt' : '';
				return {
					fen: m.fen,
					lastMove: [m.from, m.to],
					shapes:
						phase.kind === 'mistake'
							? [
									...phase.arrows.map((a) => ({ from: a.from, to: a.to, brush: a.kind })),
									...phase.marks.map((k) => ({ from: k.square, brush: k.kind }))
								]
							: [],
					squares: mark ? { [m.from]: mark, [m.to]: mark } : {},
					label: `You played ${m.label}.`
				};
			}
		}
	});

	const overview = $derived(resolve('/openings/[opening]', { opening: opening.id }));
	const quizHref = $derived(resolve('/openings/[opening]/quiz', { opening: opening.id }));
	const prepHref = $derived(resolve('/openings/[opening]/quiz/prep', { opening: opening.id }));
</script>

<main
	class="mx-auto flex max-w-[1360px] flex-wrap items-start justify-center gap-6 px-3 py-5 sm:gap-8 sm:px-8"
>
	<!-- As on the lesson screen, the board stays put beside the panel. -->
	<section
		aria-label="Board"
		class="flex min-w-0 flex-[999_1_480px] justify-center lg:sticky lg:top-5"
	>
		<div class="flex w-full max-w-[min(720px,max(320px,calc(100dvh-12rem)))] flex-col gap-2.5">
			<div class="flex h-7 items-center gap-2.5 text-[15px]">
				<span
					class="size-3.5 rounded-full {opening.side === 'white'
						? 'bg-[#1f2a26]'
						: 'bg-white ring-2 ring-[#1f2a26] ring-inset'}"
				></span>
				<b class="font-semibold">{them}</b>
				<span class="text-ink-mute">picks the line</span>
			</div>
			<Board
				fen={view.fen}
				orientation={flipped === (opening.side === 'white') ? 'black' : 'white'}
				lastMove={view.lastMove}
				dests={view.dests}
				shapes={view.shapes}
				squares={view.squares}
				label={view.label}
				{onmove}
			/>
			<div class="flex h-7 items-center gap-2.5 text-[15px]">
				<span
					class="size-3.5 rounded-full {opening.side === 'white'
						? 'bg-white ring-2 ring-[#1f2a26] ring-inset'
						: 'bg-[#1f2a26]'}"
				></span>
				<b class="font-semibold">You</b>
				<span class="text-ink-mute">playing {me}</span>
				<span class="flex-1"></span>
				<button
					type="button"
					class="p-2 text-sm text-ink-mute hover:text-ink"
					onclick={() => (flipped = !flipped)}
				>
					Flip board
				</button>
			</div>
		</div>
	</section>

	<aside class="flex w-full max-w-[720px] flex-[1_1_340px] flex-col gap-4 lg:max-w-[440px]">
		<div class={CARD}>
			<div>
				<a href={overview} class="text-[13px] font-semibold text-ink-mute hover:text-ink">
					‹ {opening.name}
				</a>
				<h1 class="mt-1 font-display text-3xl leading-tight font-bold">
					{opening.name}
					{prep ? 'quiz prep' : 'quiz'}
				</h1>
			</div>
			{#if order.length}
				<div class="flex items-center gap-3 text-[13px] font-semibold text-ink-mute">
					<span class="whitespace-nowrap">
						{phase.kind === 'results' ? 'Finished' : `Scenario ${n + 1} of ${order.length}`}
					</span>
					<span class="flex flex-1 gap-1" aria-hidden="true">
						{#each order as id, i (id)}
							<i
								class="h-1.5 flex-1 rounded-full {i < outcomes.length
									? spotless(outcomes[i])
										? 'bg-pine'
										: 'bg-amber'
									: i === n && playing
										? 'bg-pine-faded'
										: 'bg-track'}"
							></i>
						{/each}
					</span>
				</div>
			{/if}
		</div>

		<!-- On a phone this sits right under the board, above the title. -->
		<div class="flex flex-col gap-4 max-md:order-first">
			{#if unlearned.length}
				<div class={CARD}>
					<p class={EYEBROW}>Locked</p>
					<h2 class={HEADING}>Learn every line first</h2>
					<p class="text-[17px] leading-relaxed text-ink-soft">
						{prep ? 'Quiz prep' : 'The quiz'} mixes all of this opening’s lines, so it opens once you
						have been through each one in Learn. Still to go:
					</p>
					<ul class="flex flex-col gap-1.5">
						{#each unlearned as l (l.id)}
							<li>
								<a
									href={resolve('/openings/[opening]/[line]', { opening: opening.id, line: l.id })}
									class="font-semibold text-pine hover:text-pine-deep"
								>
									{l.title} ›
								</a>
							</li>
						{/each}
					</ul>
				</div>
			{:else if closed && phase.kind === 'intro'}
				<div class={CARD}>
					<p class={EYEBROW}>Opens {opens}</p>
					<h2 class={HEADING}>
						{passes >= QUIZ_PASSES ? 'Mastered' : `Passed ${passes} of ${QUIZ_PASSES}`}
					</h2>
					<p class="text-[17px] leading-relaxed text-ink-soft">
						{#if passes >= QUIZ_PASSES}
							This opening is mastered. That stands until the quiz opens again, {opens}. Passing it
							then renews the mastery for longer.
						{:else}
							You passed the quiz. Each pass has to wait a little longer than the last, so the next
							try opens {opens}.
						{/if}
					</p>
				</div>
				<a href={prepHref} class="{SECONDARY} self-stretch">Study with quiz prep</a>
			{:else if phase.kind === 'intro'}
				<div class={CARD}>
					{#if prep}
						<p class={EYEBROW}>Quiz prep</p>
						<h2 class={HEADING}>A study session</h2>
						<p class="text-[17px] leading-relaxed text-ink-soft">
							{them} will pick a line at random, and you won’t be told which, just like the quiz. Here
							you can ask for a hint on any move.
						</p>
						<p class="text-sm text-ink-mute">
							Nothing here is scored, so try each move from memory before you ask.
						</p>
					{:else}
						<p class={EYEBROW}>Opening quiz</p>
						<h2 class={HEADING}>Which line is it?</h2>
						<p class="text-[17px] leading-relaxed text-ink-soft">
							{them} will pick a line at random, and you won’t be told which. Watch {them}’s moves
							and play what you learned for them. There are no hints.
						</p>
						<p class="text-sm text-ink-mute">
							Each scenario counts as a Hard run of its line. A wrong move shows you the right one
							and counts as a miss.
							{#if status === 'retake'}
								Pass it to keep this opening mastered. Each renewal lasts longer than the one
								before.
							{:else}
								Pass the quiz {QUIZ_PASSES} times, on different days, to master the opening.
							{/if}
						</p>
					{/if}
				</div>
				<button type="button" class={PRIMARY} onclick={start}>
					{prep ? 'Start quiz prep' : takenBefore ? 'Take the quiz again' : 'Start the quiz'}
				</button>
			{:else if phase.kind === 'ask'}
				<div class={CARD}>
					<p class={EYEBROW}>Your move · Scenario {n + 1}</p>
					<h2 class={HEADING}>Find {me}’s move {moveNumber}</h2>
					{#if before}
						<p class="text-[17px] text-ink-soft">{them} played {before.label}.</p>
					{/if}
					{#if prep && hints >= 1 && asked.step.hint}
						<div class={HINT_BOX}>
							<b>Hint.</b>
							{asked.step.hint}
						</div>
					{/if}
					{#if revealed}
						<div class={HINT_BOX}>
							The move is <b>{asked.label}</b>. Play it to continue.
						</div>
					{:else if prep}
						<p class="text-sm text-ink-mute">Try it from memory first. Hints cost nothing here.</p>
					{:else}
						<p class="text-sm text-ink-mute">
							No hints in the quiz. Play what you learned for this position.
						</p>
					{/if}
				</div>
				{#if !revealed}
					{#if prep}
						<button type="button" class={SECONDARY} onclick={() => hints++}>
							{hints === 0 ? 'Give me a hint' : 'Show the move'}
						</button>
					{:else}
						<button type="button" class={QUIET} onclick={reveal}>
							Show the move (counts as a miss)
						</button>
					{/if}
				{/if}
			{:else if phase.kind === 'correct'}
				<div class="overflow-hidden rounded-2xl border border-line bg-paper">
					<div class="bg-pine-wash px-6 py-3 font-bold text-pine-deep">Correct</div>
					<div class="flex flex-col gap-2.5 px-6 pt-4 pb-5">
						<h2 class={HEADING}>{asked.label}</h2>
						{#if prep}
							<p class="text-lg leading-relaxed"><RichText text={asked.step.why} /></p>
						{/if}
					</div>
				</div>
			{:else if phase.kind === 'checking'}
				<Feedback verdict={phase} />
			{:else if phase.kind === 'mistake'}
				<Feedback verdict={phase} />
				{#if prep}
					<button type="button" class={PRIMARY} onclick={takeBack}>Take back and try again</button>
					<button type="button" class={SECONDARY} onclick={reveal}>Show the lesson move</button>
				{:else}
					<button type="button" class={PRIMARY} onclick={reveal}>
						Take back and show the move
					</button>
				{/if}
			{:else if phase.kind === 'alt'}
				<Feedback verdict={phase} />
				<button type="button" class={PRIMARY} onclick={takeBack}>
					Take back and play the lesson move
				</button>
			{:else if phase.kind === 'between'}
				<div class={CARD}>
					<p class={EYEBROW}>Scenario {n + 1} of {order.length} done</p>
					<h2 class={HEADING}>
						{ended.misses
							? 'Got there in the end.'
							: ended.helped
								? 'Got there with a hint.'
								: 'Clean.'}
					</h2>
					<p class="text-[17px] leading-relaxed text-ink-soft">
						{#if ended.misses}
							{ended.misses === 1 ? 'One miss' : `${ended.misses} misses`} in that one.
						{:else if ended.helped}
							{ended.helped === 1 ? 'A hint on one move' : `Hints on ${ended.helped} moves`} in that one.
						{:else}
							No misses in that one.
						{/if}
						{#if prep}
							That was <b class="text-ink">{ended.title}</b>.
						{:else}
							The line’s name is on the results screen.
						{/if}
					</p>
				</div>
				<button type="button" class={PRIMARY} onclick={() => begin(n + 1)}>Next scenario</button>
			{:else if phase.kind === 'results'}
				<div class={CARD}>
					<p class={EYEBROW}>{prep ? 'Quiz prep' : 'Quiz results'}</p>
					<h2 class={HEADING}>
						{#if prep}
							{all ? 'All clean.' : 'Study session done.'}
						{:else if all}
							{passes > QUIZ_PASSES
								? 'Mastery renewed.'
								: passes === QUIZ_PASSES
									? 'Opening mastered.'
									: 'Quiz passed.'}
						{:else}
							{clean} of {outcomes.length} clean.
						{/if}
					</h2>
					<p class="text-[15px] leading-normal text-ink-soft">
						{#if prep && all}
							Every scenario without a hint or a miss, which is what the quiz asks for. Nothing here
							was scored.
						{:else if prep}
							Nothing here was scored. The lines below with a hint or a miss are the ones to look at
							again.
						{:else if all && passes > QUIZ_PASSES}
							It stands for {gap} days this time. Then the quiz opens again, and each renewal lasts longer
							than the one before.
						{:else if all && passes === QUIZ_PASSES}
							{QUIZ_PASSES} passes, each after a longer wait. The mastery stands for {gap} days, then
							the quiz opens again so you can renew it. Each renewal lasts longer than the one before.
						{:else if all}
							That is pass {passes} of {QUIZ_PASSES}. The next try opens {opens}: each pass has to
							wait a little longer than the last.
						{:else}
							Pass the quiz by playing every scenario without a miss. The lines below with a miss
							are the ones to drill.
						{/if}
					</p>
					<ul class="flex flex-col gap-2">
						{#each outcomes as o (o.lineId)}
							<li class="flex items-center gap-3 rounded-xl bg-mist px-3.5 py-2.5">
								<span
									class="rounded-full px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap {spotless(
										o
									)
										? 'bg-pine-wash text-pine-deep'
										: 'bg-amber-wash text-amber-deep'}"
								>
									{tally(o)}
								</span>
								<a
									href={resolve('/openings/[opening]/[line]', {
										opening: opening.id,
										line: o.lineId
									})}
									class="min-w-0 flex-1 font-semibold hover:text-pine"
								>
									{o.title}
								</a>
								{#if !prep}
									<b class="text-sm whitespace-nowrap tabular-nums">{o.before}% → {o.after}%</b>
								{/if}
							</li>
						{/each}
					</ul>
				</div>
				{#if prep}
					<button type="button" class={PRIMARY} onclick={start}>Go again</button>
					<!-- Only while the quiz is open. After a pass it is closed for a while. -->
					{#if status === 'ready' || status === 'retake'}
						<a href={quizHref} class="{SECONDARY} self-stretch">Take the quiz</a>
					{/if}
				{:else if !all}
					<button type="button" class={PRIMARY} onclick={start}>Take the quiz again</button>
				{:else}
					<a href={prepHref} class="{SECONDARY} self-stretch">Study with quiz prep</a>
				{/if}
				<a href={overview} class="{SECONDARY} self-stretch">Back to {opening.name}</a>
			{/if}
		</div>
	</aside>
</main>

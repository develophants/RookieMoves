<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import Board from '#lib/board/Board.svelte';
	import { legalMoves, type Shape } from '#lib/board/moves.ts';
	import { tapChecks } from '#lib/lessons/checks.ts';
	import {
		pendingChip,
		pliesOf,
		type Arrow,
		type Line,
		type Mark,
		type Opening
	} from '#lib/lessons/index.ts';
	import {
		askEngine,
		classify,
		type Alternative,
		type Mistake,
		type Played
	} from '#lib/lessons/judge.ts';
	import {
		accuracyOf,
		LEVEL_CAP,
		LEVEL_NAME,
		LEVELS,
		openingScore,
		runScore,
		score,
		suggestedLevel,
		type Level,
		type MoveResult
	} from '#lib/progress/scoring.ts';
	import { passesOf, QUIZ_MAX, QUIZ_PASSES } from '#lib/progress/quiz.ts';
	import { progress } from '#lib/progress/store.svelte.ts';
	import Feedback from '#lib/ui/Feedback.svelte';
	import RichText from '#lib/ui/RichText.svelte';
	import Ring from '#lib/ui/Ring.svelte';
	import {
		ACTION,
		ACTION_PREP_OUTLINE,
		CARD,
		EYEBROW,
		HEADING,
		HINT_BOX,
		IDEA_BOX,
		PRIMARY,
		QUIET,
		SECONDARY
	} from '#lib/ui/styles.ts';
	import { numberWord, NumberWord } from '#lib/ui/words.ts';

	let { opening, line }: { opening: Opening; line: Line } = $props();

	type Phase =
		| { kind: 'ask' }
		| { kind: 'correct' }
		| { kind: 'checking'; move: Played }
		| Mistake
		| Alternative
		| {
				kind: 'done';
				run: number;
				right: number;
				hintsUsed: number;
				misses: number;
				before: number;
				after: number;
				/** The opening's line score, which is the average over its lines. */
				openingBefore: number;
				openingAfter: number;
		  };

	/**
	 * Where Learn mode is on the move it is teaching. On the learner's own moves:
	 * `find` (try the move from its idea), `show` (the move is drawn, after a
	 * wrong try or on request), `tap` (a quick question, on some moves), then
	 * `why` (the explanation). The opponent's moves start at `tap` or `why`.
	 */
	type Stage = 'find' | 'show' | 'tap' | 'why';

	const plies = $derived(pliesOf(opening, line));
	const firstMine = $derived(plies.findIndex((p) => p.mine));
	const myMoves = $derived(plies.filter((p) => p.mine).length);
	const me = $derived(opening.side === 'white' ? 'White' : 'Black');
	const them = $derived(opening.side === 'white' ? 'Black' : 'White');

	const saved = untrack(() => progress.line(opening.id, line.id));
	/** A learner on their first line of this opening is also asked about the shared opening moves. */
	const newToOpening = untrack(
		() => !opening.lines.some((l) => progress.line(opening.id, l.id).learned)
	);
	const checks = $derived(tapChecks(plies, line.from, them, newToOpening));

	let mode = $state<'learn' | 'drill'>(saved.learned ? 'drill' : 'learn');
	let level = $state<Level>(suggestedLevel(saved));
	let flipped = $state(false);

	// Learn mode: the move being taught, and how far through it the learner is.
	let learnAt = $state(0);
	let stage = $state<Stage>('why');
	/** The furthest move explained in this pass. Moves up to here are not asked again. */
	let seen = $state(-1);
	/** True when `show` follows a wrong try, not a request. */
	let wrongTry = $state(false);
	/** The learner's answer to the tap check on the move being taught. */
	let tapped = $state<{ square: string; right: boolean } | undefined>();
	/** Learn has just ended on the last line still to learn, which is what opens the quiz. */
	let opened = $state(false);
	/**
	 * Finishing Learn on this line would open the quiz for the first time. Once
	 * it has a pass, a line added later reopens nothing: the quiz keeps its wait.
	 */
	const opensQuiz = $derived(
		passesOf(progress.quiz(opening.id)) === 0 &&
			opening.lines.every((l) => progress.line(opening.id, l.id).learned !== (l.id === line.id))
	);

	// Drill mode: the learner's ply being asked, and how it is going.
	let at = $state(untrack(() => firstMine));
	let phase = $state<Phase>({ kind: 'ask' });
	let hints = $state(0);
	let missed = $state(false);
	let results: MoveResult[] = [];
	/** Bumped whenever the run moves on, so late timers and engine answers are dropped. */
	let token = 0;

	onDestroy(() => token++);

	const shown = $derived(plies[learnAt]);
	const shownBefore = $derived(learnAt > 0 ? plies[learnAt - 1] : undefined);
	const shownNumber = $derived(Math.floor(shown.index / 2) + 1);
	const check = $derived(checks.get(learnAt));
	const asked = $derived(plies[at]);
	const before = $derived(at > 0 ? plies[at - 1] : undefined);
	const moveNumber = $derived(Math.floor(asked.index / 2) + 1);
	const myMoveIndex = $derived(plies.slice(0, at + 1).filter((p) => p.mine).length);
	const answerShown = $derived(hints >= 2);

	function toShapes(arrows: Arrow[] = [], marks: Mark[] = []): Shape[] {
		return [
			...arrows.map((a) => ({ from: a.from, to: a.to, brush: a.kind })),
			...marks.map((m) => ({ from: m.square, brush: m.kind }))
		];
	}

	interface View {
		fen: string;
		lastMove?: [string, string];
		dests?: Map<string, string[]>;
		shapes: Shape[];
		squares: Record<string, string>;
		label: string;
	}

	const view = $derived.by((): View => {
		if (mode === 'learn') {
			const p = shown;
			if (stage === 'find' || stage === 'show') {
				return {
					fen: p.fenBefore,
					lastMove: shownBefore && [shownBefore.from, shownBefore.to],
					// Once the move is drawn, it is the only one the board accepts.
					dests: stage === 'find' ? legalMoves(p.fenBefore) : new Map([[p.from, [p.to]]]),
					shapes: stage === 'show' ? [{ from: p.from, to: p.to, brush: 'move' }] : [],
					squares: {},
					label: `${me} to move${shownBefore ? ` after ${shownBefore.label}` : ''}.`
				};
			}
			// The arrows would answer a tap check, so they wait for the explanation.
			const explained = stage === 'why';
			return {
				fen: p.fenAfter,
				lastMove: [p.from, p.to],
				shapes: explained
					? [
							...(p.mine ? [{ from: p.from, to: p.to, brush: 'move' }] : []),
							...toShapes(p.step.arrows, p.step.marks)
						]
					: [],
				squares: explained && tapped ? { [tapped.square]: tapped.right ? 'good' : 'wrong' } : {},
				label: `Position after ${p.label}.`
			};
		}
		const p = asked;
		switch (phase.kind) {
			case 'ask': {
				const shapes: Shape[] = [];
				if (answerShown) shapes.push({ from: p.from, to: p.to, brush: 'hint' });
				else if (hints === 1) shapes.push({ from: p.from, brush: 'hint' });
				return {
					fen: p.fenBefore,
					lastMove: before && [before.from, before.to],
					dests: legalMoves(p.fenBefore),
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
			case 'done': {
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
					shapes: phase.kind === 'mistake' ? toShapes(phase.arrows, phase.marks) : [],
					squares: mark ? { [m.from]: mark, [m.to]: mark } : {},
					label: `You played ${m.label}.`
				};
			}
		}
	});

	const chips = $derived(
		plies.map((p) => {
			if (mode === 'learn') {
				if (p.index < learnAt) return { text: p.chip, style: 'done' };
				if (p.index > learnAt) {
					// Moves the learner has not reached yet stay hidden, so the list is not a crib sheet.
					return p.index <= seen
						? { text: p.chip, style: 'future' }
						: { text: '···', style: 'hidden' };
				}
				return stage === 'find' || stage === 'show'
					? { text: pendingChip(p), style: 'pending' }
					: { text: p.chip, style: 'current' };
			}
			if (phase.kind === 'done' || p.index < at) return { text: p.chip, style: 'done' };
			if (p.index > at) return { text: '···', style: 'hidden' };
			if (phase.kind === 'correct') return { text: p.chip, style: 'good' };
			if (phase.kind === 'mistake') return { text: phase.move.label, style: 'bad' };
			if (phase.kind === 'alt') return { text: phase.move.label, style: 'alt' };
			return { text: pendingChip(p), style: 'pending' };
		})
	);

	const CHIP: Record<string, string> = {
		done: 'bg-mist text-ink',
		current: 'bg-pine text-white',
		future: 'bg-paper text-[#5f6c66] ring-1 ring-inset ring-line',
		pending: 'bg-paper text-pine ring-[1.5px] ring-inset ring-pine',
		hidden: 'bg-mist text-[#5f6c66]',
		good: 'bg-pine-wash text-pine-deep',
		bad: 'bg-coral-wash text-coral-deep',
		alt: 'bg-idea-wash text-idea-deep'
	};

	/** Moves Learn mode to a move, at the stage that move starts from. */
	function teach(index: number) {
		learnAt = index;
		tapped = undefined;
		wrongTry = false;
		if (index <= seen) stage = 'why';
		else if (plies[index].mine) stage = 'find';
		else explain();
	}

	/** The move is on the board: ask about it if there is a question, then explain it. */
	function explain() {
		if (checks.has(learnAt) && learnAt > seen && !tapped) {
			stage = 'tap';
			return;
		}
		stage = 'why';
		seen = Math.max(seen, learnAt);
	}

	function startLearn() {
		token++;
		opened = false;
		mode = 'learn';
		seen = -1;
		teach(0);
	}

	function learnNext() {
		if (learnAt < plies.length - 1) return teach(learnAt + 1);
		// The quiz opens with the last line learned. Say so before going on to the drill.
		const opens = opensQuiz;
		progress.markLearned(opening.id, line.id);
		if (opens) {
			opened = true;
			return;
		}
		startDrill(suggestedLevel(progress.line(opening.id, line.id)));
	}

	function learnMove(from: string, to: string) {
		if (from === shown.from && to === shown.to) return explain();
		// A wrong try costs nothing in Learn. Draw the move and let them play it.
		wrongTry = true;
		stage = 'show';
	}

	function answerTap(square: string) {
		if (mode !== 'learn' || stage !== 'tap' || !check) return;
		tapped = { square, right: check.squares.includes(square) };
		explain();
	}

	function startDrill(next: Level) {
		token++;
		opened = false;
		level = next;
		mode = 'drill';
		at = firstMine;
		results = [];
		hints = 0;
		missed = false;
		phase = { kind: 'ask' };
	}

	function onmove(from: string, to: string) {
		if (mode === 'learn') {
			if (stage === 'find' || stage === 'show') learnMove(from, to);
			return;
		}
		if (phase.kind !== 'ask') return;
		const p = asked;
		const verdict = classify(p, from, to);
		if (verdict.kind === 'correct') return correct();
		if (verdict.kind !== 'unknown') return settle(verdict);

		// Nobody wrote about this move, so ask the engine.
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
		// The run is saved with its last move, so leaving during the pause loses nothing.
		const done = at + 2 >= plies.length ? finish() : undefined;
		const id = ++token;
		setTimeout(() => {
			if (id !== token) return;
			if (done) {
				phase = done;
				return;
			}
			at += 2;
			hints = 0;
			missed = false;
			phase = { kind: 'ask' };
		}, 1400);
	}

	const openingNow = () =>
		openingScore(
			opening.lines.map((l) => progress.line(opening.id, l.id)),
			Date.now()
		);

	/** Saves the run and gives the page that sums it up. */
	function finish(): Phase {
		const was = score(progress.line(opening.id, line.id), Date.now());
		const openingWas = openingNow();
		progress.finishRun(opening.id, line.id, level, results);
		return {
			kind: 'done',
			run: runScore(level, accuracyOf(results)),
			right: results.filter((r) => !r.missed && r.hints < 2).length,
			hintsUsed: results.reduce((sum, r) => sum + r.hints, 0),
			misses: results.filter((r) => r.missed).length,
			before: was,
			after: score(progress.line(opening.id, line.id), Date.now()),
			openingBefore: openingWas,
			openingAfter: openingNow()
		};
	}

	function takeBack() {
		token++;
		phase = { kind: 'ask' };
	}

	function showLessonMove() {
		token++;
		missed = true;
		hints = 2;
		phase = { kind: 'ask' };
	}

	if (untrack(() => mode) === 'learn') untrack(() => teach(0));

	const nextLevel = $derived(LEVELS[LEVELS.indexOf(level) + 1]);

	/** How much help each level shows. The levels differ in nothing else. */
	const LEVEL_HELP: Record<Level, string> = {
		easy: 'Idea shown',
		medium: 'Idea on request',
		hard: 'Nothing shown'
	};
</script>

<main
	class="mx-auto flex max-w-[1360px] flex-wrap items-start justify-center gap-6 px-3 py-5 sm:gap-8 sm:px-8"
>
	<!--
		Beside the panel the board stays put while the panel scrolls, so going from
		a button at the bottom of the panel back to the board never needs scrolling.
	-->
	<section
		aria-label="Board"
		class="flex min-w-0 flex-[999_1_480px] justify-center lg:sticky lg:top-5"
	>
		<!-- The board never grows taller than the window, so no move needs scrolling. -->
		<div class="flex w-full max-w-[min(720px,max(320px,calc(100dvh-12rem)))] flex-col gap-2.5">
			<div class="flex h-7 items-center gap-2.5 text-[15px]">
				<span
					class="size-3.5 rounded-full {opening.side === 'white'
						? 'bg-[#1f2a26]'
						: 'bg-white ring-2 ring-[#1f2a26] ring-inset'}"
				></span>
				<b class="font-semibold">{them}</b>
				<span class="text-ink-mute">the lesson’s opponent</span>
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
				onselect={answerTap}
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
				<a
					href={resolve('/openings/[opening]', { opening: opening.id })}
					class="text-[13px] font-semibold text-ink-mute hover:text-ink"
				>
					‹ {opening.name}
				</a>
				<h1 class="mt-1 font-display text-3xl leading-tight font-bold">{line.title}</h1>
				<p class="mt-1 text-[15px] leading-snug text-ink-mute">{line.summary}</p>
			</div>
			<div role="group" aria-label="Mode" class="grid grid-cols-2 gap-1 rounded-xl bg-mist p-1">
				<button
					type="button"
					aria-pressed={mode === 'learn'}
					onclick={startLearn}
					class="h-10 rounded-[9px] text-[15px] font-semibold {mode === 'learn'
						? 'bg-paper text-ink shadow-sm'
						: 'text-ink-mute'}"
				>
					Learn
				</button>
				<button
					type="button"
					aria-pressed={mode === 'drill'}
					onclick={() => startDrill(level)}
					class="h-10 rounded-[9px] text-[15px] font-semibold {mode === 'drill'
						? 'bg-paper text-ink shadow-sm'
						: 'text-ink-mute'}"
				>
					Drill
				</button>
			</div>
			{#if mode === 'drill'}
				<div role="group" aria-label="Level" class="flex flex-col gap-1.5">
					{#each LEVELS as l, n (l)}
						<button
							type="button"
							aria-pressed={level === l}
							onclick={() => startDrill(l)}
							class="flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-1 text-left {level ===
							l
								? 'border-pine bg-pine text-white'
								: 'border-line-strong bg-paper text-ink'}"
						>
							<span class="w-[58px] text-sm font-bold">{LEVEL_NAME[l]}</span>
							<span class="flex gap-[3px]" aria-hidden="true">
								{#each [0, 1, 2] as pip (pip)}
									<i
										class="size-1.5 rounded-full {pip <= n
											? level === l
												? 'bg-white'
												: 'bg-pine'
											: level === l
												? 'bg-white/40'
												: 'bg-line-strong'}"
									></i>
								{/each}
							</span>
							<span class="flex-1 text-[13px] leading-tight {level === l ? '' : 'text-ink-soft'}">
								{LEVEL_HELP[l]} · up to {LEVEL_CAP[l]}
							</span>
						</button>
					{/each}
				</div>
			{/if}
		</div>

		<div class="flex flex-col gap-2.5 rounded-2xl border border-line bg-paper px-5 py-4">
			<div class="flex justify-between text-[13px] text-ink-mute">
				<span class="font-semibold">The line</span>
				<span>
					{#if mode === 'learn'}
						Step {learnAt + 1} of {plies.length}
					{:else if phase.kind === 'done'}
						Complete
					{:else}
						Move {myMoveIndex} of {myMoves}
					{/if}
				</span>
			</div>
			<div class="flex flex-wrap gap-1.5">
				{#each chips as c, i (i)}
					<span class="rounded-lg px-2 py-1 text-sm font-semibold tabular-nums {CHIP[c.style]}">
						{c.text}
					</span>
				{/each}
			</div>
		</div>

		<!-- On a phone the explanation sits right under the board, above the title and the move list. -->
		<div class="flex flex-col gap-4 max-md:order-first">
			{#if mode === 'learn'}
				{#if opened}
					<div class="{CARD} items-center text-center">
						<p class={EYEBROW}>Line learned · {line.title}</p>
						<div
							role="img"
							aria-label="{opening.lines.length} of {opening.lines.length} lines learned"
							class="flex size-[132px] flex-none items-center justify-center rounded-full bg-pine"
						>
							<div
								class="flex size-[100px] flex-col items-center justify-center rounded-full bg-paper"
							>
								<b class="font-display text-[32px] leading-none">
									{opening.lines.length}/{opening.lines.length}
								</b>
								<span class="mt-1 text-xs text-ink-mute">lines learned</span>
							</div>
						</div>
						<h2 class="font-display text-3xl leading-tight font-bold">
							That’s every line. The quiz is open.
						</h2>
						<p class="text-base leading-normal text-ink-soft">
							That was the last line to learn. It shows as “Learned”, with a score of 0, until you
							drill it.
						</p>
						<div class="flex w-full flex-col gap-1 rounded-xl bg-mist p-4 text-left">
							<p class={EYEBROW}>New today</p>
							<p class="text-[17px] font-bold">The {opening.name} quiz</p>
							<p class="text-sm leading-normal text-ink-soft">
								{NumberWord(Math.min(opening.lines.length, QUIZ_MAX))} scenarios, no hints, and {them}
								picks the line. Pass it {numberWord(QUIZ_PASSES)} times, on different days, and the opening
								is mastered. Quiz prep is the same thing with hints, and is not scored.
							</p>
						</div>
					</div>
					<a href={resolve('/openings/[opening]/quiz', { opening: opening.id })} class={PRIMARY}>
						Start the quiz
					</a>
					<a
						href={resolve('/openings/[opening]/quiz/prep', { opening: opening.id })}
						class="{ACTION} {ACTION_PREP_OUTLINE}"
					>
						Quiz prep · not scored
					</a>
					<button type="button" class={SECONDARY} onclick={() => startDrill('easy')}>
						Drill this line on Easy
					</button>
					<a
						href={resolve('/openings/[opening]', { opening: opening.id })}
						class="self-center p-3 text-[15px] font-semibold text-pine"
					>
						Back to {opening.name}
					</a>
				{:else if stage === 'find' || stage === 'show'}
					<div class={CARD}>
						<p class={EYEBROW}>Your move · {stage === 'find' ? 'find it' : 'play it'}</p>
						<h2 class={HEADING}>
							{stage === 'find' ? `Find ${me}’s move ${shownNumber}` : `Play ${shown.label}`}
						</h2>
						{#if shownBefore}
							<p class="text-[17px] text-ink-soft">{them} played {shownBefore.label}.</p>
						{/if}
						<div class={IDEA_BOX}>
							<b>The idea.</b>
							{shown.step.hint}
						</div>
						<p class="text-sm text-ink-mute">
							{#if stage === 'find'}
								Try it on the board. A wrong try costs nothing here.
							{:else}
								{wrongTry ? 'Not that one. ' : ''}The arrow shows this line’s move. Play it and
								you’ll see why it works.
							{/if}
						</p>
					</div>
					<div class="flex gap-2.5">
						{#if learnAt > 0}
							<button type="button" class={SECONDARY} onclick={() => teach(learnAt - 1)}>
								Previous
							</button>
						{/if}
						{#if stage === 'find'}
							<button type="button" class="{SECONDARY} flex-1" onclick={() => (stage = 'show')}>
								Show me the move
							</button>
						{/if}
					</div>
				{:else if stage === 'tap' && check}
					<div class={CARD}>
						<p class={EYEBROW}>Quick check</p>
						<h2 class={HEADING}>{shown.label}</h2>
						<p class="text-lg leading-relaxed">{check.text}</p>
						<p class="text-sm text-ink-mute">Tap a square on the board.</p>
					</div>
				{:else}
					<div class={CARD}>
						<p class={EYEBROW}>{shown.mine ? 'Your move' : `${them}’s move`} · why</p>
						<h2 class={HEADING}>{shown.label}</h2>
						{#if tapped && check}
							<p
								class="rounded-lg px-3 py-2 text-[15px] font-semibold {tapped.right
									? 'bg-pine-wash text-pine-deep'
									: 'bg-amber-wash text-amber-deep'}"
							>
								{tapped.right
									? `Yes, ${tapped.square}.`
									: `Not ${tapped.square}. The answer is ${check.squares.join(' or ')}.`}
							</p>
						{/if}
						<p class="text-lg leading-relaxed"><RichText text={shown.step.why} /></p>
						{#if shown.step.aside}
							<div class="mt-1 rounded-xl bg-mist px-3.5 py-3">
								<p class="mb-1 text-sm font-bold">{shown.step.aside.title}</p>
								<p class="text-sm leading-normal text-ink-soft">{shown.step.aside.text}</p>
							</div>
						{/if}
					</div>
					<div class="flex gap-2.5">
						<button
							type="button"
							class={[SECONDARY, learnAt === 0 && 'opacity-40']}
							disabled={learnAt === 0}
							onclick={() => teach(learnAt - 1)}
						>
							Previous
						</button>
						<button type="button" class="{PRIMARY} flex-1" onclick={learnNext}>
							{#if learnAt === plies.length - 1}
								{opensQuiz ? 'Finish the line' : 'Start the drill'}
							{:else}
								Next: {plies[learnAt + 1].mine ? 'your move' : `${them} replies`}
							{/if}
						</button>
					</div>
				{/if}
			{:else if phase.kind === 'ask'}
				<div class={CARD}>
					<p class={EYEBROW}>Your move · {LEVEL_NAME[level]}</p>
					<h2 class={HEADING}>Find {me}’s move {moveNumber}</h2>
					{#if before}
						<p class="text-[17px] text-ink-soft">{them} played {before.label}.</p>
					{/if}
					{#if level === 'easy' && asked.step.hint}
						<div class={IDEA_BOX}>
							<b>The idea.</b>
							{asked.step.hint}
						</div>
					{:else if hints >= 1 && asked.step.hint}
						<div class={HINT_BOX}>
							<b>Hint.</b>
							{asked.step.hint}
						</div>
					{/if}
					{#if answerShown}
						<div class={HINT_BOX}>
							The lesson move is <b>{asked.label}</b>. Play it to continue.
						</div>
					{:else if level === 'easy'}
						<p class="text-sm text-ink-mute">
							Easy gives you the idea. Find the move that fits it.
						</p>
					{:else if level === 'medium'}
						<p class="text-sm text-ink-mute">
							Hints lower this line’s score a little. Using one is fine; that’s what Medium is for.
						</p>
					{:else}
						<p class="text-sm text-ink-mute">No hints on Hard. Play the move from memory.</p>
					{/if}
				</div>
				{#if !answerShown}
					{#if level === 'medium'}
						<button type="button" class={SECONDARY} onclick={() => hints++}>
							{hints === 0 ? 'Give me a hint' : 'Show the move'}
						</button>
					{:else}
						<button type="button" class={QUIET} onclick={showLessonMove}>
							{level === 'easy' ? 'Show the move' : 'Reveal the answer'} (counts as a miss)
						</button>
					{/if}
				{/if}
			{:else if phase.kind === 'correct'}
				<div class="overflow-hidden rounded-2xl border border-line bg-paper">
					<div class="bg-pine-wash px-6 py-3 font-bold text-pine-deep">Correct</div>
					<div class="flex flex-col gap-2.5 px-6 pt-4 pb-5">
						<h2 class={HEADING}>{asked.label}</h2>
						<p class="text-lg leading-relaxed"><RichText text={asked.step.why} /></p>
						{#if at + 2 < plies.length}
							<p class="text-sm text-ink-mute">{them} is replying…</p>
						{/if}
					</div>
				</div>
			{:else if phase.kind === 'checking'}
				<Feedback verdict={phase} />
			{:else if phase.kind === 'mistake'}
				<Feedback verdict={phase} />
				{#if level === 'easy'}
					<!-- On Easy the move is drawn only after a wrong try. -->
					<button type="button" class={PRIMARY} onclick={showLessonMove}>
						Take back and show the move
					</button>
				{:else}
					<button type="button" class={PRIMARY} onclick={takeBack}>Take back and try again</button>
					<button type="button" class={SECONDARY} onclick={showLessonMove}>
						Show the lesson move
					</button>
				{/if}
			{:else if phase.kind === 'alt'}
				<Feedback verdict={phase} />
				<button type="button" class={PRIMARY} onclick={takeBack}>
					Take back and play the lesson move
				</button>
			{:else if phase.kind === 'done'}
				<div class="{CARD} items-center text-center">
					<p class={EYEBROW}>Line complete · {LEVEL_NAME[level]}</p>
					<Ring pct={phase.run} status="fresh" size={132} />
					<h2 class="font-display text-3xl leading-tight font-bold">
						{phase.right === myMoves && phase.hintsUsed === 0 ? 'A clean run.' : 'Line complete.'}
					</h2>
					<div class="grid w-full grid-cols-3 gap-2.5">
						<div class="rounded-xl bg-mist p-3">
							<p class="text-xl font-bold">{phase.right} of {myMoves}</p>
							<p class="text-[13px] text-ink-mute">moves right</p>
						</div>
						<div class="rounded-xl bg-mist p-3">
							<p class="text-xl font-bold">{phase.hintsUsed}</p>
							<p class="text-[13px] text-ink-mute">hints used</p>
						</div>
						<div class="rounded-xl bg-mist p-3">
							<p class="text-xl font-bold">{phase.misses}</p>
							<p class="text-[13px] text-ink-mute">misses</p>
						</div>
					</div>
					<p class="flex w-full justify-between gap-3 text-base">
						<span>This line’s score</span>
						<b class="tabular-nums">{phase.before}% → {phase.after}%</b>
					</p>
					<p class="flex w-full justify-between gap-3 text-base">
						<span>{opening.name} line score</span>
						<b class="tabular-nums">{phase.openingBefore}% → {phase.openingAfter}%</b>
					</p>
					<p class="text-sm text-ink-mute">
						{LEVEL_NAME[level]} scores up to {runScore(level, 1)}.
						{#if phase.hintsUsed || phase.misses}
							Every move counts the same. One played after a hint counts as half and a miss counts
							for nothing, so this run scored {phase.run}.
						{/if}
						{#if nextLevel && phase.run < runScore(level, 1)}
							A clean run on {LEVEL_NAME[level]} scores {runScore(level, 1)}, and {LEVEL_NAME[
								nextLevel
							]} is offered after that.
						{:else if level !== 'hard'}
							A clean run on Hard scores 100.
						{/if}
					</p>
				</div>
				{#if nextLevel && phase.run === runScore(level, 1)}
					<button type="button" class={PRIMARY} onclick={() => startDrill(nextLevel)}>
						Try it on {LEVEL_NAME[nextLevel]}
					</button>
					<button type="button" class={SECONDARY} onclick={() => startDrill(level)}>
						Run it again
					</button>
				{:else}
					<button type="button" class={PRIMARY} onclick={() => startDrill(level)}>
						Run it again{level === 'hard' ? '' : ` on ${LEVEL_NAME[level]}`}
					</button>
				{/if}
				<a
					href={resolve('/openings/[opening]', { opening: opening.id })}
					class="self-center p-3 text-[15px] font-semibold text-pine"
				>
					Back to {opening.name}
				</a>
			{/if}
		</div>
	</aside>
</main>

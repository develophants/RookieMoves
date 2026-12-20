<script lang="ts">
	import { Chess } from 'chess.js';
	import { onDestroy, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import Board from '#lib/board/Board.svelte';
	import { legalMoves, type Shape } from '#lib/board/moves.ts';
	import { judge } from '#lib/engine/stockfish.ts';
	import { pliesOf, type Arrow, type Line, type Mark, type Opening } from '#lib/lessons/index.ts';
	import {
		accuracyOf,
		LEVEL_NAME,
		LEVELS,
		runScore,
		score,
		suggestedLevel,
		type Level,
		type MoveResult
	} from '#lib/progress/scoring.ts';
	import { progress } from '#lib/progress/store.svelte.ts';
	import RichText from '#lib/ui/RichText.svelte';
	import Ring from '#lib/ui/Ring.svelte';

	let { opening, line }: { opening: Opening; line: Line } = $props();

	/** A move the learner played that is not the lesson's move. */
	interface Played {
		from: string;
		to: string;
		label: string;
		fen: string;
	}

	type Phase =
		| { kind: 'ask' }
		| { kind: 'correct' }
		| { kind: 'checking'; move: Played }
		| { kind: 'mistake'; move: Played; title: string; text: string; arrows: Arrow[]; marks: Mark[] }
		| { kind: 'alt'; move: Played; text: string }
		| {
				kind: 'done';
				run: number;
				right: number;
				hintsUsed: number;
				misses: number;
				before: number;
				after: number;
		  };

	const plies = $derived(pliesOf(opening, line));
	const firstMine = $derived(plies.findIndex((p) => p.mine));
	const myMoves = $derived(plies.filter((p) => p.mine).length);
	const me = $derived(opening.side === 'white' ? 'White' : 'Black');
	const them = $derived(opening.side === 'white' ? 'Black' : 'White');

	const saved = untrack(() => progress.line(opening.id, line.id));

	let mode = $state<'learn' | 'drill'>(saved.learned ? 'drill' : 'learn');
	let level = $state<Level>(suggestedLevel(saved));
	let flipped = $state(false);

	// Learn mode: the ply whose move is on the board.
	let learnAt = $state(0);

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
			return {
				fen: p.fenAfter,
				lastMove: [p.from, p.to],
				shapes: [
					...(p.mine ? [{ from: p.from, to: p.to, brush: 'move' }] : []),
					...toShapes(p.step.arrows, p.step.marks)
				],
				squares: {},
				label: `Position after ${p.label}.`
			};
		}
		const p = asked;
		switch (phase.kind) {
			case 'ask': {
				const shapes: Shape[] = [];
				if (answerShown) shapes.push({ from: p.from, to: p.to, brush: 'hint' });
				else if (level === 'easy') shapes.push({ from: p.from, to: p.to, brush: 'move' });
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
				const style = p.index < learnAt ? 'done' : p.index === learnAt ? 'current' : 'future';
				return { text: p.chip, style };
			}
			if (phase.kind === 'done' || p.index < at) return { text: p.chip, style: 'done' };
			if (p.index > at) return { text: '···', style: 'hidden' };
			if (phase.kind === 'correct') return { text: p.chip, style: 'good' };
			if (phase.kind === 'mistake') return { text: phase.move.label, style: 'bad' };
			if (phase.kind === 'alt') return { text: phase.move.label, style: 'alt' };
			return { text: `${moveNumber}. ?`, style: 'pending' };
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

	function startDrill(next: Level) {
		token++;
		level = next;
		mode = 'drill';
		at = firstMine;
		results = [];
		hints = 0;
		missed = false;
		phase = { kind: 'ask' };
	}

	function startLearn() {
		token++;
		mode = 'learn';
		learnAt = 0;
	}

	function learnNext() {
		if (learnAt < plies.length - 1) {
			learnAt++;
			return;
		}
		progress.markLearned(opening.id, line.id);
		startDrill(suggestedLevel(progress.line(opening.id, line.id)));
	}

	function onmove(from: string, to: string) {
		if (mode !== 'drill' || phase.kind !== 'ask') return;
		const p = asked;
		const board = new Chess(p.fenBefore);
		const made = board.move({ from, to, promotion: 'q' });
		if (made.from === p.from && made.to === p.to) return correct();

		const move: Played = {
			from,
			to,
			label: p.color === 'white' ? `${moveNumber}. ${made.san}` : `${moveNumber}…${made.san}`,
			fen: board.fen()
		};
		const isMove = (san: string) => {
			const m = new Chess(p.fenBefore).move(san, { strict: true });
			return m.from === from && m.to === to;
		};

		const mistake = p.step.mistakes?.find((m) => isMove(m.san));
		if (mistake) {
			missed = true;
			phase = {
				kind: 'mistake',
				move,
				title: mistake.title ?? 'A mistake',
				text: mistake.text,
				arrows: mistake.arrows ?? [],
				marks: mistake.marks ?? []
			};
			return;
		}
		const alternative = p.step.alternatives?.find((a) => isMove(a.san));
		if (alternative) {
			phase = { kind: 'alt', move, text: alternative.text };
			return;
		}

		// Nobody wrote about this move, so ask the engine.
		const reasonable = `${move.label} is a reasonable move, so it isn’t a mistake. It just isn’t the move this lesson teaches.`;
		if (board.isGameOver()) {
			phase = { kind: 'alt', move, text: reasonable };
			return;
		}
		const id = ++token;
		phase = { kind: 'checking', move };
		judge(p.fenAfter, move.fen)
			.then((verdict) => {
				if (id !== token) return;
				if (verdict.kind === 'reasonable') {
					phase = { kind: 'alt', move, text: reasonable };
					return;
				}
				missed = true;
				let text = 'This move makes your position clearly worse than the lesson move does.';
				const arrows: Arrow[] = [];
				if (verdict.reply) {
					const reply = new Chess(move.fen).move({ ...verdict.reply, promotion: 'q' });
					const n = Math.floor((p.index + 1) / 2) + 1;
					const label = reply.color === 'w' ? `${n}. ${reply.san}` : `${n}…${reply.san}`;
					text += ` ${them}’s best reply is [${label}](threat).`;
					arrows.push({ ...verdict.reply, kind: 'threat' });
				}
				phase = { kind: 'mistake', move, title: 'A mistake', text, arrows, marks: [] };
			})
			.catch(() => {
				if (id !== token) return;
				phase = {
					kind: 'alt',
					move,
					text: `We couldn’t check ${move.label} just now. It isn’t the move this lesson teaches.`
				};
			});
	}

	function correct() {
		results.push({ hints, missed });
		phase = { kind: 'correct' };
		const id = ++token;
		setTimeout(() => {
			if (id !== token) return;
			if (at + 2 >= plies.length) return finish();
			at += 2;
			hints = 0;
			missed = false;
			phase = { kind: 'ask' };
		}, 1400);
	}

	function finish() {
		const was = score(progress.line(opening.id, line.id), Date.now());
		progress.finishRun(opening.id, line.id, level, results);
		phase = {
			kind: 'done',
			run: runScore(level, accuracyOf(results)),
			right: results.filter((r) => !r.missed && r.hints < 2).length,
			hintsUsed: results.reduce((sum, r) => sum + r.hints, 0),
			misses: results.filter((r) => r.missed).length,
			before: was,
			after: score(progress.line(opening.id, line.id), Date.now())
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

	const nextLevel = $derived(LEVELS[LEVELS.indexOf(level) + 1]);
	const CARD = 'flex flex-col gap-3 rounded-2xl border border-line bg-paper p-5 sm:p-6';
	const EYEBROW = 'text-[13px] font-semibold tracking-wide text-pine uppercase';
	const PRIMARY =
		'flex h-13 items-center justify-center rounded-xl bg-pine px-5 text-base font-semibold text-white hover:bg-pine-deep';
	const SECONDARY =
		'flex h-12 items-center justify-center rounded-xl border border-line-strong bg-paper px-5 text-[15px] font-semibold text-ink hover:bg-mist';
</script>

<main
	class="mx-auto flex max-w-[1360px] flex-wrap items-start justify-center gap-6 px-3 py-5 sm:gap-8 sm:px-8"
>
	<section aria-label="Board" class="flex min-w-0 flex-[999_1_480px] justify-center">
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
				<div role="group" aria-label="Level" class="grid grid-cols-3 gap-2">
					{#each LEVELS as l, n (l)}
						<button
							type="button"
							aria-pressed={level === l}
							onclick={() => startDrill(l)}
							class="flex h-14 flex-col items-center justify-center gap-1.5 rounded-xl border {level ===
							l
								? 'border-pine bg-pine text-white'
								: 'border-line-strong bg-paper text-ink'}"
						>
							<span class="text-sm font-semibold">{LEVEL_NAME[l]}</span>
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
				<div class={CARD}>
					<p class={EYEBROW}>{shown.mine ? 'Your move' : `${them}’s move`} · why</p>
					<h2 class="font-display text-[28px] leading-none font-bold">{shown.label}</h2>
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
						onclick={() => (learnAt = Math.max(0, learnAt - 1))}
					>
						Previous
					</button>
					<button type="button" class="{PRIMARY} flex-1" onclick={learnNext}>
						{#if learnAt === plies.length - 1}
							Start the drill
						{:else}
							Next: {plies[learnAt + 1].mine ? 'your move' : `${them} replies`}
						{/if}
					</button>
				</div>
			{:else if phase.kind === 'ask'}
				<div class={CARD}>
					<p class={EYEBROW}>Your move · {LEVEL_NAME[level]}</p>
					{#if level === 'easy'}
						<h2 class="font-display text-[28px] leading-none font-bold">Play {asked.label}</h2>
						<p class="text-lg leading-relaxed"><RichText text={asked.step.why} /></p>
						<p class="text-sm text-ink-mute">
							Follow the arrow. Drag the piece, or tap it and then tap its square.
						</p>
					{:else}
						<h2 class="font-display text-[28px] leading-none font-bold">
							Find {me}’s move {moveNumber}
						</h2>
						{#if before}
							<p class="text-[17px] text-ink-soft">{them} played {before.label}.</p>
						{/if}
						{#if hints >= 1 && asked.step.hint}
							<div
								class="rounded-xl bg-amber-wash px-4 py-3.5 text-[17px] leading-normal text-[#4d330a]"
							>
								<b>Hint.</b>
								{asked.step.hint}
							</div>
						{/if}
						{#if answerShown}
							<div
								class="rounded-xl bg-amber-wash px-4 py-3.5 text-[17px] leading-normal text-[#4d330a]"
							>
								The lesson move is <b>{asked.label}</b>. Play it to continue.
							</div>
						{:else if level === 'medium'}
							<p class="text-sm text-ink-mute">
								Hints lower this line’s score a little. Using one is fine; that’s what Medium is
								for.
							</p>
						{:else}
							<p class="text-sm text-ink-mute">No hints on Hard. Play the move from memory.</p>
						{/if}
					{/if}
				</div>
				{#if level === 'medium' && !answerShown}
					<button type="button" class={SECONDARY} onclick={() => hints++}>
						{hints === 0 ? 'Give me a hint' : 'Show the move'}
					</button>
				{:else if level === 'hard' && !answerShown}
					<button
						type="button"
						class="h-11 self-start text-sm font-semibold text-ink-mute underline underline-offset-4"
						onclick={showLessonMove}
					>
						Reveal the answer (counts as a miss)
					</button>
				{/if}
			{:else if phase.kind === 'correct'}
				<div class="overflow-hidden rounded-2xl border border-line bg-paper">
					<div class="bg-pine-wash px-6 py-3 font-bold text-pine-deep">Correct</div>
					<div class="flex flex-col gap-2.5 px-6 pt-4 pb-5">
						<h2 class="font-display text-[28px] leading-none font-bold">{asked.label}</h2>
						<p class="text-lg leading-relaxed"><RichText text={asked.step.why} /></p>
						{#if at + 2 < plies.length}
							<p class="text-sm text-ink-mute">{them} is replying…</p>
						{/if}
					</div>
				</div>
			{:else if phase.kind === 'checking'}
				<div class={CARD}>
					<p class={EYEBROW}>Checking</p>
					<h2 class="font-display text-[28px] leading-none font-bold">{phase.move.label}</h2>
					<p class="text-[17px] text-ink-soft">
						That isn’t the lesson move. Checking whether it is a mistake…
					</p>
				</div>
			{:else if phase.kind === 'mistake'}
				<div class="overflow-hidden rounded-2xl border border-line bg-paper">
					<div class="bg-coral-wash px-6 py-3 font-bold text-coral-deep">{phase.title}</div>
					<div class="flex flex-col gap-2.5 px-6 pt-4 pb-5">
						<h2 class="font-display text-[28px] leading-none font-bold">{phase.move.label}?</h2>
						<p class="text-lg leading-relaxed"><RichText text={phase.text} /></p>
					</div>
				</div>
				<button type="button" class={PRIMARY} onclick={takeBack}>Take back and try again</button>
				<button type="button" class={SECONDARY} onclick={showLessonMove}>
					Show the lesson move
				</button>
			{:else if phase.kind === 'alt'}
				<div class="overflow-hidden rounded-2xl border border-line bg-paper">
					<div class="bg-idea-wash px-6 py-3 font-bold text-idea-deep">Not this lesson’s move</div>
					<div class="flex flex-col gap-2.5 px-6 pt-4 pb-5">
						<h2 class="font-display text-[28px] leading-none font-bold">{phase.move.label}</h2>
						<p class="text-lg leading-relaxed">{phase.text}</p>
						<p class="text-sm text-ink-mute">Doesn’t count against your score.</p>
					</div>
				</div>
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
					<p class="flex w-full justify-between text-base">
						<span>This line’s mastery</span>
						<b class="tabular-nums">{phase.before}% → {phase.after}%</b>
					</p>
					{#if level !== 'hard'}
						<p class="text-sm text-ink-mute">
							{LEVEL_NAME[level]} counts for up to {runScore(level, 1)}%. Play it on Hard without
							mistakes to master the line.
						</p>
					{/if}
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
						Run it again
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

<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import Board from '#lib/board/Board.svelte';
	import { legalMoves, type Shape } from '#lib/board/moves.ts';
	import { engineWorks } from '#lib/engine/stockfish.ts';
	import {
		commonPlies,
		pendingChip,
		pliesOf,
		triggerOf,
		type Line,
		type Opening,
		type Ply
	} from '#lib/lessons/index.ts';
	import {
		askEngine,
		classify,
		type Alternative,
		type Mistake,
		type Played
	} from '#lib/lessons/judge.ts';
	import { eventId } from '#lib/progress/log.ts';
	import {
		ago,
		drilled,
		onDay,
		opensWhen,
		pickScenarios,
		QUIZ_MAX,
		QUIZ_PASSES,
		quizGap,
		quizStanding,
		shortDate,
		waitWords
	} from '#lib/progress/quiz.ts';
	import {
		daysBetween,
		isDue,
		openingScore,
		score,
		type MoveResult
	} from '#lib/progress/scoring.ts';
	import { progress } from '#lib/progress/store.svelte.ts';
	import Feedback from '#lib/ui/Feedback.svelte';
	import RichText from '#lib/ui/RichText.svelte';
	import {
		ACTION,
		ACTION_LINK,
		ACTION_OUTLINE,
		ACTION_PREP,
		ACTION_PREP_OUTLINE,
		ACTION_SOLID,
		CARD,
		EYEBROW,
		HEADING,
		IDEA_BOX,
		PRIMARY,
		QUIET,
		SECONDARY
	} from '#lib/ui/styles.ts';
	import { count, list, named, numberWord, NumberWord, ordinal, times } from '#lib/ui/words.ts';
	import SessionPage, { type Row } from './SessionPage.svelte';

	/**
	 * The opening quiz. With `prep` it is quiz prep instead: mixed scenarios from
	 * the lines the learner has drilled, as a study session where hints are free
	 * and nothing is scored.
	 *
	 * A session is a page (the intro, the closed quiz, the results) or a scenario
	 * on the board. Prep is drawn in blue with dashed edges throughout, so nobody
	 * takes it for the quiz.
	 *
	 * The quiz is meant to be serious. A try is saved at its first move, as not
	 * passed, and again after each scenario, so leaving it or starting again
	 * counts as a try that was not passed, even when the tab is closed. It needs
	 * the engine: it does not start without one, and a try the engine fails
	 * during is canceled and counts neither way, unless it already had a miss.
	 */
	let { opening, prep = false }: { opening: Opening; prep?: boolean } = $props();

	/** How one scenario went. */
	interface Outcome {
		line: Line;
		/** Numbers of the moves where a wrong move was played, or the move had to be shown. */
		missed: number[];
		/** Numbers of the moves played right after a hint. Only prep has hints. */
		hinted: number[];
		/** Hints asked for across the scenario. */
		hints: number;
		/** Moves the learner played. */
		moves: number;
		before: number;
		after: number;
	}

	type Phase =
		| { kind: 'intro' }
		| { kind: 'ask' }
		| { kind: 'correct' }
		| { kind: 'checking'; move: Played }
		| Alternative
		/** The quiz after a wrong move: the lesson move is drawn and has to be played. */
		| { kind: 'miss'; move: Played }
		/** A scenario has ended and the next has not started. */
		| { kind: 'between' }
		| { kind: 'results' };

	const me = $derived(opening.side === 'white' ? 'White' : 'Black');
	const them = $derived(opening.side === 'white' ? 'Black' : 'White');
	/**
	 * The lines a session can ask. Prep asks only lines with a finished run on
	 * some level, so it is open from the first drill and grows with each line.
	 */
	const pool = untrack(() =>
		prep ? opening.lines.filter((l) => drilled(progress.line(opening.id, l.id))) : opening.lines
	);
	/** Prep covers only some of the lines. */
	const partial = $derived(pool.length < opening.lines.length);
	const scenarios = $derived(Math.min(pool.length, QUIZ_MAX));
	const minutes = $derived(Math.max(1, Math.round((scenarios * 4) / 3)));

	const saved = () => opening.lines.map((l) => progress.line(opening.id, l.id));
	const record = $derived(progress.quiz(opening.id));
	const standing = $derived(quizStanding(saved(), record, Date.now()));
	const passes = $derived(standing.passes);

	/** Lines still to be taken through Learn. The quiz and its prep stay locked until there are none. */
	const unlearned = untrack(() =>
		opening.lines.filter((l) => !progress.line(opening.id, l.id).learned)
	);
	/** The quiz was passed and has not come open again yet. Each pass closes it for longer. */
	let closed = $state(
		untrack(() => !prep && (standing.status === 'waiting' || standing.status === 'mastered'))
	);
	// The closed quiz opens at the minute its wait ends, even with the page up.
	untrack(() => {
		const wait = (standing.opensAt ?? 0) - Date.now();
		// A browser timer waits about 24 days at most. No one keeps the page up that long.
		if (!closed || wait > 2 ** 31 - 1) return;
		const timer = setTimeout(() => {
			closed = false;
			if (!unlearned.length) checkEngine();
		}, wait);
		onDestroy(() => clearTimeout(timer));
	});

	/** The quiz's lines, in the order they are asked. */
	let order = $state<string[]>([]);
	/** The scenario being played, counting from 0. */
	let n = $state(0);
	let plies = $state.raw<Ply[]>([]);
	let at = $state(0);
	let phase = $state<Phase>({ kind: 'intro' });
	/** Help on the move being asked, in prep: 0, 1 (the idea) or 2 (the move is drawn). */
	let hints = $state(0);
	/** In prep, the wrong move just tried on the move being asked. It has been taken back. */
	let tried = $state<Played | undefined>();
	/** In prep, how many moves back from the one just played the learner is looking. */
	let back = $state(0);
	let flipped = $state(false);
	let outcomes = $state<Outcome[]>([]);
	/** The opponent's move that gives the scenario's line away, e.g. "3…Nd4". */
	let trigger = $state('');
	/** Wrong moves in this quiz, for the results page. */
	let slips = $state<{ title: string; played: string; lesson: string }[]>([]);
	/** The opening's line score when the session started. */
	let scoreBefore = $state(0);
	let missed = false;
	let results: MoveResult[] = [];
	/** The move number of each entry in `results`. */
	let numbers: number[] = [];
	/** Bumped whenever the session moves on, so late timers and engine answers are dropped. */
	let token = 0;
	/** The id of the quiz try under way, from its first move to its end. Prep has none. */
	let attempt: string | undefined;
	/** Whether the engine is working. The quiz needs it to judge moves the lessons do not cover. */
	let engine = $state<'loading' | 'ready' | 'down'>('loading');
	/** The engine stopped during the last try, which was canceled, or which had a miss and stays not passed. */
	let stopped = $state<'canceled' | 'missed' | undefined>();

	function checkEngine() {
		engine = 'loading';
		void engineWorks().then((works) => (engine = works ? 'ready' : 'down'));
	}
	// Loaded while the intro is read, so the quiz can start once it is.
	untrack(() => {
		if (!prep && !closed && !unlearned.length) checkEngine();
	});

	onDestroy(() => {
		token++;
		abandon();
	});

	const line = $derived(opening.lines.find((l) => l.id === order[n]));
	const asked = $derived(plies[at]);
	const before = $derived(at > 0 ? plies[at - 1] : undefined);
	const moveNumber = $derived(asked ? Math.floor(asked.index / 2) + 1 : 1);
	/** The opponent has just played the move that sets this line apart. */
	const chose = $derived(before !== undefined && before.label === trigger);
	const revealed = $derived(hints >= 2);
	/** The move on show while the learner looks back in prep. */
	const looked = $derived(plies[at - back]);
	const spotless = (o: Outcome) => !o.missed.length && !o.hints;
	const clean = $derived(outcomes.filter(spotless).length);
	/** Every scenario of the finished session was clean. */
	const all = $derived(clean === outcomes.length);
	/** The scenario that has just ended. */
	const ended = $derived(outcomes[n]);
	const left = $derived(order.length - outcomes.length);
	/** Which page is up. Undefined while a scenario is on the board. */
	const page = $derived(
		phase.kind === 'results'
			? 'results'
			: phase.kind !== 'intro'
				? undefined
				: (prep ? !pool.length : unlearned.length)
					? 'locked'
					: closed
						? 'closed'
						: 'intro'
	);

	function start() {
		abandon();
		stopped = undefined;
		const now = Date.now();
		const lines = saved();
		order = pickScenarios(
			opening.lines
				.map((l, i) => ({ id: l.id, score: score(lines[i], now), due: isDue(lines[i], now) }))
				.filter((l) => pool.some((p) => p.id === l.id))
		);
		scoreBefore = openingScore(lines, now);
		outcomes = [];
		slips = [];
		begin(0);
	}

	function begin(index: number) {
		token++;
		n = index;
		const next = opening.lines.find((l) => l.id === order[index])!;
		plies = pliesOf(opening, next);
		trigger = triggerOf(opening, next);
		// The first scenario is played from move 1. Later ones start where the lines split.
		const from = index === 0 ? 0 : commonPlies(opening);
		const first = plies.findIndex((p) => p.index >= from && p.mine);
		at = first === -1 ? plies.findIndex((p) => p.mine) : first;
		results = [];
		numbers = [];
		missed = false;
		hints = 0;
		tried = undefined;
		back = 0;
		phase = { kind: 'ask' };
	}

	function onmove(from: string, to: string) {
		if (phase.kind !== 'ask' && phase.kind !== 'miss') return;
		// The try counts from its first move: saved now as not passed, it stays that way if left.
		if (!prep && !attempt) {
			attempt = eventId();
			progress.quizTry(opening.id, attempt, 0, order.length);
		}
		const p = asked;
		const verdict = classify(p, from, to);
		if (verdict.kind === 'correct') return correct();
		// Prep does not judge a wrong move. It takes it back and the learner tries again.
		if (prep) {
			missed = true;
			tried = verdict.move;
			return;
		}
		if (verdict.kind !== 'unknown') return settle(verdict);

		const id = ++token;
		phase = { kind: 'checking', move: verdict.move };
		void askEngine(p, verdict.move, them).then(async (answer) => {
			if (id !== token) return;
			// A move the engine could not judge is let through, unless the engine has stopped altogether.
			if (answer.kind === 'alt' && answer.unchecked && !(await engineWorks())) {
				if (id === token) engineStopped();
				return;
			}
			if (id === token) settle(answer);
		});
	}

	/**
	 * The engine stopped during the quiz. A try that could still be a pass is
	 * canceled and counts neither way. One with a miss already stays not passed:
	 * the miss came before the engine failed.
	 */
	function engineStopped() {
		token++;
		stopped = slips.length ? 'missed' : 'canceled';
		if (slips.length) abandon();
		else if (attempt) progress.voidQuiz(opening.id, attempt, order.length);
		attempt = undefined;
		engine = 'down';
		phase = { kind: 'intro' };
	}

	/**
	 * Ends a quiz try left before its end, by leaving or starting again. It counts
	 * as not passed. A scenario left partway counts for nothing, as a drill left
	 * partway does, so leaving never costs a line more than finishing would.
	 */
	function abandon() {
		if (prep || !attempt) return;
		progress.quizTry(opening.id, attempt, outcomes.filter(spotless).length, order.length);
		attempt = undefined;
	}

	function settle(verdict: Mistake | Alternative) {
		// A sound move that is not the lesson's is taken back without counting against anyone.
		if (verdict.kind === 'alt') {
			phase = verdict;
			return;
		}
		miss(verdict.move);
	}

	/** In the quiz a wrong move is not explained: the lesson move is drawn, and play goes on. */
	function miss(move: Played) {
		token++;
		missed = true;
		slips.push({ title: line!.title, played: move.label, lesson: asked.label });
		phase = { kind: 'miss', move };
	}

	function correct() {
		results.push({ hints, missed });
		numbers.push(moveNumber);
		tried = undefined;
		phase = { kind: 'correct' };
		// Prep shows why the move was right and waits for the learner to read it.
		if (prep) return;
		// The last move is saved at once, so leaving during the pause loses nothing.
		if (at + 2 >= plies.length) recordScenario();
		const id = ++token;
		setTimeout(() => {
			if (id === token) advance();
		}, 700);
	}

	function advance() {
		token++;
		if (at + 2 >= plies.length) return finishScenario();
		at += 2;
		missed = false;
		hints = 0;
		tried = undefined;
		back = 0;
		phase = { kind: 'ask' };
	}

	/** The next hint in prep: the idea first, then the move. */
	function hint() {
		tried = undefined;
		hints++;
	}

	function finishScenario() {
		recordScenario();
		phase = { kind: n + 1 < order.length ? 'between' : 'results' };
	}

	/**
	 * Saves the scenario just played, once. A quiz scenario counts as a Hard run
	 * of its line, and the try is saved as it now stands. A prep scenario counts
	 * for nothing. The last one ends the session.
	 */
	function recordScenario() {
		if (outcomes.length > n) return;
		const played = line!;
		const was = score(progress.line(opening.id, played.id), Date.now());
		if (!prep) progress.finishRun(opening.id, played.id, 'hard', results);
		outcomes.push({
			line: played,
			missed: numbers.filter((_, i) => results[i].missed),
			hinted: numbers.filter((_, i) => !results[i].missed && results[i].hints > 0),
			hints: results.reduce((sum, r) => sum + r.hints, 0),
			moves: results.length,
			before: was,
			after: score(progress.line(opening.id, played.id), Date.now())
		});
		const last = n + 1 >= order.length;
		if (attempt) {
			progress.quizTry(opening.id, attempt, outcomes.filter(spotless).length, order.length);
			if (last) attempt = undefined;
		}
		if (last && prep) progress.studied();
	}

	function takeBack() {
		token++;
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
		switch (phase.kind) {
			case 'ask': {
				// The first hint rings the piece to move, and the second draws the move.
				const shapes: Shape[] = [];
				if (hints >= 1) shapes.push({ from: p.from, brush: 'hint' });
				if (revealed) shapes.push({ from: p.from, to: p.to, brush: 'move' });
				return {
					fen: p.fenBefore,
					lastMove: before && [before.from, before.to],
					// Once the move is drawn, it is the only one the board accepts.
					dests: revealed ? new Map([[p.from, [p.to]]]) : legalMoves(p.fenBefore),
					shapes,
					squares: tried ? { [tried.to]: 'wrong' } : {},
					label: `${me} to move${before ? ` after ${before.label}` : ''}.${tried ? ` ${tried.label} was taken back.` : ''}`
				};
			}
			case 'miss':
				return {
					fen: p.fenBefore,
					lastMove: before && [before.from, before.to],
					dests: new Map([[p.from, [p.to]]]),
					shapes: [{ from: p.from, to: p.to, brush: 'move' }],
					squares: {},
					label: `${me} to move${before ? ` after ${before.label}` : ''}. The lesson move is ${p.label}.`
				};
			case 'correct': {
				// In prep the learner can step back through the moves so far. `looked` is the one shown.
				const l = looked ?? p;
				return {
					fen: l.fenAfter,
					lastMove: [l.from, l.to],
					// Prep explains the move, so it draws what the explanation points at.
					shapes: prep
						? [
								...(l.mine ? [{ from: l.from, to: l.to, brush: 'move' }] : []),
								...(l.step.arrows ?? []).map((a) => ({ from: a.from, to: a.to, brush: a.kind })),
								...(l.step.marks ?? []).map((k) => ({ from: k.square, brush: k.kind }))
							]
						: [],
					squares: prep ? {} : { [p.from]: 'good', [p.to]: 'good' },
					label: back ? `Looking back at ${l.label}.` : `You played ${p.label}, the lesson move.`
				};
			}
			case 'intro':
			case 'between':
			case 'results': {
				const last = plies[plies.length - 1];
				if (!last) return { fen: START, shapes: [], squares: {}, label: 'The starting position.' };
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
				return {
					fen: m.fen,
					lastMove: [m.from, m.to],
					shapes: [],
					squares: phase.kind === 'alt' ? { [m.from]: 'alt', [m.to]: 'alt' } : {},
					label: `You played ${m.label}.`
				};
			}
		}
	});

	/** The moves so far. Later ones are left out, so the list does not give the line away. */
	const chips = $derived.by(() => {
		if (phase.kind === 'between') return plies.map((p) => ({ text: p.chip, style: 'done' }));
		return plies
			.filter((p) => p.index <= at)
			.map((p) => {
				if (p.index < at) return { text: p.chip, style: 'done' };
				if (phase.kind === 'correct') return { text: p.chip, style: 'good' };
				if (phase.kind === 'miss') return { text: phase.move.label, style: 'bad' };
				if (phase.kind === 'alt') return { text: phase.move.label, style: 'alt' };
				return { text: pendingChip(p), style: 'pending' };
			});
	});
	const CHIP: Record<string, string> = {
		done: 'bg-mist text-ink',
		pending: 'bg-paper text-pine ring-[1.5px] ring-inset ring-pine',
		good: 'bg-pine-wash text-pine-deep',
		bad: 'bg-coral-wash text-coral-deep',
		alt: 'bg-idea-wash text-idea-deep'
	};

	/** The longest the quiz ever stays closed. */
	const LONGEST = quizGap(Number.MAX_SAFE_INTEGER);

	/** What this try is for, e.g. "try for pass 2 of 3". */
	const tryFor = $derived(
		passes === 0
			? 'first try'
			: passes < QUIZ_PASSES
				? `try for pass ${passes + 1} of ${QUIZ_PASSES}`
				: 'renewal'
	);

	function passLabel(done: number): string {
		if (done === 0) return 'No passes yet';
		if (done <= QUIZ_PASSES) return `Passed ${done} of ${QUIZ_PASSES}`;
		return `Mastered · renewed ${times(done - QUIZ_PASSES)}`;
	}

	/** How a prep scenario went, in a sentence. */
	function recap(o: Outcome): string {
		const parts: string[] = [];
		if (o.hinted.length)
			parts.push(
				o.hinted.length === 1
					? `one hint on move ${o.hinted[0]}`
					: `hints on moves ${list(o.hinted)}`
			);
		if (o.missed.length)
			parts.push(
				o.missed.length === 1
					? `a miss on move ${o.missed[0]}`
					: `misses on moves ${list(o.missed)}`
			);
		const played = `You played all ${numberWord(o.moves)} moves`;
		return parts.length
			? `${played}, with ${parts.join(' and ')}.`
			: `${played} without a hint or a miss.`;
	}

	const lineAt = (l: Line) => ({ opening: opening.id, line: l.id });
	const lineHref = (l: Line) => resolve('/openings/[opening]/[line]', lineAt(l));

	const rows = $derived(
		outcomes.map((o): Row => {
			const lineTrigger = triggerOf(opening, o.line);
			const misses = o.missed.length;
			if (prep) {
				return {
					name: o.line.title,
					detail: lineTrigger,
					to: lineAt(o.line),
					tag: misses
						? misses === 1
							? `Missed move ${o.missed[0]}`
							: `${misses} misses`
						: o.hints
							? `${count(o.hints, 'hint')} used`
							: 'Clean',
					kind: misses ? 'miss' : o.hints ? 'hint' : 'ok'
				};
			}
			return {
				name: o.line.title,
				detail: misses
					? `${lineTrigger} · missed ${misses === 1 ? 'move' : 'moves'} ${list(o.missed)}`
					: lineTrigger,
				to: lineAt(o.line),
				tag: misses ? count(misses, 'miss', 'misses') : 'Clean',
				kind: misses ? 'miss' : 'ok',
				score: o.before === o.after ? `${o.after}` : `${o.before} → ${o.after}`
			};
		})
	);

	/** Everything a page shows above its buttons. */
	interface Hero {
		kicker: string;
		title: string;
		sub: string;
		ring?: { clean: number; total: number };
		crest?: boolean;
		pips?: { passes: number; label: string };
		bullets?: { mark: string; bold: string; text: string }[];
		ladder?: number;
		listTitle?: string;
		rows?: Row[];
		foot?: string;
	}

	const hero = $derived.by((): Hero | undefined => {
		const name = opening.name;
		const { since = 0, next } = standing;
		const now = Date.now();
		const opensAt = standing.opensAt ?? now;
		const passedAt = record?.passedAt ?? now;

		if (page === 'locked' && prep) {
			return {
				kicker: 'Quiz prep · locked',
				title: 'Drill a line first.',
				sub: 'Quiz prep mixes the lines you have drilled. Finish a drill on Easy, Medium or Hard, and it opens with that line.',
				listTitle: `Lines to drill · ${opening.lines.length}`,
				rows: opening.lines.map((l): Row => ({
					name: l.title,
					detail: triggerOf(opening, l),
					tag: 'Drill ›',
					kind: 'todo',
					to: lineAt(l)
				}))
			};
		}

		if (page === 'locked') {
			return {
				kicker: `${name} quiz · locked`,
				title: 'Learn every line first.',
				sub: 'The quiz mixes all of this opening’s lines, so it opens once you have been through each one in Learn.',
				listTitle: `Left to learn · ${unlearned.length} of ${opening.lines.length}`,
				rows: unlearned.map((l): Row => ({
					name: l.title,
					detail: triggerOf(opening, l),
					tag: 'Learn ›',
					kind: 'todo',
					to: lineAt(l)
				}))
			};
		}

		if (page === 'closed') {
			if (passes >= QUIZ_PASSES) {
				return {
					kicker: `${name} · mastered`,
					title: `Mastered. The quiz opens ${opensWhen(opensAt, now)}.`,
					sub: `The mastery stands until then. Passing the quiz when it opens makes it stand for ${next} days. Here is what you can do now.`,
					pips: { passes, label: passLabel(passes) },
					ladder: passes
				};
			}
			return {
				kicker: `${name} quiz · passed ${passes} of ${QUIZ_PASSES}`,
				title: `The quiz opens ${opensWhen(opensAt, now)}.`,
				sub:
					passes + 1 === QUIZ_PASSES
						? `You passed it ${ago(since, passedAt)}, and that pass is safe. The next one masters the ${name}. Here is what you can do now.`
						: `You passed it ${ago(since, passedAt)}, and that pass is safe. A night’s sleep before the next try is the part that makes it stick. Here is what you can do now.`,
				pips: { passes, label: passLabel(passes) },
				ladder: passes
			};
		}

		if (page === 'intro' && prep) {
			return {
				kicker: 'Quiz prep · not scored',
				title: 'A practice run, with help.',
				sub: partial
					? `Mixed scenarios from ${pool.length === 1 ? 'the line' : `the ${numberWord(pool.length)} lines`} you have drilled so far, as often as you like. Each line you drill joins in. About ${count(minutes, 'minute')}.`
					: `The same mixed scenarios as the quiz, as often as you like. About ${count(minutes, 'minute')}.`,
				bullets: [
					{
						mark: '?',
						bold: 'Hints on every move.',
						text: 'Ask once for the idea, and again for the move.'
					},
					{ mark: '✓', bold: 'The reason is shown', text: 'after each right move.' },
					{ mark: 'A', bold: 'The line is named', text: 'as soon as its scenario ends.' },
					{
						mark: '0',
						bold: 'Nothing is scored.',
						text: 'It can’t pass or fail the quiz, and line scores don’t move. It still counts as a day for your streak.'
					}
				]
			};
		}

		if (page === 'intro') {
			const renewal = passes >= QUIZ_PASSES;
			const six = {
				mark: `${scenarios}`,
				bold: `${NumberWord(scenarios)} scenarios in a row.`,
				text: `The first starts from move one and the rest from where the lines split. ${them} picks a line at random each time.`
			};
			const hidden = {
				mark: '?',
				bold: 'Line names are hidden',
				text: 'until the results, and so is the list of what’s coming.'
			};
			const counts = {
				mark: '!',
				bold: 'Your first move starts the try.',
				text: 'Leaving or starting again before the end counts as a try that wasn’t a pass.'
			};
			if (renewal) {
				return {
					kicker: `${name} quiz · renewal`,
					title: `${NumberWord(scenarios)} games to renew your mastery.`,
					sub: `You ${passes === QUIZ_PASSES ? 'mastered this' : 'last renewed this'} ${ago(since, passedAt)}. A pass today makes it stand for ${next} days. A try with a miss costs nothing, and the opening stays mastered.`,
					bullets: [
						six,
						hidden,
						{
							mark: '×',
							bold: 'No hints.',
							text: 'A wrong move shows the lesson move and counts as a miss.'
						},
						counts,
						{
							mark: '→',
							bold: `After a pass the quiz closes for ${next} days.`,
							text:
								next > quizGap(passes)
									? `Each renewal makes the wait longer, up to ${LONGEST} days.`
									: `That is the longest the wait gets.`
						}
					],
					pips: {
						passes,
						label: passes === QUIZ_PASSES ? 'Mastered · not renewed yet' : passLabel(passes)
					},
					ladder: passes
				};
			}
			return {
				kicker: `${name} quiz · ${tryFor}`,
				title: `${NumberWord(scenarios)} games. You won’t know which line is coming.`,
				sub: `About ${minutes} minutes. Every scenario has to be clean for the try to count as a pass.${
					passes === 0
						? ` ${NumberWord(QUIZ_PASSES)} passes, on different days, master the opening.`
						: ''
				}`,
				bullets: [
					six,
					hidden,
					{
						mark: '×',
						bold: 'No hints.',
						text: 'A wrong move shows the lesson move and counts as a miss. A try with a miss costs nothing, and you can go again right away.'
					},
					counts,
					{
						mark: '→',
						bold: 'After a pass the quiz closes for a while:',
						text: `${waitWords(next)}${
							passes === 0 ? ', after a first pass' : ' this time'
						}. Coming back after a gap is what makes an opening stick.`
					}
				],
				pips: { passes, label: passLabel(passes) },
				ladder: passes
			};
		}

		if (page !== 'results') return undefined;
		const total = outcomes.length;
		const ring = { clean, total };

		if (prep) {
			const worst =
				outcomes.find((o) => o.missed.length) ?? [...outcomes].sort((a, b) => b.hints - a.hints)[0];
			const again = named(worst.line.title);
			return {
				kicker: 'Quiz prep done · not scored',
				title: `${NumberWord(total)} ${total === 1 ? 'scenario' : 'scenarios'} practiced`,
				sub: 'Nothing here changed your scores or your quiz passes. Today counts for your streak.',
				listTitle: 'How each line went',
				rows,
				foot: spotless(worst)
					? 'Every scenario without a hint or a miss, which is what the quiz asks for.'
					: `${again[0].toUpperCase()}${again.slice(1)} is the one to look at again before the real quiz.`
			};
		}

		const leftOut = opening.lines.filter((l) => !order.includes(l.id)).map((l) => l.title);
		const skipped = leftOut.length ? `Didn’t come up this time: ${list(leftOut)}. ` : '';
		const scoreNow = openingScore(saved(), now);
		const lineScore =
			scoreNow === scoreBefore
				? `Your line score held at ${scoreNow}%.`
				: `Your line score went from ${scoreBefore}% to ${scoreNow}%.`;
		const listTitle = `What ${them} played`;

		if (!all) {
			const slipped = outcomes.filter((o) => o.missed.length);
			const misses = slipped.reduce((sum, o) => sum + o.missed.length, 0);
			const where =
				slipped.length === 1
					? `${NumberWord(misses)} ${misses === 1 ? 'miss' : 'misses'}, in ${named(slipped[0].line.title)}.`
					: `Misses in ${numberWord(slipped.length)} scenarios.`;
			const kept =
				passes === 0
					? ''
					: passes >= QUIZ_PASSES
						? ' the renewal is still open,'
						: ` you keep your ${passes === 1 ? 'pass' : 'passes'},`;
			return {
				kicker: `${name} quiz · not a pass this time`,
				title: `${clean} of ${total} clean`,
				sub: `${where} A try with a miss costs nothing:${kept} the clean lines still scored, and you can go again now.`,
				ring,
				pips: {
					passes,
					label:
						passes === 0
							? 'No passes yet'
							: passes >= QUIZ_PASSES
								? 'Renewal still open'
								: `Still passed ${passes} of ${QUIZ_PASSES}`
				},
				ladder: passes,
				listTitle,
				rows,
				foot:
					slips.length === 1
						? `The miss: in ${named(slips[0].title)} you played ${slips[0].played}, and the lesson move is ${slips[0].lesson}. Quiz prep will give you that line again with the reason shown.`
						: 'Quiz prep will give you those lines again, with the reason shown after each right move.'
			};
		}

		const gap = quizGap(passes);
		if (passes < QUIZ_PASSES) {
			const more = QUIZ_PASSES - passes;
			return {
				kicker: `${name} quiz · pass ${passes} of ${QUIZ_PASSES}`,
				title: `Passed. ${NumberWord(more)} more ${more === 1 ? 'masters' : 'master'} it.`,
				sub: `All ${numberWord(total)} clean. The quiz is closed for ${waitWords(gap)} and opens again ${onDay(opensAt, now)}.`,
				ring,
				pips: { passes, label: passLabel(passes) },
				ladder: passes,
				listTitle,
				rows,
				foot: skipped + lineScore
			};
		}

		if (passes === QUIZ_PASSES) {
			const dates = (record?.passDates ?? []).slice(-QUIZ_PASSES);
			const nth = ordinal(QUIZ_PASSES);
			const when =
				dates.length === QUIZ_PASSES
					? ` · ${list(dates.map((d) => (daysBetween(d, now) === 0 ? 'today' : shortDate(d))))}`
					: '';
			return {
				kicker: `${nth[0].toUpperCase()}${nth.slice(1)} pass${when}`,
				title: `${name} mastered`,
				sub: `${NumberWord(QUIZ_PASSES)} clean quizzes on ${numberWord(QUIZ_PASSES)} different days. It stands for ${gap} days. The quiz opens again then, and passing it makes the mastery stand for ${next}.`,
				crest: true,
				pips: { passes: QUIZ_PASSES, label: passLabel(passes) },
				ladder: passes,
				listTitle,
				rows,
				foot: `${skipped}Every line that ${leftOut.length ? 'did' : 'came up'} is at 100.`
			};
		}

		const last = quizGap(passes - 1);
		return {
			kicker: `${name} quiz · ${ordinal(passes - QUIZ_PASSES)} renewal`,
			title: 'Mastery renewed',
			sub:
				last < gap
					? `It now stands for ${gap} days, until ${shortDate(opensAt)}. Last time it stood for ${last}.`
					: `It stands for another ${gap} days, until ${shortDate(opensAt)}.`,
			ring,
			pips: { passes: QUIZ_PASSES, label: passLabel(passes) },
			ladder: passes,
			listTitle,
			rows,
			foot: outcomes.every((o) => o.before === 100)
				? `${skipped}All ${numberWord(total)} lines held at 100.`
				: skipped + lineScore
		};
	});

	/** A line that is due, to offer while the quiz is closed. */
	const due = $derived.by(() => {
		const now = Date.now();
		return opening.lines.find((l) => isDue(progress.line(opening.id, l.id), now));
	});
	const quizOpen = $derived(standing.status === 'ready' || standing.status === 'retake');

	const overview = $derived(resolve('/openings/[opening]', { opening: opening.id }));
	const quizHref = $derived(resolve('/openings/[opening]/quiz', { opening: opening.id }));
	const prepHref = $derived(resolve('/openings/[opening]/quiz/prep', { opening: opening.id }));

	const kicker = $derived(
		prep ? 'text-[13px] font-semibold tracking-wide text-idea-deep uppercase' : EYEBROW
	);
	const NOT_SCORED =
		'rounded-full bg-paper font-semibold text-idea-deep ring-1 ring-idea-line ring-inset';
	const HINT_BUTTON =
		'flex h-12 w-full items-center justify-center rounded-xl border-[1.5px] border-dashed border-idea bg-idea-mist text-[15px] font-semibold text-idea-deep hover:bg-idea-wash';
	const PREP_BUTTON =
		'flex h-13 items-center justify-center rounded-xl bg-idea-deep px-5 text-base font-semibold text-white hover:bg-idea-ink';
</script>

<!-- Where the learner is in the session. It stays put under the site header. -->
<div class="border-b border-line {prep ? 'bg-idea-wash' : 'bg-paper'}">
	<div
		class="mx-auto flex min-h-14 max-w-[1360px] flex-wrap items-center gap-x-5 gap-y-0.5 px-3 py-2 sm:px-8"
	>
		<p class="text-[15px] text-ink-soft">
			{#if page}
				<a href={overview} class="hover:text-ink">{opening.name}</a>
				<span aria-hidden="true">›</span>
				<b class="font-semibold text-ink">
					{prep ? 'Quiz prep' : page === 'results' ? 'Quiz results' : 'Quiz'}
				</b>
			{:else}
				{prep ? 'Quiz prep' : `${opening.name} quiz`}
				<span aria-hidden="true">›</span>
				<b class="font-semibold text-ink">Scenario {n + 1} of {order.length}</b>
			{/if}
		</p>
		{#if !page}
			<span class="flex w-24 gap-1 sm:w-40" aria-hidden="true">
				{#each order as id, i (id)}
					<i
						class="h-2 flex-1 rounded {prep
							? i < outcomes.length
								? 'bg-idea'
								: 'bg-paper ring-[1.5px] ring-idea ring-inset'
							: i < outcomes.length
								? 'bg-pine'
								: 'bg-[#c3ccc6]'}"
						style:background={i === n && i >= outcomes.length
							? `linear-gradient(90deg, var(${prep ? '--color-idea' : '--color-pine'}) 50%, ${prep ? '#ffffff' : '#c3ccc6'} 50%)`
							: undefined}
					></i>
				{/each}
			</span>
		{/if}
		<span class="flex-1"></span>
		{#if !page}
			<a
				href={overview}
				class="flex h-11 items-center text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-ink"
			>
				Leave {prep ? 'prep' : 'quiz'}
			</a>
			<!-- A phone has no room for the session panel, so its one line of context goes here. -->
			<p class="w-full text-xs text-ink-mute md:hidden">
				{prep ? 'Not scored · hints on request' : `${opening.name} · ${tryFor}`}
			</p>
		{:else if prep}
			<span class="{NOT_SCORED} px-2.5 py-1 text-[13px]">Not scored</span>
		{/if}
	</div>
</div>

{#if page && hero}
	<SessionPage {prep} {...hero}>
		{#snippet actions()}
			{#if page === 'locked'}
				<a href={overview} class="{ACTION} {ACTION_OUTLINE}">Back to {opening.name}</a>
			{:else if page === 'closed'}
				<a href={prepHref} class="{ACTION} {ACTION_PREP}">
					Do quiz prep · mixed scenarios, with hints
				</a>
				{#if due}
					<a href={lineHref(due)} class="{ACTION} {ACTION_OUTLINE}">Refresh a line: {due.title}</a>
				{:else if passes >= QUIZ_PASSES}
					<a href={resolve('/')} class="{ACTION} {ACTION_OUTLINE}">Start another opening</a>
				{/if}
				<a href={overview} class={ACTION_LINK}>Back to {opening.name}</a>
			{:else if page === 'intro' && prep}
				<button type="button" class="{ACTION} {ACTION_PREP}" onclick={start}>
					Start quiz prep
				</button>
				<a href={overview} class={ACTION_LINK}>Back to {opening.name}</a>
			{:else if page === 'intro'}
				{#if stopped || engine === 'down'}
					<div
						role="status"
						class="flex flex-col gap-1.5 rounded-2xl border border-amber bg-amber-wash px-4 py-3 text-[15px] leading-[1.45]"
					>
						{#if stopped === 'canceled'}
							<p>
								<b>The chess engine stopped during your try,</b> so it doesn’t count as a try. The scenarios
								you finished still count for their lines.
							</p>
						{:else if stopped === 'missed'}
							<p>
								<b>The chess engine stopped during your try.</b> The try already had a miss, so it counts
								as a try that wasn’t a pass.
							</p>
						{/if}
						{#if engine === 'down'}
							<p>
								<b>The quiz can’t start right now.</b> It needs the chess engine to check moves, and the
								engine isn’t working. Check your connection and try again. Quiz prep works without it.
							</p>
						{/if}
					</div>
				{/if}
				{#if engine === 'down'}
					<button type="button" class="{ACTION} {ACTION_SOLID}" onclick={checkEngine}>
						Try again
					</button>
				{:else}
					<button
						type="button"
						class={[ACTION, ACTION_SOLID, engine === 'loading' && 'opacity-60']}
						disabled={engine === 'loading'}
						onclick={start}
					>
						{engine === 'loading' ? 'Getting the quiz ready…' : 'Start the quiz'}
					</button>
				{/if}
				<a href={prepHref} class="{ACTION} {ACTION_PREP_OUTLINE}">
					Warm up with quiz prep first · not scored
				</a>
				<a href={overview} class={ACTION_LINK}>Back to {opening.name}</a>
			{:else if prep}
				<button type="button" class="{ACTION} {ACTION_PREP}" onclick={start}>Go again</button>
				<!-- Only while the quiz is open. After a pass it is closed for a while. -->
				{#if quizOpen}
					<a href={quizHref} class="{ACTION} {ACTION_OUTLINE}">Take the quiz</a>
				{/if}
				<a href={overview} class="{ACTION} {ACTION_OUTLINE}">Back to {opening.name}</a>
			{:else if !all}
				<button type="button" class="{ACTION} {ACTION_SOLID}" onclick={start}>Try again</button>
				<a href={prepHref} class="{ACTION} {ACTION_PREP_OUTLINE}">
					Practice in quiz prep · not scored
				</a>
				<a href={overview} class={ACTION_LINK}>Back to {opening.name}</a>
			{:else}
				<a href={overview} class="{ACTION} {ACTION_SOLID}">Back to {opening.name}</a>
				<a href={prepHref} class="{ACTION} {ACTION_PREP_OUTLINE}">Quiz prep · not scored</a>
				{#if passes === QUIZ_PASSES}
					<a href={resolve('/')} class="{ACTION} {ACTION_OUTLINE}">Start another opening</a>
				{/if}
			{/if}
		{/snippet}
	</SessionPage>
{:else}
	<main
		class="mx-auto flex max-w-[1360px] flex-wrap items-start justify-center gap-6 px-3 py-5 sm:gap-8 sm:px-8"
	>
		<!-- As on the lesson screen, the board stays put beside the panel. -->
		<section
			aria-label="Board"
			class="flex min-w-0 flex-[999_1_480px] justify-center lg:sticky lg:top-5"
		>
			<div class="flex w-full max-w-[min(720px,max(320px,calc(100dvh-15rem)))] flex-col gap-2.5">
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
			<div
				class="flex flex-col gap-3.5 rounded-2xl p-5 max-md:hidden sm:p-6 {prep
					? 'border-[1.5px] border-dashed border-idea bg-idea-mist'
					: 'border border-line bg-paper'}"
			>
				<p
					class="flex items-center gap-2 text-[13px] font-semibold {prep
						? 'text-idea-deep'
						: 'text-ink-mute'}"
				>
					{#if prep}
						Quiz prep
						<span class="{NOT_SCORED} px-2 py-0.5 text-xs">Not scored</span>
					{:else}
						{opening.name} quiz · {tryFor}
					{/if}
				</p>
				<h1 class="font-display text-[30px] leading-[1.1] font-bold">
					Scenario {n + 1} of {order.length}
				</h1>
				<div class="flex gap-2.5" aria-hidden="true">
					{#each order as id, i (id)}
						{#if i < outcomes.length}
							<span
								class="flex size-[26px] items-center justify-center rounded-full text-sm font-bold {prep
									? 'bg-[#dce7f8] text-idea-deep'
									: outcomes[i].missed.length
										? 'bg-coral-wash text-coral-deep'
										: 'bg-pine-wash text-pine-deep'}"
							>
								{#if !prep && outcomes[i].missed.length}
									×
								{:else}
									<svg
										width="14"
										height="14"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="3"
										stroke-linecap="round"
										stroke-linejoin="round"
									>
										<path d="M5 12l5 5L20 7" />
									</svg>
								{/if}
							</span>
						{:else if i === n}
							<span
								class="size-[26px] rounded-full {prep
									? 'bg-idea shadow-[0_0_0_4px_#dce7f8]'
									: 'bg-pine shadow-[0_0_0_4px_var(--color-pine-wash)]'}"
							></span>
						{:else}
							<span
								class="flex size-[26px] items-center justify-center rounded-full border-2 border-dashed border-[#b9c4be] text-xs font-bold text-ink-mute"
							>
								?
							</span>
						{/if}
					{/each}
				</div>
				<p class="text-sm leading-normal {prep ? 'text-[#2b3f5e]' : 'text-ink-mute'}">
					{#if prep}
						A practice run. Hints on request, the reason after each right move, and the line is
						named when its scenario ends.
					{:else}
						{them} picks a line at random each time. Line names stay hidden until the results.
					{/if}
				</p>
			</div>

			<div class="flex flex-col gap-2.5 rounded-2xl border border-line bg-paper px-5 py-4">
				<p class="text-[13px] font-semibold text-ink-mute">The line so far</p>
				<div class="flex flex-wrap gap-1.5">
					{#each chips as c, i (i)}
						<span class="rounded-lg px-2 py-1 text-sm font-semibold tabular-nums {CHIP[c.style]}">
							{c.text}
						</span>
					{/each}
				</div>
			</div>

			<!-- On a phone this sits right under the board, above the move list. -->
			<div class="flex flex-col gap-4 max-md:order-first">
				{#if phase.kind === 'ask' && prep && revealed}
					<!-- The second hint. The reason is kept back until the move is played. -->
					<div class="overflow-hidden rounded-2xl border border-line bg-paper">
						<div class="flex items-center gap-2.5 bg-idea-wash px-6 py-3 text-idea-deep">
							<b class="flex-1">Here’s the move</b>
							<span class="{NOT_SCORED} px-2 py-0.5 text-xs whitespace-nowrap">Hint 2 of 2</span>
						</div>
						<div class="flex flex-col gap-2.5 px-6 pt-4 pb-5">
							<h2 class={HEADING}>{asked.label}</h2>
							<p class="text-lg leading-relaxed">
								Play it on the board to go on. The reason comes once it’s played.
							</p>
							<p class="text-sm text-ink-mute">Not scored. In the quiz there are no hints.</p>
						</div>
					</div>
				{:else if phase.kind === 'ask' && tried}
					<!-- Prep takes a wrong move back and does not judge it. -->
					<div class="overflow-hidden rounded-2xl border border-line bg-paper">
						<div class="bg-idea-wash px-6 py-3 font-bold text-idea-deep">
							Not that one. Try again
						</div>
						<div class="flex flex-col gap-2.5 px-6 pt-4 pb-5">
							<h2 class={HEADING}>
								<span class="whitespace-nowrap">{tried.label}</span> is not the lesson move
							</h2>
							<p class="text-lg leading-relaxed">
								It has been taken back. Have another go, or ask for
								{hints === 0 ? 'a hint' : 'the move'}.
							</p>
							{#if hints >= 1}
								<div class={IDEA_BOX}>
									{#if asked.step.hint}<b>The idea.</b> {asked.step.hint}{/if}
									The piece to move is ringed.
								</div>
							{/if}
							<p class="text-sm text-ink-mute">
								Not scored. In the quiz a wrong move counts as a miss.
							</p>
						</div>
					</div>
					<button type="button" class={HINT_BUTTON} onclick={hint}>
						{hints === 0 ? 'Give me a hint' : 'Show me the move'}
					</button>
				{:else if phase.kind === 'ask'}
					<div class={CARD}>
						<p class={kicker}>
							Your move · {prep ? 'prep' : 'quiz'}{hints === 1 ? ' · hint 1 of 2' : ''}
						</p>
						<h2 class={HEADING}>
							{chose && before
								? `${them} chose ${before.label}`
								: `Find ${me}’s move ${moveNumber}`}
						</h2>
						{#if hints === 1}
							<div class={IDEA_BOX}>
								{#if asked.step.hint}<b>The idea.</b> {asked.step.hint}{/if}
								The piece to move is ringed.
							</div>
							<p class="text-sm text-ink-mute">
								Not scored. Still stuck? The second hint shows the move.
							</p>
						{:else}
							<p class="text-[17px] leading-relaxed text-ink-soft">
								{#if before && !chose}{them} played {before.label}.{/if}
								Play what you learned.
								{#if prep}
									If you’re stuck, ask: the idea comes first, then the move.
								{:else if chose}
									There are no hints. All {numberWord(order.length)} scenarios have to be clean for this
									try to be a pass.
								{:else}
									There are no hints.
								{/if}
							</p>
							{#if prep}
								<p class="text-sm text-ink-mute">Not scored. A hint costs nothing here.</p>
							{/if}
						{/if}
					</div>
					{#if prep}
						<button type="button" class={HINT_BUTTON} onclick={hint}>
							{hints === 0 ? 'Give me a hint' : 'Show me the move'}
						</button>
					{/if}
				{:else if phase.kind === 'correct' && back}
					<!-- Looking back in prep changes nothing. It only shows an earlier move again. -->
					<div class={CARD}>
						<p class={kicker}>Looking back · {looked.mine ? 'your move' : `${them}’s move`}</p>
						<h2 class={HEADING}>{looked.label}</h2>
						<p class="text-lg leading-relaxed"><RichText text={looked.step.why} /></p>
					</div>
					<div class="flex gap-2.5">
						<button
							type="button"
							class={[SECONDARY, back >= at && 'opacity-40']}
							disabled={back >= at}
							onclick={() => back++}
						>
							Previous
						</button>
						<button type="button" class="{PREP_BUTTON} flex-1" onclick={() => back--}>
							{back === 1 ? `Back to ${asked.label}` : 'Next'}
						</button>
					</div>
				{:else if phase.kind === 'correct'}
					<div class="overflow-hidden rounded-2xl border border-line bg-paper">
						<div class="bg-pine-wash px-6 py-3 font-bold text-pine-deep">
							{prep ? 'Right' : 'Correct'}
						</div>
						<div class="flex flex-col gap-2.5 px-6 pt-4 pb-5">
							<h2 class={HEADING}>{asked.label}</h2>
							{#if prep}
								<p class="text-lg leading-relaxed"><RichText text={asked.step.why} /></p>
								<p class="text-sm text-ink-mute">
									Prep shows the reason after each right move. The quiz does not.
								</p>
							{/if}
						</div>
					</div>
					{#if prep}
						<div class="flex gap-2.5">
							<button
								type="button"
								class={[SECONDARY, at === 0 && 'opacity-40']}
								disabled={at === 0}
								onclick={() => back++}
							>
								Previous
							</button>
							<button type="button" class="{PREP_BUTTON} flex-1" onclick={advance}>
								{at + 2 >= plies.length
									? 'Finish the scenario'
									: at + 1 < plies.length
										? `Next: ${them} replies`
										: 'Next'}
							</button>
						</div>
					{/if}
				{:else if phase.kind === 'checking'}
					<Feedback verdict={phase} />
				{:else if phase.kind === 'miss'}
					<div class="overflow-hidden rounded-2xl border border-line bg-paper">
						<div class="bg-coral-wash px-6 py-3 font-bold text-coral-deep">Miss</div>
						<div class="flex flex-col gap-2.5 px-6 pt-4 pb-5">
							<h2 class={HEADING}>
								The lesson move is <span class="whitespace-nowrap">{asked.label}</span>
							</h2>
							<p class="text-[17px] leading-relaxed">
								You played {phase.move.label}. Play the move shown by the arrow and the scenario
								goes on.
							</p>
							<p class="text-sm text-ink-mute">
								This try can’t be a pass now. It costs nothing, and you can start a new one whenever
								you like.
							</p>
						</div>
					</div>
					<button type="button" class={QUIET} onclick={start}>Start the quiz again</button>
				{:else if phase.kind === 'alt'}
					<Feedback verdict={phase} />
					<button type="button" class={PRIMARY} onclick={takeBack}>
						Take back and play the lesson move
					</button>
					<!-- Without this, someone who cannot recall the lesson move has no way on. -->
					<button
						type="button"
						class={QUIET}
						onclick={() => phase.kind === 'alt' && miss(phase.move)}
					>
						Show the lesson move (counts as a miss)
					</button>
				{:else if phase.kind === 'between'}
					<div class={CARD}>
						<p class={kicker}>Scenario {n + 1} done · {prep ? 'prep' : 'quiz'}</p>
						{#if prep}
							<h2 class={HEADING}>That was {named(ended.line.title)}.</h2>
							<p class="text-[17px] leading-relaxed text-ink-soft">{recap(ended)}</p>
							<p class="text-sm text-ink-mute">
								{NumberWord(left)}
								{left === 1 ? 'scenario' : 'scenarios'} to go. Nothing is scored.
							</p>
						{:else}
							<h2 class={HEADING}>
								{ended.missed.length
									? `${NumberWord(ended.missed.length)} ${ended.missed.length === 1 ? 'miss' : 'misses'}.`
									: 'Clean.'}
							</h2>
							<p class="text-[17px] leading-relaxed text-ink-soft">
								The line’s name stays hidden until the results.
							</p>
							<p class="text-sm text-ink-mute">
								{NumberWord(left)}
								{left === 1 ? 'scenario' : 'scenarios'} to go.
							</p>
						{/if}
					</div>
					<button type="button" class={prep ? PREP_BUTTON : PRIMARY} onclick={() => begin(n + 1)}>
						Next scenario
					</button>
				{/if}
			</div>
		</aside>
	</main>
{/if}

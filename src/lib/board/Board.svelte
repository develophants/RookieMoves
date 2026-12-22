<script lang="ts">
	import { Chess } from 'chess.js';
	import { Chessground } from 'chessground';
	import type { Api } from 'chessground/api';
	import type { Config } from 'chessground/config';
	import type { Key } from 'chessground/types';
	import { onMount } from 'svelte';
	import type { Shape } from './moves.ts';
	import 'chessground/assets/chessground.base.css';
	import 'chessground/assets/chessground.cburnett.css';
	import './board.css';

	interface Props {
		fen: string;
		orientation: 'white' | 'black';
		lastMove?: [string, string];
		/** Legal moves by origin square. Leave out to make the board read-only. */
		dests?: Map<string, string[]>;
		shapes?: Shape[];
		/** Extra CSS classes by square: 'good', 'wrong' or 'alt'. */
		squares?: Record<string, string>;
		onmove?: (from: string, to: string) => void;
		/** Called with the square whenever one is pressed, movable or not. */
		onselect?: (square: string) => void;
		/** Describes the position for screen readers. */
		label: string;
		/** File letters and rank numbers. Off for small boards, such as the catalog's. */
		coordinates?: boolean;
	}

	let {
		fen,
		orientation,
		lastMove,
		dests,
		shapes = [],
		squares = {},
		onmove,
		onselect,
		label,
		coordinates = true
	}: Props = $props();

	const brush = (key: string, color: string) => ({ key, color, opacity: 1, lineWidth: 10 });
	const BRUSHES = {
		green: brush('green', '#1E6B57'),
		red: brush('red', '#C8442F'),
		blue: brush('blue', '#2F5FB3'),
		yellow: brush('yellow', '#D99A2B'),
		move: brush('move', '#1E6B57'),
		aim: brush('aim', '#2F5FB3'),
		threat: brush('threat', '#C8442F'),
		hint: brush('hint', '#D99A2B')
	};

	function config(): Config {
		const position = new Chess(fen);
		const turn = position.turn() === 'w' ? 'white' : 'black';
		return {
			fen,
			orientation,
			turnColor: turn,
			check: position.inCheck(),
			lastMove: lastMove as Key[] | undefined,
			coordinates,
			animation: { enabled: true, duration: 220 },
			highlight: {
				lastMove: true,
				check: true,
				custom: new Map(Object.entries(squares)) as Map<Key, string>
			},
			movable: {
				free: false,
				color: dests ? turn : undefined,
				dests: (dests ?? new Map()) as Map<Key, Key[]>,
				showDests: true,
				events: { after: (from, to) => onmove?.(from, to) }
			},
			events: { select: (square) => onselect?.(square) },
			premovable: { enabled: false },
			draggable: { showGhost: true },
			drawable: {
				enabled: false,
				visible: true,
				brushes: BRUSHES,
				autoShapes: shapes.map((s) => ({
					orig: s.from as Key,
					dest: s.to as Key | undefined,
					brush: s.brush
				}))
			}
		};
	}

	let el: HTMLDivElement;
	let api: Api | undefined;

	onMount(() => {
		api = Chessground(el, config());
		// Chessground remembers where the board is on the page and only looks again
		// after a scroll or resize. The page can also shift when the panel beside
		// the board changes height, so look again at the start of every press.
		// Without this a press can land on the wrong square.
		const forget = () => api?.state.dom.bounds.clear();
		el.addEventListener('pointerdown', forget, { capture: true });
		return () => {
			el.removeEventListener('pointerdown', forget, { capture: true });
			api?.destroy();
		};
	});

	$effect(() => {
		const next = config();
		api?.set(next);
	});
</script>

<div class="board-frame">
	<div bind:this={el} class="board" role="img" aria-label={label}></div>
</div>

<style>
	.board-frame {
		width: 100%;
		aspect-ratio: 1 / 1;
		border-radius: 10px;
		overflow: hidden;
		box-shadow:
			0 1px 0 rgb(24 33 30 / 0.06),
			0 14px 36px -18px rgb(24 33 30 / 0.35);
	}
	.board {
		width: 100%;
		height: 100%;
	}
</style>

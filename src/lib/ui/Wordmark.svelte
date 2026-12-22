<script lang="ts">
	interface Props {
		/** Font size in pixels. The rook tile is a little taller than the letters. */
		size?: number;
		/** Light is for dark backgrounds. */
		tone?: 'ink' | 'light';
		/** The rook tile alone, without the name. */
		markOnly?: boolean;
	}

	let { size = 32, tone = 'ink', markOnly = false }: Props = $props();

	const light = $derived(tone === 'light');
</script>

<span
	class="wordmark"
	style:font-size="{size}px"
	style:--ink={light ? '#ffffff' : 'var(--color-ink)'}
	style:--tile={light ? '#ffffff' : 'var(--color-pine)'}
	style:--rook={light ? 'var(--color-pine)' : '#ffffff'}
	style:--accent={light ? '#bfe3d4' : 'var(--color-pine)'}
>
	<svg
		viewBox="0 0 32 32"
		class="tile"
		role={markOnly ? 'img' : undefined}
		aria-label={markOnly ? 'Rookie Moves' : undefined}
		aria-hidden={markOnly ? undefined : 'true'}
	>
		<rect width="32" height="32" rx="8" fill="var(--tile)" />
		<path
			d="M8 7h4v2.5h2.5V7h3v2.5H20V7h4v5.5l-2 1.5 1 8h2v3H7v-3h2l1-8-2-1.5z"
			fill="var(--rook)"
		/>
	</svg>
	{#if !markOnly}
		<span>
			Rookie <span class="moves">Moves<span class="arrow" aria-hidden="true"></span></span>
		</span>
	{/if}
</span>

<style>
	.wordmark {
		display: inline-flex;
		align-items: center;
		gap: 0.34em;
		font-family: var(--font-display);
		font-weight: 700;
		line-height: 1;
		letter-spacing: -0.02em;
		white-space: nowrap;
		color: var(--ink);
	}
	.tile {
		width: 1.32em;
		height: 1.32em;
		flex: none;
	}
	.moves {
		position: relative;
		display: inline-block;
	}
	/* An arrow under "Moves": a bar with a head, like a move drawn on the board. */
	.arrow {
		position: absolute;
		left: 0.04em;
		right: -0.06em;
		bottom: -0.04em;
		height: 0.09em;
	}
	.arrow::before {
		content: '';
		position: absolute;
		inset: 0 0.2em 0 0;
		border-radius: 0.05em;
		background: var(--accent);
	}
	.arrow::after {
		content: '';
		position: absolute;
		right: 0;
		top: 50%;
		transform: translateY(-50%);
		border-left: 0.24em solid var(--accent);
		border-top: 0.15em solid transparent;
		border-bottom: 0.15em solid transparent;
	}
</style>

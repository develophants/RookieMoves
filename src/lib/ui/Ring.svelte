<script lang="ts">
	import type { Status } from '#lib/progress/scoring.ts';

	/** A mastery ring. A line due for a refresh keeps its score but loses colour. */
	let { pct, status, size = 44 }: { pct: number; status: Status; size?: number } = $props();

	const color = $derived(status === 'refresh' ? 'var(--color-pine-faded)' : 'var(--color-pine)');
	const fill = $derived(`conic-gradient(${color} ${pct * 3.6}deg, var(--color-track) 0)`);
</script>

{#if status === 'new'}
	<div
		class="new ring"
		style:width="{size}px"
		style:height="{size}px"
		style:font-size="{size * 0.25}px"
	>
		New
	</div>
{:else}
	<div class="ring" style:width="{size}px" style:height="{size}px" style:background={fill}>
		<div class="hole" style:font-size="{size * 0.27}px">{pct}</div>
	</div>
{/if}

<style>
	.ring {
		flex: none;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-weight: 700;
		color: var(--color-ink-soft);
	}
	.new {
		border: 2px dashed #b9c4be;
		font-weight: 600;
	}
	.hole {
		width: 76%;
		height: 76%;
		border-radius: 50%;
		background: var(--color-paper);
		display: flex;
		align-items: center;
		justify-content: center;
	}
</style>

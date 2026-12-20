<script lang="ts">
	import { segments } from '#lib/lessons/index.ts';

	/** Explanation text. A linked phrase takes the colour of its arrow on the board. */
	let { text }: { text: string } = $props();
</script>

<!-- prettier-ignore -->
{#each segments(text) as s, i (i)}{#if s.kind}<b class="idea {s.kind}">{s.text}</b>{:else}{s.text}{/if}{/each}

<style>
	.idea {
		font-weight: 700;
		text-decoration: underline 2px;
		text-underline-offset: 4px;
	}
	.move {
		color: var(--color-pine);
		text-decoration-color: rgb(30 107 87 / 0.35);
	}
	.aim {
		color: var(--color-idea);
		text-decoration-color: rgb(47 95 179 / 0.35);
	}
	.threat {
		color: #b33a27;
		text-decoration-color: rgb(200 68 47 / 0.35);
	}
</style>

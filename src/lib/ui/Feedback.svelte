<script lang="ts">
	import type { Alternative, Mistake, Played } from '#lib/lessons/judge.ts';
	import RichText from './RichText.svelte';
	import { CARD, EYEBROW, HEADING } from './styles.ts';

	/** What the app says about a move that is not the lesson's move. */
	let { verdict }: { verdict: { kind: 'checking'; move: Played } | Mistake | Alternative } =
		$props();
</script>

{#if verdict.kind === 'checking'}
	<div class={CARD}>
		<p class={EYEBROW}>Checking</p>
		<h2 class={HEADING}>{verdict.move.label}</h2>
		<p class="text-[17px] text-ink-soft">
			That isn’t the lesson move. Checking whether it is a mistake…
		</p>
	</div>
{:else if verdict.kind === 'mistake'}
	<div class="overflow-hidden rounded-2xl border border-line bg-paper">
		<div class="bg-coral-wash px-6 py-3 font-bold text-coral-deep">{verdict.title}</div>
		<div class="flex flex-col gap-2.5 px-6 pt-4 pb-5">
			<h2 class={HEADING}>{verdict.move.label}?</h2>
			<p class="text-lg leading-relaxed"><RichText text={verdict.text} /></p>
		</div>
	</div>
{:else}
	<div class="overflow-hidden rounded-2xl border border-line bg-paper">
		<div class="bg-idea-wash px-6 py-3 font-bold text-idea-deep">Not this lesson’s move</div>
		<div class="flex flex-col gap-2.5 px-6 pt-4 pb-5">
			<h2 class={HEADING}>{verdict.move.label}</h2>
			<p class="text-lg leading-relaxed">{verdict.text}</p>
			<p class="text-sm text-ink-mute">Doesn’t count against your score.</p>
		</div>
	</div>
{/if}

<script lang="ts">
	import Quiz from './Quiz.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.opening.name} quiz · Rookie Moves</title></svelte:head>

<!-- Another opening's quiz starts with fresh state. -->
{#key data.opening.id}
	<Quiz opening={data.opening} />
{/key}

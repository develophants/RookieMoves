<script lang="ts">
	import Quiz from '../Quiz.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.opening.name} quiz prep · Rookie Moves</title></svelte:head>

<!-- Another opening's prep starts with fresh state. -->
{#key data.opening.id}
	<Quiz opening={data.opening} prep />
{/key}

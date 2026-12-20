<script lang="ts">
	import Lesson from './Lesson.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.line.title} · {data.opening.name} · Rookie Moves</title></svelte:head>

<!-- A new line starts with fresh state. -->
{#key `${data.opening.id}/${data.line.id}`}
	<Lesson opening={data.opening} line={data.line} />
{/key}

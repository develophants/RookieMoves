<script lang="ts">
	import { resolve } from '$app/paths';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Rookie Moves</title>
</svelte:head>

<div class="flex min-h-screen flex-col">
	<header class="border-b border-line bg-paper">
		<nav class="mx-auto flex h-16 max-w-[1360px] items-center gap-6 px-4 sm:px-8">
			<a href={resolve('/')} class="font-display text-2xl font-bold tracking-tight text-ink">
				Rookie Moves<span class="text-pine">.</span>
			</a>
			<a href={resolve('/')} class="text-[15px] font-medium text-ink-mute hover:text-ink">
				Openings
			</a>
		</nav>
	</header>

	<div class="flex-1">
		{@render children()}
	</div>

	<footer class="mx-auto w-full max-w-[1360px] px-4 py-6 text-sm text-ink-mute sm:px-8">
		Free and open source. Your progress is saved in this browser only.
	</footer>
</div>

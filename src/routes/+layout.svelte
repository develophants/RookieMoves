<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { progress } from '#lib/progress/store.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const LINK = 'font-medium underline underline-offset-2 hover:text-ink';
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
			<div class="ml-auto">
				{#if data.user}
					<a
						href={resolve('/account')}
						class="block max-w-[16ch] truncate text-[15px] font-medium text-ink-mute hover:text-ink"
					>
						{data.user.name}
					</a>
				{:else if page.route.id !== '/sign-in'}
					<form method="GET" action={resolve('/sign-in')}>
						<input type="hidden" name="back" value={page.url.pathname} />
						<button
							class="flex h-10 items-center rounded-xl border border-line-strong px-4 text-[15px] font-semibold text-ink hover:bg-mist"
						>
							Sign in
						</button>
					</form>
				{/if}
			</div>
		</nav>
	</header>

	<div class="flex-1">
		{@render children()}
	</div>

	<footer
		class="mx-auto flex w-full max-w-[1360px] flex-wrap justify-between gap-x-6 gap-y-2 px-4 py-6 text-sm text-ink-mute sm:px-8"
	>
		<p>
			Free and open source.
			{#if !data.user}
				You are not signed in, so your progress lasts only until you close this tab.
			{:else if progress.offline}
				Your latest progress is not saved yet. It is kept in this tab and saved when the connection
				is back.
			{:else}
				Your progress is saved to your account.
			{/if}
		</p>
		<div class="flex gap-x-6">
			<a href={resolve('/privacy')} class={LINK}>Privacy</a>
			<a href="https://github.com/develophants/RookieMoves" class={LINK}>Source code on GitHub</a>
		</div>
	</footer>
</div>

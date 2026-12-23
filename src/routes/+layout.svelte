<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { progress } from '#lib/progress/store.svelte.ts';
	import AccountMenu from '#lib/ui/AccountMenu.svelte';
	import Wordmark from '#lib/ui/Wordmark.svelte';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const LINK = 'font-medium underline underline-offset-2 hover:text-ink';

	/** Which top link the page sits under, if any. */
	const section = $derived(
		page.route.id === '/' ? 'home' : page.route.id?.startsWith('/openings') ? 'openings' : null
	);
	const tab = (on: boolean) =>
		on
			? 'font-semibold text-ink shadow-[inset_0_-3px_0_var(--color-pine)]'
			: 'font-medium text-ink-mute hover:text-ink';
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Rookie Moves</title>
</svelte:head>

<!-- What could not be saved while offline is sent as soon as the connection is back. -->
<svelte:window ononline={() => void progress.send()} />

<div class="flex min-h-screen flex-col">
	<header class="relative z-10 border-b border-line bg-paper">
		<nav
			aria-label="Main"
			class="mx-auto flex min-h-[60px] max-w-[1200px] flex-wrap items-center gap-x-7 px-4 sm:min-h-[68px] sm:px-8"
		>
			<a href={resolve('/')} class="flex h-11 items-center">
				<Wordmark size={21} />
			</a>
			<div class="order-3 flex basis-full gap-7 sm:order-none sm:basis-auto">
				<a
					href={resolve('/')}
					aria-current={section === 'home' ? 'page' : undefined}
					class="pt-2 pb-3 text-[15px] sm:py-6 {tab(section === 'home')}"
				>
					Home
				</a>
				<a
					href={resolve('/openings')}
					aria-current={section === 'openings' ? 'page' : undefined}
					class="pt-2 pb-3 text-[15px] sm:py-6 {tab(section === 'openings')}"
				>
					Openings
				</a>
			</div>
			<span class="flex-1"></span>
			<AccountMenu user={data.user} signIn={data.signIn} offline={progress.offline} />
		</nav>
	</header>

	<div class="flex-1">
		{@render children()}
	</div>

	<footer
		class="mx-auto flex w-full max-w-[1200px] flex-wrap justify-between gap-x-6 gap-y-2 px-4 py-6 text-sm text-ink-mute sm:px-8"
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

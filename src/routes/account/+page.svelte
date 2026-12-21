<script lang="ts">
	import { resolve } from '$app/paths';
	import { CARD, EYEBROW, HEADING, SECONDARY } from '#lib/ui/styles.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Account · Rookie Moves</title>
</svelte:head>

<main class="mx-auto flex max-w-[560px] flex-col gap-6 px-4 py-10 sm:py-16">
	<div class={CARD}>
		<p class={EYEBROW}>Account</p>
		<h1 class={HEADING}>{data.user?.name}</h1>
		<p class="text-[17px] text-ink-soft">
			Signed in with Google as {data.user?.email}. Your progress is saved to this account.
		</p>
		<form method="POST" action="/auth/sign-out">
			<button class={SECONDARY}>Sign out</button>
		</form>
	</div>

	<form method="POST" action="?/delete" class={CARD}>
		<h2 class="font-display text-xl font-bold">Delete your account</h2>
		<p class="text-[15px] leading-normal text-ink-soft">
			This removes your name, your email address and all your progress from Rookie Moves, at once.
			It cannot be undone. See the
			<a href={resolve('/privacy')} class="font-medium underline underline-offset-2">
				privacy page
			</a>.
		</p>
		<label class="flex items-center gap-3 text-[15px]">
			<input type="checkbox" name="confirm" value="yes" required class="size-5" />
			Yes, delete my account and all my progress.
		</label>
		<button
			class="flex h-12 items-center justify-center self-start rounded-xl border border-coral px-5 text-[15px] font-semibold text-coral-deep hover:bg-coral-wash"
		>
			Delete my account
		</button>
	</form>
</main>

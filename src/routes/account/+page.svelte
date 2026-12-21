<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { fromAction } from 'svelte/attachments';
	import { progress } from '#lib/progress/store.svelte.ts';
	import { CARD, EYEBROW, HEADING, SECONDARY } from '#lib/ui/styles.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const DANGER =
		'flex h-12 items-center justify-center self-start rounded-xl border border-coral px-5 text-[15px] font-semibold text-coral-deep hover:bg-coral-wash disabled:opacity-60';
	const FIELD = 'h-12 rounded-xl border border-line-strong bg-paper px-4 text-base';

	let resetSure = $state(false);
	let resetting = $state(false);
	let resetOutcome = $state<'done' | 'failed'>();

	async function startOver() {
		resetting = true;
		try {
			await progress.reset();
			resetOutcome = 'done';
			resetSure = false;
		} catch {
			resetOutcome = 'failed';
		} finally {
			resetting = false;
		}
	}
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

	<form method="POST" action="?/username" {@attach fromAction(enhance)} class={CARD}>
		<h2 class="font-display text-xl font-bold">Username</h2>
		<p class="text-[15px] leading-normal text-ink-soft">
			The name Rookie Moves calls you, in place of your Google name. Use {data.rules}. Leave it
			empty to go back to your Google name.
		</p>
		<label class="flex flex-col gap-1.5 text-[15px] font-medium">
			Username
			<input
				name="username"
				value={form?.value ?? data.user?.username ?? ''}
				maxlength="20"
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"
				class={FIELD}
			/>
		</label>
		{#if form?.problem}
			<p role="alert" class="text-sm text-coral-deep">{form.problem}</p>
		{:else if form?.saved}
			<p role="status" class="text-sm text-pine-deep">{form.saved}</p>
		{/if}
		<button class="{SECONDARY} self-start">Save username</button>
	</form>

	<section class={CARD}>
		<h2 class="font-display text-xl font-bold">Start over</h2>
		<p class="text-[15px] leading-normal text-ink-soft">
			This deletes all your progress: every line you have learned, every score, quiz pass and
			streak. Your account stays, and you start again from the first lesson. It cannot be undone.
		</p>
		<label class="flex items-center gap-3 text-[15px]">
			<input type="checkbox" bind:checked={resetSure} class="size-5" />
			Yes, delete all my progress.
		</label>
		{#if resetOutcome === 'done'}
			<p role="status" class="text-sm text-pine-deep">Your progress is deleted. You start fresh.</p>
		{:else if resetOutcome === 'failed'}
			<p role="alert" class="text-sm text-coral-deep">
				Your progress could not be deleted just now. Nothing changed. Please try again.
			</p>
		{/if}
		<button class={DANGER} disabled={!resetSure || resetting} onclick={startOver}>
			Delete all my progress
		</button>
	</section>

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
		<button class={DANGER}>Delete my account</button>
	</form>
</main>

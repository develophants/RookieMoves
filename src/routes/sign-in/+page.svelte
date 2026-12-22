<script lang="ts">
	import { resolve } from '$app/paths';
	import { CARD, EYEBROW, HEADING, PRIMARY, SECONDARY } from '#lib/ui/styles.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Sign in · Rookie Moves</title>
</svelte:head>

<main class="mx-auto flex max-w-[480px] flex-col gap-6 px-4 py-10 sm:py-16">
	<div class={CARD}>
		<p class={EYEBROW}>Sign in</p>
		<h1 class={HEADING}>Keep your progress.</h1>
		<p class="text-[17px] leading-normal text-ink-soft">
			Signing in saves what you learn, so you can pick up where you left off on any device. What you
			have done in this tab comes with you.
		</p>

		{#if data.problem}
			<p role="alert" class="rounded-xl bg-amber-wash px-4 py-3 text-[15px] text-[#4d330a]">
				{data.problem}
			</p>
		{/if}

		{#if data.google}
			<form method="GET" action="/auth/google" data-sveltekit-reload>
				<input type="hidden" name="back" value={data.back} />
				<button class="{PRIMARY} w-full">Sign in with Google</button>
			</form>
		{:else}
			<p class="text-[15px] text-ink-mute">Google sign-in is not set up on this copy of the app.</p>
		{/if}

		<p class="text-sm text-ink-mute">
			We keep your Google account's id, name and email address, a username if you choose one, and
			the progress you make. See the
			<a href={resolve('/privacy')} class="font-medium underline underline-offset-2">
				privacy page
			</a>.
		</p>
	</div>

	{#if data.test}
		<form method="POST" action="?/test" class="{CARD} border-dashed">
			<p class={EYEBROW}>Test sign-in</p>
			<p class="text-[15px] text-ink-soft">
				For development and previews only. It makes up an account for any name, with no password.
			</p>
			<input type="hidden" name="back" value={data.back} />
			<label class="flex flex-col gap-1.5 text-[15px] font-medium">
				Name
				<input
					name="name"
					required
					maxlength="40"
					autocomplete="off"
					class="h-12 rounded-xl border border-line-strong bg-paper px-4 text-base"
				/>
			</label>
			<button class={SECONDARY}>Sign in as a test user</button>
		</form>
	{/if}
</main>

<script lang="ts">
	import { resolve } from '$app/paths';
	import { EYEBROW, HEADING } from '#lib/ui/styles.ts';

	const H2 = 'font-display text-xl font-bold mt-4';
</script>

<svelte:head>
	<title>Privacy · Rookie Moves</title>
</svelte:head>

<main
	class="mx-auto flex max-w-[680px] flex-col gap-3 px-4 py-10 text-[17px] leading-relaxed text-ink-soft sm:py-16"
>
	<p class={EYEBROW}>Privacy</p>
	<h1 class="{HEADING} text-ink">What Rookie Moves keeps about you</h1>
	<p>
		Rookie Moves is a free, open-source chess opening trainer. It keeps as little as it can, and
		only to save your progress.
	</p>

	<h2 class="{H2} text-ink">If you do not sign in</h2>
	<p>
		Nothing is saved. Your progress is kept in this browser tab only, so it survives a reload, and
		it is gone when you close the tab. Nothing about you is sent to us.
	</p>
	<p>
		If you used Rookie Moves before it had sign-in, the progress it kept in this browser stays here
		until you sign in, when it moves into your account.
	</p>

	<h2 class="{H2} text-ink">If you sign in with Google</h2>
	<p>We keep:</p>
	<ul class="list-disc pl-6">
		<li>your Google account's id, your email address and your name, as Google gives them to us;</li>
		<li>a username, if you choose one;</li>
		<li>
			your progress: which lines you have learned, the drills and quizzes you have finished, how
			each move went, and when;
		</li>
		<li>
			a cookie that keeps you signed in on this device for up to 90 days after you last use it, and
			a record of when each signed-in device was last used.
		</li>
	</ul>
	<p>
		We use these only to show you your own progress. We do not show ads, we do not track you across
		sites, and we do not sell or share your details.
	</p>

	<h2 class="{H2} text-ink">Where it is kept</h2>
	<p>
		The app is hosted by Vercel and your account is stored in a Postgres database run by Neon, both
		in the United States. Google handles the sign-in itself. Each of them handles your details only
		to provide that service.
	</p>

	<h2 class="{H2} text-ink">Deleting your account</h2>
	<p>
		Sign in and open
		<a href={resolve('/account')} class="font-medium text-pine underline underline-offset-2">
			your account
		</a>
		to delete it. That removes your details and all your progress at once. You can also delete only your
		progress there, to start over. Signing out removes the cookie from your device.
	</p>

	<h2 class="{H2} text-ink">Questions</h2>
	<p>
		Rookie Moves is open source, so you can read exactly what it does in
		<a
			href="https://github.com/develophants/RookieMoves"
			class="font-medium text-pine underline underline-offset-2"
		>
			its source code
		</a>, and ask a question by opening an issue there.
	</p>
</main>

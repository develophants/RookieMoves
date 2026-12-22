<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	/**
	 * One button that signs in and comes back to this page: with Google when it
	 * is set up, and with the test sign-in otherwise. The account menu also offers
	 * the test sign-in beside Google's where it is allowed.
	 */
	let {
		google,
		class: style
	}: {
		/** Google sign-in is set up. */
		google: boolean;
		class: string;
	} = $props();

	const back = $derived(page.url.pathname + page.url.search);
</script>

{#if google}
	<form method="GET" action="/auth/google" data-sveltekit-reload class="contents">
		<input type="hidden" name="back" value={back} />
		<button class={style}>Sign in with Google</button>
	</form>
{:else}
	<form method="GET" action={resolve('/sign-in')} class="contents">
		<input type="hidden" name="back" value={back} />
		<button class={style}>Sign in</button>
	</form>
{/if}

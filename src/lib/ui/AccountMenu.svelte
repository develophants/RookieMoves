<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	interface Props {
		user: { name: string; email: string } | null;
		signIn: { google: boolean; test: boolean };
		/** Signed in, and the account's progress has not loaded or the latest is not saved yet. */
		offline: boolean;
	}

	let { user, signIn, offline }: Props = $props();

	let open = $state(false);
	let root: HTMLDivElement;
	let toggle: HTMLButtonElement;

	const initial = $derived(user ? (user.name.trim()[0] ?? '?').toUpperCase() : '');
	/** Where to come back to after signing in. */
	const back = $derived(page.url.pathname + page.url.search);

	afterNavigate(() => (open = false));

	function outside(event: PointerEvent) {
		if (open && !root.contains(event.target as Node)) open = false;
	}

	function escape(event: KeyboardEvent) {
		if (open && event.key === 'Escape') {
			open = false;
			toggle.focus();
		}
	}

	const ITEM =
		'flex h-11 w-full items-center rounded-[10px] px-3 text-left text-[15px] text-ink hover:bg-mist';
	const RULE = 'mx-1 my-0.5 h-px bg-[#eef1ee]';
</script>

<svelte:window onpointerdown={outside} onkeydown={escape} />

<div class="relative" bind:this={root}>
	<button
		type="button"
		bind:this={toggle}
		aria-label={user ? `Account: ${user.name}` : 'Account: not signed in'}
		aria-expanded={open}
		aria-controls="account-menu"
		onclick={() => (open = !open)}
		class="flex size-11 items-center justify-center rounded-full {user
			? 'bg-pine-wash text-pine-deep'
			: 'border-[1.5px] border-dashed border-[#9aa59f] bg-paper text-ink-mute'}"
	>
		{#if user}
			<span class="text-base font-bold" aria-hidden="true">{initial}</span>
		{:else}
			<svg
				width="20"
				height="20"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<circle cx="12" cy="8" r="4" />
				<path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" />
			</svg>
		{/if}
	</button>

	{#if open}
		<div
			id="account-menu"
			class="absolute top-[52px] right-0 z-20 flex w-[300px] max-w-[calc(100vw-32px)] flex-col gap-0.5 rounded-2xl bg-paper p-2 shadow-[0_0_0_1px_var(--color-line),0_20px_40px_-16px_rgb(24_33_30/0.4)]"
		>
			{#if user}
				<div class="flex items-center gap-3 px-3 pt-2.5 pb-1">
					<span
						class="flex size-10 flex-none items-center justify-center rounded-full bg-pine-wash font-bold text-pine-deep"
						aria-hidden="true"
					>
						{initial}
					</span>
					<div class="min-w-0">
						<p class="truncate text-[15px] font-bold">{user.name}</p>
						<p class="truncate text-[13px] text-ink-mute">{user.email}</p>
					</div>
				</div>
				{#if offline}
					<p class="px-3 pt-1.5 pb-2.5 text-[13px] leading-[1.45] font-semibold text-amber-deep">
						Your latest progress is not saved yet. It is saved when the connection is back.
					</p>
				{:else}
					<p
						class="flex items-center gap-2 px-3 pt-1.5 pb-2.5 text-[13px] font-semibold text-pine-deep"
					>
						<svg
							width="16"
							height="16"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.6"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="M5 12l5 5L20 7" />
						</svg>
						Progress is saved to your account
					</p>
				{/if}
				<div class={RULE}></div>
				<a href={resolve('/account')} class={ITEM}>Your account</a>
				<form method="POST" action="/auth/sign-out">
					<button class={ITEM}>Sign out</button>
				</form>
			{:else}
				<div class="flex flex-col gap-2.5 px-3 pt-2.5 pb-3">
					<div>
						<p class="text-[15px] font-bold">Not signed in</p>
						<p class="mt-0.5 text-[13px] leading-[1.45] text-ink-mute">
							This visit’s progress will be gone when you close the tab.
						</p>
					</div>
					{#if signIn.google}
						<form method="GET" action="/auth/google" data-sveltekit-reload>
							<input type="hidden" name="back" value={back} />
							<button
								class="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] border border-line-strong bg-paper text-[15px] font-semibold text-ink hover:bg-mist"
							>
								<span
									aria-hidden="true"
									class="flex size-[22px] items-center justify-center rounded-full bg-mist text-[13px] font-bold"
								>
									G
								</span>
								Sign in with Google
							</button>
						</form>
					{/if}
					{#if signIn.test || !signIn.google}
						<form method="GET" action={resolve('/sign-in')}>
							<input type="hidden" name="back" value={back} />
							<button
								class="flex h-11 w-full items-center justify-center rounded-[10px] border border-dashed border-line-strong bg-paper text-[15px] font-semibold text-ink hover:bg-mist"
							>
								{signIn.google ? 'Test sign-in' : 'Sign in'}
							</button>
						</form>
					{/if}
					<p class="text-xs text-ink-mute">Only used to save your history and progress.</p>
				</div>
			{/if}
			<div class={RULE}></div>
			<a href={resolve('/privacy')} class={ITEM}>Privacy</a>
		</div>
	{/if}
</div>

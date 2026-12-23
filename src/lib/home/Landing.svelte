<script lang="ts">
	import { resolve } from '$app/paths';
	import Board from '#lib/board/Board.svelte';
	import { catalogOf, findOpening, openings } from '#lib/lessons/index.ts';
	import RichText from '#lib/ui/RichText.svelte';
	import SignInButton from '#lib/ui/SignInButton.svelte';

	/** Home for a visitor who is signed out and has not started anything. */
	let { google }: { google: boolean } = $props();

	const first = findOpening('italian-game') ?? openings[0];
	const example = catalogOf(first);

	const FEATURES = [
		{
			title: 'Know why',
			text: 'Each move explains what it controls, what it threatens and what it sets up, drawn right on the board.'
		},
		{
			title: 'Real opponents',
			text: 'Short lines with the replies 1000-rated players actually make: the good ones, the bad ones and the cheap traps.'
		},
		{
			title: 'Drill until it sticks',
			text: 'Practice from Easy to Hard. Lines come back for review just as you start to forget them.'
		},
		{
			title: 'Then prove it',
			text: 'Once you know every line, a quiz picks them at random. Pass it on three different days and the opening is mastered.'
		}
	];
</script>

<main>
	<div
		class="mx-auto flex max-w-[1200px] flex-wrap items-center gap-16 px-4 pt-8 pb-16 sm:px-8 sm:pt-10"
	>
		<section class="flex min-w-0 flex-[1_1_420px] flex-col gap-6">
			<h1
				class="font-display text-[40px] leading-[1.02] font-bold tracking-[-0.025em] sm:text-[64px]"
			>
				Learn chess openings by understanding them.
			</h1>
			<p class="max-w-[520px] text-xl leading-normal text-ink-soft">
				Short lessons for players rated around 1000. Every move comes with its reason, and you
				practice against the moves real opponents at your level play, traps included.
			</p>
			<div class="flex flex-col items-start gap-3.5">
				<div class="flex flex-wrap items-center gap-3">
					<a
						href={resolve('/openings/[opening]/[line]', {
							opening: first.id,
							line: first.lines[0].id
						})}
						class="flex h-14 items-center gap-2.5 rounded-[14px] bg-pine px-7 text-lg font-semibold text-white hover:bg-pine-deep"
					>
						Start your first lesson
						<svg
							width="18"
							height="18"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.2"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="M5 12h14M13 6l6 6-6 6" />
						</svg>
					</a>
					<a
						href={resolve('/openings')}
						class="flex h-14 items-center rounded-[14px] px-5 text-base font-semibold text-ink hover:bg-paper"
					>
						Browse openings
					</a>
				</div>
				<p class="max-w-[480px] text-sm leading-normal text-ink-mute">
					Free and open source. No account needed.
					<SignInButton
						{google}
						class="font-semibold text-ink-soft underline underline-offset-2 hover:text-ink"
					/>
					only if you want your history and progress saved.
				</p>
			</div>
		</section>

		<section aria-label="Example lesson" class="flex min-w-0 flex-[1_1_460px] justify-center">
			<div class="relative w-full max-w-[520px] sm:pb-[104px]">
				<div class="pointer-events-none">
					<Board
						fen={example.fen}
						orientation="white"
						coordinates={false}
						lastMove={['f1', 'c4']}
						shapes={[
							{ from: 'c4', to: 'f7', brush: 'aim' },
							{ from: 'f7', brush: 'aim' }
						]}
						label="Example: after 3. Bc4, an arrow shows the bishop aiming at f7"
					/>
				</div>
				<div
					class="relative mt-3 rounded-2xl bg-paper px-[22px] py-[18px] shadow-[0_0_0_1px_var(--color-line),0_20px_40px_-20px_rgb(24_33_30/0.35)] sm:absolute sm:right-12 sm:bottom-0 sm:-left-6 sm:mt-0"
				>
					<p class="mb-1 text-[13px] font-semibold text-ink-mute">3. Bc4 · why this move</p>
					<p class="text-[17px] leading-normal">
						<RichText
							text="The bishop [aims straight at f7](aim), the weakest square near Black’s king."
						/>
					</p>
				</div>
			</div>
		</section>
	</div>

	<section class="border-t border-line bg-paper">
		<div
			class="mx-auto grid max-w-[1200px] grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-x-9 gap-y-10 px-4 pt-12 pb-16 sm:px-8"
		>
			{#each FEATURES as f (f.title)}
				<div>
					<h2 class="mb-1.5 font-display text-[22px] font-bold">{f.title}</h2>
					<p class="text-base leading-[1.55] text-ink-soft">{f.text}</p>
				</div>
			{/each}
		</div>
	</section>
</main>

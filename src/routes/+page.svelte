<script lang="ts">
	import { resolve } from '$app/paths';
	import Landing from '#lib/home/Landing.svelte';
	import Welcome from '#lib/home/Welcome.svelte';
	import { openings } from '#lib/lessons/index.ts';
	import {
		cleanLevels,
		drillMoves,
		isStarted,
		lastWeek,
		leadOf,
		lineState,
		nextNew
	} from '#lib/progress/home.ts';
	import {
		ago,
		opensWhen,
		QUIZ_MAX,
		QUIZ_PASSES,
		quizStanding,
		standsFor
	} from '#lib/progress/quiz.ts';
	import {
		daysBetween,
		LEVEL_NAME,
		openingScore,
		streak,
		type Level
	} from '#lib/progress/scoring.ts';
	import { progress } from '#lib/progress/store.svelte.ts';
	import Ring from '#lib/ui/Ring.svelte';
	import SignInButton from '#lib/ui/SignInButton.svelte';
	import { EYEBROW } from '#lib/ui/styles.ts';
	import { count, list, numberWord, NumberWord, times } from '#lib/ui/words.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const now = Date.now();
	const signedIn = $derived(data.user !== null);

	const cards = $derived(
		openings.map((o) => {
			const lines = o.lines.map((l) => progress.line(o.id, l.id));
			const record = progress.quiz(o.id);
			const states = o.lines.map((l, i) => lineState(o, l, lines[i], now));
			return {
				opening: o,
				states,
				started: isStarted(lines, record),
				pct: openingScore(lines, now),
				fresh: states.filter((s) => s.status === 'new' && !s.progress.learned).length,
				refresh: states.filter((s) => s.status === 'refresh').length,
				unlearned: lines.filter((l) => !l.learned).length,
				record,
				standing: quizStanding(lines, record, now)
			};
		})
	);
	type Card = (typeof cards)[number];

	/** The openings in the repertoire, in lesson order. */
	const mine = $derived(cards.filter((c) => c.started));
	const lines = $derived(mine.flatMap((c) => c.states));
	const lead = $derived(leadOf(lines));
	/** A new line for the side card, unless the lead card offers it already. */
	const newLine = $derived(nextNew(lines, lead.kind === 'next' ? lead.item : undefined));

	/** Signed out, a quiz passed today: the pass is lost with the tab unless they sign in. */
	const pass = $derived(
		signedIn
			? undefined
			: mine
					.filter(
						(c) => c.record?.passedAt !== undefined && daysBetween(c.record.passedAt, now) === 0
					)
					.sort((a, b) => (b.record?.passedAt ?? 0) - (a.record?.passedAt ?? 0))[0]
	);

	const days = $derived(streak(progress.days, now));
	const week = $derived(lastWeek(progress.days, now));
	const PIPS = Array.from({ length: QUIZ_PASSES }, (_, i) => i);
	const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

	/** Signed out, everything known is this visit's. */
	const visit = $derived.by(() => {
		const learned = lines.filter((s) => s.progress.learned);
		const where = [...new Set(learned.map((s) => s.opening.name))];
		const parts: string[] = [];
		if (where.length === 1) {
			const n = learned.length;
			parts.push(`${n === 1 ? 'In' : n === 2 ? 'Both in' : 'All in'} the ${where[0]}.`);
		} else if (where.length > 1) {
			parts.push(`Across ${where.length} openings.`);
		}
		const { moves, firstTry } = drillMoves(progress.events);
		if (moves) parts.push(`${firstTry} of your ${moves} moves were right the first time.`);
		return { title: `${count(learned.length, 'line')} learned`, text: parts.join(' ') };
	});

	/** The "not signed in" notice can be put away for the rest of the visit. */
	const NOTICE_KEY = 'rookie-moves:notice-dismissed';
	let dismissed = $state(sessionStorage.getItem(NOTICE_KEY) === '1');
	function dismiss() {
		dismissed = true;
		sessionStorage.setItem(NOTICE_KEY, '1');
	}

	const LEVEL_ABOUT: Record<Level, string> = {
		easy: 'Easy shows the idea behind each move.',
		medium: 'Medium shows the idea only when you ask.',
		hard: 'Hard shows nothing: play it from memory.'
	};

	const side = (c: { opening: Card['opening'] }) =>
		c.opening.side === 'white' ? 'White' : 'Black';
	/** "You play Black vs 1.e4", when the catalog note says what the opening answers. */
	function plays(c: Card): string {
		const note = c.opening.catalog?.note;
		return `You play ${side(c)}${note?.startsWith('vs ') ? ` ${note}` : ''}`;
	}

	const renewal = (c: Card) => c.standing.status === 'retake';
	/** Quizzes that can be taken now: open for a first or a next pass, or due for a renewal. */
	const quizzes = $derived(
		mine.filter((c) => c.standing.status === 'ready' || c.standing.status === 'retake')
	);

	const when = (c: Card) => ago(c.standing.since ?? 0, c.record?.passedAt ?? now);
	/** The quiz came open today, not on some earlier day. */
	const today = (c: Card) =>
		c.standing.opensAt !== undefined && daysBetween(c.standing.opensAt, now) === 0;

	function quizKicker(c: Card): string {
		const { passes } = c.standing;
		if (c.standing.status === 'retake')
			return `${passes === QUIZ_PASSES ? 'Mastered' : 'Last renewed'} ${when(c)}`;
		const open = today(c) ? 'Opens today' : 'Open';
		return passes === 0
			? `${open} · first try`
			: `${open} · try for pass ${passes + 1} of ${QUIZ_PASSES}`;
	}

	function quizBody(c: Card): string {
		const { passes, next } = c.standing;
		const all = `${NumberWord(Math.min(c.opening.lines.length, QUIZ_MAX))} clean scenarios today`;
		if (c.standing.status === 'retake')
			return `The quiz is open again. A pass makes the mastery stand for ${next} days.`;
		if (passes === 0) return `Every line is learned. ${all} is the first pass.`;
		const passed = `You passed it ${times(passes)}, ${passes > 1 ? 'last ' : ''}${when(c)}.`;
		return passes + 1 === QUIZ_PASSES
			? `${passed} ${all} masters it.`
			: `${passed} ${all} makes it ${numberWord(passes + 1)}.`;
	}

	/** The one line about the quiz at the foot of an opening's card. */
	function quizLine(c: Card): { text: string; style: string } {
		const { status, passes, opensAt = now } = c.standing;
		// Signed out, a pass lasts only as long as the tab.
		const unsaved = !signedIn && (status === 'waiting' || status === 'mastered');
		switch (status) {
			case 'locked':
				return {
					text: `Quiz locked · ${count(c.unlearned, 'line')} to learn`,
					style: 'text-ink-mute'
				};
			case 'ready':
				return {
					text: `Quiz open${today(c) ? ' today' : ''} · ${passes ? `passed ${passes} of ${QUIZ_PASSES}` : 'no passes yet'}`,
					style: 'text-pine-deep'
				};
			case 'waiting':
				return {
					text: `Quiz passed ${passes} of ${QUIZ_PASSES} · ${unsaved ? 'not saved' : `opens ${opensWhen(opensAt, now)}`}`,
					style: unsaved ? 'text-amber-deep' : 'text-pine-deep'
				};
			case 'mastered':
				return {
					text: `Mastered · ${unsaved ? 'not saved' : `stands ${standsFor(opensAt, now)}`}`,
					style: unsaved ? 'text-amber-deep' : 'text-pine-deep'
				};
			case 'retake':
				return { text: 'Mastered · time to renew', style: 'text-amber-deep' };
		}
	}

	function note(c: Card): string {
		const parts = [count(c.opening.lines.length, 'line')];
		if (c.refresh) parts.push(`${c.refresh} to refresh`);
		if (c.fresh) parts.push(`${c.fresh} new`);
		if (!c.unlearned && !c.refresh && !c.fresh) parts.push('all learned');
		return parts.join(' · ');
	}

	function barsLabel(c: Card): string {
		const parts = [count(c.opening.lines.length, 'line')];
		if (c.refresh) parts.push(`${c.refresh} ${c.refresh === 1 ? 'needs' : 'need'} a refresh`);
		if (c.fresh) parts.push(`${c.fresh} not started`);
		return parts.join(', ');
	}

	const lineHref = (s: { opening: { id: string }; line: { id: string } }) =>
		resolve('/openings/[opening]/[line]', { opening: s.opening.id, line: s.line.id });

	const CARD = 'flex flex-col gap-5 rounded-[20px] bg-paper p-5 sm:p-8';
	const TITLE = 'mt-1.5 mb-1.5 font-display text-[28px] leading-[1.08] font-bold sm:text-[40px]';
	const BODY = 'text-[17px] leading-[1.45] text-ink-soft';
	const GO =
		'flex h-14 items-center justify-center gap-2.5 self-stretch rounded-[14px] bg-pine px-7 text-[17px] font-semibold text-white hover:bg-pine-deep sm:self-start';
	const SIDE_CARD = 'flex flex-col gap-2.5 rounded-[20px] border border-line bg-paper p-6';
	const ROW = 'flex items-center gap-3.5 border-t border-[#eef1ee] py-2.5';
</script>

{#snippet arrow()}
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
{/snippet}

{#if !mine.length}
	{#if signedIn && !progress.loaded}
		<!-- The account's progress did not load, so an empty Home would only look like a loss. -->
		<main class="mx-auto flex max-w-[1200px] flex-col px-4 pt-5 pb-16 sm:px-8 sm:pt-10">
			<section class="{CARD} border border-line">
				<div>
					<p class={EYEBROW}>Not loaded</p>
					<h1 class={TITLE}>Your progress didn’t load</h1>
					<p class={BODY}>
						Rookie Moves couldn’t reach your account just now. Your progress is safe there. Reload
						the page to try again. Anything you do in the meantime is kept in this tab and saved
						when the connection is back.
					</p>
				</div>
				<button type="button" onclick={() => location.reload()} class={GO}>Reload</button>
			</section>
		</main>
	{:else if signedIn}
		<Welcome />
	{:else}
		<Landing google={data.signIn.google} />
	{/if}
{:else}
	<main class="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 pt-5 pb-16 sm:px-8 sm:pt-10">
		<div class="flex flex-col gap-5">
			{#if !signedIn && !pass && !dismissed}
				<section
					aria-label="Progress is not being saved"
					class="flex flex-wrap items-center gap-x-3.5 gap-y-1 rounded-2xl border border-line bg-paper py-2.5 pr-2.5 pl-4"
				>
					<svg
						width="20"
						height="20"
						viewBox="0 0 24 24"
						fill="none"
						stroke="var(--color-ink-mute)"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
						class="hidden flex-none sm:block"
					>
						<path
							d="M7 18a4 4 0 0 1-.9-7.9M10 6.3A5.5 5.5 0 0 1 17.4 10 4 4 0 0 1 19 17.5M4 4l16 16"
						/>
					</svg>
					<p class="flex-[1_1_240px] text-[15px] leading-[1.45]">
						<b>Not signed in.</b> This visit’s progress will be gone when you close the tab.
					</p>
					<div class="flex items-center gap-1">
						<SignInButton
							google={data.signIn.google}
							class="h-11 rounded-[10px] border border-line-strong bg-paper px-3.5 text-sm font-semibold text-ink hover:bg-mist"
						/>
						<button
							type="button"
							aria-label="Dismiss"
							onclick={dismiss}
							class="flex size-11 items-center justify-center rounded-[10px] text-ink-mute hover:bg-mist"
						>
							<svg
								width="18"
								height="18"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								aria-hidden="true"
							>
								<path d="M6 6l12 12M18 6L6 18" />
							</svg>
						</button>
					</div>
				</section>
			{:else if signedIn && !progress.loaded}
				<!-- What shows is only this tab's part of the account's progress. -->
				<section
					aria-label="Progress did not load"
					class="flex flex-wrap items-center gap-x-3.5 gap-y-1 rounded-2xl border border-amber bg-amber-wash py-2.5 pr-2.5 pl-4"
				>
					<p class="flex-[1_1_240px] text-[15px] leading-[1.45]">
						<b>Your progress didn’t load.</b> Only what you did in this tab shows until it does.
					</p>
					<button
						type="button"
						onclick={() => location.reload()}
						class="h-11 rounded-[10px] border border-line-strong bg-paper px-3.5 text-sm font-semibold text-ink hover:bg-mist"
					>
						Reload
					</button>
				</section>
			{/if}

			<div class="flex flex-wrap items-stretch gap-6">
				<div class="flex min-w-0 flex-[2_1_520px] flex-col">
					{#if pass}
						<section class="{CARD} border-2 border-pine">
							<div>
								<p class={EYEBROW}>{pass.opening.name} quiz · passed today</p>
								<h1 class={TITLE}>
									Sign in to keep this {pass.standing.passes > QUIZ_PASSES
										? 'renewal'
										: pass.standing.passes === QUIZ_PASSES
											? 'mastery'
											: 'pass'}
								</h1>
								<p class={BODY}>
									{#if pass.standing.passes > QUIZ_PASSES}
										The pass renews the mastery. Without signing in, the opening’s passes will be
										gone when you close the tab.
									{:else if pass.standing.passes === QUIZ_PASSES}
										That was the third pass, so the opening is mastered. Without signing in, the
										passes will be gone when you close the tab.
									{:else}
										The next try opens {opensWhen(pass.standing.opensAt ?? now, now)}. Without
										signing in, {pass.standing.passes === 1 ? 'this pass' : 'these passes'} will be gone
										when you close the tab, and the next try would be the first again.
									{/if}
								</p>
							</div>
							<div
								role="img"
								aria-label="{pass.standing.passes >= QUIZ_PASSES
									? 'Mastered'
									: `Passed ${pass.standing.passes} of ${QUIZ_PASSES}`}, not saved"
								class="flex items-center gap-1.5"
							>
								{#each PIPS as i (i)}
									<span
										class="h-3 w-[34px] rounded-md sm:w-10 {i < pass.standing.passes
											? 'bg-pine'
											: 'border-2 border-[#9aa59f]'}"
									></span>
								{/each}
								<span class="ml-1.5 text-sm font-semibold">
									{pass.standing.passes >= QUIZ_PASSES
										? 'Mastered'
										: `Passed ${pass.standing.passes} of ${QUIZ_PASSES}`} · not saved
								</span>
							</div>
							<SignInButton google={data.signIn.google} class={GO} />
						</section>
					{:else if lead.kind === 'review'}
						<section class="{CARD} border border-line">
							<div>
								<p class={EYEBROW}>Today</p>
								<h1 class={TITLE}>
									{lead.due.length === 1 ? '1 line is' : `${lead.due.length} lines are`} ready for a refresh
								</h1>
								<p class={BODY}>
									About {count(lead.due.length * 2, 'minute')}. A review brings {lead.due.length ===
									1
										? 'its ring'
										: 'their rings'} back to full color.
								</p>
							</div>
							<ul class="flex flex-col">
								{#each lead.due.slice(0, 5) as s (`${s.opening.id}/${s.line.id}`)}
									<li class={ROW}>
										<Ring pct={s.score} status={s.status} size={40} />
										<div class="min-w-0 flex-1">
											<p class="truncate text-base font-semibold">{s.line.title}</p>
											<p class="mt-0.5 text-sm text-ink-mute">
												{s.opening.name} · {s.opening.side === 'white' ? 'White' : 'Black'}
											</p>
										</div>
										<span
											class="hidden rounded-full bg-amber-wash px-2.5 py-1 text-[13px] font-semibold text-amber-deep sm:inline"
										>
											Refresh
										</span>
									</li>
								{/each}
							</ul>
							<a href={lineHref(lead.due[0])} class={GO}>Start review{@render arrow()}</a>
						</section>
					{:else if lead.kind === 'continue'}
						<section class="{CARD} border border-line">
							<div>
								<p class={EYEBROW}>Continue</p>
								<h1 class={TITLE}>
									{lead.item.line.title}, {lead.item.progress.lastRun === undefined
										? 'ready to drill'
										: `now on ${LEVEL_NAME[lead.level]}`}
								</h1>
								<p class={BODY}>{lead.item.opening.name} · {LEVEL_ABOUT[lead.level]}</p>
							</div>
							<div class="{ROW} border-b">
								<Ring pct={lead.item.score} status={lead.item.status} size={40} />
								<div class="min-w-0 flex-1">
									<p class="truncate text-base font-semibold">{lead.item.line.title}</p>
									<p class="mt-0.5 text-sm text-ink-mute">
										{cleanLevels(lead.item.progress).length
											? `${list(cleanLevels(lead.item.progress).map((l) => LEVEL_NAME[l]))} done`
											: lead.item.progress.lastRun === undefined
												? 'Learned'
												: 'Not clean yet'} · {LEVEL_NAME[lead.level]} next
									</p>
								</div>
							</div>
							<a href={lineHref(lead.item)} class={GO}>Continue{@render arrow()}</a>
						</section>
					{:else if lead.kind === 'next'}
						<section class="{CARD} border border-line">
							<div>
								<p class={EYEBROW}>Next line</p>
								<h1 class={TITLE}>{lead.item.line.title}</h1>
								<p class={BODY}>{lead.item.opening.name} · {lead.item.line.summary}</p>
							</div>
							<a href={lineHref(lead.item)} class={GO}>Learn it{@render arrow()}</a>
						</section>
					{:else}
						<section class="{CARD} border border-line">
							<div>
								<p class={EYEBROW}>Today</p>
								<h1 class={TITLE}>Nothing is due today</h1>
								<p class={BODY}>
									Every line you’ve started is solid. Lines come back for a refresh as time passes.
									Until then, a new opening is a good next step.
								</p>
							</div>
							<a href={resolve('/openings')} class={GO}>Browse openings{@render arrow()}</a>
						</section>
					{/if}
				</div>

				<aside class="flex min-w-0 flex-[1_1_280px] flex-col gap-6">
					{#if signedIn}
						<section class={SIDE_CARD}>
							<h2 class="font-display text-[26px] font-bold">
								{days ? `${days}-day streak` : 'No streak yet'}
							</h2>
							<div
								role="img"
								aria-label="Practiced on {week.filter((d) => d.played).length} of the last 7 days"
								class="grid grid-cols-7 gap-1.5 text-center"
							>
								{#each week as d, i (i)}
									<div class="flex flex-col items-center gap-1.5">
										<span
											class="size-[26px] rounded-full {d.played
												? 'bg-pine'
												: i === 6
													? 'border-2 border-dashed border-pine'
													: 'bg-track'}"
										></span>
										<span class="text-xs text-ink-mute">{WEEKDAY[d.day.getDay()]}</span>
									</div>
								{/each}
							</div>
							<p class="text-sm leading-normal text-ink-mute">
								{days ? 'One line a day keeps it going.' : 'Play a line today to start one.'} Missing
								a day only restarts the count; your progress stays.
							</p>
						</section>
					{:else}
						<section class={SIDE_CARD}>
							<h2 class="text-[13px] font-semibold text-ink-mute">This visit</h2>
							<p class="font-display text-[26px] font-bold">{visit.title}</p>
							{#if visit.text}
								<p class="text-sm leading-normal text-ink-mute">{visit.text}</p>
							{/if}
						</section>
					{/if}

					{#if pass}
						<section
							class="flex flex-col gap-2 rounded-[20px] border-[1.5px] border-dashed border-idea bg-idea-mist px-6 py-[22px]"
						>
							<p class="text-[13px] font-semibold text-idea-deep">
								While the quiz is closed · not scored
							</p>
							<h2 class="text-lg font-bold text-idea-ink">Quiz prep</h2>
							<p class="text-sm leading-normal text-[#2b3f5e]">
								The same mixed scenarios, with hints and reasons.
							</p>
							<a
								href={resolve('/openings/[opening]/quiz/prep', { opening: pass.opening.id })}
								class="mt-1 text-[15px] font-semibold text-idea-deep underline underline-offset-2"
							>
								Start quiz prep
							</a>
						</section>
					{:else if newLine}
						<section class="flex flex-col gap-2 rounded-[20px] bg-pine-wash p-6">
							<p class="text-[13px] font-semibold text-pine-deep">Ready when you are</p>
							<h2 class="text-lg font-bold">New line: {newLine.line.title}</h2>
							<p class="text-sm leading-normal text-[#2d4a3f]">{newLine.line.summary}</p>
							<a
								href={lineHref(newLine)}
								class="mt-1 text-[15px] font-semibold text-pine-deep underline underline-offset-2"
							>
								Learn it
							</a>
						</section>
					{/if}
				</aside>
			</div>
		</div>

		{#if quizzes.length}
			<section class="flex flex-col gap-4">
				<h2 class="font-display text-[28px] font-bold">Quizzes</h2>
				<div class="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-5">
					{#each quizzes as c (c.opening.id)}
						<div
							class="flex flex-wrap items-center gap-x-[18px] gap-y-3 rounded-[18px] bg-paper px-[22px] py-5 {renewal(
								c
							)
								? 'border border-line'
								: 'border-2 border-pine'}"
						>
							<div class="min-w-0 flex-[1_1_240px]">
								<p
									class="flex flex-wrap items-center gap-2 text-[13px] font-semibold {renewal(c)
										? 'text-ink-mute'
										: 'text-pine-deep'}"
								>
									{#if renewal(c)}
										<span class="rounded-full bg-amber-wash px-[9px] py-[3px] text-amber-deep">
											Renew
										</span>
									{/if}
									{quizKicker(c)}
								</p>
								<p class="mt-1 text-[19px] font-bold">
									{c.opening.name}{renewal(c) ? '' : ' quiz'}
								</p>
								<p class="mt-1 text-sm leading-[1.45] text-ink-mute">{quizBody(c)}</p>
							</div>
							<a
								href={resolve('/openings/[opening]/quiz', { opening: c.opening.id })}
								class="flex h-12 items-center justify-center rounded-xl px-5 text-[15px] font-semibold {renewal(
									c
								)
									? 'border border-line-strong text-ink hover:bg-mist'
									: 'bg-pine text-white hover:bg-pine-deep'}"
							>
								Start the quiz
							</a>
						</div>
					{/each}
				</div>
			</section>
		{/if}

		<section class="flex flex-col gap-4">
			<div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
				<h2 class="font-display text-[28px] font-bold">
					{signedIn ? 'Your repertoire' : 'Started this visit'}
				</h2>
				<span class="flex-1"></span>
				<a
					href={resolve('/openings')}
					class="text-[15px] font-semibold text-pine underline underline-offset-2 hover:text-pine-deep"
				>
					Browse openings
				</a>
			</div>
			<div class="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-5">
				{#each mine as c (c.opening.id)}
					<a
						href={resolve('/openings/[opening]', { opening: c.opening.id })}
						class="flex flex-col gap-3.5 rounded-[18px] border border-line bg-paper p-[22px] text-ink hover:border-line-strong"
					>
						<div class="flex items-start justify-between gap-3">
							<div>
								<p class="text-[19px] font-bold">{c.opening.name}</p>
								<p class="text-sm text-ink-mute">{plays(c)}</p>
							</div>
							<p class="text-right">
								<b class="block font-display text-3xl leading-none font-bold text-pine">{c.pct}%</b>
								<span class="text-xs whitespace-nowrap text-ink-mute">line score</span>
							</p>
						</div>
						<!-- One segment for each line, filled as far as its score. -->
						<div class="flex gap-1" role="img" aria-label={barsLabel(c)}>
							{#each c.states as s (s.line.id)}
								<span class="h-2 flex-1 overflow-hidden rounded bg-track">
									<i
										class="block h-full {s.status === 'refresh' || s.score < 70
											? 'bg-pine-faded'
											: 'bg-pine'}"
										style:width="{s.score}%"
									></i>
								</span>
							{/each}
						</div>
						<p class="text-sm text-ink-mute">{note(c)}</p>
						<p
							class="border-t border-[#eef1ee] pt-2.5 text-[13px] font-semibold {quizLine(c).style}"
						>
							{quizLine(c).text}
						</p>
					</a>
				{/each}
				<a
					href={resolve('/openings')}
					class="flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-[18px] border-2 border-dashed border-line-strong p-[22px] text-ink-soft hover:border-ink-mute hover:text-ink"
				>
					<svg
						width="26"
						height="26"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						aria-hidden="true"
					>
						<path d="M12 5v14M5 12h14" />
					</svg>
					<span class="text-base font-semibold">Add an opening</span>
				</a>
			</div>
		</section>
	</main>
{/if}

import { progress } from '#lib/progress/store.svelte.ts';
import type { LayoutLoad } from './$types';

// Progress lives in the browser, so pages render on the client only.
// Revisit when a public landing page arrives.
export const ssr = false;

/** A signed-in learner's progress is loaded before any page reads it. */
export const load: LayoutLoad = async ({ data, fetch }) => {
	if (data.user) await progress.connect({ id: data.user.id, name: data.user.name }, fetch);
	return data;
};

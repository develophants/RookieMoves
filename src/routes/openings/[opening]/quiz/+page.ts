import { error } from '@sveltejs/kit';
import { findOpening } from '#lib/lessons/index.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
	const opening = findOpening(params.opening);
	if (!opening) error(404, 'No such opening');
	return { opening };
};

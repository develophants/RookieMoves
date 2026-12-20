import { error } from '@sveltejs/kit';
import { findLine, findOpening } from '#lib/lessons/index.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
	const opening = findOpening(params.opening);
	const line = opening && findLine(opening, params.line);
	if (!opening || !line) error(404, 'No such lesson');
	return { opening, line };
};

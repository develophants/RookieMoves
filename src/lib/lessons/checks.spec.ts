import { describe, expect, it } from 'vitest';
import { tapCheckFor, tapChecks } from './checks.ts';
import { commonPlies, findLine, findOpening, pliesOf } from './index.ts';

const italian = findOpening('italian-game')!;
const pliesFor = (id: string) => pliesOf(italian, findLine(italian, id)!);
const giuoco = pliesFor('giuoco-piano');
const ply = (plies: typeof giuoco, label: string) => plies.find((p) => p.label === label)!;

describe('tapCheckFor', () => {
	it('asks what the learner’s piece is aiming at', () => {
		expect(tapCheckFor(ply(giuoco, '3. Bc4'), 'Black')).toEqual({
			text: 'Tap what your bishop is aiming at.',
			squares: ['f7']
		});
	});

	it('asks what the opponent’s piece is aiming at', () => {
		expect(tapCheckFor(ply(giuoco, '3…Bc5'), 'Black')).toEqual({
			text: 'Tap what Black’s bishop is aiming at.',
			squares: ['f2']
		});
	});

	it('accepts any target of a move that aims at two things', () => {
		expect(tapCheckFor(ply(giuoco, '5. d4'), 'Black')).toEqual({
			text: 'Your pawn is aiming at 2 things. Tap one of them.',
			squares: ['c5', 'e5']
		});
	});

	it('asks nothing when no arrow starts at the piece that moved', () => {
		expect(tapCheckFor(ply(giuoco, '1. e4'), 'Black')).toBeUndefined();
		// The arrow here is the queen's, not the knight's.
		expect(tapCheckFor(ply(pliesFor('damiano'), '3. Nxe5'), 'Black')).toBeUndefined();
	});

	it('asks nothing about a check, which has a second target', () => {
		expect(tapCheckFor(ply(pliesFor('fried-liver'), '7. Qf3+'), 'Black')).toBeUndefined();
	});

	it('prefers the question the author wrote', () => {
		const p = ply(giuoco, '3. Bc4');
		const ask = { text: 'Which pawn is weakest?', squares: ['f7'] };
		expect(tapCheckFor({ ...p, step: { ...p.step, ask } }, 'Black')).toBe(ask);
	});
});

describe('tapChecks', () => {
	const from = findLine(italian, 'giuoco-piano')!.from;
	const labels = (withTrunk: boolean) =>
		[...tapChecks(giuoco, from, 'Black', withTrunk).keys()]
			.sort((a, b) => a - b)
			.map((i) => giuoco[i].label);

	it('asks about the first and last suitable moves of the line itself', () => {
		expect(labels(false)).toEqual(['3…Bc5', '8. Nbxd2']);
	});

	it('adds the last shared opening move for a learner new to the opening', () => {
		expect(labels(true)).toEqual(['3. Bc4', '3…Bc5', '8. Nbxd2']);
	});

	it('always asks a question the author wrote', () => {
		const authored = giuoco.map((p) =>
			p.label === '1. e4' ? { ...p, step: { ...p.step, ask: { text: 'Q', squares: ['e4'] } } } : p
		);
		expect(tapChecks(authored, from, 'Black', false).get(0)).toEqual({
			text: 'Q',
			squares: ['e4']
		});
	});
});

describe('commonPlies', () => {
	it('counts the moves every line shares', () => {
		// 1. e4 e5 2. Nf3, after which Black plays 2…Nc6 or 2…f6.
		expect(commonPlies(italian)).toBe(3);
	});

	it('is zero for an opening with one line, which has nothing to mix', () => {
		expect(commonPlies({ ...italian, lines: italian.lines.slice(0, 1) })).toBe(0);
	});
});

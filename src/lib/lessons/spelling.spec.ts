import { readdirSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The lessons, the app and the docs are written in American English. This
 * fails on the British spellings most likely to slip in, and says what to
 * write instead. It is a list, not a dictionary: a word that is not on it
 * passes, so add to it when one gets through.
 *
 * A lesson file that is not in the app yet is checked too: put its path in
 * LESSON_DRAFTS, with a semicolon between two paths.
 */

interface Rule {
	find: RegExp;
	british: string;
	american: string;
}

/** A British spelling that no American word contains, so it is found inside longer words too. */
const part = (british: string, american: string, find = british): Rule => ({
	find: new RegExp(find, 'i'),
	british,
	american
});

/** A British spelling that is only wrong as a whole word, with the endings it may take. */
const whole = (british: string, american: string, find = british): Rule => ({
	find: new RegExp(`\\b(?:${find})\\b`, 'i'),
	british,
	american
});

/** Colour, favourite, behaviour. */
const OUR = [
	'ardour',
	'armour',
	'behaviour',
	'candour',
	'clamour',
	'colour',
	'endeavour',
	'favour',
	'flavour',
	'harbour',
	'honour',
	'humour',
	'labour',
	'neighbour',
	'odour',
	'parlour',
	'rigour',
	'rumour',
	'savour',
	'splendour',
	'tumour',
	'valour',
	'vigour'
];

/** Centre, theatre. */
const RE = [
	'calibre',
	'centre',
	'fibre',
	'litre',
	'lustre',
	'meagre',
	'metre',
	'sabre',
	'sombre',
	'spectre',
	'theatre'
];

/**
 * Recognise, organisation. Only these stems, because exercise, surprise and
 * advertise are American too.
 */
const ISE = [
	'apolog',
	'author',
	'capital',
	'categor',
	'central',
	'character',
	'civil',
	'critic',
	'custom',
	'econom',
	'emphas',
	'energ',
	'equal',
	'familiar',
	'final',
	'formal',
	'global',
	'harmon',
	'ideal',
	'initial',
	'jeopard',
	'legal',
	'local',
	'maxim',
	'memor',
	'minim',
	'mobil',
	'modern',
	'neutral',
	'normal',
	'optim',
	'organ',
	'penal',
	'personal',
	'popular',
	'priorit',
	'random',
	'rational',
	'real',
	'recogn',
	'social',
	'special',
	'stabil',
	'standard',
	'summar',
	'symbol',
	'sympath',
	'synchron',
	'theor',
	'util',
	'visual'
];

/** Travelled, levelling: a doubled l. */
const LL = [
	['cancelled', 'canceled'],
	['cancelling', 'canceling'],
	['channelled', 'channeled'],
	['counselling', 'counseling'],
	['counsellor', 'counselor'],
	['dialled', 'dialed'],
	['dialling', 'dialing'],
	['equalled', 'equaled'],
	['fuelled', 'fueled'],
	['fuelling', 'fueling'],
	['jewellery', 'jewelry'],
	['labelled', 'labeled'],
	['labelling', 'labeling'],
	['levelled', 'leveled'],
	['levelling', 'leveling'],
	['marvellous', 'marvelous'],
	['modelled', 'modeled'],
	['modelling', 'modeling'],
	['signalled', 'signaled'],
	['signalling', 'signaling'],
	['totalled', 'totaled'],
	['travelled', 'traveled'],
	['traveller', 'traveler'],
	['travelling', 'traveling'],
	['tunnelled', 'tunneled']
];

const RULES: Rule[] = [
	...OUR.map((british) => part(british, british.replace('our', 'or'))),
	...RE.map((british) => part(british, `${british.slice(0, -2)}er`)),
	...ISE.flatMap((stem) => [
		part(`${stem}ise`, `${stem}ize`),
		part(`${stem}ising`, `${stem}izing`),
		part(`${stem}isation`, `${stem}ization`)
	]),
	...LL.map(([british, american]) => part(british, american)),
	// "Analyses" is also the plural of "analysis", so only these forms.
	whole('analyse', 'analyze', 'analysed?|analysing'),
	whole('paralyse', 'paralyze', 'paralysed?|paralysing'),
	part('defence', 'defense'),
	part('offence', 'offense'),
	part('licence', 'license'),
	part('pretence', 'pretense'),
	part('catalogue', 'catalog'),
	part('analogue', 'analog'),
	part('judgement', 'judgment'),
	part('acknowledgement', 'acknowledgment'),
	part('manoeuvre', 'maneuver', 'manoeuv'),
	part('draught', 'draft'),
	part('plough', 'plow'),
	part('mould', 'mold'),
	part('moustache', 'mustache'),
	part('aluminium', 'aluminum'),
	part('artefact', 'artifact'),
	part('aeroplane', 'airplane'),
	part('benefitted', 'benefited', 'benefitt'),
	part('speciality', 'specialty'),
	part('instalment', 'installment'),
	part('skilful', 'skillful'),
	part('wilful', 'willful'),
	whole('practise', 'practice', 'practis(?:e|ed|es|ing)'),
	whole('learnt', 'learned'),
	whole('ageing', 'aging'),
	whole('grey', 'gray', 'grey(?:s|ed|er|est|ish|ness)?'),
	whole('programme', 'program', 'programmes?'),
	whole('sceptical', 'skeptical', 'sceptic(?:s|al|ally|ism)?'),
	whole('enquire', 'inquire', 'enquir(?:e|ed|es|ing|y|ies)'),
	whole('fulfil', 'fulfill', 'fulfil(?:s|ment)?'),
	whole('enrol', 'enroll', 'enrol(?:s|ment)?'),
	whole('focussed', 'focused', 'focuss(?:ed|es|ing)'),
	whole('cosy', 'cozy'),
	whole('cheque', 'check', 'cheques?'),
	whole('tyre', 'tire', 'tyres?'),
	whole('maths', 'math'),
	whole('whilst', 'while'),
	whole('amongst', 'among')
];

/** The British spellings in a piece of text, in reading order. */
function britishSpellings(text: string) {
	const found: { line: number; at: number; word: string; write: string }[] = [];
	text.split('\n').forEach((content, i) => {
		for (const rule of RULES) {
			const match = rule.find.exec(content);
			if (!match) continue;
			// Report the whole word, not only the part that matched.
			const start = content.slice(0, match.index).search(/\p{L}*$/u);
			const end = match.index + content.slice(match.index).search(/\P{L}|$/u);
			found.push({
				line: i + 1,
				at: start,
				word: content.slice(start, end),
				write: `${rule.american}, not ${rule.british}`
			});
		}
	});
	return found.sort((a, b) => a.line - b.line || a.at - b.at);
}

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const THIS_FILE = 'src/lib/lessons/spelling.spec.ts';

/** The lessons, the app, its tests and scripts, and the docs. */
const FOLDERS = ['src', 'e2e', 'scripts', 'docs'];
const TOP_LEVEL = ['README.md', 'CLAUDE.md'];
const TEXT = /\.(svelte|ts|js|mjs|json|md|html|css)$/;

function filesToCheck(): string[] {
	const inFolders = FOLDERS.flatMap((folder) =>
		readdirSync(resolve(ROOT, folder), { recursive: true, encoding: 'utf8' })
			.filter((name) => TEXT.test(name))
			.map((name) => `${folder}/${name.split(sep).join('/')}`)
	);
	const drafts = (process.env.LESSON_DRAFTS ?? '').split(';').filter(Boolean);
	return [...TOP_LEVEL, ...inFolders, ...drafts].filter((file) => file !== THIS_FILE);
}

describe('American spelling', () => {
	it('catches British spellings and says what to write', () => {
		const text = [
			'Your favourite defence.',
			'Recognise the centre, then manoeuvre.',
			'You have learnt it, and practised it.',
			'It was analysed on the grey square.'
		].join('\n');
		expect(britishSpellings(text).map((f) => `${f.line} ${f.word}: ${f.write}`)).toEqual([
			'1 favourite: favor, not favour',
			'1 defence: defense, not defence',
			'2 Recognise: recognize, not recognise',
			'2 centre: center, not centre',
			'2 manoeuvre: maneuver, not manoeuvre',
			'3 learnt: learned, not learnt',
			'3 practised: practice, not practise',
			'4 analysed: analyze, not analyse',
			'4 grey: gray, not grey'
		]);
	});

	it('passes American words that look British', () => {
		const american = [
			'The analyses of both games.',
			'An organism, realism, a programmed reply, a programmer.',
			'Exercise, surprise, advertise, compromise, otherwise.',
			'A cancellation, a Greyhound bus, four hours on tour, your flour.',
			'Analyze, color, center, defense, maneuver, learned, practice, gray.'
		];
		for (const text of american) expect(britishSpellings(text), text).toEqual([]);
	});

	it('finds none in the lessons, the app or the docs', () => {
		const files = filesToCheck();
		expect(files).toContain('src/lib/lessons/data/italian-game.json');
		expect(files).toContain('README.md');
		const found = files.flatMap((file) =>
			britishSpellings(readFileSync(resolve(ROOT, file), 'utf8')).map(
				(f) => `${file}:${f.line} "${f.word}": write ${f.write}`
			)
		);
		expect(found).toEqual([]);
	});
});

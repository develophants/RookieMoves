/** Small helpers for copy that counts things in words. */

const WORDS = [
	'zero',
	'one',
	'two',
	'three',
	'four',
	'five',
	'six',
	'seven',
	'eight',
	'nine',
	'ten'
];

/** "six" for 6. Numbers past ten stay as digits. */
export function numberWord(n: number): string {
	return WORDS[n] ?? String(n);
}

/** "Six" for 6. */
export function NumberWord(n: number): string {
	const word = numberWord(n);
	return word[0].toUpperCase() + word.slice(1);
}

/** "once", "twice", "3 times". */
export function times(n: number): string {
	return n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
}

const ORDINALS = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];

/** "third" for 3. Past seventh it is "9th". */
export function ordinal(n: number): string {
	return ORDINALS[n] ?? `${n}th`;
}

/** "A", "A and B", "A, B and C". */
export function list(items: (string | number)[]): string {
	if (items.length < 2) return items.join('');
	return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** A title as it reads in the middle of a sentence: "the Blackburne trap". */
export function named(title: string): string {
	return title.replace(/^(The|A|An) /, (article) => article.toLowerCase());
}

/** "1 line", "2 lines". */
export function count(n: number, one: string, many = `${one}s`): string {
	return `${n} ${n === 1 ? one : many}`;
}

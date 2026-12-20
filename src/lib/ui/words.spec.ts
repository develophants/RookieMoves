import { describe, expect, it } from 'vitest';
import { count, list, named, numberWord, NumberWord, ordinal, times } from './words.ts';

describe('words', () => {
	it('writes small numbers as words', () => {
		expect(numberWord(6)).toBe('six');
		expect(NumberWord(6)).toBe('Six');
		expect(numberWord(12)).toBe('12');
		expect(ordinal(3)).toBe('third');
		expect(ordinal(9)).toBe('9th');
	});

	it('counts things and times', () => {
		expect(count(1, 'line')).toBe('1 line');
		expect(count(2, 'line')).toBe('2 lines');
		expect(count(2, 'miss', 'misses')).toBe('2 misses');
		expect([1, 2, 3].map(times)).toEqual(['once', 'twice', '3 times']);
	});

	it('joins a list the way a sentence does', () => {
		expect(list([])).toBe('');
		expect(list(['a'])).toBe('a');
		expect(list([4, 6])).toBe('4 and 6');
		expect(list(['Dec 14', 'Dec 15', 'today'])).toBe('Dec 14, Dec 15 and today');
	});

	it('lowers a leading article so a title reads mid-sentence', () => {
		expect(named('The Blackburne trap')).toBe('the Blackburne trap');
		expect(named('A wasted move')).toBe('a wasted move');
		expect(named('Two Knights')).toBe('Two Knights');
	});
});

import { describe, it, expect } from 'vitest';

import { assert } from './assert';

describe('assert', () => {
	describe('truthy conditions', () => {
		it('should not throw for truthy values', () => {
			expect(() => assert(true)).not.toThrow();
			expect(() => assert(1)).not.toThrow();
			expect(() => assert('non-empty')).not.toThrow();
			expect(() => assert({})).not.toThrow();
			expect(() => assert([])).not.toThrow();
		});
	});

	describe('falsy conditions', () => {
		it('should throw for falsy values', () => {
			expect(() => assert(false)).toThrow();
			expect(() => assert(0)).toThrow();
			expect(() => assert('')).toThrow();
			expect(() => assert(null)).toThrow();
			expect(() => assert(undefined)).toThrow();
			expect(() => assert(Number.NaN)).toThrow();
		});

		it('should throw the default message when none is provided', () => {
			expect(() => assert(false)).toThrow('Assertion failed');
		});

		it('should throw the provided message', () => {
			expect(() => assert(false, 'custom message')).toThrow('custom message');
		});

		it('should throw an Error instance', () => {
			expect(() => assert(false)).toThrow(Error);
		});
	});

	it('should narrow the type when the assertion passes', () => {
		const value: string | undefined = 'hello';
		assert(value);
		// If the type were not narrowed to `string`, this would be a type error.
		expect(value.length).toBe(5);
	});
});

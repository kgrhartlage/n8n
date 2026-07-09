import { describe, it, expect } from 'vitest';

import { isRecord } from './is-record';

describe('isRecord', () => {
	describe('records', () => {
		it('should return true for plain objects', () => {
			expect(isRecord({})).toBe(true);
			expect(isRecord({ a: 1, b: 'two' })).toBe(true);
		});

		it('should return true for objects created without a prototype', () => {
			expect(isRecord(Object.create(null))).toBe(true);
		});

		it('should return true for class instances', () => {
			class Foo {}
			expect(isRecord(new Foo())).toBe(true);
		});
	});

	describe('non-records', () => {
		it('should return false for null', () => {
			expect(isRecord(null)).toBe(false);
		});

		it('should return false for undefined', () => {
			expect(isRecord(undefined)).toBe(false);
		});

		it('should return false for arrays', () => {
			expect(isRecord([])).toBe(false);
			expect(isRecord([1, 2, 3])).toBe(false);
		});

		it('should return false for primitives', () => {
			expect(isRecord('string')).toBe(false);
			expect(isRecord(42)).toBe(false);
			expect(isRecord(true)).toBe(false);
			expect(isRecord(Symbol('s'))).toBe(false);
			expect(isRecord(BigInt(1))).toBe(false);
		});

		it('should return false for functions', () => {
			expect(isRecord(() => {})).toBe(false);
			expect(isRecord(function named() {})).toBe(false);
		});
	});

	it('should narrow the type to a record when it returns true', () => {
		const value: unknown = { key: 'value' };
		if (isRecord(value)) {
			// Accessing an arbitrary key would be a type error if not narrowed.
			expect(value.key).toBe('value');
		} else {
			throw new Error('expected value to be a record');
		}
	});
});

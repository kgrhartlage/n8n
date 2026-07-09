import { NANOID_ALPHABET } from '@n8n/constants';
import { describe, it, expect } from 'vitest';

import { generateNanoId } from './generate-nano-id';

describe('generateNanoId', () => {
	it('should generate a 16-character id', () => {
		expect(generateNanoId()).toHaveLength(16);
	});

	it('should only use characters from the nanoid alphabet', () => {
		const allowed = new RegExp(`^[${NANOID_ALPHABET}]{16}$`);
		for (let i = 0; i < 100; i++) {
			expect(generateNanoId()).toMatch(allowed);
		}
	});

	it('should generate unique ids', () => {
		const count = 10_000;
		const ids = new Set<string>();
		for (let i = 0; i < count; i++) {
			ids.add(generateNanoId());
		}
		expect(ids.size).toBe(count);
	});
});

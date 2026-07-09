import { Time } from '@n8n/constants';

import {
	buildSubjectCacheKey,
	computeTokenCacheTtl,
	MAX_TOKEN_CACHE_TIMEOUT,
	MIN_TOKEN_CACHE_TIMEOUT,
	sha256,
} from '../oauth2-utils';

describe('oauth2-utils', () => {
	describe('buildSubjectCacheKey', () => {
		it('should build a key namespaced by prefix and issuer with a hashed token', () => {
			const key = buildSubjectCacheKey('my-prefix', 'https://issuer.example', 'raw-token');

			expect(key).toBe(`my-prefix:subject:https://issuer.example:${sha256('raw-token')}`);
		});

		it('should never include the raw token in the key', () => {
			const key = buildSubjectCacheKey('prefix', 'issuer', 'super-secret-token');

			expect(key).not.toContain('super-secret-token');
		});
	});

	describe('computeTokenCacheTtl', () => {
		it('should return undefined when no expiry is provided', () => {
			expect(computeTokenCacheTtl(undefined)).toBeUndefined();
			expect(computeTokenCacheTtl(0)).toBeUndefined();
		});

		it('should return the minimum timeout for an already-expired token', () => {
			const expInPast = Math.floor(Date.now() / 1000) - 3600;

			expect(computeTokenCacheTtl(expInPast)).toBe(MIN_TOKEN_CACHE_TIMEOUT);
		});

		it('should cap the timeout at the maximum for a long-lived token', () => {
			const expFarFuture = Math.floor(Date.now() / 1000) + 7200;

			expect(computeTokenCacheTtl(expFarFuture)).toBe(MAX_TOKEN_CACHE_TIMEOUT);
		});

		it('should return the remaining lifetime for a token within the bounds', () => {
			const expSoon = Math.floor(Date.now() / 1000) + 120;
			const ttl = computeTokenCacheTtl(expSoon);

			expect(ttl).toBeGreaterThanOrEqual(MIN_TOKEN_CACHE_TIMEOUT);
			expect(ttl).toBeLessThanOrEqual(120 * Time.seconds.toMilliseconds);
		});
	});
});

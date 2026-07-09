import { Time } from '@n8n/constants';
import crypto from 'crypto';
import z from 'zod';

export const OAuth2OptionsSchema = z.object({
	metadataUri: z.string().url(),
	subjectClaim: z.string().optional().default('sub'),
});

export type OAuth2Options = z.infer<typeof OAuth2OptionsSchema>;

// Use minimum of 30 seconds to avoid cache thrashing
// Cap at 5 minutes to ensure periodic revalidation
export const MIN_TOKEN_CACHE_TIMEOUT = 30 * Time.seconds.toMilliseconds;
export const MAX_TOKEN_CACHE_TIMEOUT = 5 * Time.minutes.toMilliseconds;
export const DEFAULT_CACHE_TIMEOUT = 60 * Time.seconds.toMilliseconds; // 60 seconds

export function sha256(token: string): string {
	return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Builds the cache key used to memoize a resolved subject for a token, keyed by
 * the issuer and a hash of the token so raw tokens never touch the cache.
 */
export function buildSubjectCacheKey(
	cachePrefix: string,
	issuer: string,
	identity: string,
): string {
	return `${cachePrefix}:subject:${issuer}:${sha256(identity)}`;
}

/**
 * Derives a subject-cache TTL from a token's `exp` claim (in seconds since epoch),
 * clamped between MIN_ and MAX_TOKEN_CACHE_TIMEOUT. Returns undefined when no
 * expiry is provided so callers can fall back to their default timeout.
 */
export function computeTokenCacheTtl(expSeconds?: number): number | undefined {
	if (!expSeconds) return undefined;
	const expiresIn = expSeconds * 1000 - Date.now();
	if (expiresIn <= 0) return MIN_TOKEN_CACHE_TIMEOUT;
	return Math.max(MIN_TOKEN_CACHE_TIMEOUT, Math.min(expiresIn, MAX_TOKEN_CACHE_TIMEOUT));
}

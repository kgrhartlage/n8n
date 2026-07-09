import { Logger } from '@n8n/backend-common';
import { Service } from '@n8n/di';
import type { ICredentialContext } from 'n8n-workflow';
import { z } from 'zod';

import { CacheService } from '@/services/cache/cache.service';

import { IdentifierValidationError, ITokenIdentifier } from './identifier-interface';
import { OAuth2MetadataHttpClient } from './oauth2-metadata-http-client';
import {
	buildSubjectCacheKey,
	computeTokenCacheTtl,
	DEFAULT_CACHE_TIMEOUT,
	OAuth2OptionsSchema,
} from './oauth2-utils';

export const OAuth2UserInfoOptionsSchema = z.object({
	...OAuth2OptionsSchema.shape,
	validation: z.literal('oauth2-userinfo'),
});

type OAuth2UserInfoOptions = z.infer<typeof OAuth2UserInfoOptionsSchema>;

const OAuth2MetadataSchema = z.object({
	issuer: z.string().url(),
	userinfo_endpoint: z.string().url(),
});

type OAuth2Metadata = z.infer<typeof OAuth2MetadataSchema>;

export const UserInfoResponseSchema = z
	.object({
		// Standard optional fields
		sub: z.string().optional(),
	})
	.passthrough();

export type UserInfoResponse = z.infer<typeof UserInfoResponseSchema>;

const CACHE_PREFIX = 'oauth2-userinfo-identifier';

@Service()
export class OAuth2UserInfoIdentifier implements ITokenIdentifier {
	constructor(
		private readonly logger: Logger,
		private readonly cache: CacheService,
		private readonly http: OAuth2MetadataHttpClient,
	) {}

	async validateOptions(identifierOptions: Record<string, unknown>): Promise<void> {
		const options = this.parseOptions(identifierOptions);
		let metadata;
		try {
			metadata = await this.fetchMetadata(options, true);
		} catch (error) {
			if (error instanceof IdentifierValidationError) {
				throw error;
			}
			this.logger.error(`Failed to reach OAuth2 metadata URL ${options.metadataUri}`, {
				error,
			});
			throw new IdentifierValidationError(
				`Could not reach metadata URL: ${error instanceof Error ? error.message : String(error)}`,
				{ cause: error },
			);
		}
		if (!metadata.userinfo_endpoint) {
			this.logger.error('Metadata does not contain an userinfo endpoint');
			throw new IdentifierValidationError('Metadata does not contain an userinfo endpoint');
		}
	}

	async resolve(
		context: ICredentialContext,
		identifierOptions: Record<string, unknown>,
	): Promise<string> {
		const options = this.parseOptions(identifierOptions);
		const metadata = await this.fetchMetadata(options);

		const identifierCacheKey = buildSubjectCacheKey(
			CACHE_PREFIX,
			metadata.issuer,
			context.identity,
		);
		const cached = await this.cache.get<string>(identifierCacheKey);
		if (cached) {
			return cached;
		}

		let ttl = DEFAULT_CACHE_TIMEOUT;
		const { subject, ttl: ttlOverwrite } = await this.resolveBasedOnUserInfo(
			metadata,
			options,
			context,
		);
		if (ttlOverwrite) {
			ttl = ttlOverwrite;
		}

		await this.cache.set(identifierCacheKey, subject, ttl);
		return subject;
	}

	// ------------------------ Private Methods ----------------------- //

	private parseOptions(options: Record<string, unknown>): OAuth2UserInfoOptions {
		try {
			return OAuth2UserInfoOptionsSchema.parse(options);
		} catch (error) {
			this.logger.error('Invalid OAuth2 identifier options', { error });
			throw new IdentifierValidationError('Invalid OAuth2 identifier options', {
				cause: error,
			});
		}
	}

	private async fetchMetadata(
		options: OAuth2UserInfoOptions,
		skipCache: boolean = false,
	): Promise<OAuth2Metadata> {
		return await this.http.fetchMetadata(OAuth2MetadataSchema, {
			metadataUri: options.metadataUri,
			cachePrefix: CACHE_PREFIX,
			skipCache,
		});
	}

	private parseUserInfoResponse(data: unknown): UserInfoResponse {
		try {
			return UserInfoResponseSchema.parse(data);
		} catch (error) {
			this.logger.error('Invalid userinfo response format', { error });
			throw new IdentifierValidationError('Invalid userinfo response format');
		}
	}

	private async resolveBasedOnUserInfo(
		metadata: OAuth2Metadata,
		options: OAuth2UserInfoOptions,
		context: ICredentialContext,
	): Promise<{ subject: string; ttl?: number }> {
		const response = await this.http.requestFull({
			url: metadata.userinfo_endpoint,
			method: 'GET',
			headers: { authorization: `Bearer ${context.identity}` },
			json: true,
		});

		if (response.statusCode !== 200) {
			this.logger.error('UserInfo failed', {
				status: response.statusCode,
				data: response.body,
			});
			throw new IdentifierValidationError('UserInfo query failed');
		}

		// TODO: Add support for JWT responses in addition to JSON
		const userData = this.parseUserInfoResponse(response.body);
		const subject = userData[options.subjectClaim];
		if (!subject) {
			this.logger.error(`UserInfo response missing subject claim (${options.subjectClaim})`);
			throw new IdentifierValidationError(
				`UserInfo response missing subject claim (${options.subjectClaim})`,
			);
		}

		const subjectStr = String(subject);

		this.logger.debug('UserInfo successfully', { subject: subjectStr });

		const ttl = computeTokenCacheTtl(typeof userData.exp === 'number' ? userData.exp : undefined);

		return { subject: subjectStr, ttl };
	}
}

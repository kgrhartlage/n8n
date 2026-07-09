import { ResponseError } from './abstract/response.error';

export class AuthError extends ResponseError {
	constructor(message: string, errorCode?: number, cause?: unknown) {
		super(message, 401, errorCode, undefined, cause);
	}
}

import { config } from '../config';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import { ERROR_MESSAGES, UnauthorizedError } from '../contracts';
import { extractBearerToken } from './auth-header.util';

export function assertAdminBearerToken(authorization: string | null | undefined): void {
    const configuredToken = config.admin.apiToken;
    if (!configuredToken) {
        throw new UnauthorizedError('Authentication service is unavailable.', API_ERROR_CODES.ADMIN_TOKEN_NOT_CONFIGURED);
    }

    const token = extractBearerToken(authorization);
    if (!token || token !== configuredToken) {
        throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_INVALID_OR_EXPIRED, API_ERROR_CODES.TOKEN_INVALID_OR_EXPIRED);
    }
}

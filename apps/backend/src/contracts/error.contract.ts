import { ERROR_MESSAGES, HTTP_STATUS } from '../constants';
import { ValidationError } from './http.contract';
import { API_ERROR_CODES, type ApiErrorCode, type ApiErrorResponse } from '@mineli-ink/shared';

export class AppError extends Error {
    constructor(
        public readonly statusCode: number,
        public override readonly message: string,
        public readonly code: ApiErrorCode,
        public readonly details?: ValidationError[],
    ) {
        super(message);
        this.name = 'AppError';
    }
}

export class ConflictError extends AppError {
    constructor(message: string, code: ApiErrorCode) {
        super(HTTP_STATUS.CONFLICT, message, code);
        this.name = 'ConflictError';
    }
}

export class NotFoundError extends AppError {
    constructor(message: string, code: ApiErrorCode) {
        super(HTTP_STATUS.NOT_FOUND, message, code);
        this.name = 'NotFoundError';
    }
}

export class UnauthorizedError extends AppError {
    constructor(message: string, code: ApiErrorCode) {
        super(HTTP_STATUS.UNAUTHORIZED, message, code);
        this.name = 'UnauthorizedError';
    }
}

export class ForbiddenError extends AppError {
    constructor(message: string = ERROR_MESSAGES.FORBIDDEN) {
        super(HTTP_STATUS.FORBIDDEN, message, API_ERROR_CODES.FORBIDDEN);
        this.name = 'ForbiddenError';
    }
}

export class ValidationFailedError extends AppError {
    constructor(errors: ValidationError[]) {
        super(HTTP_STATUS.BAD_REQUEST, ERROR_MESSAGES.VALIDATION_ERROR, API_ERROR_CODES.VALIDATION_FAILED, errors);
        this.name = 'ValidationFailedError';
    }
}

export function toApiErrorResponse(error: AppError): ApiErrorResponse {
    return {
        success: false,
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
    };
}

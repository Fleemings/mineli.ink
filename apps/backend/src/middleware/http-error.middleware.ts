import { NextFunction, Request, Response } from 'express';
import { API_ERROR_CODES, VALIDATION_ERROR_CODES } from '@mineli-ink/shared';
import { AppError, HTTP_STATUS, ValidationFailedError, toApiErrorResponse } from '../contracts';
import { logger } from '../utils/logger';

export function httpErrorMiddleware(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
    if (error instanceof AppError) {
        res.status(error.statusCode).json(toApiErrorResponse(error));
        return;
    }

    if (error instanceof SyntaxError && 'type' in error && error.type === 'entity.parse.failed') {
        const validationError = new ValidationFailedError([
            { field: 'body', code: VALIDATION_ERROR_CODES.INVALID_JSON, message: 'Invalid JSON body.' },
        ]);
        res.status(validationError.statusCode).json(toApiErrorResponse(validationError));
        return;
    }

    if (error instanceof URIError && 'status' in error && error.status === 400) {
        const validationError = new ValidationFailedError([
            { field: 'path', code: VALIDATION_ERROR_CODES.INVALID_FORMAT, message: 'Invalid request path.' },
        ]);
        res.status(validationError.statusCode).json(toApiErrorResponse(validationError));
        return;
    }

    if (error instanceof Error && 'type' in error && error.type === 'entity.too.large') {
        res.status(HTTP_STATUS.PAYLOAD_TOO_LARGE).json(toApiErrorResponse(new AppError(
            HTTP_STATUS.PAYLOAD_TOO_LARGE,
            'Validation error',
            API_ERROR_CODES.VALIDATION_FAILED,
            [{ field: 'body', code: VALIDATION_ERROR_CODES.TOO_BIG, message: 'Request body is too large.' }],
        )));
        return;
    }

    logger.error('Unhandled internal error', {
        message: error instanceof Error ? error.message : 'Unknown error',
    });

    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json(toApiErrorResponse(
        new AppError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'Internal server error', API_ERROR_CODES.INTERNAL_SERVER_ERROR),
    ));
}

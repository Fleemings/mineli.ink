import { NextFunction, Request, Response } from 'express';
import { AppError, HTTP_STATUS } from '../contracts';
import { logger } from '../utils/logger';

export function httpErrorMiddleware(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
    if (error instanceof AppError) {
        res.status(error.statusCode).json({
            success: false,
            error: error.message,
            errors: error.errors,
        });
        return;
    }

    logger.error('Unhandled internal error', {
        message: error instanceof Error ? error.message : 'Unknown error',
    });

    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
        success: false,
        error: 'Internal server error',
    });
}

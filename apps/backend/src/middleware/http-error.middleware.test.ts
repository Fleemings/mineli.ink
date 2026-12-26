import { httpErrorMiddleware } from './http-error.middleware';
import { AppError, HTTP_STATUS } from '../contracts';
import { logger } from '../utils/logger';
import { API_ERROR_CODES } from '@mineli-ink/shared';

jest.mock('../utils/logger', () => ({
    logger: {
        error: jest.fn(),
        info: jest.fn(),
        warn: jest.fn(),
    },
}));

describe('httpErrorMiddleware', () => {
    it('returns app error payload for AppError', () => {
        const res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn(),
        } as any;
        const appError = new AppError(HTTP_STATUS.CONFLICT, 'Conflict happened', API_ERROR_CODES.FLASH_UNAVAILABLE);

        httpErrorMiddleware(appError, {} as any, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.CONFLICT);
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            code: API_ERROR_CODES.FLASH_UNAVAILABLE,
            message: 'Conflict happened',
        });
    });

    it('returns 500 payload for unknown errors', () => {
        const res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn(),
        } as any;

        httpErrorMiddleware(new Error('Boom'), {} as any, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            code: API_ERROR_CODES.INTERNAL_SERVER_ERROR,
            message: 'Internal server error',
        });
        expect(logger.error).toHaveBeenCalledWith('Unhandled internal error', { message: 'Boom' });
    });

    it('does not classify an internal URIError as a malformed request', () => {
        const res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn(),
        } as any;

        httpErrorMiddleware(new URIError('Internal error'), {} as any, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(res.json).toHaveBeenCalledWith({
            success: false,
            code: API_ERROR_CODES.INTERNAL_SERVER_ERROR,
            message: 'Internal server error',
        });
    });
});

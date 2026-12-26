import { NextFunction, Request, Response } from 'express';
import { assertTrustedOrigin, requiresOriginCheck } from '../utils/auth-cookie.util';

export function authOriginMiddleware(req: Request, _res: Response, next: NextFunction): void {
    try {
        if (requiresOriginCheck(req.method, req.originalUrl.split('?')[0], req.headers.cookie)) {
            assertTrustedOrigin(req.get('origin'), req.get('referer'), `${req.protocol}://${req.get('host')}`);
        }
        next();
    } catch (error) {
        next(error);
    }
}

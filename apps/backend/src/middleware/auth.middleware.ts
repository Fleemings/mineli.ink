import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import { config } from '../config';
import { ForbiddenError, JwtClaims, UnauthorizedError, jwtPayloadSchema, ERROR_MESSAGES } from '../contracts';
import { extractBearerToken } from '../utils/auth-header.util';
import { readAuthCookie } from '../utils/auth-cookie.util';

export interface AuthenticatedRequest extends Request {
    user?: JwtClaims;
}

export function authMiddleware(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
    const token = extractBearerToken(req.headers.authorization) ?? readAuthCookie(req.headers.cookie);
    if (!token) {
        throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_NOT_PROVIDED, API_ERROR_CODES.TOKEN_NOT_PROVIDED);
    }

    let decoded: unknown;
    try {
        decoded = jwt.verify(token, config.jwt.secret);
    } catch {
        throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_INVALID_OR_EXPIRED, API_ERROR_CODES.TOKEN_INVALID_OR_EXPIRED);
    }

    const payload = jwtPayloadSchema.safeParse(decoded);
    if (!payload.success) {
        throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_INVALID_PAYLOAD, API_ERROR_CODES.TOKEN_INVALID_PAYLOAD);
    }

    req.user = payload.data;
    next();
}

export function authorizeRoles(...allowedRoles: JwtClaims['role'][]) {
    return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
        const role = req.user?.role;
        if (!role) {
            throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_INVALID_PAYLOAD, API_ERROR_CODES.TOKEN_INVALID_PAYLOAD);
        }

        if (!allowedRoles.includes(role)) {
            throw new ForbiddenError(ERROR_MESSAGES.FORBIDDEN);
        }

        next();
    };
}
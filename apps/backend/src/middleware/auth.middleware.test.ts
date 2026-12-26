jest.mock('../config', () => ({
    config: {
        jwt: { secret: 'test-secret' },
    },
}));

import jwt from 'jsonwebtoken';
import { authMiddleware, authorizeRoles } from './auth.middleware';
import { ForbiddenError, UnauthorizedError } from '../contracts';

describe('authMiddleware', () => {
    it('throws when authorization header is missing', () => {
        const req = { headers: {} } as any;

        expect(() => authMiddleware(req, {} as any, jest.fn())).toThrow(UnauthorizedError);
    });

    it('throws when token is invalid', () => {
        const req = { headers: { authorization: 'Bearer invalid' } } as any;

        expect(() => authMiddleware(req, {} as any, jest.fn())).toThrow(UnauthorizedError);
    });

    it('attaches user claims and calls next for valid token', () => {
        const token = jwt.sign({ userId: 'user-1', email: 'test@example.com', role: 'client' }, 'test-secret');
        const req = { headers: { authorization: `Bearer ${token}` } } as any;
        const next = jest.fn();

        authMiddleware(req, {} as any, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(req.user).toEqual({ userId: 'user-1', email: 'test@example.com', role: 'client' });
    });
});

describe('authorizeRoles', () => {
    it('throws forbidden when role is not allowed', () => {
        const middleware = authorizeRoles('admin');
        const req = { user: { userId: 'u1', email: 'x@y.com', role: 'client' } } as any;

        expect(() => middleware(req, {} as any, jest.fn())).toThrow(ForbiddenError);
    });

    it('allows when role is allowed', () => {
        const middleware = authorizeRoles('client');
        const req = { user: { userId: 'u1', email: 'x@y.com', role: 'client' } } as any;
        const next = jest.fn();

        middleware(req, {} as any, next);

        expect(next).toHaveBeenCalledTimes(1);
    });
});

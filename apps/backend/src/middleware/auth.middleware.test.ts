jest.mock('../config', () => ({
    config: {
        jwt: { secret: 'test-secret' },
    },
}));

import jwt from 'jsonwebtoken';
import { authMiddleware } from './auth.middleware';
import { UnauthorizedError } from '../contracts';

describe('authMiddleware', () => {
    it('throws when authorization header is missing', () => {
        const req = { headers: {} } as any;

        expect(() => authMiddleware(req, {} as any, jest.fn())).toThrow(UnauthorizedError);
    });

    it('throws when token is invalid', () => {
        const req = { headers: { authorization: 'Bearer invalid-token' } } as any;

        expect(() => authMiddleware(req, {} as any, jest.fn())).toThrow(UnauthorizedError);
    });

    it('attaches user claims and calls next for valid token', () => {
        const token = jwt.sign({ userId: 'user-1', email: 'test@example.com' }, 'test-secret');
        const req = { headers: { authorization: `Bearer ${token}` } } as any;
        const next = jest.fn();

        authMiddleware(req, {} as any, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(req.user).toEqual({ userId: 'user-1', email: 'test@example.com' });
    });
});

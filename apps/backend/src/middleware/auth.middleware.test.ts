jest.mock('../config', () => ({
    config: {
        jwt: { secret: 'test-secret' },
    },
}));

import jwt from 'jsonwebtoken';
import { authMiddleware, authorizeRoles } from './auth.middleware';
import { ForbiddenError, UnauthorizedError } from '../contracts';

const findUserMock = jest.fn();
jest.mock('../database/prisma', () => ({
    getPrismaClient: () => ({ user: { findUnique: findUserMock } }),
}));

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
    beforeEach(() => findUserMock.mockReset());

    it('throws forbidden when the current role is not allowed', async () => {
        findUserMock.mockResolvedValue({ role: 'client' });
        const middleware = authorizeRoles('admin');
        const req = { user: { userId: 'u1', email: 'x@y.com', role: 'admin' } } as any;

        await expect(middleware(req, {} as any, jest.fn())).rejects.toThrow(ForbiddenError);
    });

    it('allows a promoted user even when the token has the previous role', async () => {
        findUserMock.mockResolvedValue({ role: 'admin' });
        const middleware = authorizeRoles('admin');
        const req = { user: { userId: 'u1', email: 'x@y.com', role: 'client' } } as any;
        const next = jest.fn();

        await middleware(req, {} as any, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(findUserMock).toHaveBeenCalledWith({ where: { id: 'u1' }, select: { role: true } });
    });

    it('rejects sessions for deleted users', async () => {
        findUserMock.mockResolvedValue(null);
        const req = { user: { userId: 'u1', email: 'x@y.com', role: 'admin' } } as any;
        await expect(authorizeRoles('admin')(req, {} as any, jest.fn())).rejects.toThrow(UnauthorizedError);
    });

    it('propagates database failures without granting access', async () => {
        const error = new Error('Database unavailable');
        findUserMock.mockRejectedValue(error);
        const next = jest.fn();
        const req = { user: { userId: 'u1', email: 'x@y.com', role: 'admin' } } as any;
        await expect(authorizeRoles('admin')(req, {} as any, next)).rejects.toThrow(error);
        expect(next).not.toHaveBeenCalled();
    });
});

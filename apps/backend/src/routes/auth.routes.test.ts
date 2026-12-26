import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { setRuntimeEnv } from '../config';
import { API_ERROR_CODES, VALIDATION_ERROR_CODES } from '@mineli-ink/shared';
import { AppError, ConflictError, ERROR_MESSAGES, HTTP_STATUS, UnauthorizedError } from '../contracts';
import { authMiddleware, httpErrorMiddleware } from '../middleware';
import { authOriginMiddleware } from '../middleware/auth-origin.middleware';
import type { WorkerEnv } from '../worker-app';

const registerMock = jest.fn();
const loginMock = jest.fn();
const forgotPasswordMock = jest.fn();
const resetPasswordMock = jest.fn();
const googleLoginMock = jest.fn();
const findUserMock = jest.fn();

jest.mock('../repositories/user.repository', () => ({
    PrismaUserRepository: jest.fn().mockImplementation(() => ({ findById: findUserMock })),
}));

jest.mock('../services/auth/auth.service', () => ({
    AuthService: jest.fn().mockImplementation(() => ({
        register: registerMock,
        login: loginMock,
        forgotPassword: forgotPasswordMock,
        resetPassword: resetPasswordMock,
        googleLogin: googleLoginMock,
    })),
}));

jest.mock('../database/prisma', () => ({
    getPrismaClient: jest.fn(() => ({})),
    setPrismaClient: jest.fn(),
    createPrismaClientForD1: jest.fn(() => ({})),
}));

import authRoutes from './auth.routes';

describe('auth routes', () => {
    const app = express();
    app.use('/api', authOriginMiddleware);
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.post('/api/test-cookie-write', authMiddleware, (_req, res) => res.json({ success: true }));
    app.use(httpErrorMiddleware);

    beforeEach(() => {
        registerMock.mockReset();
        loginMock.mockReset();
        forgotPasswordMock.mockReset();
        resetPasswordMock.mockReset();
        googleLoginMock.mockReset();
        findUserMock.mockReset();
        setRuntimeEnv({ JWT_SECRET: 'auth-route-test-secret', CORS_ORIGIN: 'https://example.test' });
    });

    afterEach(() => setRuntimeEnv(null));

    it('returns the authenticated user on the new route', async () => {
        const user = { id: 'u1', name: 'Jane', email: 'jane@example.com', role: 'client', phoneNumber: null };
        findUserMock.mockResolvedValue(user);
        const token = jwt.sign({ userId: 'u1', email: user.email, role: user.role }, 'auth-route-test-secret');

        const response = await request(app).get('/api/auth/user').set('authorization', `Bearer ${token}`);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(response.body).toEqual({ success: true, data: user });
        expect(findUserMock).toHaveBeenCalledWith({}, 'u1');
    });

    it('requires authentication and removes the old route', async () => {
        expect((await request(app).get('/api/auth/user')).status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect((await request(app).get('/api/auth/me')).status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(findUserMock).not.toHaveBeenCalled();
    });

    it('rejects a token whose user no longer exists', async () => {
        findUserMock.mockResolvedValue(null);
        const token = jwt.sign({ userId: 'missing', email: 'jane@example.com', role: 'client' }, 'auth-route-test-secret');
        const response = await request(app).get('/api/auth/user').set('authorization', `Bearer ${token}`);

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(response.body.code).toBe(API_ERROR_CODES.TOKEN_INVALID_OR_EXPIRED);
    });

    it('registers a user', async () => {
        registerMock.mockResolvedValue({
            token: jwt.sign({ userId: 'u1', email: 'jane@example.com', role: 'client' }, 'auth-route-test-secret', { expiresIn: '7d' }),
            user: { id: 'u1', name: 'Jane', email: 'jane@example.com', role: 'client', phoneNumber: null },
        });

        const response = await request(app).post('/api/auth/register').set('origin', 'https://example.test').send({
            name: 'Jane',
            email: 'jane@example.com',
            password: 'Password123!',
        });

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(response.body.success).toBe(true);
        expect(response.body.data.token).toBeUndefined();
        expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
        expect(registerMock).toHaveBeenCalledTimes(1);
    });

    it('returns conflict for duplicate register email', async () => {
        registerMock.mockRejectedValue(new ConflictError(ERROR_MESSAGES.EMAIL_ALREADY_REGISTERED, API_ERROR_CODES.EMAIL_ALREADY_REGISTERED));

        const response = await request(app).post('/api/auth/register').set('origin', 'https://example.test').send({
            name: 'Jane',
            email: 'jane@example.com',
            password: 'Password123!',
        });

        expect(response.status).toBe(HTTP_STATUS.CONFLICT);
        expect(response.body).toEqual({
            success: false,
            code: API_ERROR_CODES.EMAIL_ALREADY_REGISTERED,
            message: ERROR_MESSAGES.EMAIL_ALREADY_REGISTERED,
        });
    });

    it.each([
        ['/api/auth/register', { name: 'Jane', email: 'jane@example.com', password: 'weak' }],
        ['/api/auth/reset-password', { token: 'token', password: 'weak' }],
    ])('rejects invalid new passwords at %s before invoking the service', async (path, body) => {
        const response = await request(app).post(path).set('origin', 'https://example.test').send(body);

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(response.body.details.map((detail: { code: string }) => detail.code)).toEqual([
            VALIDATION_ERROR_CODES.PASSWORD_MIN_LENGTH,
            VALIDATION_ERROR_CODES.PASSWORD_UPPERCASE,
            VALIDATION_ERROR_CODES.PASSWORD_NUMBER,
            VALIDATION_ERROR_CODES.PASSWORD_SYMBOL,
        ]);
        expect(registerMock).not.toHaveBeenCalled();
        expect(resetPasswordMock).not.toHaveBeenCalled();
    });

    it('accepts a compliant password for reset', async () => {
        resetPasswordMock.mockResolvedValue({
            token: jwt.sign({ userId: 'u1', email: 'jane@example.com', role: 'client' }, 'auth-route-test-secret', { expiresIn: '7d' }),
            user: { id: 'u1', name: 'Jane', email: 'jane@example.com', role: 'client', phoneNumber: null },
        });

        const response = await request(app).post('/api/auth/reset-password').set('origin', 'https://example.test').send({
            token: 'reset-token',
            password: 'Password123!',
        });

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(response.body.data.token).toBeUndefined();
        expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
        expect(resetPasswordMock).toHaveBeenCalledWith({ token: 'reset-token', password: 'Password123!' });
    });

    it('logs in with valid credentials', async () => {
        loginMock.mockResolvedValue({
            token: jwt.sign({ userId: 'u1', email: 'jane@example.com', role: 'client' }, 'auth-route-test-secret', { expiresIn: '7d' }),
            user: { id: 'u1', name: 'Jane', email: 'jane@example.com', role: 'client', phoneNumber: null },
        });

        const response = await request(app).post('/api/auth/login').set('origin', 'https://example.test').send({
            email: 'jane@example.com',
            password: 'password123',
        });

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(response.body.success).toBe(true);
        expect(response.body.data).toEqual({ user: expect.objectContaining({ id: 'u1' }) });
        const cookie: string = response.headers['set-cookie'][0];
        expect(cookie).toMatch(/^mineli_session=/);
        expect(cookie).toContain('HttpOnly');
        expect(cookie).toContain('SameSite=Lax');
        expect(cookie).toContain('Max-Age=');
        expect(response.headers['cache-control']).toBe('no-store');
        expect(loginMock).toHaveBeenCalledTimes(1);
    });

    it('sets the session cookie after Google login', async () => {
        googleLoginMock.mockResolvedValue({
            token: jwt.sign({ userId: 'u1', email: 'jane@example.com', role: 'client' }, 'auth-route-test-secret', { expiresIn: '7d' }),
            user: { id: 'u1', name: 'Jane', email: 'jane@example.com', role: 'client', phoneNumber: null },
        });
        const response = await request(app).post('/api/auth/google').set('origin', 'https://example.test')
            .send({ idToken: 'google-id-token' });
        expect(response.status).toBe(200);
        expect(response.body.data.token).toBeUndefined();
        expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    });

    it('authenticates with the cookie and rejects untrusted or missing origins on writes', async () => {
        const user = { id: 'u1', name: 'Jane', email: 'jane@example.com', role: 'client', phoneNumber: null };
        const token = jwt.sign({ userId: 'u1', email: user.email, role: user.role }, 'auth-route-test-secret', { expiresIn: '7d' });
        loginMock.mockResolvedValue({ token, user });
        findUserMock.mockResolvedValue(user);
        const login = await request(app).post('/api/auth/login').set('origin', 'https://example.test')
            .send({ email: user.email, password: 'password' });
        const cookie: string = login.headers['set-cookie'][0].split(';')[0];

        expect((await request(app).get('/api/auth/user').set('cookie', cookie)).body.data).toEqual(user);
        expect((await request(app).post('/api/test-cookie-write').set('cookie', cookie).set('origin', 'https://evil.test')).status).toBe(403);
        expect((await request(app).post('/api/test-cookie-write').set('cookie', cookie)).status).toBe(403);
        expect((await request(app).post('/api/test-cookie-write').set('cookie', cookie).set('origin', 'https://example.test')).status).toBe(200);
        const logout = await request(app).post('/api/auth/logout').set('cookie', cookie).set('origin', 'https://example.test');
        expect(logout.headers['set-cookie'][0]).toContain('Max-Age=0');
        expect(logout.body).toEqual({ success: true, data: { loggedOut: true } });
    });

    it('rejects login CSRF even before a cookie exists', async () => {
        const response = await request(app).post('/api/auth/login').set('origin', 'https://evil.test')
            .send({ email: 'jane@example.com', password: 'password' });
        expect(response.status).toBe(403);
        expect((await request(app).post('/api/auth/LOGIN/').set('origin', 'https://evil.test').send({})).status).toBe(403);
        expect(loginMock).not.toHaveBeenCalled();
    });

    it('sets and clears a secure cookie and enforces origin checks in the Worker', async () => {
        const { handleApiRequest } = require('../worker-app') as typeof import('../worker-app');
        const user = { id: 'u1', name: 'Jane', email: 'jane@example.com', role: 'client', phoneNumber: null };
        const token = jwt.sign({ userId: 'u1', email: user.email, role: user.role }, 'auth-route-test-secret', { expiresIn: '7d' });
        loginMock.mockResolvedValue({ token, user });
        findUserMock.mockResolvedValue(user);
        const env: WorkerEnv = { JWT_SECRET: 'auth-route-test-secret', CORS_ORIGIN: 'https://example.test', ASSETS: { fetch: async () => new Response() } };
        const login = await handleApiRequest(new Request('https://example.test/api/auth/login', {
            method: 'POST', headers: { origin: 'https://example.test', 'content-type': 'application/json' },
            body: JSON.stringify({ email: user.email, password: 'password' }),
        }), env);
        expect(login.status).toBe(200);
        expect(await login.json()).toEqual({ success: true, data: { user } });
        const cookie = login.headers.get('set-cookie')!;
        expect(cookie).toContain('HttpOnly');
        expect(cookie).toContain('Secure');
        expect(cookie).toContain('SameSite=Lax');
        const cookieValue = cookie.split(';')[0];
        const profile = await handleApiRequest(new Request('https://example.test/api/auth/user', { headers: { cookie: cookieValue } }), env);
        expect(await profile.json()).toEqual({ success: true, data: user });
        const rejected = await handleApiRequest(new Request('https://example.test/api/orders', {
            method: 'POST', headers: { cookie: cookieValue, origin: 'https://evil.test' },
        }), env);
        expect(rejected.status).toBe(403);
        const logout = await handleApiRequest(new Request('https://example.test/api/auth/logout', {
            method: 'POST', headers: { cookie: cookieValue, origin: 'https://example.test' },
        }), env);
        expect(logout.headers.get('set-cookie')).toContain('Max-Age=0');
        expect(logout.headers.get('set-cookie')).toContain('Secure');
    });

    it('returns a coded validation detail for malformed JSON', async () => {
        const response = await request(app)
            .post('/api/auth/login')
            .set('origin', 'https://example.test')
            .set('content-type', 'application/json')
            .send('{');

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(response.body).toMatchObject({
            code: API_ERROR_CODES.VALIDATION_FAILED,
            details: [{ field: 'body', code: VALIDATION_ERROR_CODES.INVALID_JSON }],
        });
    });

    it('returns unauthorized for invalid login credentials', async () => {
        loginMock.mockRejectedValue(new UnauthorizedError(ERROR_MESSAGES.INVALID_CREDENTIALS, API_ERROR_CODES.INVALID_CREDENTIALS));

        const response = await request(app).post('/api/auth/login').set('origin', 'https://example.test').send({
            email: 'jane@example.com',
            password: 'wrong-password',
        });

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(response.body).toEqual({
            success: false,
            code: API_ERROR_CODES.INVALID_CREDENTIALS,
            message: ERROR_MESSAGES.INVALID_CREDENTIALS,
        });
    });

    it('returns generic forgot-password success for existing or missing emails', async () => {
        forgotPasswordMock.mockResolvedValue({ message: ERROR_MESSAGES.PASSWORD_RESET_REQUEST_SENT });

        const response = await request(app).post('/api/auth/forgot-password').send({
            email: 'jane@example.com',
        });

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(response.body).toEqual({
            success: true,
            data: { message: ERROR_MESSAGES.PASSWORD_RESET_REQUEST_SENT },
        });
        expect(forgotPasswordMock).toHaveBeenCalledWith({ email: 'jane@example.com' });
    });

    it('returns service unavailable when forgot-password email delivery fails', async () => {
        forgotPasswordMock.mockRejectedValue(
            new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, ERROR_MESSAGES.PASSWORD_RESET_UNAVAILABLE, API_ERROR_CODES.PASSWORD_RESET_UNAVAILABLE),
        );

        const response = await request(app).post('/api/auth/forgot-password').send({
            email: 'jane@example.com',
        });

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(response.body).toEqual({
            success: false,
            code: API_ERROR_CODES.PASSWORD_RESET_UNAVAILABLE,
            message: ERROR_MESSAGES.PASSWORD_RESET_UNAVAILABLE,
        });
    });
});

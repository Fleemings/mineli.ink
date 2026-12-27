import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { AuthService } from './auth.service';
import { setRuntimeEnv } from '../../config';
import { LoginTicket } from 'google-auth-library';
import type { IUserRepository } from '../../repositories/user.repository';
import { ConflictError, ERROR_MESSAGES, HTTP_STATUS, UnauthorizedError } from '../../contracts';

describe('AuthService', () => {
    const originalEnv = process.env;

    const makeDb = () => {
        const passwordResetToken = {
            create: jest.fn().mockResolvedValue(undefined),
            findUnique: jest.fn().mockResolvedValue(null),
            update: jest.fn().mockResolvedValue(undefined),
            deleteMany: jest.fn().mockResolvedValue(undefined),
        };
        const tx = {
            passwordResetToken,
        } as any;
        const db = {
            passwordResetToken,
            $transaction: async (callback: (innerTx: any) => Promise<any>) => callback({ ...tx }),
        } as any;
        return db;
    };

    const makeUser = (overrides?: Partial<any>) => ({
        id: 'u-1',
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: 'hashed-password',
        role: 'client',
        phoneNumber: null,
        ...overrides,
    });

    beforeEach(() => {
        process.env = {
            ...originalEnv,
            GOOGLE_CLIENT_ID: 'test-google-client-id',
            JWT_SECRET: 'test-jwt-secret',
            JWT_EXPIRATION: '1h',
            FRONTEND_BASE_URL: 'http://localhost:4200',
            PASSWORD_RESET_PATH: '/reset-password',
            PASSWORD_RESET_TOKEN_TTL_MINUTES: '60',
        };
    });

    afterEach(() => {
        setRuntimeEnv(null);
        jest.restoreAllMocks();
    });

    it('uses the runtime client ID as the Google token audience', async () => {
        const verify = jest.spyOn(OAuth2Client.prototype, 'verifyIdToken')
            .mockRejectedValue(new Error('Invalid token'));
        const service = new AuthService();
        setRuntimeEnv({ GOOGLE_CLIENT_ID: 'worker-client-id' });

        await expect(service.googleLogin({ idToken: 'invalid-token' })).rejects.toThrow('Invalid token');
        expect(verify).toHaveBeenCalledWith({
            idToken: 'invalid-token',
            audience: 'worker-client-id',
        });
    });

    it('reads public google config from runtime env when available', () => {
        process.env.GOOGLE_CLIENT_ID = 'node-client-id';
        setRuntimeEnv({ GOOGLE_CLIENT_ID: 'worker-client-id' });
        const service = new AuthService();

        expect(service.getGoogleAuthConfig()).toEqual({ clientId: 'worker-client-id' });
    });

    afterAll(() => {
        process.env = originalEnv;
    });

    it('registers a user when email is not taken', async () => {
        jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed');
        const repo = {
            findByEmail: jest.fn().mockResolvedValue(null),
            findById: jest.fn(),
            createLocal: jest.fn().mockResolvedValue(makeUser({ password: 'hashed' })),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
            updatePassword: jest.fn(),
        } as any;

        const db = makeDb();
        db.$transaction = jest.fn().mockRejectedValue(new Error('D1 does not support interactive transactions'));
        const service = new AuthService(repo, db, { send: jest.fn() } as any);
        const result = await service.register({
            name: 'Jane Doe',
            email: 'JANE@EXAMPLE.COM',
            password: 'password123',
            phoneNumber: '+351911111111',
        });

        expect(repo.createLocal).toHaveBeenCalledTimes(1);
        expect(result.user.email).toBe('jane@example.com');
        expect(result.user.role).toBe('client');
        expect(result.token).toBeTruthy();
        expect(db.$transaction).not.toHaveBeenCalled();
    });

    it.each(['create', 'link', 'existing'] as const)('supports Google %s without an interactive transaction', async (flow) => {
        jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue(new LoginTicket('', {
            iss: 'https://accounts.google.com', aud: 'test-google-client-id', sub: 'google-1',
            iat: 1, exp: 2, email: 'jane@example.com', name: 'Jane',
        }));
        const user = makeUser({ googleId: 'google-1' });
        const repo: IUserRepository = {
            findByEmail: jest.fn().mockResolvedValue(flow === 'create' ? null : { ...user, googleId: flow === 'link' ? null : 'google-1' }),
            findById: jest.fn(),
            createLocal: jest.fn(),
            createGoogle: jest.fn().mockResolvedValue(user),
            updateGoogleId: jest.fn().mockResolvedValue(user),
            updatePassword: jest.fn(),
        };
        const db = makeDb();
        db.$transaction = jest.fn().mockRejectedValue(new Error('D1 does not support interactive transactions'));
        const result = await new AuthService(repo, db).googleLogin({ idToken: 'google-token' });
        expect(result.user.email).toBe('jane@example.com');
        expect(result.token).toBeTruthy();
        expect(db.$transaction).not.toHaveBeenCalled();
        expect(repo.createGoogle).toHaveBeenCalledTimes(flow === 'create' ? 1 : 0);
        expect(repo.updateGoogleId).toHaveBeenCalledTimes(flow === 'link' ? 1 : 0);
    });
    it('throws conflict when registering an existing email', async () => {
        const repo = {
            findByEmail: jest.fn().mockResolvedValue(makeUser()),
            findById: jest.fn(),
            createLocal: jest.fn(),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
            updatePassword: jest.fn(),
        } as any;
        const service = new AuthService(repo, makeDb(), { send: jest.fn() } as any);

        await expect(
            service.register({
                name: 'Jane Doe',
                email: 'jane@example.com',
                password: 'password123',
            }),
        ).rejects.toThrow(ConflictError);
    });

    it('throws unauthorized for invalid login credentials', async () => {
        const repo = {
            findByEmail: jest.fn().mockResolvedValue(null),
            findById: jest.fn(),
            createLocal: jest.fn(),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
            updatePassword: jest.fn(),
        } as any;
        const service = new AuthService(repo, makeDb(), { send: jest.fn() } as any);

        await expect(service.login({ email: 'jane@example.com', password: 'wrong' })).rejects.toThrow(UnauthorizedError);
    });

    it('authenticates login with valid credentials', async () => {
        jest.spyOn(bcrypt, 'compare').mockResolvedValue(true as never);
        const repo = {
            findByEmail: jest.fn().mockResolvedValue(makeUser()),
            findById: jest.fn(),
            createLocal: jest.fn(),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
            updatePassword: jest.fn(),
        } as any;
        const service = new AuthService(repo, makeDb(), { send: jest.fn() } as any);

        const result = await service.login({ email: 'JANE@EXAMPLE.COM', password: 'password123' });

        expect(repo.findByEmail).toHaveBeenCalledWith(expect.anything(), 'jane@example.com');
        expect(result.user.email).toBe('jane@example.com');
        expect(result.token).toBeTruthy();
    });

    it.each([
        ['without a trailing slash', ''],
        ['with a trailing slash', '/'],
        ['with many trailing slashes', '/'.repeat(10000)],
    ])('creates reset token and sends email %s', async (_label, suffix) => {
        process.env.FRONTEND_BASE_URL = `http://localhost:4200${suffix}`;
        const db = makeDb();
        const repo = {
            findByEmail: jest.fn().mockResolvedValue(makeUser()),
            findById: jest.fn(),
            createLocal: jest.fn(),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
            updatePassword: jest.fn(),
        } as any;
        const mailer = { send: jest.fn().mockResolvedValue(undefined) } as any;
        jest.spyOn(crypto, 'randomBytes').mockReturnValue(Buffer.from('12345678901234567890123456789012'));

        const service = new AuthService(repo, db, mailer);
        const result = await service.forgotPassword({ email: 'jane@example.com' });

        expect(db.passwordResetToken.create).toHaveBeenCalledTimes(1);
        expect(mailer.send).toHaveBeenCalledTimes(1);
        expect(mailer.send).toHaveBeenCalledWith(
            expect.objectContaining({
                to: 'jane@example.com',
                subject: 'Reset your password',
            }),
        );
        expect(result.message).toBeTruthy();
        expect(mailer.send.mock.calls[0][0].html).toContain('http://localhost:4200/reset-password?token=');
    });

    it('returns success without token creation when forgot password email does not exist', async () => {
        const db = makeDb();
        const repo = {
            findByEmail: jest.fn().mockResolvedValue(null),
            findById: jest.fn(),
            createLocal: jest.fn(),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
            updatePassword: jest.fn(),
        } as any;
        const mailer = { send: jest.fn().mockResolvedValue(undefined) } as any;

        const service = new AuthService(repo, db, mailer);
        const result = await service.forgotPassword({ email: 'missing@example.com' });

        expect(result).toEqual({ message: ERROR_MESSAGES.PASSWORD_RESET_REQUEST_SENT });
        expect(db.passwordResetToken.create).not.toHaveBeenCalled();
        expect(mailer.send).not.toHaveBeenCalled();
    });

    it('returns service unavailable when reset email delivery fails', async () => {
        const db = makeDb();
        const repo = {
            findByEmail: jest.fn().mockResolvedValue(makeUser()),
            findById: jest.fn(),
            createLocal: jest.fn(),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
            updatePassword: jest.fn(),
        } as any;
        const mailer = { send: jest.fn().mockRejectedValue(new Error('resend failed')) } as any;

        const service = new AuthService(repo, db, mailer);

        await expect(service.forgotPassword({ email: 'jane@example.com' })).rejects.toMatchObject({
            statusCode: HTTP_STATUS.SERVICE_UNAVAILABLE,
            message: ERROR_MESSAGES.PASSWORD_RESET_UNAVAILABLE,
        });
    });

    it('returns service unavailable when frontend reset URL is not configured', async () => {
        delete process.env.FRONTEND_BASE_URL;
        const db = makeDb();
        const repo = {
            findByEmail: jest.fn().mockResolvedValue(makeUser()),
            findById: jest.fn(),
            createLocal: jest.fn(),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
            updatePassword: jest.fn(),
        } as any;

        const service = new AuthService(repo, db, { send: jest.fn() } as any);

        await expect(service.forgotPassword({ email: 'jane@example.com' })).rejects.toMatchObject({
            statusCode: HTTP_STATUS.SERVICE_UNAVAILABLE,
            message: ERROR_MESSAGES.PASSWORD_RESET_UNAVAILABLE,
        });
    });

    it('resets password when reset token is valid', async () => {
        jest.spyOn(bcrypt, 'hash').mockResolvedValue('new-hash');
        const db = makeDb();
        const repo = {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            createLocal: jest.fn(),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
            updatePassword: jest.fn().mockResolvedValue(makeUser({ password: 'new-hash' })),
        } as any;
        db.passwordResetToken.findUnique.mockResolvedValue({
            id: 'prt-1',
            userId: 'u-1',
            usedAt: null,
            expiresAt: new Date(Date.now() + 60_000),
        });

        const service = new AuthService(repo, db, { send: jest.fn() } as any);
        const response = await service.resetPassword({ token: 'raw-token', password: 'new-password-123' });

        expect(repo.updatePassword).toHaveBeenCalledWith(expect.anything(), 'u-1', 'new-hash');
        expect(response.token).toBeTruthy();
    });
});

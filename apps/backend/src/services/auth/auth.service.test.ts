import bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { ConflictError, UnauthorizedError } from '../../contracts';

describe('AuthService', () => {
    const originalEnv = process.env;

    const makeDb = () =>
        ({
            $transaction: async (callback: (tx: unknown) => Promise<unknown>) => callback({} as unknown),
        }) as any;

    const makeUser = (overrides?: Partial<any>) => ({
        id: 'u-1',
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: 'hashed-password',
        phoneNumber: null,
        ...overrides,
    });

    beforeEach(() => {
        process.env = {
            ...originalEnv,
            GOOGLE_CLIENT_ID: 'test-google-client-id',
            JWT_SECRET: 'test-jwt-secret',
            JWT_EXPIRATION: '1h',
        };
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    afterAll(() => {
        process.env = originalEnv;
    });

    it('registers a user when email is not taken', async () => {
        jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed');
        const repo = {
            findByEmail: jest.fn().mockResolvedValue(null),
            createLocal: jest.fn().mockResolvedValue(makeUser({ password: 'hashed' })),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
        } as any;

        const service = new AuthService(repo, makeDb());
        const result = await service.register({
            name: 'Jane Doe',
            email: 'JANE@EXAMPLE.COM',
            password: 'password123',
            phoneNumber: '+351911111111',
        });

        expect(repo.createLocal).toHaveBeenCalledTimes(1);
        expect(result.user.email).toBe('jane@example.com');
        expect(result.token).toBeTruthy();
    });

    it('throws conflict when registering an existing email', async () => {
        const repo = {
            findByEmail: jest.fn().mockResolvedValue(makeUser()),
            createLocal: jest.fn(),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
        } as any;
        const service = new AuthService(repo, makeDb());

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
            createLocal: jest.fn(),
            createGoogle: jest.fn(),
            updateGoogleId: jest.fn(),
        } as any;
        const service = new AuthService(repo, makeDb());

        await expect(service.login({ email: 'jane@example.com', password: 'wrong' })).rejects.toThrow(UnauthorizedError);
    });
});

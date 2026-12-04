import { PrismaUserRepository } from './user.repository';

describe('PrismaUserRepository', () => {
    const repository = new PrismaUserRepository();

    it('findByEmail delegates to findUnique with email filter', async () => {
        const client = {
            user: {
                findUnique: jest.fn().mockResolvedValue(null),
            },
        } as any;

        await repository.findByEmail(client, 'jane@example.com');
        expect(client.user.findUnique).toHaveBeenCalledWith({
            where: { email: 'jane@example.com' },
        });
    });

    it('createLocal delegates to create with local fields', async () => {
        const client = {
            user: {
                create: jest.fn().mockResolvedValue({ id: 'u-1' }),
            },
        } as any;

        await repository.createLocal(client, {
            name: 'Jane',
            email: 'jane@example.com',
            password: 'hashed',
            phoneNumber: '+351911111111',
        });

        expect(client.user.create).toHaveBeenCalledWith({
            data: {
                name: 'Jane',
                email: 'jane@example.com',
                password: 'hashed',
                phoneNumber: '+351911111111',
            },
        });
    });

    it('createGoogle and updateGoogleId delegate with expected payloads', async () => {
        const client = {
            user: {
                create: jest.fn().mockResolvedValue({ id: 'u-2' }),
                update: jest.fn().mockResolvedValue({ id: 'u-2', googleId: 'gid-1' }),
            },
        } as any;

        await repository.createGoogle(client, {
            name: 'Jane',
            email: 'jane@example.com',
            googleId: 'gid-1',
            phoneNumber: undefined,
        });
        await repository.updateGoogleId(client, 'u-2', 'gid-1');

        expect(client.user.create).toHaveBeenCalledWith({
            data: {
                name: 'Jane',
                email: 'jane@example.com',
                googleId: 'gid-1',
                phoneNumber: undefined,
            },
        });
        expect(client.user.update).toHaveBeenCalledWith({
            where: { id: 'u-2' },
            data: { googleId: 'gid-1' },
        });
    });
});

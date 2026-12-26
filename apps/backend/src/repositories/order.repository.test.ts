import { PrismaOrderRepository } from './order.repository';

describe('PrismaOrderRepository', () => {
    const repository = new PrismaOrderRepository();

    it('creates relation when none exists', async () => {
        const client = {
            productOrder: {
                findFirst: jest.fn().mockResolvedValue(null),
                create: jest.fn().mockResolvedValue({}),
            },
        } as any;

        await repository.upsertByUserAndProduct(client, 'u1', 'p1', 'requested');

        expect(client.productOrder.create).toHaveBeenCalledWith({
            data: {
                userId: 'u1',
                productId: 'p1',
                intent: 'requested',
            },
        });
    });

    it('updates relation when it exists', async () => {
        const client = {
            productOrder: {
                findFirst: jest.fn().mockResolvedValue({ id: 'o1' }),
                update: jest.fn().mockResolvedValue({}),
            },
        } as any;

        await repository.upsertByUserAndProduct(client, 'u1', 'p1', 'purchased');

        expect(client.productOrder.update).toHaveBeenCalledWith({
            where: { id: 'o1' },
            data: { intent: 'purchased' },
        });
    });
});

import { OrderService } from './order.service';
import { NotFoundError } from '../../contracts';

jest.mock('../../database/prisma', () => ({
    getPrismaClient: jest.fn(),
}));

import { getPrismaClient } from '../../database/prisma';

describe('OrderService', () => {
    it('throws when product does not exist', async () => {
        const prisma = {
            product: {
                findUnique: jest.fn().mockResolvedValue(null),
            },
        } as any;
        (getPrismaClient as jest.Mock).mockReturnValue(prisma);

        const service = new OrderService({
            upsertByUserAndProduct: jest.fn(),
            listByUser: jest.fn(),
        } as any);

        await expect(service.upsertForUser('u1', 'p1', 'requested')).rejects.toThrow(NotFoundError);
    });

    it('maps repository rows for listForUser', async () => {
        (getPrismaClient as jest.Mock).mockReturnValue({});
        const service = new OrderService({
            upsertByUserAndProduct: jest.fn(),
            listByUser: jest.fn().mockResolvedValue([
                {
                    id: 'o1',
                    productId: 'p1',
                    intent: 'requested',
                    createdAt: new Date('2026-01-01T00:00:00.000Z'),
                    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
                    product: { name: 'Flash 1', status: 'available' },
                },
            ]),
        } as any);

        await expect(service.listForUser('u1')).resolves.toEqual([
            {
                id: 'o1',
                productId: 'p1',
                productName: 'Flash 1',
                productStatus: 'available',
                intent: 'requested',
                createdAt: '2026-01-01T00:00:00.000Z',
                updatedAt: '2026-01-02T00:00:00.000Z',
            },
        ]);
    });
});

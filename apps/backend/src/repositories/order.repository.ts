import { Prisma, PrismaClient, ProductOrderIntent, ProductStatus } from '@prisma/client';

type DatabaseClient = PrismaClient | Prisma.TransactionClient;

export interface IOrderRepository {
    upsertByUserAndProduct(
        client: DatabaseClient,
        userId: string,
        productId: string,
        intent: ProductOrderIntent,
    ): Promise<void>;
    listByUser(client: DatabaseClient, userId: string): Promise<Array<{
        id: string;
        productId: string;
        intent: ProductOrderIntent;
        createdAt: Date;
        updatedAt: Date;
        product: {
            name: string;
            status: ProductStatus;
        };
    }>>;
}

export class PrismaOrderRepository implements IOrderRepository {
    async upsertByUserAndProduct(
        client: DatabaseClient,
        userId: string,
        productId: string,
        intent: ProductOrderIntent,
    ): Promise<void> {
        const existing = await client.productOrder.findFirst({
            where: { userId, productId },
            select: { id: true },
        });

        if (existing) {
            await client.productOrder.update({
                where: { id: existing.id },
                data: { intent },
            });
            return;
        }

        await client.productOrder.create({
            data: {
                userId,
                productId,
                intent,
            },
        });
    }

    async listByUser(client: DatabaseClient, userId: string) {
        return client.productOrder.findMany({
            where: { userId },
            include: {
                product: {
                    select: {
                        name: true,
                        status: true,
                    },
                },
            },
            orderBy: { updatedAt: 'desc' },
        });
    }
}

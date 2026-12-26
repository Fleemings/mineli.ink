import { ProductOrderIntent } from '@prisma/client';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import { getPrismaClient } from '../../database/prisma';
import { NotFoundError, UserOrder } from '../../contracts';
import { PrismaOrderRepository, type IOrderRepository } from '../../repositories/order.repository';

export class OrderService {
    constructor(
        private readonly orderRepository: IOrderRepository = new PrismaOrderRepository(),
    ) {}

    async upsertForUser(userId: string, productId: string, intent: ProductOrderIntent): Promise<void> {
        const prisma = getPrismaClient();
        const product = await prisma.product.findUnique({
            where: { id: productId },
            select: { id: true },
        });

        if (!product) {
            throw new NotFoundError('Product not found', API_ERROR_CODES.PRODUCT_NOT_FOUND);
        }

        await this.orderRepository.upsertByUserAndProduct(prisma, userId, productId, intent);
    }

    async listForUser(userId: string): Promise<UserOrder[]> {
        const rows = await this.orderRepository.listByUser(getPrismaClient(), userId);
        return rows.map((row) => ({
            id: row.id,
            productId: row.productId,
            productName: row.product.name,
            productStatus: row.product.status,
            intent: row.intent,
            createdAt: row.createdAt.toISOString(),
            updatedAt: row.updatedAt.toISOString(),
        }));
    }
}

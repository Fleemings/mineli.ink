import { Prisma, PrismaClient, Product } from '@prisma/client';
import { ProductCategoryEnum } from '../enums/ProductCategoryEnum';

type DatabaseClient = PrismaClient | Prisma.TransactionClient;

export interface IFlashRepository {
    listByCategory(client: DatabaseClient, category: ProductCategoryEnum, theme?: string): Promise<Product[]>;
    findByIdAndCategory(client: DatabaseClient, id: string, category: ProductCategoryEnum): Promise<Product | null>;
}

export class PrismaFlashRepository implements IFlashRepository {
    async listByCategory(client: DatabaseClient, category: ProductCategoryEnum, theme?: string): Promise<Product[]> {
        return client.product.findMany({
            where: {
                category,
                ...(theme
                    ? {
                          productTags: {
                              some: {
                                  tag: {
                                      tagName: theme,
                                  },
                              },
                          },
                      }
                    : {}),
            },
            orderBy: { createdAt: 'desc' },
        });
    }

    async findByIdAndCategory(client: DatabaseClient, id: string, category: ProductCategoryEnum): Promise<Product | null> {
        return client.product.findFirst({
            where: { id, category },
        });
    }
}

import { Prisma, PrismaClient, Product } from '@prisma/client';

type DatabaseClient = PrismaClient | Prisma.TransactionClient;

export interface IFlashRepository {
    listByCategoryName(client: DatabaseClient, categoryName: string, subCategory?: string): Promise<Product[]>;
    listSubCategoryNamesByCategoryName(client: DatabaseClient, categoryName: string): Promise<string[]>;
    findByIdAndCategoryName(client: DatabaseClient, id: string, categoryName: string): Promise<Product | null>;
}

export class PrismaFlashRepository implements IFlashRepository {
    async listByCategoryName(client: DatabaseClient, categoryName: string, subCategory?: string): Promise<Product[]> {
        return client.product.findMany({
            where: {
                category: {
                    name: categoryName,
                },
                ...(subCategory
                    ? {
                          productSubCategories: {
                              some: {
                                  subCategory: {
                                      name: subCategory,
                                  },
                              },
                          },
                      }
                    : {}),
            },
            orderBy: { createdAt: 'desc' },
        });
    }

    async findByIdAndCategoryName(client: DatabaseClient, id: string, categoryName: string): Promise<Product | null> {
        return client.product.findFirst({
            where: {
                id,
                category: {
                    name: categoryName,
                },
            },
        });
    }

    async listSubCategoryNamesByCategoryName(client: DatabaseClient, categoryName: string): Promise<string[]> {
        const rows = await client.subCategory.findMany({
            where: {
                productSubCategories: {
                    some: {
                        product: {
                            category: {
                                name: categoryName,
                            },
                        },
                    },
                },
            },
            select: { name: true },
            orderBy: { name: 'asc' },
        });

        return rows.map((row) => row.name);
    }
}

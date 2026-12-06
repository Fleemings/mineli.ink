import { ProductCategoryEnum } from '../enums/ProductCategoryEnum';
import { PrismaFlashRepository } from './flash.repository';

describe('PrismaFlashRepository', () => {
    const repository = new PrismaFlashRepository();

    it('listByCategory delegates to findMany with sort by newest first', async () => {
        const client = {
            product: {
                findMany: jest.fn().mockResolvedValue([]),
            },
        } as any;

        await repository.listByCategory(client, ProductCategoryEnum.FLASH);
        expect(client.product.findMany).toHaveBeenCalledWith({
            where: { category: ProductCategoryEnum.FLASH },
            orderBy: { createdAt: 'desc' },
        });
    });

    it('listByCategory applies a theme filter when provided', async () => {
        const client = {
            product: {
                findMany: jest.fn().mockResolvedValue([]),
            },
        } as any;

        await repository.listByCategory(client, ProductCategoryEnum.FLASH, 'Botanica');
        expect(client.product.findMany).toHaveBeenCalledWith({
            where: {
                category: ProductCategoryEnum.FLASH,
                productTags: {
                    some: {
                        tag: {
                            tagName: 'Botanica',
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    });

    it('findByIdAndCategory delegates to findFirst with compound filter', async () => {
        const client = {
            product: {
                findFirst: jest.fn().mockResolvedValue(null),
            },
        } as any;

        await repository.findByIdAndCategory(client, 'flash-1', ProductCategoryEnum.FLASH);
        expect(client.product.findFirst).toHaveBeenCalledWith({
            where: { id: 'flash-1', category: ProductCategoryEnum.FLASH },
        });
    });
});

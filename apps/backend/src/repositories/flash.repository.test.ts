import { PrismaFlashRepository } from './flash.repository';

describe('PrismaFlashRepository', () => {
    const repository = new PrismaFlashRepository();

    it('listByCategory delegates to findMany with sort by newest first', async () => {
        const client = {
            product: {
                findMany: jest.fn().mockResolvedValue([]),
            },
        } as any;

        await repository.listByCategoryName(client, 'FLASH');
        expect(client.product.findMany).toHaveBeenCalledWith({
            where: { category: { name: 'FLASH' } },
            orderBy: { createdAt: 'desc' },
        });
    });

    it('listByCategory applies a subCategory filter when provided', async () => {
        const client = {
            product: {
                findMany: jest.fn().mockResolvedValue([]),
            },
        } as any;

        await repository.listByCategoryName(client, 'FLASH', 'Botanica');
        expect(client.product.findMany).toHaveBeenCalledWith({
            where: {
                category: { name: 'FLASH' },
                productSubCategories: {
                    some: {
                        subCategory: {
                            name: 'Botanica',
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

        await repository.findByIdAndCategoryName(client, 'flash-1', 'FLASH');
        expect(client.product.findFirst).toHaveBeenCalledWith({
            where: { id: 'flash-1', category: { name: 'FLASH' } },
        });
    });

    it('listSubCategoryNamesByCategory returns sorted subCategory names linked to flash products', async () => {
        const client = {
            subCategory: {
                findMany: jest.fn().mockResolvedValue([{ name: 'Botanica' }, { name: 'Oceano' }]),
            },
        } as any;

        await expect(repository.listSubCategoryNamesByCategoryName(client, 'FLASH')).resolves.toEqual([
            'Botanica',
            'Oceano',
        ]);
        expect(client.subCategory.findMany).toHaveBeenCalledWith({
            where: {
                productSubCategories: {
                    some: {
                        product: {
                            category: { name: 'FLASH' },
                        },
                    },
                },
            },
            select: { name: true },
            orderBy: { name: 'asc' },
        });
    });
});

const prismaMock = {
    product: {
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
    },
    category: {
        findMany: jest.fn(),
        create: jest.fn(),
    },
    subCategory: {
        findMany: jest.fn(),
        upsert: jest.fn(),
    },
    productSubCategory: {
        deleteMany: jest.fn(),
        create: jest.fn(),
    },
    $transaction: jest.fn(),
};

const r2OriginUrlMock = jest.fn();

jest.mock('../../database/prisma', () => ({
    getPrismaClient: jest.fn(() => prismaMock),
}));

jest.mock('../../config', () => ({
    config: {
        r2: {
            get r2OriginUrl() {
                return r2OriginUrlMock();
            },
        },
    },
}));

import { AdminBoardService } from './admin-board.service';
import type { R2BucketLike } from '../../runtime/instagram-gallery-media.binding';
import { logger } from '../../utils/logger';

describe('AdminBoardService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        r2OriginUrlMock.mockReset();
    });

    it('lists mapped products including category and subCategories', async () => {
        prismaMock.product.findMany.mockResolvedValue([
            {
                id: 'p-1',
                name: 'Flor',
                description: null,
                imageUrls: ['flash/front.jpg'],
                size: '8cm',
                price: 250,
                status: 'available',
                category: { id: 'c-1', name: 'FLASH' },
                productSubCategories: [{ subCategory: { name: 'Nature' } }, { subCategory: { name: 'FineLine' } }],
                createdAt: new Date('2026-01-01T00:00:00.000Z'),
                updatedAt: new Date('2026-01-01T00:00:00.000Z'),
            },
        ]);

        const products = await new AdminBoardService().listProducts();

        expect(products).toEqual([
            {
                id: 'p-1',
                name: 'Flor',
                description: null,
                imageUrls: ['flash/front.jpg'],
                size: '8cm',
                price: 250,
                status: 'available',
                category: { id: 'c-1', name: 'FLASH' },
                subCategoryNames: ['FineLine', 'Nature'],
                createdAt: '2026-01-01T00:00:00.000Z',
                updatedAt: '2026-01-01T00:00:00.000Z',
            },
        ]);
    });

    it('creates product and syncs deduplicated subcategories', async () => {
        prismaMock.$transaction.mockImplementation(async (callback: (tx: typeof prismaMock) => Promise<void>) => callback(prismaMock));
        prismaMock.product.create.mockResolvedValue({ id: 'p-1' });
        prismaMock.subCategory.upsert
            .mockResolvedValueOnce({ id: 't-1' })
            .mockResolvedValueOnce({ id: 't-2' });

        await new AdminBoardService().createProduct({
            name: 'Flor',
            description: null,
            imageUrls: ['flash/front.jpg'],
            size: '8cm',
            price: 250,
            status: 'available',
            categoryId: 'c-1',
            subCategoryNames: ['Nature', 'Nature', 'FineLine'],
        });

        expect(prismaMock.product.create).toHaveBeenCalledWith(
            expect.objectContaining({ data: expect.objectContaining({ categoryId: 'c-1' }) }),
        );
        expect(prismaMock.productSubCategory.deleteMany).toHaveBeenCalledWith({ where: { productId: 'p-1' } });
        expect(prismaMock.subCategory.upsert).toHaveBeenCalledTimes(2);
        expect(prismaMock.productSubCategory.create).toHaveBeenCalledTimes(2);
    });

    it('uploads product image to R2 and returns normalized key', async () => {
        r2OriginUrlMock.mockReturnValue('https://r2-origin.example.com/mineli');
        const fetchMock = jest.spyOn(globalThis, 'fetch' as any).mockResolvedValue({
            ok: true,
        } as Response);

        const result = await new AdminBoardService().uploadProductImage({
            category: 'Flash Fine',
            fileName: 'Minha Imagem 01.JPG',
            contentType: 'image/jpeg',
            bytes: new Uint8Array([1, 2, 3]),
        });

        expect(result.key).toMatch(/^flash-fine\/[a-f0-9-]{36}-minha-imagem-01\.jpg$/);
        expect(fetchMock).toHaveBeenCalledWith(
            `https://r2-origin.example.com/mineli/${result.key}`,
            expect.objectContaining({
                method: 'PUT',
                headers: { 'content-type': 'image/jpeg' },
            }),
        );
        const second = await new AdminBoardService().uploadProductImage({
            category: 'Flash Fine',
            fileName: 'Minha Imagem 01.JPG',
            contentType: 'image/jpeg',
            bytes: new Uint8Array([1, 2, 3]),
        });
        expect(second.key).not.toBe(result.key);
        fetchMock.mockRestore();
    });

    it('normalizes separators and Windows paths when creating image keys', async () => {
        r2OriginUrlMock.mockReturnValue('https://r2-origin.example.com/mineli');
        const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true } as Response);
        const result = await new AdminBoardService().uploadProductImage({
            category: `---Flásh${'-'.repeat(10000)}Fine---`,
            fileName: 'C:\\images\\--Minha Imagem--.JPG',
            contentType: 'image/jpeg',
            bytes: new Uint8Array([1]),
        });

        expect(result.key).toMatch(/^flash-fine\/[a-f0-9-]{36}-minha-imagem\.jpg$/);
        fetchMock.mockRestore();
    });

    it('uploads through the R2 binding without an HTTP origin', async () => {
        const bucket: R2BucketLike = { head: jest.fn(), get: jest.fn(), put: jest.fn().mockResolvedValue({}) };
        const result = await new AdminBoardService().uploadProductImage({
            category: 'FLASH', fileName: 'image.jpg', contentType: 'image/jpeg', bytes: new Uint8Array([1, 2]),
        }, bucket);
        expect(bucket.put).toHaveBeenCalledWith(result.key, new Uint8Array([1, 2]), {
            httpMetadata: { contentType: 'image/jpeg' },
        });
        expect(result.key).toMatch(/^flash\/[a-f0-9-]{36}-image\.jpg$/);
    });

    it('logs R2 binding failures and returns the upload error code', async () => {
        const log = jest.spyOn(logger, 'error').mockImplementation(() => undefined);
        const bucket: R2BucketLike = { head: jest.fn(), get: jest.fn(), put: jest.fn().mockRejectedValue(new Error('Storage failure')) };
        try {
            await expect(new AdminBoardService().uploadProductImage({
                category: 'FLASH', fileName: 'image.jpg', contentType: 'image/jpeg', bytes: new Uint8Array([1]),
            }, bucket)).rejects.toMatchObject({ statusCode: 503, code: 'UPLOAD_UNAVAILABLE' });
            expect(log).toHaveBeenCalledWith('Product image upload failed', expect.objectContaining({ message: 'Storage failure' }));
        } finally {
            log.mockRestore();
        }
    });
});

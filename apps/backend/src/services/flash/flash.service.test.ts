jest.mock('../../config', () => ({
    config: {
        resend: {
            apiKey: 'resend-key',
            fromEmail: 'hello@dev.minelisilva.com',
        },
    },
}));

jest.mock('../../database/prisma', () => ({
    getPrismaClient: jest.fn(() => ({})),
}));

import { FlashService } from './flash.service';
import { EmailService } from '../email/email.service';
import { FlashRequestPayload } from '../../contracts';
import { IFlashRepository } from '../../repositories/flash.repository';
import { Product } from '@prisma/client';
import { config } from '../../config';

const CATALOG: Product[] = [
    {
        id: 'flash-1',
        name: 'Borboleta',
        description: 'Descrição 1',
        imageUrls: ['flashes/flash-1.jpg', 'flashes/flash-1-detail.jpg'],
        size: '6cm',
        price: 250,
        status: 'available',
        categoryId: 'cat-flash',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    {
        id: 'flash-2',
        name: 'Lua',
        description: 'Descrição 2',
        imageUrls: ['flashes/flash-2.jpg'],
        size: '8cm',
        price: 300,
        status: 'reserved',
        categoryId: 'cat-flash',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
];

const VALID_PAYLOAD: FlashRequestPayload = {
    name: 'Jane Doe',
    email: 'jane@example.com',
    phoneNumber: '+55 11 99999-0000',
    description: 'Quero esse na coxa',
    availabilityYear: 2026,
    availabilityMonths: [12],
    availabilityWeekdays: [2],
    availabilityDayPeriods: ['morning'],
};

describe('FlashService', () => {
    const createRepository = (): IFlashRepository => ({
        listByCategoryName: jest.fn(async (_client, categoryName: string) =>
            categoryName === 'FLASH' ? CATALOG : []
        ),
        listSubCategoryNamesByCategoryName: jest.fn(async () => ['Botanica', ' Oceano ', '']),
        findByIdAndCategoryName: jest.fn(async (_client, id: string, categoryName: string) =>
            categoryName === 'FLASH' ? CATALOG.find((item) => item.id === id) ?? null : null
        ),
    });

    it('lists the full catalog with image keys only', async () => {
        const mailer: EmailService = { send: jest.fn() };
        const repository = createRepository();
        const service = new FlashService(repository, mailer);

        await expect(service.list()).resolves.toEqual([
            {
                id: 'flash-1',
                name: 'Borboleta',
                description: 'Descrição 1',
                imageUrls: [
                    'flashes/flash-1.jpg',
                    'flashes/flash-1-detail.jpg',
                ],
                size: '6cm',
                price: 250,
                status: 'available',
            },
            {
                id: 'flash-2',
                name: 'Lua',
                description: 'Descrição 2',
                imageUrls: ['flashes/flash-2.jpg'],
                size: '8cm',
                price: 300,
                status: 'reserved',
            },
        ]);
        expect(repository.listByCategoryName).toHaveBeenCalledWith(expect.anything(), 'FLASH', undefined);
    });

    it('forwards subCategory filter to repository when listing flashes', async () => {
        const mailer: EmailService = { send: jest.fn() };
        const repository = createRepository();
        const service = new FlashService(repository, mailer);

        await service.list('Oceano');
        expect(repository.listByCategoryName).toHaveBeenCalledWith(expect.anything(), 'FLASH', 'Oceano');
    });

    it('lists normalized subcategories from the repository', async () => {
        const repository = createRepository();
        const service = new FlashService(repository, { send: jest.fn() });

        await expect(service.listSubCategories()).resolves.toEqual(['Botanica', 'Oceano']);
        expect(repository.listSubCategoryNamesByCategoryName).toHaveBeenCalledWith(expect.anything(), 'FLASH');
    });

    it.each([null, [], 'flashes/old.jpg', [''], ['../secret'], ['/outside/scope.jpg']].map((imageUrls) => ({ imageUrls })))(
        'rejects invalid stored image paths: $imageUrls', async ({ imageUrls }) => {
            const repository = createRepository();
            repository.listByCategoryName = jest.fn().mockResolvedValue([{ ...CATALOG[0], imageUrls }]);
            const service = new FlashService(repository, { send: jest.fn() });

            await expect(service.list()).rejects.toThrow('Invalid image paths for product flash-1');
        },
    );

    it('trims keys without changing image order', async () => {
        const repository = createRepository();
        repository.listByCategoryName = jest.fn().mockResolvedValue([{
            ...CATALOG[0], imageUrls: ['flashes/detail #1.jpg', 'flashes/front.jpg '],
        }]);
        const result = await new FlashService(repository, { send: jest.fn() }).list();

        expect(result[0].imageUrls).toEqual([
            'flashes/detail #1.jpg',
            'flashes/front.jpg',
        ]);
        expect(result[0]).not.toHaveProperty('imageUrl');
    });

    it('rejects non-canonical stored image paths', async () => {
        const repository = createRepository();
        repository.listByCategoryName = jest.fn().mockResolvedValue([{
            ...CATALOG[0],
            imageUrls: [
                'https://example-bucket.r2.cloudflarestorage.com/mineli/flashes/a.jpg',
                '/api/media/flashes/b.jpg',
            ],
        }]);
        await expect(new FlashService(repository, { send: jest.fn() }).list()).rejects.toThrow(
            'Invalid image paths for product flash-1',
        );
    });

    it('sends an email and resolves when the flash exists and is available', async () => {
        const mailer: EmailService = { send: jest.fn().mockResolvedValue(undefined) };
        const service = new FlashService(createRepository(), mailer);

        await service.requestFlash('flash-1', VALID_PAYLOAD);

        expect(mailer.send).toHaveBeenCalledTimes(1);
        const [message] = (mailer.send as jest.Mock).mock.calls[0];
        expect(message.to).toBe('hello@dev.minelisilva.com');
        expect(message.subject).toContain('Borboleta');
        expect(message.html).toContain('Jane Doe');
        expect(message.html).toContain('Períodos: manhã');
    });

    it('throws NotFoundError for an unknown flash id', async () => {
        const mailer: EmailService = { send: jest.fn() };
        const service = new FlashService(createRepository(), mailer);

        await expect(service.requestFlash('unknown', VALID_PAYLOAD)).rejects.toMatchObject({
            name: 'NotFoundError',
            statusCode: 404,
        });
        expect(mailer.send).not.toHaveBeenCalled();
    });

    it('throws ConflictError for a flash that is not available', async () => {
        const mailer: EmailService = { send: jest.fn() };
        const service = new FlashService(createRepository(), mailer);

        await expect(service.requestFlash('flash-2', VALID_PAYLOAD)).rejects.toMatchObject({
            name: 'ConflictError',
            statusCode: 409,
        });
        expect(mailer.send).not.toHaveBeenCalled();
    });

    it('throws ConflictError on a duplicate request within the dedupe window', async () => {
        const mailer: EmailService = { send: jest.fn().mockResolvedValue(undefined) };
        const service = new FlashService(createRepository(), mailer);

        await service.requestFlash('flash-1', VALID_PAYLOAD);
        await expect(service.requestFlash('flash-1', VALID_PAYLOAD)).rejects.toMatchObject({
            name: 'ConflictError',
            statusCode: 409,
        });
        expect(mailer.send).toHaveBeenCalledTimes(1);
    });

    it('allows a retry after an email delivery failure instead of permanently blocking it', async () => {
        const mailer: EmailService = {
            send: jest.fn().mockRejectedValueOnce(new Error('delivery failed')).mockResolvedValueOnce(undefined),
        };
        const service = new FlashService(createRepository(), mailer);

        await expect(service.requestFlash('flash-1', VALID_PAYLOAD)).rejects.toMatchObject({
            statusCode: 503,
            message: 'Email service is unavailable.',
        });
        await expect(service.requestFlash('flash-1', VALID_PAYLOAD)).resolves.toBeUndefined();
        expect(mailer.send).toHaveBeenCalledTimes(2);
    });

    it('returns 503 without sending when the sender is missing', async () => {
        jest.replaceProperty(config.resend, 'fromEmail', undefined);
        const mailer: EmailService = { send: jest.fn() };
        try {
            await expect(new FlashService(createRepository(), mailer).requestFlash('flash-1', VALID_PAYLOAD))
                .rejects.toMatchObject({ statusCode: 503, code: 'EMAIL_UNAVAILABLE' });
            expect(mailer.send).not.toHaveBeenCalled();
        } finally {
            jest.restoreAllMocks();
        }
    });
});

jest.mock('../../config', () => ({
    config: {
        resend: {
            apiKey: 'resend-key',
            fromEmail: 'onboarding@resend.dev',
        },
        r2: {
            r2BaseUrl: 'https://pub-example.r2.dev',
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
import { ProductCategoryEnum } from '../../enums/ProductCategoryEnum';

const CATALOG: Product[] = [
    {
        id: 'flash-1',
        name: 'Borboleta',
        description: 'Descrição 1',
        imagePath: 'flashes/flash-1.jpg',
        size: '6cm',
        price: 250,
        status: 'available',
        category: ProductCategoryEnum.FLASH,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    {
        id: 'flash-2',
        name: 'Lua',
        description: 'Descrição 2',
        imagePath: 'flashes/flash-2.jpg',
        size: '8cm',
        price: 300,
        status: 'reserved',
        category: ProductCategoryEnum.FLASH,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
];

const VALID_PAYLOAD: FlashRequestPayload = {
    name: 'Jane Doe',
    email: 'jane@example.com',
    phoneNumber: '+55 11 99999-0000',
    description: 'Quero esse na coxa',
};

describe('FlashService', () => {
    const createRepository = (): IFlashRepository => ({
        listByCategory: jest.fn(async (_client, category: ProductCategoryEnum) =>
            CATALOG.filter((item) => item.category === category)
        ),
        findByIdAndCategory: jest.fn(async (_client, id: string, category: ProductCategoryEnum) =>
            CATALOG.find((item) => item.id === id && item.category === category) ?? null
        ),
    });

    it('lists the full catalog with direct R2 image URLs', async () => {
        const mailer: EmailService = { send: jest.fn() };
        const repository = createRepository();
        const service = new FlashService(repository, mailer);

        await expect(service.list()).resolves.toEqual([
            {
                id: 'flash-1',
                name: 'Borboleta',
                description: 'Descrição 1',
                imageUrl: 'https://pub-example.r2.dev/flashes/flash-1.jpg',
                size: '6cm',
                price: 250,
                status: 'available',
            },
            {
                id: 'flash-2',
                name: 'Lua',
                description: 'Descrição 2',
                imageUrl: 'https://pub-example.r2.dev/flashes/flash-2.jpg',
                size: '8cm',
                price: 300,
                status: 'reserved',
            },
        ]);
        expect(repository.listByCategory).toHaveBeenCalledWith(expect.anything(), ProductCategoryEnum.FLASH, undefined);
    });

    it('forwards theme filter to repository when listing flashes', async () => {
        const mailer: EmailService = { send: jest.fn() };
        const repository = createRepository();
        const service = new FlashService(repository, mailer);

        await service.list('Oceano');
        expect(repository.listByCategory).toHaveBeenCalledWith(expect.anything(), ProductCategoryEnum.FLASH, 'Oceano');
    });

    it('sends an email and resolves when the flash exists and is available', async () => {
        const mailer: EmailService = { send: jest.fn().mockResolvedValue(undefined) };
        const service = new FlashService(createRepository(), mailer);

        await service.requestFlash('flash-1', VALID_PAYLOAD);

        expect(mailer.send).toHaveBeenCalledTimes(1);
        const [message] = (mailer.send as jest.Mock).mock.calls[0];
        expect(message.to).toBe('onboarding@resend.dev');
        expect(message.subject).toContain('Borboleta');
        expect(message.html).toContain('Jane Doe');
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
});

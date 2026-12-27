import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { HTTP_STATUS, PRODUCT_IMAGE_MAX_SIZE_BYTES } from '../contracts';
import { httpErrorMiddleware } from '../middleware';
import { setRuntimeEnv } from '../config';
import type { WorkerEnv } from '../worker-app';

const listProductsMock = jest.fn();
const createProductMock = jest.fn();
const updateProductMock = jest.fn();
const deleteProductMock = jest.fn();
const listCategoriesMock = jest.fn();
const createCategoryMock = jest.fn();
const listSubCategoriesMock = jest.fn();
const createSubCategoryMock = jest.fn();
const uploadProductImageMock = jest.fn();
const findCurrentUserMock = jest.fn();

jest.mock('../database/prisma', () => ({
    getPrismaClient: () => ({ user: { findUnique: findCurrentUserMock } }),
    setPrismaClient: jest.fn(),
    createPrismaClientForD1: jest.fn(),
}));

jest.mock('../middleware', () => {
    const actual = jest.requireActual('../middleware');
    return {
        ...actual,
        authMiddleware: (_req: unknown, _res: unknown, next: () => void) => next(),
        authorizeRoles: () => (_req: unknown, _res: unknown, next: () => void) => next(),
    };
});

jest.mock('../services/admin-board/admin-board.service', () => ({
    AdminBoardService: jest.fn().mockImplementation(() => ({
        listProducts: listProductsMock,
        createProduct: createProductMock,
        updateProduct: updateProductMock,
        deleteProduct: deleteProductMock,
        listCategories: listCategoriesMock,
        createCategory: createCategoryMock,
        listSubCategories: listSubCategoriesMock,
        createSubCategory: createSubCategoryMock,
        uploadProductImage: uploadProductImageMock,
    })),
}));

import adminBoardRoutes from './admin-board.routes';

describe('admin-board routes', () => {
    const app = express();
    app.use(express.json());
    app.use('/api/admin/board', adminBoardRoutes);
    app.use(httpErrorMiddleware);

    beforeEach(() => {
        findCurrentUserMock.mockReset().mockResolvedValue({ role: 'admin' });
        listProductsMock.mockReset();
        createProductMock.mockReset();
        updateProductMock.mockReset();
        deleteProductMock.mockReset();
        listCategoriesMock.mockReset();
        createCategoryMock.mockReset();
        listSubCategoriesMock.mockReset();
        createSubCategoryMock.mockReset();
        uploadProductImageMock.mockReset();
    });

    afterEach(() => setRuntimeEnv(null));

    it.each(['products', 'categories', 'sub-categories'])('uses the current role for Worker %s access', async (endpoint) => {
        const { handleApiRequest } = require('../worker-app') as typeof import('../worker-app');
        listProductsMock.mockResolvedValue([]);
        listCategoriesMock.mockResolvedValue([]);
        listSubCategoriesMock.mockResolvedValue([]);
        const secret = 'admin-board-role-test-secret';
        const env: WorkerEnv = { JWT_SECRET: secret, ASSETS: { fetch: async () => new Response() } };
        const requestFor = (role: 'admin' | 'client') => new Request(`https://example.test/api/admin/board/${endpoint}`, {
            headers: { cookie: `mineli_session=${jwt.sign({ userId: 'u1', email: 'admin@example.com', role }, secret)}` },
        });

        const promoted = await handleApiRequest(requestFor('client'), env);
        expect(promoted.status).toBe(HTTP_STATUS.OK);
        findCurrentUserMock.mockResolvedValue({ role: 'client' });
        const demoted = await handleApiRequest(requestFor('admin'), env);
        expect(demoted.status).toBe(HTTP_STATUS.FORBIDDEN);
        findCurrentUserMock.mockResolvedValue(null);
        const deleted = await handleApiRequest(requestFor('admin'), env);
        expect(deleted.status).toBe(HTTP_STATUS.UNAUTHORIZED);
    });

    it('lists products for admin', async () => {
        listProductsMock.mockResolvedValue([
            {
                id: 'p-1',
                name: 'Botanica',
                description: null,
                imageUrls: ['flash/front.jpg'],
                size: '10cm',
                price: 250,
                status: 'available',
                category: { id: 'c-1', name: 'FLASH' },
                subCategoryNames: ['Nature'],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            },
        ]);

        const response = await request(app).get('/api/admin/board/products');

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(response.body.success).toBe(true);
        expect(response.body.data).toHaveLength(1);
        expect(listProductsMock).toHaveBeenCalledTimes(1);
    });

    it('creates a product with validated payload', async () => {
        createProductMock.mockResolvedValue(undefined);

        const response = await request(app).post('/api/admin/board/products').send({
            name: 'Novo flash',
            description: 'desc',
            imageUrls: ['flash/novo.jpg'],
            size: '7cm',
            price: 199.9,
            status: 'available',
            categoryId: 'c-1',
            subCategoryNames: ['Nature'],
        });

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(response.body).toEqual({ success: true, data: { saved: true } });
        expect(createProductMock).toHaveBeenCalledWith(
            expect.objectContaining({ name: 'Novo flash', categoryId: 'c-1' }),
        );
    });

    it('lists and creates subcategories on the new route', async () => {
        listSubCategoriesMock.mockResolvedValue(['Nature']);
        createSubCategoryMock.mockResolvedValue({ id: 's-1', name: 'Nature' });

        const list = await request(app).get('/api/admin/board/sub-categories');
        const created = await request(app).post('/api/admin/board/sub-categories').send({ name: 'Nature' });

        expect(list.status).toBe(HTTP_STATUS.OK);
        expect(list.body.data).toEqual(['Nature']);
        expect(created.status).toBe(HTTP_STATUS.CREATED);
        expect(created.body.data).toEqual({ id: 's-1', name: 'Nature' });
        expect(createSubCategoryMock).toHaveBeenCalledWith({ name: 'Nature' });
    });

    it('rejects the old product field instead of silently clearing subcategories', async () => {
        const response = await request(app).post('/api/admin/board/products').send({
            name: 'Flash', imageUrls: ['flash/a.jpg'], size: '7cm', price: 100,
            status: 'available', categoryId: 'c-1', themeNames: ['Nature'],
        });

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(createProductMock).not.toHaveBeenCalled();
    });

    it('does not expose the old admin or theme routes', async () => {
        expect((await request(app).get('/api/admin/catalog/products')).status).toBe(404);
        expect((await request(app).get('/api/admin/board/themes')).status).toBe(404);
    });

    it('uploads image and returns generated key', async () => {
        uploadProductImageMock.mockResolvedValue({ key: 'flash/front.jpg' });

        const response = await request(app)
            .post('/api/admin/board/upload-image')
            .field('category', 'FLASH')
            .attach('file', Buffer.from('fake-bytes'), 'front.jpg');

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(response.body).toEqual({ success: true, data: { key: 'flash/front.jpg' } });
        expect(uploadProductImageMock).toHaveBeenCalledWith(
            expect.objectContaining({
                category: 'FLASH',
                fileName: 'front.jpg',
            }),
        );
    });

    it('returns bad request when upload file is missing', async () => {
        const response = await request(app)
            .post('/api/admin/board/upload-image')
            .field('category', 'FLASH');

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(response.body).toEqual({
            success: false,
            code: 'VALIDATION_FAILED',
            message: 'Validation error',
            details: [{ field: 'file', code: 'FILE_REQUIRED', message: 'File is required.' }],
        });
    });

    it('rejects a file supplied as the category in the Worker', async () => {
        const { handleApiRequest } = require('../worker-app') as typeof import('../worker-app');
        const secret = 'admin-board-test-secret';
        const token = jwt.sign({ userId: 'admin-1', email: 'admin@example.com', role: 'admin' }, secret);
        const env: WorkerEnv = { JWT_SECRET: secret, ASSETS: { fetch: async () => new Response() } };
        const form = new FormData();
        form.append('category', new Blob(['FLASH']), 'category.txt');
        form.append('file', new Blob(['image'], { type: 'image/jpeg' }), 'front.jpg');
        const response = await handleApiRequest(new Request('https://example.test/api/admin/board/upload-image', {
            method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form,
        }), env);

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toMatchObject({
            details: [{ field: 'category', code: 'INVALID_INPUT' }],
        });
        expect(uploadProductImageMock).not.toHaveBeenCalled();
    });

    it('accepts an image at the size limit and rejects an oversized image in both runtimes', async () => {
        const { handleApiRequest } = require('../worker-app') as typeof import('../worker-app');
        uploadProductImageMock.mockResolvedValue({ key: 'flash/front.jpg' });
        const valid = await request(app)
            .post('/api/admin/board/upload-image')
            .field('category', 'FLASH')
            .attach('file', Buffer.alloc(PRODUCT_IMAGE_MAX_SIZE_BYTES), 'front.jpg');
        expect(valid.status).toBe(HTTP_STATUS.CREATED);
        uploadProductImageMock.mockClear();

        const oversized = Buffer.alloc(PRODUCT_IMAGE_MAX_SIZE_BYTES + 1);
        const expressResponse = await request(app)
            .post('/api/admin/board/upload-image')
            .field('category', 'FLASH')
            .attach('file', oversized, 'front.jpg');

        const secret = 'admin-board-test-secret';
        const token = jwt.sign({ userId: 'admin-1', email: 'admin@example.com', role: 'admin' }, secret);
        const env: WorkerEnv = { JWT_SECRET: secret, ASSETS: { fetch: async () => new Response() } };
        const form = new FormData();
        form.append('category', 'FLASH');
        form.append('file', new Blob([oversized], { type: 'image/jpeg' }), 'front.jpg');
        const workerResponse = await handleApiRequest(new Request('https://example.test/api/admin/board/upload-image', {
            method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form,
        }), env);

        const expected = { details: [{ field: 'file', code: 'FILE_TOO_LARGE' }] };
        expect(expressResponse.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(expressResponse.body).toMatchObject(expected);
        expect(workerResponse.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await workerResponse.json()).toMatchObject(expected);
        expect(uploadProductImageMock).not.toHaveBeenCalled();
    });
});

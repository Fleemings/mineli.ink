import express from 'express';
import request from 'supertest';
import { setRuntimeEnv } from '../config';
import { httpErrorMiddleware } from '../middleware';
import { handleApiRequest, type WorkerEnv } from '../worker-app';
import authRoutes from './auth.routes';

jest.mock('../database/prisma', () => ({
    getPrismaClient: jest.fn(() => ({})),
    setPrismaClient: jest.fn(),
    createPrismaClientForD1: jest.fn(() => ({})),
}));

describe('public Google authentication configuration', () => {
    const originalClientId = process.env.GOOGLE_CLIENT_ID;
    const app = express();
    app.use('/api/auth', authRoutes);
    app.use(httpErrorMiddleware);
    const assets: WorkerEnv['ASSETS'] = { fetch: async () => new Response() };

    afterEach(() => {
        setRuntimeEnv(null);
        if (originalClientId === undefined) {
            delete process.env.GOOGLE_CLIENT_ID;
        } else {
            process.env.GOOGLE_CLIENT_ID = originalClientId;
        }
    });

    it('serves the configured client ID in Express without exposing other secrets', async () => {
        process.env.GOOGLE_CLIENT_ID = 'express-client-id';
        const response = await request(app).get('/api/auth/google/config');
        expect(response.status).toBe(200);
        expect(response.body).toEqual({ success: true, data: { clientId: 'express-client-id' } });
        expect(response.headers['cache-control']).toBe('no-store');
    });

    it('serves the Worker runtime client ID rather than the process environment', async () => {
        process.env.GOOGLE_CLIENT_ID = 'node-client-id';
        const response = await handleApiRequest(
            new Request('https://example.test/api/auth/google/config'),
            { GOOGLE_CLIENT_ID: 'worker-client-id', JWT_SECRET: 'private-value', ASSETS: assets },
        );
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ success: true, data: { clientId: 'worker-client-id' } });
        expect(response.headers.get('cache-control')).toBe('no-store');
    });

    it('returns an error when the client ID is missing', async () => {
        delete process.env.GOOGLE_CLIENT_ID;
        const response = await handleApiRequest(
            new Request('https://example.test/api/auth/google/config'),
            { ASSETS: assets },
        );
        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({ success: false, code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' });
    });
});

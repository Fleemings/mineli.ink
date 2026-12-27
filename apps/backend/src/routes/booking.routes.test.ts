import express from 'express';
import request from 'supertest';
import { API_ERROR_CODES, VALIDATION_ERROR_CODES } from '@mineli-ink/shared';
import { httpErrorMiddleware } from '../middleware';
import bookingRoutes from './booking.routes';
import { handleApiRequest, type WorkerEnv } from '../worker-app';
import { setRuntimeEnv } from '../config';
import flashRoutes from './flash.routes';
import { AuditedEmailService } from '../services/email/audited-email.service';
import { PrismaFlashRepository } from '../repositories/flash.repository';
import { PrismaRequestAuditRepository } from '../repositories/request-audit.repository';
import { emailService } from '../services/email/email.service';

jest.mock('../database/prisma', () => ({
    getPrismaClient: jest.fn(() => ({})),
    setPrismaClient: jest.fn(),
    createPrismaClientForD1: jest.fn(() => ({})),
}));

describe('booking upload validation', () => {
    const app = express();
    app.use(express.json());
    app.use('/api/booking', bookingRoutes);
    app.use('/api/flashes', flashRoutes);
    app.use(httpErrorMiddleware);
    const env: WorkerEnv = {
        ASSETS: { fetch: async () => new Response() },
        RESEND_FROM_EMAIL: 'hello@dev.minelisilva.com',
        RESEND_API_KEY: 'test-key',
        BOOKING_RECIPIENT_EMAIL: 'recipient@example.com',
    };

    afterEach(() => {
        setRuntimeEnv(null);
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('returns the same code for an unsupported image type in Express and Worker', async () => {
        const expressResponse = await request(app)
            .post('/api/booking/submit')
            .attach('referenceImages', Buffer.from('not an image'), { filename: 'reference.txt', contentType: 'text/plain' });
        const form = new FormData();
        form.append('referenceImages', new Blob(['not an image'], { type: 'text/plain' }), 'reference.txt');
        const workerResponse = await handleApiRequest(new Request('https://example.test/api/booking/submit', {
            method: 'POST', body: form,
        }), env);

        const expected = {
            success: false,
            code: API_ERROR_CODES.VALIDATION_FAILED,
            details: [{ field: 'files', code: VALIDATION_ERROR_CODES.FILE_TYPE_INVALID }],
        };
        expect(expressResponse.status).toBe(400);
        expect(workerResponse.status).toBe(400);
        expect(expressResponse.body).toMatchObject(expected);
        expect(await workerResponse.json()).toMatchObject(expected);
    });

    it('validates and forwards matching multipart availability in both runtimes', async () => {
        jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance'] })
            .setSystemTime(new Date('2026-01-01T00:00:00Z'));
        setRuntimeEnv(env);
        const messages: { html: string; to: string; replyTo?: string }[] = [];
        const send = jest.spyOn(AuditedEmailService.prototype, 'send').mockImplementation(async (_type, _snapshot, createEmail) => {
            messages.push(createEmail());
        });
        const fields = {
            name: 'Jane Doe', email: 'jane@example.com', placement: 'arm', approximateSize: 'small',
            availabilityYear: '2026', availabilityMonths: '2', availabilityWeekdays: '2', availabilityDayPeriods: 'morning',
        };
        let expressRequest = request(app).post('/api/booking/submit');
        const form = new FormData();
        for (const [key, value] of Object.entries(fields)) {
            expressRequest = expressRequest.field(key, value);
            form.append(key, value);
        }
        expressRequest = expressRequest.attach('referenceImages', Buffer.from('image'), { filename: 'ref.jpg', contentType: 'image/jpeg' });
        form.append('referenceImages', new Blob(['image'], { type: 'image/jpeg' }), 'ref.jpg');
        const expressResponse = await expressRequest;
        const workerResponse = await handleApiRequest(new Request('https://example.test/api/booking/submit', {
            method: 'POST', body: form,
        }), env);
        expect(expressResponse.status).toBe(200);
        expect(workerResponse.status).toBe(200);
        expect(send).toHaveBeenCalledTimes(2);
        for (const message of messages) {
            expect(message.html).toContain('Períodos: manhã');
            expect(message.html).toContain('fevereiro');
            expect(message.to).toBe('recipient@example.com');
            expect(message.replyTo).toBe('jane@example.com');
        }
    });

    it('requires and forwards flash availability in both runtimes', async () => {
        jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance'] })
            .setSystemTime(new Date('2026-01-01T00:00:00Z'));
        setRuntimeEnv(env);
        const audit = jest.spyOn(AuditedEmailService.prototype, 'send');
        const send = jest.spyOn(emailService, 'send').mockResolvedValue();
        jest.spyOn(PrismaFlashRepository.prototype, 'findByIdAndCategoryName').mockResolvedValue({
            id: 'flash-1', name: 'Flash', description: null, imageUrls: ['flashes/1.jpg'],
            size: '6cm', price: 100, status: 'available', categoryId: 'flash',
            createdAt: new Date(), updatedAt: new Date(),
        });
        const payload = {
            name: 'Jane Doe', email: 'jane@example.com', phoneNumber: '+5511999999999',
            availabilityYear: 2026, availabilityMonths: [2], availabilityWeekdays: [2], availabilityDayPeriods: ['afternoon'],
        };
        const invalid = await request(app).post('/api/flashes/flash-1/request').send({
            name: payload.name, email: payload.email, phoneNumber: payload.phoneNumber,
        });
        expect(invalid.status).toBe(400);
        const expressResponse = await request(app).post('/api/flashes/flash-1/request').send(payload);
        const workerResponse = await handleApiRequest(new Request('https://example.test/api/flashes/flash-1/request', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ ...payload, email: 'other@example.com' }),
        }), env);
        expect(expressResponse.status).toBe(200);
        expect(workerResponse.status).toBe(200);
        expect(send).toHaveBeenCalledTimes(2);
        expect(audit).not.toHaveBeenCalled();
        for (const [email] of send.mock.calls) expect(email.html).toContain('Períodos: tarde');
    });

    it('returns 503 in both runtimes for missing email configuration and audits only the booking', async () => {
        jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance'] })
            .setSystemTime(new Date('2026-01-01T00:00:00Z'));
        const missingSenderEnv = { ...env, RESEND_FROM_EMAIL: '', BOOKING_RECIPIENT_EMAIL: '' };
        setRuntimeEnv(missingSenderEnv);
        const create = jest.spyOn(PrismaRequestAuditRepository.prototype, 'create').mockResolvedValue('audit-1');
        const update = jest.spyOn(PrismaRequestAuditRepository.prototype, 'update').mockResolvedValue();
        const send = jest.spyOn(emailService, 'send').mockResolvedValue();
        jest.spyOn(PrismaFlashRepository.prototype, 'findByIdAndCategoryName').mockResolvedValue({
            id: 'flash-1', name: 'Flash', description: null, imageUrls: ['flashes/1.jpg'],
            size: '6cm', price: 100, status: 'available', categoryId: 'flash',
            createdAt: new Date(), updatedAt: new Date(),
        });
        const payload = {
            name: 'Jane Doe', email: 'missing-sender@example.com', phoneNumber: '+5511999999999',
            availabilityYear: 2026, availabilityMonths: [2], availabilityWeekdays: [2], availabilityDayPeriods: ['afternoon'],
        };
        const flashExpress = await request(app).post('/api/flashes/flash-1/request').send(payload);
        const flashWorker = await handleApiRequest(new Request('https://example.test/api/flashes/flash-1/request', {
            method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
        }), missingSenderEnv);
        expect(flashExpress.status).toBe(503);
        expect(flashExpress.body.code).toBe(API_ERROR_CODES.EMAIL_UNAVAILABLE);
        expect(flashWorker.status).toBe(503);
        expect((await flashWorker.json() as { code: string }).code).toBe(API_ERROR_CODES.EMAIL_UNAVAILABLE);
        expect(create).not.toHaveBeenCalled();

        const fields = {
            name: payload.name, email: payload.email, placement: 'arm', approximateSize: 'small',
            availabilityYear: '2026', availabilityMonths: '2', availabilityWeekdays: '2', availabilityDayPeriods: 'morning',
        };
        let bookingRequest = request(app).post('/api/booking/submit');
        const form = new FormData();
        for (const [key, value] of Object.entries(fields)) {
            bookingRequest = bookingRequest.field(key, value);
            form.append(key, value);
        }
        bookingRequest = bookingRequest.attach('referenceImages', Buffer.from('image'), { filename: 'ref.jpg', contentType: 'image/jpeg' });
        form.append('referenceImages', new Blob(['image'], { type: 'image/jpeg' }), 'ref.jpg');
        const bookingExpress = await bookingRequest;
        const bookingWorker = await handleApiRequest(new Request('https://example.test/api/booking/submit', {
            method: 'POST', body: form,
        }), missingSenderEnv);
        expect(bookingExpress.status).toBe(503);
        expect(bookingExpress.body.code).toBe(API_ERROR_CODES.EMAIL_UNAVAILABLE);
        expect(bookingWorker.status).toBe(503);
        expect((await bookingWorker.json() as { code: string }).code).toBe(API_ERROR_CODES.EMAIL_UNAVAILABLE);
        expect(create).toHaveBeenCalledTimes(2);
        expect(update).toHaveBeenCalledTimes(2);
        expect(update).toHaveBeenCalledWith('audit-1', 'failed', expect.objectContaining({
            providerError: expect.objectContaining({ code: 'not_configured' }),
        }));
        expect(send).not.toHaveBeenCalled();
    });
});

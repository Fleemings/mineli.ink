jest.mock('../../config', () => ({
    config: {
        resend: {
            apiKey: 'resend-key',
            fromEmail: 'onboarding@resend.dev',
            bookingRecipient: 'artist@example.com',
        },
    },
}));

import { BookingService } from './booking.service';
import { EmailService } from '../email/email.service';

function fakeFile(overrides: Partial<Express.Multer.File> = {}): Express.Multer.File {
    return {
        fieldname: 'referenceImages',
        originalname: 'ref-1.jpg',
        encoding: '7bit',
        mimetype: 'image/jpeg',
        buffer: Buffer.from('fake-image-bytes'),
        size: 17,
        destination: '',
        filename: '',
        path: '',
        stream: undefined as never,
        ...overrides,
    };
}

describe('BookingService', () => {
    it('forwards submission via the injected mailer, attaching the uploaded files', async () => {
        const mailer: EmailService = { send: jest.fn().mockResolvedValue(undefined) };
        const service = new BookingService(mailer);

        await service.forwardSubmission(
            {
                name: 'Jane Doe',
                email: 'jane@example.com',
                placement: 'Forearm',
                approximateSize: '7-10',
                likedWorkReason: '',
                availabilityYear: 2026,
                availabilityMonths: [1],
                availabilityWeekdays: [2, 5],
                createdAt: new Date().toISOString(),
            },
            {
                referenceImages: [fakeFile({ originalname: 'ref-1.jpg' }), fakeFile({ originalname: 'ref-2.jpg' })],
                placementPhoto: fakeFile({ originalname: 'placement.jpg', fieldname: 'placementPhoto' }),
            },
        );

        expect(mailer.send).toHaveBeenCalledTimes(1);
        const [message] = (mailer.send as jest.Mock).mock.calls[0];
        expect(message.to).toBe('onboarding@resend.dev');
        expect(message.subject).toContain('Jane Doe');
        expect(message.html).toContain('Jane Doe');

        expect(message.attachments).toHaveLength(3);
        expect(message.attachments[0]).toEqual({
            filename: 'ref-1.jpg',
            content: Buffer.from('fake-image-bytes').toString('base64'),
            contentType: 'image/jpeg',
        });
        expect(message.attachments[2].filename).toBe('placement.jpg');
    });

    it('forwards a submission without a placement photo', async () => {
        const mailer: EmailService = { send: jest.fn().mockResolvedValue(undefined) };
        const service = new BookingService(mailer);

        await service.forwardSubmission(
            {
                name: 'Jane Doe',
                email: 'jane@example.com',
                placement: 'Forearm',
                approximateSize: '7-10',
                likedWorkReason: '',
                availabilityYear: 2026,
                availabilityMonths: [1],
                availabilityWeekdays: [2, 5],
                createdAt: new Date().toISOString(),
            },
            {
                referenceImages: [fakeFile()],
            },
        );

        const [message] = (mailer.send as jest.Mock).mock.calls[0];
        expect(message.attachments).toHaveLength(1);
    });

    it('throws when resend sender is not configured', async () => {
        jest.resetModules();
        jest.doMock('../../config', () => ({
            config: { resend: { apiKey: 'resend-key', fromEmail: '' } },
        }));
        const { BookingService: IsolatedBookingService } = require('./booking.service');
        const mailer: EmailService = { send: jest.fn() };
        const service = new IsolatedBookingService(mailer);

        await expect(
            service.forwardSubmission(
                {
                    name: 'Jane Doe',
                    email: 'jane@example.com',
                    placement: 'Forearm',
                    approximateSize: '7-10',
                    likedWorkReason: '',
                    availabilityYear: 2026,
                    availabilityMonths: [1],
                    availabilityWeekdays: [2, 5],
                    createdAt: new Date().toISOString(),
                },
                { referenceImages: [fakeFile()] },
            ),
        ).rejects.toThrow('Resend is not configured. Set RESEND_FROM_EMAIL.');
        expect(mailer.send).not.toHaveBeenCalled();
        jest.dontMock('../../config');
    });
});

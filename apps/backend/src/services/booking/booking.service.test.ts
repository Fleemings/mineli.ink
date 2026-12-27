jest.mock('../../config', () => ({
    config: {
        resend: {
            apiKey: 'resend-key',
            fromEmail: 'hello@dev.minelisilva.com',
        },
        booking: { recipientEmail: 'artist@example.com' },
    },
}));

import { BookingService } from './booking.service';
import { EmailService } from '../email/email.service';
import { AuditedEmailService } from '../email/audited-email.service';
import { config } from '../../config';

const auditRepository = {
    create: jest.fn().mockResolvedValue('audit-1'),
    update: jest.fn().mockResolvedValue(undefined),
    deleteBefore: jest.fn().mockResolvedValue(0),
};
const audit = new AuditedEmailService(auditRepository);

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
        const service = new BookingService(mailer, audit);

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
                availabilityDayPeriods: ['morning'],
                createdAt: new Date().toISOString(),
            },
            {
                referenceImages: [fakeFile({ originalname: 'ref-1.jpg' }), fakeFile({ originalname: 'ref-2.jpg' })],
                placementPhoto: fakeFile({ originalname: 'placement.jpg', fieldname: 'placementPhoto' }),
            },
        );

        expect(mailer.send).toHaveBeenCalledTimes(1);
        const [message] = (mailer.send as jest.Mock).mock.calls[0];
        expect(message.to).toBe('artist@example.com');
        expect(message.replyTo).toBe('jane@example.com');
        expect(message.subject).toContain('Jane Doe');
        expect(message.html).toContain('Jane Doe');
        expect(message.html).toContain('Períodos: manhã');
        const [type, snapshot] = auditRepository.create.mock.calls.at(-1)!;
        expect(type).toBe('booking');
        expect(snapshot.attachments).toEqual([
            { name: 'ref-1.jpg', type: 'image/jpeg', size: 16, role: 'reference' },
            { name: 'ref-2.jpg', type: 'image/jpeg', size: 16, role: 'reference' },
            { name: 'placement.jpg', type: 'image/jpeg', size: 16, role: 'placement' },
        ]);
        expect(JSON.stringify(snapshot)).not.toContain(Buffer.from('fake-image-bytes').toString('base64'));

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
        const service = new BookingService(mailer, audit);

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
                availabilityDayPeriods: ['morning'],
                createdAt: new Date().toISOString(),
            },
            {
                referenceImages: [fakeFile()],
            },
        );

        const [message] = (mailer.send as jest.Mock).mock.calls[0];
        expect(message.attachments).toHaveLength(1);
    });

    it('does not send if the initial audit cannot be saved', async () => {
        const mailer: EmailService = { send: jest.fn() };
        const failedAudit = new AuditedEmailService({
            create: jest.fn().mockRejectedValue(new Error('database unavailable')),
            update: jest.fn(),
            deleteBefore: jest.fn(),
        });
        const service = new BookingService(mailer, failedAudit);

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
                    availabilityDayPeriods: ['morning'],
                    createdAt: new Date().toISOString(),
                },
                { referenceImages: [fakeFile()] },
            ),
        ).rejects.toThrow('Email service is unavailable.');
        expect(mailer.send).not.toHaveBeenCalled();
    });

    it.each([
        { recipient: undefined, code: 'not_configured' },
        { recipient: 'invalid address', code: 'invalid_recipient' },
    ])('records a failed audit and refuses an invalid recipient: $code', async ({ recipient, code }) => {
        jest.replaceProperty(config.booking, 'recipientEmail', recipient);
        const mailer: EmailService = { send: jest.fn() };
        try {
            await expect(new BookingService(mailer, audit).forwardSubmission({
                name: 'Jane Doe', email: 'jane@example.com', placement: 'arm', approximateSize: 'small',
                likedWorkReason: '', availabilityYear: 2026, availabilityMonths: [2],
                availabilityWeekdays: [2], availabilityDayPeriods: ['morning'], createdAt: new Date().toISOString(),
            }, { referenceImages: [fakeFile()] })).rejects.toMatchObject({ statusCode: 503, code: 'EMAIL_UNAVAILABLE' });
            expect(mailer.send).not.toHaveBeenCalled();
            expect(auditRepository.update).toHaveBeenLastCalledWith('audit-1', 'failed', expect.objectContaining({
                providerError: expect.objectContaining({ code }),
            }));
        } finally {
            jest.restoreAllMocks();
        }
    });
});

import { AuditedEmailService } from './audited-email.service';
import { EmailProviderError, EmailService } from './email.service';
import { RequestAuditRepository } from '../../repositories/request-audit.repository';
import { logger } from '../../utils/logger';

describe('AuditedEmailService', () => {
    let repository: jest.Mocked<RequestAuditRepository>;
    let mailer: jest.Mocked<EmailService>;
    const snapshot = { version: 1, request: { name: 'Jane' } };
    const email = { to: 'studio@example.com', subject: 'Request', html: 'Hello' };

    beforeEach(() => {
        jest.spyOn(logger, 'error').mockImplementation(() => undefined);
        repository = {
            create: jest.fn().mockResolvedValue('audit-1'),
            update: jest.fn().mockResolvedValue(undefined),
            deleteBefore: jest.fn().mockResolvedValue(0),
        };
        mailer = { send: jest.fn().mockResolvedValue(undefined) };
    });

    afterEach(() => jest.restoreAllMocks());

    it('saves pending before sending and marks acceptance as sent', async () => {
        await new AuditedEmailService(repository).send('booking', snapshot, () => email, mailer);
        expect(repository.create).toHaveBeenCalledWith('booking', snapshot);
        expect(repository.create.mock.invocationCallOrder[0]).toBeLessThan(mailer.send.mock.invocationCallOrder[0]);
        expect(repository.update).toHaveBeenCalledWith('audit-1', 'sent', snapshot);
    });

    it('does not send if initial storage fails', async () => {
        repository.create.mockRejectedValue(new Error('database secret'));
        await expect(new AuditedEmailService(repository).send('booking', snapshot, () => email, mailer))
            .rejects.toMatchObject({ statusCode: 503 });
        expect(mailer.send).not.toHaveBeenCalled();
    });

    it('records safe provider failure and returns a generic error', async () => {
        mailer.send.mockRejectedValue(new EmailProviderError(429, 'rate_limit_exceeded', 'Email provider rejected the request.'));
        await expect(new AuditedEmailService(repository).send('booking', snapshot, () => email, mailer))
            .rejects.toMatchObject({ statusCode: 503, message: 'Email service is unavailable.' });
        expect(repository.update).toHaveBeenCalledWith('audit-1', 'failed', {
            ...snapshot,
            providerError: { status: 429, code: 'rate_limit_exceeded', message: 'Email provider rejected the request.' },
        });
        expect(logger.error).toHaveBeenCalledWith('Failed to send request email', {
            type: 'booking', auditId: 'audit-1', code: 'rate_limit_exceeded', status: 429,
        });
    });

    it('does not expose unexpected transport errors', async () => {
        mailer.send.mockRejectedValue(new Error('secret customer@example.com'));
        await expect(new AuditedEmailService(repository).send('booking', snapshot, () => email, mailer)).rejects.toThrow();
        expect(JSON.stringify(repository.update.mock.calls)).not.toContain('secret');
        expect(JSON.stringify(jest.mocked(logger.error).mock.calls)).not.toContain('secret');
    });

    it('returns success if storage fails after provider acceptance', async () => {
        repository.update.mockRejectedValue(new Error('database secret'));
        await expect(new AuditedEmailService(repository).send('booking', snapshot, () => email, mailer)).resolves.toBeUndefined();
        expect(mailer.send).toHaveBeenCalledTimes(1);
    });

    it('returns a generic failure when the failed state cannot be saved', async () => {
        mailer.send.mockRejectedValue(new Error('timeout'));
        repository.update.mockRejectedValue(new Error('database secret'));
        await expect(new AuditedEmailService(repository).send('booking', snapshot, () => email, mailer))
            .rejects.toMatchObject({ statusCode: 503 });
        expect(repository.update).toHaveBeenCalledWith('audit-1', 'failed', expect.anything());
    });
});

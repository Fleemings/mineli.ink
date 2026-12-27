import { API_ERROR_CODES } from '@mineli-ink/shared';
import { AppError, HTTP_STATUS } from '../../contracts';
import { AuditMessage, PrismaRequestAuditRepository, RequestAuditRepository } from '../../repositories/request-audit.repository';
import { logger } from '../../utils/logger';
import { EmailMessage, EmailProviderError, EmailService } from './email.service';

export class AuditedEmailService {
    constructor(private readonly repository: RequestAuditRepository = new PrismaRequestAuditRepository()) {}

    async send(type: 'booking', message: AuditMessage, createEmail: () => EmailMessage, mailer: EmailService): Promise<void> {
        let id: string;
        try {
            id = await this.repository.create(type, message);
        } catch {
            logger.error('Failed to create request audit', { type });
            throw this.unavailable();
        }

        try {
            await mailer.send(createEmail());
        } catch (error) {
            const providerError = error instanceof EmailProviderError
                ? { status: error.status, code: error.code, message: error.message }
                : { status: null, code: 'transport_error', message: 'Email transport failed or timed out.' };
            logger.error('Failed to send request email', { type, auditId: id, code: providerError.code, status: providerError.status });
            try {
                await this.repository.update(id, 'failed', { ...message, providerError });
            } catch {
                logger.error('Failed to record request email failure', { auditId: id, code: providerError.code, status: providerError.status });
            }
            throw this.unavailable();
        }

        try {
            await this.repository.update(id, 'sent', message);
        } catch {
            logger.error('Failed to record accepted request email', { auditId: id });
        }
    }

    private unavailable(): AppError {
        return new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, 'Email service is unavailable.', API_ERROR_CODES.EMAIL_UNAVAILABLE);
    }
}

import { config } from '../../config';
import { logger } from '../../utils/logger';

export interface EmailAttachment {
    filename: string;
    /** Base64-encoded file content. */
    content: string;
    contentType?: string;
}

export interface EmailMessage {
    to: string;
    subject: string;
    html: string;
    attachments?: EmailAttachment[];
    /** Set when replies should go to someone other than the fixed "from" sender. */
    replyTo?: string;
}

/**
 * Decoupled email-sending abstraction. Services depend on this interface (never on a
 * concrete provider) so the transport can be swapped or mocked in tests without
 * touching call sites.
 */
export interface EmailService {
    send(message: EmailMessage): Promise<void>;
}

export class EmailProviderError extends Error {
    constructor(readonly status: number | null, readonly code: string, message: string) {
        super(message);
    }
}

/**
 * Resend-backed implementation. API key/from-address default to the app config but can
 * be overridden per-instance (useful for tests or multi-tenant setups).
 */
export class ResendEmailService implements EmailService {
    constructor(
        private readonly apiKey?: string,
        private readonly fromEmail?: string,
    ) {}

    async send(message: EmailMessage): Promise<void> {
        const apiKey = this.apiKey ?? config.resend.apiKey;
        const from = (this.fromEmail ?? config.resend.fromEmail)?.trim();
        if (!apiKey || !from) {
            throw new EmailProviderError(null, 'not_configured', 'Email provider is not configured.');
        }

        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                Authorization: 'Bearer ' + apiKey,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                from,
                to: message.to,
                subject: message.subject,
                html: message.html,
                ...(message.replyTo ? { reply_to: message.replyTo } : {}),
                ...(message.attachments?.length
                    ? {
                          attachments: message.attachments.map((attachment) => ({
                              filename: attachment.filename,
                              content: attachment.content,
                              ...(attachment.contentType ? { content_type: attachment.contentType } : {}),
                          })),
                      }
                    : {}),
            }),
        });

        if (!response.ok) {
            const safeMessages: Record<string, string> = {
                validation_error: 'Email provider rejected the request data.',
                missing_required_field: 'Email provider reported a missing required field.',
                invalid_access: 'Email provider denied access.',
                invalid_api_key: 'Email provider rejected the API key.',
                invalid_from_address: 'Email provider rejected the sender address.',
                invalid_parameter: 'Email provider rejected a parameter.',
                invalid_region: 'Email provider rejected the region.',
                rate_limit_exceeded: 'Email provider rate limit exceeded.',
                daily_quota_exceeded: 'Email provider daily quota exceeded.',
                monthly_quota_exceeded: 'Email provider monthly quota exceeded.',
                application_error: 'Email provider reported an internal error.',
            };
            let code = 'provider_rejected';
            try {
                const body: unknown = await response.json();
                if (typeof body === 'object' && body !== null && 'name' in body &&
                    typeof body.name === 'string' && Object.hasOwn(safeMessages, body.name)) {
                    code = body.name;
                }
            } catch {
                logger.warn('Failed to parse email provider error response', { status: response.status });
            }
            throw new EmailProviderError(response.status, code, safeMessages[code] ?? 'Email provider rejected the request.');
        }
    }
}

export const emailService: EmailService = new ResendEmailService();

import { config } from '../../config';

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

/**
 * Resend-backed implementation. API key/from-address default to the app config but can
 * be overridden per-instance (useful for tests or multi-tenant setups).
 */
export class ResendEmailService implements EmailService {
    constructor(
        private readonly apiKey: string | undefined = config.resend.apiKey,
        private readonly fromEmail: string = config.resend.fromEmail,
    ) {}

    async send(message: EmailMessage): Promise<void> {
        if (!this.apiKey) {
            throw new Error('Resend is not configured. Set RESEND_API_KEY.');
        }

        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                Authorization: 'Bearer ' + this.apiKey,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                from: this.fromEmail,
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
            const detail = await response.text();
            throw new Error(`Resend request failed (${response.status}): ${detail}`);
        }
    }
}

export const emailService: EmailService = new ResendEmailService();

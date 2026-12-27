import { config } from '../../config';
import { BookingSubmitRequest } from '../../contracts';
import { EmailAttachment, EmailProviderError, EmailService, emailService } from '../email/email.service';
import { buildEmailBody, buildEmailFieldGroup, buildEmailNote, buildEmailSection } from '../../utils/email-template.util';
import { AuditedEmailService } from '../email/audited-email.service';
import { formatAvailability } from '../email/availability-email.util';
import { z } from 'zod';

export interface UploadedFile {
    originalname: string;
    buffer: Buffer;
    mimetype: string;
}

export interface BookingSubmissionFiles {
    referenceImages: UploadedFile[];
    placementPhoto?: UploadedFile;
}

export class BookingService {
    constructor(
        private readonly mailer: EmailService = emailService,
        private readonly audit: AuditedEmailService = new AuditedEmailService(),
    ) {}

    /**
     * Forwards a booking request by email, attaching the uploaded reference images
     * and (optional) placement photo as real file attachments — the backend only
     * ever receives/forwards the raw bytes, it never persists them.
     */
    async forwardSubmission(payload: BookingSubmitRequest, files: BookingSubmissionFiles): Promise<void> {
        const recipient = config.booking.recipientEmail;
        const email = {
            subject: `Novo pedido de orçamento: ${payload.name}`,
            html: this.buildEmailHtml(payload, files),
            replyTo: payload.email,
        };
        const metadata = (file: UploadedFile, role: string) => ({
            name: file.originalname, type: file.mimetype, size: file.buffer.length, role,
        });
        await this.audit.send('booking', {
            version: 1, request: payload,
            email: { to: recipient ?? null, subject: email.subject, html: email.html, replyTo: email.replyTo },
            attachments: [
                ...files.referenceImages.map((file) => metadata(file, 'reference')),
                ...(files.placementPhoto ? [metadata(files.placementPhoto, 'placement')] : []),
            ],
        }, () => {
            if (!recipient) {
                throw new EmailProviderError(null, 'not_configured', 'Booking recipient is not configured.');
            }
            if (!z.email().safeParse(recipient).success) {
                throw new EmailProviderError(null, 'invalid_recipient', 'Booking recipient is invalid.');
            }
            return { ...email, to: recipient, attachments: this.buildAttachments(files) };
        }, this.mailer);
    }

    private buildAttachments(files: BookingSubmissionFiles): EmailAttachment[] {
        const attachments = files.referenceImages.map((file) => this.toAttachment(file));
        if (files.placementPhoto) {
            attachments.push(this.toAttachment(files.placementPhoto));
        }
        return attachments;
    }

    private toAttachment(file: UploadedFile): EmailAttachment {
        return {
            filename: file.originalname,
            content: file.buffer.toString('base64'),
            contentType: file.mimetype,
        };
    }

    private buildEmailHtml(payload: BookingSubmitRequest, files: BookingSubmissionFiles): string {
        const referenceImagesSummary =
            files.referenceImages.length === 1
                ? '1 imagem de referência anexada a este email.'
                : `${files.referenceImages.length} imagens de referência anexadas a este email.`;

        return buildEmailBody('Olá,', 'Você acabou de receber um novo pedido de orçamento através do site.', [
            buildEmailFieldGroup([
                { label: 'Nome', value: payload.name },
                { label: 'Email', value: payload.email },
                { label: 'Local da tatuagem', value: payload.placement },
                { label: 'Tamanho aproximado', value: payload.approximateSize },
                {
                    label: 'Disponibilidade',
                    value: formatAvailability(payload),
                },
            ]),
            buildEmailSection('O que o cliente mais gostou', payload.likedWorkReason || '-'),
            buildEmailSection('Imagens de referência', referenceImagesSummary),
            buildEmailSection(
                'Foto do local da tatuagem',
                files.placementPhoto ? `${files.placementPhoto.originalname} (anexada)` : '-',
            ),
            buildEmailNote('As imagens enviadas pelo cliente encontram-se anexadas a este email.'),
        ]);
    }
}

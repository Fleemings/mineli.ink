import { config } from '../../config';
import { BookingSubmitRequest } from '../../contracts';
import { EmailAttachment, EmailService, emailService } from '../email/email.service';
import { buildEmailBody, buildEmailFieldGroup, buildEmailNote, buildEmailSection } from '../../utils/email-template.util';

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
    constructor(private readonly mailer: EmailService = emailService) {}

    /**
     * Forwards a booking request by email, attaching the uploaded reference images
     * and (optional) placement photo as real file attachments — the backend only
     * ever receives/forwards the raw bytes, it never persists them.
     */
    async forwardSubmission(payload: BookingSubmitRequest, files: BookingSubmissionFiles): Promise<void> {
        if (!config.resend.fromEmail) {
            throw new Error('Resend is not configured. Set RESEND_FROM_EMAIL.');
        }

        await this.mailer.send({
            to: config.resend.fromEmail,
            subject: `Novo pedido de orçamento: ${payload.name}`,
            html: this.buildEmailHtml(payload, files),
            attachments: this.buildAttachments(files),
            replyTo: payload.email,
        });
    }

    private buildAttachments(files: BookingSubmissionFiles): EmailAttachment[] {
        const attachments = files.referenceImages.map((file) => this.toAttachment(file));
        if (files.placementPhoto) {
            attachments.push(this.toAttachment(files.placementPhoto));
        }
        return attachments;
    }

    private toAttachment(file: Express.Multer.File): EmailAttachment {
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
                    value: formatAvailability(
                        payload.availabilityYear,
                        payload.availabilityMonths,
                        payload.availabilityWeekdays,
                    ),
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

function formatAvailability(
    year: number,
    months: readonly number[],
    weekdays: readonly number[],
): string {
    const monthFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'long' });
    const weekdayLabelByNumber: Record<number, string> = {
        2: 'terça-feira',
        3: 'quarta-feira',
        5: 'sexta-feira',
        6: 'sábado',
    };

    const monthLabels = months
        .map((month) => monthFormatter.format(new Date(year, month - 1, 1)))
        .join(', ');
    const weekdayLabels = weekdays
        .map((weekday) => weekdayLabelByNumber[weekday] ?? String(weekday))
        .join(', ');

    return `Ano ${year} | Meses: ${monthLabels} | Dias: ${weekdayLabels}`;
}

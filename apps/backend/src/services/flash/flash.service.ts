import { ERROR_MESSAGES } from '../../constants';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import {
    AppError,
    ConflictError,
    Flash,
    FlashRequestPayload,
    FlashSubCategory,
    HTTP_STATUS,
    NotFoundError,
} from '../../contracts';
import { config } from '../../config';
import { getPrismaClient } from '../../database/prisma';
import { IFlashRepository, PrismaFlashRepository } from '../../repositories/flash.repository';
import { EmailProviderError, EmailService, emailService } from '../email/email.service';
import { buildEmailBody, buildEmailFieldGroup, buildEmailSection } from '../../utils/email-template.util';
import { Product } from '@prisma/client';
import { z } from 'zod';
import { formatAvailability } from '../email/availability-email.util';
import { logger } from '../../utils/logger';

const DUPLICATE_WINDOW_MS = 10_000;
const imageUrlsSchema = z.array(z.string().min(1)).min(1);

export class FlashService {
    private readonly recentRequests = new Map<string, number>();
    private readonly FLASH_CATEGORY_NAME = 'FLASH';

    constructor(
        private readonly flashRepository: IFlashRepository = new PrismaFlashRepository(),
        private readonly mailer: EmailService = emailService,
    ) {}

    async list(subCategory?: FlashSubCategory): Promise<readonly Flash[]> {
        const prisma = getPrismaClient();
        const flashes = await this.flashRepository.listByCategoryName(prisma, this.FLASH_CATEGORY_NAME, subCategory);
        return flashes.map((item) => {
            const parsed = imageUrlsSchema.safeParse(item.imageUrls);
            if (!parsed.success) {
                throw new Error(`Invalid image paths for product ${item.id}: ${parsed.error.message}`);
            }
            const imageUrls = parsed.data.map((rawPath) => this.toImageKey(rawPath, item.id));
            return {
                id: item.id,
                name: item.name,
                description: item.description,
                imageUrls,
                size: item.size,
                price: item.price,
                status: item.status,
            };
        });
    }

    async listSubCategories(): Promise<readonly FlashSubCategory[]> {
        const prisma = getPrismaClient();
        const subCategories = await this.flashRepository.listSubCategoryNamesByCategoryName(prisma, this.FLASH_CATEGORY_NAME);
        return subCategories.map((subCategory) => subCategory.trim()).filter((subCategory) => subCategory.length > 0);
    }

    private toImageKey(rawPath: string, productId: string): string {
        const path = rawPath.trim();
        if (!path) {
            throw new Error(`Invalid image paths for product ${productId}: empty value.`);
        }

        if (path.includes('\\') || path.split('/').some((segment) => segment === '..' || segment === '.')) {
            throw new Error(`Invalid image paths for product ${productId}: traversal is not allowed.`);
        }

        if (/^[^/]+\/[^/].*$/.test(path)) {
            return path;
        }

        throw new Error(`Invalid image paths for product ${productId}: expected <category>/<filename>.`);
    }

    async requestFlash(flashId: string, payload: FlashRequestPayload): Promise<void> {
        const flash = await this.findById(flashId);
        if (!flash) {
            throw new NotFoundError(ERROR_MESSAGES.FLASH_NOT_FOUND, API_ERROR_CODES.FLASH_NOT_FOUND);
        }

        if (flash.status !== 'available') {
            throw new ConflictError(ERROR_MESSAGES.FLASH_UNAVAILABLE, API_ERROR_CODES.FLASH_UNAVAILABLE);
        }

        const dedupeKey = `${flashId}:${payload.email}`;
        if (this.isDuplicateRequest(dedupeKey)) {
            throw new ConflictError(ERROR_MESSAGES.FLASH_REQUEST_DUPLICATE, API_ERROR_CODES.FLASH_REQUEST_DUPLICATE);
        }
        this.recentRequests.set(dedupeKey, Date.now());

        try {
            const recipient = config.resend.fromEmail?.trim();
            if (!recipient) {
                throw new EmailProviderError(null, 'not_configured', 'Email provider is not configured.');
            }
            await this.mailer.send({
                to: recipient,
                subject: `Novo flash reservado: ${flash.name}`,
                html: this.buildEmailHtml(flash, payload),
                replyTo: payload.email,
            });
        } catch (error) {
            // Allow a genuine retry after a delivery failure instead of silently
            // blocking the customer for the rest of the dedupe window.
            this.recentRequests.delete(dedupeKey);
            logger.error('Failed to send flash request email', error instanceof EmailProviderError
                ? { code: error.code, status: error.status }
                : { code: 'transport_error' });
            throw new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, 'Email service is unavailable.', API_ERROR_CODES.EMAIL_UNAVAILABLE);
        }
    }

    private isDuplicateRequest(key: string): boolean {
        const lastRequestedAt = this.recentRequests.get(key);
        if (lastRequestedAt === undefined) {
            return false;
        }
        return Date.now() - lastRequestedAt < DUPLICATE_WINDOW_MS;
    }

    private findById(flashId: string): Promise<Product | null> {
        return this.flashRepository.findByIdAndCategoryName(getPrismaClient(), flashId, this.FLASH_CATEGORY_NAME);
    }

    private buildEmailHtml(flash: Product, payload: FlashRequestPayload): string {
        return buildEmailBody('Olá,', `Você recebeu um novo interesse no flash "${flash.name}" através do site.`, [
            buildEmailFieldGroup([
                { label: 'Flash', value: `${flash.name}` },
                { label: 'Tamanho', value: flash.size },
                { label: 'Preço', value: String(flash.price) },
                { label: 'Nome do cliente', value: payload.name },
                { label: 'Email', value: payload.email },
                { label: 'Telefone', value: payload.phoneNumber },
                { label: 'Disponibilidade', value: formatAvailability(payload) },
            ]),
            buildEmailSection('Descrição', payload.description || '-'),
        ]);
    }
}

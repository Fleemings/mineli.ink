import { ERROR_MESSAGES } from '../../constants';
import {
    AppError,
    ConflictError,
    Flash,
    FlashRequestPayload,
    FlashTheme,
    HTTP_STATUS,
    NotFoundError,
} from '../../contracts';
import { config } from '../../config';
import { getPrismaClient } from '../../database/prisma';
import { IFlashRepository, PrismaFlashRepository } from '../../repositories/flash.repository';
import { EmailService, emailService } from '../email/email.service';
import { buildEmailBody, buildEmailFieldGroup, buildEmailSection } from '../../utils/email-template.util';
import { Product } from '@prisma/client';
import { ProductCategoryEnum } from '../../enums/ProductCategoryEnum';
import { z } from 'zod';

const DUPLICATE_WINDOW_MS = 10_000;
const imageUrlsSchema = z.array(z.string().min(1)).min(1);

export class FlashService {
    private readonly recentRequests = new Map<string, number>();

    constructor(
        private readonly flashRepository: IFlashRepository = new PrismaFlashRepository(),
        private readonly mailer: EmailService = emailService,
    ) {}

    async list(theme?: FlashTheme): Promise<readonly Flash[]> {
        const prisma = getPrismaClient();
        const flashes = await this.flashRepository.listByCategory(prisma, ProductCategoryEnum.FLASH, theme);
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

    private toImageKey(rawPath: string, productId: string): string {
        const path = rawPath.trim();
        if (!path) {
            throw new Error(`Invalid image paths for product ${productId}: empty value.`);
        }

        if (path.includes('\\') || path.split('/').some((segment) => segment === '..' || segment === '.')) {
            throw new Error(`Invalid image paths for product ${productId}: traversal is not allowed.`);
        }

        if (path.startsWith('flashes/')) {
            return path;
        }

        throw new Error(`Invalid image paths for product ${productId}: expected flashes/<filename>.`);
    }

    async requestFlash(flashId: string, payload: FlashRequestPayload): Promise<void> {
        const flash = await this.findById(flashId);
        if (!flash) {
            throw new NotFoundError(ERROR_MESSAGES.FLASH_NOT_FOUND);
        }

        if (flash.status !== 'available') {
            throw new ConflictError(ERROR_MESSAGES.FLASH_UNAVAILABLE);
        }

        const dedupeKey = `${flashId}:${payload.email}`;
        if (this.isDuplicateRequest(dedupeKey)) {
            throw new ConflictError(ERROR_MESSAGES.FLASH_REQUEST_DUPLICATE);
        }
        this.recentRequests.set(dedupeKey, Date.now());

        if (!config.resend.fromEmail) {
            this.recentRequests.delete(dedupeKey);
            throw new Error('Resend is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL.');
        }

        try {
            await this.mailer.send({
                to: config.resend.fromEmail,
                subject: `Novo flash reservado: ${flash.name}`,
                html: this.buildEmailHtml(flash, payload),
                replyTo: payload.email,
            });
        } catch {
            // Allow a genuine retry after a delivery failure instead of silently
            // blocking the customer for the rest of the dedupe window.
            this.recentRequests.delete(dedupeKey);
            throw new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, 'Email service is unavailable.');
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
        return this.flashRepository.findByIdAndCategory(getPrismaClient(), flashId, ProductCategoryEnum.FLASH);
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
            ]),
            buildEmailSection('Descrição', payload.description || '-'),
        ]);
    }
}

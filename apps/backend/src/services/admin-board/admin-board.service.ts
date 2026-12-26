import { getPrismaClient } from '../../database/prisma';
import { Prisma } from '@prisma/client';
import {
    AppError,
    categoryListSchema,
    createCategorySchema,
    createSubCategorySchema,
    HTTP_STATUS,
    type UpsertProductAdminPayload,
} from '../../contracts';
import { config } from '../../config';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import { randomUUID } from 'node:crypto';

type UploadedProductImageInput = {
    category: string;
    fileName: string;
    contentType: string;
    bytes: Uint8Array;
};

function normalizeFolderSegment(value: string): string {
    return value
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/--+/g, '-')
        .replace(/^-+|-+$/g, '') || 'item';
}

function sanitizeFileName(name: string): string {
    const raw = name.trim().replace(/\\/g, '/').split('/').pop() ?? '';
    const normalized = normalizeFolderSegment(raw.replace(/\.[^.]+$/, ''));
    const extension = raw.includes('.') ? raw.slice(raw.lastIndexOf('.') + 1).toLowerCase() : 'bin';
    const safeExtension = extension.replace(/[^a-z0-9]+/g, '') || 'bin';
    return `${normalized}.${safeExtension}`;
}

export class AdminBoardService {
    async listProducts() {
        const rows = await getPrismaClient().product.findMany({
            include: {
                category: {
                    select: { id: true, name: true },
                },
                productSubCategories: {
                    include: { subCategory: { select: { name: true } } },
                },
            },
            orderBy: { updatedAt: 'desc' },
        });

        return rows.map((row) => ({
            id: row.id,
            name: row.name,
            description: row.description,
            imageUrls: this.parseImageUrls(row.imageUrls, row.id),
            size: row.size,
            price: row.price,
            status: row.status,
            category: row.category,
            subCategoryNames: row.productSubCategories.map((item) => item.subCategory.name).sort((a, b) => a.localeCompare(b)),
            createdAt: row.createdAt.toISOString(),
            updatedAt: row.updatedAt.toISOString(),
        }));
    }

    async listCategories() {
        const rows = await getPrismaClient().category.findMany({
            orderBy: { name: 'asc' },
            select: { id: true, name: true },
        });
        return categoryListSchema.parse(rows);
    }

    async listSubCategories() {
        const rows = await getPrismaClient().subCategory.findMany({
            orderBy: { name: 'asc' },
            select: { name: true },
        });
        return rows.map((row) => row.name);
    }

    async createCategory(input: unknown) {
        const payload = createCategorySchema.parse(input);
        const created = await getPrismaClient().category.create({
            data: { name: payload.name },
            select: { id: true, name: true },
        });
        return created;
    }

    async createSubCategory(input: unknown) {
        const payload = createSubCategorySchema.parse(input);
        const created = await getPrismaClient().subCategory.upsert({
            where: { name: payload.name },
            update: { name: payload.name },
            create: { name: payload.name },
            select: { id: true, name: true },
        });
        return { id: created.id, name: created.name };
    }

    async createProduct(payload: UpsertProductAdminPayload): Promise<void> {
        const prisma = getPrismaClient();
        await prisma.$transaction(async (tx) => {
            const product = await tx.product.create({
                data: {
                    name: payload.name,
                    description: payload.description ?? null,
                    imageUrls: payload.imageUrls,
                    size: payload.size,
                    price: payload.price,
                    status: payload.status,
                    categoryId: payload.categoryId,
                },
                select: { id: true },
            });

            await this.syncSubCategoriesForProduct(tx, product.id, payload.subCategoryNames);
        });
    }

    async updateProduct(productId: string, payload: UpsertProductAdminPayload): Promise<void> {
        const prisma = getPrismaClient();
        await prisma.$transaction(async (tx) => {
            await tx.product.update({
                where: { id: productId },
                data: {
                    name: payload.name,
                    description: payload.description ?? null,
                    imageUrls: payload.imageUrls,
                    size: payload.size,
                    price: payload.price,
                    status: payload.status,
                    categoryId: payload.categoryId,
                },
            });

            await this.syncSubCategoriesForProduct(tx, productId, payload.subCategoryNames);
        });
    }

    async deleteProduct(productId: string): Promise<void> {
        await getPrismaClient().product.delete({
            where: { id: productId },
        });
    }

    async uploadProductImage(input: UploadedProductImageInput): Promise<{ key: string }> {
        const originUrl = config.r2.r2OriginUrl;
        if (!originUrl) {
            throw new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, 'Upload service is unavailable.', API_ERROR_CODES.UPLOAD_UNAVAILABLE);
        }

        const key = `${normalizeFolderSegment(input.category)}/${randomUUID()}-${sanitizeFileName(input.fileName)}`;
        const destination = `${originUrl}/${key.split('/').map((segment) => encodeURIComponent(segment)).join('/')}`;
        const response = await fetch(destination, {
            method: 'PUT',
            headers: {
                'content-type': input.contentType || 'application/octet-stream',
            },
            body: Buffer.from(input.bytes),
        });

        if (!response.ok) {
            throw new AppError(HTTP_STATUS.SERVICE_UNAVAILABLE, 'Upload service is unavailable.', API_ERROR_CODES.UPLOAD_UNAVAILABLE);
        }

        return { key };
    }

    private parseImageUrls(value: unknown, productId: string): string[] {
        if (!Array.isArray(value) || value.length === 0 || value.some((entry) => typeof entry !== 'string' || entry.trim().length === 0)) {
            throw new Error(`Invalid image paths for product ${productId}`);
        }

        return value.map((entry) => entry.trim());
    }

    private async syncSubCategoriesForProduct(
        tx: Prisma.TransactionClient,
        productId: string,
        subCategoryNames: readonly string[],
    ): Promise<void> {
        const uniqueSubCategoryNames = [...new Set(subCategoryNames.map((name) => name.trim()).filter((name) => name.length > 0))];
        await tx.productSubCategory.deleteMany({ where: { productId } });

        for (const name of uniqueSubCategoryNames) {
            const subCategory = await tx.subCategory.upsert({
                where: { name },
                update: { name },
                create: { name },
                select: { id: true },
            });

            await tx.productSubCategory.create({
                data: {
                    productId,
                    subCategoryId: subCategory.id,
                },
            });
        }
    }
}

import { z } from 'zod';
import { productStatusSchema } from './product.contract';

export const PRODUCT_IMAGE_MAX_SIZE_BYTES = 10 * 1024 * 1024;

export const categorySchema = z.object({
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120),
});

export const categoryListSchema = z.array(categorySchema);

export const createCategorySchema = z.object({
    name: z.string().trim().min(1).max(120),
});

export const createSubCategorySchema = z.object({
    name: z.string().trim().min(1).max(120),
});

export const productAdminSchema = z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    description: z.string().nullable().optional(),
    imageUrls: z.array(z.string().trim().min(1)).min(1),
    size: z.string().min(1),
    price: z.number().positive(),
    status: productStatusSchema,
    category: categorySchema,
    subCategoryNames: z.array(z.string().trim().min(1)),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
});

export const productAdminListSchema = z.array(productAdminSchema);

export const upsertProductAdminSchema = z.object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(1000).optional().nullable(),
    imageUrls: z.array(z.string().trim().min(1)).min(1),
    size: z.string().trim().min(1).max(120),
    price: z.number().positive(),
    status: productStatusSchema,
    categoryId: z.string().min(1),
    subCategoryNames: z.array(z.string().trim().min(1)).default([]),
}).strict();

export const uploadProductImageSchema = z.object({
    category: z.string().trim().min(1).max(120),
    fileName: z.string().trim().min(1).max(255),
    contentType: z.string().trim().min(1).max(255),
});

export const uploadedProductImageSchema = z.object({
    key: z.string().min(1),
});

export type UpsertProductAdminPayload = z.infer<typeof upsertProductAdminSchema>;

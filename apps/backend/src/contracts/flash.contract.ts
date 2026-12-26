import { z } from 'zod';
import { ERROR_MESSAGES } from '../constants';
import { phoneNumberSchema } from './auth.contract';
import { productStatusSchema } from './product.contract';
import { jsonAvailabilityFields, validateAvailability } from './availability.contract';

export const flashStatusSchema = productStatusSchema;
export const flashSubCategorySchema = z.string().trim().min(1);

export const flashSchema = z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    description: z.string().nullable().optional(),
    imageUrls: z.array(z.string().trim().min(1).refine((value) => /^[^/]+\/[^/].*$/.test(value))).min(1),
    size: z.string().min(1),
    price: z.number().positive(),
    status: flashStatusSchema,
});

export const flashListSchema = z.array(flashSchema);

export const flashListQuerySchema = z.object({
    subCategory: flashSubCategorySchema.optional(),
}).strict();
export const flashSubCategoryListSchema = z.array(flashSubCategorySchema);

export const flashRequestSchema = z.object({
    name: z
        .string({ error: ERROR_MESSAGES.NAME_REQUIRED })
        .trim()
        .min(2, ERROR_MESSAGES.NAME_MIN_LENGTH)
        .max(100, ERROR_MESSAGES.NAME_MAX_LENGTH),
    email: z.email(ERROR_MESSAGES.EMAIL_INVALID).trim().toLowerCase(),
    phoneNumber: phoneNumberSchema,
    description: z.string().trim().max(1000).optional().default(''),
    ...jsonAvailabilityFields,
}).superRefine(validateAvailability);

export type FlashStatus = z.infer<typeof flashStatusSchema>;
export type Flash = z.infer<typeof flashSchema>;
export type FlashSubCategory = z.infer<typeof flashSubCategorySchema>;
export type FlashRequestPayload = z.infer<typeof flashRequestSchema>;

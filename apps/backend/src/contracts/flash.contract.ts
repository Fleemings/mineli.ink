import { z } from 'zod';
import { ERROR_MESSAGES } from '../constants';
import { phoneNumberSchema } from './auth.contract';

export const flashStatusSchema = z.enum(['available', 'reserved', 'sold']);
export const flashThemeSchema = z.enum(['Botanica', 'Criaturas', 'borboletas', 'Oceano']);

export const flashSchema = z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    description: z.string().nullable().optional(),
    imageUrl: z.string().min(1),
    size: z.string().min(1),
    price: z.number().positive(),
    status: flashStatusSchema,
});

export const flashListSchema = z.array(flashSchema);

export const flashListQuerySchema = z.object({
    theme: flashThemeSchema.optional(),
});

export const flashRequestSchema = z.object({
    name: z
        .string({ error: ERROR_MESSAGES.NAME_REQUIRED })
        .trim()
        .min(2, ERROR_MESSAGES.NAME_MIN_LENGTH)
        .max(100, ERROR_MESSAGES.NAME_MAX_LENGTH),
    email: z.email(ERROR_MESSAGES.EMAIL_INVALID).trim().toLowerCase(),
    phoneNumber: phoneNumberSchema,
    description: z.string().trim().max(1000).optional().default(''),
});

export const flashRequestParamsSchema = z.object({
    flashId: z.string().min(1),
});

export type FlashStatus = z.infer<typeof flashStatusSchema>;
export type Flash = z.infer<typeof flashSchema>;
export type FlashTheme = z.infer<typeof flashThemeSchema>;
export type FlashRequestPayload = z.infer<typeof flashRequestSchema>;
